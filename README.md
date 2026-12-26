# 采购多维表格搭建 Skill

版本：v3.5.0（MIT 开源） | 作者：liucaiwei

[![CI](https://github.com/miyiaha/procurement-bitable-builder/actions/workflows/skill-ci.yml/badge.svg)](https://github.com/miyiaha/procurement-bitable-builder/actions/workflows/skill-ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

> 开源、可商用、可自行部署与二次分发。唯一请求：二次分发时在 README 注明来源版本，方便问题追溯。

## 这是什么

一个采购管理多维表格搭建 Skill。先用 3 问定位基础版、标准版或完整版，再按需读取核心文件；高级采购、行业定制、经营分析、跨平台迁移和双语字段作为可选包，仅在场景明确命中时加载。

## 适合谁 / 不适合谁

适合：采购台账还在 Excel 里、需要供应商/订单/合同/到货/对账统一管理，并逐步做绩效、库存、降本和驾驶舱的团队。

不适合：只想起草合同文本、要法律意见，或期望技能替代企业审批、付款、供应商准入决策的用户。

## 三档方案

| 档位 | 适合谁 | 核心范围 |
|---|---|---|
| 基础版 | 第一次替代 Excel | 供应商、请购、订单、合同、到货、对账 6 张核心表 |
| 标准版 | 需要流程闭环 | 基础版 + 物料、异常、绩效、库存、降本、风险 |
| 完整版 | 需要数据驱动 | 标准版 + 品类、预测、应付、委外、风险评估和驾驶舱 |

ESG、谈判、合规、供应商协同创新、人员能力、PMP 和海外供应商字段属于高级插件，不默认搭建。

## 适用边界（复制给别人前先确认）

- **平台**：仅适用飞书多维表格（Base）。换成钉钉、企微、Excel、Smartsheet，核心价值中的平台约束部分（错误码、偏移上限、公式与工作流限制）全部失效，照文档搭会报错。
- **权限**：合同/资质提醒、字段级管控依赖「高级权限」；未开通时只能用视图隐藏字段兜底。
- **能力裸装**：技能不含任何企业私有数据、账号、模板数据。开箱是方法 + 结构 + 校验脚本，不是可导入的 Base 文件。
- **不替代**：不替代企业审批、付款、供应商准入、质量放行的决策权。

## 复制到新单位的 5 步

1. **确认来源版本**：记录对方拿到的版本号（`SKILL.md` frontmatter 的 `version`）。MIT 许可无需授权，但版本不清会导致问题无法定位。
2. **平台探底**：确认对方是飞书企业版、已开多维表格与高级权限、能用自动化定时触发；三项任一不满足，先改方案再谈搭建。
3. **跑一次自带校验**：`bash scripts/test.sh`，四段全绿再往下（63/59/361/57 量级，合计 540 项）。红了说明文件传输损坏或环境 Node < 20。
4. **先搭基础版 6 张表**：供应商、请购、订单、合同、到货、对账。搭完跑一遍 `validation/pilot-kit.md` 的验收清单，再决定是否上标准版。
5. **留三样证据**：基线表（搭建前的台账耗时、逾期订单数、对账差异发现周期）、两周周记录、负责人结论。缺这三样，这场落地不能算复现，也不能作为技能迭代依据。

## 推广时要改的地方（对照清单）

| 位置 | 要改什么 | 不改的后果 |
|---|---|---|
| `LICENSE.md` | 保留 MIT 版权与许可声明，不得删除 | 违反 MIT 唯一强制条件，再分发失去合法性 |
| `SKILL.md` frontmatter `author` / `copyright` | 保留原作者，改动写在自己的 CHANGELOG | 来源丢失，后续版本无法追溯 |
| `CHANGELOG.md` | 顶部加「基于 liucaiwei vX.Y.Z 修改」 | 版本混淆，问题无法定位到源头 |
| `references/packs/analytics-benchmarks.md` | 确认 C 级经验区间未被改成对外口径 | 把内部经验当行业标准对外承诺 |
| 行业包 `packs/industry-*.md` | 换成对方行业，或删掉不适用的包 | 化妆品 OEM 参数套到别的行业会误导 |

## 目录结构

```text
procurement-bitable-builder/
├── SKILL.md
├── README.md
├── PRODUCT.md
├── LICENSE.md（MIT）
├── CONTRIBUTING.md
├── CHANGELOG.md
├── validation/
│   ├── feishu-validation.md
│   ├── pilot-kit.md
│   └── sample-data/
├── references/
│   ├── core-tables.md
│   ├── formulas.md
│   ├── automations-agents.md
│   ├── dashboards.md
│   ├── data-migration.md
│   ├── quality-troubleshooting.md
│   └── packs/
│       ├── advanced-procurement.md
│       ├── advanced-formulas.md
│       ├── analytics-reporting.md（索引）
│       ├── analytics-benchmarks.md（A/B 级基准与来源登记）
│       ├── analytics-benchmarks-experience.md（C 级经验库）
│       ├── analytics-reports.md
│       ├── analytics-value.md
│       ├── bilingual-fields.md
│       ├── industry-cosmetics-oem.md
│       ├── industry-other.md
│       └── platform-migration.md
├── .github/workflows/skill-ci.yml
└── scripts/
    ├── verify_formulas.mjs
    ├── verify_links.mjs
    ├── verify_structure.mjs
    ├── verify_schema.mjs
    ├── ci-local.sh
    └── test.sh
```

## 质量保证

运行校验：

```bash
bash scripts/test.sh
```

校验包括公式基线复算、边界测试、跨文档一致性、内部链接和结构/路由回归检查。

## 安装与使用

1. 下载本目录。
2. 在支持 Skill 的工作环境中导入。
3. 描述行业、当前阶段和优先问题，Skill 会先推荐基础版、标准版或完整版，再按需读取对应文件。

## 交付边界与版权

交付的是表结构、字段、公式、自动化、仪表盘和验收方法，不承诺具体降本率或绩效改善。基准数值按可信度分级，C 级属经验参考、不构成行业标准。许可见 [LICENSE.md](LICENSE.md)（MIT），产品说明见 [PRODUCT.md](PRODUCT.md)。

## 开源与贡献

- **许可证**：MIT。商用、修改、再分发、私有部署都允许，保留版权声明即可。
- **数据来源**：基准数值来自国家统计局、APQC（经二手汇编交叉核对，未获 APQC 授权）、中物联及公开标准，详见 LICENSE 的「第三方数据来源声明」。
- **贡献**：提交前先跑 `bash scripts/test.sh`，四段全绿再提 PR；改动若新增规则，请同步在 `scripts/verify_structure.mjs` 加对应断言，避免文档漂移。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。
- **问题反馈**：字段口径、平台报错、行业包不适配，请带版本号与复现步骤提 Issue。

## 版本历史

见 [CHANGELOG.md](CHANGELOG.md)。

## 作者

liucaiwei
