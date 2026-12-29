import { calendarSummary } from "../core/calendars.js";
import { calculateSchedule } from "../engine/cpm.js";
import { criticalPathTest } from "./tests.js";
import { brandHtml } from "../app/brand.js";
function scheduleFacts(t, e) {
  t = withFloat(t);
  const n = calendarSummary(t).hoursPerDay,
    i = (e?.highFloatDays ?? DCMA_DEFAULTS.highFloatDays) * n,
    o = (e?.highDurationDays ?? DCMA_DEFAULTS.highDurationDays) * n,
    r = new Set(t.activities.map((N) => N.id)),
    c = new Set(t.relationships.map((N) => N.successorId)),
    d = new Set(t.relationships.map((N) => N.predecessorId)),
    u = t.activities.filter((N) => N.percentComplete < 100 && !N.summary),
    f = u.filter((N) => !c.has(N.id) || !d.has(N.id)).length,
    A = u.filter((N) => /mandatory|must|CS_MAND|^[23]$/i.test(N.constraintType)).length,
    p = t.relationships.filter((N) => N.lagHours < 0).length,
    g = t.relationships.filter((N) => N.lagHours > 0).length,
    m = t.relationships.filter((N) => !r.has(N.predecessorId) || !r.has(N.successorId)).length,
    w = u.filter((N) => (N.totalFloatHours || 0) > i).length,
    v = u.filter((N) => (N.totalFloatHours || 0) < 0).length,
    y = u.filter((N) => N.durationHours > o).length,
    x = Math.max(1, u.length),
    k = Math.max(1, t.relationships.length),
    j = (N, D, T, I, M) => Math.min(M, Math.max(0, (100 * N) / D - T) * I),
    S =
      j(f, x, 5, 1.5, 25) +
      j(A, x, 5, 1.5, 15) +
      j(p, k, 0, 2, 15) +
      j(g, k, 5, 1, 10) +
      Math.min(20, m * 10) +
      j(w, x, 5, 0.5, 15) +
      j(v, x, 0, 2, 15) +
      j(y, x, 5, 0.5, 10);
  return {
    index: Math.max(0, Math.round(100 - S)),
    openEnds: f,
    hardConstraints: A,
    leads: p,
    lags: g,
    dangling: m,
    highFloat: w,
    negativeFloat: v,
    longDuration: y,
    incomplete: u.length,
  };
}
const TARGET_FORMATS = [
  {
    id: "xer",
    label: "Primavera P6",
    sub: "XER project exchange",
    extension: ".xer",
    group: "Browser-native",
  },
  {
    id: "pmxml",
    label: "Primavera P6 XML",
    sub: "Project and baseline interchange",
    extension: ".xml",
    group: "Browser-native",
  },
  {
    id: "mspdi",
    label: "Microsoft Project",
    sub: "MSPDI XML — open in Project, then Save As .mpp",
    extension: ".xml",
    group: "Browser-native",
  },
  {
    id: "mpx",
    label: "MPX (legacy exchange)",
    sub: "Project 2013+ cannot open MPX — use Microsoft Project XML",
    extension: ".mpx",
    group: "Browser-native",
  },
  {
    id: "gan",
    label: "GanttProject",
    sub: "Open XML schedule",
    extension: ".gan",
    group: "Browser-native",
  },
  {
    id: "xlsx",
    label: "Excel assurance",
    sub: "Multi-sheet workbook",
    extension: ".xlsx",
    group: "Browser-native",
  },
  {
    id: "csv",
    label: "Schedule table",
    sub: "Portable activity data",
    extension: ".csv",
    group: "Browser-native",
  },
  {
    id: "json",
    label: "Canonical model",
    sub: "Lossless bridge JSON",
    extension: ".json",
    group: "Browser-native",
  },
];
function conversionReportPage(t, e, n) {
  const i = (y) =>
      String(y ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;"),
    o = t.activities.filter((y) => !y.summary),
    r = o.filter((y) => y.milestone),
    c = {};
  t.relationships.forEach((y) => {
    c[y.type] = (c[y.type] || 0) + 1;
  });
  const d = t.relationships.filter((y) => y.lagHours !== 0).length,
    u = t.relationships.filter((y) => y.lagHours < 0).length,
    f = o.filter((y) => y.constraintType && y.constraintType !== "0").length,
    A = o.filter((y) => y.percentComplete > 0).length,
    p = (y) => e.filter((x) => x.fidelity === y).length,
    g = (y, x) => `<div class="k"><b>${i(y)}</b><span>${i(x)}</span></div>`,
    m = e
      .map(
        (y) =>
          `<tr class="${i(y.fidelity)}"><td>${i(y.fidelity)}</td><td>${i(y.category || "")}</td><td>${i(y.message)}</td></tr>`,
      )
      .join(""),
    w = o
      .slice(0, 500)
      .map(
        (y) =>
          `<tr><td>${i(y.id)}</td><td>${i(y.name)}</td><td>${i(y.start).slice(0, 16).replace("T", " ")}</td><td>${i(y.finish).slice(0, 16).replace("T", " ")}</td><td class="n">${(y.durationHours || 0).toFixed(1)}</td><td class="n">${Math.round(y.percentComplete)}%</td><td class="n">${y.totalFloatHours == null ? "" : y.totalFloatHours.toFixed(1)}</td></tr>`,
      )
      .join(""),
    v = n.verification;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Xerbrij conversion report - ${i(t.projectName)}</title><style>
@page{size:A4 landscape;margin:14mm}
body{font-family:Manrope,"Segoe UI",Arial,sans-serif;color:#1a152f;margin:0;padding:26px;font-size:12.5px}
h1{font-size:21px;margin:0 0 4px}h2{font-size:14px;margin:26px 0 8px;padding-bottom:5px;border-bottom:2px solid #6c3ff0}
.sub{color:#6d6689;font-size:12px;margin:0 0 18px}
.kpis{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
.k{border:1px solid #e0deeb;border-radius:9px;padding:9px 14px;min-width:104px;background:#f9f8fc}
.k b{display:block;font-size:19px;line-height:1.15}.k span{font-size:10.5px;color:#6d6689;text-transform:uppercase;letter-spacing:.05em}
table{border-collapse:collapse;width:100%;font-size:11.5px;margin-top:6px}
th,td{border:1px solid #e0deeb;padding:4px 7px;text-align:left;vertical-align:top}
th{background:#f3f1f9;font-weight:600}td.n{text-align:right}
tr.blocked td{background:#fdeaea}tr.preserved td{background:#fff7e6}tr.transformed td{background:#eef4ff}
.banner{border:1px solid #e0deeb;border-left:5px solid ${v && v.passed ? "#15803d" : "#b45309"};border-radius:9px;padding:12px 16px;background:#f9f8fc}
.banner b{font-size:14px}
footer{margin-top:26px;padding-top:10px;border-top:1px solid #e0deeb;color:#6d6689;font-size:10.5px;display:flex;justify-content:space-between}.credit{margin-top:8px;color:#6d6689;font-size:10.5px}.credit strong{color:#140b2e}
code{font-family:Consolas,monospace;font-size:10px;word-break:break-all}
@media print{body{padding:0}.noprint{display:none}}
</style></head><body>
<h1>Schedule conversion report</h1>
<p class="sub">${i(t.projectName)} &middot; ${i(n.sourceKind.toUpperCase())} &rarr; ${i(n.target.toUpperCase())} &middot; data date ${i(t.dataDate).slice(0, 16).replace("T", " ")} &middot; generated ${new Date().toISOString().slice(0, 16).replace("T", " ")}${n.preparedBy ? ` &middot; prepared by ${i(n.preparedBy)}` : ""}</p>
${v ? `<div class="banner"><b>${v.passed ? "Round-trip verification passed" : "Round-trip verification found issues"}</b><br/>${v.activityMatches}/${v.activityTotal} activities and ${v.relationshipMatches}/${v.relationshipTotal} relationships reconciled; duration delta ${v.durationDeltaHours.toFixed(2)} h.${v.problems.length ? " " + i(v.problems.join(" ")) : ""}</div>` : ""}
<h2>Schedule profile</h2><div class="kpis">
${g(o.length, "activities")}${g(t.wbs.length, "WBS nodes")}${g(r.length, "milestones")}${g(t.relationships.length, "relationships")}
${g(c.FS || 0, "FS")}${g(c.SS || 0, "SS")}${g(c.FF || 0, "FF")}${g(c.SF || 0, "SF")}
${g(d, "with lag")}${g(u, "leads")}${g(f, "constrained")}${g(A, "in progress")}
${g(t.calendars.length, "calendars")}${g(t.resources.length, "resources")}${g(t.assignments.length, "assignments")}
</div>
<h2>Compatibility findings (${e.length})</h2>
<div class="kpis">${g(p("exact"), "exact")}${g(p("transformed"), "transformed")}${g(p("preserved"), "preserved")}${g(p("blocked"), "blocked")}</div>
${e.length ? `<table><tr><th>Fidelity</th><th>Category</th><th>Finding</th></tr>${m}</table>` : "<p>No findings.</p>"}
<h2>Activities${o.length > 500 ? " (first 500)" : ""}</h2>
<table><tr><th>ID</th><th>Name</th><th>Start</th><th>Finish</th><th>Dur (h)</th><th>%</th><th>Float (h)</th></tr>${w}</table>
<footer><span>Source: ${i(n.sourceName)} &rarr; ${i(n.targetName)}</span><span>SHA-256 target <code>${i((n.targetHash || "").slice(0, 32))}</code></span></footer>
<p class="sub">Round-trip verification proves the written file reproduces the source model; importing into the target application remains the final confirmation.</p>
<div class="credit">${brandHtml()}</div>
</body></html>`;
}
const DCMA_DEFAULTS = {
    logicPct: 5,
    leadsMax: 0,
    lagsPct: 5,
    fsPct: 90,
    hardPct: 5,
    highFloatDays: 44,
    highFloatPct: 5,
    negativeFloatMax: 0,
    highDurationDays: 44,
    highDurationPct: 5,
    invalidDatesMax: 0,
    missedPct: 5,
    cpliMin: 0.95,
    beiMin: 0.95,
    enabled: Object.fromEntries(
      Array.from(
        {
          length: 14,
        },
        (t, e) => [e + 1, true],
      ),
    ),
  },
  DCMA_CHECKS = [
    {
      key: "logicPct",
      label: "Logic: open ends allowed",
      unit: "% of incomplete",
      check: 1,
    },
    {
      key: "leadsMax",
      label: "Leads allowed",
      unit: "count",
      check: 2,
    },
    {
      key: "lagsPct",
      label: "Lags allowed",
      unit: "% of relationships",
      check: 3,
    },
    {
      key: "fsPct",
      label: "Finish-to-Start minimum",
      unit: "% of relationships",
      check: 4,
    },
    {
      key: "hardPct",
      label: "Hard constraints allowed",
      unit: "% of incomplete",
      check: 5,
    },
    {
      key: "highFloatDays",
      label: "High float above",
      unit: "working days",
      check: 6,
    },
    {
      key: "highFloatPct",
      label: "High float allowed",
      unit: "% of incomplete",
      check: 6,
    },
    {
      key: "negativeFloatMax",
      label: "Negative float allowed",
      unit: "count",
      check: 7,
    },
    {
      key: "highDurationDays",
      label: "High duration above",
      unit: "working days",
      check: 8,
    },
    {
      key: "highDurationPct",
      label: "High duration allowed",
      unit: "% of tasks",
      check: 8,
    },
    {
      key: "invalidDatesMax",
      label: "Invalid dates allowed",
      unit: "count",
      check: 9,
    },
    {
      key: "missedPct",
      label: "Missed tasks allowed",
      unit: "% of baselined",
      check: 11,
    },
    {
      key: "cpliMin",
      label: "CPLI minimum",
      unit: "index",
      check: 13,
      step: 0.01,
    },
    {
      key: "beiMin",
      label: "BEI minimum",
      unit: "index",
      check: 14,
      step: 0.01,
    },
  ],
  _m = {
    1: "Logic",
    2: "Leads",
    3: "Lags",
    4: "Relationship types",
    5: "Hard constraints",
    6: "High float",
    7: "Negative float",
    8: "High duration",
    9: "Invalid dates",
    10: "Resources",
    11: "Missed tasks",
    12: "Critical path test",
    13: "CPLI",
    14: "BEI",
  };
const xbFillC = new WeakMap();
function withFloat(t) {
  if (!t || !t.activities || t.activities.some((a) => a.totalFloatHours != null)) return t;
  if (xbFillC.has(t)) return xbFillC.get(t);
  let r = t;
  try {
    const { model: m, solution: q } = calculateSchedule(t);
    r = {
      ...t,
      floatCalculated: true,
      activities: t.activities.map((a) => {
        const n = m.byId.get(a.id),
          v = n == null ? NaN : q.tf[n];
        return Number.isFinite(v) && !a.actualFinish && (a.percentComplete || 0) < 100
          ? {
              ...a,
              totalFloatHours: Math.round(v * 100) / 100,
            }
          : a;
      }),
    };
  } catch {}
  xbFillC.set(t, r);
  return r;
}
function runDcma(t, e) {
  t = withFloat(t);
  const n = calendarSummary(t),
    i = n.hoursPerDay,
    o = {
      ...DCMA_DEFAULTS,
      ...(e || {}),
      enabled: {
        ...DCMA_DEFAULTS.enabled,
        ...(e?.enabled || {}),
      },
    },
    r = o.highDurationDays,
    c = o.highFloatDays,
    d = t.activities.filter((G) => !G.summary),
    u = d.filter((G) => G.percentComplete < 100),
    f = d.filter((G) => G.percentComplete >= 100),
    A = t.relationships,
    p = t.dataDate ? new Date(t.dataDate) : null,
    g = new Set(A.map((G) => G.successorId)),
    m = new Set(A.map((G) => G.predecessorId));
  new Set(d.filter((G) => G.milestone).map((G) => G.id));
  const w = (G, Z) => (Z > 0 ? (100 * G) / Z : 0),
    v = (G) => (Math.round(G * 10) / 10).toFixed(1),
    y = [],
    x = (G, Z, le, ye, ae, we, xe, Je, $e, X, He) =>
      y.push({
        no: G,
        name: Z,
        value: we,
        threshold: xe,
        passed: Je,
        count: le,
        total: ye,
        percent: ae,
        weight: $e,
        detail: X,
        failing: He.slice(0, 2e4),
      }),
    k = u.filter((G) => !g.has(G.id) || !m.has(G.id));
  x(
    1,
    "Logic",
    k.length,
    u.length,
    w(k.length, u.length),
    `${k.length} of ${u.length} (${v(w(k.length, u.length))}%)`,
    `<= ${o.logicPct}%`,
    w(k.length, u.length) <= o.logicPct,
    1,
    "Incomplete activities with no predecessor and/or no successor. Open ends float free when the schedule is recalculated.",
    k.map((G) => ({
      id: G.id,
      name: G.name,
      note:
        !g.has(G.id) && !m.has(G.id) ? "no predecessor or successor" : g.has(G.id) ? "no successor" : "no predecessor",
    })),
  );
  const j = A.filter((G) => G.lagHours < 0);
  x(
    2,
    "Leads",
    j.length,
    A.length,
    w(j.length, A.length),
    `${j.length} of ${A.length}`,
    `${o.leadsMax}`,
    j.length <= o.leadsMax,
    1,
    "Negative lag compresses logic and hides true drivers. DCMA expects none.",
    j.map((G) => ({
      id: G.successorId,
      name: `${G.predecessorId} -> ${G.successorId}`,
      note: `${G.type} lead ${v(n.toDays(G.lagHours))} d`,
    })),
  );
  const S = A.filter((G) => G.lagHours > 0);
  x(
    3,
    "Lags",
    S.length,
    A.length,
    w(S.length, A.length),
    `${S.length} of ${A.length} (${v(w(S.length, A.length))}%)`,
    `<= ${o.lagsPct}%`,
    w(S.length, A.length) <= o.lagsPct,
    1,
    "Positive lag substitutes for real activities and obscures scope.",
    S.map((G) => ({
      id: G.successorId,
      name: `${G.predecessorId} -> ${G.successorId}`,
      note: `${G.type} lag ${v(n.toDays(G.lagHours))} d`,
    })),
  );
  const N = A.filter((G) => G.type === "FS").length;
  x(
    4,
    "Relationship types",
    N,
    A.length,
    w(N, A.length),
    `${v(w(N, A.length))}% Finish-to-Start`,
    `>= ${o.fsPct}% FS`,
    w(N, A.length) >= o.fsPct,
    1,
    "FS logic is the clearest to interpret. Heavy SS/FF/SF use can mask the true critical path.",
    A.filter((G) => G.type !== "FS").map((G) => ({
      id: G.successorId,
      name: `${G.predecessorId} -> ${G.successorId}`,
      note: G.type,
    })),
  );
  const D = u.filter((G) => /mandatory|must|CS_MAND|CS_MSO$|CS_MEO$|^[23]$/i.test(G.constraintType || ""));
  x(
    5,
    "Hard constraints",
    D.length,
    u.length,
    w(D.length, u.length),
    `${D.length} of ${u.length} (${v(w(D.length, u.length))}%)`,
    `<= ${o.hardPct}%`,
    w(D.length, u.length) <= o.hardPct,
    1,
    "Mandatory / Must Start On / Must Finish On constraints override logic and can conceal delay.",
    D.map((G) => ({
      id: G.id,
      name: G.name,
      note: G.constraintType,
    })),
  );
  const T = u.filter((G) => G.totalFloatHours != null && n.toDays(G.totalFloatHours) > c),
    I = u.filter((G) => G.totalFloatHours != null).length;
  x(
    6,
    "High float",
    T.length,
    I,
    w(T.length, I),
    `${T.length} of ${I} (${v(w(T.length, I))}%)`,
    `<= ${o.highFloatPct}% over ${c} d`,
    I ? w(T.length, I) <= o.highFloatPct : null,
    1,
    `${t.floatCalculated ? "Float calculated here: the file stores none. " : ""}Total float above ${c} working days usually signals missing logic rather than genuine slack.`,
    T.map((G) => ({
      id: G.id,
      name: G.name,
      note: `${v(n.toDays(G.totalFloatHours || 0))} d float`,
    })),
  );
  const M = u.filter((G) => G.totalFloatHours != null && G.totalFloatHours < 0);
  x(
    7,
    "Negative float",
    M.length,
    I,
    w(M.length, I),
    `${M.length}`,
    `${o.negativeFloatMax}`,
    I ? M.length <= o.negativeFloatMax : null,
    1,
    "Negative float means the schedule cannot meet a date it is constrained to.",
    M.map((G) => ({
      id: G.id,
      name: G.name,
      note: `${v(n.toDays(G.totalFloatHours || 0))} d`,
    })),
  );
  const z = u.filter((G) => !G.milestone && n.toDays(G.durationHours) > r),
    U = u.filter((G) => !G.milestone).length;
  x(
    8,
    "High duration",
    z.length,
    U,
    w(z.length, U),
    `${z.length} of ${U} (${v(w(z.length, U))}%)`,
    `<= ${o.highDurationPct}% over ${r} d`,
    w(z.length, U) <= o.highDurationPct,
    1,
    `Activities longer than ${r} working days are hard to status accurately and should be subdivided.`,
    z.map((G) => ({
      id: G.id,
      name: G.name,
      note: `${v(n.toDays(G.durationHours))} d`,
    })),
  );
  const O = [];
  if (p)
    for (const G of d) {
      const Z = G.start ? new Date(G.start) : null,
        le = G.finish ? new Date(G.finish) : null,
        ye = G.actualStart ? new Date(G.actualStart) : null,
        ae = G.actualFinish ? new Date(G.actualFinish) : null;
      ye && ye > p
        ? O.push({
            id: G.id,
            name: G.name,
            note: "actual start after data date",
          })
        : ae && ae > p
          ? O.push({
              id: G.id,
              name: G.name,
              note: "actual finish after data date",
            })
          : G.percentComplete < 100 && le && le < p && !G.milestone
            ? O.push({
                id: G.id,
                name: G.name,
                note: "forecast finish before data date",
              })
            : G.percentComplete <= 0 &&
              Z &&
              Z < p &&
              O.push({
                id: G.id,
                name: G.name,
                note: "unstarted activity begins before data date",
              });
    }
  x(
    9,
    "Invalid dates",
    O.length,
    d.length,
    w(O.length, d.length),
    `${O.length}`,
    `${o.invalidDatesMax}`,
    p ? O.length <= o.invalidDatesMax : null,
    1,
    "Actuals in the future, or forecast work in the past, break the data-date boundary and corrupt progress reporting.",
    O,
  );
  const re = new Set(t.assignments.map((G) => G.activityId)),
    oe = u.filter((G) => !G.milestone && !re.has(G.id)),
    ie = t.assignments.length > 0;
  x(
    10,
    "Resources",
    oe.length,
    U,
    w(oe.length, U),
    ie ? `${oe.length} of ${U} unresourced` : "no resource loading in file",
    "all tasks resourced",
    ie ? oe.length === 0 : null,
    1,
    "Every remaining task should carry the resources or cost needed to execute it.",
    ie
      ? oe.map((G) => ({
          id: G.id,
          name: G.name,
          note: "no assignment",
        }))
      : [],
  );
  const J0 = d.filter((G) => G.baselineFinish),
    J = p ? J0.filter((G) => new Date(G.baselineFinish) <= p) : J0,
    P = J.filter((G) => {
      const Z = new Date(G.baselineFinish),
        le = G.actualFinish ? new Date(G.actualFinish) : G.finish ? new Date(G.finish) : null;
      return le ? le > Z : false;
    });
  x(
    11,
    "Missed tasks",
    P.length,
    J.length,
    w(P.length, J.length),
    J.length
      ? `${P.length} of ${J.length} (${v(w(P.length, J.length))}%)`
      : J0.length
        ? "nothing due by the data date"
        : "no baseline dates in file",
    `<= ${o.missedPct}%`,
    J.length ? w(P.length, J.length) <= o.missedPct : null,
    1,
    "Activities due by the data date in the baseline that finished late or are still open.",
    P.map((G) => ({
      id: G.id,
      name: G.name,
      note: "finish later than baseline",
    })),
  );
  const Y = u.filter((G) => G.totalFloatHours != null && G.totalFloatHours <= 0).length,
    cpt = criticalPathTest(t);
  x(
    12,
    "Critical path test",
    Y,
    u.length,
    null,
    cpt ? `600 days added to ${cpt.id} moves the finish ${cpt.shift} days` : "could not be run",
    "finish moves with it",
    cpt ? cpt.shift >= 570 : null,
    1,
    "600 working days are added to a critical activity and the programme is recalculated. The finish should move by about the same amount. If it does not, the critical path is broken or held by a constraint.",
    [],
  );
  const L = d.map((G) => (G.finish ? new Date(G.finish) : null)).filter(Boolean),
    V = L.length ? new Date(Math.max(...L.map((G) => +G))) : null;
  let _ = null;
  if (p && V) {
    const G = n.workingDaysBetween(p, V),
      Z = u.reduce(
        (ye, ae) => (ae.totalFloatHours == null ? ye : Math.min(ye, n.toDays(ae.totalFloatHours))),
        Number.POSITIVE_INFINITY,
      ),
      le = Number.isFinite(Z) ? Z : 0;
    G > 0 && (_ = (G + le) / G);
  }
  x(
    13,
    "CPLI",
    0,
    0,
    null,
    _ == null ? "not computable" : _.toFixed(3),
    `>= ${o.cpliMin}`,
    _ == null ? null : _ >= o.cpliMin,
    1,
    "Critical Path Length Index = (critical path length + total float) / critical path length. Below 1.00 means the finish date is being achieved only by consuming float.",
    [],
  );
  let q = null;
  if (J.length && p) {
    const G = J.filter((le) => new Date(le.baselineFinish) <= p).length,
      Z = f.length;
    G > 0 && (q = Z / G);
  }
  x(
    14,
    "BEI",
    0,
    0,
    null,
    q == null ? (J0.length ? "nothing due by the data date" : "no baseline dates in file") : q.toFixed(3),
    `>= ${o.beiMin}`,
    q == null ? null : q >= o.beiMin,
    1,
    "Baseline Execution Index = activities completed / activities that should have been completed by the data date.",
    [],
  );
  for (const G of y) o.enabled[G.no] === false && ((G.passed = null), (G.threshold = `${G.threshold} (excluded)`));
  const $ = y.filter((G) => G.passed !== null),
    ee = $.filter((G) => G.passed).length,
    te = $.length ? Math.round((100 * ee) / $.length) : 0;
  return {
    checks: y,
    score: te,
    passedCount: ee,
    applicable: $.length,
    dataDate: t.dataDate,
    hoursPerDay: i,
  };
}
function dcmaReportPage(t, e, n, i) {
  const o = (d) =>
      String(d ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;"),
    r = (d) =>
      d.failing.length
        ? `<details><summary>${d.failing.length} affected activities</summary><table><tr><th>ID</th><th>Activity</th><th>Finding</th></tr>${d.failing.map((u) => `<tr><td>${o(u.id)}</td><td>${o(u.name)}</td><td>${o(u.note)}</td></tr>`).join("")}</table></details>`
        : "",
    c = e.checks
      .map(
        (d) => `<tr class="${d.passed === null ? "na" : d.passed ? "pass" : "fail"}">
    <td class="n">${d.no}</td><td><b>${o(d.name)}</b><div class="d">${o(d.detail)}</div>${r(d)}</td>
    <td>${o(d.value)}</td><td>${o(d.threshold)}</td><td class="v">${d.passed === null ? "N/A" : d.passed ? "PASS" : "FAIL"}</td></tr>`,
      )
      .join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>DCMA 14-point assessment - ${o(t.projectName)}</title><style>
@page{size:A4;margin:14mm}
body{font-family:Manrope,"Segoe UI",Arial,sans-serif;color:#1a152f;margin:0;padding:26px;font-size:12.5px}
h1{font-size:21px;margin:0 0 4px}.sub{color:#6d6689;font-size:12px;margin:0 0 16px}
.score{display:flex;align-items:center;gap:18px;border:1px solid #e0deeb;border-radius:10px;padding:14px 18px;background:#f9f8fc;margin-bottom:18px}
.score .big{font-size:40px;font-weight:700;color:${e.score >= 80 ? "#15803d" : e.score >= 50 ? "#b45309" : "#b91c1c"}}
table{border-collapse:collapse;width:100%;font-size:11.5px;margin-top:6px}
th,td{border:1px solid #e0deeb;padding:5px 8px;text-align:left;vertical-align:top}
th{background:#f3f1f9}td.n{text-align:center;width:26px}td.v{font-weight:700;text-align:center;width:54px}
tr.pass td.v{color:#15803d}tr.fail td.v{color:#b91c1c}tr.na td.v{color:#6d6689}
.d{color:#6d6689;font-size:10.5px;margin-top:3px}
details{margin-top:6px}summary{cursor:pointer;color:#b45309;font-size:11px}
footer{margin-top:24px;padding-top:10px;border-top:1px solid #e0deeb;color:#6d6689;font-size:10.5px}.credit{margin-top:8px;color:#6d6689;font-size:10.5px}.credit strong{color:#140b2e}
</style></head><body>
<h1>DCMA 14-point schedule assessment</h1>
<p class="sub">${o(t.projectName)} &middot; ${o(n)} &middot; data date ${o(e.dataDate).slice(0, 16).replace("T", " ")} &middot; ${e.hoursPerDay} h/day &middot; generated ${new Date().toISOString().slice(0, 16).replace("T", " ")}${i ? ` &middot; prepared by ${o(i)}` : ""}</p>
<div class="score"><div><div class="big">${e.score}%</div><div class="sub" style="margin:0">health score</div></div>
<div>${e.passedCount} of ${e.applicable} applicable checks passed. Checks marked N/A need data the source file does not contain (baseline dates or resource assignments).</div></div>
<table><tr><th class="n">#</th><th>Check</th><th>Measured</th><th>Threshold</th><th class="v">Result</th></tr>${c}</table>
<footer>Thresholds follow the DCMA 14-point assessment. Durations and float are expressed in working days at ${e.hoursPerDay} h/day using the schedule's own calendar, including its ${(t.calendars.find((d) => d.isDefault) || t.calendars[0])?.exceptionDates?.length || 0} non-working exception dates.</footer>
<p class="sub">Passing every check does not make a programme achievable; failing them makes its forecasts less reliable. Counts use the float and dates stored in the file.</p>
<div class="credit">${brandHtml()}</div>
</body></html>`;
}
export {
  scheduleFacts,
  TARGET_FORMATS,
  conversionReportPage,
  DCMA_DEFAULTS,
  DCMA_CHECKS,
  _m,
  withFloat,
  runDcma,
  dcmaReportPage,
};
