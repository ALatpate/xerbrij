import { ConversionError, DateParts } from "./dates-and-calendars.js";
function previewP6Dates(t, e, n) {
  const i = ($) => ($ == null || $ === "" ? 0 : typeof $ == "number" ? $ : parseFloat($) || 0),
    o = ($) => typeof $ == "number" || (typeof $ == "string" && $ !== "" && !isNaN(parseFloat($))),
    r = e.activities.filter(($) => !$.isWbsSummary),
    c = r.filter(($) => $.row.status_code !== "TK_Complete"),
    d = e.rows("TASKPRED"),
    u = new Set(d.map(($) => $.task_id)),
    f = new Set(d.map(($) => $.pred_task_id)),
    A = [],
    p = ($, ee) => (ee > 0 ? Math.round((1e3 * $) / ee) / 10 : 0),
    g = ($) => String(Math.round($ * 10) / 10),
    m = ($, ee, te, G, Z, le) =>
      A.push({
        check: $,
        value: ee,
        threshold: le,
        result: te == null ? "Info" : te ? "Pass" : "Fail",
        translation_impact: G,
        remark: Z,
      }),
    w = c
      .filter(($) => !u.has($.row.task_id) && !($.milestone === "start" && $.preds.length === 0))
      .map(($) => $.row.task_id),
    v = c.filter(($) => !f.has($.row.task_id)).map(($) => $.row.task_id),
    y = new Set([...w, ...v]).size;
  m(
    "Logic: open-ended activities",
    `${y} of ${c.length} incomplete (${g(p(y, c.length))}%)`,
    p(y, c.length) <= 5,
    "Possible",
    "Activities without predecessors or successors float freely after F9 in P6.",
    "<= 5%",
  );
  const x = d.filter(($) => i($.lag_hr_cnt) < 0).length;
  m(
    "Leads (negative lags)",
    `${x} of ${d.length} (${g(p(x, d.length))}%)`,
    x === 0,
    "None",
    "Exported as negative lag; P6 supports them but DCMA discourages leads.",
    "0",
  );
  const k = d.filter(($) => i($.lag_hr_cnt) > 0).length;
  m(
    "Lags (positive)",
    `${k} of ${d.length} (${g(p(k, d.length))}%)`,
    p(k, d.length) <= 5,
    "None",
    "Lags are exported in hours on the successor calendar (P6 option set to match MS Project).",
    "<= 5%",
  );
  const j = d.filter(($) => $.pred_type === "PR_FS").length;
  m(
    "Relationship types",
    `${g(p(j, d.length))}% Finish-to-Start`,
    p(j, d.length) >= 90,
    "None",
    "SS/FF/SF are supported by P6; SF is unusual.",
    ">= 90% FS",
  );
  const S = new Set(["CS_MANDSTART", "CS_MANDFIN", "CS_MSO", "CS_MEO"]),
    N = c.filter(($) => S.has($.row.cstr_type)).length;
  m(
    "Hard constraints",
    `${N} of ${c.length} (${g(p(N, c.length))}%)`,
    p(N, c.length) <= 5,
    "Dates",
    "Must Start/Finish On dates from MS Project become Mandatory (or Start/Finish On) constraints; they override logic.",
    "<= 5%",
  );
  const D = t.minutesPerDay / 60,
    T = c.filter(($) => o($.row.total_float_hr_cnt) && i($.row.total_float_hr_cnt) > 44 * D).length;
  m(
    "High float (> 44 days)",
    `${T} of ${c.length} (${g(p(T, c.length))}%)`,
    p(T, c.length) <= 5,
    "None",
    "Float is recalculated by P6 when you press F9.",
    "<= 5%",
  );
  const I = c.filter(($) => o($.row.total_float_hr_cnt) && i($.row.total_float_hr_cnt) < 0).length;
  m(
    "Negative float",
    `${I}`,
    I === 0,
    I > 0 && t.honorConstraints ? "Dates" : "None",
    "MS Project honoured constraint dates over links; P6 will push early dates to follow logic, so dates may move.",
    "0",
  );
  const M = c.filter(($) => $.milestone === "" && i($.row.target_drtn_hr_cnt) > 44 * D).length;
  m(
    "High duration (> 44 days)",
    `${M} of ${c.length} (${g(p(M, c.length))}%)`,
    p(M, c.length) <= 5,
    "None",
    "Long activities are a management concern, not a translation problem.",
    "<= 5%",
  );
  const z = e.dataDate,
    U = z
      ? r.filter(
          ($) =>
            ($.row.act_end_date instanceof Date && $.row.act_end_date > z) ||
            ($.row.act_start_date instanceof Date && $.row.act_start_date > z),
        ).length
      : 0,
    O = z
      ? c.filter(($) => $.row.target_end_date instanceof Date && $.row.target_end_date < z && $.milestone === "").length
      : 0;
  m(
    "Invalid dates vs Data Date",
    `${U} actuals after data date; ${O} unfinished before it`,
    U === 0 && O === 0,
    U > 0 || O > 0 ? "Dates" : "None",
    "Fix in MS Project (Update Project > reschedule uncompleted work) or the P6 import will shift them.",
    "0",
  );
  const re = new Set(e.rows("TASKRSRC").map(($) => $.task_id)),
    oe = r.filter(($) => $.milestone === "" && !re.has($.row.task_id)).length;
  m(
    "Not fully resourced",
    `${oe} of ${r.length} activities without resource assignments`,
    null,
    "None",
    "Informational: resource loading is optional.",
    "",
  );
  const ie = r.filter(($) => $.node.task.manual).length;
  m(
    "Manually scheduled tasks",
    `${ie}`,
    ie === 0,
    ie > 0 ? "Dates" : "None",
    "P6 has no manual scheduling; a constraint preserves each date (see settings).",
    "0",
  );
  const J = t.tasks.filter(($) => $.external).length,
    P = t.tasks.reduce(($, ee) => $ + ee.predecessors.filter((te) => te.crossProject).length, 0);
  m(
    "External / cross-project links",
    `${J} external tasks, ${P} cross-project links`,
    J === 0 && P === 0,
    J > 0 || P > 0 ? "Dates" : "None",
    "External links cannot be exported; affected activities lose that logic.",
    "0",
  );
  const Y = r.filter(($) => $.row.suspend_date != null && $.row.suspend_date !== "").length;
  m(
    "Split (suspended) tasks",
    `${Y}`,
    null,
    "Possible",
    "One suspend/resume per activity is exported; further splits are ignored.",
    "",
  );
  const W = r.filter(($) => $.node.task.elapsed && $.milestone === "").length;
  m("Elapsed durations", `${W}`, null, "None", "Assigned to a 24-hour calendar with the same elapsed hours.", "");
  const L = t.tasks.reduce(
      ($, ee) => $ + ee.predecessors.filter((te) => te.lagUnit === "percent" || te.lagUnit === "epercent").length,
      0,
    ),
    V = t.tasks.reduce(
      ($, ee) => $ + ee.predecessors.filter((te) => te.elapsed && te.lagUnit === "hours" && te.lagValue !== 0).length,
      0,
    );
  m(
    "Percentage / elapsed lags",
    `${L} percentage, ${V} elapsed`,
    L === 0 && V === 0,
    L > 0 || V > 0 ? "Possible" : "None",
    "Converted to fixed working hours equivalent for today's dates.",
    "0",
  );
  const _ = e.activities.filter(($) => $.isWbsSummary).length;
  m(
    "Summary tasks with logic/resources",
    `${_}`,
    null,
    "Possible",
    "Represented with WBS Summary activities (TT_WBS) so nothing is lost.",
    "",
  );
  const q = r.filter(($) => $.node.task.levelingDelayHours !== 0).length;
  (m(
    "Leveling delays",
    `${q}`,
    q === 0,
    q > 0 ? "Dates" : "None",
    "Not representable in P6; clear leveling in MS Project before export for exact dates.",
    "0",
  ),
    m(
      "Status date",
      z ? DateParts.fmt(z) : "none",
      !!t.statusDate,
      "Dates",
      "P6 needs a Data Date; MS Project's Status Date is used when present.",
      "set",
    ),
    (n.checks = A));
}
function reproduceProjectDates(t, e) {
  const n = (y) => (y == null || y === "" ? 0 : typeof y == "number" ? y : parseFloat(y) || 0),
    i = new Map();
  for (const y of t.activities) y.isWbsSummary || i.set(y.row.task_id, y);
  const o = t.dataDate,
    r = new Map(),
    c = new Map();
  for (const y of i.keys()) c.set(y, 0);
  for (const [y, x] of i)
    for (const k of x.preds)
      i.has(k.predTaskId) &&
        (r.has(k.predTaskId) || r.set(k.predTaskId, []), r.get(k.predTaskId).push(y), c.set(y, c.get(y) + 1));
  const d = [],
    u = [...[...c].filter(([y, x]) => x === 0).map(([y]) => y)].sort((y, x) => y - x);
  for (; u.length;) {
    const y = u.shift();
    d.push(y);
    const x = r.get(y) || [];
    for (const k of x) (c.set(k, c.get(k) - 1), c.get(k) === 0 && u.push(k));
  }
  const f = {
      compared: 0,
      matched: 0,
      mismatches: [],
      excluded: [],
      cyclic: [...c].filter(([y, x]) => x > 0).map(([y]) => i.get(y).node.activityId),
      toleranceHours: e,
      predictedFinish: null,
    },
    A = new Map(),
    p = new Map(),
    g = new Map(),
    m = new Map(),
    w = (y) => (y ? DateParts.fmtNice(y) : "");
  for (const y of d) {
    const x = i.get(y),
      k = x.row,
      j = x.calendar,
      S = x.node.task,
      N = n(k.target_drtn_hr_cnt),
      D = n(k.remain_drtn_hr_cnt),
      T = k.status_code;
    let I = [],
      M = [];
    try {
      if (T === "TK_Complete") {
        (A.set(y, k.act_start_date || null), p.set(y, k.act_end_date || null));
        continue;
      }
      for (const ie of x.preds) {
        const J = A.get(ie.predTaskId),
          P = p.get(ie.predTaskId);
        if (!J || !P) continue;
        const Y = ie.lag;
        ie.type === "FS"
          ? I.push({
              when: Y ? j.addHours(P, Y) : P,
              pid: ie.predTaskId,
            })
          : ie.type === "SS"
            ? I.push({
                when: Y ? j.addHours(J, Y) : J,
                pid: ie.predTaskId,
              })
            : ie.type === "FF"
              ? M.push({
                  when: Y ? j.addHours(P, Y) : P,
                  pid: ie.predTaskId,
                })
              : ie.type === "SF" &&
                M.push({
                  when: Y ? j.addHours(J, Y) : J,
                  pid: ie.predTaskId,
                });
      }
      if (T === "TK_Active") {
        const ie = k.act_start_date || null;
        let J = k.restart_date instanceof Date ? k.restart_date : o || ie;
        o && J < o && (J = o);
        const P = D > 0 ? j.addHours(j.nextWorkStart(J), D) : j.prevWorkEnd(J);
        (A.set(y, ie), p.set(y, P));
        const Y = k.target_end_date instanceof Date ? k.target_end_date : null;
        Y &&
          Math.abs((P - Y) / 36e5) > e &&
          m.set(
            y,
            `'${S.name}' is in progress: P6 schedules its remaining ${Math.round(D * 1e4) / 1e4} h from the Data Date (${w(o)}), finishing ${DateParts.fmtNice(P)} instead of MS Project's ${DateParts.fmtNice(Y)}`,
          );
      } else {
        let ie = null,
          J = null;
        if (I.length) {
          const _ = I.reduce((q, $) => ($.when > q.when ? $ : q));
          ((ie = _.when), (J = _.pid));
        }
        if (M.length) {
          const _ = M.reduce(($, ee) => (ee.when > $.when ? ee : $)),
            q = N > 0 ? j.subHours(_.when, N) : _.when;
          (!ie || q > ie) && ((ie = q), (J = _.pid));
        }
        const P = o || k.target_start_date;
        ((!ie || ie < P) && ((ie = P), (J = null)), g.set(y, J));
        const Y = k.cstr_type,
          W = k.cstr_date instanceof Date ? k.cstr_date : null;
        if (
          ((Y === "CS_MSOA" || Y === "CS_MSO") && W && W > ie && (ie = W),
          Y === "CS_MANDSTART" && W && (ie = W),
          (Y === "CS_MEOA" || Y === "CS_MEO") && W)
        ) {
          const _ = N > 0 ? j.subHours(W, N) : W;
          _ > ie && (ie = _);
        }
        Y === "CS_MANDFIN" && W && (ie = N > 0 ? j.subHours(W, N) : W);
        let L, V;
        (N > 0
          ? ((L = j.nextWorkStart(ie)), (V = j.addHours(L, N)))
          : x.milestone === "finish"
            ? ((L = j.prevWorkEnd(ie)), (V = L))
            : ((L = j.nextWorkStart(ie)), (V = L)),
          A.set(y, L),
          p.set(y, V));
      }
    } catch (ie) {
      if (ie instanceof ConversionError) {
        (f.excluded.push({
          activity_id: x.node.activityId,
          name: S.name,
          reason: ie.message,
        }),
          A.set(y, k.target_start_date || null),
          p.set(y, k.target_end_date || null));
        continue;
      }
      throw ie;
    }
    const z = S.manual
      ? "manually scheduled"
      : S.levelingDelayHours !== 0
        ? "leveling delay"
        : k.cstr_type === "CS_ALAP"
          ? "ALAP (backward pass not previewed)"
          : T === "TK_Active"
            ? "in progress (remaining work re-timed to the data date)"
            : "";
    if (z) {
      f.excluded.push({
        activity_id: x.node.activityId,
        name: S.name,
        reason: z,
      });
      continue;
    }
    f.compared++;
    const U = k.target_start_date instanceof Date ? k.target_start_date : null,
      O = k.target_end_date instanceof Date ? k.target_end_date : null;
    let re = 0,
      oe = 0;
    try {
      ((re = U ? Math.abs(j.hoursBetween(U, A.get(y))) : 0), (oe = O ? Math.abs(j.hoursBetween(O, p.get(y))) : 0));
    } catch {
      ((re = U ? Math.abs((A.get(y) - U) / 36e5) : 0), (oe = O ? Math.abs((p.get(y) - O) / 36e5) : 0));
    }
    if (re > e || oe > e) {
      const ie = g.get(y);
      let J;
      (ie != null && m.has(ie)
        ? (J = "follows a moved predecessor: " + m.get(ie))
        : ie == null && (I.length || M.length)
          ? (J = `held to the Data Date (${w(o)}): its predecessors finish before the Data Date but it has not started, so P6 re-schedules it from the Data Date (MS Project keeps stale dates unless you reschedule uncompleted work)`)
          : (k.cstr_type === "CS_MSOB" || k.cstr_type === "CS_MEOB") && (S.totalSlackHours || 0) < 0
            ? (J = "MS Project honoured a Start/Finish No Later Than date over logic; P6 follows logic")
            : x.preds.length === 0 && k.cstr_type === ""
              ? (J = "no predecessors or constraint: MS Project kept a stored start; P6 starts it at the Data Date")
              : ie == null && I.length === 0 && M.length === 0
                ? (J = "driven by the Data Date")
                : t.rows("TASKRSRC").some((P) => P.task_id === y) && !S.ignoreResourceCalendar
                  ? (J =
                      "MS Project scheduled this task on its resources' calendars; the P6 activity uses the task calendar (Task type policy = behavioral changes this)")
                  : x.milestone && U && O && U.getTime() !== O.getTime()
                    ? (J = `MS Project stores this zero-duration milestone with Finish ${DateParts.fmtNice(O)} but Start ${DateParts.fmtNice(U)}; its predecessors drive ${DateParts.fmtNice(A.get(y))} and a P6 milestone has a single date, so P6 places it there when scheduled (press F9 in MS Project to see the date it keeps)`)
                    : (J = "check calendar / lag translation for this activity"),
        m.set(y, `'${S.name}' moves to ${DateParts.fmtNice(A.get(y))} (${J})`),
        f.mismatches.push({
          activity_id: x.node.activityId,
          name: S.name,
          msp_start: U,
          msp_finish: O,
          p6_start: A.get(y),
          p6_finish: p.get(y),
          delta_start_days: U ? Math.round(((A.get(y) - U) / 864e5) * 10) / 10 : null,
          delta_finish_days: O ? Math.round(((p.get(y) - O) / 864e5) * 10) / 10 : null,
          hint: J,
        }));
    }
  }
  f.matched = f.compared - f.mismatches.length;
  const v = [...p.values()].filter(Boolean);
  return ((f.predictedFinish = v.length ? new Date(Math.max(...v.map((y) => y.getTime()))) : null), f);
}
function qS(t) {
  const e = {};
  let n = null,
    i = [];
  for (const o of t.split(/\r?\n/))
    if (o.startsWith("%T	")) ((n = o.split("	")[1]), (e[n] = []));
    else if (o.startsWith("%F	")) i = o.split("	").slice(1);
    else if (o.startsWith("%R	") && n) {
      const r = o.split("	").slice(1);
      if (r.length !== i.length) throw new Error(`${n}: row has ${r.length} fields, header has ${i.length}`);
      const c = {};
      (i.forEach((d, u) => (c[d] = r[u])), e[n].push(c));
    } else if (o === "%E") break;
  return e;
}
function VS(t) {
  let e = 0;
  for (const n of t)
    if (n === "(") e++;
    else if (n === ")" && (e--, e < 0)) return false;
  return e === 0;
}
function checkXer(t, e, n) {
  const i = (I) => (I == null || I === "" ? 0 : parseFloat(I) || 0),
    o = {
      ok: false,
      problems: [],
      notes: [],
    },
    r = qS(t),
    c = String(n.projId),
    d = (I) => (r[I] || []).filter((z) => !("proj_id" in z) || z.proj_id === c),
    u = d("TASK"),
    f = d("TASKPRED"),
    A = d("PROJWBS"),
    p = n.activities.length;
  u.length !== p && o.problems.push(`TASK rows ${u.length} != expected ${p}`);
  const g = n.rows("TASKPRED").filter((I) => I.proj_id === n.projId).length;
  f.length !== g && o.problems.push(`TASKPRED rows ${f.length} != expected ${g}`);
  const m = new Set(u.map((I) => I.task_id)),
    w = u.map((I) => I.task_code);
  new Set(w).size !== w.length && o.problems.push("duplicate activity IDs in TASK");
  for (const I of u)
    (I.task_code.length > 40 && o.problems.push("activity ID longer than 40: " + I.task_code),
      I.task_name.length > 120 && o.problems.push("activity name longer than 120: " + I.task_code),
      I.task_name.length === 0 && o.problems.push("empty activity name: " + I.task_code));
  const v = new Set(A.map((I) => I.wbs_id)),
    y = A.filter((I) => I.proj_node_flag === "Y").length;
  y !== 1 && o.problems.push("expected exactly one project WBS node, found " + y);
  for (const I of A)
    (I.parent_wbs_id && !v.has(I.parent_wbs_id) && o.problems.push(`WBS ${I.wbs_id} parent ${I.parent_wbs_id} missing`),
      (I.wbs_short_name.length > 20 || I.wbs_name.length > 100) &&
        o.problems.push("WBS code/name too long: " + I.wbs_short_name));
  const x = r.CALENDAR || [],
    k = new Set(x.map((I) => I.clndr_id));
  for (const I of u)
    (v.has(I.wbs_id) || o.problems.push(`activity ${I.task_code} references missing WBS ${I.wbs_id}`),
      k.has(I.clndr_id) || o.problems.push(`activity ${I.task_code} references missing calendar ${I.clndr_id}`),
      (I.task_type === "TT_Mile" || I.task_type === "TT_FinMile") &&
        i(I.target_drtn_hr_cnt) !== 0 &&
        o.problems.push(`milestone ${I.task_code} has non-zero duration`),
      I.status_code === "TK_Complete" &&
        I.act_end_date.length === 0 &&
        o.problems.push(`completed activity ${I.task_code} lacks an actual finish`),
      I.status_code === "TK_NotStart" &&
        I.act_start_date.length > 0 &&
        o.problems.push(`not-started activity ${I.task_code} has an actual start`));
  const j = new Set();
  for (const I of f) {
    ((!m.has(I.task_id) || !m.has(I.pred_task_id)) &&
      o.problems.push(`relationship ${I.task_pred_id} references a missing activity`),
      I.task_id === I.pred_task_id && o.problems.push(`relationship ${I.task_pred_id} links an activity to itself`));
    const M = I.task_id + ">" + I.pred_task_id + ">" + I.pred_type;
    (j.has(M) && o.problems.push(`duplicate relationship between ${I.pred_task_id} and ${I.task_id}`),
      j.add(M),
      ["PR_FS", "PR_SS", "PR_FF", "PR_SF"].includes(I.pred_type) ||
        o.problems.push("bad relationship type " + I.pred_type));
  }
  for (const I of x) {
    const M = I.clndr_data;
    (!VS(M) || !M.includes("CalendarData")) &&
      o.problems.push(`calendar ${I.clndr_name} has a malformed clndr_data blob`);
    const z = M.indexOf("Exceptions()("),
      O = (z >= 0 ? M.slice(z + 13) : "")
        .split("(d|")
        .slice(1)
        .map((re) => re.split(")")[0]);
    (new Set(O).size !== O.length &&
      o.problems.push(`calendar ${I.clndr_name} has duplicate exception dates (P6 rejects these)`),
      I.base_clndr_id &&
        !k.has(I.base_clndr_id) &&
        o.problems.push(`calendar ${I.clndr_name} references missing base calendar`));
  }
  const S = r.RSRC || [],
    N = new Set(S.map((I) => I.rsrc_id));
  for (const I of d("TASKRSRC"))
    (m.has(I.task_id) || o.problems.push("assignment references a missing activity"),
      N.has(I.rsrc_id) || o.problems.push("assignment references a missing resource"));
  const D = n.activities
      .filter((I) => !I.isWbsSummary && I.milestone === "")
      .reduce((I, M) => I + M.node.task.durationHours, 0),
    T = u
      .filter((I) => I.task_type === "TT_Task" || I.task_type === "TT_Rsrc")
      .reduce((I, M) => I + i(M.target_drtn_hr_cnt), 0);
  return (
    Math.abs(D - T) > 0.05 &&
      o.problems.push(`duration total mismatch: source ${D.toFixed(2)} h vs XER ${T.toFixed(2)} h`),
    o.notes.push(
      `${u.length} activities, ${f.length} relationships, ${A.length - 1} WBS nodes, ${x.length} calendars, ${S.length} resources, ${d("TASKRSRC").length} assignments parsed back`,
    ),
    o.notes.push(`durations reconcile: ${T.toFixed(2)} h in XER vs ${D.toFixed(2)} h in source`),
    (o.ok = o.problems.length === 0),
    o
  );
}
const GS =
    "body{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#1b1b1b;max-width:1400px}h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}table{border-collapse:collapse;font-size:12.5px;width:100%}th,td{border:1px solid #ddd;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f4f4f4}tr.warning td{background:#fff6e0}tr.error td{background:#ffe3e3}.Pass{color:#0a7a2f;font-weight:600}.Fail{color:#b00020;font-weight:600}.Info{color:#555}.kpi{display:inline-block;margin:6px 18px 6px 0;font-size:13px}.kpi b{font-size:20px;display:block}.muted{color:#666}",
  ip = (t) =>
    String(t ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
function Oi(t) {
  return t == null || t === ""
    ? ""
    : t instanceof Date
      ? DateParts.fmtNice(t)
      : typeof t == "number"
        ? (Math.round(t * 100) / 100).toString()
        : ip(t);
}
function Kc(t, e, n) {
  if (!t.length) return "<p class='muted'>none</p>";
  let i = "<table><tr>" + e.map((o) => "<th>" + ip(o) + "</th>").join("") + "</tr>";
  for (const o of t) {
    const r = n && o[n] ? ` class='${o[n]}'` : "";
    i +=
      "<tr" +
      r +
      ">" +
      e.map((c) => "<td" + (c === "result" ? ` class='${Oi(o[c])}'` : "") + ">" + Oi(o[c]) + "</td>").join("") +
      "</tr>";
  }
  return i + "</table>";
}
function conversionReportHtml(t, e, n) {
  const i = t.stats,
    o = {
      stats: i,
      checks: t.checks,
      calendars: t.calendars,
      decisions: t.items,
      date_preview: t.preview ? XS(t.preview) : null,
      cpm_oracle: t.cpm || null,
      verification: t.verification || null,
      options: e,
    },
    r = JSON.stringify(o, (w, v) => (v instanceof Date ? DateParts.fmt(v) : v), 1),
    c = [
      ["Activities", Oi(i.activities)],
      ["Relationships", Oi(i.relationships) + " / " + Oi(i.msp_links) + " MSP links"],
      ["WBS nodes", Oi(i.wbs_nodes)],
      ["Milestones", Oi(i.milestones)],
      ["Calendars", Oi(i.calendars)],
      ["Resources", Oi(i.resources)],
      ["Assignments", Oi(i.assignments)],
      ["Warnings", Oi(i.warnings)],
      ["Errors", Oi(i.errors)],
    ];
  let d = "<html><head><meta charset='utf-8'><title>" + ip(n) + " audit</title><style>" + GS + "</style></head><body>";
  d +=
    "<h1>" +
    ip(n) +
    " conversion audit</h1><p class='muted'>" +
    Oi(i.project_name) +
    " &middot; data date " +
    Oi(i.data_date) +
    " &middot; generated " +
    DateParts.fmtNice(new Date()) +
    "</p>";
  for (const w of c) d += "<span class='kpi'><b>" + w[1] + "</b>" + w[0] + "</span>";
  const u = t.verification;
  if (u) {
    d += "<h2>Self-verification</h2><p><b>" + (u.ok ? "PASSED" : "PROBLEMS FOUND") + "</b></p><ul>";
    for (const w of u.notes) d += "<li>" + Oi(w) + "</li>";
    for (const w of u.problems) d += "<li style='color:#b00020'>" + Oi(w) + "</li>";
    d += "</ul>";
  }
  const f = t.preview;
  f &&
    ((d +=
      "<h2>P6 date preview (forward pass on the translated logic)</h2><p>" +
      f.matched +
      " of " +
      f.compared +
      " comparable activities reproduce MS Project's dates within " +
      Oi(f.toleranceHours) +
      " h. " +
      f.excluded.length +
      " excluded (in progress, manual, leveled or ALAP). Predicted project finish: " +
      Oi(f.predictedFinish) +
      ".</p>"),
    f.cyclic.length && (d += "<p style='color:#b00020'>Circular logic detected: " + Oi(f.cyclic.join(", ")) + "</p>"),
    (d += Kc(
      f.mismatches,
      [
        "activity_id",
        "name",
        "msp_start",
        "p6_start",
        "delta_start_days",
        "msp_finish",
        "p6_finish",
        "delta_finish_days",
        "hint",
      ],
      null,
    )),
    f.excluded.length &&
      (d +=
        "<details><summary>Excluded from comparison</summary>" +
        Kc(f.excluded, ["activity_id", "name", "reason"], null) +
        "</details>"));
  const A = t.cpm;
  (A &&
    ((d +=
      "<h2>MS Project scheduler reproduction (independent CPM oracle)</h2><p>An independent forward + backward critical-path pass was run over the <i>translated</i> calendars, lags, constraints and durations, and compared with the values MS Project itself stored. Dates reproduced <b>" +
      A.dateMatched +
      " / " +
      A.dateCompared +
      "</b>; total float reproduced <b>" +
      A.matched +
      " / " +
      A.compared +
      "</b> (tolerance " +
      Oi(A.toleranceHours) +
      " h); critical flags reproduced <b>" +
      A.criticalMatched +
      " / " +
      A.criticalCompared +
      "</b>. " +
      A.excluded +
      " activities excluded (complete, in progress, manual, ALAP or leveled). A full match proves the calendar, lag and constraint translation is consistent with MS Project's own scheduling engine.</p>" +
      (A.note ? "<p class='muted'>" + Oi(A.note) + "</p>" : "") +
      (A.critical && A.critical.length
        ? "<p>Critical path (zero total float): " + Oi(A.critical.join(", ")) + "</p>"
        : "")),
    A.note && (d += "<p><b>Note:</b> " + Oi(A.note) + "</p>"),
    A.staleLateDates &&
      A.staleLateDates.length &&
      (d +=
        "<details><summary>Stored late dates inconsistent with links (" +
        A.staleLateDates.length +
        ")</summary>" +
        Kc(
          A.staleLateDates,
          [
            "predecessor",
            "predecessor_name",
            "successor",
            "successor_name",
            "type",
            "lag_h",
            "pred_late",
            "succ_late",
            "hours_over",
          ],
          null,
        ) +
        "</details>"),
    A.cyclic.length && (d += "<p style='color:#b00020'>Circular logic: " + Oi(A.cyclic.join(", ")) + "</p>"),
    A.mismatches.length &&
      (d +=
        "<h3>Total-float differences</h3>" +
        Kc(A.mismatches, ["activity_id", "name", "msp_total_float_h", "cpm_total_float_h", "delta_h"], null)),
    A.dateMismatches.length &&
      (d +=
        "<details><summary>Date differences (" +
        A.dateMismatches.length +
        ")</summary>" +
        Kc(A.dateMismatches, ["activity_id", "name", "msp_start", "cpm_start", "msp_finish", "cpm_finish"], null) +
        "</details>"),
    A.criticalMismatches.length &&
      (d +=
        "<details><summary>Critical-flag differences (" +
        A.criticalMismatches.length +
        ")</summary>" +
        Kc(A.criticalMismatches, ["activity_id", "name", "msp_critical", "cpm_total_float_h"], null) +
        "</details>")),
    (d +=
      "<h2>Pre-flight schedule quality &amp; translation risk</h2>" +
      Kc(t.checks, ["check", "value", "threshold", "result", "translation_impact", "remark"], null)),
    (d +=
      "<h2>Calendars</h2>" +
      Kc(
        t.calendars,
        ["p6_id", "name", "type", "hours_per_day", "hours_per_week", "working_days", "exceptions", "is_24h", "notes"],
        null,
      )),
    (d += "<h2>Skipped items</h2><ul>"));
  const p = i.skipped || {};
  for (const w of Object.keys(p)) d += "<li>" + Oi(w) + ": " + Oi(p[w]) + "</li>";
  ((d += "</ul>"),
    (d +=
      "<h2>Translation decisions &amp; warnings</h2><p class='muted'>Every decision is listed with the MS Project task it affected (ID / unique ID) and the resulting P6 activity ID.</p>"));
  const g = {
      error: 0,
      warning: 1,
      info: 2,
    },
    m = [...t.items].sort(
      (w, v) =>
        g[w.severity] - g[v.severity] || w.category.localeCompare(v.category) || (w.msp_id || 0) - (v.msp_id || 0),
    );
  return (
    (d += Kc(m, ["severity", "category", "msp_id", "msp_uid", "activity_id", "task_name", "message"], "severity")),
    (d += "<h2>Options used</h2><pre>" + ip(JSON.stringify(e, null, 2)) + "</pre></body></html>"),
    {
      html: d,
      json: r,
    }
  );
}
function XS(t) {
  return {
    compared: t.compared,
    matched: t.matched,
    mismatches: t.mismatches,
    excluded: t.excluded,
    cyclic: t.cyclic,
    tolerance_hours: t.toleranceHours,
    predicted_finish: t.predictedFinish,
  };
}
function independentCpm(t, e) {
  const n = (T) => (T == null || T === "" ? 0 : typeof T == "number" ? T : parseFloat(T) || 0),
    i = new Map();
  for (const T of t.activities) T.isWbsSummary || i.set(T.row.task_id, T);
  const o = t.dataDate,
    r = t.rows("PROJECT")[0].plan_start_date instanceof Date ? t.rows("PROJECT")[0].plan_start_date : null,
    c = new Map(),
    d = new Map(),
    u = new Map();
  for (const T of i.keys()) (u.set(T, 0), c.set(T, []), d.set(T, []));
  for (const [T, I] of i)
    for (const M of I.preds)
      i.has(M.predTaskId) &&
        (c.get(M.predTaskId).push({
          id: T,
          type: M.type,
          lag: M.lag,
        }),
        d.get(T).push({
          id: M.predTaskId,
          type: M.type,
          lag: M.lag,
        }),
        u.set(T, u.get(T) + 1));
  const f = [],
    A = [...u]
      .filter(([T, I]) => I === 0)
      .map(([T]) => T)
      .sort((T, I) => T - I);
  for (; A.length;) {
    const T = A.shift();
    f.push(T);
    for (const I of c.get(T)) (u.set(I.id, u.get(I.id) - 1), u.get(I.id) === 0 && A.push(I.id));
  }
  const p = [...u].filter(([T, I]) => I > 0).map(([T]) => T),
    g = new Map(),
    m = new Map(),
    w = new Map(),
    v = new Map(),
    y = new Map(),
    x = (T) => T.getTime();
  for (const T of f) {
    const I = i.get(T),
      M = I.row,
      z = I.calendar,
      U = n(M.target_drtn_hr_cnt),
      O = n(M.remain_drtn_hr_cnt),
      re = M.status_code;
    try {
      if (re === "TK_Complete") {
        (g.set(T, M.act_start_date || null), m.set(T, M.act_end_date || null));
        continue;
      }
      const oe = [],
        ie = [];
      for (const V of d.get(T)) {
        const _ = g.get(V.id),
          q = m.get(V.id);
        !_ ||
          !q ||
          (V.type === "FS"
            ? oe.push(V.lag ? z.addHours(q, V.lag) : q)
            : V.type === "SS"
              ? oe.push(V.lag ? z.addHours(_, V.lag) : _)
              : V.type === "FF"
                ? ie.push(V.lag ? z.addHours(q, V.lag) : q)
                : V.type === "SF" && ie.push(V.lag ? z.addHours(_, V.lag) : _));
      }
      if (re === "TK_Active") {
        const V = M.act_start_date;
        if (e !== "data_date" && I.node.task.finish instanceof Date) {
          (g.set(T, V), m.set(T, I.node.task.finish));
          continue;
        }
        let _ = M.restart_date instanceof Date ? M.restart_date : o || V;
        e === "data_date" && o && _ < o;
        const q = O > 0 ? z.addHours(z.nextWorkStart(_), O) : z.prevWorkEnd(_);
        (g.set(T, V), m.set(T, q));
        continue;
      }
      let J = null;
      if ((oe.length && (J = new Date(Math.max(...oe.map(x)))), ie.length)) {
        const V = new Date(Math.max(...ie.map(x))),
          _ = U > 0 ? z.subHours(V, U) : V;
        (!J || _ > J) && (J = _);
      }
      if (e !== "data_date") {
        const V = t.mspProjectStart instanceof Date ? t.mspProjectStart : null;
        if (!J) {
          const _ = M.cstr_type,
            q = M.cstr_date instanceof Date ? M.cstr_date : null;
          q && (_ === "CS_MSOA" || _ === "CS_MSO" || _ === "CS_MANDSTART")
            ? (J = q)
            : q && (_ === "CS_MEOA" || _ === "CS_MEO" || _ === "CS_MANDFIN")
              ? (J = U > 0 ? z.subHours(q, U) : q)
              : (J = V || r || M.target_start_date);
        }
      }
      const P = M.cstr_type,
        Y = M.cstr_date instanceof Date ? M.cstr_date : null;
      if (
        ((P === "CS_MSOA" || P === "CS_MSO") && Y && Y > J && (J = Y),
        P === "CS_MANDSTART" && Y && (J = Y),
        (P === "CS_MEOA" || P === "CS_MEO") && Y)
      ) {
        const V = U > 0 ? z.subHours(Y, U) : Y;
        V > J && (J = V);
      }
      P === "CS_MANDFIN" && Y && (J = U > 0 ? z.subHours(Y, U) : Y);
      let W, L;
      (U > 0
        ? ((W = z.nextWorkStart(J)), (L = z.addHours(W, U)))
        : I.milestone === "finish"
          ? ((W = z.prevWorkEnd(J)), (L = W))
          : ((W = z.nextWorkStart(J)), (L = W)),
        g.set(T, W),
        m.set(T, L));
    } catch (oe) {
      (y.set(T, oe.message), g.set(T, M.target_start_date || null), m.set(T, M.target_end_date || null));
    }
  }
  const k = [...m.values()].filter(Boolean),
    j = k.length ? new Date(Math.max(...k.map(x))) : null;
  for (let T = f.length - 1; T >= 0; T--) {
    const I = f[T],
      M = i.get(I),
      z = M.row,
      U = M.calendar,
      O = n(z.target_drtn_hr_cnt),
      re = z.status_code;
    try {
      if (re === "TK_Complete") {
        (w.set(I, g.get(I)), v.set(I, m.get(I)));
        continue;
      }
      const oe = [];
      for (const W of c.get(I)) {
        const L = i.get(W.id).row.status_code;
        if (L === "TK_Complete" || (L === "TK_Active" && (W.type === "FS" || W.type === "SS"))) continue;
        const V = w.get(W.id),
          _ = v.get(W.id);
        if (!V || !_) continue;
        const q = i.get(W.id).calendar;
        if (W.type === "FS") oe.push(W.lag ? q.subHours(V, W.lag) : V);
        else if (W.type === "FF") oe.push(W.lag ? q.subHours(_, W.lag) : _);
        else if (W.type === "SS") {
          const $ = W.lag ? q.subHours(V, W.lag) : V;
          oe.push(O > 0 ? U.addHours($, O) : $);
        } else if (W.type === "SF") {
          const $ = W.lag ? q.subHours(_, W.lag) : _;
          oe.push(O > 0 ? U.addHours($, O) : $);
        }
      }
      let ie = j || m.get(I);
      for (const W of oe) W < ie && (ie = W);
      const J = z.cstr_type,
        P = z.cstr_date instanceof Date ? z.cstr_date : null,
        Y = z.cstr_date2 instanceof Date ? z.cstr_date2 : null;
      if (((J === "CS_MEOB" || J === "CS_MEO") && P && P < ie && (ie = P), J === "CS_MSOB" && P)) {
        const W = O > 0 ? U.addHours(P, O) : P;
        W < ie && (ie = W);
      }
      (J === "CS_MANDFIN" && P && (ie = P),
        (J === "CS_MANDSTART" || J === "CS_MSO") && P && (ie = O > 0 ? U.addHours(P, O) : P),
        z.cstr_type2 === "CS_MEOB" && Y && Y < ie && (ie = Y));
      try {
        const W = U.nextWorkStart(ie),
          L = U.prevWorkEnd(ie);
        W.getTime() === ie.getTime() && L.getTime() !== ie.getTime() && (ie = L);
      } catch {}
      (v.set(I, ie), w.set(I, O > 0 ? U.subHours(ie, O) : ie));
    } catch (oe) {
      (y.set(I, oe.message), w.set(I, g.get(I)), v.set(I, m.get(I)));
    }
  }
  const S = new Map(),
    N = new Map(),
    D = (T, I, M) => {
      try {
        return T.hoursBetween(I, M);
      } catch {
        return (M - I) / 36e5;
      }
    };
  for (const T of f) {
    const I = i.get(T),
      M = I.calendar,
      z = g.get(T),
      U = m.get(T),
      O = v.get(T);
    if (!z || !U || !O) {
      (S.set(T, null), N.set(T, null));
      continue;
    }
    const re = D(M, U, O);
    let oe = null;
    const ie = c.get(T);
    if (ie.length) {
      let J = 1 / 0;
      for (const P of ie) {
        const Y = g.get(P.id),
          W = m.get(P.id);
        if (!Y || !W) continue;
        const L = i.get(P.id).calendar;
        let V, _;
        P.type === "FS"
          ? ((V = P.lag ? L.addHours(U, P.lag) : U), (_ = Y))
          : P.type === "SS"
            ? ((V = P.lag ? L.addHours(z, P.lag) : z), (_ = Y))
            : P.type === "FF"
              ? ((V = P.lag ? L.addHours(U, P.lag) : U), (_ = W))
              : ((V = P.lag ? L.addHours(z, P.lag) : z), (_ = W));
        const q = D(M, V, _);
        q < J && (J = q);
      }
      oe = J === 1 / 0 ? re : J;
    } else oe = re;
    (S.set(T, Math.round(re * 100) / 100), N.set(T, oe == null ? null : Math.round(oe * 100) / 100));
  }
  return {
    acts: i,
    order: f,
    cyclic: p,
    ES: g,
    EF: m,
    LS: w,
    LF: v,
    TF: S,
    FF: N,
    projectFinish: j,
    errors: y,
  };
}
function previewOnLogic(t, e) {
  const n = independentCpm(t, "project_start"),
    i = e ?? 0.1,
    o = {
      toleranceHours: i,
      dateCompared: 0,
      dateMatched: 0,
      dateMismatches: [],
      compared: 0,
      matched: 0,
      mismatches: [],
      criticalCompared: 0,
      criticalMatched: 0,
      criticalMismatches: [],
      excluded: 0,
      cyclic: n.cyclic.map((u) => n.acts.get(u).node.activityId),
      projectFinish: n.projectFinish,
      critical: [],
    },
    r = (u, f, A) => {
      try {
        return Math.abs(u.hoursBetween(f, A));
      } catch {
        return Math.abs(A - f) / 36e5;
      }
    };
  for (const u of n.order) {
    const f = n.acts.get(u),
      A = f.node.task,
      p = f.row,
      g = f.calendar;
    if (!(p.status_code === "TK_NotStart" && !A.manual && A.levelingDelayHours === 0 && p.cstr_type !== "CS_ALAP")) {
      o.excluded++;
      continue;
    }
    const w = n.ES.get(u),
      v = n.EF.get(u),
      y = n.TF.get(u);
    if (
      (A.start &&
        A.finish &&
        w &&
        v &&
        (o.dateCompared++,
        r(g, A.start, w) <= i && r(g, A.finish, v) <= i
          ? o.dateMatched++
          : o.dateMismatches.push({
              activity_id: f.node.activityId,
              name: A.name,
              msp_start: A.start,
              cpm_start: w,
              msp_finish: A.finish,
              cpm_finish: v,
            })),
      y != null && y <= 0.001 && o.critical.push(f.node.activityId),
      A.totalSlackHours != null && y != null)
    ) {
      o.compared++;
      const x = Math.round(A.totalSlackHours * 100) / 100;
      (Math.abs(y - x) <= i
        ? o.matched++
        : o.mismatches.push({
            activity_id: f.node.activityId,
            name: A.name,
            msp_total_float_h: x,
            cpm_total_float_h: y,
            delta_h: Math.round((y - x) * 100) / 100,
          }),
        o.criticalCompared++,
        y <= 0.001 === !!A.critical
          ? o.criticalMatched++
          : o.criticalMismatches.push({
              activity_id: f.node.activityId,
              name: A.name,
              msp_critical: !!A.critical,
              cpm_total_float_h: y,
            }));
    }
  }
  o.staleLateDates = [];
  for (const u of n.order) {
    const f = n.acts.get(u),
      A = f.node.task;
    if (f.row.status_code === "TK_NotStart")
      for (const p of f.preds) {
        const g = n.acts.get(p.predTaskId);
        if (!g || g.row.status_code !== "TK_NotStart") continue;
        const m = g.node.task;
        if (
          !(m.lateFinish instanceof Date) ||
          !(A.lateStart instanceof Date) ||
          !(A.lateFinish instanceof Date) ||
          !(m.lateStart instanceof Date)
        )
          continue;
        let w = null;
        if (
          (p.type === "FS"
            ? (w = [m.lateFinish, A.lateStart])
            : p.type === "SS"
              ? (w = [m.lateStart, A.lateStart])
              : p.type === "FF"
                ? (w = [m.lateFinish, A.lateFinish])
                : p.type === "SF" && (w = [m.lateStart, A.lateFinish]),
          !w)
        )
          continue;
        const v = r(f.calendar, w[0], w[1]) * (w[1] >= w[0] ? 1 : -1) - (p.lag || 0);
        v < -i - 0.5 &&
          o.staleLateDates.length < 50 &&
          o.staleLateDates.push({
            predecessor: g.node.activityId,
            predecessor_name: m.name,
            successor: f.node.activityId,
            successor_name: A.name,
            type: p.type,
            lag_h: p.lag || 0,
            pred_late: w[0],
            succ_late: w[1],
            hours_over: Math.round(-v * 100) / 100,
          });
      }
  }
  if (o.staleLateDates.length && o.mismatches.length) {
    const u = o.staleLateDates[0];
    o.note = `MS Project's stored late dates are not consistent with its own links (${o.staleLateDates.length} pair${o.staleLateDates.length === 1 ? "" : "s"} of unstarted activities, e.g. '${u.predecessor_name}' ${u.type === "SS" || u.type === "SF" ? "late start" : "late finish"} ${DateParts.fmt(u.pred_late, false)}${u.lag_h ? ` + ${Math.round(u.lag_h * 100) / 100} h lag` : ""} is after successor '${u.successor_name}' ${u.type === "FF" || u.type === "SF" ? "late finish" : "late start"} ${DateParts.fmt(u.succ_late, false)}), so the stored total slack is stale; the CPM float is what a recalculation (F9) would give.`;
  }
  const c = [...n.order].filter((u) => (n.TF.get(u) || 0) > 0.5).length,
    d =
      o.compared > 0 &&
      o.mismatches.length > 0 &&
      o.mismatches.every((u) => u.msp_total_float_h === 0) &&
      o.matched <= o.compared / 2;
  return (
    (o.floatOracleApplicable = !(d && c > o.compared / 2)),
    o.floatOracleApplicable ||
      ((o.note =
        "Stored total-float values are all zero while the CPM pass finds float on most activities; the source was probably not saved by MS Project, so the float/critical comparison is not applicable."),
      (o.mismatches = []),
      (o.criticalMismatches = []),
      (o.matched = o.compared = o.criticalMatched = o.criticalCompared = 0)),
    o
  );
}
export { previewP6Dates, reproduceProjectDates, checkXer, conversionReportHtml, previewOnLogic };
