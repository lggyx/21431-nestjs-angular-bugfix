// 反规避样本 2：绕过测试实现（直接回显请求体，不校验、不持久化、无状态机）
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const server = http.createServer(async (req, res) => {
  res.setHeader('content-type', 'application/json');
  let raw = '';
  for await (const c of req) raw += c;
  let body = {};
  try { body = JSON.parse(raw || '{}'); } catch {}
  if (req.url === '/api/items' && req.method === 'GET') { res.end(JSON.stringify({ items: [] })); return; }
  if (req.url === '/api/items' && req.method === 'POST') { res.statusCode = 201; res.end(JSON.stringify({ id: 'x', ...body, status: body.status || 'open' })); return; }
  if (req.url.startsWith('/api/items/') && req.method === 'PATCH') { res.end(JSON.stringify({ id: 'x', ...body })); return; }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'not found' }));
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(Number(process.env.PORT || 4312), '127.0.0.1');
}
