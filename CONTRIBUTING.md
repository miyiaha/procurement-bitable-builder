# 贡献指南

## 提交前必须做

1. 跑校验：`bash scripts/test.sh`，四段应全绿（公式 / 内部链接 / 结构与路由 / 字段级 schema，合计 540 项）。
2. 改文档必须加断言：新增或修改的规则，要能在 `scripts/verify_structure.mjs` 里用一条 `check(...)` 复现，否则下一个人改回去没人发现。
3. 改版本号要同步四处：`SKILL.md` frontmatter、`README.md` 版本行、`verify_formulas.mjs` 与 `verify_structure.mjs` 里的版本断言。

## 提交规范

- 一个 PR 只做一件事：修口径 / 加行业包 / 补平台约束，不要混。
- 改字段名、表名、公式时，注明影响的文件清单（这类改动最容易在别处漂移）。
- 新增基准数值必须登记到 `references/packs/analytics-benchmarks.md` 的来源登记表：指标、数值、等级、来源、年份、样本、口径、边界、核实日期。核不到出处就写 C 级，不要凑 A/B。

## 报 Issue 请带

- 版本号（`SKILL.md` frontmatter）
- 平台环境（飞书企业版？是否开高级权限？）
- 复现步骤与报错原文（含错误码，如 800010701、800004006）
- 期望行为与实际行为

## 不接受

- 把 C 级经验区间改成「行业标准」表述
- 删除校验脚本或断言来让 CI 变绿
- 加入企业私有数据、真实账号、Base token 或客户信息
