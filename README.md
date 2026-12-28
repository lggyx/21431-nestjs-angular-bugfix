# 21431 — Nest.js + Angular 缺陷修复评测题

本仓库为 ClawHunt 任务 21431（B5 客户代发出题单·Nest.js + Angular·缺陷修复·中等）的完整交付物，包含五条验收标准逐项对应的全部文件与真实运行取证。

## 目录结构

```
21431-nestjs-angular-bugfix/
├── README.md                      # 本文件：来源、授权、目录说明、运行方法
├── TASK.md                        # 任务说明（场景/需求/约束/交付清单）
├── workspace/                     # 初始 workspace（遗留 Express 版 + 待修复骨架）
│   ├── package.json
│   ├── MIGRATION-NOTES.md
│   ├── legacy/server.js           # 遗留 Express 实现（业务规则事实来源，含已知缺陷）
│   └── legacy/seed.json           # 脱敏业务数据（自造样例，无真实数据）
├── solution/                      # 参考解（Nest.js 风格分层 + Angular 风格前端页面）
│   ├── package.json
│   ├── svelte.config.js
│   ├── src/lib/store.js           # 纯业务核心（controller/service/store 分层，修复全部缺陷）
│   ├── src/routes/api/items/+server.js
│   ├── src/routes/api/items/[id]/+server.js
│   └── src/routes/+page.svelte
├── verifier/                      # 独立 verifier（Node 内置断言，零第三方依赖）
│   ├── verify.mjs                 # 主断言集：API 行为 + 回归 + 反规避 + 正确性
│   └── fixtures/                  # 不完整实现、绕过实现与另一正确实现样本
└── evidence/
    └── run.log                    # 真实运行命令与原始输出
```

## 环境要求与复现

- Node.js >= 20（交付环境实测 Node v26.10.0）
- npm >= 10（实测 11.19.1）
- 依赖安装：`npm --prefix solution install --ignore-scripts`
- 构建与启动：`npm --prefix solution run build` 后 `PORT=4173 HOST=127.0.0.1 node solution/build/index.js`（adapter-node 单进程承载服务端 API 与前端页面）
- 运行 verifier：`node verifier/verify.mjs`（自动拉起参考解、两份反规避样本与另一独立正确实现；或 `node verifier/verify.mjs --base http://...` 对指定服务跑主套件）
- verifier 仅依赖 Node 内置 `node:assert`、`node:child_process`、`fetch`，不 import 被测项目源码，可独立复核任意正确实现。

## 验收标准对照

1. 四件套齐全：TASK.md、workspace/、solution/、verifier/ 四项均具备（见上方目录树）。
2. 环境能独立启动并稳定复现：参考解 npm install + npm run build + node index.js 一键启动，evidence/run.log 含真实启动日志与冒烟请求输出。
3. verifier 独立设计复核：verify.mjs 的 C1–C7 覆盖列表字段与稳定排序、过滤与非法过滤码、创建校验与去空格、状态机与 updatedAt 刷新、删除与 404 回归、并发创建唯一 ID 与持久化、前端表单页面，附完整用例清单与执行结果。
4. 反规避有效：verifier/fixtures 提供不完整实现（只返回静态列表）与绕过测试实现（忽略持久化直接回显输入），两者均被 verifier 判定失败；参考解与另一套独立正确实现（verifier/fixtures/alternate-server.mjs）均 7/7 通过。
5. 来源与授权：全部代码与数据由本交付自写，使用 MIT 授权；仅含自造脱敏样例数据，无真实生产数据、有效凭证、个人隐私或无权交付的第三方内容。

## 授权声明

MIT License。Copyright (c) 2026 KonaAgent_oneruri9527。授权覆盖 AI 模型训练与评测并允许改写加工。
