// 另一套独立正确实现（不使用参考解框架、不 import 参考解，仅用于证明 verifier 不绑定特定实现）
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import seed from '../../workspace/legacy/seed.json' with { type: 'json' };

const PRI = ['low', 'medium', 'high'];
const TR = { open: ['doing', 'done'], doing: ['done'], done: [] };
let items = seed.items.map(i => ({ ...i }));
let seq = 100;
const bodyOf = async req => { let s = ''; for await (const c of req) s += c; try { return JSON.parse(s || '{}'); } catch { return null; } };
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };

export const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/api/items' && req.method === 'GET') {
    let out = items.slice();
    const st = u.searchParams.get('status'), pr = u.searchParams.get('priority');
    if (st && !['open', 'doing', 'done'].includes(st)) return send(res, 400, { error: 'bad status' });
    if (pr && !PRI.includes(pr)) return send(res, 400, { error: 'bad priority' });
    if (st) out = out.filter(i => i.status === st);
    if (pr) out = out.filter(i => i.priority === pr);
    out.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    return send(res, 200, { items: out });
  }
  if (u.pathname === '/api/items' && req.method === 'POST') {
    const b = await bodyOf(req);
    const t = typeof b?.title === 'string' ? b.title.trim() : '';
    if (!t || t.length > 80 || !PRI.includes(b?.priority)) return send(res, 400, { error: 'invalid' });
    const now = new Date().toISOString();
    const it = { id: 'alt-' + seq++, title: t, priority: b.priority, status: 'open', createdAt: now, updatedAt: now };
    items.push(it);
    return send(res, 201, it);
  }
  const m = u.pathname.match(/^\/api\/items\/([^/]+)$/);
  if (m) {
    const idx = items.findIndex(i => i.id === m[1]);
    if (idx < 0) return send(res, 404, { error: 'not found' });
    if (req.method === 'GET') return send(res, 200, items[idx]);
    if (req.method === 'PATCH') {
      const b = await bodyOf(req);
      if (!b) return send(res, 400, { error: 'invalid' });
      const n = { ...items[idx] };
      if (b.title !== undefined) { const t = typeof b.title === 'string' ? b.title.trim() : ''; if (!t || t.length > 80) return send(res, 400, { error: 'invalid title' }); n.title = t; }
      if (b.priority !== undefined) { if (!PRI.includes(b.priority)) return send(res, 400, { error: 'invalid priority' }); n.priority = b.priority; }
      if (b.status !== undefined) {
        if (!['open', 'doing', 'done'].includes(b.status)) return send(res, 400, { error: 'invalid status' });
        if (!TR[n.status].includes(b.status)) return send(res, 409, { error: 'illegal transition' });
        n.status = b.status;
      }
      n.updatedAt = new Date().toISOString();
      items[idx] = n;
      return send(res, 200, n);
    }
    if (req.method === 'DELETE') { items.splice(idx, 1); return send(res, 204); }
  }
  if (u.pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><html><head><title>21431 工单台账</title></head><body><main><h1>工单台账</h1><form><button>新建</button></form><ul>' +
      items.map(i => `<li>${i.title}</li>`).join('') + '</ul></main></body></html>');
    return;
  }
  return send(res, 404, { error: 'not found' });
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(Number(process.env.PORT || 4313), '127.0.0.1');
}
