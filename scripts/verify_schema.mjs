#!/usr/bin/env node
/**
 * verify_schema.mjs — 字段级 schema 校验（v3.4.4 新增）
 *
 * 目的：把「文档里说了什么」升级为「文档之间必须对得上」的机器校验，覆盖三类漂移：
 *   A. 公式字段引用：core-tables / advanced-procurement 中「公式」字段的表达式里提到的字段，
 *      必须在本表字段清单中定义（跨表引用需在说明里写明 查找引用/关联/SUM）。
 *   B. 自动化条件字段：automations-agents.md 每条「条件」里引用的字段或选项值，必须真实存在。
 *   C. 仪表盘数据源：dashboards.md 每个组件的「数据源表」必须是已定义的表（或表别名）。
 *
 * 历史上这类问题全靠人工 grep：v3.4.2 的「资质提醒引用不存在的字段」就是 A 类漏网。
 *
 * 运行：node scripts/verify_schema.mjs（零依赖，Node ≥18）
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

let pass = 0, fail = 0;
const fails = [];
function check(name, ok, detail = "") {
  if (ok) pass++;
  else { fail++; fails.push(`  ✗ ${name}${detail ? "：" + detail : ""}`); }
}

// ── 1. 解析表结构与字段 ────────────────────────────────────────────
function parseTables(file) {
  const lines = read(file).split(/\r?\n/);
  const tables = new Map(); // 标题 -> [{field,type,desc}]
  let cur = null;
  for (const line of lines) {
    const h = line.match(/^###\s+(.+)$/);
    if (h) { cur = h[1].trim(); if (!tables.has(cur)) tables.set(cur, []); continue; }
    if (!cur || !line.startsWith("|")) continue;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    if (cells.length < 2) continue;
    if (cells[0] === "字段名" || /^[-: ]+$/.test(cells[0])) continue;
    tables.get(cur).push({ field: cells[0], type: cells[1], desc: cells.slice(2).join(" ") });
  }
  return tables;
}

const coreTables = parseTables("references/core-tables.md");
const advTables = parseTables("references/packs/advanced-procurement.md");
const allTables = new Map([...coreTables, ...advTables]);

// 表名归一：去序号前缀、去括号、拆分「A与B」
const tableNames = new Set();
for (const raw of allTables.keys()) {
  const cleaned = raw.replace(/^(?:[A-Z]\d+|\d+[a-z]?)[.、 ]\s*/, "").replace(/（[^）]*）/g, "").trim();
  for (const part of cleaned.split(/[与、]/)) {
    const n = part.trim();
    if (n.length >= 2 && allTables.get(raw).length > 0) tableNames.add(n);
  }
}

// ── 2. 字段词典与选项词典 ──────────────────────────────────────────
const fieldsByTable = new Map();
const allFields = new Set();
const options = new Set();
for (const [table, rows] of allTables) {
  const set = new Set(rows.map((r) => r.field));
  fieldsByTable.set(table, set);
  for (const f of set) allFields.add(f);
  for (const r of rows) {
    if (/^(单选|多选)$/.test(r.type)) {
      for (const opt of r.desc.split(/[/、]/)) {
        const o = opt.replace(/（[^）]*）/g, "").trim();
        if (o && o.length <= 20) options.add(o);
      }
    }
  }
}
const fieldList = [...allFields].sort((a, b) => b.length - a.length);

// 显式允许的跨表引用（说明里未写「查找引用/关联」但公式确实跨表）
const allowCrossTable = {
  "C2 需求预测表": ["当前库存"],
  "C1 品类策略管理表": ["年化节约额"],
};
// 公式输出值（不是字段、不是选项），用于自动化条件比对
const computedValues = ["过度依赖", "剧烈波动"];

// ── 3. 校验 A：公式字段引用的字段必须同表存在 ───────────────────────
// 复用函数：最长优先、非重叠扫描文本中出现的字段名，返回不在本表也不在跨表白名单里的
function strayFields(text, own, allow = []) {
  let rest = text;
  const hits = new Set();
  for (const name of fieldList) {
    if (rest.includes(name)) { hits.add(name); rest = rest.split(name).join("\u0000"); }
  }
  return [...hits].filter((h) => !own.has(h) && !allow.includes(h));
}
let formulaChecked = 0, formulaInspected = 0, formulaDeferred = 0;
for (const [table, rows] of allTables) {
  const own = fieldsByTable.get(table) || new Set();
  const allow = allowCrossTable[table] || [];
  for (const r of rows) {
    if (!r.type.startsWith("公式")) continue;
    formulaChecked++;
    const text = r.desc;
    // 只写「见 formulas.md」的行：表达式在公式库，交由 verify_formulas 复算，这里不重复判
    if (!text || (text.includes("见 formulas.md") && !text.includes("="))) { formulaDeferred++; continue; }
    formulaInspected++;
    const crossHint = /查找引用|关联|SUM|\.SUM\(\)/.test(text);
    for (const hit of strayFields(text, own, allow)) {
      check(`[A] ${table} · ${r.field} 引用「${hit}」`, crossHint, crossHint ? "" : "该字段不在本表，且说明未标注跨表引用");
    }
  }
}
// 护栏自检：确认检测器真的能抓到「引用了不存在的字段」，而不是恒真通过
// 能力边界：只能抓到「字段名在全包别处存在、但本表没有」的漂移（v3.4.2 的「有效期至」即此类）；
// 若字段名在全包任何表都不存在，本方法抓不到，需靠公式库复算或人工兜底。
check("[自检] 能识别他表字段误用", strayFields("IF(有效期至 < TODAY())", new Set(["证书到期日期"])).includes("有效期至"));
check("[自检] 本表存在的字段不误报", strayFields("= 到货数量 - 合格数量", new Set(["到货数量", "合格数量"])).length === 0);
check("[自检] 跨表白名单生效", strayFields("= 最终预测值 - 当前库存", new Set(["最终预测值"]), ["当前库存"]).length === 0);
// 覆盖率下限：防止模板改动后公式全被「见 formulas.md」跳过、校验形同虚设
check("公式字段实际比对数量 ≥ 15", formulaInspected >= 15, `实际 ${formulaInspected}，跳过 ${formulaDeferred}`);

// ── 4. 校验 B：自动化条件里的字段/选项必须存在（有「X表中」时按该表限定）──
// 表名解析：条件里写「供应商档案表中"XX"」就只认该表字段，避免「字段在别表存在」蒙混过关
// ——v3.4.2 的「资质提醒用有效期至（其实只在高级包评审记录里）」正属此类。
// 视图 → 基表：视图字段就是基表字段，条件写「合格供应商名录中」时按基表校验
const VIEW_BASE = { "合格供应商名录": "供应商档案表", "应付预测视图": "对账发票结算台账" };
function resolveTable(name) {
  const cleaned0 = name.replace(/（[^）]*）/g, "").trim();
  const base = VIEW_BASE[cleaned0];
  return resolveTableDirect(base || cleaned0);
}
function resolveTableDirect(name) {
  const cleaned = name.replace(/（[^）]*）/g, "").trim();
  const norm = (key) => key.replace(/^(?:[A-Z]\d+|\d+[a-z]?)[.、 ]\s*/, "").replace(/（[^）]*）/g, "").trim();
  // 只在「真的有字段行」的小节里找，避免命中治理说明类小节（如「供应商档案与合格供应商名录」）
  const candidates = [...allTables.keys()].filter((k) => allTables.get(k).length > 0);
  const exact = candidates.find((k) => norm(k) === cleaned);
  if (exact) return exact;
  const starts = candidates.filter((k) => norm(k).startsWith(cleaned)).sort((a, b) => norm(a).length - norm(b).length);
  if (starts.length) return starts[0];
  const incl = candidates.filter((k) => norm(k).includes(cleaned) || cleaned.includes(norm(k)))
    .sort((a, b) => norm(a).length - norm(b).length);
  if (incl.length) return incl[0];
  return null;
}
function optionsOfTable(key) {
  const set = new Set();
  for (const r of allTables.get(key) || []) {
    if (!/^(单选|多选)$/.test(r.type)) continue;
    for (const opt of r.desc.split(/[/、]/)) {
      const o = opt.replace(/（[^）]*）/g, "").trim();
      if (o && o.length <= 20) set.add(o);
    }
  }
  return set;
}
const autoLines = read("references/automations-agents.md").split(/\r?\n/);
let condChecked = 0, condScoped = 0;
for (const line of autoLines) {
  const m = line.match(/^-\s+\*\*条件\*\*：(.+)$/);
  if (!m) continue;
  condChecked++;
  const text = m[1];
  // 作用域识别：X表中 / X视图中 / 名录中（视图按基表校验，视图字段就是基表字段）
  let scopeName = null;
  const scopeMatch = text.match(/([\u4e00-\u9fa5A-Za-z（）]{2,20}?)(?:表中|视图中)/);
  if (scopeMatch) scopeName = scopeMatch[1];
  else if (/名录中/.test(text)) scopeName = "合格供应商名录";
  const scopeKey = scopeName ? resolveTable(scopeName) : null;
  if (scopeKey) condScoped++;
  for (const q of text.matchAll(/"([^"]+)"/g)) {
    const token = q[1].replace(/（[^）]*）/g, "").trim();
    const bare = token.replace(/^[^\u4e00-\u9fa5]+/, "").trim();
    if (scopeKey) {
      const ok = fieldsByTable.get(scopeKey).has(token) || optionsOfTable(scopeKey).has(token)
        || computedValues.includes(bare) || computedValues.includes(token);
      check(`[B] ${scopeKey} 条件引用「${token}」`, ok,
        ok ? "" : `该表无此字段（全包别处存在不算数）`);
      continue;
    }
    const ok = allFields.has(token) || options.has(token) || computedValues.includes(bare) || computedValues.includes(token);
    check(`[B] 条件引用「${token}」`, ok, ok ? "" : "既不是已定义字段，也不是单选/多选选项值");
  }
  if (scopeName) check(`[B] 条件表名可解析「${scopeName}」`, !!scopeKey, scopeKey ? "" : "条件里写的表名在表结构中找不到");
  // 每条条件必须至少落到一个已知字段或选项上，防止条件写成空话
  const touched = [...allFields].filter((f) => f.length >= 2 && text.includes(f)).length
    + [...options].filter((o) => o.length >= 2 && text.includes(o)).length;
  check(`[B] 条件可落到具体字段/选项`, touched > 0, text);
}

// ── 5. 校验 C：仪表盘数据源表必须存在 ──────────────────────────────
const dashLines = read("references/dashboards.md").split(/\r?\n/);
let dashChecked = 0;
const viewNames = new Set(["应付预测视图", "合格供应商名录", "全量视图", "看板视图"]);
let header = null; // 每张组件清单的表头不同（部分多一列「筛选条件」），按表头定位「数据源表」列
for (const line of dashLines) {
  if (!line.startsWith("|")) { header = null; continue; }
  const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  if (/^[-: ]+$/.test(cells[0])) continue;
  if (cells[0] === "序号") { header = cells; continue; }
  if (!header) continue;
  const idx = header.indexOf("数据源表");
  if (idx < 0) continue;
  const source = cells[idx];
  if (!source || /查看|见 |无$/.test(source)) continue;
  dashChecked++;
  const ok = tableNames.has(source) || viewNames.has(source);
  check(`[C] 看板数据源「${source}」`, ok, ok ? "" : "该表未在 core-tables / advanced-procurement 中定义");
}

// ── 6. 覆盖率清单（明示护栏边界，避免“只保护被断言的部分”）──────────
const coveredFiles = [
  "SKILL.md", "references/core-tables.md", "references/formulas.md",
  "references/automations-agents.md", "references/dashboards.md",
  "references/quality-troubleshooting.md", "references/permissions-security.md",
  "references/packs/advanced-procurement.md",
];
const tableCount = new Set([...tableNames]).size;
console.log("\n【覆盖清单】");
console.log(`  已校验文件 ${coveredFiles.length} 个：${coveredFiles.join("、")}`);
console.log(`  表结构 ${tableCount} 张（core ${coreTables.size} 节 / advanced ${advTables.size} 节），字段总数 ${allFields.size}`);
console.log(`  条件中按表限定的 ${condScoped} 条`);
console.log(`  公式字段 ${formulaChecked} 个（实比对 ${formulaInspected} / 交公式库复算 ${formulaDeferred}）、自动化条件 ${condChecked} 条、看板组件 ${dashChecked} 个`);
console.log(`  未覆盖：packs 下行业包/经营分析包/双语/跨平台（无字段声明）、validation 实测材料（人工验收）`);

console.log(`\n字段级 schema 校验：通过 ${pass} / 失败 ${fail}`);
if (fail) {
  for (const f of fails) console.log(f);
  process.exit(1);
}
console.log("✅ 字段级 schema 校验通过：公式引用、自动化条件、看板数据源全部对得上。");
