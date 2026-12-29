import { runDcma } from "../quality/dcma.js";
import { ganttRows } from "../ui/gantt-canvas.jsx";
import { ad } from "../risk/simulate.js";
import { HTML_COLOURS, brandHtml, reportCredit } from "../app/brand.js";
const tI = {
    summary: true,
    distribution: true,
    confidence: true,
    milestones: true,
    sensitivity: true,
    metrics: true,
    drivers: true,
    gantt: true,
    register: true,
    convergence: false,
    inputs: true,
    quality: false,
  },
  nI = [
    ["summary", "Executive summary", "Key dates, exposure and the headline findings"],
    ["distribution", "Completion distribution", "Histogram and S-curve (all scenarios overlaid)"],
    ["confidence", "Confidence table", "P10–P95 dates with exposure against the deterministic finish"],
    ["milestones", "Milestone confidence", "P50/P80/P90 per milestone and probability of holding the date"],
    ["sensitivity", "Sensitivity tornado", "Activities ranked by their influence on completion"],
    ["metrics", "Criticality, cruciality & SSI", "Activity metrics table (top 40)"],
    ["drivers", "Risk drivers", "Which risks move the finish date, and by how much"],
    ["gantt", "Risk-adjusted Gantt", "Deterministic bars with P80 finish and P50/P80/P90 completion lines"],
    ["register", "Risk register as modelled", "Risks, mapping and mitigation values used"],
    ["convergence", "Convergence", "P80 stability against iteration count"],
    ["inputs", "Inputs & assumptions", "Method, settings, calendar, CPM reconciliation"],
    ["quality", "Schedule quality snapshot", "DCMA 14-point summary of the source schedule"],
  ],
  Ds = (t) =>
    String(t ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
  sa = (t) =>
    t
      ? new Date(t).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })
      : "—",
  hl = (t) => (t > 0 ? `+${t}` : `${t}`),
  bm = ["#6c3ff0", "#140b2e", "#0a94a8", "#c27803"];
function riskReportPage(t) {
  const { schedule: e, sourceName: n, result: i, sections: o, mapping: r } = t,
    c = t.scenarios.length ? t.scenarios : [i],
    d = [],
    u = (p, g = "") => `<section class="sec"><h2>${Ds(p)}</h2>${g ? `<p class="sub">${Ds(g)}</p>` : ""}`,
    f = "</section>";
  if (o.summary) {
    const p = i.percentiles.P80,
      g = i.percentiles.P50,
      m = i.percentiles.P90,
      w = i.criticality
        .slice(0, 3)
        .map((y) => `${y.name} (${y.sensitivity.toFixed(2)})`)
        .join(", "),
      v = i.riskDrivers
        .slice(0, 3)
        .map((y) => `${y.id} ${y.title} (${hl(y.expectedDelayDays)} d)`)
        .join(", ");
    d.push(
      u("Executive summary"),
      `<div class="kpis">
        <div class="k"><span>Deterministic (CPM)</span><b>${sa(i.deterministicFinish)}</b><small>≈ P${i.deterministicConfidence} confidence</small></div>
        <div class="k"><span>P50</span><b>${sa(g.date)}</b><small>${hl(g.slipDays)} working days</small></div>
        <div class="k accent"><span>P80</span><b>${sa(p.date)}</b><small>${hl(p.slipDays)} working days</small></div>
        <div class="k"><span>P90</span><b>${sa(m.date)}</b><small>${hl(m.slipDays)} working days</small></div>
        <div class="k"><span>Mean · σ</span><b>${sa(i.meanFinish)}</b><small>σ ${i.stdevDays} working days</small></div>
      </div>
      <ul class="findings">
        <li>The deterministic finish of <b>${sa(i.deterministicFinish)}</b> has roughly a <b>${i.deterministicConfidence}%</b> chance of being achieved under the modelled uncertainty${i.riskSummary ? ` and ${i.riskSummary.modelled} risk events` : ""}. A P80 commitment date is <b>${sa(p.date)}</b> (${hl(p.slipDays)} working days).</li>
        ${w ? `<li>Completion is driven most by <b>${Ds(w)}</b> (Spearman rank correlation with the finish date).</li>` : ""}
        ${v ? `<li>Largest risk drivers: <b>${Ds(v)}</b> — expected delay each risk adds to the mean finish.</li>` : ""}
        ${i.costExposure ? `<li>Risk cost exposure: mean ${i.costExposure.mean.toLocaleString()}, P80 ${i.costExposure.P80.toLocaleString()} (project currency, risk events only).</li>` : ""}
        ${c.length > 1 ? `<li>Scenarios compared: ${c.map((y) => `<b>${Ds(y.scenario.label)}</b> P80 ${sa(y.percentiles.P80.date)}`).join("; ")}.</li>` : ""}
        <li>Basis: ${Ds(i.scenario.label)} · ${i.iterations.toLocaleString()} iterations · ${ad(i.config.distribution)} ${i.config.optimisticPct}/100/${i.config.pessimisticPct}% · data date ${sa(i.dataDate)} · the deterministic pass reproduces ${i.reconcile.dateMatched}/${i.reconcile.dateCompared} stored dates.</li>
      </ul>`,
      f,
    );
  }
  if (o.distribution) {
    const p = Math.min(...c.map((J) => J.range.minMs)),
      g = Math.max(...c.map((J) => J.range.maxMs)),
      m = Math.max(1, g - p),
      w = 760,
      v = 280,
      y = 40,
      x = 20,
      k = 20,
      j = 40,
      S = (J) => y + ((J - p) / m) * (w - y - x),
      N = Math.max(...i.histogram.map((J) => J.count)) || 1,
      D = (((w - y - x) / Math.max(1, i.histogram.length)) * (i.range.maxMs - i.range.minMs)) / m,
      T = i.histogram
        .map(
          (J) =>
            `<rect x="${S(J.dateMs) - D / 2}" y="${k + (v - k - j) * (1 - J.count / N)}" width="${Math.max(1, D - 1)}" height="${(v - k - j) * (J.count / N)}" fill="#dcdae7"/>`,
        )
        .join(""),
      I = Math.max(0, c.indexOf(i)),
      M = c
        .map(
          (J, P) =>
            `<polyline points="${J.sCurve.map((Y) => `${S(Y.dateMs)},${k + (v - k - j) * (1 - Y.p / 100)}`).join(" ")}" fill="none" stroke="${bm[P % bm.length]}" stroke-width="${P === I ? 2.6 : 1.6}"${P !== I ? ' stroke-dasharray="6 3"' : ""}/>`,
        )
        .join(""),
      z = S(+new Date(i.deterministicFinish)),
      U = S(+new Date(i.percentiles.P80.date)),
      O = `<line x1="${z}" x2="${z}" y1="${k}" y2="${v - j}" stroke="${HTML_COLOURS.ink}" stroke-dasharray="3 3"/><text x="${z + 4}" y="${k + 12}" font-size="10" fill="${HTML_COLOURS.ink}">CPM ${sa(i.deterministicFinish)}</text><line x1="${U}" x2="${U}" y1="${k}" y2="${v - j}" stroke="${HTML_COLOURS.accent}"/><text x="${U + 4}" y="${k + 26}" font-size="10" fill="${HTML_COLOURS.accent}">P80 ${sa(i.percentiles.P80.date)}</text>`,
      re = 6,
      oe = Array.from(
        {
          length: re + 1,
        },
        (J, P) => {
          const Y = p + (m * P) / re;
          return `<text x="${S(Y)}" y="${v - j + 16}" font-size="10" text-anchor="${P === 0 ? "start" : P === re ? "end" : "middle"}" fill="#6d6689">${sa(new Date(Y).toISOString())}</text>`;
        },
      ).join(""),
      ie = c
        .map(
          (J, P) =>
            `<span class="lg"><i style="background:${bm[P % bm.length]}"></i>${Ds(J.scenario.label)} · P80 ${sa(J.percentiles.P80.date)}${P === I ? " (bars)" : ""}</span>`,
        )
        .join("");
    d.push(
      u(
        "Completion distribution",
        "Frequency of simulated completion dates (bars) and cumulative probability (S-curve).",
      ),
      `<svg viewBox="0 0 ${w} ${v}" class="chart">${T}${M}${O}<line x1="${y}" x2="${w - x}" y1="${v - j}" y2="${v - j}" stroke="#9c96b6"/>${oe}${[0, 25, 50, 75, 100].map((J) => `<text x="${y - 6}" y="${k + (v - k - j) * (1 - J / 100) + 4}" font-size="10" text-anchor="end" fill="#6d6689">${J}%</text>`).join("")}</svg><div class="legend">${ie}</div>`,
      f,
    );
  }
  if (o.confidence) {
    const p = ["P10", "P50", "P70", "P80", "P90", "P95"];
    d.push(
      u("Confidence table"),
      `<table><tr><th>Confidence</th>${c.map((g) => `<th>${Ds(g.scenario.label)}</th><th class="n">Exposure</th>`).join("")}</tr>${p.map((g) => `<tr><td><b>${g}</b></td>${c.map((m) => `<td>${sa(m.percentiles[g].date)}</td><td class="n">${hl(m.percentiles[g].slipDays)} d</td>`).join("")}</tr>`).join("")}<tr><td>Deterministic</td>${c.map((g) => `<td>${sa(g.deterministicFinish)}</td><td class="n">P${g.deterministicConfidence}</td>`).join("")}</tr><tr><td>Mean · σ</td>${c.map((g) => `<td>${sa(g.meanFinish)}</td><td class="n">σ ${g.stdevDays} d</td>`).join("")}</tr></table>`,
      f,
    );
  }
  if (
    (o.milestones &&
      i.milestones.length &&
      d.push(
        u(
          "Milestone confidence",
          "Probability = share of iterations in which the milestone finishes on or before its deterministic date.",
        ),
        `<table><tr><th>ID</th><th>Milestone</th><th>Deterministic</th><th>P50</th><th>P80</th><th>P90</th><th class="n">P80 slip</th><th class="n">Holds date</th></tr>${i.milestones
          .slice(0, 80)
          .map(
            (p) =>
              `<tr><td>${Ds(p.id)}</td><td>${Ds(p.name)}</td><td>${sa(p.detFinish)}</td><td>${sa(p.finish.P50)}</td><td>${sa(p.finish.P80)}</td><td>${sa(p.finish.P90)}</td><td class="n">${hl(p.slipP80Days)} d</td><td class="n"><span class="rag ${p.onTimeProbability >= 80 ? "g" : p.onTimeProbability >= 50 ? "a" : "r"}">${p.onTimeProbability}%</span></td></tr>`,
          )
          .join(
            "",
          )}</table>${i.milestones.length > 80 ? `<p class="sub">${i.milestones.length - 80} more milestones in the Excel workbook.</p>` : ""}`,
        f,
      ),
    o.sensitivity)
  ) {
    const p = i.criticality.slice(0, 20),
      g = Math.max(...p.map((x) => Math.abs(x.sensitivity)), 0.001),
      m = 760,
      w = 22,
      v = 300,
      y = p
        .map((x, k) => {
          const j = (Math.abs(x.sensitivity) / g) * (m - v - 150),
            S = k * w;
          return `<text x="${v - 8}" y="${S + 15}" font-size="11" text-anchor="end" fill="#1d1535">${Ds(x.name.slice(0, 48))}</text><rect x="${v}" y="${S + 4}" width="${j}" height="${w - 8}" fill="${x.sensitivity >= 0 ? HTML_COLOURS.accent : HTML_COLOURS.signal}" rx="2"/><text x="${v + j + 6}" y="${S + 15}" font-size="11" fill="#6d6689">${x.sensitivity.toFixed(3)} · crit ${x.index}%</text>`;
        })
        .join("");
    d.push(
      u(
        "Sensitivity tornado",
        "Spearman rank correlation between each activity's sampled duration and the project completion; criticality = share of iterations on the critical path.",
      ),
      `<svg viewBox="0 0 ${m} ${p.length * w + 6}" class="chart tall">${y}</svg>`,
      f,
    );
  }
  if (o.metrics) {
    const p = i.activityStats
      .filter((g) => g.status !== "complete")
      .sort((g, m) => m.cruciality - g.cruciality || Math.abs(m.sensitivity) - Math.abs(g.sensitivity))
      .slice(0, 40);
    d.push(
      u(
        "Criticality, cruciality and schedule sensitivity index",
        "Cruciality = criticality × |sensitivity|; SSI = σ(activity duration) × criticality ÷ σ(project finish). Top 40 by cruciality; the full table is in the Excel workbook.",
      ),
      `<table><tr><th>ID</th><th>Activity</th><th class="n">Duration</th><th class="n">Criticality</th><th class="n">Sensitivity</th><th class="n">Cruciality</th><th class="n">SSI</th><th>P80 finish</th><th class="n">P80 slip</th></tr>${p.map((g) => `<tr><td>${Ds(g.id)}</td><td>${Ds(g.name)}</td><td class="n">${g.baseDays} d</td><td class="n">${g.criticality}%</td><td class="n">${g.sensitivity.toFixed(3)}</td><td class="n">${g.cruciality}%</td><td class="n">${g.ssi.toFixed(3)}</td><td>${sa(g.finish.P80)}</td><td class="n">${hl(g.slipP80Days)} d</td></tr>`).join("")}</table>`,
      f,
    );
  }
  if (o.drivers)
    if (!i.riskDrivers.length)
      d.push(
        u("Risk drivers"),
        '<p class="sub">No risk register in this scenario. Upload a register and choose “With risk register” to quantify individual risks.</p>',
        f,
      );
    else {
      const p = i.riskDrivers.slice(0, 20),
        g = Math.max(...p.map((x) => Math.abs(x.expectedDelayDays)), 0.1),
        m = 760,
        w = 24,
        v = 300,
        y = p
          .map((x, k) => {
            const j = (Math.abs(x.expectedDelayDays) / g) * (m - v - 190),
              S = k * w;
            return `<text x="${v - 8}" y="${S + 16}" font-size="11" text-anchor="end" fill="#1d1535">${Ds(`${x.id} ${x.title}`.slice(0, 48))}</text><rect x="${v}" y="${S + 5}" width="${j}" height="${w - 10}" fill="${x.type === "threat" ? HTML_COLOURS.accent : HTML_COLOURS.signal}" rx="2"/><text x="${v + j + 6}" y="${S + 16}" font-size="11" fill="#6d6689">${hl(x.expectedDelayDays)} d expected · P${x.probability}</text>`;
          })
          .join("");
      d.push(
        u(
          "Risk drivers",
          "Expected delay = mean finish with all risks minus mean finish with this risk removed, on identical samples. Delay when it occurs = conditional difference between iterations with and without the risk.",
        ),
        `<svg viewBox="0 0 ${m} ${p.length * w + 6}" class="chart tall">${y}</svg>
        <table><tr><th>ID</th><th>Risk</th><th>Type</th><th class="n">Probability</th><th class="n">Occurred</th><th class="n">Impact when it occurs</th><th class="n">Delay when it occurs</th><th class="n">Expected delay</th><th class="n">P80 delay</th><th class="n">Corr.</th><th class="n">On critical path</th>${i.costExposure ? '<th class="n">Expected cost</th>' : ""}</tr>${i.riskDrivers.map((x) => `<tr><td>${Ds(x.id)}</td><td>${Ds(x.title)}</td><td>${x.type}</td><td class="n">${x.probability}%</td><td class="n">${x.occurrences}%</td><td class="n">${x.impactDaysMean} d</td><td class="n">${hl(x.conditionalDelayDays)} d</td><td class="n"><b>${hl(x.expectedDelayDays)} d</b></td><td class="n">${hl(x.p80DelayDays)} d</td><td class="n">${x.correlation.toFixed(2)}</td><td class="n">${x.criticalShare}%</td>${i.costExposure ? `<td class="n">${x.expectedCost == null ? "—" : x.expectedCost.toLocaleString()}</td>` : ""}</tr>`).join("")}</table>
        ${i.riskSummary ? `<p class="sub">${i.riskSummary.modelled} risks modelled (${i.riskSummary.threats} threats, ${i.riskSummary.opportunities} opportunities); on average ${i.riskSummary.meanOccurrences} occur per iteration adding ${i.riskSummary.meanRiskDelayDays} working days of activity duration.${i.costExposure ? ` Cost exposure: mean ${i.costExposure.mean.toLocaleString()}, P50 ${i.costExposure.P50.toLocaleString()}, P80 ${i.costExposure.P80.toLocaleString()}, P90 ${i.costExposure.P90.toLocaleString()}.` : ""}</p>` : ""}`,
        f,
      );
    }
  if (
    (o.gantt &&
      d.push(
        u(
          "Risk-adjusted Gantt",
          "Dark bars: deterministic dates. Purple extension: P80 finish of each activity. Vertical lines: P50 / P80 / P90 project completion.",
        ),
        riskGanttSvg(e, i),
        f,
      ),
    o.register &&
      (r
        ? d.push(
            u(
              "Risk register as modelled",
              `${r.summary.risksModelled} of ${r.summary.risksTotal} risks modelled · ${r.summary.risksUnmapped} unmapped · ${r.summary.risksExcluded} closed · ${r.summary.uncertaintyActivities} activities with register duration ranges.`,
            ),
            `<table class="small"><tr><th>ID</th><th>Risk</th><th>Type</th><th>Status</th><th class="n">P%</th><th class="n">Min</th><th class="n">Likely</th><th class="n">Max</th><th>Applies</th><th>Mapped to</th><th class="n">Post P%</th><th class="n">Post min/likely/max</th><th>Mitigation</th></tr>${r.risks.map((p) => `<tr class="${p.targets.length && !/closed/i.test(p.status) ? "" : "dim"}"><td>${Ds(p.id)}</td><td>${Ds(p.title)}</td><td>${p.type}</td><td>${Ds(p.status)}</td><td class="n">${p.probability}</td><td class="n">${p.impact.min}</td><td class="n">${p.impact.likely}</td><td class="n">${p.impact.max}</td><td>${p.mode === "each" ? "each" : p.mode === "split" ? "split" : "%"}</td><td>${Ds(p.targets.length > 6 ? `${p.targets.slice(0, 6).join(", ")} +${p.targets.length - 6}` : p.targets.join(", ") || "— not mapped")}${p.unmatched.length ? ` <i class="warn">unknown: ${Ds(p.unmatched.join(", "))}</i>` : ""}</td><td class="n">${p.post ? p.post.probability : "—"}</td><td class="n">${p.post ? `${p.post.min}/${p.post.likely}/${p.post.max}` : "—"}</td><td>${Ds(p.mitigation)}</td></tr>`).join("")}</table>${r.summary.warnings.length ? `<p class="sub"><b>Mapping notes:</b> ${r.summary.warnings.slice(0, 12).map(Ds).join(" · ")}</p>` : ""}`,
            f,
          )
        : d.push(u("Risk register as modelled"), '<p class="sub">No risk register loaded.</p>', f)),
    o.convergence)
  ) {
    const x = i.convergence,
      k = Math.min(...x.map((D) => D.p80)),
      j = Math.max(...x.map((D) => D.p80)) || 1,
      S = Math.max(1, j - k),
      N = x
        .map((D) => `${50 + ((D.n - 1) / Math.max(1, i.iterations - 1)) * 690},${15 + 135 * (1 - (D.p80 - k) / S)}`)
        .join(" ");
    d.push(
      u(
        "Convergence",
        `P80 (working hours after the data date) as iterations accumulate; last 25% moves by ${Math.round((Math.abs(x[x.length - 1].p80 - x[Math.floor(x.length * 0.75)].p80) / i.hoursPerDay) * 10) / 10} working days.`,
      ),
      `<svg viewBox="0 0 760 180" class="chart"><polyline points="${N}" fill="none" stroke="${HTML_COLOURS.accent}" stroke-width="2"/><line x1="50" x2="740" y1="150" y2="150" stroke="#9c96b6"/><text x="50" y="172" font-size="10" fill="#6d6689">1</text><text x="740" y="172" font-size="10" text-anchor="end" fill="#6d6689">${i.iterations.toLocaleString()} iterations</text><text x="44" y="25" font-size="10" text-anchor="end" fill="#6d6689">${Math.round(j)} h</text><text x="44" y="150" font-size="10" text-anchor="end" fill="#6d6689">${Math.round(k)} h</text></svg>`,
      f,
    );
  }
  if (o.inputs) {
    const p = e.calendars.find((g) => g.isDefault) || e.calendars[0];
    d.push(
      u("Inputs and assumptions"),
      `<table class="kv"><tr><td>Scenario</td><td>${Ds(i.scenario.label)}</td></tr><tr><td>Iterations · sampling</td><td>${i.iterations.toLocaleString()} · Latin Hypercube with Iman–Conover rank correlation (global ρ = ${i.config.correlation})</td></tr><tr><td>Duration uncertainty</td><td>${ad(i.config.distribution)} ${i.config.optimisticPct} / 100 / ${i.config.pessimisticPct}% of the remaining duration${r && r.summary.uncertaintyActivities ? `; ${r.summary.uncertaintyActivities} activities use ranges from the register` : ""}</td></tr><tr><td>Risk events</td><td>${i.riskSummary ? `${i.riskSummary.modelled} modelled (${i.scenario.mitigation === "post" ? "post" : "pre"}-mitigation values); impacts in working days added to the mapped activities' durations; risks sharing a correlation group occur together` : "none (duration uncertainty only)"}</td></tr><tr><td>Data date</td><td>${sa(i.dataDate)} — remaining work scheduled from here</td></tr><tr><td>Calendar</td><td>${p ? `${Ds(p.name)} · ${p.hoursPerDay} h/day · ${p.exceptions} exception dates` : "default 8 h/day"}; every activity uses its own calendar</td></tr><tr><td>Scheduling engine</td><td>Full forward/backward critical-path pass per iteration with lags on the successor calendar, constraints, deadlines and recorded progress. Deterministic pass reproduces ${i.reconcile.dateMatched} of ${i.reconcile.dateCompared} stored activity dates and ${i.reconcile.floatMatched} of ${i.reconcile.floatCompared} stored total-float values${i.storedFinish ? `; stored project finish ${sa(i.storedFinish)}` : ""}.</td></tr><tr><td>Activities</td><td>${i.activities} (${i.complete} complete, ${i.inProgress} in progress)${i.cyclic.length ? ` · cyclic logic on ${i.cyclic.join(", ")}` : ""}</td></tr><tr><td>Source</td><td>${Ds(n)} · ${Ds(e.projectName)}</td></tr><tr><td>Prepared</td><td>${new Date().toLocaleString(
        "en-GB",
        {
          timeZone: "UTC",
        },
      )} UTC${t.preparedBy ? ` · ${Ds(t.preparedBy)}` : ""}</td></tr></table>`,
      f,
    );
  }
  if (o.quality) {
    const p = runDcma(e);
    d.push(
      u(
        "Schedule quality snapshot",
        `DCMA 14-point assessment of the source schedule: ${p.passedCount} of ${p.applicable} applicable checks passed (${p.score}%).`,
      ),
      `<table><tr><th>#</th><th>Check</th><th>Measured</th><th>Threshold</th><th class="n">Result</th></tr>${p.checks.map((g) => `<tr><td>${g.no}</td><td>${Ds(g.name)}</td><td>${Ds(g.value)}</td><td>${Ds(g.threshold)}</td><td class="n"><span class="rag ${g.passed === null ? "" : g.passed ? "g" : "r"}">${g.passed === null ? "N/A" : g.passed ? "PASS" : "FAIL"}</span></td></tr>`).join("")}</table>`,
      f,
    );
  }
  const A = t.title || `Schedule risk analysis — ${e.projectName}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${Ds(A)}</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>
:root{--ink:${HTML_COLOURS.ink};--accent:${HTML_COLOURS.accent};--signal:${HTML_COLOURS.signal};--muted:${HTML_COLOURS.muted};--line:${HTML_COLOURS.line}}
*{box-sizing:border-box}body{font-family:Manrope,"Segoe UI",Arial,sans-serif;color:#1d1535;margin:0;background:#fff;font-size:12.5px;line-height:1.45}
.page{max-width:1040px;margin:0 auto;padding:28px 34px}
header.top{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--ink);padding-bottom:14px;margin-bottom:18px}
header.top img{height:34px}header.top .t h1{font-size:21px;margin:0 0 3px;letter-spacing:-.02em}header.top .t p{margin:0;color:var(--muted);font-size:12px}
header.top .credit{text-align:right;font-size:11px;color:var(--muted)}header.top .credit b{display:block;color:var(--ink);font-size:12px}
h2{font-size:15px;margin:0 0 6px;padding-bottom:5px;border-bottom:2px solid var(--accent);letter-spacing:-.01em}.sec{margin:22px 0;page-break-inside:avoid}.sec.break{page-break-before:always}
p.sub{color:var(--muted);margin:4px 0 10px;font-size:11.5px}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin:12px 0}.k{border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:#f9f8fc}.k span{display:block;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:700}.k b{display:block;font-size:17px;margin:4px 0 2px;letter-spacing:-.02em}.k small{color:var(--muted)}.k.accent{border-color:var(--accent);background:#f4f0ff}
.findings{margin:6px 0 0 18px;padding:0}.findings li{margin:4px 0}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:11.5px}th{background:var(--ink);color:#fff;text-align:left;padding:6px 8px;font-weight:600;font-size:11px}td{padding:5px 8px;border-bottom:1px solid var(--line);vertical-align:top;white-space:nowrap}td:nth-child(2){white-space:normal}table.kv td{white-space:normal}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}tr.dim td{color:#9c96b6}table.small{font-size:10.5px}table.kv td:first-child{width:180px;color:var(--muted);font-weight:600}
.rag{display:inline-block;padding:1px 7px;border-radius:999px;font-weight:700;font-size:10.5px;background:#e5e3ef}.rag.g{background:#dcfce7;color:#166534}.rag.a{background:#fef3c7;color:#33118f}.rag.r{background:#fee2e2;color:#991b1b}
svg.chart{width:100%;height:auto;display:block;border:1px solid var(--line);border-radius:8px;background:#fff}svg.chart.tall{border:0}
.legend{display:flex;gap:16px;flex-wrap:wrap;margin:6px 0;font-size:11px;color:var(--muted)}.legend i{display:inline-block;width:14px;height:3px;margin-right:6px;vertical-align:middle}
i.warn{color:#b45309;font-style:normal}
footer{margin-top:26px;padding-top:10px;border-top:1px solid var(--line);color:var(--muted);font-size:10.5px;display:flex;justify-content:space-between}
@media print{.page{padding:0}@page{size:A4 landscape;margin:12mm}body{font-size:11px}.k b{font-size:15px}}
</style></head><body><div class="page">
<header class="top"><div class="t"><h1>${Ds(A)}</h1><p>${Ds(n)} · ${Ds(i.scenario.label)} · ${i.iterations.toLocaleString()} iterations${t.preparedBy ? ` · prepared by ${Ds(t.preparedBy)}` : ""} · ${new Date().toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    },
  )}</p></div><div class="credit">${brandHtml()}</div></header>
${d.join(`
`)}
<section class="sec guide"><h2>Limits</h2>
<p class="sub">A narrow uncertainty range gives a confident-looking but possibly optimistic curve. Open ends, circular logic and out-of-sequence progress reduce reliability (see Inputs and assumptions). Confidence dates are statements about the model, not predictions.</p></section>
<footer><span>${Ds(e.projectName)} · Quantitative schedule risk analysis · ${Ds(i.scenario.label)}</span><span>${Ds(reportCredit())}</span></footer>
</div></body></html>`;
}
function riskGanttSvg(t, e, n = 420) {
  const i = new Map(e.activityStats.map((N) => [N.id, N]));
  let o = ganttRows(t);
  if (o.length > n) {
    const N = o.filter((D) => D.summary || D.milestone || (i.get(D.id)?.criticality || 0) >= 20);
    o = N.length > n ? N.slice(0, n) : N;
  }
  const r = o.filter((N) => !isNaN(N.start)),
    c = [+new Date(e.percentiles.P50.date), +new Date(e.percentiles.P80.date), +new Date(e.percentiles.P90.date)],
    d = Math.min(...r.map((N) => N.start), +new Date(e.dataDate)) - 864e5 * 7,
    u = Math.max(...r.map((N) => N.finish), ...c, ...e.activityStats.map((N) => +new Date(N.finish.P80))) + 864e5 * 14,
    f = 290,
    A = 1100,
    p = 15,
    g = 34,
    m = g + o.length * p + 8,
    w = Math.max(1, u - d),
    v = (N) => f + ((N - d) / w) * (A - f - 10),
    y = [
      `<svg viewBox="0 0 ${A} ${m}" class="chart tall gantt" xmlns="http://www.w3.org/2000/svg" font-family="Manrope,Segoe UI,Arial,sans-serif">`,
      `<rect x="0" y="0" width="${A}" height="${m}" fill="#fff"/>`,
    ],
    x = new Date(Date.UTC(new Date(d).getUTCFullYear(), new Date(d).getUTCMonth(), 1)),
    k = w / (864e5 * 30.4),
    j = k > 60 ? 6 : k > 30 ? 3 : 1;
  for (; +x < u;) {
    const N = v(+x);
    (y.push(
      `<line x1="${N}" x2="${N}" y1="${g - 6}" y2="${m}" stroke="#f0eef7"/>`,
      `<text x="${N + 3}" y="${g - 10}" font-size="9" fill="#6d6689">${
        j === 1
          ? x.toLocaleString("en-GB", {
              month: "short",
              year: "2-digit",
              timeZone: "UTC",
            })
          : j === 3
            ? `Q${Math.floor(x.getUTCMonth() / 3) + 1} ${String(x.getUTCFullYear()).slice(2)}`
            : `${x.toLocaleString("en-GB", {
                month: "short",
                timeZone: "UTC",
              })} ${x.getUTCFullYear()}`
      }</text>`,
    ),
      x.setUTCMonth(x.getUTCMonth() + j));
  }
  o.forEach((N, D) => {
    const T = g + D * p,
      I = i.get(N.id);
    if (
      (D % 2 && y.push(`<rect x="0" y="${T}" width="${A}" height="${p}" fill="#f9f8fc"/>`),
      y.push(
        `<text x="${6 + N.level * 10}" y="${T + 11}" font-size="${N.summary ? 9.5 : 9}" font-weight="${N.summary ? 700 : 400}" fill="${N.summary ? "#140b2e" : "#393256"}">${Ds((N.summary ? N.name : `${N.id}  ${N.name}`).slice(0, 52))}</text>`,
      ),
      !isNaN(N.start))
    )
      if (N.summary)
        y.push(
          `<rect x="${v(N.start)}" y="${T + 5}" width="${Math.max(2, v(N.finish) - v(N.start))}" height="5" fill="#140b2e"/>`,
        );
      else if (N.milestone) {
        const M = v(N.finish);
        if (
          (y.push(
            `<polygon points="${M},${T + 3} ${M + 5},${T + 8} ${M},${T + 13} ${M - 5},${T + 8}" fill="${N.critical ? "#db2777" : "#140b2e"}"/>`,
          ),
          I)
        ) {
          const z = v(+new Date(I.finish.P80));
          z > M + 1 &&
            y.push(
              `<line x1="${M}" x2="${z}" y1="${T + 8}" y2="${T + 8}" stroke="${HTML_COLOURS.accent}" stroke-width="2" stroke-dasharray="2 2"/>`,
            );
        }
      } else {
        const M = v(N.start),
          z = v(N.finish);
        if (I) {
          const U = v(+new Date(I.finish.P80));
          U > z &&
            y.push(
              `<rect x="${z}" y="${T + 4}" width="${U - z}" height="8" fill="${HTML_COLOURS.accent}" opacity=".55"/>`,
            );
        }
        (y.push(
          `<rect x="${M}" y="${T + 4}" width="${Math.max(2, z - M)}" height="8" fill="${N.critical ? "#db2777" : "#3d3170"}" rx="1"/>`,
        ),
          N.pct > 0 &&
            y.push(
              `<rect x="${M}" y="${T + 4}" width="${Math.max(0, (z - M) * Math.min(1, N.pct / 100))}" height="8" fill="#140b2e" rx="1"/>`,
            ));
      }
  });
  const S = +new Date(e.dataDate);
  return (
    y.push(
      `<line x1="${v(S)}" x2="${v(S)}" y1="${g - 6}" y2="${m}" stroke="#140b2e" stroke-dasharray="4 3"/>`,
      `<text x="${v(S) + 3}" y="${m - 2}" font-size="9" fill="#140b2e">data date</text>`,
    ),
    [
      ["P50", c[0], "#6d6689"],
      ["P80", c[1], HTML_COLOURS.accent],
      ["P90", c[2], "#991b1b"],
    ].forEach(([N, D, T], I) =>
      y.push(
        `<line x1="${v(D)}" x2="${v(D)}" y1="${g - 6}" y2="${m}" stroke="${T}" stroke-width="1.5"/>`,
        `<text x="${v(D) + 3}" y="${g + 10 + I * 11}" font-size="9" font-weight="700" fill="${T}">${N} ${sa(new Date(D).toISOString())}</text>`,
      ),
    ),
    y.push("</svg>"),
    y.join("")
  );
}
function aI(t) {
  const e = new Map(t.activities.map((c) => [c.id, c])),
    n = new Map(t.wbs.map((c) => [c.id, c])),
    i = (c) => {
      const d = [];
      let u = n.get(c),
        f = 0;
      for (; u && f++ < 60;) (d.unshift(u.name || u.code || u.id), (u = u.parentId ? n.get(u.parentId) : undefined));
      return d.join(" / ");
    },
    o = new Map(),
    r = new Map();
  for (const c of t.relationships) {
    const d = c.lagHours ? `${c.lagHours > 0 ? "+" : ""}${Math.round(c.lagHours * 100) / 100}h` : "";
    (o.has(c.successorId) || o.set(c.successorId, []),
      o.get(c.successorId).push(`${c.predecessorId} ${c.type}${d}`),
      r.has(c.predecessorId) || r.set(c.predecessorId, []),
      r.get(c.predecessorId).push(`${c.successorId} ${c.type}${d}`));
  }
  return {
    byId: e,
    path: i,
    preds: o,
    succs: r,
  };
}
export { tI, nI, riskReportPage, aI };
