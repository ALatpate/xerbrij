import { normaliseSchedule } from "./mpp-schedule.js";
import { np, parseP6Calendar, standardWeek } from "../core/calendars.js";
import { htmlToText, parseDateTime, toIsoDateTime, toNumber } from "../core/xml-and-dates.js";
function Hj(t) {
  const e = [...new Set(t)].sort(),
    n = [];
  for (const i of e) {
    const o = n[n.length - 1];
    o && parseDateTime(i) - parseDateTime(o[1]) === 864e5 ? (o[1] = i) : n.push([i, i]);
  }
  return n;
}
function zj(t) {
  const e = {};
  let n = "",
    i = [];
  for (const o of t.replace(/\r/g, "").split(`
`)) {
    if (!o) continue;
    const r = o.split("	");
    if (r[0] === "%T") ((n = r[1] || ""), (e[n] ||= []), (i = []));
    else if (r[0] === "%F") i = r.slice(1);
    else if (r[0] === "%R" && n && i.length) {
      const c = {};
      (i.forEach((d, u) => (c[d] = r[u + 1] || "")), e[n].push(c));
    }
  }
  return e;
}
const Qj = {
  TT_Task: "Task Dependent",
  TT_Rsrc: "Resource Dependent",
  TT_LOE: "Level of Effort",
  TT_Mile: "Start Milestone",
  TT_FinMile: "Finish Milestone",
  TT_WBS: "WBS Summary",
};
function readXer(t, e) {
  const n = zj(e);
  if (!n.PROJECT?.length || !n.TASK) throw new Error("The XER does not contain the required PROJECT and TASK tables.");
  const i = [],
    o = e.split(/\r?\n/, 1)[0].split("	"),
    r = n.PROJECT.filter((P) => P.export_flag === "Y"),
    d = (r.length ? r : n.PROJECT)[0],
    u = d.proj_id,
    f = n.PROJECT.map((P) => `${P.proj_short_name} (${P.proj_id})`);
  n.PROJECT.length > 1 &&
    i.push({
      code: "xer-multi-project",
      severity: "warning",
      message: `The XER contains ${n.PROJECT.length} projects; '${d.proj_short_name}' was converted. Others: ${n.PROJECT.filter(
        (P) => P !== d,
      )
        .map((P) => P.proj_short_name)
        .join(", ")}.`,
      hint: "Export one project at a time for an unambiguous result.",
    });
  const A = {
      sourceKind: "xer",
      sourceName: t,
      sourceVersion: o[1] || "XER",
      projectId: d.proj_short_name || "PROJECT",
      projectName: d.proj_short_name || "Project",
      dataDate: toIsoDateTime(d.last_recalc_date || d.next_data_date || ""),
      plannedStart: toIsoDateTime(d.plan_start_date || ""),
      plannedFinish: toIsoDateTime(d.scd_end_date || d.plan_end_date || ""),
      currency: o[8] || n.CURRTYPE?.[0]?.curr_short_name || "EUR",
      wbs: [],
      activities: [],
      relationships: [],
      calendars: [],
      resources: [],
      assignments: [],
      originalText: e,
    },
    p = (n.PROJWBS || []).filter((P) => P.proj_id === u),
    g = new Set(p.map((P) => P.wbs_id)),
    m = (P) => `W${P}`;
  p.sort((P, Y) => toNumber(P.seq_num) - toNumber(Y.seq_num));
  let w = null;
  for (const P of p) {
    const Y = {
      id: m(P.wbs_id),
      code: P.wbs_short_name || P.wbs_id,
      name: P.wbs_name || P.wbs_short_name || P.wbs_id,
      parentId: P.parent_wbs_id && g.has(P.parent_wbs_id) ? m(P.parent_wbs_id) : null,
      sourceId: P.wbs_id,
      isProjectNode: P.proj_node_flag === "Y",
      sequence: toNumber(P.seq_num),
    };
    (Y.isProjectNode && ((w = Y), (Y.parentId = null), P.wbs_name && (A.projectName = P.wbs_name)), A.wbs.push(Y));
  }
  if (!w) {
    const P = A.wbs.filter((Y) => !Y.parentId);
    P.length === 1
      ? ((w = P[0]), (w.isProjectNode = true))
      : ((w = {
          id: "W_PROJECT",
          code: A.projectId,
          name: A.projectName,
          parentId: null,
          sourceId: "0",
          isProjectNode: true,
        }),
        A.wbs.unshift(w),
        A.wbs.forEach((Y) => {
          Y !== w && !Y.parentId && (Y.parentId = w.id);
        }));
  }
  const v = new Set((n.TASK || []).filter((P) => P.proj_id === u).map((P) => P.clndr_id));
  for (const P of n.CALENDAR || []) {
    if (!(P.proj_id === u || !P.proj_id) && !v.has(P.clndr_id) && P.clndr_id !== d.clndr_id) continue;
    const W = parseP6Calendar(P.clndr_data || ""),
      L = Object.values(W.weekPattern).filter((V) => V.length).length;
    A.calendars.push({
      id: `C${P.clndr_id}`,
      name: P.clndr_name || `Calendar ${P.clndr_id}`,
      hoursPerDay: toNumber(P.day_hr_cnt, 8),
      hoursPerWeek: toNumber(P.week_hr_cnt, 40),
      isDefault: P.clndr_id === d.clndr_id,
      workingDays:
        L || Math.max(1, Math.min(7, Math.round(toNumber(P.week_hr_cnt, 40) / Math.max(1, toNumber(P.day_hr_cnt, 8))))),
      exceptions: W.exceptionDates.length,
      exceptionDates: W.exceptionDates,
      workingExceptions: W.workingExceptions,
      weekPattern: W.weekPattern,
      baseCalendarId: P.base_clndr_id ? `C${P.base_clndr_id}` : undefined,
      sourceId: P.clndr_id,
    });
  }
  A.calendars.length && !A.calendars.some((P) => P.isDefault) && (A.calendars[0].isDefault = true);
  const y = new Map(A.calendars.map((P) => [P.id, P]));
  for (const P of A.calendars)
    if (P.baseCalendarId && y.has(P.baseCalendarId)) {
      const Y = y.get(P.baseCalendarId);
      (!np(P.weekPattern) && np(Y.weekPattern) && ((P.weekPattern = Y.weekPattern), (P.workingDays = Y.workingDays)),
        P.exceptionDates?.length || (P.exceptionDates = Y.exceptionDates),
        P.workingExceptions?.length || (P.workingExceptions = Y.workingExceptions));
    }
  const x = new Map();
  for (const P of n.TASK || []) P.proj_id === u && x.set(P.clndr_id, (x.get(P.clndr_id) || 0) + 1);
  for (const P of A.calendars) {
    if (np(P.weekPattern)) continue;
    const Y = x.get(P.sourceId || "") || 0;
    ((P.weekPattern = standardWeek(P.hoursPerDay, P.hoursPerWeek)),
      (P.workingDays = Object.values(P.weekPattern).filter((W) => W.length).length),
      i.push({
        code: "xer-calendar-undecoded",
        severity: Y || P.isDefault ? "warning" : "info",
        message: `Calendar '${P.name}' carries no decodable working time in the XER${Y ? ` (used by ${Y} activities)` : ""}; a ${P.workingDays}-day week of ${P.hoursPerDay} h/day was rebuilt from the hours it declares (${P.hoursPerDay} h/day, ${P.hoursPerWeek} h/week).`,
        hint: "Check the calendar's working week in the target before relying on dates.",
      }));
  }
  const k = new Map((n.MEMOTYPE || []).map((P) => [P.memo_type_id, P.memo_type])),
    j = new Map();
  for (const P of n.TASKMEMO || []) {
    if (!P.task_id) continue;
    const Y = k.get(P.memo_type_id) || "",
      W = htmlToText(P.task_memo || "");
    W && (j.get(P.task_id) || j.set(P.task_id, []).get(P.task_id)).push(Y && Y !== "Notes" ? `${Y}: ${W}` : W);
  }
  const S = new Map((n.UDFTYPE || []).filter((P) => P.table_name === "TASK").map((P) => [P.udf_type_id, P])),
    N = new Map((n.UDFCODE || []).map((P) => [P.udf_code_id, P.udf_code_name || P.short_name])),
    D = new Map();
  for (const P of n.UDFVALUE || []) {
    const Y = S.get(P.udf_type_id);
    if (!Y || !P.fk_id) continue;
    const W = Y.udf_type_label || Y.udf_type_name || `UDF ${P.udf_type_id}`,
      L =
        P.udf_text ||
        (P.udf_date ? toIsoDateTime(P.udf_date) : "") ||
        (P.udf_number !== "" && P.udf_number != null ? P.udf_number : "") ||
        (P.udf_code_id && N.get(P.udf_code_id)) ||
        "";
    L !== "" && ((D.get(P.fk_id) || D.set(P.fk_id, {}).get(P.fk_id))[W] = L);
  }
  const T = new Map((n.ACTVTYPE || []).map((P) => [P.actv_code_type_id, P.actv_code_type])),
    I = new Map((n.ACTVCODE || []).map((P) => [P.actv_code_id, P])),
    M = new Map();
  for (const P of n.TASKACTV || []) {
    const Y = I.get(P.actv_code_id);
    if (!Y || !P.task_id) continue;
    const W = T.get(Y.actv_code_type_id) || `Code ${Y.actv_code_type_id}`;
    (M.get(P.task_id) || M.set(P.task_id, {}).get(P.task_id))[W] =
      Y.short_name + (Y.actv_code_name && Y.actv_code_name !== Y.short_name ? ` - ${Y.actv_code_name}` : "");
  }
  const z = (n.TASK || []).filter((P) => P.proj_id === u),
    U = new Map(),
    O = new Set();
  for (const P of z) {
    let Y = (P.task_code || `A${P.task_id}`).trim();
    if (O.has(Y)) {
      let Z = 2;
      for (; O.has(`${Y}-${Z}`);) Z++;
      (i.push({
        code: "xer-duplicate-task-code",
        severity: "warning",
        message: `Activity ID '${Y}' appears more than once in the XER; the duplicate was renamed '${Y}-${Z}'.`,
        hint: "",
      }),
        (Y = `${Y}-${Z}`));
    }
    (O.add(Y), U.set(P.task_id, Y));
    const W = P.task_type || "TT_Task",
      L = P.status_code || "TK_NotStart",
      V = toNumber(P.target_drtn_hr_cnt),
      _ = L === "TK_Complete" ? 0 : P.remain_drtn_hr_cnt === "" ? V : toNumber(P.remain_drtn_hr_cnt),
      q = P.complete_pct_type || d.def_complete_pct_type || "CP_Drtn";
    let $;
    if (L === "TK_Complete") $ = 100;
    else if (L === "TK_NotStart") $ = 0;
    else if (q === "CP_Phys") $ = toNumber(P.phys_complete_pct);
    else if (q === "CP_Units") {
      const Z = toNumber(P.target_work_qty) + toNumber(P.target_equip_qty);
      $ =
        Z > 0
          ? Math.max(0, Math.min(100, (100 * (toNumber(P.act_work_qty) + toNumber(P.act_equip_qty))) / Z))
          : toNumber(P.phys_complete_pct);
    } else $ = V > 0 ? Math.max(0, Math.min(100, (100 * (V - _)) / V)) : toNumber(P.phys_complete_pct);
    const ee = L !== "TK_NotStart",
      te = W === "TT_Mile" || W === "TT_FinMile",
      G = {
        id: Y,
        uid: P.task_id,
        sourceId: P.task_id,
        name: P.task_name || Y,
        wbsId: g.has(P.wbs_id) ? m(P.wbs_id) : w.id,
        outline: Y,
        summary: false,
        milestone: te,
        activityType: Qj[W] || "Task Dependent",
        calendarId: `C${P.clndr_id}`,
        durationHours: te ? 0 : V,
        remainingHours: te ? 0 : _,
        percentComplete: Math.round($ * 100) / 100,
        percentType: q === "CP_Phys" ? "Physical" : q === "CP_Units" ? "Units" : "Duration",
        physicalPercent: toNumber(P.phys_complete_pct),
        p6: Object.fromEntries(
          "phys_complete_pct est_wt complete_pct_type duration_type cstr_type cstr_date cstr_type2 cstr_date2 target_start_date target_end_date restart_date reend_date early_start_date early_end_date late_start_date late_end_date rem_late_start_date rem_late_end_date expect_end_date suspend_date resume_date priority_type total_float_hr_cnt free_float_hr_cnt driving_path_flag float_path float_path_order status_code act_start_date act_end_date remain_drtn_hr_cnt act_work_qty remain_work_qty target_work_qty act_equip_qty remain_equip_qty target_equip_qty"
            .split(" ")
            .filter((Z) => P[Z] !== undefined)
            .map((Z) => [Z, P[Z]]),
        ),
        start: toIsoDateTime(ee ? P.act_start_date : P.restart_date || P.early_start_date || P.target_start_date),
        finish: toIsoDateTime(
          L === "TK_Complete" ? P.act_end_date : P.reend_date || P.early_end_date || P.target_end_date,
        ),
        actualStart: toIsoDateTime(ee ? P.act_start_date : ""),
        actualFinish: toIsoDateTime(L === "TK_Complete" ? P.act_end_date : ""),
        constraintType: P.cstr_type || "",
        constraintDate: toIsoDateTime(P.cstr_date || ""),
        deadline: P.cstr_type2 === "CS_MEOB" ? toIsoDateTime(P.cstr_date2 || "") : "",
        secondaryConstraintType: P.cstr_type2 || "",
        secondaryConstraintDate: toIsoDateTime(P.cstr_date2 || ""),
        totalFloatHours:
          P.total_float_hr_cnt === "" || P.total_float_hr_cnt == null ? null : toNumber(P.total_float_hr_cnt),
        freeFloatHours:
          P.free_float_hr_cnt === "" || P.free_float_hr_cnt == null ? null : toNumber(P.free_float_hr_cnt),
        notes: (j.get(P.task_id) || []).join(`

`),
        manual: false,
        inactive: false,
        codes: {
          ...(M.get(P.task_id) || {}),
          ...(D.get(P.task_id) || {}),
        },
        earlyStart: toIsoDateTime(P.early_start_date || ""),
        earlyFinish: toIsoDateTime(P.early_end_date || ""),
        lateStart: toIsoDateTime(P.late_start_date || ""),
        lateFinish: toIsoDateTime(P.late_end_date || ""),
        floatPath:
          P.float_path !== "" && P.float_path != null && Number.isFinite(Number(P.float_path))
            ? Number(P.float_path)
            : undefined,
        floatPathOrder:
          P.float_path_order !== "" && P.float_path_order != null && Number.isFinite(Number(P.float_path_order))
            ? Number(P.float_path_order)
            : undefined,
      };
    (G.start || (G.start = toIsoDateTime(P.target_start_date || P.act_start_date || "")),
      G.finish || (G.finish = toIsoDateTime(P.target_end_date || P.act_end_date || G.start)),
      W === "TT_FinMile" && G.start && !G.finish && (G.finish = G.start),
      A.activities.push(G));
  }
  A.p6Sched = (n.SCHEDOPTIONS || []).find((P) => P.proj_id === u) || null;
  A.lagCalendar = A.p6Sched?.sched_calendar_on_relationship_lag || "";
  A.p6Proj = {};
  for (const P of [
    "critical_drtn_hr_cnt",
    "critical_path_type",
    "def_complete_pct_type",
    "plan_start_date",
    "plan_end_date",
    "scd_end_date",
    "last_schedule_date",
  ])
    d[P] && (A.p6Proj[P] = d[P]);
  A.codeKinds = {};
  A.codeValues = {};
  for (const P of S.values()) A.codeKinds[P.udf_type_label || P.udf_type_name || `UDF ${P.udf_type_id}`] = "udf";
  for (const [P, Y] of T) A.codeKinds[Y] = "code";
  for (const P of I.values()) {
    const Y = T.get(P.actv_code_type_id) || `Code ${P.actv_code_type_id}`;
    (A.codeValues[Y] || (A.codeValues[Y] = {}))[
      P.short_name + (P.actv_code_name && P.actv_code_name !== P.short_name ? ` - ${P.actv_code_name}` : "")
    ] = [P.short_name, P.actv_code_name || P.short_name];
  }
  {
    const P = [],
      Y = (n.TASKRSRC || []).filter((W) => W.proj_id === u && !W.rsrc_id && W.role_id).length,
      W = (n.PROJCOST || []).filter((L) => L.proj_id === u).length,
      L = (n.TASKPROC || []).length,
      V = (n.WBSMEMO || []).filter((_) => _.proj_id === u).length;
    (Y && P.push(`${Y} role-only assignments`),
      W && P.push(`${W} expenses`),
      L && P.push(`${L} activity steps`),
      V && P.push(`${V} WBS notes`));
    P.length &&
      i.push({
        code: "xer-not-carried",
        severity: "warning",
        message: `Present in the XER but not carried by a conversion: ${P.join(", ")}.`,
        hint: "Import the original XER if the target needs these.",
      });
  }
  const re = {
    PR_FS: "FS",
    PR_SS: "SS",
    PR_FF: "FF",
    PR_SF: "SF",
  };
  let oe = 0;
  for (const P of n.TASKPRED || []) {
    const Y = U.get(P.task_id),
      W = U.get(P.pred_task_id);
    if (!Y || !W) {
      P.task_id && U.has(P.task_id) && oe++;
      continue;
    }
    A.relationships.push({
      id: P.task_pred_id || `R${A.relationships.length + 1}`,
      predecessorId: W,
      successorId: Y,
      type: re[P.pred_type] || "FS",
      lagHours: toNumber(P.lag_hr_cnt),
      external: P.pred_proj_id !== P.proj_id,
    });
  }
  oe &&
    i.push({
      code: "xer-external-links",
      severity: "info",
      message: `${oe} relationships point to activities in other projects and were not carried.`,
      hint: "",
    });
  const ie = new Map(),
    J = new Set((n.TASKRSRC || []).filter((P) => P.proj_id === u).map((P) => P.rsrc_id));
  for (const P of n.RSRC || []) {
    if (!J.has(P.rsrc_id)) continue;
    const Y = P.rsrc_short_name || P.rsrc_id;
    ie.set(P.rsrc_id, Y);
    const W = (n.RSRCRATE || []).find((L) => L.rsrc_id === P.rsrc_id);
    A.resources.push({
      id: Y,
      name: P.rsrc_name || Y,
      type: P.rsrc_type === "RT_Mat" ? "material" : P.rsrc_type === "RT_Equip" ? "nonlabor" : "labor",
      email: P.email_addr || "",
      maxUnits: toNumber(W?.max_qty_per_hr, 1),
      standardRate: toNumber(W?.cost_per_qty, 0),
      p6Type: P.rsrc_type,
    });
  }
  for (const P of n.TASKRSRC || []) {
    if (P.proj_id !== u) continue;
    const Y = U.get(P.task_id),
      W = ie.get(P.rsrc_id);
    !Y ||
      !W ||
      A.assignments.push({
        id: P.taskrsrc_id,
        activityId: Y,
        resourceId: W,
        units: toNumber(P.target_qty_per_hr, 1),
        plannedHours: toNumber(P.target_qty),
        actualHours: toNumber(P.act_reg_qty) + toNumber(P.act_ot_qty),
        remainingHours: toNumber(P.remain_qty),
        plannedCost: toNumber(P.target_cost),
        actualCost: toNumber(P.act_reg_cost) + toNumber(P.act_ot_cost),
        p6: Object.fromEntries(
          Object.entries(P).filter(([L]) => !/_id$|^guid$|^create_|^curv|_crv$|^taskrsrc_sum/.test(L)),
        ),
      });
  }
  return (
    i.push(...normaliseSchedule(A)),
    {
      schedule: A,
      findings: i,
      projects: f,
    }
  );
}
export { Hj, readXer };
