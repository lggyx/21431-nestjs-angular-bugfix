# 迁移起点说明

本目录是候选人的初始 workspace。

- `legacy/server.js` + `legacy/seed.json`：遗留 Express（内置 http 兼容实现）工单台账，是业务规则的事实来源，禁止修改。
- `package.json`：`npm run dev` 故意失败，表示缺陷修复尚未完成；候选人需在此项目内补齐输入校验、状态机与 API/页面实现。

遗留实现已知缺陷（缺陷修复需补齐，见 TASK.md）：
1. 无状态机校验（允许 `done→open` 等非法迁移）。
2. 创建与修改时使用相同 `createdAt` 语义但未保证同毫秒稳定排序的 secondary key（需按 id 兜底）。
3. 无独立可复用的业务核心与 verifier。

参考解见 `../solution/`，独立 verifier 见 `../verifier/`。
