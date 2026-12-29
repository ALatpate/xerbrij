import {
  Er,
  Ks,
  Om,
  Ws,
  Yn,
  boldCell,
  bs,
  guideSheet,
  headerCell,
  ir,
  pl,
  subtitleCell,
  titleCell,
  writeXlsx,
  y1,
  yn,
} from "./xlsx.js";
import { ad } from "../risk/simulate.js";
import { qualityWorkbook } from "./quality-xlsx.js";
import { reportCredit, sheetHeader } from "../app/brand.js";
const rI = (t) => (t ? t.slice(0, 10) : "");
function riskWorkbook(t, e, n) {
  const i = [],
    o = e.hoursPerDay,
    r = n.scenarios.length ? n.scenarios : [e],
    c = [
      ["Confidence levels", "Confidence", "P10–P95 completion dates and exposure against the deterministic finish"],
      [
        "Milestone confidence",
        "Milestones",
        "Every milestone with its P50/P80/P90 finish and probability of holding its date",
      ],
      [
        "Activity P-dates",
        "Activities",
        "Deterministic vs probabilistic start/finish for every activity, slip, criticality, sensitivity, cruciality, SSI",
      ],
      ["Sensitivity (tornado)", "Sensitivity", "Activities ranked by their influence on the completion date"],
      [
        "Risk drivers",
        "Risk drivers",
        "Each modelled risk: occurrence, delay it causes, correlation with the finish, cost exposure",
      ],
      [
        "Risk register as modelled",
        "Risk register",
        "Rows loaded from the register, their mapping to activities and unmatched IDs",
      ],
      ["Completion distribution", "Distribution", "Histogram bins and cumulative S-curve points"],
      ["Convergence", "Convergence", "P80 against iteration count"],
      [
        "Inputs & assumptions",
        "Inputs",
        "Simulation settings, calendar, data date and the CPM reconciliation against the source",
      ],
    ];
  n.includeQuality &&
    c.push(["Schedule quality", "Quality dashboard", "DCMA-style checks with one drill-down sheet per check"]);
  const d = (N, D, T = "") => [
      ir(N),
      typeof D == "string" || typeof D == "number" ? pl(D) : D,
      {
        v: T,
        s: "muted",
      },
    ],
    u = [
      [titleCell("Quantitative schedule risk analysis")],
      [
        subtitleCell(
          `${t.projectName} · ${n.sourceName} · ${e.scenario.label}${n.preparedBy ? ` · Prepared by ${n.preparedBy}` : ""} · ${reportCredit()}`,
        ),
      ],
      [],
      [headerCell("Key result"), headerCell("Value"), headerCell("Note")],
      d(
        "Deterministic finish (CPM)",
        Yn(e.deterministicFinish),
        e.storedFinish ? `stored project finish ${rI(e.storedFinish)}` : "",
      ),
      d(
        "P50 finish",
        Yn(e.percentiles.P50.date),
        `${e.percentiles.P50.slipDays >= 0 ? "+" : ""}${e.percentiles.P50.slipDays} working days`,
      ),
      d(
        "P80 finish",
        Yn(e.percentiles.P80.date),
        `${e.percentiles.P80.slipDays >= 0 ? "+" : ""}${e.percentiles.P80.slipDays} working days`,
      ),
      d(
        "P90 finish",
        Yn(e.percentiles.P90.date),
        `${e.percentiles.P90.slipDays >= 0 ? "+" : ""}${e.percentiles.P90.slipDays} working days`,
      ),
      d("Mean finish", Yn(e.meanFinish), `standard deviation ${e.stdevDays} working days`),
      d(
        "Confidence of the deterministic date",
        {
          v: e.deterministicConfidence / 100,
          s: "pct",
        },
        "share of iterations finishing on or before the CPM finish",
      ),
      d(
        "Iterations",
        Ws(e.iterations),
        `${e.config.distribution === "pert" ? "PERT" : ad(e.config.distribution)} · ${e.config.optimisticPct}/100/${e.config.pessimisticPct}% · correlation ${e.config.correlation}`,
      ),
      d(
        "Data date",
        Yn(e.dataDate),
        `${e.activities} activities (${e.complete} complete, ${e.inProgress} in progress)`,
      ),
      d(
        "CPM reconciliation",
        `${e.reconcile.dateMatched}/${e.reconcile.dateCompared} dates · ${e.reconcile.floatMatched}/${e.reconcile.floatCompared} float`,
        "deterministic pass vs values stored in the source",
      ),
    ];
  if (
    (e.riskSummary &&
      u.push(
        d(
          "Risks modelled",
          Ws(e.riskSummary.modelled),
          `${e.riskSummary.threats} threats, ${e.riskSummary.opportunities} opportunities · ${e.riskSummary.meanOccurrences} occur per iteration on average`,
        ),
      ),
    e.costExposure &&
      u.push(
        d(
          "Risk cost exposure (P80)",
          Ws(e.costExposure.P80),
          `mean ${e.costExposure.mean} · P50 ${e.costExposure.P50} · P90 ${e.costExposure.P90} (project currency)`,
        ),
      ),
    r.length > 1)
  ) {
    u.push(
      [],
      [
        headerCell("Scenario"),
        headerCell("P50"),
        headerCell("P80"),
        headerCell("P90"),
        headerCell("P80 exposure (d)"),
        headerCell("Mean (d sd)"),
        headerCell("Deterministic confidence"),
      ],
    );
    for (const N of r)
      u.push([
        N.scenario.label,
        Yn(N.percentiles.P50.date),
        Yn(N.percentiles.P80.date),
        Yn(N.percentiles.P90.date),
        yn(N.percentiles.P80.slipDays),
        yn(N.stdevDays),
        {
          v: N.deterministicConfidence / 100,
          s: "pct",
        },
      ]);
  }
  u.push([], [headerCell("Section"), headerCell("Sheet"), headerCell("Contents")]);
  for (const [N, D, T] of c) u.push([N, y1("Open →", D), T]);
  (u.push(
    [],
    [
      boldCell("Method"),
      "Latin Hypercube sampling with Iman–Conover rank correlation over the schedule's own network: each iteration samples activity durations (and risk events when a register is used), then runs a full forward/backward critical-path pass with the schedule's calendars, lags, constraints, progress and data date. Risk drivers are measured by removing each risk on identical samples.",
    ],
  ),
    i.push({
      name: "Dashboard",
      rows: u,
      widths: [38, 28, 90],
      freeze: 3,
      tabColor: "140B2E",
      zoom: 110,
      bodyFrom: 4,
    }));
  const f = [
    [titleCell("Confidence levels")],
    [subtitleCell(`${e.scenario.label} · ${reportCredit()}`)],
    [
      headerCell("Confidence"),
      headerCell("Finish date"),
      headerCell("Exposure vs deterministic (d)"),
      headerCell("Working hours after data date"),
    ],
  ];
  for (const N of ["P10", "P50", "P70", "P80", "P90", "P95"]) {
    const D = e.percentiles[N];
    f.push([N, Yn(D.date), yn(D.slipDays), yn(D.hours)]);
  }
  if (
    (f.push(
      [],
      [boldCell("Deterministic"), Yn(e.deterministicFinish), yn(0), yn(e.deterministicHours)],
      [boldCell("Mean"), Yn(e.meanFinish), yn((e.meanHours - e.deterministicHours) / o), yn(e.meanHours)],
      [
        boldCell("Minimum"),
        Yn(new Date(e.range.minMs).toISOString()),
        yn((e.minHours - e.deterministicHours) / o),
        yn(e.minHours),
      ],
      [
        boldCell("Maximum"),
        Yn(new Date(e.range.maxMs).toISOString()),
        yn((e.maxHours - e.deterministicHours) / o),
        yn(e.maxHours),
      ],
    ),
    r.length > 1)
  ) {
    f.push(
      [],
      [
        headerCell("Scenario"),
        headerCell("P10"),
        headerCell("P50"),
        headerCell("P70"),
        headerCell("P80"),
        headerCell("P90"),
        headerCell("P95"),
      ],
    );
    for (const N of r)
      f.push([N.scenario.label, ...["P10", "P50", "P70", "P80", "P90", "P95"].map((D) => Yn(N.percentiles[D].date))]);
  }
  i.push({
    name: "Confidence",
    rows: f,
    widths: [34, 14, 26, 26, 14, 14, 14],
    freeze: 3,
  });
  const A = [
    [titleCell("Milestone confidence")],
    [
      subtitleCell(
        `${e.milestones.length} milestones · probability = share of iterations finishing on or before the deterministic date · ${reportCredit()}`,
      ),
    ],
    [
      headerCell("Milestone ID"),
      headerCell("Name"),
      headerCell("Status"),
      headerCell("Deterministic"),
      headerCell("P10"),
      headerCell("P50"),
      headerCell("P80"),
      headerCell("P90"),
      headerCell("Mean"),
      headerCell("P50 slip (d)"),
      headerCell("P80 slip (d)"),
      headerCell("Holds date"),
      headerCell("Criticality"),
      headerCell("Risks mapped"),
    ],
  ];
  for (const N of e.milestones)
    A.push([
      N.id,
      N.name,
      N.status,
      Yn(N.detFinish),
      Yn(N.finish.P10),
      Yn(N.finish.P50),
      Yn(N.finish.P80),
      Yn(N.finish.P90),
      Yn(N.meanFinish),
      yn(N.slipP50Days),
      yn(N.slipP80Days),
      Ks(`${N.onTimeProbability}%`, N.onTimeProbability >= 80 ? "good" : N.onTimeProbability >= 50 ? "warn" : "bad"),
      Er(N.criticality),
      N.risks.join(", "),
    ]);
  i.push({
    name: "Milestones",
    rows: A,
    widths: [12, 44, 12, 13, 12, 12, 12, 12, 12, 11, 11, 11, 11, 20],
    freeze: 3,
    autoFilter: true,
  });
  const p = [
    [titleCell("Activity P-dates and metrics")],
    [
      subtitleCell(
        `Every activity: deterministic CPM dates vs probabilistic percentiles · slip = P-finish minus deterministic finish in working days · ${reportCredit()}`,
      ),
    ],
    [
      headerCell("Activity ID"),
      headerCell("Name"),
      headerCell("Status"),
      headerCell("Milestone"),
      headerCell("Duration (d)"),
      headerCell("Det. start"),
      headerCell("Det. finish"),
      headerCell("P10 start"),
      headerCell("P50 start"),
      headerCell("P80 start"),
      headerCell("P90 start"),
      headerCell("P10 finish"),
      headerCell("P50 finish"),
      headerCell("P80 finish"),
      headerCell("P90 finish"),
      headerCell("Mean finish"),
      headerCell("P50 slip (d)"),
      headerCell("P80 slip (d)"),
      headerCell("Holds date"),
      headerCell("Criticality"),
      headerCell("Sensitivity (Spearman)"),
      headerCell("Cruciality"),
      headerCell("SSI"),
      headerCell("Optimistic %"),
      headerCell("Likely %"),
      headerCell("Pessimistic %"),
      headerCell("Distribution"),
      headerCell("Range source"),
      headerCell("Risks mapped"),
    ],
  ];
  for (const N of e.activityStats)
    p.push([
      N.id,
      N.name,
      N.status,
      N.milestone ? "Yes" : "",
      yn(N.baseDays),
      Yn(N.detStart),
      Yn(N.detFinish),
      Yn(N.start.P10),
      Yn(N.start.P50),
      Yn(N.start.P80),
      Yn(N.start.P90),
      Yn(N.finish.P10),
      Yn(N.finish.P50),
      Yn(N.finish.P80),
      Yn(N.finish.P90),
      Yn(N.meanFinish),
      yn(N.slipP50Days),
      yn(N.slipP80Days),
      Er(N.onTimeProbability),
      Er(N.criticality),
      bs(N.sensitivity),
      Er(N.cruciality),
      bs(N.ssi),
      Ws(N.uncertainty.optimistic),
      Ws(N.uncertainty.likely),
      Ws(N.uncertainty.pessimistic),
      ad(N.uncertainty.distribution),
      N.uncertainty.source,
      N.risks.join(", "),
    ]);
  i.push({
    name: "Activities",
    rows: p,
    widths: [
      12, 44, 12, 9, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 11, 11, 10, 11, 12, 11, 9, 11, 9, 12, 12, 14, 20,
    ],
    freeze: 3,
    autoFilter: true,
  });
  const g = [
    [titleCell("Sensitivity - what drives the finish date")],
    [
      subtitleCell(
        "Spearman rank correlation between each activity's sampled duration and the project finish; criticality = share of iterations on the critical path; cruciality = criticality × |sensitivity|; SSI = schedule sensitivity index (σ activity × criticality / σ project)",
      ),
    ],
    [
      headerCell("Rank"),
      headerCell("Activity ID"),
      headerCell("Name"),
      headerCell("Sensitivity"),
      headerCell("Criticality"),
      headerCell("Cruciality"),
      headerCell("SSI"),
      headerCell("Duration (d)"),
      headerCell("P80 slip (d)"),
      headerCell("Risks mapped"),
    ],
  ];
  (e.activityStats
    .filter((N) => N.status !== "complete")
    .sort((N, D) => Math.abs(D.sensitivity) - Math.abs(N.sensitivity) || D.criticality - N.criticality)
    .slice(0, 60)
    .forEach((N, D) =>
      g.push([
        Ws(D + 1),
        N.id,
        N.name,
        bs(N.sensitivity),
        Er(N.criticality),
        Er(N.cruciality),
        bs(N.ssi),
        yn(N.baseDays),
        yn(N.slipP80Days),
        N.risks.join(", "),
      ]),
    ),
    i.push({
      name: "Sensitivity",
      rows: g,
      widths: [7, 12, 44, 12, 12, 12, 9, 12, 12, 20],
      freeze: 3,
      autoFilter: true,
    }));
  const w = [
    [titleCell("Risk drivers")],
    [
      subtitleCell(
        e.riskDrivers.length
          ? `${e.scenario.label} · expected delay = mean finish with all risks minus mean finish with this risk removed, on identical samples · ${reportCredit()}`
          : "No risk register in this scenario",
      ),
    ],
    [
      headerCell("Rank"),
      headerCell("Risk ID"),
      headerCell("Title"),
      headerCell("Type"),
      headerCell("Status"),
      headerCell("Probability"),
      headerCell("Occurred in"),
      headerCell("Activities"),
      headerCell("Mean impact when it occurs (d)"),
      headerCell("Delay when it occurs (d)"),
      headerCell("Expected delay (d)"),
      headerCell("P80 delay (d)"),
      headerCell("Correlation with finish"),
      headerCell("On critical path when it occurs"),
      headerCell("Expected cost"),
      headerCell("Cost P80"),
      headerCell("Mitigation"),
    ],
  ];
  (e.riskDrivers.forEach((N, D) =>
    w.push([
      Ws(D + 1),
      N.id,
      N.title,
      N.type,
      N.status,
      Er(N.probability),
      Er(N.occurrences),
      Ws(N.targets),
      yn(N.impactDaysMean),
      yn(N.conditionalDelayDays),
      yn(N.expectedDelayDays),
      yn(N.p80DelayDays),
      bs(N.correlation),
      Er(N.criticalShare),
      N.expectedCost == null ? "" : Ws(N.expectedCost),
      N.costP80 == null ? "" : Ws(N.costP80),
      N.mitigation,
    ]),
  ),
    i.push({
      name: "Risk drivers",
      rows: w,
      widths: [7, 10, 40, 12, 10, 11, 11, 10, 14, 14, 13, 12, 13, 14, 13, 11, 40],
      freeze: 3,
      autoFilter: true,
    }));
  const v = [
    [titleCell("Risk register as modelled")],
    [
      subtitleCell(
        n.mapping
          ? `${n.mapping.summary.risksModelled} of ${n.mapping.summary.risksTotal} risks modelled · ${n.mapping.summary.risksUnmapped} unmapped · ${n.mapping.summary.risksExcluded} closed · ${n.mapping.summary.uncertaintyActivities} activities with register duration ranges`
          : "No risk register loaded",
      ),
    ],
    [
      headerCell("Risk ID"),
      headerCell("Title"),
      headerCell("Type"),
      headerCell("Category"),
      headerCell("Owner"),
      headerCell("Status"),
      headerCell("Probability %"),
      headerCell("Impact min (d)"),
      headerCell("Impact likely (d)"),
      headerCell("Impact max (d)"),
      headerCell("Distribution"),
      headerCell("Applies as"),
      headerCell("Mapped activities"),
      headerCell("Matched by"),
      headerCell("Unmatched IDs"),
      headerCell("Post-mit. probability %"),
      headerCell("Post-mit. min"),
      headerCell("Post-mit. likely"),
      headerCell("Post-mit. max"),
      headerCell("Mitigation action"),
      headerCell("Cost min"),
      headerCell("Cost likely"),
      headerCell("Cost max"),
      headerCell("Correlation group"),
      headerCell("Modelled"),
    ],
  ];
  for (const N of n.mapping?.risks || [])
    v.push([
      N.id,
      N.title,
      N.type,
      N.category,
      N.owner,
      N.status,
      Ws(N.probability),
      yn(N.impact.min),
      yn(N.impact.likely),
      yn(N.impact.max),
      ad(N.distribution),
      N.mode === "each" ? "Delay - each" : N.mode === "split" ? "Delay - split" : "Duration %",
      N.targets.join(", "),
      N.matchedBy,
      N.unmatched.join(", "),
      N.post ? Ws(N.post.probability) : "",
      N.post ? yn(N.post.min) : "",
      N.post ? yn(N.post.likely) : "",
      N.post ? yn(N.post.max) : "",
      N.mitigation,
      N.cost ? Ws(N.cost.min) : "",
      N.cost ? Ws(N.cost.likely) : "",
      N.cost ? Ws(N.cost.max) : "",
      N.group,
      N.targets.length && !/closed/i.test(N.status) ? Ks("Yes", "good") : Ks("No", "bad"),
    ]);
  if (n.mapping?.summary.warnings.length) {
    v.push([], [boldCell("Mapping warnings")]);
    for (const N of n.mapping.summary.warnings) v.push([N]);
  }
  i.push({
    name: "Risk register",
    rows: v,
    widths: [10, 36, 12, 14, 14, 10, 11, 11, 11, 11, 12, 14, 40, 30, 20, 12, 10, 10, 10, 40, 10, 10, 10, 14, 10],
    freeze: 3,
    autoFilter: true,
  });
  const y = [
    [titleCell("Completion distribution")],
    [subtitleCell(`${e.iterations} iterations · ${reportCredit()}`)],
    [
      headerCell("Bin finish date"),
      headerCell("Iterations"),
      headerCell("Cumulative %"),
      "",
      headerCell("Cumulative %"),
      headerCell("Finish date (S-curve)"),
    ],
  ];
  let x = 0;
  const k = Math.max(e.histogram.length, e.sCurve.length);
  for (let N = 0; N < k; N++) {
    const D = e.histogram[N],
      T = e.sCurve[N];
    (D && (x += D.count),
      y.push([
        D ? Yn(new Date(D.dateMs).toISOString()) : "",
        D ? Ws(D.count) : "",
        D
          ? {
              v: x / e.iterations,
              s: "pct1",
            }
          : "",
        "",
        T
          ? {
              v: T.p / 100,
              s: "pct",
            }
          : "",
        T ? Yn(new Date(T.dateMs).toISOString()) : "",
      ]));
  }
  (i.push({
    name: "Distribution",
    rows: y,
    widths: [16, 12, 14, 4, 14, 20],
    freeze: 3,
  }),
    i.push({
      name: "Convergence",
      rows: [
        [titleCell("Convergence of the P80")],
        [
          subtitleCell(
            "P80 finish (working hours after the data date) as iterations accumulate; a flat tail means the run has converged",
          ),
        ],
        [headerCell("Iterations"), headerCell("P80 (h)"), headerCell("P80 exposure (d)")],
        ...e.convergence.map((N) => [Ws(N.n), yn(N.p80), yn((N.p80 - e.deterministicHours) / o)]),
      ],
      widths: [12, 12, 18],
      freeze: 3,
    }));
  const j = t.calendars.find((N) => N.isDefault) || t.calendars[0],
    S = [
      [titleCell("Inputs and assumptions")],
      [subtitleCell(reportCredit())],
      [headerCell("Setting"), headerCell("Value")],
      ["Scenario", e.scenario.label],
      [
        "Analysis basis",
        e.scenario.basis === "register" ? "Risk register (duration ranges + risk events)" : "Duration uncertainty only",
      ],
      [
        "Mitigation",
        e.scenario.basis === "register"
          ? e.scenario.mitigation === "post"
            ? "Post-mitigation values"
            : "Pre-mitigation values"
          : "n/a",
      ],
      ["Iterations", Ws(e.iterations)],
      ["Sampling", "Latin Hypercube with Iman–Conover rank correlation"],
      ["Global correlation", bs(e.config.correlation)],
      ["Default distribution", ad(e.config.distribution)],
      ["Default range (% of duration)", `${e.config.optimisticPct} / 100 / ${e.config.pessimisticPct}`],
      ["Random seed", Ws(e.config.seed)],
      ["Data date", Om(e.dataDate)],
      [
        "Project calendar",
        j ? `${j.name} · ${j.hoursPerDay} h/day · ${j.exceptions} exception dates` : "default 8 h/day",
      ],
      ["Activities simulated", `${e.activities} (${e.complete} complete, ${e.inProgress} in progress)`],
      [
        "Progress handling",
        "Complete activities fixed at actuals; in-progress activities resume at the data date with their remaining duration (sampled); unstarted activities sampled on full duration",
      ],
      [
        "Scheduling",
        "Forward and backward critical-path pass each iteration with the schedule's own calendars (including exception dates), lag hours on the successor calendar, constraints and deadlines",
      ],
      [
        "CPM reconciliation",
        `${e.reconcile.dateMatched} of ${e.reconcile.dateCompared} stored activity dates and ${e.reconcile.floatMatched} of ${e.reconcile.floatCompared} stored total-float values reproduced by the deterministic pass`,
      ],
      ["Stored project finish", e.storedFinish ? Yn(e.storedFinish) : "n/a"],
      ["Cyclic logic", e.cyclic.length ? e.cyclic.join(", ") : "none"],
      ["Per-activity sample stride", Ws(e.sampleStride)],
      ["Prepared by", n.preparedBy || "—"],
      ["Generated", Om(new Date().toISOString())],
    ];
  i.push({
    name: "Inputs",
    rows: S,
    widths: [30, 110],
    freeze: 3,
  });
  for (const N of i) {
    const D = N.rows[0]?.[0],
      T = N.rows[1]?.[0],
      I = D && typeof D == "object" && D.s === "title" ? String(D.v) : null;
    if (I == null) continue;
    const M = T && typeof T == "object" && T.s === "subtitle" ? String(T.v) : "",
      z = sheetHeader(I.toUpperCase(), M);
    (N.rows.splice(0, 2, ...z.rows),
      (N.images = z.images),
      (N.merges = [...(N.merges || []), ...z.merges]),
      (N.rowHeights = {
        ...z.rowHeights,
        3: 26,
        ...(N.rowHeights || {}),
      }),
      N.widths && N.widths[0] < 18 && (N.widths[0] = 18));
  }
  return (
    n.includeQuality &&
      i.push(
        ...qualityWorkbook(t, n.sourceName, {
          settings: n.dcmaSettings,
          preparedBy: n.preparedBy,
        }),
      ),
    i.push(
      guideSheet({
        intro:
          "A quantitative schedule risk analysis runs the programme's own logic thousands of times with uncertain durations and risk events, to show how likely each finish date is. Results describe the model, not a guarantee.",
        sections: [
          ["Dashboard", "Key results and links to every sheet"],
          ["Confidence", "P10–P95 completion dates and slips against the deterministic finish"],
          ["Milestones", "P50/P80/P90 per milestone and the probability of holding its date"],
          [
            "Activities",
            "Deterministic vs probabilistic dates per activity, slip, criticality, sensitivity, cruciality, SSI",
          ],
          ["Sensitivity", "Activities ranked by their influence on the finish"],
          ["Risk drivers", "Each modelled risk: occurrence, delay, correlation, cost exposure"],
          ["Risk register", "Rows loaded from the register and how they mapped to activities"],
          ["Distribution", "Histogram bins and S-curve points"],
          ["Convergence", "P80 against iteration count"],
          ["Inputs", "Simulation settings, calendar, data date and CPM reconciliation"],
          ["Quality dashboard", "DCMA checks with one drill-down sheet per check (when included)"],
        ],
        terms: [
          ["Deterministic finish", "The CPM finish with every duration at its planned value"],
          ["P50 / P80 / P90", "The date by which 50 % / 80 % / 90 % of simulations finished"],
          ["Slip (working days)", "Confidence date minus deterministic finish, in working days"],
          ["Deterministic confidence", "Share of simulations finishing on or before the deterministic date"],
          ["Criticality index", "Percentage of iterations in which the activity was on the critical path"],
          ["Sensitivity", "Spearman rank correlation between the activity's duration and the finish"],
          ["Cruciality", "Criticality × |sensitivity|"],
          ["SSI", "Schedule sensitivity index: criticality × activity sd ÷ project sd"],
          ["Expected delay (risk)", "Mean finish with all risks minus mean finish with this risk removed"],
          ["Pre / post mitigation", "Register values as entered versus after the mitigation columns"],
        ],
        notes: [
          "A narrow uncertainty range gives a confident-looking but possibly optimistic curve.",
          "Open ends, circular logic and out-of-sequence progress reduce reliability; see the Inputs sheet.",
          "Confidence dates are statements about the model, not predictions.",
        ],
      }),
    ),
    writeXlsx(i, {
      title: `QSRA - ${t.projectName}`,
    })
  );
}
export { riskWorkbook };
