import { calendarSummary } from "../core/calendars.js";
import { DCMA_DEFAULTS, runDcma, scheduleFacts } from "../quality/dcma.js";
import { Er, Ks, Ws, Yn, headerCell, ir, pl, y1, yn } from "./xlsx.js";
import { aI } from "./risk-html.js";
import { reportCredit, sheetHeader } from "../app/brand.js";
const Tw = [
  "Activity ID",
  "Activity name",
  "WBS",
  "Type",
  "Status",
  "Start",
  "Finish",
  "Duration (d)",
  "Remaining (d)",
  "% complete",
  "Total float (d)",
  "Constraint",
  "Constraint date",
  "Predecessors",
  "Successors",
  "Finding",
];
function Bw(t, e, n, i = "", o = 8) {
  const r = e.byId.get(n);
  if (!r) return [n, "(not found)", "", "", "", "", "", "", "", "", "", "", "", "", "", i];
  const c =
    r.percentComplete >= 100 ? "Complete" : r.percentComplete > 0 || r.actualStart ? "In progress" : "Not started";
  return [
    r.id,
    r.name,
    e.path(r.wbsId),
    r.activityType || (r.milestone ? "Milestone" : "Task"),
    c,
    Yn(r.start),
    Yn(r.finish),
    yn(r.durationHours / o),
    yn(r.remainingHours / o),
    Er(r.percentComplete),
    r.totalFloatHours == null ? "" : yn(r.totalFloatHours / o),
    K0(r.constraintType),
    Yn(r.constraintDate),
    (e.preds.get(r.id) || []).join(", "),
    (e.succs.get(r.id) || []).join(", "),
    i,
  ];
}
function K0(t) {
  return (
    {
      0: "",
      1: "As Late As Possible",
      2: "Must Start On",
      3: "Must Finish On",
      4: "Start No Earlier Than",
      5: "Start No Later Than",
      6: "Finish No Earlier Than",
      7: "Finish No Later Than",
      CS_ALAP: "As Late As Possible",
      CS_MSO: "Start On",
      CS_MANDSTART: "Mandatory Start",
      CS_MEO: "Finish On",
      CS_MANDFIN: "Mandatory Finish",
      CS_MSOA: "Start On or After",
      CS_MSOB: "Start On or Before",
      CS_MEOA: "Finish On or After",
      CS_MEOB: "Finish On or Before",
    }[t] ??
    (t || "")
  );
}
const _w = [
  "Predecessor ID",
  "Predecessor name",
  "Successor ID",
  "Successor name",
  "Type",
  "Lag (h)",
  "Lag (d)",
  "Predecessor finish",
  "Successor start",
  "Successor float (d)",
  "Finding",
];
function $w(t, e, n, i) {
  const o = t.byId.get(e.predecessorId),
    r = t.byId.get(e.successorId);
  return [
    e.predecessorId,
    o?.name || "(not found)",
    e.successorId,
    r?.name || "(not found)",
    e.type,
    yn(e.lagHours),
    yn(e.lagHours / i),
    Yn(o?.finish),
    Yn(r?.start),
    r?.totalFloatHours == null ? "" : yn(r.totalFloatHours / i),
    n,
  ];
}
function qualityWorkbook(t, e, n = {}) {
  const i = {
      ...DCMA_DEFAULTS,
      ...(n.settings || {}),
      enabled: {
        ...DCMA_DEFAULTS.enabled,
        ...(n.settings?.enabled || {}),
      },
    },
    o = aI(t),
    c = calendarSummary(t).hoursPerDay;
  scheduleFacts(t, i);
  const d = n.dcma || runDcma(t, i),
    u = n.prefix || "",
    f = (ae) => `${u}${ae}`.slice(0, 31),
    A = t.activities.filter((ae) => !ae.summary),
    p = A.filter((ae) => ae.percentComplete < 100),
    g = new Set(t.relationships.map((ae) => ae.successorId)),
    m = new Set(t.relationships.map((ae) => ae.predecessorId)),
    w = new Set(A.map((ae) => ae.id)),
    v = [],
    y = (ae, we) => sheetHeader(ae, we),
    x = (ae, we, xe) => {
      const Je = y(ae, xe || `${we.length} item${we.length === 1 ? "" : "s"} · ${reportCredit()}`);
      return (
        v.push({
          name: f(ae),
          rows: [...Je.rows, Tw.map(($e) => headerCell($e)), ...we.map(($e) => Bw(t, o, $e.id, $e.note, c))],
          widths: [22, 44, 36, 14, 12, 12, 12, 11, 11, 10, 12, 20, 13, 36, 36, 40],
          freeze: 3,
          autoFilter: true,
          tabColor: we.length ? "6236E0" : "0FB5A0",
          images: Je.images,
          merges: Je.merges,
          rowHeights: {
            ...Je.rowHeights,
            3: 26,
          },
        }),
        ae
      );
    },
    k = (ae, we, xe) => {
      const Je = y(ae, `${we.length} relationship${we.length === 1 ? "" : "s"} · ${reportCredit()}`);
      return (
        v.push({
          name: f(ae),
          rows: [...Je.rows, _w.map(($e) => headerCell($e)), ...we.map(($e) => $w(o, $e.rel, $e.note, c))],
          widths: [22, 40, 20, 40, 8, 10, 10, 14, 14, 14, 40],
          freeze: 3,
          autoFilter: true,
          tabColor: we.length ? "6236E0" : "0FB5A0",
          images: Je.images,
          merges: Je.merges,
          rowHeights: {
            ...Je.rowHeights,
            3: 26,
          },
        }),
        ae
      );
    },
    j = p
      .filter((ae) => !g.has(ae.id) || !m.has(ae.id))
      .map((ae) => ({
        id: ae.id,
        note:
          !g.has(ae.id) && !m.has(ae.id)
            ? "No predecessor and no successor"
            : g.has(ae.id)
              ? "No successor"
              : "No predecessor",
      })),
    S = t.relationships
      .filter((ae) => ae.lagHours < 0)
      .map((ae) => ({
        rel: ae,
        note: `Lead (negative lag) of ${Math.round((ae.lagHours / c) * 10) / 10} d`,
      })),
    N = t.relationships
      .filter((ae) => ae.lagHours > 0)
      .map((ae) => ({
        rel: ae,
        note: `Positive lag of ${Math.round((ae.lagHours / c) * 10) / 10} d`,
      })),
    D = t.relationships
      .filter((ae) => ae.type !== "FS")
      .map((ae) => ({
        rel: ae,
        note: `${ae.type} relationship`,
      })),
    T = p
      .filter((ae) => /mandatory|must|CS_MAND|^[23]$|CS_MSO$|CS_MEO$/i.test(ae.constraintType))
      .map((ae) => ({
        id: ae.id,
        note: `Hard constraint: ${K0(ae.constraintType)} ${ae.constraintDate ? ae.constraintDate.slice(0, 10) : ""}`,
      })),
    I = p
      .filter(
        (ae) =>
          ae.constraintType &&
          !/^0$|^$/.test(ae.constraintType) &&
          !/mandatory|must|CS_MAND|^[23]$|CS_MSO$|CS_MEO$/i.test(ae.constraintType),
      )
      .map((ae) => ({
        id: ae.id,
        note: `Soft constraint: ${K0(ae.constraintType)} ${ae.constraintDate ? ae.constraintDate.slice(0, 10) : ""}`,
      })),
    M = p
      .filter((ae) => (ae.totalFloatHours || 0) > i.highFloatDays * c)
      .map((ae) => ({
        id: ae.id,
        note: `Total float ${Math.round(((ae.totalFloatHours || 0) / c) * 10) / 10} d > ${i.highFloatDays} d`,
      })),
    z = p
      .filter((ae) => (ae.totalFloatHours || 0) < 0)
      .map((ae) => ({
        id: ae.id,
        note: `Negative float ${Math.round(((ae.totalFloatHours || 0) / c) * 10) / 10} d`,
      })),
    U = p
      .filter((ae) => ae.durationHours > i.highDurationDays * c && !ae.milestone)
      .map((ae) => ({
        id: ae.id,
        note: `Duration ${Math.round((ae.durationHours / c) * 10) / 10} d > ${i.highDurationDays} d`,
      })),
    O = t.dataDate ? +new Date(t.dataDate) : NaN,
    re = A.filter((ae) => {
      if (!Number.isFinite(O)) return false;
      const we = ae.actualStart ? +new Date(ae.actualStart) : NaN,
        xe = ae.actualFinish ? +new Date(ae.actualFinish) : NaN,
        Je = ae.percentComplete < 100 && !ae.actualStart ? +new Date(ae.start) : NaN;
      return (Number.isFinite(we) && we > O) || (Number.isFinite(xe) && xe > O) || (Number.isFinite(Je) && Je < O);
    }).map((ae) => ({
      id: ae.id,
      note:
        ae.actualStart && +new Date(ae.actualStart) > O
          ? "Actual start after the data date"
          : ae.actualFinish && +new Date(ae.actualFinish) > O
            ? "Actual finish after the data date"
            : "Planned start before the data date without progress",
    })),
    oe = A.filter(
      (ae) => ae.baselineFinish && ae.percentComplete < 100 && Number.isFinite(O) && +new Date(ae.baselineFinish) < O,
    ).map((ae) => ({
      id: ae.id,
      note: `Baseline finish ${ae.baselineFinish.slice(0, 10)} passed, not complete`,
    })),
    ie = p
      .filter((ae) => ae.totalFloatHours != null && ae.totalFloatHours <= 0)
      .map((ae) => ({
        id: ae.id,
        note: `Total float ${Math.round(((ae.totalFloatHours || 0) / c) * 10) / 10} d`,
      })),
    J = t.relationships
      .filter((ae) => !w.has(ae.predecessorId) || !w.has(ae.successorId))
      .map((ae) => ({
        rel: ae,
        note: "Relationship end is not an activity",
      })),
    P = A.filter(
      (ae) =>
        (ae.percentComplete > 0 && ae.percentComplete < 100 && !ae.actualStart) ||
        (ae.percentComplete >= 100 && !ae.actualFinish) ||
        (ae.actualFinish && ae.percentComplete < 100),
    ).map((ae) => ({
      id: ae.id,
      note:
        ae.percentComplete >= 100 && !ae.actualFinish
          ? "100% complete without an actual finish"
          : ae.actualFinish && ae.percentComplete < 100
            ? "Actual finish recorded but not 100%"
            : "Progress recorded without an actual start",
    })),
    Y = p
      .filter((ae) => !ae.milestone && ae.durationHours > 0 && !t.assignments.some((we) => we.activityId === ae.id))
      .map((ae) => ({
        id: ae.id,
        note: "No resource assignment",
      })),
    W = [],
    L = (ae, we, xe, Je, $e, X, He) =>
      W.push({
        name: ae,
        count: we,
        of: xe,
        threshold: Je,
        pass: $e,
        sheet: X,
        kind: He,
      });
  (L(
    "1 Logic - open ends",
    j.length,
    p.length,
    `≤ ${i.logicPct}%`,
    p.length ? (100 * j.length) / p.length <= i.logicPct : null,
    x("1 Logic - open ends", j),
    "act",
  ),
    L(
      "2 Leads (negative lags)",
      S.length,
      t.relationships.length,
      `${i.leadsMax}`,
      S.length <= i.leadsMax,
      k("2 Leads (negative lags)", S),
      "rel",
    ),
    L(
      "3 Lags (positive)",
      N.length,
      t.relationships.length,
      `≤ ${i.lagsPct}%`,
      t.relationships.length ? (100 * N.length) / t.relationships.length <= i.lagsPct : null,
      k("3 Lags (positive)", N),
      "rel",
    ),
    L(
      "4 Relationship types (non-FS)",
      D.length,
      t.relationships.length,
      `≥ ${i.fsPct}% FS`,
      t.relationships.length ? (100 * (t.relationships.length - D.length)) / t.relationships.length >= i.fsPct : null,
      k("4 Relationship types (non-FS)", D),
      "rel",
    ),
    L(
      "5 Hard constraints",
      T.length,
      p.length,
      `≤ ${i.hardPct}%`,
      p.length ? (100 * T.length) / p.length <= i.hardPct : null,
      x("5 Hard constraints", T),
      "act",
    ),
    L("5b Soft constraints", I.length, p.length, "info", null, x("5b Soft constraints", I), "act"),
    L(
      `6 High float (> ${i.highFloatDays} d)`,
      M.length,
      p.length,
      `≤ ${i.highFloatPct}%`,
      p.length ? (100 * M.length) / p.length <= i.highFloatPct : null,
      x("6 High float", M),
      "act",
    ),
    L(
      "7 Negative float",
      z.length,
      p.length,
      `${i.negativeFloatMax}`,
      z.length <= i.negativeFloatMax,
      x("7 Negative float", z),
      "act",
    ),
    L(
      `8 High duration (> ${i.highDurationDays} d)`,
      U.length,
      p.length,
      `≤ ${i.highDurationPct}%`,
      p.length ? (100 * U.length) / p.length <= i.highDurationPct : null,
      x("8 High duration", U),
      "act",
    ),
    L(
      "9 Invalid dates",
      re.length,
      A.length,
      `${i.invalidDatesMax}`,
      Number.isFinite(O) ? re.length <= i.invalidDatesMax : null,
      x("9 Invalid dates", re, Number.isFinite(O) ? undefined : "No data date in the source - check not applicable"),
      "act",
    ),
    L(
      "10 Resources (unassigned)",
      Y.length,
      p.length,
      "info",
      t.assignments.length ? Y.length === 0 : null,
      x(
        "10 Resources (unassigned)",
        Y,
        t.assignments.length ? undefined : "The source carries no resource assignments - check not applicable",
      ),
      "act",
    ),
    L(
      "11 Missed tasks (baseline)",
      oe.length,
      A.filter((ae) => ae.baselineFinish).length,
      `≤ ${i.missedPct}%`,
      A.some((ae) => ae.baselineFinish)
        ? (100 * oe.length) / Math.max(1, A.filter((ae) => ae.baselineFinish).length) <= i.missedPct
        : null,
      x(
        "11 Missed tasks (baseline)",
        oe,
        A.some((ae) => ae.baselineFinish) ? undefined : "No baseline dates in the source - check not applicable",
      ),
      "act",
    ),
    L(
      "12 Critical path (float ≤ 0)",
      ie.length,
      p.length,
      "continuous",
      ie.length > 0,
      x("12 Critical path (float 0)", ie),
      "act",
    ),
    L("In-progress errors", P.length, A.length, "0", P.length === 0, x("In-progress errors", P), "act"),
    L("Dangling logic", J.length, t.relationships.length, "0", J.length === 0, k("Dangling logic", J), "rel"));
  const V = d.checks.find((ae) => ae.no === 13),
    _ = d.checks.find((ae) => ae.no === 14),
    q = (ae) => (ae >= 80 ? "good" : ae >= 50 ? "warn" : "bad"),
    $ = y(
      "SCHEDULE QUALITY DASHBOARD",
      `${t.projectName} · ${e} · data date ${t.dataDate ? t.dataDate.slice(0, 10) : "not set"}${n.preparedBy ? ` · Prepared by ${n.preparedBy}` : ""} · ${reportCredit()}`,
    ),
    ee = [
      ...$.rows,
      [],
      [
        ir("DCMA score"),
        Ks(`${d.score}%`, q(d.score)),
        ir("Thresholds"),
        pl(n.profileLabel || "DCMA defaults"),
        ir("Activities"),
        pl(A.length),
        ir("Incomplete"),
        pl(p.length),
        ir("Relationships"),
        pl(t.relationships.length),
      ],
      [
        ir("CPLI"),
        pl(V?.value || "n/a"),
        ir("BEI"),
        pl(_?.value || "n/a"),
        ir("Working day"),
        pl(`${c} h`),
        ir("Checks passed"),
        pl(`${d.passedCount} of ${d.applicable}`),
      ],
      [],
      [
        headerCell("Check"),
        headerCell("Count"),
        headerCell("Of"),
        headerCell("Share"),
        headerCell("Threshold"),
        headerCell("Result"),
        headerCell("Detail"),
      ],
      ...W.map((ae) => [
        ae.name,
        Ws(ae.count),
        Ws(ae.of),
        ae.of ? Er((100 * ae.count) / ae.of) : "",
        {
          v: ae.threshold,
          s: "neutral",
        },
        ae.pass === null ? Ks("N/A", "neutral") : ae.pass ? Ks("PASS", "good") : Ks("FAIL", "bad"),
        y1(`Open ${ae.kind === "rel" ? "relationships" : "activities"} →`, f(ae.sheet)),
      ]),
    ],
    te = {
      name: f("Quality dashboard"),
      rows: ee,
      widths: [34, 15.5, 13, 19.4, 15.5, 13, 24, 12, 14, 12],
      freeze: 7,
      tabColor: "140B2E",
      images: $.images,
      merges: $.merges,
      rowHeights: {
        1: 47,
        2: 24,
        4: 18,
        5: 18,
        7: 19,
      },
      zoom: 110,
      bodyFrom: 8,
    },
    G = y("All activities", reportCredit()),
    Z = y("All relationships", reportCredit()),
    le = {
      name: f("All activities"),
      rows: [...G.rows, Tw.map((ae) => headerCell(ae)), ...A.map((ae) => Bw(t, o, ae.id, "", c))],
      widths: [22, 44, 36, 14, 12, 12, 12, 11, 11, 10, 12, 20, 13, 36, 36, 20],
      freeze: 3,
      autoFilter: true,
      images: G.images,
      merges: G.merges,
      rowHeights: {
        ...G.rowHeights,
        3: 26,
      },
    },
    ye = {
      name: f("All relationships"),
      rows: [...Z.rows, _w.map((ae) => headerCell(ae)), ...t.relationships.map((ae) => $w(o, ae, "", c))],
      widths: [22, 40, 20, 40, 8, 10, 10, 14, 14, 14, 20],
      freeze: 3,
      autoFilter: true,
      images: Z.images,
      merges: Z.merges,
      rowHeights: {
        ...Z.rowHeights,
        3: 26,
      },
    };
  return [te, ...v, le, ye];
}
export { qualityWorkbook };
