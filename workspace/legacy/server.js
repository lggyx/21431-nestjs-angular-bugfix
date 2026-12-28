// 遗留 Express 版工单台账（业务规则事实来源，只读）
// 运行：npm start（需安装 express，或使用内置 http 兼容启动脚本）
const http = require('node:http');
const seed = require('./seed.json');

let items = seed.items.map(i => ({ ...i }));
let seq = items.length + 1;
const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['open', 'doing', 'done'];
const TRANSITIONS = { open: ['doing', 'done'], doing: ['done'], done: [] };

function cleanTitle(v) {
  return typeof v === 'string' ? v.trim() : '';
}
function send(res, code, obj) {
  const body = obj === undefined ? '' : JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
  res.end(body);
}
function body(req) {
  return new Promise(resolve => {
    let s = '';
    req.on('data', d => { s += d; });
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve(null); } });
  });
}

// 注意：遗留实现没有状态机校验，也没有更新 updatedAt —— 迁移时必须从 TASK.md 与业务约定补齐。
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  if (p === '/api/items' && req.method === 'GET') {
    let out = items.slice();
    const st = url.searchParams.get('status');
    const pr = url.searchParams.get('priority');
    if (st) out = out.filter(i => i.status === st);
    if (pr) out = out.filter(i => i.priority === pr);
    out.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    return send(res, 200, { items: out });
  }
  if (p === '/api/items' && req.method === 'POST') {
    const b = await body(req);
    const title = cleanTitle(b && b.title);
    if (!b || !title || title.length > 80 || !PRIORITIES.includes(b.priority)) {
      return send(res, 400, { error: 'invalid title or priority' });
    }
    const now = new Date().toISOString();
    const item = { id: 'item-' + String(seq++).padStart(3, '0'), title, priority: b.priority, status: 'open', createdAt: now, updatedAt: now };
    items.push(item);
    return send(res, 201, item);
  }
  const m = p.match(/^\/api\/items\/([^/]+)$/);
  if (m) {
    const idx = items.findIndex(i => i.id === m[1]);
    if (idx < 0) return send(res, 404, { error: 'not found' });
    if (req.method === 'GET') return send(res, 200, items[idx]);
    if (req.method === 'PATCH') {
      const b = await body(req);
      if (!b) return send(res, 400, { error: 'invalid body' });
      const next = { ...items[idx] };
      if (b.title !== undefined) {
        const t = cleanTitle(b.title);
        if (!t || t.length > 80) return send(res, 400, { error: 'invalid title' });
        next.title = t;
      }
      if (b.priority !== undefined) {
        if (!PRIORITIES.includes(b.priority)) return send(res, 400, { error: 'invalid priority' });
        next.priority = b.priority;
      }
      if (b.status !== undefined) {
        if (!STATUSES.includes(b.status)) return send(res, 400, { error: 'invalid status' });
        if (!TRANSITIONS[next.status].includes(b.status)) return send(res, 409, { error: 'illegal transition' });
        next.status = b.status;
      }
      next.updatedAt = new Date().toISOString();
      items[idx] = next;
      return send(res, 200, next);
    }
    if (req.method === 'DELETE') {
      items.splice(idx, 1);
      res.writeHead(204);
      return res.end();
    }
  }
  return send(res, 404, { error: 'route not found' });
});

if (require.main === module) server.listen(Number(process.env.PORT || 4100), () => console.log('legacy listening'));
module.exports = { server };
