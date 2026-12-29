import { parseMpp } from "./mpp.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { qj } from "./mspdi.js";
import { WorkCalendar } from "../engine/cpm.js";
import { bc } from "../xer/dates-and-calendars.js";
function normaliseSchedule(t) {
  const e = [],
    n = (k, j, S, N = "") =>
      e.push({
        code: k,
        severity: j,
        message: S,
        hint: N,
      }),
    i = new Map();
  t.wbs.forEach((k) => i.set(k.id, (i.get(k.id) || 0) + 1));
  const o = [...i].filter(([, k]) => k > 1).map(([k]) => k);
  if (o.length) {
    n(
      "wbs-duplicate-id",
      "error",
      `${o.length} WBS identifiers are duplicated (${o.slice(0, 5).join(", ")}).`,
      "Internal WBS ids must be unique; the reader has been fixed to use the source's internal key.",
    );
    const k = new Set();
    t.wbs.forEach((j) => {
      let S = j.id,
        N = 1;
      for (; k.has(S);) S = `${j.id}#${++N}`;
      if (S !== j.id) {
        const D = j.id;
        ((j.id = S),
          t.activities.forEach((T) => {
            T.wbsId === D && (T.wbsId = S);
          }));
      }
      k.add(S);
    });
  }
  const r = new Map(t.wbs.map((k) => [k.id, k]));
  let c = t.wbs.filter((k) => !k.parentId || !r.has(k.parentId));
  (t.wbs.forEach((k) => {
    k.parentId && !r.has(k.parentId) && (k.parentId = null);
  }),
    t.wbs.length ||
      (t.wbs.push({
        id: "ROOT",
        code: t.projectId,
        name: t.projectName,
        parentId: null,
        sourceId: "0",
      }),
      (c = [t.wbs[0]]),
      n("wbs-synthesised-root", "info", "The source has no WBS; a project root node was created.", "")));
  for (const k of t.wbs) {
    const j = new Set([k.id]);
    let S = k.parentId,
      N = 0;
    for (; S && r.has(S) && N < 1e4;) {
      if (j.has(S)) {
        const D = r.get(S);
        ((D.parentId = null),
          n(
            "wbs-cycle",
            "warning",
            `WBS '${D.name}' was part of a circular parent chain; it has been attached to the project root.`,
            "Check the WBS parents in the source.",
          ));
        break;
      }
      (j.add(S), (S = r.get(S).parentId), N++);
    }
  }
  if (((c = t.wbs.filter((k) => !k.parentId)), c.length > 1)) {
    const k = c.find((j) => j.isProjectNode) || c[0];
    (c.forEach((j) => {
      j !== k && (j.parentId = k.id);
    }),
      n(
        "wbs-multiple-roots",
        "info",
        `${c.length} top-level WBS nodes were found; they were placed under '${k.name}'.`,
        "",
      ));
  }
  const d = t.wbs.find((k) => !k.parentId),
    u = t.activities.filter((k) => k.summary);
  u.length &&
    (n(
      "activity-summary-leak",
      "error",
      `${u.length} summary rows were present in the activity list and have been removed.`,
      "Summaries are WBS nodes, never activities.",
    ),
    (t.activities = t.activities.filter((k) => !k.summary)));
  const f = new Map();
  t.activities.forEach((k) => f.set(k.id, (f.get(k.id) || 0) + 1));
  const A = [...f].filter(([, k]) => k > 1).map(([k]) => k);
  if (A.length) {
    n(
      "activity-duplicate-id",
      "error",
      `${A.length} activity identifiers are duplicated (${A.slice(0, 5).join(", ")}).`,
      "Identifiers were suffixed to keep them unique; relationships were remapped.",
    );
    const k = new Set();
    t.activities.forEach((j) => {
      let S = j.id,
        N = 1;
      for (; k.has(S);) S = `${j.id}-${++N}`;
      (S !== j.id && (j.id, (j.id = S), t.relationships.forEach((D) => {})), k.add(S));
    });
  }
  let p = 0;
  (t.activities.forEach((k) => {
    (!k.wbsId || !r.has(k.wbsId)) && ((k.wbsId = d.id), p++);
  }),
    p &&
      n(
        "activity-orphan",
        "warning",
        `${p} activities referenced a WBS node that does not exist; they were placed under the project root.`,
        "",
      ));
  const g = new Set(t.activities.map((k) => k.id)),
    m = t.relationships.length;
  ((t.relationships = t.relationships.filter(
    (k) => g.has(k.predecessorId) && g.has(k.successorId) && k.predecessorId !== k.successorId,
  )),
    t.relationships.length !== m &&
      n(
        "relationship-dropped",
        "warning",
        `${m - t.relationships.length} relationships referenced unknown activities (or an activity itself) and were dropped.`,
        "External-project links cannot be carried into a single-project target.",
      ));
  const w = new Set();
  ((t.relationships = t.relationships.filter((k) => {
    const j = `${k.predecessorId}|${k.successorId}|${k.type}`;
    return w.has(j) ? false : (w.add(j), true);
  })),
    t.calendars.length ||
      (t.calendars.push({
        id: "1",
        name: "Standard",
        hoursPerDay: 8,
        hoursPerWeek: 40,
        isDefault: true,
        workingDays: 5,
        exceptions: 0,
      }),
      n("calendar-synthesised", "info", "No calendar in source; a standard 5 x 8 h calendar was assumed.", "")),
    t.calendars.some((k) => k.isDefault) || (t.calendars[0].isDefault = true));
  const v = new Set(t.calendars.map((k) => k.id)),
    y = t.calendars.find((k) => k.isDefault).id;
  let x = 0;
  return (
    t.activities.forEach((k) => {
      v.has(k.calendarId) || ((k.calendarId = y), x++);
    }),
    x &&
      n(
        "activity-calendar-missing",
        "info",
        `${x} activities referenced a calendar that is not in the file; the default calendar is used.`,
        "",
      ),
    e
  );
}
function toWbsNodes(t) {
  return t.map((e) => ({
    id: e.code,
    severity: e.severity,
    fidelity: e.severity === "error" ? "transformed" : "exact",
    category: "Structure",
    message: e.message,
    resolution: e.hint,
    objectId: "",
    objectName: "",
  }));
}
const FINISH_WORDS =
  /\b(complete|completion|finish|finished|end|handover|hand-over|hand over|close-?out|closed|achieved|accepted|delivered|energi[sz]|ready for)\b/i;
function mppToSchedule(t, e) {
  const n = e.warnings.map((M) => ({
      code: "mpp-reader",
      severity: "warning",
      message: M,
      hint: "",
    })),
    i = e.title || e.tasks.find((M) => M.uid === 0)?.name || t.replace(/\.[^.]+$/, ""),
    o = {
      sourceKind: "mpp",
      sourceName: t,
      sourceVersion: `${e.fileFormat || "MSProject.MPP14"} (Project ${e.applicationVersion}.0)`,
      projectId:
        i
          .replace(/[^A-Za-z0-9_.-]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 20)
          .toUpperCase() || "PROJECT",
      projectName: i,
      dataDate: e.statusDate || "",
      plannedStart: e.startDate,
      plannedFinish: e.finishDate,
      currency: (e.currency || "EUR").slice(0, 3),
      wbs: [],
      activities: [],
      relationships: [],
      calendars: [],
      resources: [],
      assignments: [],
      originalText: "",
    },
    r = new Set(e.tasks.map((M) => M.calendarUid).filter((M) => M > 0)),
    c = e.calendars.filter((M) => M.baseUid === 0 && (M.name || r.has(M.uid))),
    d = e.calendars.filter((M) => M.baseUid !== 0 && r.has(M.uid)),
    u = e.defaultCalendarName || "Standard";
  for (const M of [...c, ...d]) {
    const z = {};
    for (let U = 1; U <= 7; U++) z[U] = M.days[U] ?? [];
    o.calendars.push({
      id: `MSP${M.uid}`,
      name: M.name || `Calendar ${M.uid}`,
      hoursPerDay: e.minutesPerDay / 60,
      hoursPerWeek: e.minutesPerWeek / 60,
      isDefault: M.name === u,
      workingDays: Object.values(z).filter((U) => U.length).length || 5,
      exceptions: M.nonWorking.length,
      exceptionDates: [...new Set(M.nonWorking)].sort(),
      weekPattern: z,
      workingExceptions: M.working,
      baseCalendarId: M.baseUid ? `MSP${M.baseUid}` : undefined,
      sourceId: String(M.uid),
    });
  }
  !o.calendars.some((M) => M.isDefault) && o.calendars.length && (o.calendars[0].isDefault = true);
  const f = o.calendars.find((M) => M.isDefault)?.id || o.calendars[0]?.id || "MSP1",
    A = [...e.tasks].sort((M, z) => M.id - z.id),
    p = A.find((M) => M.uid === 0 && M.outlineLevel === 0),
    g = {
      id: "W0",
      code: o.projectId,
      name: p?.name || i,
      parentId: null,
      sourceId: "0",
      isProjectNode: true,
    };
  o.wbs.push(g);
  const m = [
      {
        level: 0,
        wbsId: g.id,
      },
    ],
    w = new Map(),
    v = new Map();
  for (const M of A) {
    if (M === p) continue;
    for (; m.length > 1 && m[m.length - 1].level >= M.outlineLevel;) m.pop();
    const z = m[m.length - 1].wbsId;
    if (M.summary) {
      const U = {
        id: `W${M.uid}`,
        code: M.wbs || M.outlineNumber || String(M.id),
        name: M.name || `Summary ${M.id}`,
        parentId: z,
        sourceId: String(M.id),
        sequence: o.wbs.length,
      };
      (o.wbs.push(U),
        w.set(M.uid, U.id),
        m.push({
          level: M.outlineLevel,
          wbsId: U.id,
        }),
        v.set(M.uid, U.id));
    } else v.set(M.uid, z);
  }
  const y = new Set();
  A.forEach((M) => M.predecessors.forEach((z) => y.add(z.uid)));
  const x = new Set(e.assignments.map((M) => M.taskUid)),
    k = new Map(),
    j = new Set();
  let S = 0;
  const xbIdK = (() => {
    const c = new Map(),
      l = A.filter((M) => !M.summary && M !== p);
    for (const M of l)
      for (const K in M.custom || {})
        qj.includes(K.trim().toLowerCase()) && String(M.custom[K] ?? "").trim() && c.set(K, (c.get(K) || 0) + 1);
    const b = [...c].sort((x1, x2) => x2[1] - x1[1])[0];
    return b && b[1] >= l.length * 0.5 ? b[0] : null;
  })();
  const N = (M, z, U) => {
    let O = (xbIdK && !U && String(M.custom?.[xbIdK] ?? "").trim()) || String(M.id);
    if ((U && (O = `S${M.id}`), j.has(O))) {
      let J = 2;
      for (; j.has(`${O}-${J}`);) J++;
      O = `${O}-${J}`;
    }
    (j.add(O), k.set(M.uid, O));
    const re = Object.fromEntries(Object.entries(M.custom || {}).filter(([K]) => K !== xbIdK)),
      oe = Math.max(0, M.durationHours),
      ie = M.percentComplete >= 100 ? 0 : Math.max(0, Math.min(oe, M.remainingHours));
    return {
      id: O,
      uid: String(M.uid),
      sourceId: String(M.id),
      name: M.name || `Task ${M.id}`,
      wbsId: z,
      outline: M.outlineNumber,
      summary: false,
      milestone: M.milestone,
      activityType: U
        ? "WBS Summary"
        : M.milestone
          ? FINISH_WORDS.test(M.name)
            ? "Finish Milestone"
            : "Start Milestone"
          : "Task Dependent",
      calendarId:
        M.calendarUid > 0 && o.calendars.some((J) => J.id === `MSP${M.calendarUid}`) ? `MSP${M.calendarUid}` : f,
      durationHours: oe,
      remainingHours: ie,
      percentComplete: M.percentComplete,
      start: M.start,
      finish: M.finish || M.start,
      actualStart: M.actualStart,
      actualFinish: M.actualFinish,
      constraintType: String(M.constraintType || 0),
      constraintDate: M.constraintType >= 2 ? M.constraintDate : "",
      deadline: M.deadline,
      totalFloatHours: M.totalSlackHours,
      freeFloatHours: M.freeSlackHours,
      notes: M.notes,
      manual: M.manual,
      elapsed: !!M.durationElapsed,
      inactive: !M.active,
      codes: re,
      earlyStart: M.earlyStart,
      earlyFinish: M.earlyFinish,
      lateStart: M.lateStart,
      lateFinish: M.lateFinish,
      baselineStart: M.baselineStart,
      baselineFinish: M.baselineFinish,
      outlineLevel: M.outlineLevel,
      wbsCode: M.wbs,
      priority: M.priority,
      critical: M.critical,
    };
  };
  for (const M of A)
    if (M !== p) {
      if (M.summary) {
        (M.predecessors.length || y.has(M.uid) || x.has(M.uid)) && (S++, o.activities.push(N(M, w.get(M.uid), true)));
        continue;
      }
      o.activities.push(N(M, v.get(M.uid), false));
    }
  (S &&
    n.push({
      code: "mpp-summary-logic",
      severity: "info",
      message: `${S} summary tasks carry relationships or assignments; each is kept as a WBS Summary activity so nothing is lost.`,
      hint: "",
    }),
    o.dataDate ||
      n.push({
        code: "mpp-no-status-date",
        severity: "info",
        message:
          "The plan has no Status Date; the P6 Data Date is taken from the latest actual date in the plan, or from the project start (never later than the earliest planned start) when there is no progress.",
        hint: "Set Project > Project Information > Status date in Project for an exact data date.",
      }));
  let D = 0,
    T = 0;
  for (const M of A) {
    const z = k.get(M.uid);
    if (z)
      for (const U of M.predecessors) {
        const O = k.get(U.uid);
        if (!O) {
          D++;
          continue;
        }
        o.relationships.push({
          id: `${O}>${z}`,
          predecessorId: O,
          successorId: z,
          type: U.type,
          lagHours: U.lagHours,
          external: false,
          ...(U.lagKind
            ? {
                lagKind: U.lagKind,
                lagRaw: U.lagRaw,
              }
            : {}),
        });
      }
  }
  (D &&
    n.push({
      code: "mpp-link-dropped",
      severity: "warning",
      message: `${D} relationships point at tasks that are not activities and were dropped.`,
      hint: "",
    }),
    T &&
      n.push({
        code: "mpp-elapsed-lag",
        severity: "info",
        message: `${T} lags are elapsed-time lags; carried as working hours.`,
        hint: "",
      }));
  const I = new Map();
  for (const M of e.resources) {
    const z = String(M.id || M.uid);
    (I.set(M.uid, z),
      o.resources.push({
        id: z,
        name: M.name,
        type: M.type,
        email: M.email,
        maxUnits: M.maxUnits,
        standardRate: M.rate,
      }));
  }
  for (const M of e.assignments) {
    const z = k.get(M.taskUid),
      U = I.get(M.resourceUid);
    !z ||
      !U ||
      o.assignments.push({
        id: String(M.uid),
        activityId: z,
        resourceId: U,
        units: M.units,
        plannedHours: M.workHours,
        actualHours: M.actualWorkHours,
        remainingHours: M.remainingWorkHours,
        plannedCost: M.cost,
        actualCost: M.actualCost,
      });
  }
  xbElapsed(o, n);
  return (
    n.push(...normaliseSchedule(o)),
    {
      schedule: o,
      findings: n,
    }
  );
}

/* ---- shared schedule normalisation ---- */
function xbCalFrom(eff) {
  const wp = {};
  for (let i = 1; i <= 7; i++) wp[i] = bc(eff.weekdays[i] || []);
  const non = [],
    work = [];
  for (const [k, v] of [...eff.exceptions].sort((a, b) => a[0] - b[0])) {
    const d = `${Math.floor(k / 1e4)}-${String(Math.floor((k % 1e4) / 100)).padStart(2, "0")}-${String(k % 100).padStart(2, "0")}`,
      r = bc(v);
    r.length
      ? work.push({
          date: d,
          intervals: r,
        })
      : non.push(d);
  }
  return {
    weekPattern: wp,
    exceptionDates: non,
    workingExceptions: work,
  };
}
const xbDate = (t) => new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)));
/* elapsed durations and elapsed / percentage lags have no P6 equivalent: resolve them once, the way the XER engine does */
function xbElapsed(t, findings) {
  t.activities.forEach(
    (a) => !a.actualStart && !a.actualFinish && !(a.percentComplete > 0) && (a.remainingHours = a.durationHours),
  );
  const el = t.activities.filter((a) => a.elapsed && a.activityType !== "WBS Summary" && a.durationHours > 0);
  if (el.length) {
    const full = (c) => {
      for (let i = 1; i <= 7; i++) {
        const r = bc(c.weekPattern?.[i] || []);
        if (r.length !== 1 || r[0][0] !== 0 || r[0][1] !== 1440) return false;
      }
      return !(c.exceptionDates || []).length && !(c.workingExceptions || []).length;
    };
    let c = t.calendars.find(full);
    if (!c) {
      const wp = {};
      for (let i = 1; i <= 7; i++) wp[i] = [[0, 1440]];
      c = {
        id: "ELAPSED24",
        name: "24 Hours",
        hoursPerDay: 24,
        hoursPerWeek: 168,
        isDefault: false,
        workingDays: 7,
        exceptions: 0,
        exceptionDates: [],
        workingExceptions: [],
        weekPattern: wp,
        sourceId: "ELAPSED24",
      };
      t.calendars.push(c);
    }
    el.forEach((a) => (a.calendarId = c.id));
    findings.push({
      code: "elapsed-duration",
      severity: "info",
      message: `${el.length} tasks use elapsed durations; they are placed on a 24-hour calendar so their dates and durations stay the same.`,
      hint: "",
    });
  }
  const by = new Map(t.activities.map((a) => [a.id, a])),
    cals = new Map();
  let ne = 0,
    np2 = 0;
  for (const r of t.relationships) {
    if (!r.lagKind) continue;
    const p = by.get(r.predecessorId),
      q = by.get(r.successorId);
    if (!p || !q) continue;
    if (r.lagKind === "percent") {
      r.lagHours = Math.round(p.durationHours * r.lagRaw * 100) / 1e4;
      np2++;
      continue;
    }
    if (!r.lagRaw) continue;
    const u = parseDateTime(r.type === "FS" || r.type === "FF" ? p.finish : p.start);
    if (!Number.isFinite(u)) continue;
    let k = cals.get(q.calendarId);
    k ||
      cals.set(
        q.calendarId,
        (k = new WorkCalendar(
          t.calendars.find((c) => c.id === q.calendarId) || t.calendars.find((c) => c.isDefault) || t.calendars[0],
          u,
        )),
      );
    r.lagHours = Math.round(k.hoursBetween(u, u + r.lagRaw * 36e5) * 1e4) / 1e4;
    ne++;
  }
  ne &&
    findings.push({
      code: "elapsed-lag",
      severity: "warning",
      message: `${ne} lags are elapsed-time lags; written as the equivalent working hours on the successor's calendar for the current dates.`,
      hint: "Re-check these lags if the predecessor moves: P6 lags follow a calendar.",
    });
  np2 &&
    findings.push({
      code: "percent-lag",
      severity: "warning",
      message: `${np2} percentage lags were converted to hours of the predecessor's duration; P6 has no percentage lags.`,
      hint: "",
    });
}
/* two activities may be joined by more than one relationship in P6 (SS + FF); MS Project keeps one per pair */
function xbOneLinkPerPair(t) {
  const g = new Map(),
    by = new Map(t.activities.map((a) => [a.id, a])),
    out = [],
    dropped = [];
  for (const r of t.relationships) {
    const k = r.predecessorId + "|" + r.successorId;
    (g.get(k) || g.set(k, []).get(k)).push(r);
  }
  for (const l of g.values()) {
    if (l.length === 1) {
      out.push(l[0]);
      continue;
    }
    const slack = (r) => {
      const p = by.get(r.predecessorId),
        q = by.get(r.successorId);
      if (!p || !q) return 1 / 0;
      const a = parseDateTime(r.type === "FS" || r.type === "FF" ? p.finish : p.start),
        b = parseDateTime(r.type === "FS" || r.type === "SS" ? q.start : q.finish);
      return b - a - (r.lagHours || 0) * 36e5 * 3;
    };
    l.sort((a, b) => slack(a) - slack(b));
    out.push(l[0]);
    dropped.push(...l.slice(1));
  }
  return {
    kept: out,
    dropped,
  };
}
function readMpp(t, e) {
  return mppToSchedule(t, parseMpp(e));
}
export { normaliseSchedule, toWbsNodes, xbCalFrom, xbDate, xbElapsed, xbOneLinkPerPair, readMpp };
