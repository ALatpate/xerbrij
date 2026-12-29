// Writes the five Aurora Research Centre sample programmes in public/samples.
// The building, the people and every date are invented. Run: node scripts/make-samples.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/samples");
const DAY = 864e5;
const utc = (s) => Date.parse(s + "T00:00:00Z");
const iso = (t) => new Date(t).toISOString().slice(0, 10);

/* ---------- calendar: Monday to Friday, 08:00 to 16:00, with a winter break ---------- */
const HOLIDAYS = ["2025-12-24", "2025-12-25", "2025-12-26", "2025-12-29", "2025-12-30", "2025-12-31", "2026-01-01",
  "2026-04-03", "2026-04-06", "2026-12-24", "2026-12-25", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
  "2027-01-01", "2027-03-26", "2027-03-29", "2027-12-24", "2027-12-27", "2027-12-28", "2027-12-29", "2027-12-30", "2027-12-31"];
const off = new Set(HOLIDAYS);
const days = [];
for (let t = utc("2025-06-02"); t < utc("2029-06-01"); t += DAY) {
  const w = new Date(t).getUTCDay();
  if (w && w < 6 && !off.has(iso(t))) days.push(t);
}
const dayIndex = (s) => days.findIndex((t) => t >= utc(s));

/* ---------- the programme: [id, name, days, predecessors, crew, notes] ---------- */
const WBS = [];
const ACTS = [];
const work = (code, name, list) => {
  WBS.push({ code, name });
  for (const [id, title, dur, preds = "", crew = 0] of list)
    ACTS.push({ id, name: title, dur, wbs: code, crew, preds: preds.split(" ").filter(Boolean).map((p) => {
      const [, pid, type = "FS", lag = "0"] = p.match(/^([A-Z]+\d+)(?::(FS|SS|FF|SF))?([+-]\d+)?$/);
      return { id: pid, type, lag: +lag };
    }) });
};
work("KEY", "Key milestones", [
  ["KM100", "Funding approved", 0], ["KM200", "Planning permission granted", 0, "PL140"],
  ["KM300", "Start on site", 0, "KM200 EN150 PR120"], ["KM400", "Structure complete", 0, "ST440"],
  ["KM500", "Building weathertight", 0, "EV130 EV150"], ["KM600", "Permanent power on", 0, "UT150"],
  ["KM700", "Practical completion", 0, "CX160 EX140 LA140"], ["KM800", "First researchers move in", 0, "HO130"],
]);
work("PLAN", "Planning and permits", [
  ["PL100", "Prepare planning application", 30, "KM100"], ["PL110", "Public consultation", 15, "PL100:SS+10"],
  ["PL120", "Submit planning application", 1, "PL100 PL110"], ["PL130", "Authority review", 60, "PL120"],
  ["PL140", "Answer conditions and receive decision", 15, "PL130"], ["PL150", "Building control approval", 25, "EN130 PL140"],
]);
work("ENG", "Design", [
  ["EN100", "Concept design", 30, "KM100"], ["EN110", "Site and ground surveys", 20, "KM100:FS+5"],
  ["EN120", "Developed design", 40, "EN100 EN110"], ["EN130", "Structural design", 35, "EN120:SS+20"],
  ["EN140", "Building services design", 45, "EN120:SS+20"], ["EN150", "Foundation drawings issued", 10, "EN130"],
  ["EN160", "Laboratory design", 40, "EN120"], ["EN170", "Facade design", 30, "EN120"],
]);
work("PROC", "Buying and manufacture", [
  ["PR100", "Contractor bids", 30, "EN120"], ["PR110", "Bid review", 15, "PR100"], ["PR120", "Award main contract", 5, "PR110"],
  ["PR200", "Purchase order: structural steel", 5, "EN130 PR110"], ["PR210", "Manufacture structural steel", 55, "PR200"], ["PR220", "Deliver structural steel", 5, "PR210"],
  ["PR300", "Purchase order: facade panels", 5, "EN170 PR120"], ["PR310", "Manufacture facade panels", 85, "PR300"], ["PR320", "Deliver facade panels", 10, "PR310"],
  ["PR400", "Purchase order: switchgear and transformer", 5, "EN140 PR110"], ["PR410", "Manufacture switchgear and transformer", 180, "PR400"], ["PR420", "Factory test: switchgear", 5, "PR410"], ["PR430", "Deliver switchgear and transformer", 5, "PR420"],
  ["PR500", "Purchase order: air handling units", 5, "EN140 PR120"], ["PR510", "Manufacture air handling units", 110, "PR500"], ["PR520", "Deliver air handling units", 5, "PR510"],
  ["PR600", "Purchase order: standby generator", 5, "EN140 PR120"], ["PR610", "Manufacture standby generator", 150, "PR600"], ["PR620", "Deliver standby generator", 3, "PR610"],
  ["PR700", "Purchase order: laboratory benches", 5, "EN160 PR120"], ["PR710", "Manufacture laboratory benches", 60, "PR700:FS+60"], ["PR720", "Deliver laboratory benches", 5, "PR710"],
]);
work("UTIL", "Utilities", [
  ["UT100", "Apply for grid connection", 20, "EN100"], ["UT110", "Grid operator designs the connection", 60, "UT100"],
  ["UT120", "Lay incoming power cables", 25, "UT110 SI130", 6], ["UT130", "Substation building", 45, "FN130", 8],
  ["UT140", "Install switchgear and transformer", 25, "PR430 UT130", 6], ["UT150", "Test and switch on permanent power", 15, "UT120 UT140", 4],
  ["UT160", "Water and drainage connections", 20, "SI130", 5],
]);
work("SITE", "Site preparation", [
  ["SI100", "Site set-up", 10, "KM300", 8], ["SI110", "Clear the site", 8, "SI100", 6],
  ["SI120", "Bulk excavation", 18, "SI110:SS+4", 10], ["SI130", "Site roads and drainage", 20, "SI120:SS+8", 8],
]);
work("FND", "Foundations", [
  ["FN100", "Piling", 25, "SI120 PL150", 12], ["FN110", "Pile caps", 20, "FN100:SS+12", 14],
  ["FN120", "Ground beams", 18, "FN110:SS+8", 14], ["FN130", "Ground floor slab", 15, "FN110 FN120", 16],
]);
work("STR", "Structure", [
  ["ST100", "Erect steel: level 1", 12, "FN130 PR220", 12], ["ST110", "Floor deck and concrete: level 1", 10, "ST100:SS+6", 14],
  ["ST200", "Erect steel: level 2", 12, "ST100", 12], ["ST210", "Floor deck and concrete: level 2", 10, "ST200:SS+6 ST110", 14],
  ["ST300", "Erect steel: level 3", 12, "ST200", 12], ["ST310", "Floor deck and concrete: level 3", 10, "ST300:SS+6 ST210", 14],
  ["ST400", "Erect steel: roof and plant deck", 10, "ST300", 12], ["ST410", "Roof deck", 10, "ST400 ST310", 12],
  ["ST420", "Stair cores", 40, "ST100:SS+10", 8], ["ST430", "Fire protection to steel", 25, "ST310", 8],
  ["ST440", "Structure survey and handover", 3, "ST410 ST420 ST430"],
]);
work("ENV", "Envelope", [
  ["EV100", "Facade brackets", 25, "ST210", 8], ["EV110", "Facade panels: levels 1 and 2", 30, "EV100:SS+10 PR320", 12],
  ["EV120", "Facade panels: level 3 and roof edge", 20, "EV110", 12], ["EV130", "Seal and water test the facade", 10, "EV120", 6],
  ["EV140", "Roof waterproofing", 18, "ST410", 8], ["EV150", "Roof lights and doors", 10, "EV140", 6],
]);
work("MEP", "Building services", [
  ...[1, 2, 3].flatMap((n) => [
    [`ME${n}00`, `Main pipework and ducts: level ${n}`, 28, n === 1 ? "ST110:FS+10" : `ME${n - 1}00:SS+14 ST${n}10`, 14],
    [`ME${n}10`, `Cable trays and wiring: level ${n}`, 26, `ME${n}00:SS+10`, 12],
    [`ME${n}20`, `Services tests before closing walls: level ${n}`, 6, `ME${n}00 ME${n}10`, 4],
  ]),
  ["ME400", "Set air handling units on the roof", 6, "PR520 ST410", 8], ["ME410", "Plant room pipework", 35, "ME400", 12],
  ["ME420", "Install standby generator", 12, "PR620 FN130", 6], ["ME430", "Building controls wiring", 40, "ME310 ME410:SS+10", 8],
]);
work("FIT", "Fit-out", [
  ...[1, 2, 3].flatMap((n) => [
    [`FT${n}00`, `Partitions: level ${n}`, 20, `ME${n}20 ${n === 1 ? "KM500" : `FT${n - 1}00`}`, 12],
    [`FT${n}10`, `Ceilings and lighting: level ${n}`, 18, `FT${n}00:SS+10`, 10],
    [`FT${n}20`, `Floor finishes and paint: level ${n}`, 16, `FT${n}00 FT${n}10:SS+8`, 10],
  ]),
]);
work("LAB", "Laboratories", [
  ["LA100", "Laboratory benches: level 1", 15, "PR720 FT120", 8], ["LA110", "Laboratory benches: level 2", 15, "LA100 FT220", 8],
  ["LA120", "Laser hall: vibration-free floor", 25, "FN130 KM500", 8], ["LA130", "Specialist gas pipework", 30, "FT110 LA100:SS+5", 6],
  ["LA140", "Laboratory safety certificate", 10, "LA110 LA120 LA130 CX130"],
]);
work("CX", "Testing and commissioning", [
  ["CX100", "Test the electrical systems", 20, "KM600 ME310 FT310", 8], ["CX110", "Test heating and cooling", 25, "ME410 KM600", 8],
  ["CX120", "Balance air flows", 20, "CX110 FT320", 6], ["CX130", "Test controls and alarms", 20, "ME430 CX100", 6],
  ["CX140", "Standby generator load test", 5, "ME420 CX100", 4], ["CX150", "Whole-building power loss test", 5, "CX120 CX130 CX140", 10],
  ["CX160", "Fix snags and close out tests", 15, "CX150", 10],
]);
work("EXT", "External works", [
  ["EX100", "Entrance plaza", 30, "EV130", 8], ["EX110", "Car park and cycle stands", 25, "UT160 EV130:FS+10", 8],
  ["EX120", "Planting", 20, "EX100", 5], ["EX130", "External lighting", 12, "EX110 KM600", 4], ["EX140", "Highway works", 20, "EX110", 6],
]);
work("HAND", "Handover", [
  ["HO100", "Operating manuals", 40, "CX100:SS+5"], ["HO110", "Train the building team", 10, "CX150"],
  ["HO120", "Final inspection and certificates", 10, "KM700 HO100 HO110 EX120 EX130"], ["HO130", "Furniture and move-in", 20, "HO120", 8],
]);

/* ---------- critical path method in whole working days ---------- */
const byId = new Map(ACTS.map((a) => [a.id, a]));
function order(list) {
  const out = [], seen = new Map();
  const visit = (a) => {
    if (seen.get(a.id) === 1) throw Error("loop at " + a.id);
    if (seen.has(a.id)) return;
    seen.set(a.id, 1);
    a.preds.forEach((p) => visit(list.get(p.id)));
    seen.set(a.id, 2);
    out.push(a);
  };
  list.forEach(visit);
  return out;
}
/** es and ef are boundaries: a 5-day job that starts on day 10 has es 10 and ef 15. */
function schedule(acts, dataDay) {
  const seq = order(acts), r = new Map();
  for (const a of seq) {
    if (a.af != null) { r.set(a.id, { es: a.as, ef: a.af, left: 0, done: true }); continue; }
    const left = a.left ?? a.dur;
    let es = dataDay;
    for (const p of a.preds) {
      const q = r.get(p.id), started = a.as != null;
      if (p.type === "FS") { if (!q.done) es = Math.max(es, q.ef + p.lag); else if (!started) es = Math.max(es, q.ef + p.lag); }
      if (p.type === "SS" && !started) es = Math.max(es, (q.actualStart ?? q.es) + p.lag);
      if (p.type === "FF") es = Math.max(es, q.ef + p.lag - left);
    }
    r.set(a.id, { es, ef: es + left, left, done: false, actualStart: a.as });
  }
  const end = Math.max(...[...r.values()].map((x) => x.ef));
  for (const a of [...seq].reverse()) {
    const x = r.get(a.id);
    if (x.done) continue;
    let lf = end;
    for (const s of seq) for (const p of s.preds) if (p.id === a.id) {
      const q = r.get(s.id);
      if (q.done) continue;
      if (p.type === "FS") lf = Math.min(lf, q.ls - p.lag);
      if (p.type === "SS") lf = Math.min(lf, q.ls - (a.as != null ? Math.max(0, p.lag - (dataDay - a.as)) : p.lag) + x.left);
      if (p.type === "FF") lf = Math.min(lf, q.lf - p.lag);
    }
    x.lf = lf; x.ls = lf - x.left;
  }
  return { r, end };
}

/* ---------- write one XER ---------- */
const HOURS = 8;
const at = (i, finish) => (finish ? `${iso(days[i - 1])} 16:00` : `${iso(days[i])} 08:00`);
function calendarData() {
  const shift = "(0||0(s|08:00|f|16:00)())", serial = (s) => Math.round((utc(s) - Date.UTC(1899, 11, 30)) / DAY);
  const week = [1, 2, 3, 4, 5, 6, 7].map((d) => `(0||${d}()(${d > 1 && d < 7 ? shift : ""}))`).join("");
  return `(0||CalendarData()((0||DaysOfWeek()(${week}))(0||VIEW(ShowTotal|N)())(0||Exceptions()(${HOLIDAYS.map((h, i) => `(0||${i}(d|${serial(h)})())`).join("")}))))`;
}
function write(file, title, rev, acts, dataDay, { notes = {}, force = {} } = {}) {
  const { r, end } = schedule(acts, dataDay), L = [];
  const table = (name, fields, rows) => { L.push(`%T\t${name}`, `%F\t${fields.join("\t")}`); rows.forEach((x) => L.push("%R\t" + fields.map((f) => x[f] ?? "").join("\t"))); };
  const P = 100 + rev, uid = new Map([...acts.keys()].map((k, i) => [k, 1000 + i])), wid = new Map(WBS.map((w, i) => [w.code, 11 + i]));
  L.push(["ERMHDR", "19.12", iso(days[dataDay]), "Project", "planner", "Sample Planner", "dbxDatabaseNoName", "Project Management", "EUR"].join("\t"));
  table("CURRTYPE", ["curr_id", "decimal_digit_cnt", "curr_symbol", "decimal_symbol", "digit_group_symbol", "pos_curr_fmt_type", "neg_curr_fmt_type", "curr_type", "curr_short_name", "group_digit_cnt", "base_exch_rate"],
    [{ curr_id: 1, decimal_digit_cnt: 2, curr_symbol: "€", decimal_symbol: ".", digit_group_symbol: ",", pos_curr_fmt_type: "#1.1", neg_curr_fmt_type: "(#1.1)", curr_type: "Euro", curr_short_name: "EUR", group_digit_cnt: 3, base_exch_rate: 1 }]);
  table("PROJECT", ["proj_id", "fy_start_month_num", "rsrc_self_add_flag", "allow_complete_flag", "rsrc_multi_assign_flag", "checkout_flag", "project_flag", "step_complete_flag", "cost_qty_recalc_flag", "batch_sum_flag", "name_sep_char", "def_complete_pct_type", "proj_short_name", "task_code_base", "task_code_step", "critical_drtn_hr_cnt", "last_recalc_date", "plan_start_date", "scd_end_date", "add_date", "def_duration_type", "task_code_prefix", "def_qty_type", "critical_path_type", "def_rate_type", "clndr_id"],
    [{ proj_id: P, fy_start_month_num: 1, rsrc_self_add_flag: "Y", allow_complete_flag: "Y", rsrc_multi_assign_flag: "Y", checkout_flag: "N", project_flag: "Y", step_complete_flag: "N", cost_qty_recalc_flag: "N", batch_sum_flag: "Y", name_sep_char: ".", def_complete_pct_type: "CP_Drtn", proj_short_name: `AURORA-${title}`, task_code_base: 1000, task_code_step: 10, critical_drtn_hr_cnt: 0, last_recalc_date: at(dataDay), plan_start_date: at(dayIndex("2025-09-01")), scd_end_date: at(end, true), add_date: at(dataDay), def_duration_type: "DT_FixedDUR2", task_code_prefix: "A", def_qty_type: "QT_Hour", critical_path_type: "CT_TotFloat", def_rate_type: "COST_PER_QTY", clndr_id: 1 }]);
  table("CALENDAR", ["clndr_id", "default_flag", "clndr_name", "proj_id", "base_clndr_id", "last_chng_date", "clndr_type", "day_hr_cnt", "week_hr_cnt", "month_hr_cnt", "year_hr_cnt", "rsrc_private", "clndr_data"],
    [{ clndr_id: 1, default_flag: "Y", clndr_name: "Five-day week", last_chng_date: at(dataDay), clndr_type: "CA_Base", day_hr_cnt: 8, week_hr_cnt: 40, month_hr_cnt: 172, year_hr_cnt: 2000, rsrc_private: "N", clndr_data: calendarData() }]);
  table("SCHEDOPTIONS", ["schedoptions_id", "proj_id", "sched_outer_depend_type", "sched_open_critical_flag", "sched_lag_early_start_flag", "sched_retained_logic", "sched_setplantoforecast", "sched_float_type", "sched_calendar_on_relationship_lag", "sched_use_expect_end_flag", "sched_progress_override"],
    [{ schedoptions_id: P, proj_id: P, sched_outer_depend_type: "SD_None", sched_open_critical_flag: "N", sched_lag_early_start_flag: "Y", sched_retained_logic: "Y", sched_setplantoforecast: "N", sched_float_type: "FT_FF", sched_calendar_on_relationship_lag: "rcal_Predecessor", sched_use_expect_end_flag: "Y", sched_progress_override: "N" }]);
  const wbs = (x) => ({ proj_id: P, obs_id: "", est_wt: 1, sum_data_flag: "Y", status_code: "WS_Open", phase_id: "", ...x });
  table("PROJWBS", ["wbs_id", "proj_id", "seq_num", "est_wt", "proj_node_flag", "sum_data_flag", "status_code", "wbs_short_name", "wbs_name", "parent_wbs_id"],
    [wbs({ wbs_id: 10, seq_num: 0, proj_node_flag: "Y", wbs_short_name: `AURORA-${title}`, wbs_name: `Aurora Research Centre, ${title}` }), ...WBS.map((w, i) => wbs({ wbs_id: 11 + i, seq_num: i + 1, proj_node_flag: "N", wbs_short_name: w.code, wbs_name: w.name, parent_wbs_id: 10 }))]);
  table("RSRC", ["rsrc_id", "parent_rsrc_id", "clndr_id", "rsrc_seq_num", "rsrc_name", "rsrc_short_name", "def_qty_per_hr", "active_flag", "auto_compute_act_flag", "ot_flag", "curr_id", "rsrc_type"],
    [{ rsrc_id: 1, clndr_id: 1, rsrc_seq_num: 1, rsrc_name: "Site labour", rsrc_short_name: "LAB", def_qty_per_hr: 1, active_flag: "Y", auto_compute_act_flag: "Y", ot_flag: "N", curr_id: 1, rsrc_type: "RT_Labor" }]);
  const status = (a) => (a.af != null ? "TK_Complete" : a.as != null ? "TK_Active" : "TK_NotStart");
  const tasks = [...acts.values()].map((a) => {
    const x = r.get(a.id), ms = a.dur === 0, fin = ms && a.id !== "KM100", h = (n) => n * HOURS, f = force[a.id];
    const s = (i) => (fin ? at(i, true) : at(i)), e = (i) => (ms && !fin ? at(i) : at(i, true));
    const row = { task_id: uid.get(a.id), proj_id: P, wbs_id: wid.get(a.wbs), clndr_id: 1, phys_complete_pct: a.af != null ? 100 : 0, rev_fdbk_flag: "N", est_wt: 1, lock_plan_flag: "N", auto_compute_act_flag: "Y", complete_pct_type: "CP_Drtn", task_type: ms ? (fin ? "TT_FinMile" : "TT_Mile") : "TT_Task", duration_type: "DT_FixedDUR2", status_code: status(a), task_code: a.id, task_name: a.name,
      remain_drtn_hr_cnt: h(x.left), target_drtn_hr_cnt: h(a.dur), target_work_qty: a.crew * a.dur * HOURS || 0, remain_work_qty: a.crew * x.left * HOURS || 0, act_work_qty: a.crew * (a.dur - x.left) * HOURS || 0,
      act_start_date: a.as != null ? s(a.as) : "", act_end_date: a.af != null ? e(a.af) : "", target_start_date: s(a.as ?? x.es), target_end_date: e(x.ef), priority_type: "PT_Normal", float_path: "", cstr_type: a.cstr?.type, cstr_date: a.cstr?.date, driving_path_flag: "N" };
    if (!x.done) Object.assign(row, { total_float_hr_cnt: h(x.ls - x.es), free_float_hr_cnt: 0, early_start_date: s(x.es), early_end_date: e(x.ef), late_start_date: s(x.ls), late_end_date: e(x.lf), restart_date: s(x.es), reend_date: e(x.ef), rem_late_start_date: s(x.ls), rem_late_end_date: e(x.lf), driving_path_flag: x.ls === x.es ? "Y" : "N" });
    if (f) for (const k of Object.keys(row)) if (/^(early|target|restart|reend)_?(start|end)?_?date$/.test(k) && row[k]) row[k] = /end/.test(k) ? f[1] : f[0];
    return row;
  });
  table("TASK", ["task_id", "proj_id", "wbs_id", "clndr_id", "phys_complete_pct", "rev_fdbk_flag", "est_wt", "lock_plan_flag", "auto_compute_act_flag", "complete_pct_type", "task_type", "duration_type", "status_code", "task_code", "task_name", "rsrc_id", "total_float_hr_cnt", "free_float_hr_cnt", "remain_drtn_hr_cnt", "act_work_qty", "remain_work_qty", "target_work_qty", "target_drtn_hr_cnt", "target_equip_qty", "act_equip_qty", "remain_equip_qty", "cstr_date", "act_start_date", "act_end_date", "late_start_date", "late_end_date", "expect_end_date", "early_start_date", "early_end_date", "restart_date", "reend_date", "target_start_date", "target_end_date", "rem_late_start_date", "rem_late_end_date", "cstr_type", "priority_type", "suspend_date", "resume_date", "float_path", "float_path_order", "guid", "tmpl_guid", "cstr_date2", "cstr_type2", "driving_path_flag"], tasks);
  let k = 1;
  table("TASKPRED", ["task_pred_id", "task_id", "pred_task_id", "proj_id", "pred_proj_id", "pred_type", "lag_hr_cnt"], [...acts.values()].flatMap((a) => a.preds.map((p) => ({ task_pred_id: k++, task_id: uid.get(a.id), pred_task_id: uid.get(p.id), proj_id: P, pred_proj_id: P, pred_type: "PR_" + p.type, lag_hr_cnt: p.lag * HOURS }))));
  table("TASKRSRC", ["taskrsrc_id", "task_id", "proj_id", "cost_qty_link_flag", "rsrc_id", "remain_qty", "target_qty", "remain_qty_per_hr", "target_qty_per_hr", "act_reg_qty", "relag_drtn_hr_cnt", "rsrc_type", "act_start_date", "act_end_date", "target_start_date", "target_end_date"],
    tasks.filter((t) => t.target_work_qty).map((t, i) => ({ taskrsrc_id: i + 1, task_id: t.task_id, proj_id: P, cost_qty_link_flag: "Y", rsrc_id: 1, remain_qty: t.remain_work_qty, target_qty: t.target_work_qty, remain_qty_per_hr: t.target_work_qty / t.target_drtn_hr_cnt, target_qty_per_hr: t.target_work_qty / t.target_drtn_hr_cnt, act_reg_qty: t.act_work_qty, relag_drtn_hr_cnt: 0, rsrc_type: "RT_Labor", act_start_date: t.act_start_date, act_end_date: t.act_end_date, target_start_date: t.target_start_date, target_end_date: t.target_end_date })));
  const N = Object.entries(notes);
  if (N.length) {
    table("MEMOTYPE", ["memo_type_id", "seq_num", "eps_flag", "proj_flag", "wbs_flag", "task_flag", "memo_type"], [{ memo_type_id: 1, seq_num: 0, eps_flag: "N", proj_flag: "Y", wbs_flag: "Y", task_flag: "Y", memo_type: "Notes" }]);
    table("TASKMEMO", ["memo_id", "task_id", "memo_type_id", "proj_id", "task_memo"], N.map(([id, text], i) => ({ memo_id: i + 1, task_id: uid.get(id), memo_type_id: 1, proj_id: P, task_memo: text })));
  }
  L.push("%E", "");
  fs.writeFileSync(path.join(OUT, file), Buffer.from(L.join("\r\n").replaceAll("€", "\x80"), "latin1"));
  const fin = r.get("KM800"), pc = r.get("KM700");
  console.log(file.padEnd(46), "data date", iso(days[dataDay]), "| completion", iso(days[pc.ef - 1]), "| move-in", iso(days[fin.ef - 1]), "| critical", [...acts.values()].filter((a) => { const x = r.get(a.id); return !x.done && x.ls <= x.es; }).length, "of", acts.size);
}

/* ---------- five issues of the same programme ---------- */
const clone = (m) => new Map([...m].map(([k, a]) => [k, { ...a, preds: a.preds.map((p) => ({ ...p })) }]));
let now = clone(byId);
const START = dayIndex("2025-09-01");
/** Move the data date: work before it becomes actual, at the pace the plan showed. */
function advance(acts, from, date) {
  const to = dayIndex(date), { r } = schedule(acts, from), next = clone(acts);
  for (const a of next.values()) {
    const x = r.get(a.id);
    if (x.done) continue;
    if (x.ef <= to && x.es < to) { a.as ??= x.es; a.af = x.ef; a.left = 0; }
    else if (x.es < to && a.dur) { a.as ??= x.es; a.left = x.ef - to; }
  }
  return [next, to];
}
const set = (id, change) => Object.assign(now.get(id), change);
const slower = (id, extra) => { const a = now.get(id); a.left = (a.left ?? a.dur) + extra; if (a.as == null) a.dur += extra; };

let dd = START;
write("Aurora Research Centre - Rev 01.xer", "REV01", 1, now, dd);

[now, dd] = advance(now, dd, "2026-02-02");
slower("PL140", 12); slower("PR210", 10); slower("PR310", 5);
write("Aurora Research Centre - Rev 02.xer", "REV02", 2, now, dd);

[now, dd] = advance(now, dd, "2026-06-01");
slower("PR410", 20); slower("FN100", 6); slower("PR310", 15); slower("EV100", 5);
write("Aurora Research Centre - Rev 03.xer", "REV03", 3, now, dd);

[now, dd] = advance(now, dd, "2026-10-05");
slower("PR410", 15); slower("ST200", 5); slower("ST430", 5); slower("EV110", 8);
set("CX120", { dur: 15 });
write("Aurora Research Centre - Rev 04.xer", "REV04", 4, now, dd);

/* The draft has faults planted on purpose, so that the issue check has something to find. */
[now, dd] = advance(now, dd, "2026-11-30");
slower("PR410", 10); slower("PR610", 12);
now.get("EX130").preds = [];                                                   // nothing drives it
now.get("HO120").preds = now.get("HO120").preds.filter((p) => p.id !== "EX130"); // and nothing follows it
now.get("LA130").preds.push({ id: "ME100", type: "FS", lag: -10 });               // a negative lag
set("FT100", { cstr: { type: "CS_MSO", date: "2027-03-01 08:00" } });              // a date that logic cannot move
set("CX150", { name: "Whole-building power loss test (TBC??)" });
write("Aurora Research Centre - Draft 05.xer", "DRAFT05", 5, now, dd, {
  notes: { PR410: "Sam Example says the factory is late again. Copied from the Borealis Tower programme.", LA120: "Duration to be confirmed." },
  force: { PR700: ["2026-11-02 08:00", "2026-11-06 16:00"] },                    // an order left dated in the past
});
