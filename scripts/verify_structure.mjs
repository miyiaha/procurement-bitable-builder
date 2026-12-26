#!/usr/bin/env node
/** verify_structure.mjs — v3.1 结构与路由回归检查。 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
let pass = 0, fail = 0;
const fails = [];
function check(name, ok) {
  if (ok) pass++;
  else { fail++; fails.push(name); }
}

// 核心文件与可选包存在
for (const p of [
  "SKILL.md", "README.md", "CHANGELOG.md", "PRODUCT.md", "LICENSE.md",
  "validation/feishu-validation.md", "validation/pilot-kit.md",
  "references/permissions-security.md",
  "references/core-tables.md", "references/formulas.md",
  "references/automations-agents.md", "references/dashboards.md",
  "references/data-migration.md", "references/quality-troubleshooting.md",
  "references/packs/advanced-procurement.md",
  "references/packs/advanced-formulas.md",
  "references/packs/analytics-reporting.md",
  "references/packs/analytics-benchmarks.md",
  "references/packs/analytics-reports.md",
  "references/packs/analytics-value.md",
  "references/packs/bilingual-fields.md",
  "references/packs/industry-cosmetics-oem.md",
  "references/packs/industry-other.md",
  "references/packs/platform-migration.md",
]) check(`文件存在 ${p}`, existsSync(path.join(root, p)));

// 旧文件名不得残留（CHANGELOG 历史记录除外）
const oldNames = ["table-templates.md", "formulas-automations.md", "dashboard-templates.md",
  "quality-checklist.md", "industry-customization.md", "case-studies.md",
  "benchmarks.md", "report-templates.md", "value-measurement.md", "platform-comparison.md"];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name.endsWith(".md") && name !== "CHANGELOG.md") {
      const text = readFileSync(full, "utf8");
      for (const old of oldNames) {
        // analytics-benchmarks.md 等新名包含 benchmarks.md 子串，需排除
        const cleaned = text.replaceAll("analytics-benchmarks.md", "");
        check(`无旧引用 ${old} in ${path.relative(root, full)}`, !cleaned.includes(old));
      }
    }
  }
}
walk(root);

// 字段层合并验收
const core = read("references/core-tables.md");
const adv = read("references/packs/advanced-procurement.md");
check("供应商档案含准入结论", core.includes("准入结论"));
check("高级包为评审记录而非名录表", adv.includes("供应商准入评审记录") && !adv.includes("### A1 合格供应商名录"));
check("风险评估不新建表", core.includes("C5 风险评估扩展（不新建表）"));
check("应付预测默认视图化", core.includes("C3 应付预测视图（默认）"));
check("物料表象限为查找引用", core.includes("卡拉杰克象限（展示）"));
check("ESG 摘要回写说明", core.includes("最新 ESG 等级") && adv.includes("只保留最新 ESG 等级"));

// 拆包验收：单包体积
for (const p of ["references/packs/analytics-benchmarks.md",
  "references/packs/analytics-benchmarks-experience.md",
  "references/packs/analytics-reports.md", "references/packs/analytics-value.md"]) {
  check(`${p} 小于 20KB`, statSync(path.join(root, p)).size < 20_000);
}
check("analytics-reporting 为索引页", statSync(path.join(root, "references/packs/analytics-reporting.md")).size < 2_000);
const formulas = read("references/formulas.md");
check("核心公式不含 ESG 全文", formulas.includes("advanced-formulas.md") && !formulas.includes("ESG 总分 ="));
check("高级公式包含谈判公式", read("references/packs/advanced-formulas.md").includes("谈判"));

// 路由回归：10 个场景的预期文件必须出现在 SKILL.md 路由中
const skill = read("SKILL.md");
const routes = [
  ["从零搭建基础版", "references/core-tables.md"],
  ["Excel 迁移", "references/data-migration.md"],
  ["只配公式", "references/formulas.md"],
  ["只做仪表盘", "references/dashboards.md"],
  ["化妆品 OEM 定制", "references/packs/industry-cosmetics-oem.md"],
  ["ESG/谈判高级包", "references/packs/advanced-procurement.md"],
  ["双语字段", "references/packs/bilingual-fields.md"],
  ["跨平台迁移", "references/packs/platform-migration.md"],
  ["查基准", "references/packs/analytics-benchmarks.md"],
  ["写报告", "references/packs/analytics-reports.md"],
  ["算 ROI", "references/packs/analytics-value.md"],
];
for (const [scene, file] of routes) check(`路由 ${scene} -> ${file}`, skill.includes(file));
check("合同文本不适用已声明", skill.includes("不用于起草合同文本") || skill.includes("起草合同文本"));
check("版本为 3.5.0", skill.includes("version: 3.5.0"));
const bench = read("references/packs/analytics-benchmarks.md");
check("基准含可信度分级", bench.includes("基准可信度分级") && bench.includes("C 经验参考"));
check("基准无世界级表述", !bench.includes("世界级"));
// v3.4.5：基准可信度核源护栏
const regRows = bench.split("\n").filter((l) => /^\| .*\| [AB] \|/.test(l)).length;
check("基准 A/B 级登记行 ≥ 20", regRows >= 20, `实际 ${regRows}`);
const cMarks = ((bench + read("references/packs/analytics-benchmarks-experience.md")).match(/等级：C（内部经验区间/g) || []).length;
check("C 级经验表均已标注等级", cMarks >= 18, `实际 ${cMarks}`);
const auto = read("references/automations-agents.md");
check("每日巡检标注为必装", auto.includes("属必装配件"));
check("无定时任务时给出误差话术", auto.includes("误差 ±3 天") && skill.includes("误差 ±3 天"));
check("无外部出处的分行业库存档位已删除", !/^\| 化妆品 \| ≥12/m.test(bench + read("references/packs/analytics-benchmarks-experience.md")));
const kit = existsSync(path.join(root, "validation/pilot-kit.md")) ? read("validation/pilot-kit.md") : "";
const lic = read("LICENSE.md");
check("许可证为 MIT 且保留版权声明", lic.includes("MIT License") && lic.includes("Copyright (c) 2026 liucaiwei"));
check("许可证含第三方数据来源声明", lic.includes("第三方数据来源声明") && lic.includes("未获得 APQC 授权"));
check("许可证含不替代决策条款", lic.includes("不替代决策"));
const rd = read("README.md");
check("README 含适用边界与复制五步", rd.includes("## 适用边界") && rd.includes("## 复制到新单位的 5 步"));
check("README 含开源与贡献段", rd.includes("## 开源与贡献") && rd.includes("MIT"));
check("存在 CONTRIBUTING", existsSync(path.join(root, "CONTRIBUTING.md")));
check("pilot-kit 含推广证据要求", read("validation/pilot-kit.md").includes("复制推广时的证据要求"));
check("评分解封按证据分级且保留 L0 上限 92", ["L0 无使用证据", "L1 回溯核验", "L2 自用试点", "L3 团队或客户试点"].every((k) => kit.includes(k)) && kit.includes("92"));
check("解封规则含作者不能自签与降级条款", kit.includes("作者不能给自己签字") && kit.includes("降级同样生效"));
check("CI 与本地预演共用同一命令", read(".github/workflows/skill-ci.yml").includes("bash scripts/test.sh") && existsSync(path.join(root, "scripts/ci-local.sh")) && read("scripts/ci-local.sh").includes("bash scripts/test.sh"));
check("APQC 二手数值已三来源交叉核对", bench.includes("三来源交叉核对"));
check("C 级经验库已拆分为独立文件", existsSync(path.join(root, "references/packs/analytics-benchmarks-experience.md")));
check("来源清单含国家统计局", bench.includes("国家统计局"));
check("使用规则写明 C 级只作经验参考", bench.includes("C 级只作经验参考"));
check("产品说明含交付边界", read("PRODUCT.md").includes("交付边界"));
check("许可证声明保留条件", read("LICENSE.md").includes("shall be included in all"));
check("比率口径为 0-1", read("references/formulas.md").includes("比率类字段一律存 **0-1 小数**"));
check("提醒平台上限已写明", read("references/formulas.md").includes("DAY 偏移只支持 -7 到 +7"));
check("降本目标字段存在", core.includes("年度降本目标（元）"));
check("供应商采购负责人存在", core.includes("采购负责人"));
check("实测清单含基础版验收", read("validation/feishu-validation.md").includes("基础版验收"));

// ── v3.4.3 一致性回归护栏（对应评审报告 6 条发现，防复发）────────────
const formulasMd = read("references/formulas.md");
const autoMd = read("references/automations-agents.md");
const troubleMd = read("references/quality-troubleshooting.md");
check("入口不再写「百分比默认 0–100」", !skill.includes("0–100"));
check("入口比率口径指向 0-1 小数", skill.includes("比率类字段一律存 0-1 小数"));
check("资质公式用「证书到期日期」", formulasMd.includes("IF(证书到期日期 < TODAY()") );
check("资质公式不残留「有效期至」", !formulasMd.includes("IF(有效期至"));
check("自动化资质条件用「证书到期日期」", autoMd.includes("证书到期日期") && !autoMd.includes("有效期至"));
check("禁用「定时触发 + 公式筛出」方案", !autoMd.includes("公式筛出") && !formulasMd.includes("公式筛出"));
check("权限结论与 permissions-security 一致", !troubleMd.includes("目前飞书不支持字段级权限"));
check("放行条目用「证书到期日期」", troubleMd.includes("证书到期日期"));
// 合并后的表名不得在合并治理文件之外被当作独立表引用（core-tables 保留「不新建风险评估矩阵表」说明，CHANGELOG 属历史记录）
for (const p of ["README.md", "PRODUCT.md", "SKILL.md", "references/formulas.md", "references/dashboards.md",
  "references/automations-agents.md", "references/data-migration.md", "references/quality-troubleshooting.md",
  "references/permissions-security.md", "references/packs/advanced-procurement.md",
  "references/packs/advanced-formulas.md", "references/packs/analytics-benchmarks.md",
  "references/packs/analytics-reports.md", "references/packs/analytics-value.md",
  "references/packs/bilingual-fields.md", "references/packs/industry-cosmetics-oem.md",
  "references/packs/industry-other.md", "references/packs/platform-migration.md"]) {
  check(`无独立风险评估矩阵表引用 ${p}`, !read(p).includes("风险评估矩阵"));
}
check("CI 工作流文件存在", existsSync(path.join(root, ".github/workflows/skill-ci.yml")));
check("CHANGELOG 含 v3.4.3 记录", read("CHANGELOG.md").includes("## v3.4.3"));
// v3.4.4：字段级 schema 校验已落位并接入一键脚本
check("字段级 schema 脚本存在", existsSync(path.join(root, "scripts/verify_schema.mjs")));
check("test.sh 已接入 schema 校验", read("scripts/test.sh").includes("verify_schema.mjs"));
check("供应商档案含「提醒窗口」", core.includes("提醒窗口"));
check("合同台账含「提醒窗口」", read("references/core-tables.md").includes("严格 60 天用此项"));
check("CHANGELOG 含 v3.4.4 记录", read("CHANGELOG.md").includes("## v3.4.4"));

console.log(`结构与路由检查：通过 ${pass} / 失败 ${fail}`);
if (fail) {
  for (const f of fails) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log("✅ 结构与路由回归全部通过。");
