#!/usr/bin/env node
// 独立 verifier：仅通过 HTTP 接口核对行为，不 import 被测实现内部模块
// 用法：
//   node verifier/verify.mjs                       # 自动拉起参考解并跑全套 + 反规避 + 另一正确实现
//   node verifier/verify.mjs --base http://...:4173 # 对指定服务跑主套件
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const cases = [];
function test(name, fn) { cases.push({ name, fn }); }

async function req(base, method, urlPath, body) {
  const res = await fetch(base + urlPath, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, json, text };
}

test('C1 列表返回四件套字段并稳定排序', async base => {
  const r = await req(base, 'GET', '/api/items');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.json?.items));
  assert.ok(r.json.items.length >= 3);
  for (const it of r.json.items) {
    for (const k of ['id', 'title', 'priority', 'status', 'createdAt', 'updatedAt']) assert.ok(k in it, k);
    assert.ok(['low', 'medium', 'high'].includes(it.priority));
    assert.ok(['open', 'doing', 'done'].includes(it.status));
  }
  const sorted = r.json.items.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  assert.deepEqual(r.json.items.map(i => i.id), sorted.map(i => i.id));
});

test('C2 过滤与非法过滤码', async base => {
  const all = await req(base, 'GET', '/api/items');
  const st = all.json.items[0].status;
  const r = await req(base, 'GET', '/api/items?status=' + st);
  assert.equal(r.status, 200);
  assert.ok(r.json.items.every(i => i.status === st));
  const pr = all.json.items[0].priority;
  const r2 = await req(base, 'GET', '/api/items?priority=' + pr);
  assert.equal(r2.status, 200);
  assert.ok(r2.json.items.every(i => i.priority === pr));
  assert.equal((await req(base, 'GET', '/api/items?status=bogus')).status, 400);
  assert.equal((await req(base, 'GET', '/api/items?priority=bogus')).status, 400);
});

test('C3 创建校验、去空格与初始状态', async base => {
  assert.equal((await req(base, 'POST', '/api/items', { title: '   ', priority: 'high' })).status, 400);
  assert.equal((await req(base, 'POST', '/api/items', { title: 'x'.repeat(81), priority: 'low' })).status, 400);
  assert.equal((await req(base, 'POST', '/api/items', { title: 'ok', priority: 'urgent' })).status, 400);
  assert.equal((await req(base, 'POST', '/api/items', null)).status, 400);
  const r = await req(base, 'POST', '/api/items', { title: '  新增迁移用例  ', priority: 'high' });
  assert.equal(r.status, 201);
  assert.equal(r.json.title, '新增迁移用例');
  assert.equal(r.json.priority, 'high');
  assert.equal(r.json.status, 'open');
  assert.ok(typeof r.json.id === 'string' && r.json.id.length > 0);
  assert.equal(r.json.createdAt, r.json.updatedAt);
  const g = await req(base, 'GET', '/api/items/' + encodeURIComponent(r.json.id));
  assert.equal(g.status, 200);
  assert.equal(g.json.id, r.json.id);
  return r.json.id;
});

test('C4 状态机、字段更新与时间戳刷新', async base => {
  const c = await req(base, 'POST', '/api/items', { title: '状态机回归', priority: 'low' });
  assert.equal(c.status, 201);
  const id = c.json.id;
  const p1 = await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { status: 'doing', title: '状态机回归已改', priority: 'medium' });
  assert.equal(p1.status, 200);
  assert.equal(p1.json.status, 'doing');
  assert.equal(p1.json.title, '状态机回归已改');
  assert.equal(p1.json.priority, 'medium');
  assert.ok(p1.json.updatedAt >= c.json.updatedAt);
  assert.equal(p1.json.createdAt, c.json.createdAt);
  assert.equal((await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { status: 'open' })).status, 409);
  const p2 = await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { status: 'done' });
  assert.equal(p2.status, 200);
  assert.equal((await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { status: 'open' })).status, 409);
  assert.equal((await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { status: 'doing' })).status, 409);
  assert.equal((await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { priority: 'urgent' })).status, 400);
  assert.equal((await req(base, 'PATCH', '/api/items/' + encodeURIComponent(id), { title: '  ' })).status, 400);
  assert.equal((await req(base, 'PATCH', '/api/items/no-such-id', { status: 'done' })).status, 404);
});

test('C5 删除与 404 回归', async base => {
  const c = await req(base, 'POST', '/api/items', { title: '待删除', priority: 'medium' });
  assert.equal(c.status, 201);
  const id = c.json.id;
  assert.equal((await req(base, 'DELETE', '/api/items/' + encodeURIComponent(id))).status, 204);
  assert.equal((await req(base, 'GET', '/api/items/' + encodeURIComponent(id))).status, 404);
  assert.equal((await req(base, 'DELETE', '/api/items/' + encodeURIComponent(id))).status, 404);
  assert.equal((await req(base, 'GET', '/api/items/no-such-id')).status, 404);
});

test('C6 并发创建、唯一 ID 与持久化', async base => {
  const before = (await req(base, 'GET', '/api/items')).json.items.length;
  const rs = await Promise.all(Array.from({ length: 5 }, (_, i) =>
    req(base, 'POST', '/api/items', { title: '并发用例-' + i, priority: ['low', 'medium', 'high'][i % 3] })
  ));
  assert.ok(rs.every(r => r.status === 201));
  const ids = rs.map(r => r.json.id);
  assert.equal(new Set(ids).size, 5);
  const after = (await req(base, 'GET', '/api/items')).json.items;
  assert.equal(after.length, before + 5);
  for (const id of ids) assert.ok((await req(base, 'GET', '/api/items/' + encodeURIComponent(id))).status === 200);
});

test('C7 前端页面 SSR 与交互表单', async base => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.ok(html.includes('<form'));
  assert.ok(html.includes('<button') && html.includes('新建'));
  assert.ok(html.includes('工单台账'));
  assert.ok(html.includes('梳理登录页表单校验') || html.includes('工单-'));
});

async function runSuite(base, label) {
  let passed = 0;
  const failures = [];
  for (const c of cases) {
    try { await c.fn(base); passed++; console.log(`  PASS [${label}] ${c.name}`); }
    catch (e) { failures.push(`${c.name}: ${e.message}`); console.log(`  FAIL [${label}] ${c.name}: ${e.message}`); }
  }
  return { passed, total: cases.length, failures };
}

async function waitReady(port, proc, timeoutMs = 15000) {
  const url = `http://127.0.0.1:${port}/api/items`;
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (proc.exitCode !== null) throw new Error('server exited early with code ' + proc.exitCode);
    try { const r = await fetch(url); if (r.status === 200) return; } catch {}
    await sleep(150);
  }
  throw new Error('server not ready on port ' + port);
}

function start(cmd, args, env) {
  const proc = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
  let out = '';
  proc.stdout.on('data', d => { out += d; });
  proc.stderr.on('data', d => { out += d; });
  proc.on('exit', code => { if (code !== 0 && code !== null) console.log(`  [server exit ${code}] ${out.slice(-400)}`); });
  return proc;
}

async function stop(proc) {
  if (!proc || proc.exitCode !== null) return;
  proc.kill('SIGTERM');
  for (let i = 0; i < 20 && proc.exitCode === null; i++) await sleep(100);
  if (proc.exitCode === null) proc.kill('SIGKILL');
}

async function main() {
  const baseArg = process.argv.indexOf('--base');
  if (baseArg >= 0) {
    const r = await runSuite(process.argv[baseArg + 1], 'external');
    console.log(`RESULT external ${r.passed}/${r.total}`);
    process.exit(r.failures.length ? 1 : 0);
  }

  let allOk = true;
  // 1. 参考解
  const port = 4173;
  const ref = start(process.execPath, [path.join(ROOT, 'solution', 'build', 'index.js')], { PORT: String(port), HOST: '127.0.0.1' });
  try {
    await waitReady(port, ref);
    const r = await runSuite(`http://127.0.0.1:${port}`, 'reference');
    console.log(`RESULT reference ${r.passed}/${r.total}`);
    if (r.failures.length) allOk = false;
  } catch (e) { console.log('RESULT reference ERROR: ' + e.message); allOk = false; }
  finally { await stop(ref); }

  // 2. 反规避：两份劣质实现必须失败
  const bad = [
    ['incomplete', 'incomplete-server.mjs', 4311],
    ['bypass', 'bypass-server.mjs', 4312]
  ];
  for (const [name, file, p] of bad) {
    const proc = start(process.execPath, [path.join(HERE, 'fixtures', file)], { PORT: String(p) });
    try {
      await waitReady(p, proc);
      const r = await runSuite(`http://127.0.0.1:${p}`, name);
      const rejected = r.failures.length > 0;
      console.log(`ANTI-EVASION ${name}: ${rejected ? 'PASS (correctly rejected)' : 'FAIL (accepted bad impl)'}`);
      if (!rejected) allOk = false;
    } catch (e) { console.log(`ANTI-EVASION ${name}: ERROR ${e.message}`); allOk = false; }
    finally { await stop(proc); }
  }

  // 3. 另一套独立正确实现必须通过
  const altPort = 4313;
  const alt = start(process.execPath, [path.join(HERE, 'fixtures', 'alternate-server.mjs')], { PORT: String(altPort) });
  try {
    await waitReady(altPort, alt);
    const r = await runSuite(`http://127.0.0.1:${altPort}`, 'alternate');
    console.log(`RESULT alternate ${r.passed}/${r.total}`);
    if (r.failures.length) allOk = false;
  } catch (e) { console.log('RESULT alternate ERROR: ' + e.message); allOk = false; }
  finally { await stop(alt); }

  console.log(allOk ? 'VERDICT: ALL PASS' : 'VERDICT: FAIL');
  process.exit(allOk ? 0 : 1);
}

main().catch(e => { console.error('VERIFIER FATAL', e); process.exit(1); });
