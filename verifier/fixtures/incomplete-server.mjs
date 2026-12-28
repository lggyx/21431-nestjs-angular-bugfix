// 反规避样本 1：不完整实现（仅返回静态列表，不支持创建/修改/持久化）
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const items = [
  { id: 'item-001', title: '梳理登录页表单校验', priority: 'medium', status: 'open', createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' }
];
export const server = http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/api/items' && req.method === 'GET') {
    res.end(JSON.stringify({ items }));
    return;
  }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'not found' }));
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(Number(process.env.PORT || 4311), '127.0.0.1');
}
