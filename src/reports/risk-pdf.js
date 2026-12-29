import { runDcma } from "../quality/dcma.js";
import { ganttRows } from "../ui/gantt-canvas.jsx";
import { PDF_COLOURS, PdfReport, bN, dl, formatDate, vN } from "./pdf.js";
import { ad } from "../risk/simulate.js";
import { programmeName, revisionOf } from "../core/names.js";
const Fw = [[108, 63, 240], PDF_COLOURS.ink, [10, 148, 168], [194, 120, 3]];
function riskPdf(t) {
  const { schedule: e, sourceName: n, result: i, sections: o, mapping: r } = t,
    c = t.scenarios.length ? t.scenarios : [i],
    d = Math.max(0, c.indexOf(i)),
    u = new PdfReport({
      title: "Schedule risk analysis",
      project: e.projectName,
      subtitle: `${i.scenario.label} · ${i.iterations.toLocaleString()} iterations · data date ${formatDate(i.dataDate)} · ${formatDate(Date.now())}`,
      fileName: n,
      preparedBy: t.preparedBy,
    }),
    f = u.doc;
  if (
    (u.cover(
      programmeName(String(n).replace(/\.[^.]+$/, "")),
      `Schedule risk analysis${revisionOf(String(n).replace(/\.[^.]+$/, "")) ? " · revision " + revisionOf(String(n).replace(/\.[^.]+$/, "")) : ""}`,
      [
        ["Data date", formatDate(i.dataDate)],
        ["Planned finish", formatDate(i.deterministicFinish)],
        ["Activities", String(i.activities)],
        ["Runs", i.iterations.toLocaleString("en-GB")],
        ["Report date", formatDate(Date.now())],
      ],
      {
        v: `${i.deterministicConfidence}%`,
        l: "chance of the planned finish",
      },
    ),
    o.summary)
  ) {
    const A = i.percentiles.P50,
      p = i.percentiles.P80,
      g = i.percentiles.P90;
    (u.h2("Summary"),
      u.kpis([
        {
          label: "Planned finish",
          value: formatDate(i.deterministicFinish),
          note: `${i.deterministicConfidence}% chance`,
        },
        {
          label: "50% date",
          value: formatDate(A.date),
          note: `${dl(A.slipDays)} working days`,
        },
        {
          label: "80% date",
          value: formatDate(p.date),
          note: `${dl(p.slipDays)} working days`,
          accent: true,
        },
        {
          label: "90% date",
          value: formatDate(g.date),
          note: `${dl(g.slipDays)} working days`,
        },
      ]));
    const m = i.criticality
        .slice(0, 3)
        .map((y) => `${y.name} (${y.sensitivity.toFixed(2)})`)
        .join(", "),
      w = i.riskDrivers
        .slice(0, 3)
        .map((y) => `${y.id} ${y.title} (${dl(y.expectedDelayDays)} d)`)
        .join(", "),
      v = [
        `There is about a ${i.deterministicConfidence}% chance of finishing by ${formatDate(i.deterministicFinish)}${i.riskSummary ? `, with ${i.riskSummary.modelled} risk events included` : ""}. To be 80% sure, plan for ${formatDate(p.date)}, ${dl(p.slipDays)} working days.`,
      ];
    (m &&
      v.push(
        `The finish depends most on ${i.criticality
          .slice(0, 3)
          .map((y) => y.name)
          .join(", ")}.`,
      ),
      w && v.push(`Largest risk drivers: ${w} — expected delay each risk adds to the mean finish.`),
      i.costExposure &&
        v.push(
          `Risk cost exposure: mean ${i.costExposure.mean.toLocaleString()}, P80 ${i.costExposure.P80.toLocaleString()} (project currency, risk events only).`,
        ),
      c.length > 1 &&
        v.push(
          `Scenarios compared: ${c.map((y) => `${y.scenario.label} P80 ${formatDate(y.percentiles.P80.date)}`).join("; ")}.`,
        ),
      v.push(
        `Basis: ${i.scenario.label} · ${ad(i.config.distribution)} ${i.config.optimisticPct}/100/${i.config.pessimisticPct}% · correlation ${i.config.correlation} · the deterministic pass reproduces ${i.reconcile.dateMatched}/${i.reconcile.dateCompared} stored dates and ${i.reconcile.floatMatched}/${i.reconcile.floatCompared} float values.`,
      ),
      u.bullets(v));
  }
  if (
    (o.distribution &&
      (u.h2(
        "Completion distribution",
        "Frequency of simulated completion dates (bars, selected scenario) and cumulative probability (S-curves, all scenarios).",
        62,
      ),
      u.distributionChart({
        h: u.bottom - u.y >= 56 && u.bottom - u.y < 70 ? u.bottom - u.y - 14.5 : 56,
        histogram: i.histogram,
        minMs: Math.min(...c.map((A) => A.range.minMs)),
        maxMs: Math.max(...c.map((A) => A.range.maxMs)),
        curves: c.map((A, p) => ({
          points: A.sCurve,
          color: Fw[p % Fw.length],
          dashed: p !== d,
          label: `${A.scenario.label} · P80 ${formatDate(A.percentiles.P80.date)}`,
        })),
        markers: [
          {
            ms: +new Date(i.deterministicFinish),
            label: `CPM ${formatDate(i.deterministicFinish)}`,
            color: PDF_COLOURS.ink,
          },
          {
            ms: +new Date(i.percentiles.P80.date),
            label: `P80 ${formatDate(i.percentiles.P80.date)}`,
            color: PDF_COLOURS.accent,
          },
        ],
      })),
    o.confidence)
  ) {
    u.h2("Confidence table");
    const A = ["P10", "P50", "P70", "P80", "P90", "P95"],
      p = ["Confidence", ...c.flatMap((w) => [w.scenario.label, "Exposure"])],
      g = A.map((w) => [
        w,
        ...c.flatMap((v) => [formatDate(v.percentiles[w].date), `${dl(v.percentiles[w].slipDays)} d`]),
      ]);
    g.push(
      ["Deterministic", ...c.flatMap((w) => [formatDate(w.deterministicFinish), `P${w.deterministicConfidence}`])],
      ["Mean · sd", ...c.flatMap((w) => [formatDate(w.meanFinish), `sd ${w.stdevDays} d`])],
    );
    const m = {};
    (c.forEach((w, v) => {
      m[2 + v * 2] = "right";
    }),
      u.table(p, g, {
        widths: {
          0: 28,
        },
        align: m,
      }));
  }
  if (
    (o.milestones &&
      i.milestones.length &&
      (u.h2(
        "Milestone confidence",
        "Probability = share of iterations in which the milestone finishes on or before its deterministic date.",
      ),
      u.table(
        ["ID", "Milestone", "Deterministic", "P50", "P80", "P90", "P80 slip", "Holds date"],
        i.milestones
          .slice(0, 120)
          .map((A) => [
            A.id,
            A.name,
            formatDate(A.detFinish),
            formatDate(A.finish.P50),
            formatDate(A.finish.P80),
            formatDate(A.finish.P90),
            `${dl(A.slipP80Days)} d`,
            `${A.onTimeProbability}%`,
          ]),
        {
          widths: {
            0: 30,
            2: 24,
            3: 24,
            4: 24,
            5: 24,
            6: 18,
            7: 20,
          },
          align: {
            6: "right",
            7: "center",
          },
          rag: (A, p, g) => (p === 7 ? vN(parseFloat(g)) : null),
        },
      ),
      i.milestones.length > 120 &&
        u.p(`${i.milestones.length - 120} more milestones in the Excel workbook.`, {
          size: 7.5,
          color: PDF_COLOURS.muted,
        })),
    o.sensitivity &&
      (u.h2(
        "Sensitivity tornado",
        "Spearman rank correlation between each activity's sampled duration and the project completion; crit = share of iterations on the critical path.",
        Math.min(20, i.criticality.length) * 5.2 + 4,
      ),
      u.bars(
        i.criticality.slice(0, 20).map((A) => ({
          label: A.name,
          value: A.sensitivity,
          display: `${A.sensitivity.toFixed(3)} · crit ${A.index}%`,
          color: A.sensitivity >= 0 ? PDF_COLOURS.accent : PDF_COLOURS.signal,
        })),
      )),
    o.metrics)
  ) {
    u.h2(
      "Criticality, cruciality and schedule sensitivity index",
      "Cruciality = criticality × |sensitivity|; SSI = sd(activity duration) × criticality ÷ sd(project finish). Top 40 by cruciality; the full table is in the Excel workbook.",
    );
    const A = i.activityStats
      .filter((p) => p.status !== "complete")
      .sort((p, g) => g.cruciality - p.cruciality || Math.abs(g.sensitivity) - Math.abs(p.sensitivity))
      .slice(0, 40);
    u.table(
      ["ID", "Activity", "Duration", "Criticality", "Sensitivity", "Cruciality", "SSI", "P80 finish", "P80 slip"],
      A.map((p) => [
        p.id,
        p.name,
        `${p.baseDays} d`,
        `${p.criticality}%`,
        p.sensitivity.toFixed(3),
        `${p.cruciality}%`,
        p.ssi.toFixed(3),
        formatDate(p.finish.P80),
        `${dl(p.slipP80Days)} d`,
      ]),
      {
        widths: {
          0: 30,
          2: 18,
          3: 20,
          4: 20,
          5: 20,
          6: 16,
          7: 24,
          8: 18,
        },
        align: {
          2: "right",
          3: "right",
          4: "right",
          5: "right",
          6: "right",
          8: "right",
        },
      },
    );
  }
  if (o.drivers)
    if (!i.riskDrivers.length)
      (u.h2("Risk drivers"),
        u.p(
          "No risk register in this scenario. Upload a register and choose “With risk register” to quantify individual risks.",
          {
            color: PDF_COLOURS.muted,
          },
        ));
    else {
      (u.h2(
        "Risk drivers",
        "Expected delay = mean finish with all risks minus mean finish with this risk removed, on identical samples. Delay when it occurs = conditional difference between iterations with and without the risk.",
        Math.min(20, i.riskDrivers.length) * 5.2 + 4,
      ),
        u.bars(
          i.riskDrivers.slice(0, 20).map((p) => ({
            label: `${p.id} ${p.title}`,
            value: p.expectedDelayDays,
            display: `${dl(p.expectedDelayDays)} d expected · P${p.probability}`,
            color: p.type === "threat" ? PDF_COLOURS.accent : PDF_COLOURS.signal,
          })),
        ));
      const A = [
        "ID",
        "Risk",
        "Type",
        "Probability",
        "Occurred",
        "Impact when it occurs",
        "Delay when it occurs",
        "Expected delay",
        "P80 delay",
        "Corr.",
        "Critical when it occurs",
        ...(i.costExposure ? ["Expected cost"] : []),
      ];
      (u.table(
        A,
        i.riskDrivers.map((p) => [
          p.id,
          p.title,
          p.type,
          `${p.probability}%`,
          `${p.occurrences}%`,
          `${p.impactDaysMean} d`,
          `${dl(p.conditionalDelayDays)} d`,
          `${dl(p.expectedDelayDays)} d`,
          `${dl(p.p80DelayDays)} d`,
          p.correlation.toFixed(2),
          `${p.criticalShare}%`,
          ...(i.costExposure ? [p.expectedCost == null ? "—" : p.expectedCost.toLocaleString()] : []),
        ]),
        {
          widths: {
            0: 16,
            2: 16,
          },
          align: {
            3: "right",
            4: "right",
            5: "right",
            6: "right",
            7: "right",
            8: "right",
            9: "right",
            10: "right",
            11: "right",
          },
        },
      ),
        i.riskSummary &&
          u.p(
            `${i.riskSummary.modelled} risks modelled (${i.riskSummary.threats} threats, ${i.riskSummary.opportunities} opportunities); on average ${i.riskSummary.meanOccurrences} occur per iteration adding ${i.riskSummary.meanRiskDelayDays} working days of activity duration.${i.costExposure ? ` Cost exposure: mean ${i.costExposure.mean.toLocaleString()}, P50 ${i.costExposure.P50.toLocaleString()}, P80 ${i.costExposure.P80.toLocaleString()}, P90 ${i.costExposure.P90.toLocaleString()}.` : ""}`,
            {
              size: 7.6,
              color: PDF_COLOURS.muted,
            },
          ));
    }
  if (
    (o.gantt &&
      (u.newPage(),
      u.h2(
        "Risk-adjusted Gantt",
        "Dark bars: deterministic dates. Purple extension: P80 finish of each activity. Vertical lines: data date and P50 / P80 / P90 project completion.",
      ),
      riskGanttPdf(u, e, i)),
    o.register &&
      (r
        ? (u.h2(
            "Risk register as modelled",
            `${r.summary.risksModelled} of ${r.summary.risksTotal} risks modelled · ${r.summary.risksUnmapped} unmapped · ${r.summary.risksExcluded} closed · ${r.summary.uncertaintyActivities} activities with register duration ranges.`,
          ),
          u.table(
            [
              "ID",
              "Risk",
              "Type",
              "Status",
              "P%",
              "Min",
              "Likely",
              "Max",
              "Applies",
              "Mapped to",
              "Post P%",
              "Post min/likely/max",
              "Mitigation",
            ],
            r.risks.map((A) => [
              A.id,
              A.title,
              A.type,
              A.status,
              String(A.probability),
              String(A.impact.min),
              String(A.impact.likely),
              String(A.impact.max),
              A.mode === "each" ? "each" : A.mode === "split" ? "split" : "%",
              `${A.targets.length ? (A.targets.length > 5 ? `${A.targets.slice(0, 5).join(", ")} +${A.targets.length - 5}` : A.targets.join(", ")) : "— not mapped"}${A.unmatched.length ? ` (unknown: ${A.unmatched.join(", ")})` : ""}`,
              A.post ? String(A.post.probability) : "—",
              A.post ? `${A.post.min}/${A.post.likely}/${A.post.max}` : "—",
              A.mitigation,
            ]),
            {
              fontSize: 6.6,
              widths: {
                0: 14,
                2: 15,
                3: 14,
                4: 9,
                5: 9,
                6: 10,
                7: 9,
                8: 11,
                10: 11,
                11: 18,
              },
              align: {
                4: "right",
                5: "right",
                6: "right",
                7: "right",
                10: "right",
              },
            },
          ),
          r.summary.warnings.length &&
            u.p(`Mapping notes: ${r.summary.warnings.slice(0, 12).join(" · ")}`, {
              size: 7,
              color: PDF_COLOURS.amber,
            }))
        : (u.h2("Risk register as modelled"),
          u.p("No risk register loaded.", {
            color: PDF_COLOURS.muted,
          }))),
    o.convergence)
  ) {
    const A = i.convergence,
      p = A[A.length - 1].p80,
      g = A[Math.floor(A.length * 0.75)].p80;
    (u.h2(
      "Convergence",
      `P80 (working hours after the data date) as iterations accumulate; the last quarter of the run moves the P80 by ${Math.round((Math.abs(p - g) / i.hoursPerDay) * 10) / 10} working days.`,
      46,
    ),
      u.lineChart(
        A.map((m) => ({
          x: m.n,
          y: m.p80,
        })),
        {
          xLabel: (m) => `${Math.round(m).toLocaleString()} iterations`,
          yLabel: (m) => `${Math.round(m)} h`,
        },
      ));
  }
  if (o.inputs) {
    const A = e.calendars.find((p) => p.isDefault) || e.calendars[0];
    (u.h2("Inputs and assumptions"),
      u.kv([
        ["Scenario", i.scenario.label],
        [
          "Iterations · sampling",
          `${i.iterations.toLocaleString()} · Latin Hypercube with Iman–Conover rank correlation (global correlation ${i.config.correlation})`,
        ],
        [
          "Duration uncertainty",
          `${ad(i.config.distribution)} ${i.config.optimisticPct} / 100 / ${i.config.pessimisticPct}% of the remaining duration${r && r.summary.uncertaintyActivities ? `; ${r.summary.uncertaintyActivities} activities use ranges from the register` : ""}`,
        ],
        [
          "Risk events",
          i.riskSummary
            ? `${i.riskSummary.modelled} modelled (${i.scenario.mitigation === "post" ? "post" : "pre"}-mitigation values); impacts in working days added to the mapped activities' durations; risks sharing a correlation group occur together`
            : "none (duration uncertainty only)",
        ],
        ["Data date", `${formatDate(i.dataDate)} — remaining work scheduled from here`],
        [
          "Calendar",
          `${A ? `${A.name} · ${A.hoursPerDay} h/day · ${A.exceptions} exception dates` : "default 8 h/day"}; every activity uses its own calendar`,
        ],
        [
          "Scheduling engine",
          `Full forward/backward critical-path pass per iteration with lags on the successor calendar, constraints, deadlines and recorded progress. Deterministic pass reproduces ${i.reconcile.dateMatched} of ${i.reconcile.dateCompared} stored activity dates and ${i.reconcile.floatMatched} of ${i.reconcile.floatCompared} stored total-float values${i.storedFinish ? `; stored project finish ${formatDate(i.storedFinish)}` : ""}.`,
        ],
        [
          "Activities",
          `${i.activities} (${i.complete} complete, ${i.inProgress} in progress)${i.cyclic.length ? ` · cyclic logic on ${i.cyclic.join(", ")}` : ""}`,
        ],
        ["Source", `${n} · ${e.projectName}`],
        [
          "Prepared",
          `${t.preparedBy ? `${t.preparedBy} · ` : ""}${new Date().toLocaleString("en-GB", {
            timeZone: "UTC",
          })} UTC · Xerbrij`,
        ],
      ]));
  }
  if (o.quality) {
    const A = runDcma(e, t.dcmaSettings);
    (u.h2(
      "Schedule quality snapshot",
      `DCMA 14-point assessment of the source schedule: ${A.passedCount} of ${A.applicable} applicable checks passed (${A.score}%).`,
    ),
      Kx(u, A));
  }
  return (
    u.guide({
      intro:
        "A quantitative schedule risk analysis runs the programme's own logic thousands of times with uncertain durations (and, with a register, risk events) to show how likely each finish date is. Everything here is simulated from the file you supplied; nothing is a prediction of what will happen, only of what the model implies.",
      sections: [
        {
          title: "Executive summary",
          text: "Deterministic (CPM) finish against the P50 / P80 / P90 dates and the mean; a short reading of the main drivers.",
        },
        {
          title: "Completion distribution",
          text: "How often each finish date occurred (bars) and the cumulative chance of finishing by a date (S-curve).",
        },
        {
          title: "Confidence table",
          text: "Finish dates at each confidence level and the working-day slip against the deterministic finish.",
        },
        {
          title: "Milestone confidence",
          text: "For each milestone, the P50/P80/P90 dates and the probability of holding its deterministic date.",
        },
        {
          title: "Sensitivity tornado",
          text: "Activities whose duration variation moves the finish most (rank correlation with the finish).",
        },
        {
          title: "Criticality / cruciality / SSI",
          text: "How often an activity was critical, criticality × |sensitivity|, and the schedule sensitivity index.",
        },
        {
          title: "Risk drivers",
          text: "Each register risk's expected and P80 delay, from the finish with the risk removed versus included.",
        },
        {
          title: "Risk-adjusted Gantt",
          text: "Deterministic bars with the P80 extension so the exposure of each activity is visible.",
        },
        {
          title: "Convergence",
          text: "Whether the P80 had settled by the end of the run (more iterations would not move it materially).",
        },
        {
          title: "Inputs and assumptions",
          text: "Iterations, distributions, ranges, correlation, data date and the CPM reconciliation against the source.",
        },
      ],
      terms: [
        ["Deterministic finish", "The finish the programme's own CPM gives with every duration at its planned value."],
        [
          "P50 / P80 / P90",
          "The date by which 50 % / 80 % / 90 % of the simulations finished. P80 is the common planning confidence level.",
        ],
        [
          "Slip (working days)",
          "Difference between a confidence date and the deterministic finish, in working days of the project calendar.",
        ],
        [
          "Deterministic confidence",
          "The share of simulations that finished on or before the deterministic date — how optimistic the plan is.",
        ],
        [
          "Uncertainty range",
          "Optimistic / most likely / pessimistic percentages applied to each remaining duration, sampled with the chosen distribution.",
        ],
        [
          "Risk event",
          "A discrete threat or opportunity with a probability of occurring and a delay range, mapped to activities from the register.",
        ],
        [
          "Correlation",
          "The degree to which durations move together; higher correlation widens the finish distribution.",
        ],
        ["Criticality index", "The percentage of iterations in which the activity sat on the critical path."],
        [
          "Sensitivity",
          "Spearman rank correlation between the activity's sampled duration and the project finish (−1 to 1).",
        ],
        ["Cruciality", "Criticality × |sensitivity|: the activities that are both often critical and influential."],
        ["SSI", "Schedule sensitivity index: criticality × activity standard deviation ÷ project standard deviation."],
        [
          "Expected delay (risk)",
          "Mean finish with every risk included minus mean finish with this one removed, on the same samples.",
        ],
        [
          "Pre / post mitigation",
          "Scenarios with the register's original values versus its post-mitigation probability and impacts.",
        ],
        ["Convergence", "How the P80 moved as iterations accumulated; a flat tail means enough iterations were run."],
      ],
      notes: [
        "Results depend on the ranges and risks entered: a narrow range gives a confident-looking but possibly optimistic curve.",
        "Open ends, circular logic and out-of-sequence progress reduce reliability; counts are listed under Inputs and assumptions.",
        "The simulation uses Xerbrij's own CPM, reconciled against the source dates and float before the run; the reconciliation counts are in the inputs section.",
        "Confidence dates are statements about the model, not guarantees.",
      ],
    }),
    u.finish()
  );
}
function Kx(t, e) {
  t.table(
    ["#", "Check", "Measured", "Threshold", "Result"],
    e.checks.map((n) => [
      String(n.no),
      n.name,
      n.value,
      n.threshold,
      n.passed === null ? "N/A" : n.passed ? "PASS" : "FAIL",
    ]),
    {
      widths: {
        0: 8,
        1: 40,
        4: 18,
      },
      align: {
        4: "center",
      },
      rag: (n, i, o) => (i === 4 ? bN(o) : null),
    },
  );
}
function riskGanttPdf(t, e, n) {
  const i = t.doc,
    o = new Map(n.activityStats.map((T) => [T.id, T]));
  let r = ganttRows(e);
  const c = 900;
  if (r.length > c) {
    const T = r.filter((I) => I.summary || I.milestone || (o.get(I.id)?.criticality || 0) >= 20);
    r = T.length > c ? T.slice(0, c) : T;
  }
  const d = r.filter((T) => !isNaN(T.start));
  if (!d.length) {
    t.p("No dated activities to draw.", {
      color: PDF_COLOURS.muted,
    });
    return;
  }
  const u = [+new Date(n.percentiles.P50.date), +new Date(n.percentiles.P80.date), +new Date(n.percentiles.P90.date)],
    f = +new Date(n.dataDate),
    A = Math.min(...d.map((T) => T.start), f) - 864e5 * 7,
    p = Math.max(...d.map((T) => T.finish), ...u, ...n.activityStats.map((T) => +new Date(T.finish.P80))) + 864e5 * 14,
    g = t.m.l + 72,
    m = t.W - t.m.r,
    w = Math.max(1, p - A),
    v = (T) => g + ((T - A) / w) * (m - g),
    y = 3.9,
    x = 7,
    k = w / (864e5 * 30.4),
    j = k > 72 ? 6 : k > 30 ? 3 : 1,
    S = () => {
      const T = t.y;
      (i.setFillColor(...PDF_COLOURS.paper), i.rect(t.m.l, T, t.innerW, x, "F"));
      const I = new Date(Date.UTC(new Date(A).getUTCFullYear(), new Date(A).getUTCMonth(), 1));
      for (t.font("normal", 5.6, PDF_COLOURS.muted); +I < p;) {
        const M = v(+I);
        if (M >= g) {
          (i.setDrawColor(...PDF_COLOURS.line), i.setLineWidth(0.15), i.line(M, T + x, M, t.bottom));
          const z =
            j === 1
              ? I.toLocaleString("en-GB", {
                  month: "short",
                  year: "2-digit",
                  timeZone: "UTC",
                })
              : j === 3
                ? `Q${Math.floor(I.getUTCMonth() / 3) + 1} ${String(I.getUTCFullYear()).slice(2)}`
                : `${I.toLocaleString("en-GB", {
                    month: "short",
                    timeZone: "UTC",
                  })} ${I.getUTCFullYear()}`;
          i.text(z, M + 0.6, T + 4.6);
        }
        I.setUTCMonth(I.getUTCMonth() + j);
      }
      (t.font("bold", 6, PDF_COLOURS.ink), i.text("Activity", t.m.l + 1, T + 4.6), (t.y += x + 1));
    },
    N = () => {
      const T = t.y - 1;
      (i.setLineDashPattern([1, 0.8], 0),
        i.setDrawColor(...PDF_COLOURS.ink),
        i.setLineWidth(0.3),
        i.line(v(f), T, v(f), t.bottom),
        i.setLineDashPattern([], 0),
        [
          ["P50", u[0], PDF_COLOURS.muted],
          ["P80", u[1], PDF_COLOURS.accent],
          ["P90", u[2], PDF_COLOURS.red],
        ].forEach(([I, M, z], U) => {
          (i.setDrawColor(...z),
            i.setLineWidth(0.35),
            i.line(v(M), T, v(M), t.bottom),
            t.font("bold", 5.6, z),
            i.text(`${I} ${formatDate(M)}`, v(M) + 0.8, T + 3 + U * 3));
        }));
    },
    D = () => {
      (S(), N());
    };
  (t.ensure(x + y * 6), D());
  for (const T of r) {
    t.y + y > t.bottom && (t.newPage(), (t.y = t.m.t), D());
    const I = t.y,
      M = o.get(T.id);
    if (
      (t.font(T.summary ? "bold" : "normal", 5.4, T.summary ? PDF_COLOURS.ink : [57, 50, 86]),
      i.text(
        i.splitTextToSize(T.summary ? T.name : `${T.id}  ${T.name}`, 70 - T.level * 2.2)[0] || "",
        t.m.l + 1 + T.level * 2.2,
        I + 2.8,
      ),
      !isNaN(T.start))
    )
      if (T.summary)
        (i.setFillColor(...PDF_COLOURS.ink),
          i.rect(v(T.start), I + 1.2, Math.max(0.5, v(T.finish) - v(T.start)), 1.2, "F"));
      else if (T.milestone) {
        const z = v(T.finish),
          U = I + 1.9;
        if (
          (i.setFillColor(...(T.critical ? PDF_COLOURS.critical : PDF_COLOURS.ink)),
          i.triangle(z - 1.2, U, z, U - 1.3, z + 1.2, U, "F"),
          i.triangle(z - 1.2, U, z, U + 1.3, z + 1.2, U, "F"),
          M)
        ) {
          const O = v(+new Date(M.finish.P80));
          O > z + 0.3 &&
            (i.setDrawColor(...PDF_COLOURS.accent),
            i.setLineWidth(0.4),
            i.setLineDashPattern([0.6, 0.6], 0),
            i.line(z, U, O, U),
            i.setLineDashPattern([], 0));
        }
      } else {
        const z = v(T.start),
          U = v(T.finish);
        if (M) {
          const O = v(+new Date(M.finish.P80));
          O > U && (i.setFillColor(245, 168, 148), i.rect(U, I + 1, O - U, 2, "F"));
        }
        (i.setFillColor(...(T.critical ? PDF_COLOURS.critical : PDF_COLOURS.navy2)),
          i.rect(z, I + 1, Math.max(0.5, U - z), 2, "F"),
          T.pct > 0 &&
            (i.setFillColor(...PDF_COLOURS.ink),
            i.rect(z, I + 1, Math.max(0, (U - z) * Math.min(1, T.pct / 100)), 2, "F")));
      }
    t.y += y;
  }
  t.y = t.bottom + 1;
}
export { riskPdf };
