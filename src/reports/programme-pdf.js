import { parseDateTime } from "../core/xml-and-dates.js";
import { constraintLabel } from "../engine/paths.js";
import { PDF_COLOURS, PdfReport, formatDate } from "./pdf.js";
import { drawPdfGantt } from "./critical-path-pdf.js";
import { programmeCover } from "../views/RecoveryCard.jsx";
const Sh = (t) => (t == null || !Number.isFinite(t) ? "" : new Date(t).toISOString().slice(0, 10)),
  td = (t) => (t == null || !Number.isFinite(t) ? "—" : `${Math.round((t / 8) * 10) / 10} d`),
  hM = (t) => !t.summary && t.activityType !== "WBS Summary" && !t.inactive,
  io = (t) => {
    const e = parseDateTime(t || "");
    return Number.isFinite(e) ? e : NaN;
  };
function Ax(t, e) {
  const n = new Map();
  for (const A of t.wbs) {
    const p = A.parentId && t.wbs.some((g) => g.id === A.parentId) ? A.parentId : "";
    (n.get(p) || n.set(p, []).get(p)).push(A);
  }
  for (const A of n.values())
    A.sort(
      (p, g) =>
        (p.sequence ?? 0) - (g.sequence ?? 0) ||
        p.code.localeCompare(g.code, undefined, {
          numeric: true,
        }),
    );
  const i = new Map();
  for (const A of e) (i.get(A.wbsId) || i.set(A.wbsId, []).get(A.wbsId)).push(A);
  for (const A of i.values())
    A.sort(
      (p, g) =>
        (io(p.start) || 0) - (io(g.start) || 0) ||
        p.id.localeCompare(g.id, undefined, {
          numeric: true,
        }),
    );
  const o = [],
    r = new Map(),
    c = (A) => {
      if (r.has(A)) return r.get(A);
      let p = (i.get(A) || []).length > 0;
      for (const g of n.get(A) || []) c(g.id) && (p = true);
      return (r.set(A, p), p);
    },
    d = (A, p) => {
      for (const g of n.get(A) || []) {
        if (!c(g.id)) continue;
        const m = (n.get("") || []).length === 1 && p === 0 && g.isProjectNode;
        m ||
          o.push({
            kind: "band",
            id: g.id,
            name: `${g.code && g.code !== g.name ? g.code + "  " : ""}${g.name}`,
            level: p,
          });
        for (const w of i.get(g.id) || [])
          o.push({
            kind: "act",
            a: w,
            level: m ? p : p + 1,
          });
        d(g.id, m ? p : p + 1);
      }
    };
  d("", 0);
  const u = new Set(o.filter((A) => A.kind === "act").map((A) => A.a.id)),
    f = e.filter((A) => !u.has(A.id));
  if (f.length) {
    o.push({
      kind: "band",
      id: "__orphans",
      name: "Activities without a WBS node",
      level: 0,
    });
    for (const A of f)
      o.push({
        kind: "act",
        a: A,
        level: 1,
      });
  }
  return o;
}
function programmePdf(t, e) {
  const n = t.activities.filter(hM),
    i = e.ids ? n.filter((j) => e.ids.has(j.id)) : n,
    o = e.dataDate ?? (io(t.dataDate) || NaN),
    r = new PdfReport({
      title: e.title || "Programme report",
      subtitle: `${t.projectName || t.projectId} · ${e.sourceName}${Number.isFinite(o) ? ` · data date ${formatDate(o)}` : ""}`,
      project: t.projectName,
      preparedBy: e.preparedBy,
      format: e.paper || "a4",
    }),
    c = e.floatThresholdHours ?? 0,
    d = (j) => j.critical === true || (j.totalFloatHours != null && j.totalFloatHours <= c && !j.actualFinish),
    u = i.map((j) => io(j.start)).filter(Number.isFinite),
    f = i.map((j) => io(j.actualFinish || j.finish)).filter(Number.isFinite),
    A = u.length ? Math.min(...u) : NaN,
    p = f.length ? Math.max(...f) : NaN,
    g = i.filter((j) => j.actualFinish || (j.percentComplete || 0) >= 100).length,
    m = i.filter((j) => j.actualStart && !j.actualFinish && (j.percentComplete || 0) < 100).length,
    w = (() => {
      let j = 0,
        S = 0;
      for (const N of i)
        ((j += N.durationHours || 0), (S += ((N.durationHours || 0) * (N.percentComplete || 0)) / 100));
      return j ? (100 * S) / j : 0;
    })(),
    v = i
      .filter((j) => j.milestone || /milestone/i.test(j.activityType))
      .sort((j, S) => (io(j.actualFinish || j.finish) || 0) - (io(S.actualFinish || S.finish) || 0));
  if (e.includeSummary !== false) {
    programmeCover(r, t, e, {
      acts: i,
      ms: v,
      dd: o,
      s: A,
      f: p,
      done: g,
      prog: m,
      open: i.length - g,
      crit: i.filter((j) => d(j) && !j.actualFinish).length,
    });
  }
  e.includeMilestones !== false &&
    v.length &&
    (r.h2("Milestones", "* achieved"),
    r.table(
      ["Activity ID", "Milestone", "Date", "Status", "Total float", "Constraint"],
      v
        .slice(0, 80)
        .map((j) => [
          j.id,
          j.name,
          formatDate(j.actualFinish || j.finish) + (j.actualFinish ? " *" : ""),
          j.actualFinish ? "Achieved" : j.actualStart ? "In progress" : "Planned",
          td(j.totalFloatHours),
          j.constraintType
            ? `${constraintLabel(j.constraintType)}${j.constraintDate ? " " + formatDate(j.constraintDate) : ""}`
            : "",
        ]),
      {
        fontSize: 7,
        widths: {
          0: 34,
          2: 26,
          3: 22,
          4: 20,
        },
        rag: (j, S, N) =>
          S === 3 ? (N === "Achieved" ? [220, 252, 231] : N === "In progress" ? [254, 243, 199] : null) : null,
      },
    ),
    v.length > 80 &&
      r.p(`${v.length - 80} further milestones are in the Gantt and table.`, {
        size: 7,
        color: PDF_COLOURS.muted,
      }));
  const x = (
    e.sortBy === "start"
      ? [...i]
          .sort((j, S) => (io(j.start) || 0) - (io(S.start) || 0))
          .map((j) => ({
            kind: "act",
            a: j,
            level: 0,
          }))
      : e.sortBy === "id"
        ? [...i]
            .sort((j, S) =>
              j.id.localeCompare(S.id, undefined, {
                numeric: true,
              }),
            )
            .map((j) => ({
              kind: "act",
              a: j,
              level: 0,
            }))
        : Ax(t, i)
  ).map((j) =>
    j.kind === "band"
      ? {
          id: j.id,
          name: j.name,
          start: NaN,
          finish: NaN,
          band: true,
          level: j.level,
        }
      : {
          id: j.a.id,
          name: j.a.name,
          start: io(j.a.actualStart || j.a.start),
          finish: io(j.a.actualFinish || j.a.finish),
          milestone: !!j.a.milestone || /milestone/i.test(j.a.activityType),
          pct: j.a.percentComplete || 0,
          level: j.level,
          critical: e.criticalColour !== false && d(j.a),
          colour:
            e.criticalColour !== false && d(j.a)
              ? PDF_COLOURS.critical
              : j.a.actualFinish
                ? [109, 102, 137]
                : PDF_COLOURS.navy2,
          baselineStart: e.showBaseline && Number.isFinite(io(j.a.baselineStart)) ? io(j.a.baselineStart) : undefined,
          baselineFinish:
            e.showBaseline && Number.isFinite(io(j.a.baselineFinish)) ? io(j.a.baselineFinish) : undefined,
          cols: [
            formatDate(j.a.actualStart || j.a.start),
            formatDate(j.a.actualFinish || j.a.finish),
            td(j.a.durationHours),
            td(j.a.totalFloatHours),
            `${Math.round(j.a.percentComplete || 0)} %`,
          ],
        },
  );
  r.newPage();
  const k = e.showBaseline && i.some((j) => j.baselineStart || j.baselineFinish);
  if (
    (drawPdfGantt(r, x, {
      title: `Gantt${e.groupByWbs === false || e.sortBy === "start" || e.sortBy === "id" ? "" : " by WBS"}`,
      subtitle: `${i.length} activities · bars from the stored dates (actual dates where started) · ${e.criticalColour !== false ? "pink = total float ≤ " + td(c) + " · " : ""}grey = complete${k ? " · thin grey bar = baseline" : ""} · dashed line = data date`,
      labelW: e.paper === "a3" ? 96 : 78,
      columns: [
        {
          label: "Start",
          w: 17,
        },
        {
          label: "Finish",
          w: 17,
        },
        {
          label: "Dur",
          w: 11,
          align: "right",
        },
        {
          label: "Float",
          w: 12,
          align: "right",
        },
        {
          label: "%",
          w: 10,
          align: "right",
        },
      ],
      dataDate: Number.isFinite(o) ? o : undefined,
      datesOnBar: !!e.labelDates,
      legend: [
        ...(e.criticalColour !== false
          ? [
              {
                label: `critical (float ≤ ${td(c)})`,
                colour: PDF_COLOURS.accent,
              },
            ]
          : []),
        {
          label: "activity",
          colour: PDF_COLOURS.navy2,
        },
        {
          label: "complete",
          colour: [109, 102, 137],
        },
        {
          label: "milestone",
          colour: PDF_COLOURS.ink,
          kind: "milestone",
        },
        ...(k
          ? [
              {
                label: "baseline",
                colour: [208, 204, 224],
                kind: "baseline",
              },
            ]
          : []),
        {
          label: "data date",
          colour: [15, 118, 110],
          kind: "line",
        },
      ],
    }),
    e.includeTable)
  ) {
    (r.newPage(),
      r.h2("Activity table", "Every activity in the view with its stored dates, durations, float and predecessors."));
    const j = new Map();
    for (const S of t.relationships)
      (j.get(S.successorId) || j.set(S.successorId, []).get(S.successorId)).push(
        `${S.predecessorId} ${S.type}${S.lagHours ? (S.lagHours > 0 ? "+" : "") + Math.round(S.lagHours / 8) + "d" : ""}`,
      );
    r.table(
      ["Activity ID", "Name", "Start", "Finish", "Dur", "Rem", "Float", "%", "Predecessors"],
      i.map((S) => [
        S.id,
        S.name,
        formatDate(S.actualStart || S.start),
        formatDate(S.actualFinish || S.finish),
        td(S.durationHours),
        td(S.remainingHours),
        td(S.totalFloatHours),
        `${Math.round(S.percentComplete || 0)}`,
        (j.get(S.id) || []).join(", "),
      ]),
      {
        fontSize: 6.4,
        widths: {
          0: 30,
          2: 18,
          3: 18,
          4: 11,
          5: 11,
          6: 12,
          7: 8,
        },
        align: {
          4: "right",
          5: "right",
          6: "right",
          7: "right",
        },
        rag: (S, N, D) => (N === 6 && e.criticalColour !== false && d(i[S]) ? [254, 226, 226] : null),
      },
    );
  }
  return (
    e.includeGuide !== false &&
      r.guide({
        sections: [
          {
            title: "Programme summary",
            text: "Counts, planned and stored dates, calendars and a duration-weighted progress figure (every activity weighted by its original duration).",
          },
          {
            title: "Milestones",
            text: "Milestones in date order with their stored finish, status, total float and any constraint.",
          },
          {
            title: "Gantt",
            text: "One bar per activity grouped by WBS; the label column carries the full ID and name, the name repeats beside the bar for reading across pages. The dashed line is the data date.",
          },
          {
            title: "Activity table",
            text: "The same activities with durations, remaining durations, float and predecessor logic.",
          },
        ],
        terms: [
          [
            "Data date",
            "The point in time the programme is statused to; work left of it is history, work right of it is the forecast.",
          ],
          [
            "Total float",
            "Working time an activity can slip without moving the project finish, as stored in the source file.",
          ],
          [
            "Critical",
            "Total float at or below the threshold shown (default 0 d). This report uses the float stored in the file; it does not reschedule.",
          ],
          ["Remaining duration", "Working time still needed to finish the activity, as stored."],
          ["% complete", "The source's own percent complete (duration-based in P6 unless the file says otherwise)."],
          ["Milestone", "A zero-duration event; diamonds in the Gantt."],
          ["Baseline", "Where the file carries baseline dates, a thin grey bar under each activity shows them."],
          [
            "Predecessor FS/SS/FF/SF",
            "Relationship type: Finish-to-Start, Start-to-Start, Finish-to-Finish, Start-to-Finish; +/−d is the lag in 8-hour days.",
          ],
        ],
        notes: [
          "Dates and float are read from the file as issued; nothing is recalculated for this report.",
          "Durations and float are shown in 8-hour days for readability even when a calendar works other hours.",
          "A filtered view lists only the activities selected on screen; the summary says when that is the case.",
        ],
      }),
    r.finish()
  );
}
export { Sh, io, programmePdf };
