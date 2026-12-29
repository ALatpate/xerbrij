/* ===== file names ===== */
const nameCache = new Map(),
  xbKey = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "");
function cleanName(s) {
  let v = String(s || "")
      .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ")
      .replace(/_+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    o;
  do {
    o = v;
    v = v
      .replace(/\s*\((\d{1,3}|copy)\)$/i, "")
      .replace(/\s*-\s*copy$/i, "")
      .replace(/[\s.\-]+$/, "")
      .trim();
  } while (v !== o);
  if (!/\s/.test(v)) v = v.replace(/---+/g, " - ");
  return v || "Programme";
}
const revisionOf = (s) =>
  /(?:\s+-\s+|\s+|-)((?:rev(?:ision)?\.?\s*|[RDVPCT])\d{1,3}[a-z]?)$/i.exec(cleanName(s))?.[1] || "";
function shortName(s) {
  let v = cleanName(s);
  const r = revisionOf(v);
  if (r) v = v.slice(0, v.length - r.length).replace(/[\s\-–]+$/, "") || v;
  if (v.length > 60)
    v = v
      .slice(0, 60)
      .replace(/\s+\S*$/, "")
      .replace(/[\s\-–(]+$/, "");
  return v;
}
function xbRemember(file, sch) {
  const stem = String(file || "").replace(/\.[^.]+$/, ""),
    s = shortName(stem);
  for (const k of [stem, sch?.projectId, sch?.projectName]) k && nameCache.set(xbKey(k), s);
}
const programmeName = (s) => nameCache.get(xbKey(s)) || shortName(s);
const XB_LABEL = [
  ["engine-audit", "Conversion Log"],
  ["evm-series", "EVM Series"],
  ["evm-activities", "EVM Activities"],
  ["evm-report", "EVM Report"],
  ["evm-workbook", "EVM Workbook"],
  ["qsra-report", "Risk Report"],
  ["qsra-workbook", "Risk Workbook"],
  ["schedule-risk-analysis", "Risk Report"],
  ["critical-paths", "Critical Path Report"],
  ["graph", "Logic Graph"],
  ["paths", "Critical Paths"],
  ["programme-report", "Programme Report"],
  ["quality-drilldown", "DCMA Findings"],
  ["schedule-quality", "DCMA Report"],
  ["dcma-assessment", "DCMA Report"],
  ["assessment-check", "Assessment Check"],
  ["decision-memo", "Decision Memo"],
  ["evaluation-report", "Evaluation Report"],
  ["comparison", "Comparison"],
  ["assessment", "Assessment"],
  ["activities", "Activity List"],
];
function exportFileName(name) {
  const m = /^(.*)(\.[A-Za-z0-9]{2,5})$/.exec(name);
  if (!m) return name;
  const [, b, x] = m,
    q = /^(risk-register-template|evm-data-pack|dcma-settings)-(.+)$/.exec(b);
  if (q)
    return `${q[2] === "template" ? "" : programmeName(q[2]) + " - "}${
      {
        "risk-register-template": "Risk Register Template",
        "evm-data-pack": "EVM Data Pack",
        "dcma-settings": q[2] === "template" ? "DCMA Settings Template" : "DCMA Settings",
      }[q[1]]
    }${x}`;
  const one = {
    "risk-register-template": "Risk Register Template",
    "evm-data-pack": "EVM Data Pack",
    "qsra-results": "Risk Results",
    "conversion-report": "Conversion Report",
  }[b];
  if (one) return one + x;
  for (const [k, l] of XB_LABEL)
    if (b.endsWith("-" + k)) return `${programmeName(b.slice(0, -k.length - 1))} - ${l}${x}`;
  return name;
}

export { cleanName, revisionOf, shortName, xbRemember, programmeName, exportFileName };
