import { toIsoDateTime } from "../core/xml-and-dates.js";
import { mergeDuplicateLinks } from "../core/links.js";
import { DateParts, Tf, calendarToXer, kS } from "./dates-and-calendars.js";
import { IS, MS, durationHours, jb, parseLocalDate, wb } from "./project-xml.js";
const Pi = {
    activity_id: 40,
    activity_name: 120,
    wbs_code: 20,
    wbs_name: 100,
    resource_id: 20,
    resource_name: 100,
    calendar_name: 255,
    code_value: 60,
    code_name: 100,
    udf_text: 255,
    project_id: 20,
    project_name: 100,
    code_type_name: 60,
    udf_name: 40,
  },
  _g = {
    CS_ALAP: "As Late As Possible",
    CS_MEO: "Finish On",
    CS_MEOA: "Finish On or After",
    CS_MEOB: "Finish On or Before",
    CS_MSO: "Start On",
    CS_MSOA: "Start On or After",
    CS_MSOB: "Start On or Before",
    CS_MANDSTART: "Mandatory Start",
    CS_MANDFIN: "Mandatory Finish",
  },
  FS = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  TS = {
    "Task Dependent": "TT_Task",
    "Resource Dependent": "TT_Rsrc",
    "Level of Effort": "TT_LOE",
    "WBS Summary": "TT_WBS",
    "Start Milestone": "TT_Mile",
    "Finish Milestone": "TT_FinMile",
  };
function ji(t, e) {
  return t
    ? ((t = String(t)
        .replace(/[\t\r\n\x00-\x08\x0b\x0c\x0e-\x1f]+/g, " ")
        .trim()
        .replace(/ {2,}/g, " ")),
      e && t.length > e && (t = t.slice(0, e).replace(/\s+$/, "")),
      t)
    : "";
}
function $g(t) {
  return t
    ? (
        "<html><body>" +
        FS(
          t
            .replace(
              /\r\n/g,
              `
`,
            )
            .replace(
              /\r/g,
              `
`,
            ),
        )
          .replace(/\t/g, "    ")
          .replace(
            /\n/g,
            `<br/>
`,
          ) +
        "</body></html>"
      ).replace(/\n/g, "")
    : "";
}
function kb(t, e, n) {
  let i = String(t || "")
    .trim()
    .replace(/[^A-Za-z0-9\-_.]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toUpperCase()
    .replace(/-{2,}/g, "-");
  return (i.length > e && (i = i.slice(0, e)), (i = i.replace(/[-.]+$/, "")), i.length ? i : n);
}
const Hs = (t, e = 4) => (t == null ? null : Math.round(t * Math.pow(10, e)) / Math.pow(10, e)),
  Or = (t) => (Math.round(t * 1e4) / 1e4).toString();
class IssueLog {
  constructor() {
    ((this.items = []),
      (this.stats = {}),
      (this.calendars = []),
      (this.checks = []),
      (this.preview = null),
      (this.verification = null));
  }
  add(e, n, i, o, r) {
    this.items.push({
      category: e,
      severity: n,
      message: i,
      msp_uid: o ? o.uid : null,
      msp_id: o ? o.id : null,
      task_name: o ? o.name : "",
      activity_id: r || "",
    });
  }
  info(e, n, i = null, o = "") {
    this.add(e, "info", n, i, o);
  }
  warn(e, n, i = null, o = "") {
    this.add(e, "warning", n, i, o);
  }
  error(e, n, i = null, o = "") {
    this.add(e, "error", n, i, o);
  }
  count(e) {
    return this.items.filter((n) => n.severity === e).length;
  }
}
const _S = [
  "CURRTYPE",
  "MEMOTYPE",
  "UDFTYPE",
  "UMEASURE",
  "COSTTYPE",
  "PROJECT",
  "CALENDAR",
  "SCHEDOPTIONS",
  "PROJWBS",
  "RSRC",
  "ACTVTYPE",
  "RSRCRATE",
  "TASK",
  "WBSMEMO",
  "ACTVCODE",
  "PROJCOST",
  "TASKMEMO",
  "TASKPRED",
  "TASKRSRC",
  "TASKACTV",
  "UDFVALUE",
];
class XerProject {
  constructor() {
    ((this.currency = "USD"), (this.exportDate = new Date()), (this.tables = {}));
    for (const e of _S) this.tables[e] = [];
    ((this.activities = []), (this.taskP6ByUid = new Map()), (this.dataDate = null), (this.projId = 0));
  }
  rows(e) {
    return this.tables[e];
  }
}
function xbPick(row, src, skip) {
  for (const k of Object.keys(row)) skip.includes(k) || src[k] == null || src[k] === "" || (row[k] = src[k]);
}
function mapConstraint() {
  return {
    projectShortName: "",
    projectName: "",
    activityIdMode: "p6",
    activityIdPrefix: "A",
    activityIdBase: 1e3,
    activityIdStep: 10,
    wbsCodeSource: "wbs",
    msoMfo: "auto",
    manualTasks: "start_on_or_after",
    deadline: "secondary",
    summaryLinks: "distribute",
    inactiveTasks: "skip",
    taskTypePolicy: "task",
    percentCompleteType: "duration",
    pinOpenStarts: true,
    milestoneFinishKeywords: [
      "complete",
      "completion",
      "finish",
      "finished",
      "end",
      "handover",
      "hand-over",
      "hand over",
      "close-out",
      "closeout",
      "closed",
      "achieved",
      "accepted",
      "delivered",
      "energis",
      "energiz",
      "ready for",
    ],
    milestoneStartKeywords: [
      "start",
      "commence",
      "kick-off",
      "kickoff",
      "mobilis",
      "mobiliz",
      "award",
      "notice to proceed",
      "ntp",
    ],
    calendarsScope: "project",
    lagCalendar: "successor",
    equipmentGroupRegex: "^\\s*(plant|equipment|nonlabor|non-labor|non labor|machine|crane)",
    rateEffectiveDate: "1970-01-01",
    customFields: {},
    codeMaxDistinct: 250,
    codesScope: "AS_Project",
    traceUdfs: true,
    notes: true,
    expenses: true,
    resources: true,
    rates: true,
    baseline: -1,
    currency: "",
    encoding: "cp1252",
    xerVersion: "19.12",
    dataDate: "",
    idBase: 1e3,
    maxExceptionDates: 5e3,
    datePreview: true,
    verify: true,
    previewToleranceHours: 1,
  };
}
class XerBuilder {
  constructor(e, n) {
    ((this.p = e),
      (this.o = Object.assign(mapConstraint(), n || {})),
      (this.A = new IssueLog()),
      (this.B = new XerProject()),
      (this._next = {}),
      (this.nodes = []),
      (this.nodeByUid = new Map()),
      (this.root = null),
      (this.engine = new calendarToXer(e, this.o.maxExceptionDates)),
      (this.calP6 = new Map()),
      (this.effByP6 = new Map()),
      (this.defaultCalUid = -1),
      (this.cal24Uid = null),
      (this.succMap = new Map()),
      (this.rsrcP6 = new Map()),
      (this.rsrcType = new Map()),
      (this.assignByTask = new Map()),
      (this.infoByTaskId = new Map()));
  }
  nid(e) {
    return ((this._next[e] = (this._next[e] || this.o.idBase) + 1), this._next[e]);
  }
  pct(e) {
    return e === "physical" ? "CP_Phys" : e === "units" ? "CP_Units" : "CP_Drtn";
  }
  run() {
    const e = this.o,
      n = this.p,
      i = this.B;
    return (
      (i.currency = ((e.currency || n.currencyCode || "USD") + "").toUpperCase().slice(0, 6)),
      (i.projId = this.nid("PROJECT")),
      this.setDataDate(),
      this.prepareNodes(),
      this.buildCalendars(),
      this.buildProject(),
      this.buildWbs(),
      this.buildActivities(),
      this.buildRelationships(),
      e.resources && this.buildResources(),
      this.buildCodesAndUdfs(),
      e.notes && this.buildNotes(),
      e.expenses && this.buildExpenses(),
      this.finalise(),
      e.baseline >= 0 && this.buildBaseline(e.baseline),
      this.computeStats(),
      i
    );
  }
  setDataDate() {
    const e = this.o,
      n = this.p;
    let i, o;
    if (e.dataDate) {
      const r = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(e.dataDate);
      ((i = DateParts.make(+r[1], +r[2], +r[3], +(r[4] || 0), +(r[5] || 0))), (o = "option"));
    } else if (n.statusDate) ((i = n.statusDate), (o = "MS Project Status Date"));
    else {
      const r = [];
      for (const d of n.tasks)
        d.isNull || (d.actualStart && r.push(d.actualStart), d.actualFinish && r.push(d.actualFinish));
      const c = n.tasks.filter((d) => d.start && !d.isNull).map((d) => d.start);
      if (r.length)
        ((i = new Date(Math.max(...r.map((d) => d.getTime())))),
          (o = "latest actual date in the plan (no Status Date set)"),
          this.A.warn(
            "data",
            `No Status Date in the plan; the latest actual date (${DateParts.fmtNice(i)}) is used as the P6 Data Date. Set Project > Project Information > Status date before exporting for an exact data date.`,
          ));
      else {
        const d = c.length ? new Date(Math.min(...c.map((u) => u.getTime()))) : null;
        ((i =
          n.startDate && d ? new Date(Math.min(n.startDate.getTime(), d.getTime())) : n.startDate || d || new Date()),
          (o = "project start / earliest planned start (plan has no progress and no Status Date)"),
          this.A.info(
            "data",
            "Plan has no progress and no Status Date; the earlier of the project start and the earliest planned start is used as the P6 Data Date.",
          ),
          n.startDate &&
            d &&
            d < n.startDate &&
            this.A.info(
              "data",
              `Activities start before the MS Project Start Date (${DateParts.fmtNice(d)} < ${DateParts.fmtNice(n.startDate)}); the Data Date is set to ${DateParts.fmtNice(i)} so nothing moves on import.`,
            ));
      }
    }
    ((this.B.dataDate = i),
      (this.B.mspProjectStart = n.startDate || null),
      this.A.info("data", `Data Date = ${DateParts.fmt(i)} (source: ${o})`));
  }
  prepareNodes() {
    const e = this.p,
      n = this.o,
      i = this.A;
    for (const r of e.tasks)
      for (const c of r.predecessors)
        (this.succMap.has(c.predUid) || this.succMap.set(c.predUid, []), this.succMap.get(c.predUid).push(r));
    for (const r of e.assignments)
      (this.assignByTask.has(r.taskUid) || this.assignByTask.set(r.taskUid, []),
        this.assignByTask.get(r.taskUid).push(r));
    this.root = {
      task: {
        uid: -1,
        name: e.name,
      },
      kind: "root",
      children: [],
      parent: null,
      skip: "",
      wbsP6Id: null,
    };
    const o = [this.root];
    for (const r of e.tasks) {
      if (r.outlineLevel <= 0 && r.uid === 0) {
        r.name && !e.title && (e.title = r.name);
        continue;
      }
      const c = {
        task: r,
        parent: null,
        children: [],
        kind: "activity",
        skip: "",
        wbsP6Id: null,
        taskP6Id: null,
        activityId: "",
        carrier: false,
        seq: 0,
      };
      if (r.isNull) {
        ((c.skip = "blank row"), (c.parent = o[o.length - 1]), this.nodes.push(c), this.nodeByUid.set(r.uid, c));
        continue;
      }
      for (
        r.isNull || (r.name.trim() === "" && !r.summary && r.durationHours === 0 && r.predecessors.length === 0)
          ? (c.skip = "blank row")
          : r.external
            ? (c.skip = "external task (cross-project link placeholder)")
            : !r.active && n.inactiveTasks === "skip" && (c.skip = "inactive task");
        o.length > 1 && o[o.length - 1].task.outlineLevel >= r.outlineLevel;
      )
        o.pop();
      const d = o[o.length - 1];
      ((c.parent = d),
        d.skip && !c.skip && (c.skip = "child of skipped task (" + d.skip + ")"),
        d.children.push(c),
        this.nodes.push(c),
        this.nodeByUid.set(r.uid, c),
        o.push(c));
    }
    for (const r of this.nodes) {
      if (r.skip) {
        r.skip !== "blank row" && i.info("skipped", "Skipped: " + r.skip, r.task);
        continue;
      }
      const c = r.children.some((d) => !d.skip);
      r.kind = r.task.summary ? "wbs" : "activity";
    }
    for (const r of this.nodes) {
      if (r.skip || r.kind !== "wbs") continue;
      const c = r.task,
        d = [];
      c.predecessors.length && d.push(c.predecessors.length + " predecessor link(s)");
      const u = this.succMap.get(c.uid);
      (u && u.length && d.push(u.length + " successor link(s)"),
        c.constraintType !== 0 && c.constraintDate && d.push(jb[c.constraintType] || "constraint"));
      const f = this.assignByTask.get(c.uid);
      (n.resources && f && f.length && d.push("resource assignment(s)"),
        c.deadline && n.deadline !== "ignore" && d.push("deadline"),
        d.length &&
          (n.summaryLinks === "wbs_summary" || n.summaryLinks === "distribute"
            ? ((r.carrier = true),
              i.info(
                "wbs",
                "Summary task carries schedule content (" +
                  d.join(", ") +
                  "); a WBS Summary activity (TT_WBS) was created under its WBS node to hold it" +
                  (n.summaryLinks === "distribute"
                    ? "; its relationships are applied to the activities in the WBS (MS Project semantics)"
                    : ""),
                c,
              ))
            : i.warn("wbs", "Summary task schedule content dropped (" + d.join(", ") + ")", c)));
    }
  }
  taskCalUid(e) {
    return e.calendarUid != null && this.p.calendars.has(e.calendarUid) ? e.calendarUid : this.defaultCalUid;
  }
  extField(e, n) {
    if (!this._fidByName) {
      this._fidByName = new Map();
      for (const [o, r] of this.p.extFieldDefs)
        (r.fieldName && this._fidByName.set(r.fieldName.toLowerCase(), o),
          r.alias && this._fidByName.set(r.alias.toLowerCase(), o));
    }
    const i = this._fidByName.get(n.toLowerCase());
    if (i == null) return "";
    for (const o of e.extValues || []) if (o.fieldId === i && o.value) return o.value;
    return "";
  }
  ensureCalendar(e, n, i, o) {
    if (this.calP6.has(e)) return this.calP6.get(e);
    const r = e !== -24 ? this.engine.effective(e) : this.engine.synthetic24h(),
      c = this.nid("CALENDAR");
    (this.calP6.set(e, c),
      this.effByP6.set(c, r),
      this.B.rows("CALENDAR").push(this.calendarRow(r, c, n, i, o, this.B.projId)));
    const d = Tf(r);
    this.A.calendars.push({
      p6_id: c,
      msp_uid: e,
      name: r.name,
      type: n,
      hours_per_day: d[0],
      hours_per_week: d[1],
      working_days: r.workingDaysPerWeek,
      exceptions: r.exceptions.size,
      is_24h: r.is24h,
      notes: r.notes.join("; "),
    });
    for (const u of r.notes) this.A.info("calendar", `Calendar '${r.name}': ${u}`);
    return c;
  }
  calendarRow(e, n, i, o, r, c) {
    const d = Tf(e),
      u = ji(e.name, Pi.calendar_name);
    return {
      clndr_id: n,
      default_flag: r && i === "CA_Base" ? "Y" : "N",
      clndr_name: u || "Calendar " + n,
      proj_id: i === "CA_Project" ? c : "",
      base_clndr_id: o || "",
      last_chng_date: "",
      clndr_type: i,
      day_hr_cnt: d[0],
      week_hr_cnt: d[1],
      month_hr_cnt: d[2],
      year_hr_cnt: d[3],
      rsrc_private: "N",
      clndr_data: kS(e),
    };
  }
  buildCalendars() {
    const e = this.p,
      n = this.o,
      i = this.A,
      o = [...e.calendars.values()].filter((d) => d.isBase).map((d) => d.uid);
    e.calendarUid != null && e.calendars.has(e.calendarUid)
      ? (this.defaultCalUid = e.calendarUid)
      : o.length
        ? ((this.defaultCalUid = o[0]),
          i.warn(
            "calendar",
            `Project calendar UID ${e.calendarUid} not found; '${e.calendars.get(o[0]).name}' used as default`,
          ))
        : ((this.defaultCalUid = -1),
          i.warn("calendar", "No calendars in the plan; MS Project default week (Mon-Fri 08:00-17:00) assumed"));
    const r = n.calendarsScope === "project" ? "CA_Project" : "CA_Base";
    this.ensureCalendar(this.defaultCalUid, r, null, true);
    for (const d of this.nodes)
      d.skip || (d.kind !== "activity" && !d.carrier) || this.ensureCalendar(this.taskCalUid(d.task), r, null, false);
    if (this.nodes.some((d) => !d.skip && d.kind === "activity" && d.task.elapsed)) {
      for (const d of o) {
        const u = this.engine.effective(d);
        if (u.is24h && u.exceptions.size === 0) {
          this.cal24Uid = d;
          break;
        }
      }
      (this.cal24Uid == null && (this.cal24Uid = -24),
        this.ensureCalendar(this.cal24Uid, r, null, false),
        i.info(
          "calendar",
          `Elapsed-duration tasks present: 24-hour calendar '${this.effByP6.get(this.calP6.get(this.cal24Uid)).name}' used for them`,
        ));
    }
    const c = e.minutesPerDay / 60;
    for (const [d, u] of this.effByP6) {
      const f = Tf(u)[0];
      !u.is24h &&
        Math.abs(f - c) > 0.01 &&
        i.warn(
          "calendar",
          `Calendar '${u.name}' works ${Or(f)} h/day but MS Project's 'Hours per day' option is ${Or(c)}. Durations are exported in hours (exact); P6 will display them in days using ${Or(f)} h/day, so day values may differ from MS Project's display. Hours and dates are unaffected.`,
        );
    }
  }
  projectShortName() {
    return this.o.projectShortName
      ? ji(this.o.projectShortName, Pi.project_id)
      : kb(this.p.name, Pi.project_id, "PROJ");
  }
  buildProject() {
    const e = this.p,
      n = this.o,
      i = this.B,
      o = i.currency;
    i.rows("CURRTYPE").push({
      curr_id: 1,
      decimal_digit_cnt: e.currencyDigits || 2,
      curr_symbol: ji(e.currencySymbol) || o,
      decimal_symbol: ".",
      digit_group_symbol: ",",
      pos_curr_fmt_type: "#1.1",
      neg_curr_fmt_type: "(#1.1)",
      curr_type: o,
      curr_short_name: o,
      group_digit_cnt: 3,
      base_exch_rate: 1,
    });
    const r = e.tasks.filter((p) => p.start && !p.isNull).map((p) => p.start.getTime()),
      c = e.tasks.filter((p) => p.finish && !p.isNull).map((p) => p.finish.getTime()),
      d = e.startDate || (r.length ? new Date(Math.min(...r)) : i.dataDate),
      u = e.finishDate || (c.length ? new Date(Math.max(...c)) : d),
      f = e.creationDate || new Date();
    i.rows("PROJECT").push({
      proj_id: i.projId,
      fy_start_month_num: 1,
      rsrc_self_add_flag: "Y",
      allow_complete_flag: "Y",
      rsrc_multi_assign_flag: "Y",
      checkout_flag: "N",
      project_flag: "Y",
      step_complete_flag: "N",
      cost_qty_recalc_flag: "Y",
      batch_sum_flag: "Y",
      name_sep_char: ".",
      def_complete_pct_type: this.pct(n.percentCompleteType),
      proj_short_name: this.projectShortName(),
      acct_id: "",
      orig_proj_id: "",
      source_proj_id: "",
      base_type_id: "",
      clndr_id: this.calP6.get(this.defaultCalUid),
      sum_base_proj_id: "",
      task_code_base: n.activityIdBase,
      task_code_step: n.activityIdStep,
      priority_num: 10,
      wbs_max_sum_level: 0,
      strgy_priority_num: 100,
      last_checksum: "",
      critical_drtn_hr_cnt: 0,
      def_cost_per_qty: 0,
      last_recalc_date: i.dataDate,
      plan_start_date: d,
      plan_end_date: "",
      scd_end_date: u,
      add_date: f,
      last_tasksum_date: "",
      fcst_start_date: "",
      def_duration_type: "DT_FixedDrtn",
      task_code_prefix: n.activityIdPrefix,
      guid: "",
      def_qty_type: "QT_Hour",
      add_by_name: "admin",
      web_local_root_path: "",
      proj_url: "",
      def_rate_type: "COST_PER_QTY",
      add_act_remain_flag: "N",
      act_this_per_link_flag: "Y",
      def_task_type: "TT_Task",
      act_pct_link_flag: "N",
      critical_path_type: "CT_TotFloat",
      task_code_prefix_flag: "Y",
      def_rollup_dates_flag: "Y",
      use_project_baseline_flag: "Y",
      rem_target_link_flag: "Y",
      reset_planned_flag: "N",
      allow_neg_act_flag: "N",
      sum_assign_level: "SL_Taskrsrc",
      last_fin_dates_id: "",
      fintmpl_id: "",
      last_baseline_update_date: "",
      cr_external_key: "",
      apply_actuals_date: "",
      last_schedule_date: "",
      location_id: "",
      loaded_scope_level: 7,
      export_flag: "Y",
      new_fin_dates_id: "",
      baselines_to_export: "",
      baseline_names_to_export: "",
      next_data_date: "",
      close_period_flag: "",
      sum_refresh_date: "",
      trsrcsum_loaded: "",
      sumtask_loaded: "",
    });
    const A =
      n.lagCalendar === "predecessor" ? "rcal_Predecessor" : n.lagCalendar === "24h" ? "rcal_24Hour" : "rcal_Successor";
    (i.rows("SCHEDOPTIONS").push({
      schedoptions_id: i.projId,
      proj_id: i.projId,
      sched_outer_depend_type: "SD_Both",
      sched_open_critical_flag: "N",
      sched_lag_early_start_flag: "Y",
      sched_retained_logic: "Y",
      sched_setplantoforecast: "N",
      sched_float_type: "FT_Min",
      sched_calendar_on_relationship_lag: A,
      sched_use_expect_end_flag: "Y",
      sched_progress_override: "N",
      level_float_thrs_cnt: 0,
      level_outer_assign_flag: "Y",
      level_outer_assign_priority: 5,
      level_over_alloc_pct: 25,
      level_within_float_flag: "N",
      level_keep_sched_date_flag: "Y",
      level_all_rsrc_flag: "Y",
      sched_use_project_end_date_for_float: "N",
      enable_multiple_longest_path_calc: "N",
      limit_multiple_longest_path_calc: "Y",
      max_multiple_longest_path: 10,
      use_total_float_multiple_longest_paths: "Y",
      key_activity_for_multiple_longest_paths: "",
      LevelPriorityList: "priority_type,ASC_BY_FIELD/ASC",
    }),
      this.o.p6Sched && xbPick(i.rows("SCHEDOPTIONS")[0], this.o.p6Sched, ["schedoptions_id", "proj_id"]),
      this.o.p6Proj && Object.assign(i.rows("PROJECT")[0], this.o.p6Proj),
      this.o.p6Sched ||
        this.A.info(
          "project",
          `P6 schedule option 'calendar for relationship lag' = ${A} (MS Project computes lag on the successor's calendar)`,
        ));
  }
  wbsShortName(e) {
    const n = e.task;
    let i = "";
    if (this.o.wbsCodeSource === "wbs" && n.wbs) {
      i = n.wbs.trim();
      const r = e.parent && e.parent.kind === "wbs" && e.parent.task.wbs ? e.parent.task.wbs.trim() : "";
      if (!this.o.p6Source && r && i.startsWith(r) && i.length > r.length) {
        const c = i.slice(r.length).replace(/^[.\-_/ ]+/, "");
        c && (i = c);
      }
    }
    if (!i) {
      const r = n.outlineNumber || String(e.seq);
      i = r.includes(".") ? r.slice(r.lastIndexOf(".") + 1) : r;
    }
    return ji(i, Pi.wbs_code) || String(e.seq);
  }
  buildWbs() {
    const e = this.B,
      n = this.p,
      i = this.root;
    i.wbsP6Id = this.nid("PROJWBS");
    const o = ji(this.o.projectName || n.name, Pi.wbs_name);
    e.rows("PROJWBS").push(this.wbsRow(i.wbsP6Id, null, 0, this.projectShortName(), o || "Project", true, e.projId));
    let r = 0;
    const c = new Map();
    for (const d of this.nodes) {
      if (d.skip || ((d.seq = ++r), d.kind !== "wbs")) continue;
      d.wbsP6Id = this.nid("PROJWBS");
      let u = d.parent;
      for (; u && u.kind !== "wbs" && u.kind !== "root";) u = u.parent;
      const f = u && u.wbsP6Id ? u.wbsP6Id : i.wbsP6Id,
        A = new Set();
      if (u)
        for (const y of u.children)
          y !== d && y.kind === "wbs" && y.wbsP6Id && c.has(y.wbsP6Id) && A.add(c.get(y.wbsP6Id).wbs_short_name);
      let p = this.wbsShortName(d),
        g = p,
        m = 2;
      for (; A.has(p);) ((p = g.slice(0, Math.min(g.length, Pi.wbs_code - 2)) + "-" + m), m++);
      let w = ji(d.task.name, Pi.wbs_name);
      (w ||
        ((w = d.task.id != null && d.task.id !== "" ? "Summary " + d.task.id : p),
        this.A.info("wbs", `Summary task has no name; written as "${w}"`, d.task)),
        ji(d.task.name).length > Pi.wbs_name &&
          this.A.info("wbs", `WBS name truncated to ${Pi.wbs_name} characters`, d.task));
      const v = this.wbsRow(d.wbsP6Id, f, r, p, w, false, e.projId);
      (e.rows("PROJWBS").push(v), c.set(d.wbsP6Id, v));
    }
  }
  wbsRow(e, n, i, o, r, c, d) {
    return {
      wbs_id: e,
      proj_id: d,
      obs_id: "",
      seq_num: i,
      est_wt: 1,
      proj_node_flag: c ? "Y" : "N",
      sum_data_flag: "Y",
      status_code: "WS_Open",
      wbs_short_name: o,
      wbs_name: r,
      phase_id: "",
      parent_wbs_id: n || "",
      ev_user_pct: 6,
      ev_etc_user_value: 0.88,
      orig_cost: 0,
      indep_remain_total_cost: 0,
      ann_dscnt_rate_pct: "",
      dscnt_period_type: "",
      indep_remain_work_qty: 0,
      anticip_start_date: "",
      anticip_end_date: "",
      ev_compute_type: "EC_Cmp_pct",
      ev_etc_compute_type: "EE_PF_cpi",
      guid: "",
      tmpl_guid: "",
      plan_open_state: "",
    };
  }
  activityIds(e) {
    const n = this.o,
      i = this.A,
      o = new Set(),
      r = n.activityIdMode || "p6",
      c = r.startsWith("field:") ? r.slice(6) : null,
      d = new Map();
    for (const [u, f] of this.p.extFieldDefs)
      (d.set(f.fieldName.toLowerCase(), u), f.alias && d.set(f.alias.toLowerCase(), u));
    for (const [u, f] of Object.entries(wb)) d.has(f.toLowerCase()) || d.set(f.toLowerCase(), +u);
    e.forEach((u, f) => {
      const A = u.task;
      let p = "";
      if (r === "msp_id") p = String(A.id);
      else if (r === "msp_uid") p = String(A.uid);
      else if (r === "outline") p = A.outlineNumber;
      else if (c) {
        const w = d.get(c.toLowerCase());
        if (w != null) for (const v of A.extValues) v.fieldId === w && v.value && (p = String(v.value).trim());
        p || (p = String(A.id));
      }
      (p || (p = n.activityIdPrefix + (n.activityIdBase + f * n.activityIdStep)),
        (p = ji(p, Pi.activity_id)),
        u.carrier && (p = ji(p + "-SUM", Pi.activity_id)));
      let g = p,
        m = 2;
      for (; o.has(p);) ((p = g.slice(0, Math.min(g.length, Pi.activity_id - 3)) + "-" + m), m++);
      (p !== g && i.warn("activity", `Activity ID '${g}' duplicated; '${p}' used instead`, A),
        o.add(p),
        (u.activityId = p));
    });
  }
  isDescendant(e, n) {
    let i = e.parent;
    for (; i;) {
      if (i === n) return true;
      i = i.parent;
    }
    return false;
  }
  priorityOf(e) {
    return e >= 1e3 ? "PT_Top" : e >= 800 ? "PT_High" : e >= 400 ? "PT_Normal" : e >= 200 ? "PT_Low" : "PT_Lowest";
  }
  durationType(e) {
    return e.taskType === 0 ? "DT_FixedRate" : e.taskType === 2 ? "DT_FixedQty" : "DT_FixedDrtn";
  }
  milestoneKind(e, n) {
    const i = e.name.toLowerCase();
    if (n && e.start) {
      const d = DateParts.h(e.start) * 60 + DateParts.mi(e.start),
        u = n.rangesOn(e.start),
        f = u.some((p) => Math.abs(p[1] - d) < 0.01),
        A = u.some((p) => Math.abs(p[0] - d) < 0.01);
      if (f && !A)
        return [
          "finish",
          `sits at the end of a working period (${DateParts.fmt(e.start).slice(11)}); a P6 Finish Milestone keeps the same date`,
        ];
      if (A && !f && !this.o.milestoneFinishKeywords.some((p) => i.includes(p)))
        return ["start", `sits at the start of a working period (${DateParts.fmt(e.start).slice(11)})`];
    }
    if (this.o.milestoneStartKeywords.some((d) => i.includes(d))) return ["start", "name suggests a start event"];
    if (this.o.milestoneFinishKeywords.some((d) => i.includes(d)))
      return ["finish", "name suggests a completion event"];
    const o = e.predecessors.length > 0,
      r = this.succMap.get(e.uid),
      c = r && r.length > 0;
    return o && !c
      ? ["finish", "has predecessors but no successors (terminal event)"]
      : o && e.predecessors.every((d) => d.type === "FF")
        ? ["finish", "driven only by Finish-to-Finish links"]
        : ["start", "default"];
  }
  constraints(e, n) {
    const i = this.o,
      o = this.A,
      r = this.p,
      c = e.constraintType,
      d = e.constraintDate,
      u = {
        type: null,
        type2: null,
        date: null,
        date2: null,
      },
      f = jb[c];
    if (c === 1) u.type = "CS_ALAP";
    else if ((c === 2 || c === 3) && d) {
      let p = i.msoMfo === "auto" ? (r.honorConstraints ? "mandatory" : "start_on") : i.msoMfo;
      ((u.type = p === "mandatory" ? (c === 2 ? "CS_MANDSTART" : "CS_MANDFIN") : c === 2 ? "CS_MSO" : "CS_MEO"),
        (u.date = d),
        o.info(
          "constraint",
          `${f} -> ${_g[u.type]} (${r.honorConstraints ? "MS Project honours constraint dates over links" : "MS Project does not honour constraints over links"})`,
          e,
          n.activityId,
        ));
    } else
      c >= 4 && c <= 7 && d
        ? ((u.type = c === 4 ? "CS_MSOA" : c === 5 ? "CS_MSOB" : c === 6 ? "CS_MEOA" : "CS_MEOB"),
          (u.date = d),
          (c === 5 || c === 7) &&
            r.honorConstraints &&
            (e.totalSlackHours || 0) < 0 &&
            o.warn(
              "constraint",
              `${f} with negative float: MS Project honoured the constraint date over logic; in P6 the constraint only affects late dates, so this activity's early dates will follow its predecessors`,
              e,
              n.activityId,
            ))
        : c >= 2 && c <= 7 && !d && o.warn("constraint", `${f} without a constraint date; ignored`, e, n.activityId);
    if (
      (e.deadline &&
        i.deadline !== "ignore" &&
        (u.type == null || i.deadline === "primary"
          ? (u.type != null &&
              o.warn(
                "constraint",
                `Deadline replaced primary constraint ${_g[u.type]} (deadline=primary option)`,
                e,
                n.activityId,
              ),
            (u.type = "CS_MEOB"),
            (u.date = e.deadline),
            o.info("constraint", "Deadline -> primary constraint Finish On or Before", e, n.activityId))
          : ((u.type2 = "CS_MEOB"),
            (u.date2 = e.deadline),
            o.info("constraint", "Deadline -> secondary constraint Finish On or Before", e, n.activityId))),
      e.manual && i.manualTasks !== "none" && u.type == null && e.start)
    ) {
      const p = i.manualTasks === "start_on" ? "CS_MSO" : i.manualTasks === "mandatory" ? "CS_MANDSTART" : "CS_MSOA";
      ((u.type = p),
        (u.date = e.start),
        o.warn(
          "constraint",
          `Manually scheduled task: P6 has no manual mode, so a ${_g[p]} constraint on ${DateParts.fmtNice(e.start)} preserves its date (option manual_tasks=${i.manualTasks})`,
          e,
          n.activityId,
        ));
    } else
      e.manual &&
        o.warn(
          "constraint",
          "Manually scheduled task exported as an auto-scheduled activity; verify its dates after scheduling",
          e,
          n.activityId,
        );
    const A = this.B.dataDate;
    if (
      i.pinOpenStarts !== false &&
      u.type == null &&
      !e.manual &&
      !e.summary &&
      !e.actualStart &&
      !e.actualFinish &&
      e.start &&
      (!e.predecessors || e.predecessors.length === 0) &&
      A &&
      e.start.getTime() > A.getTime()
    ) {
      ((u.type = "CS_MSOA"), (u.date = e.start));
      const p = r.startDate && e.start.getTime() === r.startDate.getTime();
      o.info(
        "constraint",
        `No predecessors: MS Project holds this task at ${p ? "the Project Start Date" : "its stored start"} ${DateParts.fmtNice(e.start)}, which is after the P6 Data Date (${DateParts.fmtNice(A)}); a Start On or After constraint keeps that date - without it P6 would start the activity at the Data Date`,
        e,
        n.activityId,
      );
    }
    return u;
  }
  status(e) {
    let n = e.actualStart,
      i = e.actualFinish;
    return (
      i && !n && (n = e.start),
      !n &&
        (e.percentComplete > 0 || e.actualWorkHours > 0) &&
        ((n = e.start),
        this.A.warn("progress", "Task has progress but no Actual Start; its Start date is used as Actual Start", e)),
      i || e.percentComplete >= 100
        ? (i || (i = e.finish),
          {
            code: "TK_Complete",
            actS: n,
            actF: i,
          })
        : n
          ? {
              code: "TK_Active",
              actS: n,
              actF: null,
            }
          : {
              code: "TK_NotStart",
              actS: null,
              actF: null,
            }
    );
  }
  laborWork(e) {
    const n = [0, 0, 0],
      i = [0, 0, 0];
    let o = false;
    const r = this.assignByTask.get(e.uid) || [];
    for (const c of r) {
      const d = this.p.resources.get(c.resourceUid);
      if (!d || d.isCostResource || d.type === 2) continue;
      o = true;
      const f = (this.rsrcType.get(c.resourceUid) || "RT_Labor") === "RT_Labor" ? n : i;
      ((f[0] += c.workHours),
        (f[1] += c.actualWorkHours),
        (f[2] += c.remainingWorkHours || c.actualWorkHours ? c.remainingWorkHours : c.workHours));
    }
    return (
      !o && !this.o.resources && ((n[0] = e.workHours), (n[1] = e.actualWorkHours), (n[2] = e.remainingWorkHours)),
      [Hs(n[0]), Hs(n[1]), Hs(n[2]), Hs(i[0]), Hs(i[1]), Hs(i[2])]
    );
  }
  buildActivities() {
    const e = this.o,
      n = this.B,
      i = this.A;
    this.classifyResources();
    const o = this.nodes.filter((c) => !c.skip && (c.kind === "activity" || c.carrier));
    this.activityIds(o);
    const r = n.dataDate;
    for (const c of o) {
      const d = c.task;
      ((c.taskP6Id = this.nid("TASK")), n.taskP6ByUid.set(d.uid, c.taskP6Id));
      let u = c.parent;
      for (; u && u.kind !== "wbs" && u.kind !== "root";) u = u.parent;
      const f = c.carrier ? c.wbsP6Id : u && u.wbsP6Id ? u.wbsP6Id : this.root.wbsP6Id;
      let A;
      d.elapsed && !c.carrier
        ? ((A = this.cal24Uid),
          i.info(
            "calendar",
            `Elapsed duration (${Or(d.durationHours)} h elapsed) -> 24-hour calendar`,
            d,
            c.activityId,
          ))
        : (A = this.taskCalUid(d));
      let p = this.calP6.has(A) ? this.calP6.get(A) : this.calP6.get(this.defaultCalUid);
      const g = this.effByP6.get(p),
        m = !c.carrier && d.durationHours === 0 && !d.summary,
        w = TS[(this.extField(d, "P6 Activity Type") || "").trim()] || "";
      let v = "",
        y;
      if (c.carrier) y = "TT_WBS";
      else if (w === "TT_WBS")
        ((y = "TT_WBS"),
          i.info("activity", "WBS Summary activity (P6 Activity Type field) kept as TT_WBS", d, c.activityId));
      else if (m) {
        if (w === "TT_Mile" || w === "TT_FinMile") ((y = w), (v = w === "TT_FinMile" ? "finish" : "start"));
        else {
          const te = this.milestoneKind(d, g);
          ((v = te[0]),
            (y = v === "finish" ? "TT_FinMile" : "TT_Mile"),
            i.info(
              "milestone",
              `Milestone -> ${v === "finish" ? "Finish" : "Start"} Milestone (${te[1]})`,
              d,
              c.activityId,
            ));
        }
      } else if (
        ((y = "TT_Task"),
        d.milestone &&
          d.durationHours > 0 &&
          i.warn(
            "milestone",
            `Flagged as milestone but has ${Or(d.durationHours)} h duration; exported as a task`,
            d,
            c.activityId,
          ),
        w === "TT_LOE" || w === "TT_Rsrc")
      )
        ((y = w),
          i.info(
            "activity",
            `${w === "TT_LOE" ? "Level of Effort" : "Resource Dependent"} activity kept (P6 Activity Type field)`,
            d,
            c.activityId,
          ));
      else {
        const te = this.assignByTask.get(d.uid) || [];
        e.taskTypePolicy === "behavioral" &&
          !d.ignoreResourceCalendar &&
          te.some((G) => this.rsrcType.get(G.resourceUid) === "RT_Labor") &&
          ((y = "TT_Rsrc"),
          i.info(
            "activity",
            "Resource Dependent activity (MS Project scheduled this task on resource calendars)",
            d,
            c.activityId,
          ));
      }
      const x = this.status(d);
      let k = x.actS,
        j = x.actF;
      const S = m ? 0 : Hs(d.durationHours);
      let N;
      x.code === "TK_Complete"
        ? (N = 0)
        : x.code === "TK_Active"
          ? (N = Hs(
              d.remainingDurationHours != null
                ? d.remainingDurationHours
                : Math.max(0, d.durationHours * (1 - d.percentComplete / 100)),
            ))
          : (N = S);
      let D = d.start,
        T = d.finish;
      if ((!D || !T) && c.carrier) {
        const te = this.nodes.filter(
          (G) => !G.skip && G.kind === "activity" && G.task.start && G.task.finish && this.isDescendant(G, c),
        );
        te.length &&
          (D || (D = new Date(Math.min(...te.map((G) => G.task.start.getTime())))),
          T || (T = new Date(Math.max(...te.map((G) => G.task.finish.getTime())))));
      }
      (!D || !T) &&
        (i.error("activity", "Task has no Start/Finish date; data date used", d, c.activityId),
        D || (D = r),
        T || (T = D));
      let I = d.earlyStart || D,
        M = d.earlyFinish || T,
        z = d.lateStart || D,
        U = d.lateFinish || T;
      if (y === "TT_Task") {
        const te = (ye) => {
            if (!ye) return ye;
            try {
              const ae = g.nextWorkStart(ye);
              return g.prevWorkEnd(ye).getTime() === ye.getTime() && ae.getTime() !== ye.getTime() ? ae : ye;
            } catch {
              return ye;
            }
          },
          G = (ye) => {
            if (!ye) return ye;
            try {
              const ae = g.nextWorkStart(ye),
                we = g.prevWorkEnd(ye);
              return ae.getTime() === ye.getTime() && we.getTime() !== ye.getTime() ? we : ye;
            } catch {
              return ye;
            }
          },
          Z = D,
          le = T;
        ((D = te(D)),
          (T = G(T)),
          (I = te(I)),
          (M = G(M)),
          (z = te(z)),
          (U = G(U)),
          le &&
            T.getTime() !== le.getTime() &&
            i.info(
              "activity",
              `Finish ${DateParts.fmtNice(le)} sits at the start of a working period; stored as ${DateParts.fmtNice(T)} (same working instant, P6 period-end convention)`,
              d,
              c.activityId,
            ),
          Z &&
            D.getTime() !== Z.getTime() &&
            i.info(
              "activity",
              `Start ${DateParts.fmtNice(Z)} sits at the end of a working period; stored as ${DateParts.fmtNice(D)} (same working instant, P6 period-start convention)`,
              d,
              c.activityId,
            ));
      }
      let O, re, oe, ie;
      if (x.code === "TK_Complete") ((I = k || D), (M = j || T), (z = k || D), (U = j || T), (O = re = oe = ie = null));
      else if (x.code === "TK_Active") {
        ((I = k), (z = k), (M = T));
        let te = r && k && r > k ? r : k;
        (d.resume && r && d.resume > r && (te = d.resume), (O = te), (re = T), (oe = te), (ie = U));
      } else ((O = D), (re = T), (oe = z), (ie = U));
      (m &&
        D &&
        T &&
        D.getTime() !== T.getTime() &&
        i.warn(
          "milestone",
          `Zero-duration milestone stored with Finish ${DateParts.fmtNice(T)} but Start ${DateParts.fmtNice(D)}; a P6 milestone has one date, so P6 will re-place it when scheduled. Press F9 in MS Project and check which date it keeps`,
          d,
          c.activityId,
        ),
        x.code !== "TK_Complete" &&
          r &&
          T < r &&
          !m &&
          i.warn(
            "progress",
            `Unfinished task finishes (${DateParts.fmt(T, false)}) before the Data Date (${DateParts.fmt(r, false)}); P6 will reschedule its remaining duration after the Data Date`,
            d,
            c.activityId,
          ),
        x.code === "TK_Complete" &&
          r &&
          j &&
          j > r &&
          i.warn(
            "progress",
            `Actual Finish (${DateParts.fmt(j, false)}) is after the Data Date (${DateParts.fmt(r, false)}); P6 does not accept actuals in the future - move the Status Date or fix the task`,
            d,
            c.activityId,
          ),
        x.code === "TK_Active" &&
          r &&
          k &&
          k > r &&
          i.warn(
            "progress",
            `Actual Start (${DateParts.fmt(k, false)}) is after the Data Date (${DateParts.fmt(r, false)})`,
            d,
            c.activityId,
          ));
      let J = null,
        P = null;
      (x.code === "TK_Active" &&
        d.stop &&
        d.resume &&
        d.stop < d.resume &&
        ((J = d.stop),
        (P = d.resume),
        i.info(
          "progress",
          `Split task -> suspend ${DateParts.fmtNice(d.stop)} / resume ${DateParts.fmtNice(d.resume)} (only one split can be represented in P6)`,
          d,
          c.activityId,
        )),
        d.levelingDelayHours &&
          i.warn(
            "activity",
            `Leveling delay of ${Or(d.levelingDelayHours)} h is not representable in P6; dates may move when scheduled`,
            d,
            c.activityId,
          ));
      const Y = this.constraints(d, c),
        W = d.physicalPercentComplete > 0 ? d.physicalPercentComplete : d.percentComplete,
        L = this.laborWork(d);
      let V = "";
      const _ = this.assignByTask.get(d.uid) || [];
      for (const te of _)
        if (this.rsrcType.get(te.resourceUid) === "RT_Labor" && this.rsrcP6.has(te.resourceUid)) {
          V = this.rsrcP6.get(te.resourceUid);
          break;
        }
      let q = ji(d.name, Pi.activity_name);
      (q || (q = c.activityId),
        ji(d.name).length > Pi.activity_name &&
          i.info("activity", `Activity name truncated to ${Pi.activity_name} characters`, d, c.activityId));
      const $ = {
        task_id: c.taskP6Id,
        proj_id: n.projId,
        wbs_id: f,
        clndr_id: p,
        phys_complete_pct: Math.round(W * 100) / 100,
        rev_fdbk_flag: "N",
        est_wt: 1,
        lock_plan_flag: "N",
        auto_compute_act_flag: "Y",
        complete_pct_type: this.pct(e.percentCompleteType),
        task_type: y,
        duration_type: m || c.carrier ? "DT_FixedDrtn" : this.durationType(d),
        status_code: x.code,
        task_code: c.activityId,
        task_name: q,
        rsrc_id: V,
        total_float_hr_cnt: x.code === "TK_Complete" ? "" : Hs(d.totalSlackHours),
        free_float_hr_cnt: x.code === "TK_Complete" ? "" : Hs(d.freeSlackHours),
        remain_drtn_hr_cnt: N,
        act_work_qty: L[1],
        remain_work_qty: L[2],
        target_work_qty: L[0],
        target_drtn_hr_cnt: S,
        target_equip_qty: L[3],
        act_equip_qty: L[4],
        remain_equip_qty: L[5],
        cstr_date: Y.date,
        act_start_date: k,
        act_end_date: j,
        late_start_date: z,
        late_end_date: U,
        expect_end_date: "",
        early_start_date: I,
        early_end_date: M,
        restart_date: O,
        reend_date: re,
        target_start_date: D,
        target_end_date: T,
        rem_late_start_date: oe,
        rem_late_end_date: ie,
        cstr_type: Y.type || "",
        priority_type: this.priorityOf(d.priority),
        suspend_date: J,
        resume_date: P,
        float_path: "",
        float_path_order: "",
        guid: "",
        tmpl_guid: "",
        cstr_date2: Y.date2,
        cstr_type2: Y.type2 || "",
        driving_path_flag: "N",
        act_this_per_work_qty: 0,
        act_this_per_equip_qty: 0,
        external_early_start_date: "",
        external_late_end_date: "",
        create_date: d.createDate,
        update_date: "",
        create_user: "",
        update_user: "",
        location_id: "",
      };
      const ov = this.o.p6Overrides && this.o.p6Overrides.get(String(d.uid));
      ov && Object.assign($, ov);
      n.rows("TASK").push($);
      const ee = {
        node: c,
        row: $,
        calendar: g,
        isWbsSummary: y === "TT_WBS",
        milestone: v,
        preds: [],
      };
      (n.activities.push(ee), this.infoByTaskId.set(c.taskP6Id, ee));
    }
  }
  lagHours(e, n, i, o, r) {
    const c = this.A;
    if (e.lagUnit === "percent" || e.lagUnit === "epercent") {
      const u = (n.durationHours * e.lagValue) / 100;
      return (
        c.warn(
          "relationship",
          `${e.type}${e.lagValue >= 0 ? "+" : ""}${Or(e.lagValue)}% lag from '${n.name}' converted to ${Or(u)} h (${Or(e.lagValue)}% of the predecessor's ${Or(n.durationHours)} h); P6 has no percentage lags`,
          i,
          r.activityId,
        ),
        Hs(u)
      );
    }
    let d = e.lagValue;
    if (e.elapsed && d !== 0) {
      const u = e.type === "FS" || e.type === "FF" ? n.finish : n.start;
      if (u) {
        const A = o.hoursBetween(u, DateParts.addMin(u, d * 60));
        return (
          c.warn(
            "relationship",
            `${e.type}${d >= 0 ? "+" : ""}${Or(d)}h elapsed lag from '${n.name}' converted to ${Or(A)} working hours on the successor calendar (equivalent for the current dates; re-check if the predecessor moves)`,
            i,
            r.activityId,
          ),
          Hs(A)
        );
      }
      const f = (d * Tf(o)[0]) / 24;
      return (
        c.warn("relationship", `Elapsed lag ${Or(d)} h approximated as ${Or(f)} working hours`, i, r.activityId),
        Hs(f)
      );
    }
    return Hs(d);
  }
  buildRelationships() {
    const e = this.B,
      n = this.A,
      i = this.o,
      o = new Set(),
      r = new Map(e.activities.map((p) => [p.node, p])),
      c = (p) => !!p && p.isWbsSummary,
      d = (p) => (p.node.carrier ? p.node : p.node.parent),
      u = (p) => {
        const g = d(p);
        return g ? e.activities.filter((m) => m !== p && !m.isWbsSummary && this.isDescendant(m.node, g)) : [];
      },
      f = [];
    for (const p of e.activities) {
      const g = p.node,
        m = g.task;
      for (const w of m.predecessors) {
        if (w.crossProject) {
          n.warn(
            "relationship",
            `Cross-project link to '${w.crossProjectName || w.predUid}' dropped (external links cannot be exported)`,
            m,
            g.activityId,
          );
          continue;
        }
        const v = this.nodeByUid.get(w.predUid);
        if (!v || v.skip) {
          n.warn(
            "relationship",
            `Link ${w.type} from task UID ${w.predUid} dropped (${v ? v.skip : "predecessor not found in plan"})`,
            m,
            g.activityId,
          );
          continue;
        }
        if (v.taskP6Id == null) {
          n.warn(
            "relationship",
            `Link ${w.type} from summary '${v.task.name}' dropped (summary_links=${i.summaryLinks})`,
            m,
            g.activityId,
          );
          continue;
        }
        const y = r.get(v);
        y &&
          f.push({
            pred: y,
            succ: p,
            type: w.type,
            lag: this.lagHours(w, v.task, m, p.calendar, g),
            lk: w,
          });
      }
    }
    let A = f;
    if (i.summaryLinks === "distribute" && f.some((p) => c(p.pred) || c(p.succ))) {
      const g = mergeDuplicateLinks(f, {
        isSummary: (m) => c(m),
        childrenOf: (m) => u(m),
        startMs: (m) => (m.node.task.start ? m.node.task.start.getTime() : 1 / 0),
        finishMs: (m) => (m.node.task.finish ? m.node.task.finish.getTime() : -1 / 0),
        name: (m) => m.node.task.name,
        key: (m) => String(m.row.task_id),
      });
      for (const m of g.notes)
        n[m.approx ? "warn" : "info"]("relationship", m.text, m.summary.node.task, m.summary.node.activityId);
      for (const m of g.dropped)
        n.warn(
          "relationship",
          `Link ${m.link.type} from '${m.link.pred.node.task.name}' to '${m.link.succ.node.task.name}' dropped: ${m.reason}`,
          m.link.succ.node.task,
          m.link.succ.node.activityId,
        );
      A = g.links.map((m) => ({
        pred: m.pred,
        succ: m.succ,
        type: m.type,
        lag:
          m.from && m.from.succ !== m.succ && m.from.lk
            ? this.lagHours(m.from.lk, m.pred.node.task, m.succ.node.task, m.succ.calendar, m.succ.node)
            : m.lag,
      }));
    }
    for (const p of A) {
      const g = p.succ,
        m = g.node,
        w = m.task,
        v = p.pred.node,
        y = v.taskP6Id + ">" + m.taskP6Id + (this.o.p6Source ? ">" + p.type : "");
      if (o.has(y)) {
        n.warn("relationship", `Duplicate link from '${v.task.name}' dropped (same pair, same type)`, w, m.activityId);
        continue;
      }
      if (v.taskP6Id === m.taskP6Id) continue;
      o.add(y);
      const x = p.lag;
      (e.rows("TASKPRED").push({
        task_pred_id: this.nid("TASKPRED"),
        task_id: m.taskP6Id,
        pred_task_id: v.taskP6Id,
        proj_id: e.projId,
        pred_proj_id: e.projId,
        pred_type: "PR_" + p.type,
        lag_hr_cnt: x,
        comments: "",
        float_path: "",
        aref: "",
        arls: "",
      }),
        g.preds.push({
          predTaskId: v.taskP6Id,
          type: p.type,
          lag: x || 0,
        }),
        x < 0 && n.info("relationship", `Negative lag (lead) ${Or(x)} h from '${v.task.name}' kept`, w, m.activityId));
    }
  }
  classifyResources() {
    let e = null;
    try {
      e = this.o.equipmentGroupRegex ? new RegExp(this.o.equipmentGroupRegex, "i") : null;
    } catch {
      e = null;
    }
    for (const [n, i] of this.p.resources)
      this.o.p6Rsrc && this.o.p6Rsrc.has(n)
        ? this.rsrcType.set(n, this.o.p6Rsrc.get(n))
        : i.isNull || i.isCostResource || i.type === 2
          ? this.rsrcType.set(n, "COST")
          : i.type === 0
            ? this.rsrcType.set(n, "RT_Mat")
            : e && e.test(i.group || "")
              ? this.rsrcType.set(n, "RT_Equip")
              : this.rsrcType.set(n, "RT_Labor");
  }
  ratePerHour(e, n, i) {
    const o = Tf(i),
      r = MS[n] || "hour";
    return r === "minute"
      ? e * 60
      : r === "day"
        ? o[0]
          ? e / o[0]
          : e
        : r === "week"
          ? o[1]
            ? e / o[1]
            : e
          : r === "month"
            ? o[2]
              ? e / o[2]
              : e
            : r === "year" && o[3]
              ? e / o[3]
              : e;
  }
  buildResources() {
    const e = this.p,
      n = this.o,
      i = this.B,
      o = this.A,
      r = new Set(e.assignments.filter((p) => i.taskP6ByUid.has(p.taskUid)).map((p) => p.resourceUid)),
      c = n.calendarsScope === "project" ? "CA_Project" : "CA_Base",
      d = new Map(),
      u = new Set(),
      f = /^(\d{4})-(\d{2})-(\d{2})/.exec(n.rateEffectiveDate),
      A = DateParts.make(+f[1], +f[2], +f[3]);
    for (const p of [...e.resources.values()].sort((g, m) => g.id - m.id)) {
      let g = this.rsrcType.get(p.uid) || "RT_Labor";
      if (g === "COST" || p.isNull || !r.has(p.uid)) continue;
      const m = this.nid("RSRC");
      this.rsrcP6.set(p.uid, m);
      let w = this.calP6.get(this.defaultCalUid);
      if (p.calendarUid != null && e.calendars.has(p.calendarUid)) {
        const D = e.calendars.get(p.calendarUid),
          T = D.baseUid != null && e.calendars.has(D.baseUid) && !D.isBase ? D.baseUid : p.calendarUid,
          I = this.engine.effective(p.calendarUid);
        if (T !== p.calendarUid && I.signature() === this.engine.effective(T).signature())
          w = this.ensureCalendar(T, c, null, false);
        else if (T === p.calendarUid) w = this.ensureCalendar(T, c, null, false);
        else {
          const M = this.ensureCalendar(T, c, null, false);
          ((w = this.ensureCalendar(p.calendarUid, "CA_Rsrc", M, false)),
            o.info(
              "calendar",
              `Resource '${p.name}' has its own calendar exceptions -> resource calendar '${I.name}'`,
            ));
        }
      }
      const v = this.effByP6.get(w);
      let y = p.initials.length > 1 && !u.has(p.initials.toUpperCase()) ? p.initials : p.code || p.name,
        x = kb(y, Pi.resource_id, "R" + p.id),
        k = x,
        j = 2;
      for (; u.has(x);) ((x = k.slice(0, Math.min(k.length, Pi.resource_id - 3)) + "-" + j), j++);
      u.add(x);
      let S = "";
      if (g === "RT_Mat") {
        let D = ji(p.materialLabel) || "Unit";
        (d.has(D) ||
          (d.set(D, this.nid("UMEASURE")),
          i.rows("UMEASURE").push({
            unit_id: d.get(D),
            seq_num: d.size,
            unit_abbrev: D.slice(0, 10),
            unit_name: D.slice(0, 40),
          })),
          (S = d.get(D)));
      }
      const N = ji(p.name, Pi.resource_name);
      if (
        (i.rows("RSRC").push({
          rsrc_id: m,
          parent_rsrc_id: "",
          clndr_id: w,
          role_id: "",
          shift_id: "",
          user_id: "",
          pobs_id: "",
          guid: "",
          rsrc_seq_num: p.id,
          email_addr: ji(p.email),
          employee_code: ji(p.code, 20),
          office_phone: "",
          other_phone: "",
          rsrc_name: N || x,
          rsrc_short_name: x,
          rsrc_title_name: ji(p.group, 60),
          def_qty_per_hr: p.maxUnits ? Hs(p.maxUnits) : 1,
          cost_qty_type: "QT_Hour",
          ot_factor: "",
          active_flag: p.isInactive ? "N" : "Y",
          auto_compute_act_flag: "Y",
          def_cost_qty_link_flag: "Y",
          ot_flag: "N",
          curr_id: 1,
          unit_id: S,
          rsrc_type: g,
          location_id: "",
          rsrc_notes: p.notes ? $g(p.notes) : "",
          load_tasks_flag: "",
          level_flag: "",
          last_checksum: "",
        }),
        n.rates)
      ) {
        const D = p.rates || [];
        D.length
          ? D.forEach((T, I) => {
              const M = T.from && DateParts.y(T.from) > 1990 && I > 0 ? T.from : A;
              i.rows("RSRCRATE").push({
                rsrc_rate_id: this.nid("RSRCRATE"),
                rsrc_id: m,
                max_qty_per_hr: p.maxUnits ? Hs(p.maxUnits) : 1,
                cost_per_qty: Hs(this.ratePerHour(T.standardRate, T.standardRateFormat, v)),
                start_date: M,
                shift_period_id: "",
                cost_per_qty2: 0,
                cost_per_qty3: 0,
                cost_per_qty4: 0,
                cost_per_qty5: 0,
              });
            })
          : i.rows("RSRCRATE").push({
              rsrc_rate_id: this.nid("RSRCRATE"),
              rsrc_id: m,
              max_qty_per_hr: p.maxUnits ? Hs(p.maxUnits) : 1,
              cost_per_qty: Hs(this.ratePerHour(p.standardRate, p.standardRateFormat, v)),
              start_date: A,
              shift_period_id: "",
              cost_per_qty2: 0,
              cost_per_qty3: 0,
              cost_per_qty4: 0,
              cost_per_qty5: 0,
            });
      }
    }
    for (const p of e.assignments) {
      const g = i.taskP6ByUid.get(p.taskUid),
        m = this.rsrcP6.get(p.resourceUid);
      if (g == null || m == null) continue;
      const w = this.infoByTaskId.get(g),
        v = w.row,
        y = this.rsrcType.get(p.resourceUid),
        x = w.node.task,
        k = v.status_code;
      let j = p.workHours,
        S = p.actualWorkHours,
        N = p.remainingWorkHours || S ? p.remainingWorkHours : j;
      k === "TK_Complete" && ((N = 0), S || (S = j));
      const D = v.target_drtn_hr_cnt || 0,
        T = y === "RT_Labor" ? Hs(p.units) : D > 0 ? Hs(j / D) : 0,
        I = e.resources.get(p.resourceUid),
        M =
          I.calendarUid != null && this.calP6.has(I.calendarUid)
            ? this.effByP6.get(this.calP6.get(I.calendarUid))
            : w.calendar,
        z = this.ratePerHour(I.standardRate, I.standardRateFormat, M);
      (i.rows("TASKRSRC").push({
        taskrsrc_id: this.nid("TASKRSRC"),
        task_id: g,
        proj_id: i.projId,
        cost_qty_link_flag: "Y",
        role_id: "",
        acct_id: "",
        rsrc_id: m,
        pobs_id: "",
        skill_level: "",
        remain_qty: Hs(N),
        target_qty: Hs(j),
        remain_qty_per_hr: T,
        target_lag_drtn_hr_cnt: Hs(p.delayHours),
        target_qty_per_hr: T,
        act_ot_qty: 0,
        act_reg_qty: Hs(S),
        relag_drtn_hr_cnt: "",
        ot_factor: "",
        cost_per_qty: Hs(z),
        target_cost: Hs(p.cost, 2),
        act_reg_cost: Hs(p.actualCost, 2),
        act_ot_cost: 0,
        remain_cost: Hs(p.remainingCost || p.actualCost ? p.remainingCost : p.cost, 2),
        act_start_date: p.actualStart || (k !== "TK_NotStart" ? v.act_start_date : null),
        act_end_date: p.actualFinish || (k === "TK_Complete" ? v.act_end_date : null),
        restart_date: v.restart_date,
        reend_date: v.reend_date,
        target_start_date: p.start || v.target_start_date,
        target_end_date: p.finish || v.target_end_date,
        rem_late_start_date: v.rem_late_start_date,
        rem_late_end_date: v.rem_late_end_date,
        rollup_dates_flag: "N",
        target_crv: "",
        remain_crv: "",
        actual_crv: "",
        ts_pend_act_end_flag: "N",
        guid: "",
        rate_type: "COST_PER_QTY",
        act_this_per_cost: 0,
        act_this_per_qty: 0,
        curv_id: "",
        rsrc_type: y,
        cost_per_qty_source_type: "ST_Rsrc",
        create_user: "",
        create_date: "",
        has_rsrchours: "",
        taskrsrc_sum_id: "",
      }),
        this.o.p6Asg &&
          this.o.p6Asg.has(p.uid) &&
          ((V) => {
            const W = this.o.p6Asg.get(p.uid);
            for (const L of Object.keys(V))
              L in W &&
                !/_id$/.test(L) &&
                (V[L] = /_date$/.test(L)
                  ? W[L]
                    ? parseLocalDate(toIsoDateTime(W[L]))
                    : null
                  : W[L] !== "" && !isNaN(+W[L])
                    ? +W[L]
                    : W[L]);
          })(i.rows("TASKRSRC")[i.rows("TASKRSRC").length - 1]),
        y === "RT_Mat" &&
          o.info(
            "assignment",
            `Material '${I.name}': quantity ${Or(j)} ${ji(I.materialLabel) || "units"} exported (verify units after import)`,
            x,
            w.node.activityId,
          ));
    }
  }
  fieldName(e) {
    const n = this.p.extFieldDefs.get(e);
    let i = n && n.fieldName ? n.fieldName : wb[e] || "",
      o = n && n.alias ? n.alias : "";
    const r = this.p.outlineCodes.get(e);
    return (r && (i || (i = r.fieldName), o || (o = r.alias)), [IS(i), i, o || i]);
  }
  buildCodesAndUdfs() {
    const e = this.o,
      n = this.p,
      i = this.B,
      o = this.A,
      r = new Map();
    for (const d of i.activities) {
      for (const u of d.node.task.extValues) {
        let f = u.value;
        if ((f == null || f === "") && u.valueId != null) {
          for (const A of n.outlineCodes.values())
            if (A.values.has(u.valueId)) {
              f = A.values.get(u.valueId).value;
              break;
            }
        }
        f == null ||
          f === "" ||
          (r.has(u.fieldId) || r.set(u.fieldId, []),
          r.get(u.fieldId).push({
            info: d,
            value: f,
            valueId: u.valueId,
          }));
      }
      for (const [u, f] of d.node.task.outlineCodes) {
        const A = n.outlineCodes.get(u);
        A &&
          A.values.has(f) &&
          (r.has(u) || r.set(u, []),
          r.get(u).push({
            info: d,
            value: A.values.get(f).value,
            valueId: f,
          }));
      }
    }
    let c = 0;
    for (const d of [...r.keys()].sort((u, f) => u - f)) {
      const [u, f, A] = this.fieldName(d);
      let p = e.customFields[f] || e.customFields[A] || "";
      if (
        ((/^p6 activity type$/i.test(A) ||
          String(e.activityIdMode || "").toLowerCase() === "field:" + A.trim().toLowerCase()) &&
          (p = "skip"),
        p === "skip")
      ) {
        o.info("code", `Custom field '${A}' skipped (option)`);
        continue;
      }
      const g = r.get(d),
        m = new Set(g.map((y) => y.value)),
        w = n.outlineCodes.get(d);
      let v = false;
      ((u === "text" || u === "outline_code" || w) &&
        (p === "code"
          ? (v = true)
          : p === "udf"
            ? (v = false)
            : (v =
                (w && u === "outline_code") ||
                (m.size <= e.codeMaxDistinct &&
                  (m.size <= 60 || m.size <= 0.6 * g.length) &&
                  ![...m].some((y) => ji(String(y)).length > Pi.code_value)))),
        v
          ? (c++,
            this.emitActivityCode(d, A, g, w, c),
            o.info(
              "code",
              `Custom field '${A}' (${f}) -> activity code '${ji(A, Pi.code_type_name)}' with ${m.size} value(s)`,
            ))
          : (this.emitUdf(d, u, f, A, g),
            o.info("udf", `Custom field '${A}' (${f}) -> user defined field (${g.length} value(s))`)));
    }
    e.traceUdfs &&
      ([
        ["MSP Unique ID", "FT_INT"],
        ["MSP ID", "FT_INT"],
        ["MSP Outline Number", "FT_TEXT"],
      ].forEach((u, f) => {
        const A = this.nid("UDFTYPE");
        i.rows("UDFTYPE").push({
          udf_type_id: A,
          table_name: "TASK",
          udf_type_name: u[0],
          udf_type_label: u[0],
          logical_data_type: u[1],
          super_flag: "N",
          indicator_expression: "",
          summary_indicator_expression: "",
        });
        for (const p of i.activities) {
          const g = p.node.task,
            m = f === 0 ? g.uid : f === 1 ? g.id : g.outlineNumber;
          m == null ||
            m === "" ||
            i.rows("UDFVALUE").push({
              udf_type_id: A,
              fk_id: p.row.task_id,
              proj_id: i.projId,
              udf_date: "",
              udf_number: f < 2 ? m : "",
              udf_text: f === 2 ? ji(String(m), 255) : "",
              udf_code_id: "",
            });
        }
      }),
      o.info(
        "udf",
        "Trace UDFs 'MSP Unique ID', 'MSP ID', 'MSP Outline Number' added to every activity for reconciliation",
      ));
  }
  emitActivityCode(e, n, i, o, r) {
    const c = this.B,
      d = this.nid("ACTVTYPE"),
      u = Math.min(Pi.code_value, Math.max(7, Math.max(...i.map((w) => ji(w.value).length)))),
      f = ji(n, Pi.code_type_name);
    c.rows("ACTVTYPE").push({
      actv_code_type_id: d,
      actv_short_len: u,
      seq_num: r,
      actv_code_type: f || "Field " + e,
      proj_id: this.o.codesScope === "AS_Project" ? c.projId : "",
      wbs_id: "",
      actv_code_type_scope: this.o.codesScope,
    });
    const A = new Map();
    let p = 0;
    const g = (w, v, y) => {
        if (A.has(w)) return A.get(w);
        p++;
        const x = this.nid("ACTVCODE");
        A.set(w, x);
        const k = y != null && A.has(y) ? A.get(y) : "",
          cv = this.o.codeValues && this.o.codeValues[n] && this.o.codeValues[n][v],
          j = ji(cv ? cv[0] : v, u);
        return (
          c.rows("ACTVCODE").push({
            actv_code_id: x,
            parent_actv_code_id: k,
            actv_code_type_id: d,
            actv_code_name: ji(cv ? cv[1] : v, Pi.code_name),
            short_name: j || String(p),
            seq_num: p,
            color: "",
            total_assignments: "",
          }),
          x
        );
      },
      m = new Set();
    for (const w of i) {
      let v;
      if (o && w.valueId != null && o.values.has(w.valueId)) {
        const x = [];
        let k = o.values.get(w.valueId),
          j = 0;
        for (; k && j++ < 50;)
          (x.push(k),
            (k = k.parentValueId != null && o.values.has(k.parentValueId) ? o.values.get(k.parentValueId) : null));
        let S = null;
        for (let N = x.length - 1; N >= 0; N--) (g("id:" + x[N].valueId, x[N].value, S), (S = "id:" + x[N].valueId));
        v = A.get("id:" + w.valueId);
      } else v = g("v:" + ji(w.value), w.value, null);
      const y = w.info.row.task_id + "|" + d;
      m.has(y) ||
        (m.add(y),
        c.rows("TASKACTV").push({
          task_id: w.info.row.task_id,
          actv_code_type_id: d,
          actv_code_id: v,
          proj_id: c.projId,
        }));
    }
  }
  emitUdf(e, n, i, o, r) {
    const c = this.B,
      d = this.A,
      u =
        n === "number" || n === "duration"
          ? "FT_FLOAT"
          : n === "cost"
            ? "FT_MONEY"
            : n === "date" || n === "start"
              ? "FT_START_DATE"
              : n === "finish"
                ? "FT_END_DATE"
                : "FT_TEXT";
    let f = ji(n === "duration" ? o + " (h)" : o, Pi.udf_name);
    f || (f = i);
    const A = this.nid("UDFTYPE");
    c.rows("UDFTYPE").push({
      udf_type_id: A,
      table_name: "TASK",
      udf_type_name: f,
      udf_type_label: f,
      logical_data_type: u,
      super_flag: "N",
      indicator_expression: "",
      summary_indicator_expression: "",
    });
    for (const p of r) {
      const g = {
        udf_type_id: A,
        fk_id: p.info.row.task_id,
        proj_id: c.projId,
        udf_date: "",
        udf_number: "",
        udf_text: "",
        udf_code_id: "",
      };
      try {
        if (u === "FT_TEXT")
          g.udf_text = ji(
            n === "flag" ? (p.value === "1" || String(p.value).toLowerCase() === "true" ? "Yes" : "No") : p.value,
            Pi.udf_text,
          );
        else if (u === "FT_START_DATE" || u === "FT_END_DATE") {
          const m = parseLocalDate(p.value);
          if (!m) continue;
          g.udf_date = m;
        } else if (n === "duration")
          g.udf_number = Hs(String(p.value).startsWith("P") ? durationHours(p.value) : parseFloat(p.value) / 600);
        else if (n === "cost") g.udf_number = Hs(parseFloat(p.value) / 100, 2);
        else {
          const m = parseFloat(p.value);
          if (isNaN(m)) throw new Error("nan");
          g.udf_number = Hs(m);
        }
      } catch {
        d.warn("udf", `Could not parse '${p.value}' for custom field '${o}'`, p.info.node.task, p.info.node.activityId);
        continue;
      }
      c.rows("UDFVALUE").push(g);
    }
  }
  buildNotes() {
    const e = this.B;
    let n = null;
    for (const i of this.nodes)
      i.skip ||
        !i.task.notes.trim() ||
        (n == null &&
          ((n = this.nid("MEMOTYPE")),
          e.rows("MEMOTYPE").push({
            memo_type_id: n,
            seq_num: 1,
            eps_flag: "N",
            proj_flag: "N",
            wbs_flag: "Y",
            task_flag: "Y",
            memo_type: "Notes",
          })),
        i.taskP6Id != null
          ? e.rows("TASKMEMO").push({
              memo_id: this.nid("TASKMEMO"),
              task_id: i.taskP6Id,
              memo_type_id: n,
              proj_id: e.projId,
              task_memo: $g(i.task.notes),
            })
          : i.wbsP6Id != null &&
            e.rows("WBSMEMO").push({
              wbs_memo_id: this.nid("WBSMEMO"),
              proj_id: e.projId,
              memo_type_id: n,
              wbs_id: i.wbsP6Id,
              wbs_memo: $g(i.task.notes),
            }));
    n != null &&
      this.A.info(
        "notes",
        `${e.rows("TASKMEMO").length} activity note(s) and ${e.rows("WBSMEMO").length} WBS note(s) exported as P6 notebooks`,
      );
  }
  buildExpenses() {
    const e = this.B,
      n = this.p,
      i = this.A;
    let o = null;
    const r = () => (
      o == null &&
        ((o = this.nid("COSTTYPE")),
        e.rows("COSTTYPE").push({
          cost_type_id: o,
          seq_num: 1,
          cost_type: "MS Project Costs",
        })),
      o
    );
    for (const c of e.activities) {
      const d = c.node.task,
        u = c.row.status_code,
        f = d.percentComplete / 100;
      if (d.fixedCost) {
        const p = r(),
          g = d.fixedCostAccrual === 1 ? "CL_Start" : d.fixedCostAccrual === 3 ? "CL_End" : "CL_Uniform",
          m =
            u === "TK_Complete"
              ? d.fixedCost
              : u === "TK_Active"
                ? g === "CL_Start"
                  ? d.fixedCost
                  : g === "CL_End"
                    ? 0
                    : d.fixedCost * f
                : 0;
        (e.rows("PROJCOST").push(this.expenseRow(c, p, "Fixed Cost", d.fixedCost, m, g)),
          i.info(
            "expense",
            `Fixed cost ${d.fixedCost.toFixed(2)} -> P6 expense 'Fixed Cost' (${g})`,
            d,
            c.node.activityId,
          ));
      }
      const A = this.assignByTask.get(d.uid) || [];
      for (const p of A) {
        const g = n.resources.get(p.resourceUid);
        if (!g || this.rsrcType.get(p.resourceUid) !== "COST") continue;
        const m = r(),
          w = p.actualCost || u !== "TK_Complete" ? p.actualCost : p.cost;
        (e.rows("PROJCOST").push(this.expenseRow(c, m, g.name || "Cost", p.cost, w, "CL_Uniform")),
          i.info("expense", `Cost resource '${g.name}' ${p.cost.toFixed(2)} -> P6 expense item`, d, c.node.activityId));
      }
    }
  }
  expenseRow(e, n, i, o, r, c) {
    return {
      cost_item_id: this.nid("PROJCOST"),
      acct_id: "",
      pobs_id: "",
      cost_type_id: n,
      proj_id: this.B.projId,
      task_id: e.row.task_id,
      cost_name: ji(i, 100),
      po_number: "",
      vendor_name: "",
      act_cost: Hs(r, 2),
      cost_per_qty: Hs(o, 2),
      remain_cost: Hs(Math.max(0, o - r), 2),
      target_cost: Hs(o, 2),
      cost_load_type: c,
      auto_compute_act_flag: "N",
      target_qty: 1,
      qty_name: "",
      cost_descr: "",
      contract_manager_import: "",
    };
  }
  finalise() {
    const e = this.B.rows("TASK");
    if (!e.length) return;
    const n = e
        .map((r) => r.target_start_date)
        .filter(Boolean)
        .map((r) => r.getTime()),
      i = e
        .map((r) => r.target_end_date)
        .filter(Boolean)
        .map((r) => r.getTime()),
      o = this.B.rows("PROJECT")[0];
    (n.length &&
      (!o.plan_start_date || Math.min(...n) < o.plan_start_date.getTime()) &&
      (o.plan_start_date = new Date(Math.min(...n))),
      i.length && (o.scd_end_date = new Date(Math.max(...i))));
  }
  computeStats() {
    const e = this.B,
      n = this.A.stats;
    ((n.source = this.p.sourcePath),
      (n.source_kind = "mspdi"),
      (n.project_name = this.p.name),
      (n.msp_tasks_total = this.p.tasks.length),
      (n.msp_summary_tasks = this.nodes.filter((o) => o.kind === "wbs").length));
    const i = {};
    for (const o of this.nodes) o.skip && (i[o.skip] = (i[o.skip] || 0) + 1);
    ((n.skipped = i),
      (n.activities = e.rows("TASK").length),
      (n.wbs_summary_activities = e.activities.filter((o) => o.isWbsSummary).length),
      (n.milestones = e.activities.filter((o) => o.milestone).length),
      (n.wbs_nodes = e.rows("PROJWBS").length - 1),
      (n.relationships = e.rows("TASKPRED").length),
      (n.msp_links = this.nodes.filter((o) => !o.skip).reduce((o, r) => o + r.task.predecessors.length, 0)),
      (n.calendars = e.rows("CALENDAR").length),
      (n.resources = e.rows("RSRC").length),
      (n.assignments = e.rows("TASKRSRC").length),
      (n.expenses = e.rows("PROJCOST").length),
      (n.activity_codes = e.rows("ACTVTYPE").length),
      (n.udfs = e.rows("UDFTYPE").length),
      (n.notes = e.rows("TASKMEMO").length + e.rows("WBSMEMO").length),
      (n.data_date = e.dataDate ? DateParts.fmt(e.dataDate) : ""),
      (n.total_duration_hours =
        Math.round(e.rows("TASK").reduce((o, r) => o + (+r.target_drtn_hr_cnt || 0), 0) * 100) / 100),
      (n.warnings = this.A.count("warning")),
      (n.errors = this.A.count("error")));
  }
  buildBaseline(e) {
    const n = this.B,
      i = this.A,
      o = n.activities.filter((g) => g.node.task.baselines.has(e) && g.node.task.baselines.get(e).start);
    if (!o.length) {
      i.warn("baseline", `Baseline ${e} requested but no task carries Baseline${e === 0 ? "" : e} dates; not exported`);
      return;
    }
    const r = this.nid("PROJECT"),
      c = Object.assign({}, n.rows("PROJECT")[0]),
      d = c.proj_short_name;
    ((c.proj_id = r),
      (c.proj_short_name = ji(d.slice(0, Math.min(d.length, Pi.project_id - 4)) + "-BL" + e, 20)),
      n.rows("PROJECT").push(c));
    const u = Object.assign({}, n.rows("SCHEDOPTIONS")[0]);
    ((u.schedoptions_id = r), (u.proj_id = r), n.rows("SCHEDOPTIONS").push(u));
    const f = new Map();
    for (const g of [...n.rows("CALENDAR")]) {
      if (g.clndr_type === "CA_Rsrc") continue;
      const m = this.nid("CALENDAR");
      f.set(g.clndr_id, m);
      const w = Object.assign({}, g);
      ((w.clndr_id = m),
        (w.proj_id = g.clndr_type === "CA_Project" ? r : ""),
        (w.default_flag = "N"),
        n.rows("CALENDAR").push(w));
    }
    f.has(c.clndr_id) && (c.clndr_id = f.get(c.clndr_id));
    const A = new Map();
    for (const g of [...n.rows("PROJWBS")]) g.proj_id === n.projId && A.set(g.wbs_id, this.nid("PROJWBS"));
    for (const g of [...n.rows("PROJWBS")]) {
      if (g.proj_id !== n.projId) continue;
      const m = Object.assign({}, g);
      ((m.wbs_id = A.get(g.wbs_id)),
        (m.proj_id = r),
        (m.parent_wbs_id = typeof g.parent_wbs_id == "number" ? A.get(g.parent_wbs_id) : ""),
        g.proj_node_flag === "Y" &&
          ((m.wbs_name = g.wbs_name.slice(0, Math.min(g.wbs_name.length, Pi.wbs_name - 5)) + " BL" + e),
          (m.wbs_short_name = c.proj_short_name)),
        n.rows("PROJWBS").push(m));
    }
    const p = new Map();
    for (const g of n.activities) p.set(g.row.task_id, this.nid("TASK"));
    for (const g of n.activities) {
      const m = g.node.task,
        w = m.baselines.get(e),
        v = Object.assign({}, g.row),
        y = w && w.start ? w.start : g.row.target_start_date,
        x = w && w.finish ? w.finish : g.row.target_end_date;
      let k = w && w.durationHours != null ? Hs(w.durationHours) : g.row.target_drtn_hr_cnt;
      (g.milestone && (k = 0),
        (v.task_id = p.get(g.row.task_id)),
        (v.proj_id = r),
        (v.wbs_id = A.has(g.row.wbs_id) ? A.get(g.row.wbs_id) : g.row.wbs_id),
        (v.clndr_id = f.has(g.row.clndr_id) ? f.get(g.row.clndr_id) : g.row.clndr_id),
        (v.status_code = "TK_NotStart"),
        (v.phys_complete_pct = 0),
        (v.act_start_date = null),
        (v.act_end_date = null),
        (v.remain_drtn_hr_cnt = k),
        (v.target_drtn_hr_cnt = k),
        (v.target_start_date = y),
        (v.target_end_date = x),
        (v.early_start_date = y),
        (v.early_end_date = x),
        (v.late_start_date = y),
        (v.late_end_date = x),
        (v.restart_date = y),
        (v.reend_date = x),
        (v.rem_late_start_date = y),
        (v.rem_late_end_date = x),
        (v.suspend_date = null),
        (v.resume_date = null),
        (v.act_work_qty = 0),
        (v.remain_work_qty = v.target_work_qty),
        (v.act_equip_qty = 0),
        (v.remain_equip_qty = v.target_equip_qty),
        (v.total_float_hr_cnt = ""),
        (v.free_float_hr_cnt = ""),
        (v.rsrc_id = ""),
        n.rows("TASK").push(v));
    }
    for (const g of [...n.rows("TASKPRED")]) {
      if (g.proj_id !== n.projId) continue;
      const m = Object.assign({}, g);
      ((m.task_pred_id = this.nid("TASKPRED")),
        (m.task_id = p.get(g.task_id)),
        (m.pred_task_id = p.get(g.pred_task_id)),
        (m.proj_id = r),
        (m.pred_proj_id = r),
        n.rows("TASKPRED").push(m));
    }
    i.info(
      "baseline",
      `MS Project Baseline${e === 0 ? "" : e} exported as project '${c.proj_short_name}' (${o.length} activities with baseline dates). In P6: Project > Maintain Baselines > Convert another project.`,
    );
  }
}
export { mapConstraint, XerBuilder };
