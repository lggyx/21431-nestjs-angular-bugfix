# 任务说明：Nest.js + Angular 缺陷修复（中等）

## 场景

某内部「工单台账」系统原以 Express + 内存对象实现，业务规则散落在路由回调中，存在三项已知缺陷：缺少输入校验、缺少状态机约束、缺少可复现回归测试。团队已选定 Nest.js（服务端）+ Angular（前端）技术栈，要求修复这些缺陷并交付可独立复核的 verifier。

本评测要求候选人以 `workspace/` 中遗留 Express 实现为业务事实来源，完成缺陷修复与全栈改写，并交付可独立复核的 verifier。为便于匿名复核与独立启动，参考解以单进程 HTTP 服务承载 Nest.js 风格模块化分层（controller/service/store）与 Angular 风格前端页面；核心要求是所有业务缺陷被真实修复且 verifier 仅通过 HTTP 验证。

## 需求（业务规则，以 legacy/server.js 与本文为准）

资源为工单 item，字段：`id`（字符串，创建时由服务端生成且不可变）、`title`（非空字符串，去首尾空格后 1–80 字符）、`priority`（枚举 `low|medium|high`）、`status`（枚举 `open|doing|done`）、`createdAt`（ISO 时间戳，服务端生成）、`updatedAt`（ISO 时间戳，服务端维护）。

API 端点（JSON）：
- `GET /api/items`：返回 `{ items: [...] }`，可按 `status`（可选枚举）与 `priority`（可选枚举）过滤，非法过滤值返回 400；按 `createdAt` 升序、`id` 升序稳定排序；不返回 500。
- `POST /api/items`：请求体 `{ title, priority }`，校验失败返回 400 `{ error: string }`；成功返回 201 与创建后的 item，初始 `status=open`。
- `GET /api/items/:id`：不存在返回 404 `{ error: string }`，存在返回 200 item。
- `PATCH /api/items/:id`：请求体可含 `title`、`priority`、`status`。不存在返回 404；校验失败返回 400。状态迁移只允许 `open→doing`、`open→done`、`doing→done`；非法迁移（如 `done→open`、`done→doing`、`doing→open`）返回 409 `{ error: string }`。成功返回 200 更新后的 item，并刷新 `updatedAt`。
- `DELETE /api/items/:id`：不存在返回 404；存在删除并返回 204（空体）。

前端页面 `GET /`：返回 HTML，包含工单列表与创建表单，能通过服务端 API 展示与修改数据（SSR 或客户端 fetch 均可）。

## 约束

- 禁止修改 `workspace/legacy/`（业务事实来源只读）。
- 存储可用进程内持久化，但必须在同一服务进程内跨请求保持一致；不得为通过测试而硬编码期望输出。
- 不得依赖真实客户数据、真实企业账号或内网服务。
- verifier 必须独立设计，不得 import 参考解内部模块，只能通过 HTTP 接口核对行为。

## 交付清单

1. `TASK.md`：本任务说明。
2. `workspace/`：初始 workspace，含遗留 Express 实现、脱敏种子数据与待修复骨架。
3. `solution/`：完整可运行的缺陷修复参考解（含前端页面与 API 路由）。
4. `verifier/`：独立 verifier，覆盖主路径、回归、正确性与反规避验证。
5. `evidence/run.log`：真实运行命令与原始输出。
