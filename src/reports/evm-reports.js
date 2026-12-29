import { PDF_COLOURS, PdfReport, formatDate } from "./pdf.js";
import {
  Er,
  Ks,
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
import { kn } from "../ui/charts.jsx";
import { APP_NAME, reportCredit, sheetHeader } from "../app/brand.js";
const vu = (t, e, n = false) =>
    e === "month"
      ? new Date(t + "-01T00:00:00Z").toLocaleDateString("en-GB", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        })
      : n
        ? new Date(t + "T00:00:00Z").toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "2-digit",
            timeZone: "UTC",
          })
        : kn(new Date(t + "T00:00:00Z").getTime(), false),
  bu = (t) => new Date((t.length === 7 ? t + "-01" : t) + "T00:00:00Z").getTime(),
  ko = (t) => (t == null || !Number.isFinite(t) ? "" : Yn(new Date(t).toISOString())),
  ed = (t, e = 1, n = 0.9) =>
    t == null || !Number.isFinite(t) ? "" : Ks(t.toFixed(2), t >= e ? "good" : t >= n ? "warn" : "bad");
function SCurveChart(t) {
  const { schedule: e, evm: n } = t,
    i = n.metrics,
    o = t.basis === "cost" ? i.unit || "cost" : t.basis === "hours" ? "hours" : "duration hours",
    r = new Map(e.wbs.map((M) => [M.id, M.name])),
    c = [],
    d = (M, z) => sheetHeader(M, z),
    u = [
      ["Activities", "Activities", "Per-activity BAC, PV, EV, AC, earned %, dates and derivation flags"],
      ["Period series", "Series", "Cumulative and period PV/EV/AC/EAC and the early–late envelope"],
      ["Rollups", "Rollups", `Totals and ratios by ${t.dimLabel}`],
      ["Exceptions", "Exceptions", "Every exception with owner, action, due date and status"],
      ["Reconciliation", "Reconciliation", "Data pack rows matched, unmatched, duplicated; coverage and sources"],
    ];
  (t.readiness &&
    u.push(["Systems & equipment", "Readiness", "Gate status per system with evidence and expected dates"]),
    t.compare &&
      u.push([
        "Comparison",
        "Comparison",
        `${t.compare.from.name} → ${t.compare.to.name}: changes, logic and milestones`,
      ]),
    t.snapshots.length && u.push(["Snapshots", "Snapshots", "Saved SPI/CPI history for this project"]),
    u.push(["Formulas & limits", "Formulas", "How each value is computed and what the tool does not claim"]));
  const f = (M, z, U = "") => [
      ir(M),
      typeof z == "string" || typeof z == "number" ? pl(z) : z,
      {
        v: U,
        s: "muted",
      },
    ],
    A = [
      [titleCell("Earned value & labour")],
      [
        subtitleCell(
          `${e.projectName} · ${t.sourceName} · ${t.basis} basis · reporting date ${new Date(i.reportingDate).toISOString().slice(0, 10)}${t.preparedBy ? ` · Prepared by ${t.preparedBy}` : ""} · ${reportCredit()}`,
        ),
      ],
      [],
      [headerCell("Key figure"), headerCell("Value"), headerCell("Note")],
      f("Budget at completion (BAC)", yn(i.bac), `${i.covered} of ${i.total} activities budgeted · ${o}`),
      f("Planned value (PV)", yn(i.pv), `${i.pctPlanned.toFixed(1)} % planned · ${i.pvSource}`),
      f(
        "Earned value (EV)",
        yn(i.ev),
        `${i.pctEarned.toFixed(1)} % earned · ${i.evSource}${i.evRecordedShare < 0.5 && i.ev > 0 ? " (history reconstructed)" : ""}`,
      ),
      f(
        "Programme % complete",
        Er(i.pctCompleteDuration),
        `duration-weighted · ${i.countComplete} complete · ${i.countInProgress} in progress · ${i.countNotStarted} not started`,
      ),
      f(
        t.basis === "duration" ? "Elapsed (duration basis)" : "Actual (AC)",
        i.ac == null ? "not recorded" : yn(i.ac),
        i.acSource,
      ),
      f("Schedule variance (SV)", yn(i.sv), ""),
      f("Cost variance (CV)", i.cv == null ? "n/a" : yn(i.cv), i.cv == null ? "needs actuals" : ""),
      f("SPI", ed(i.spi), "EV ÷ PV"),
      f(
        t.basis === "duration" ? "DPI" : "CPI",
        ed(i.cpi),
        t.basis === "duration" ? "earned ÷ elapsed duration" : "EV ÷ AC",
      ),
      f(
        "Earned schedule (ES)",
        ko(i.es == null ? null : i.es - 1),
        i.svT == null ? "" : `SV(t) ${i.svT.toFixed(1)} days`,
      ),
      f("SPI(t)", ed(i.spiT), "ES ÷ AT"),
      f("ETC", yn(i.etc), `method: ${n.options.etcMethod}`),
      f("EAC", i.eac == null ? "n/a" : yn(i.eac), i.vac == null ? "" : `VAC ${i.vac.toFixed(0)}`),
      f("TCPI (BAC)", ed(i.tcpiBac), "(BAC − EV) ÷ (BAC − AC)"),
      f("IEAC(t)", i.ieacT == null ? "n/a" : yn(i.ieacT), "days, PD ÷ SPI(t)"),
      f("Planned finish", ko(i.plannedFinish), ""),
      f("Forecast finish (CPM)", ko(i.forecastFinish), ""),
      [],
      [headerCell("Sheet"), headerCell("Contents")],
      ...u.map(([M, z, U]) => [y1(M, z), U]),
      [],
      [boldCell("Notes")],
      ...n.notes.map((M) => [
        {
          v: M,
          s: "wrap",
        },
      ]),
    ];
  if (t.filtered) {
    const M = t.filtered.metrics;
    A.push(
      [],
      [headerCell("Filtered view"), headerCell("Value"), headerCell("Note")],
      f("BAC (filtered)", yn(M.bac), `${M.covered}/${M.total} budgeted`),
      f("PV / EV / AC", `${M.pv.toFixed(0)} / ${M.ev.toFixed(0)} / ${M.ac == null ? "n/a" : M.ac.toFixed(0)}`, ""),
      f("SPI / CPI", `${M.spi == null ? "—" : M.spi.toFixed(2)} / ${M.cpi == null ? "—" : M.cpi.toFixed(2)}`, ""),
    );
  }
  c.push({
    name: "Dashboard",
    rows: A,
    widths: [34, 24, 70],
    gridlines: false,
  });
  const p = d(
      "ACTIVITIES",
      `${n.activities.length} activities · ${t.basis} basis · reporting date ${new Date(i.reportingDate).toISOString().slice(0, 10)}`,
    ),
    g = new Map(e.activities.map((M) => [M.id, M.percentComplete || 0])),
    m = [
      ...p.rows,
      [
        "Activity ID",
        "Activity",
        "WBS",
        "Status",
        "Earning rule",
        "BAC",
        "PV",
        "EV",
        t.basis === "duration" ? "Elapsed" : "AC",
        "SV",
        "CV",
        "Earned %",
        "% complete (programme)",
        "Planned start",
        "Planned finish",
        "Start",
        "Finish",
        "Actual start",
        "Actual finish",
        "PV spread",
        "EV history",
        "AC history",
        "Notes",
      ].map((M) => headerCell(M)),
    ];
  for (const M of n.activities)
    m.push([
      M.id,
      M.name,
      r.get(M.wbsId) || M.wbsId,
      ["Not started", "In progress", "Complete"][M.status],
      M.rule,
      M.bac == null ? "" : yn(M.bac),
      yn(M.pv),
      yn(M.ev),
      M.ac == null ? "" : yn(M.ac),
      yn(M.ev - M.pv),
      M.ac == null ? "" : yn(M.ev - M.ac),
      M.earnedPct == null ? "" : Er(M.earnedPct),
      Er(g.get(M.id) || 0),
      ko(M.plannedStart),
      ko(M.plannedFinish),
      ko(M.start),
      ko(M.finish),
      ko(M.actualStart),
      ko(M.actualFinish),
      M.pvSpread,
      M.evSpread,
      M.acSpread,
      M.notes.join("; "),
    ]);
  c.push({
    name: "Activities",
    rows: m,
    widths: [18, 44, 26, 12, 12, 11, 11, 11, 11, 10, 10, 10, 10, 12, 12, 12, 12, 12, 12, 10, 10, 10, 40],
    freeze: 3,
    autoFilter: true,
    filterRow: 3,
    images: p.images,
    merges: p.merges,
    rowHeights: p.rowHeights,
  });
  const w = d(
      "PERIOD SERIES",
      `Per ${n.options.period}; cumulative then period values; EV/AC held flat after the reporting date; EAC = AC + ETC spread`,
    ),
    v = [
      ...w.rows,
      [
        "Period",
        "PV cum",
        "EV cum",
        "AC cum",
        "EAC cum",
        "Early cum",
        "Late cum",
        "PV period",
        "EV period",
        "AC period",
        "SPI cum",
        "CPI cum",
      ].map((M) => headerCell(M)),
    ];
  for (const M of n.series)
    v.push([
      M.label,
      yn(M.pv),
      M.hasEv ? yn(M.ev) : "",
      M.hasAc ? yn(M.ac) : "",
      i.eac == null ? "" : yn(M.eac),
      yn(M.early),
      yn(M.late),
      yn(M.pvP),
      M.hasEv ? yn(M.evP) : "",
      M.hasAc ? yn(M.acP) : "",
      M.hasEv && M.pv > 0 ? bs(M.ev / M.pv) : "",
      M.hasAc && M.ac > 0 ? bs(M.ev / M.ac) : "",
    ]);
  c.push({
    name: "Series",
    rows: v,
    widths: [14, 12, 12, 12, 12, 12, 12, 12, 12, 12, 10, 10],
    freeze: 3,
    images: w.images,
    merges: w.merges,
    rowHeights: w.rowHeights,
  });
  const y = d("ROLLUPS", `By ${t.dimLabel} · ratios recomputed from each group's totals`),
    x = [
      ...y.rows,
      [
        "Group",
        "Activities",
        "Budgeted",
        "Complete",
        "In progress",
        "BAC",
        "PV",
        "EV",
        "AC",
        "PV %",
        "EV %",
        "SV",
        "CV",
        "SPI",
        "CPI",
      ].map((M) => headerCell(M)),
    ];
  for (const M of t.rollups)
    x.push([
      M.label,
      Ws(M.n),
      Ws(M.covered),
      Ws(M.complete),
      Ws(M.inProgress),
      yn(M.bac),
      yn(M.pv),
      yn(M.ev),
      M.ac == null ? "" : yn(M.ac),
      M.pctPlanned == null ? "" : Er(M.pctPlanned),
      M.pctEarned == null ? "" : Er(M.pctEarned),
      yn(M.sv),
      M.cv == null ? "" : yn(M.cv),
      ed(M.spi),
      ed(M.cpi),
    ]);
  c.push({
    name: "Rollups",
    rows: x,
    widths: [34, 10, 10, 10, 10, 12, 12, 12, 12, 9, 9, 10, 10, 8, 8],
    freeze: 3,
    autoFilter: true,
    filterRow: 3,
    images: y.images,
    merges: y.merges,
    rowHeights: y.rowHeights,
  });
  const k = d("EXCEPTIONS", "Owner, action, due and status as recorded on screen (kept in the browser)"),
    j = (() => {
      try {
        return JSON.parse(localStorage.getItem("xerbrij.evm.actions.v1") || "{}");
      } catch {
        return {};
      }
    })(),
    S = [
      ...k.rows,
      ["Severity", "Code", "Activity", "Exception", "Owner", "Action", "Due", "Status"].map((M) => headerCell(M)),
    ];
  for (const M of n.exceptions) {
    const z = j[`${e.projectId}|${M.code}|${M.activityId || ""}`];
    S.push([
      Ks(M.severity, M.severity === "error" ? "bad" : M.severity === "warning" ? "warn" : "neutral"),
      M.code,
      M.activityId || "",
      M.message,
      z?.owner || "",
      z?.action || "",
      z?.due ? Yn(z.due) : "",
      z?.status || "open",
    ]);
  }
  (n.exceptions.length || S.push(["", "", "", "No exceptions."]),
    c.push({
      name: "Exceptions",
      rows: S,
      widths: [10, 18, 18, 70, 16, 40, 12, 10],
      freeze: 3,
      autoFilter: true,
      filterRow: 3,
      images: k.images,
      merges: k.merges,
      rowHeights: k.rowHeights,
    }));
  const N = d("RECONCILIATION", t.pack ? `${t.pack.fileName} against ${t.sourceName}` : "No data pack loaded"),
    D = [...N.rows, [headerCell("Item"), headerCell("Value"), headerCell("Detail")]];
  if (
    (D.push(
      ["Activities in scope", Ws(i.total), "tasks and milestones; WBS summaries excluded"],
      [
        "Budget coverage",
        `cost ${n.coverage.cost} · hours ${n.coverage.hours} · duration ${n.coverage.duration}`,
        `basis used: ${t.basis}`,
      ],
      ["PV source", i.pvSource, `${n.coverage.baselineDated} activities with baseline dates`],
      ["EV history", i.evSource, `${n.coverage.ledgerActivities} activities with ledger records`],
      ["AC / elapsed", i.acSource, `${n.coverage.assignments} assignments in the file`],
    ),
    t.recon)
  ) {
    const M = t.recon;
    D.push(
      [
        "Budget rows",
        `${M.budgets.matched} matched of ${M.budgets.rows}`,
        `${M.budgets.withHours} with hours (${M.budgets.hoursTotal.toFixed(0)} h) · ${M.budgets.withCost} with cost (${M.budgets.costTotal.toFixed(0)})`,
      ],
      ["Unmatched budget IDs", Ws(M.budgets.unmatched.length), M.budgets.unmatched.join(", ")],
      ["Duplicate budget rows", Ws(M.budgets.duplicates.length), M.budgets.duplicates.join(", ")],
      [
        "Ledger records",
        `${M.ledger.matched} matched of ${M.ledger.rows}`,
        `${M.ledger.firstDate} → ${M.ledger.lastDate} · earned ${M.ledger.earnedTotal.toFixed(0)} h · actual ${M.ledger.actualTotal.toFixed(0)} h`,
      ],
      ["Ledger unmatched IDs", Ws(M.ledger.unmatched.length), M.ledger.unmatched.join(", ")],
      ["Ledger duplicate keys", Ws(M.ledger.duplicates), "activity/date/trade/crew/contractor/shift"],
      ["Systems linked", `${M.systems.matched} of ${M.systems.rows}`, M.systems.unmatchedRefs.join("; ")],
      ["Changes linked", `${M.changes.matched} of ${M.changes.rows}`, M.changes.unmatchedRefs.join("; ")],
    );
    for (const z of M.warnings)
      D.push([
        Ks("Warning", "warn"),
        {
          v: z,
          s: "wrap",
        },
        "",
      ]);
  }
  if (t.pack?.warnings.length) {
    D.push([], [headerCell("Reading warnings"), headerCell(""), headerCell("")]);
    for (const M of t.pack.warnings.slice(0, 200))
      D.push([
        "",
        {
          v: M,
          s: "wrap",
        },
        "",
      ]);
  }
  if (
    (c.push({
      name: "Reconciliation",
      rows: D,
      widths: [28, 40, 90],
      images: N.images,
      merges: N.merges,
      rowHeights: N.rowHeights,
      gridlines: false,
    }),
    t.readiness)
  ) {
    const M = t.readiness,
      z = d(
        "SYSTEMS & EQUIPMENT",
        `${M.counts.systems} systems · ${M.counts.ready} ready · ${M.counts.unsupported} with gates accepted without evidence · ${M.counts.conflicts} conflicts`,
      ),
      U = [
        headerCell("System"),
        headerCell("Name"),
        headerCell("Area"),
        ...M.gateNames.flatMap((re) => [headerCell(re), headerCell(`${re} evidence`, true)]),
        headerCell("Accepted"),
        headerCell("Applicable"),
        headerCell("Ready"),
        headerCell("Blocking gate"),
        headerCell("Expected finish"),
        headerCell("Conflicts"),
        headerCell("Unmatched refs"),
      ],
      O = [...z.rows, U];
    for (const re of M.systems)
      O.push([
        re.id,
        re.name,
        re.area,
        ...M.gateNames.flatMap((oe) => {
          const ie = re.gates.find((P) => P.name === oe);
          if (!ie) return ["", ""];
          const J =
            ie.status === "accepted"
              ? `Accepted${ie.date ? " " + ie.date : ""}`
              : ie.status === "partial"
                ? "In progress"
                : ie.status === "na"
                  ? "N/A"
                  : `Open${ie.expected ? " · expected " + new Date(ie.expected).toISOString().slice(0, 10) : ""}`;
          return [
            Ks(
              J,
              ie.status === "accepted"
                ? ie.acceptedWithoutEvidence
                  ? "warn"
                  : "good"
                : ie.status === "partial"
                  ? "warn"
                  : ie.status === "na"
                    ? "neutral"
                    : ie.late
                      ? "bad"
                      : "neutral",
            ),
            ie.evidence,
          ];
        }),
        Ws(re.accepted),
        Ws(re.applicable),
        Ks(re.ready ? "Ready" : "Not ready", re.ready ? "good" : "warn"),
        re.blocking || "",
        ko(re.expectedFinish),
        re.conflicts.join("; "),
        re.unmatched.join(", "),
      ]);
    c.push({
      name: "Readiness",
      rows: O,
      widths: [12, 34, 14, ...M.gateNames.flatMap(() => [16, 14]), 9, 9, 10, 22, 12, 40, 24],
      freeze: 3,
      autoFilter: true,
      filterRow: 3,
      images: z.images,
      merges: z.merges,
      rowHeights: z.rowHeights,
    });
  }
  if (t.compare) {
    const M = t.compare,
      z = d("PROGRAMME COMPARISON", `${M.from.name} (${M.from.role}) → ${M.to.name} (${M.to.role})`),
      U = [
        ...z.rows,
        [headerCell("Measure"), headerCell("Value"), headerCell("Detail")],
        [
          "Activities",
          `${M.counts.activities[0]} → ${M.counts.activities[1]}`,
          `+${M.counts.added} added · −${M.counts.removed} removed · ${M.counts.changed} changed`,
        ],
        ["Date changes", Ws(M.counts.dateChanges), `${M.counts.durationChanges} duration changes`],
        ["Logic", `+${M.counts.logicAdded} · −${M.counts.logicRemoved} · ~${M.counts.logicChanged}`, ""],
        ["Constraints / calendars", `${M.counts.constraintChanges} / ${M.counts.calendarChanges}`, ""],
        [
          "Finish",
          M.finish.slipDays == null ? "" : `${M.finish.slipDays > 0 ? "+" : ""}${M.finish.slipDays} d`,
          `${M.finish.before == null ? "—" : new Date(M.finish.before).toISOString().slice(0, 10)} → ${M.finish.after == null ? "—" : new Date(M.finish.after).toISOString().slice(0, 10)}`,
        ],
        [
          "Progress (duration-weighted)",
          `${M.progress.before.toFixed(1)} % → ${M.progress.after.toFixed(1)} %`,
          `moved ${M.progress.movedHours.toFixed(0)} h · planned ${M.progress.plannedMoveHours.toFixed(0)} h${M.progress.ratio == null ? "" : ` · ratio ${M.progress.ratio.toFixed(2)}`}`,
        ],
        [
          "Critical set",
          `${M.critical.before} → ${M.critical.after}`,
          `${M.critical.joined.length} joined · ${M.critical.left.length} left · ${M.critical.stayed} stayed`,
        ],
        [],
        [
          headerCell("Activity"),
          headerCell("Name"),
          headerCell("Kind"),
          headerCell("Start Δ d"),
          headerCell("Finish Δ d"),
          headerCell("Duration Δ h"),
          headerCell("Progress Δ %"),
          headerCell("Critical"),
          headerCell("Other changes"),
        ],
      ];
    for (const O of M.changes)
      U.push([
        O.id,
        O.name,
        O.kind,
        O.startSlipDays == null ? "" : yn(O.startSlipDays),
        O.finishSlipDays == null ? "" : yn(O.finishSlipDays),
        O.durationDeltaHours == null ? "" : yn(O.durationDeltaHours),
        O.progressDelta == null ? "" : yn(O.progressDelta),
        O.wasCritical === O.isCritical ? (O.isCritical ? "yes" : "") : O.isCritical ? "joined" : "left",
        O.changes
          .filter((re) => !["Start", "Finish", "Duration", "% complete"].includes(re.field))
          .map((re) => `${re.field}: ${re.before} → ${re.after}`)
          .join("; "),
      ]);
    U.push(
      [],
      [
        headerCell("Logic change"),
        headerCell("Predecessor"),
        headerCell("Successor"),
        headerCell("Before"),
        headerCell("After"),
      ],
    );
    for (const O of M.logic) U.push([O.kind, O.predecessorId, O.successorId, O.before, O.after]);
    U.push(
      [],
      [
        headerCell("Milestone"),
        headerCell("Name"),
        ...(t.trend[0]?.dates.map((O) => headerCell(O.key)) || [headerCell("From"), headerCell("To")]),
        headerCell("Movement d"),
      ],
    );
    for (const O of t.trend.length ? t.trend : M.milestones)
      U.push([
        O.id,
        O.name,
        ...O.dates.map((re) => (re.finish == null ? "" : ko(re.finish))),
        O.slipDays == null ? "" : Ws(O.slipDays),
      ]);
    c.push({
      name: "Comparison",
      rows: U,
      widths: [22, 44, 12, 11, 11, 12, 12, 10, 60],
      images: z.images,
      merges: z.merges,
      rowHeights: z.rowHeights,
    });
  }
  if (t.snapshots.length) {
    const M = d("SNAPSHOTS", "Saved on this device after each update"),
      z = [
        ...M.rows,
        ["Saved", "Reporting date", "Basis", "EV %", "SPI", "CPI", "SPI(t)", "EAC", "Forecast finish", "Source"].map(
          (U) => headerCell(U),
        ),
      ];
    for (const U of t.snapshots)
      z.push([
        ko(U.at),
        ko(U.reportingDate),
        U.basis,
        Er(U.pctEarned),
        ed(U.spi),
        ed(U.cpi),
        ed(U.spiT),
        U.eac == null ? "" : yn(U.eac),
        ko(U.forecastFinish),
        U.sourceName,
      ]);
    c.push({
      name: "Snapshots",
      rows: z,
      widths: [12, 14, 10, 9, 8, 8, 8, 12, 14, 30],
      freeze: 3,
      images: M.images,
      merges: M.merges,
      rowHeights: M.rowHeights,
    });
  }
  const T = d("FORMULAS & LIMITS", "Every value is reproducible from the Activities and Series sheets"),
    I = [
      ...T.rows,
      [headerCell("Item"), headerCell("Definition")],
      [
        "PV",
        "Σ BAC × working hours from planned start to min(t, planned finish) ÷ planned working hours — per activity calendar; baseline dates when a baseline programme or baseline fields exist, else current dates",
      ],
      [
        "EV",
        "Σ BAC × earned % — earning rule per activity (schedule % complete by default; quantity, physical, 0/100, 50/50, 20/80, weighted milestones, LOE, planning package)",
      ],
      [
        "AC",
        "Σ recorded actuals: period ledger first, then data-pack actuals to date, then resource-assignment actuals; duration basis uses working time elapsed since the actual start",
      ],
      ["SV, CV", "EV − PV, EV − AC"],
      ["SPI, CPI", "EV ÷ PV, EV ÷ AC — from totals, never averaged per activity"],
      ["ETC", "BAC − EV (remaining at plan), or ÷ CPI, or ÷ (CPI × SPI)"],
      ["EAC, VAC, TCPI", "AC + ETC; BAC − EAC; (BAC − EV) ÷ (BAC − AC)"],
      [
        "ES, AT, SPI(t), IEAC(t)",
        "ES = instant when cumulative PV reaches today's EV (bisection on the exact calendar curve); AT = reporting date − plan start; SPI(t) = ES ÷ AT; IEAC(t) = planned duration ÷ SPI(t)",
      ],
      ["Envelope", "Same budgets spread over current early dates (upper) and late dates from the file (lower)"],
      ["Required rate", "(BAC − EV) ÷ weeks to the target; demonstrated = EV earned over the chosen window ÷ weeks"],
      [],
      [boldCell("Limits")],
      ["Not an EVMS", "The tool reports from the files supplied; it does not claim EVMS/ANSI-748 compliance"],
      [
        "Missing is not zero",
        "Activities without a budget in the chosen basis are excluded and counted; AC without actuals is 'not recorded'",
      ],
      [
        "Reconstructed histories",
        "Without a period ledger, EV and AC history is spread uniformly over working time between actual dates and flagged",
      ],
      ["No baseline", "PV follows current dates; SV then only measures slippage inside this update"],
      ["Actuals", "Only values the pack calls actuals; commitments and payments are not mixed in"],
    ];
  return (
    c.push({
      name: "Formulas",
      rows: I,
      widths: [26, 140],
      images: T.images,
      merges: T.merges,
      rowHeights: T.rowHeights,
      gridlines: false,
    }),
    c.push(
      guideSheet({
        intro:
          "Earned value compares what was planned, what was achieved and what it took, in one unit (hours, cost or duration-hours). Everything is derived from the programme and data pack supplied.",
        sections: [
          ["Dashboard", "Key figures at the reporting date and links to every sheet"],
          [
            "Activities",
            "Per-activity BAC, PV, EV, AC, variances, earned % and derivation flags (PV spread, EV/AC history source)",
          ],
          ["Series", "Cumulative and period values per period; EV/AC held flat after the reporting date"],
          ["Rollups", "Totals and ratios by group, recomputed from each group's totals"],
          ["Exceptions", "Data-validation issues with owner, action, due date and status"],
          ["Reconciliation", "Data pack rows matched, unmatched, duplicated; coverage and sources"],
          ["Readiness", "Systems & equipment gates with evidence and expected dates"],
          ["Comparison", "Programme-to-programme changes, logic changes and milestone trend"],
          ["Snapshots", "Saved SPI/CPI history"],
          ["Formulas", "Definitions and limits"],
        ],
        terms: [
          [
            "BAC",
            "Budget at completion in the chosen basis; activities without a budget are excluded and counted, never zero",
          ],
          [
            "PV",
            "Planned value: the share of BAC due by the reporting date, time-phased over each activity's calendar",
          ],
          ["EV", "Earned value: BAC × earned % by the activity's earning rule"],
          [
            "AC / Elapsed",
            "Actual hours or cost recorded (ledger, data-pack actuals, assignments); in the duration basis, working time elapsed since the actual start",
          ],
          ["SV, SPI", "EV − PV and EV ÷ PV"],
          ["CV, CPI (DPI)", "EV − AC and EV ÷ AC; in the duration basis the duration performance index"],
          ["ES, SPI(t)", "Earned schedule date and time-based index ES ÷ AT"],
          ["ETC, EAC, VAC, TCPI", "Estimate to complete, at completion, variance at completion, to-complete index"],
          ["Reconstructed", "History spread over actual dates because no period ledger exists (flagged per activity)"],
          ["dh", "Duration-hours: activity durations used as weights when no budgets are loaded — not labour or money"],
        ],
        notes: [
          "Ratios are computed from totals, never averaged across activities.",
          "Without a baseline programme, PV follows current dates and SV measures slippage inside this update only.",
          "Not an EVMS: the workbook reports from the files supplied and says where values are reconstructed.",
        ],
      }),
    ),
    writeXlsx(c, {
      title: "EVM workbook",
      creator: APP_NAME,
    })
  );
}
const Co = {
    pv: [37, 99, 235],
    ev: [15, 159, 115],
    ac: [98, 54, 224],
    eac: [180, 83, 9],
    env: [124, 58, 237],
    ink: [20, 11, 46],
  },
  js = (t) => (t == null || !Number.isFinite(t) ? "n/a" : Math.round(t).toLocaleString("en-GB")),
  mr = (t) => (t == null || !Number.isFinite(t) ? "n/a" : t.toFixed(2)),
  Uf = (t) => (t == null || !Number.isFinite(t) ? "n/a" : `${t.toFixed(1)} %`),
  Ll = (t) =>
    t == null || !Number.isFinite(t) ? "n/a" : `${t > 0 ? "+" : ""}${Math.round(t).toLocaleString("en-GB")}`,
  mx = (t) => {
    const e = new Date((t.length === 7 ? t + "-01" : t) + "T00:00:00Z");
    return t.length === 7
      ? e.toLocaleDateString("en-GB", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        })
      : e.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        });
  };
function fw(t, e = 40) {
  const n = t.length,
    i = Math.max(1, Math.ceil(n / e)),
    o = Math.ceil(n / i),
    r = [],
    c = [],
    d = [],
    u = [];
  for (let f = 0; f < o; f++) {
    let A = 0,
      p = 0,
      g = 0;
    for (let m = f * i; m < Math.min(n, (f + 1) * i); m++) {
      const w = t[m];
      ((A += w.pvP), (p += w.hasEv ? w.evP : 0), (g += w.hasAc ? w.acP : 0));
    }
    (r.push(mx(t[f * i].label)), c.push(A), d.push(p), u.push(g));
  }
  return {
    cats: r,
    pv: c,
    ev: d,
    ac: u,
    k: i,
  };
}
const ym = (t) => {
  const e = Number(t);
  return Number.isFinite(e) ? (e >= 1 ? [220, 252, 231] : e >= 0.9 ? [254, 243, 199] : [254, 226, 226]) : null;
};
function evmPdf(t) {
  const { schedule: e, evm: n } = t,
    i = n.metrics,
    o =
      t.basis === "cost"
        ? `cost${i.unit ? ` (${i.unit})` : ""}`
        : t.basis === "hours"
          ? "labour hours"
          : "duration-weighted hours",
    r = t.basis === "duration" ? "Elapsed" : "AC",
    c = t.basis === "duration" ? "DPI" : "CPI",
    d = new PdfReport({
      title: "Earned value & labour report",
      subtitle: `${e.projectName || e.projectId} · ${t.sourceName} · ${o} · reporting date ${formatDate(i.reportingDate)}`,
      project: e.projectName,
      preparedBy: t.preparedBy,
    }),
    u = t.sections,
    f = (p) => {
      const g = p.metrics,
        m = g.evRecordedShare < 0.5 && g.ev > 0,
        w = g.acRecordedShare < 0.5 && (g.ac || 0) > 0;
      return [
        {
          label: "Planned value (PV)",
          short: "PV",
          points: p.series.map((v) => ({
            x: v.t,
            y: v.pv,
          })),
          color: Co.pv,
        },
        {
          label: `Earned value (EV)${m ? " — reconstructed" : ""}`,
          short: "EV",
          dashed: m,
          points: p.series
            .filter((v) => v.hasEv)
            .map((v) => ({
              x: v.t,
              y: v.ev,
            })),
          color: Co.ev,
        },
        ...(p.series.some((v) => v.hasAc)
          ? [
              {
                label: `${r}${w ? " — reconstructed" : ""}`,
                short: r,
                dashed: w,
                points: p.series
                  .filter((v) => v.hasAc)
                  .map((v) => ({
                    x: v.t,
                    y: v.ac,
                  })),
                color: Co.ac,
              },
            ]
          : []),
        ...(g.eac != null
          ? [
              {
                label: "Forecast (EAC)",
                short: "EAC",
                points: p.series
                  .filter((v) => v.t >= g.reportingDate - 7 * 864e5)
                  .map((v) => ({
                    x: v.t,
                    y: v.eac,
                  })),
                color: Co.eac,
                dashed: true,
              },
            ]
          : []),
      ];
    },
    A = (p) => [
      {
        x: p.metrics.reportingDate,
        label: "Reporting date",
        color: Co.ink,
      },
      ...(p.metrics.es != null
        ? [
            {
              x: p.metrics.es,
              label: "Earned schedule",
              color: Co.ev,
            },
          ]
        : []),
    ];
  if (
    u.overview &&
    (d.h2(
      "1. Headline",
      `${i.covered} of ${i.total} activities carry a budget in the ${o} basis (${(100 * i.coverage).toFixed(0)} %). PV from ${i.pvSource}; EV ${i.evSource}; ${r} ${i.acSource}.`,
    ),
    d.kpis([
      {
        label: "BAC",
        value: js(i.bac),
      },
      {
        label: "PV",
        value: js(i.pv),
        note: Uf(i.pctPlanned),
      },
      {
        label: "EV",
        value: js(i.ev),
        note: Uf(i.pctEarned),
        accent: true,
      },
      {
        label: "Complete",
        value: Uf(i.pctCompleteDuration),
        note: `${i.countComplete} done · ${i.countInProgress} in progress`,
      },
      {
        label: r,
        value: js(i.ac),
        note: i.pctSpent == null ? "not recorded" : Uf(i.pctSpent),
      },
      {
        label: "SPI",
        value: mr(i.spi),
        note: `SV ${Ll(i.sv)}`,
      },
      {
        label: c,
        value: mr(i.cpi),
        note: i.cv == null ? "needs actuals" : `CV ${Ll(i.cv)}`,
      },
      {
        label: "SPI(t)",
        value: mr(i.spiT),
        note: i.es == null ? "" : `ES ${formatDate(i.es - 1)}`,
      },
      {
        label: "EAC",
        value: js(i.eac),
        note: i.vac == null ? `ETC ${js(i.etc)}` : `VAC ${Ll(i.vac)}`,
      },
    ]),
    t.basis === "duration" &&
      d.p(
        "Duration-weighted basis: no budgets were loaded, so every activity is weighted by its original duration. The figures are activity duration-hours, not labour hours or money.",
        {
          size: 7.4,
          color: PDF_COLOURS.accent,
          style: "bold",
        },
      ),
    d.multiLine({
      series: f(n),
      markers: A(n),
      h: 64,
      labelAt: i.reportingDate,
    }),
    d.table(
      ["Measure", "Value", "Meaning"],
      [
        ["BAC", js(i.bac), "budget at completion in the chosen basis"],
        ["PV", js(i.pv), "value planned to date"],
        ["EV", js(i.ev), "value earned to date"],
        [
          r,
          js(i.ac),
          t.basis === "duration" ? "working time elapsed on started activities" : "actuals recorded to date",
        ],
        ["SV / CV", `${Ll(i.sv)} / ${Ll(i.cv)}`, "EV − PV / EV − AC"],
        ["SPI / " + c, `${mr(i.spi)} / ${mr(i.cpi)}`, "EV ÷ PV / EV ÷ AC"],
        [
          "ES / SPI(t)",
          `${i.es == null ? "n/a" : formatDate(i.es - 1)} / ${mr(i.spiT)}`,
          `SV(t) ${i.svT == null ? "n/a" : i.svT.toFixed(1) + " d"}`,
        ],
        ["ETC / EAC / VAC", `${js(i.etc)} / ${js(i.eac)} / ${Ll(i.vac)}`, `method ${n.options.etcMethod}`],
        ["TCPI (BAC)", mr(i.tcpiBac), "performance needed on the remaining work"],
        [
          "Planned / forecast finish",
          `${formatDate(i.plannedFinish)} / ${i.forecastFinish == null ? "n/a" : formatDate(i.forecastFinish)}`,
          "planned dates vs the programme's current finish",
        ],
      ],
      {
        widths: {
          0: 48,
          1: 60,
        },
        fontSize: 7.4,
      },
    ),
    n.notes.length && d.bullets(n.notes, 7.4),
    t.filtered)
  ) {
    const p = t.filtered.metrics;
    (d.h2(`Filtered view: ${t.filterLabel}`, `${p.covered} of ${p.total} activities budgeted`),
      d.kpis([
        {
          label: "BAC",
          value: js(p.bac),
        },
        {
          label: "PV",
          value: js(p.pv),
        },
        {
          label: "EV",
          value: js(p.ev),
          accent: true,
        },
        {
          label: r,
          value: js(p.ac),
        },
        {
          label: "SPI",
          value: mr(p.spi),
        },
        {
          label: c,
          value: mr(p.cpi),
        },
        {
          label: "SPI(t)",
          value: mr(p.spiT),
        },
        {
          label: "EAC",
          value: js(p.eac),
        },
      ]),
      d.multiLine({
        series: f(t.filtered),
        markers: A(t.filtered),
        h: 56,
      }));
  }
  if (u.curves) {
    (d.newPage(),
      d.h2(
        "2. S-curves and period values",
        "PV is time-phased over each activity's calendar between its planned dates; the shaded band is the same budget over current early dates (upper) and late dates (lower).",
      ),
      d.multiLine({
        series: f(n),
        envelope: {
          upper: n.series.map((m) => ({
            x: m.t,
            y: m.early,
          })),
          lower: n.series.map((m) => ({
            x: m.t,
            y: m.late,
          })),
          color: Co.env,
          label: "Early–late envelope",
        },
        markers: A(n),
        h: 70,
        labelAt: i.reportingDate,
      }));
    const p = fw(n.series, 40);
    (d.columns({
      categories: p.cats,
      series: [
        {
          label: "Planned",
          values: p.pv,
          color: Co.pv,
        },
        {
          label: "Earned",
          values: p.ev,
          color: Co.ev,
        },
        {
          label: r,
          values: p.ac,
          color: Co.ac,
        },
      ],
      h: 50,
    }),
      p.k > 1 &&
        d.p(
          `Each column sums ${p.k} ${n.options.period}s (${n.series.length} periods in total); the full series is in the Excel workbook.`,
          {
            size: 7,
            color: PDF_COLOURS.muted,
          },
        ));
    const g = n.series
      .filter((m) => m.t <= i.reportingDate)
      .slice(-26)
      .map((m) => [
        mx(m.label),
        js(m.pv),
        m.hasEv ? js(m.ev) : "",
        m.hasAc ? js(m.ac) : "",
        js(m.pvP),
        m.hasEv ? js(m.evP) : "",
        m.hasAc ? js(m.acP) : "",
        m.hasEv && m.pv > 0 ? (m.ev / m.pv).toFixed(2) : "",
        m.hasAc && m.ac > 0 ? (m.ev / m.ac).toFixed(2) : "",
      ]);
    d.table(["Period", "PV cum", "EV cum", `${r} cum`, "PV period", "EV period", `${r} period`, "SPI", c], g, {
      fontSize: 6.8,
      align: {
        1: "right",
        2: "right",
        3: "right",
        4: "right",
        5: "right",
        6: "right",
        7: "right",
        8: "right",
      },
      rag: (m, w, v) => (w >= 7 ? ym(v) : null),
    });
  }
  if (u.labour) {
    (d.newPage(),
      d.h2(
        "3. Labour and productivity",
        t.basis === "hours"
          ? "Earned ÷ actual hours per period; demonstrated vs required rate."
          : `Shown in the ${o} basis — load budget hours and a period ledger for labour productivity.`,
      ));
    const p = (t.pack?.ledger || []).filter((w) => new Date(w.date + "T00:00:00Z").getTime() <= i.reportingDate),
      g = new Map();
    for (const w of p) {
      const v = w.trade || "Unassigned",
        y =
          g.get(v) ||
          g
            .set(v, {
              e: 0,
              a: 0,
              n: 0,
            })
            .get(v);
      ((y.e += w.earnedHours || 0), (y.a += w.actualHours || 0), y.n++);
    }
    (d.kpis([
      {
        label: "Earned to date",
        value: js(i.ev),
      },
      {
        label: `${r} to date`,
        value: js(i.ac),
      },
      {
        label: "Productivity",
        value: mr(i.cpi),
        note: t.basis === "duration" ? "earned ÷ elapsed" : "earned ÷ actual",
      },
      ...(t.required
        ? [
            {
              label: "Required / week",
              value: js(t.required.requiredPerWeek),
            },
            {
              label: `Demonstrated (${t.required.windowWeeks} wk)`,
              value: js(t.required.demonstratedPerWeek),
            },
            {
              label: "Required ÷ demonstrated",
              value: mr(t.required.ratio),
              accent: true,
            },
          ]
        : []),
    ]),
      g.size
        ? d.table(
            ["Trade", "Records", "Earned h", "Actual h", "Productivity"],
            [...g.entries()]
              .sort((w, v) => v[1].a - w[1].a)
              .map(([w, v]) => [w, String(v.n), js(v.e), js(v.a), v.a > 0 ? (v.e / v.a).toFixed(2) : "n/a"]),
            {
              fontSize: 7.2,
              align: {
                1: "right",
                2: "right",
                3: "right",
                4: "right",
              },
              rag: (w, v, y) => (v === 4 ? ym(y) : null),
            },
          )
        : d.p(
            "No period ledger loaded: productivity by trade and crew needs timesheet-level earned and actual hours (data pack, Period ledger sheet).",
            {
              size: 7.6,
              color: PDF_COLOURS.muted,
            },
          ));
    const m = fw(
      n.series.filter((w) => w.t <= i.reportingDate),
      40,
    );
    (d.columns({
      categories: m.cats,
      series: [
        {
          label: "Planned",
          values: m.pv,
          color: Co.pv,
        },
        {
          label: "Earned",
          values: m.ev,
          color: Co.ev,
        },
        {
          label: r,
          values: m.ac,
          color: Co.ac,
        },
      ],
      h: 50,
    }),
      m.k > 1 &&
        d.p(`Each column sums ${m.k} ${n.options.period}s up to the reporting date.`, {
          size: 7,
          color: PDF_COLOURS.muted,
        }));
  }
  if (u.progress) {
    (d.newPage(),
      d.h2(
        `4. Progress by ${t.dimLabel}`,
        "Ratios recomputed from each group's totals; groups without budgets show n/a.",
      ),
      d.table(
        ["Group", "Acts", "Budgeted", "BAC", "PV %", "EV %", "SV", "SPI", c],
        t.rollups
          .slice(0, 60)
          .map((g) => [
            g.label,
            String(g.n),
            String(g.covered),
            js(g.bac),
            g.pctPlanned == null ? "n/a" : g.pctPlanned.toFixed(0) + " %",
            g.pctEarned == null ? "n/a" : g.pctEarned.toFixed(0) + " %",
            Ll(g.sv),
            mr(g.spi),
            mr(g.cpi),
          ]),
        {
          fontSize: 7,
          align: {
            1: "right",
            2: "right",
            3: "right",
            4: "right",
            5: "right",
            6: "right",
            7: "right",
            8: "right",
          },
          rag: (g, m, w) => (m >= 7 ? ym(w) : null),
        },
      ));
    const p = n.activities
      .filter((g) => g.bac != null && g.status !== 2)
      .sort((g, m) => g.ev - g.pv - (m.ev - m.pv))
      .slice(0, 20);
    if (p.length) {
      const g = new Map(e.activities.map((m) => [m.id, m.percentComplete || 0]));
      (d.h2("Largest schedule variances (open activities)", ""),
        d.table(
          ["Activity", "Name", "Status", "BAC", "PV", "EV", "SV", "Earned %", "% compl.", "Finish"],
          p.map((m) => [
            m.id,
            m.name,
            ["Not started", "In progress", "Complete"][m.status],
            js(m.bac),
            js(m.pv),
            js(m.ev),
            Ll(m.ev - m.pv),
            m.earnedPct == null ? "n/a" : m.earnedPct.toFixed(0) + " %",
            `${Math.round(g.get(m.id) || 0)} %`,
            formatDate(m.finish),
          ]),
          {
            fontSize: 6.8,
            widths: {
              1: 76,
            },
            align: {
              3: "right",
              4: "right",
              5: "right",
              6: "right",
              7: "right",
              8: "right",
            },
          },
        ));
    }
  }
  if (u.systems && t.readiness) {
    const p = t.readiness;
    (d.newPage(),
      d.h2(
        "5. Systems & equipment readiness",
        `${p.counts.systems} systems · ${p.counts.ready} ready · ${p.counts.blocked} blocked · ${p.counts.unsupported} with gates accepted without evidence · ${p.counts.conflicts} conflicts with the programme.`,
      ));
    const g = (w) => (w === "accepted" ? "Yes" : w === "partial" ? "WIP" : w === "na" ? "n/a" : "Open");
    (d.table(
      ["System", "Area", ...p.gateNames, "Ready", "Blocking", "Expected"],
      p.systems.map((w) => [
        `${w.id} ${w.name}`,
        w.area,
        ...p.gateNames.map((v) => {
          const y = w.gates.find((x) => x.name === v);
          return y
            ? `${g(y.status)}${y.acceptedWithoutEvidence ? " (no evidence)" : y.evidence ? ` ${y.evidence}` : ""}${y.expected && y.status !== "accepted" && y.status !== "na" ? ` · exp. ${formatDate(y.expected)}${y.late ? " (past)" : ""}` : ""}`
            : "";
        }),
        w.ready ? "Ready" : `${w.accepted}/${w.applicable}`,
        w.blocking || "",
        w.expectedFinish ? formatDate(w.expectedFinish) : "",
      ]),
      {
        fontSize: 6.4,
        widths: {
          0: 52,
        },
        rag: (w, v, y) =>
          v >= 2 && v < 2 + p.gateNames.length
            ? y.startsWith("Yes (no")
              ? [254, 243, 199]
              : y.startsWith("Yes")
                ? [220, 252, 231]
                : y.startsWith("WIP")
                  ? [254, 249, 195]
                  : y.includes("(past)")
                    ? [254, 226, 226]
                    : null
            : v === 2 + p.gateNames.length && y === "Ready"
              ? [220, 252, 231]
              : null,
      },
    ),
      d.p(
        "Yes = accepted (evidence reference shown) · WIP = in progress · Open · n/a · 'no evidence' = accepted without a reference · exp. = the programme's expected completion of that gate's activities (red when already past).",
        {
          size: 6.8,
          color: PDF_COLOURS.muted,
        },
      ));
    const m = p.systems.flatMap((w) => w.conflicts.map((v) => `${w.id}: ${v}`));
    m.length &&
      (d.p("Conflicts between register and programme:", {
        size: 7.6,
        style: "bold",
      }),
      d.bullets(m, 7));
  }
  if (u.forecast) {
    (d.newPage(),
      d.h2(
        "6. Forecast and recovery",
        "Estimates at completion by method; earned-schedule and CPM finish forecasts; the rate needed to hit the target.",
      ));
    const p = Math.max(0, i.bac - i.ev),
      g = i.ac,
      m = [
        [
          "Remaining at plan (BAC − EV)",
          js(p),
          g == null ? "n/a" : js(g + p),
          g == null ? "needs actuals" : Ll(i.bac - (g + p)),
        ],
      ];
    (i.cpi &&
      m.push([
        `At current ${c}`,
        js(p / i.cpi),
        g == null ? "n/a" : js(g + p / i.cpi),
        g == null ? "" : Ll(i.bac - (g + p / i.cpi)),
      ]),
      i.cpi &&
        i.spi &&
        m.push([
          `At ${c} × SPI`,
          js(p / (i.cpi * i.spi)),
          g == null ? "n/a" : js(g + p / (i.cpi * i.spi)),
          g == null ? "" : Ll(i.bac - (g + p / (i.cpi * i.spi))),
        ]),
      d.table(["Method", "ETC", "EAC", "VAC"], m, {
        fontSize: 7.4,
        align: {
          1: "right",
          2: "right",
          3: "right",
        },
      }));
    const w = i.plannedFinish - i.plannedDuration * 864e5,
      v = [["Planned duration", `${i.plannedDuration.toFixed(0)} d`, formatDate(i.plannedFinish)]];
    if (
      (i.ieacT && v.push(["IEAC(t) = PD ÷ SPI(t)", `${i.ieacT.toFixed(0)} d`, formatDate(w + i.ieacT * 864e5)]),
      v.push([
        "CPM finish stored in the programme (not recalculated)",
        i.forecastFinish ? `${((i.forecastFinish - w) / 864e5).toFixed(0)} d` : "n/a",
        i.forecastFinish ? formatDate(i.forecastFinish) : "n/a",
      ]),
      d.table(["Time forecast", "Duration", "Finish"], v, {
        fontSize: 7.4,
      }),
      i.ieacT != null && i.forecastFinish != null)
    ) {
      const y = w + i.ieacT * 864e5,
        x = Math.round((y - i.forecastFinish) / 864e5);
      d.p(
        Math.abs(x) > 14
          ? `The earned-schedule forecast (${formatDate(y)}) and the programme's stored CPM finish (${formatDate(i.forecastFinish)}) differ by ${Math.abs(x)} days. CPM follows the remaining durations and logic as planned; earned schedule assumes the measured rate continues. Neither is an error — check whether the remaining durations reflect the rate being achieved.`
          : `Earned-schedule and CPM finishes agree within ${Math.abs(x)} days.`,
        {
          size: 7.2,
          color: Math.abs(x) > 14 ? PDF_COLOURS.accent : PDF_COLOURS.muted,
        },
      );
    }
    if (t.required) {
      const y = t.required;
      d.kpis([
        {
          label: "Remaining",
          value: js(y.remaining),
        },
        {
          label: "Weeks left",
          value: y.weeksLeft.toFixed(1),
        },
        {
          label: "Required / week",
          value: js(y.requiredPerWeek),
        },
        {
          label: `Demonstrated (${y.windowWeeks} wk)`,
          value: js(y.demonstratedPerWeek),
        },
        {
          label: "Ratio",
          value: mr(y.ratio),
          accent: true,
          note: y.ratio == null ? "" : y.ratio > 1 ? "acceleration needed" : "achievable at current pace",
        },
      ]);
    }
  }
  if (u.compare && t.compare) {
    const p = t.compare;
    (d.newPage(),
      d.h2(
        `7. Programme comparison: ${p.from.name} » ${p.to.name}`,
        `${p.from.role} to ${p.to.role}. ${p.notes.join(" ")}`,
      ),
      d.kpis([
        {
          label: "Activities",
          value: `${p.counts.activities[0]} » ${p.counts.activities[1]}`,
          note: `+${p.counts.added} / −${p.counts.removed}`,
        },
        {
          label: "Changed",
          value: String(p.counts.changed),
          note: `${p.counts.dateChanges} dates`,
        },
        {
          label: "Logic",
          value: String(p.counts.logicAdded + p.counts.logicRemoved + p.counts.logicChanged),
          note: `+${p.counts.logicAdded} −${p.counts.logicRemoved} ~${p.counts.logicChanged}`,
        },
        {
          label: "Finish",
          value: p.finish.slipDays == null ? "n/a" : `${p.finish.slipDays > 0 ? "+" : ""}${p.finish.slipDays} d`,
          accent: true,
        },
        {
          label: "Progress",
          value: `${p.progress.before.toFixed(1)} » ${p.progress.after.toFixed(1)} %`,
          note: p.progress.ratio == null ? "" : `ratio ${p.progress.ratio.toFixed(2)}`,
        },
        {
          label: "Critical set",
          value: `${p.critical.before} » ${p.critical.after}`,
        },
      ]));
    const g = t.trend.length ? t.trend : p.milestones;
    (g.length &&
      d.table(
        ["Milestone", ...g[0].dates.map((m) => m.key), "Movement"],
        g
          .slice(0, 30)
          .map((m) => [
            m.name,
            ...m.dates.map((w) => (w.finish == null ? "" : formatDate(w.finish) + (w.actual ? "  (actual)" : ""))),
            m.slipDays == null ? "" : `${m.slipDays > 0 ? "+" : ""}${m.slipDays} d`,
          ]),
        {
          fontSize: 6.8,
          widths: {
            0: 80,
          },
        },
      ),
      d.table(
        ["Activity", "Name", "Kind", "Start change", "Finish change", "Duration change", "Progress change", "Critical"],
        p.changes
          .slice(0, 40)
          .map((m) => [
            m.id,
            m.name,
            m.kind,
            m.startSlipDays == null ? "" : `${m.startSlipDays > 0 ? "+" : ""}${m.startSlipDays} d`,
            m.finishSlipDays == null ? "" : `${m.finishSlipDays > 0 ? "+" : ""}${m.finishSlipDays} d`,
            m.durationDeltaHours == null ? "" : `${m.durationDeltaHours > 0 ? "+" : ""}${m.durationDeltaHours} h`,
            m.progressDelta == null ? "" : `${m.progressDelta > 0 ? "+" : ""}${m.progressDelta.toFixed(0)} %`,
            m.wasCritical === m.isCritical ? (m.isCritical ? "yes" : "") : m.isCritical ? "joined" : "left",
          ]),
        {
          fontSize: 6.6,
          widths: {
            1: 80,
          },
        },
      ),
      p.logic.length &&
        d.table(
          ["Logic", "Predecessor", "Successor", "Before", "After"],
          p.logic.slice(0, 40).map((m) => [m.kind, m.predecessorId, m.successorId, m.before, m.after]),
          {
            fontSize: 6.8,
          },
        ));
  }
  if (
    u.changes &&
    ((t.pack?.changes.length || 0) > 0 || t.snapshots.length > 0) &&
    (d.newPage(),
    d.h2(
      "8. Changes and history",
      "Approved changes are shown against BAC, never mixed into it. Snapshots are the saved SPI/CPI history.",
    ),
    t.pack?.changes.length &&
      d.table(
        ["Change", "Title", "Raised", "Status", "Hours", "Cost", "Days", "Owner"],
        t.pack.changes
          .slice(0, 40)
          .map((p) => [
            p.id,
            p.title,
            p.raised,
            p.status,
            p.hours == null ? "" : String(p.hours),
            p.cost == null ? "" : String(p.cost),
            p.days == null ? "" : String(p.days),
            p.owner,
          ]),
        {
          fontSize: 6.8,
          widths: {
            1: 90,
          },
        },
      ),
    t.snapshots.length)
  ) {
    d.table(
      ["Saved", "Reporting date", "Basis", "EV %", "SPI", c, "SPI(t)", "EAC", "Forecast finish"],
      t.snapshots.map((g) => [
        formatDate(g.at),
        formatDate(g.reportingDate),
        g.basis,
        Uf(g.pctEarned),
        mr(g.spi),
        mr(g.cpi),
        mr(g.spiT),
        js(g.eac),
        g.forecastFinish ? formatDate(g.forecastFinish) : "",
      ]),
      {
        fontSize: 6.8,
        rag: (g, m, w) => (m >= 4 && m <= 6 ? ym(w) : null),
      },
    );
    const p = t.snapshots.map((g, m) => ({
      x: m,
      y: g.spi ?? 0,
    }));
    p.length > 1 &&
      d.lineChart(p, {
        h: 34,
        color: Co.ev,
        xLabel: (g) => formatDate(t.snapshots[Math.round(g)]?.reportingDate || 0),
        yLabel: (g) => g.toFixed(2),
      });
  }
  if (u.assurance) {
    (d.newPage(),
      d.h2("9. Data, formulas and limits", "What every number is built from, and what this report does not claim."));
    const p = [
      [
        "Programme",
        `${t.sourceName} · ${e.activities.filter((g) => !g.summary && g.activityType !== "WBS Summary").length} activities · data date ${e.dataDate ? formatDate(e.dataDate) : "none in file"}`,
      ],
      ["Reporting date", formatDate(i.reportingDate)],
      ["Basis", o],
      [
        "Budget coverage",
        `cost ${n.coverage.cost} · hours ${n.coverage.hours} · duration ${n.coverage.duration} of ${i.total}`,
      ],
      ["PV source", i.pvSource],
      ["EV history", i.evSource],
      [r, i.acSource],
      [
        "Data pack",
        t.pack
          ? `${t.pack.fileName}: ${t.pack.budgets.length} budgets · ${t.pack.ledger.length} ledger records · ${t.pack.systems.length} systems · ${t.pack.changes.length} changes`
          : "none",
      ],
    ];
    (t.recon &&
      p.push([
        "Reconciliation",
        `budgets ${t.recon.budgets.matched}/${t.recon.budgets.rows} matched (${t.recon.budgets.unmatched.length} unmatched, ${t.recon.budgets.duplicates.length} duplicates) · ledger ${t.recon.ledger.matched}/${t.recon.ledger.rows} (${t.recon.ledger.unmatched.length} unmatched IDs, ${t.recon.ledger.duplicates} duplicate keys)`,
      ]),
      d.kv(p),
      n.exceptions.length &&
        (d.p(`Exceptions (${n.exceptions.length})`, {
          size: 8,
          style: "bold",
        }),
        d.table(
          ["Severity", "Exception"],
          n.exceptions.slice(0, 40).map((g) => [g.severity, g.message]),
          {
            fontSize: 6.8,
            widths: {
              0: 22,
            },
          },
        )),
      d.p("Formulas", {
        size: 8,
        style: "bold",
      }),
      d.bullets(
        [
          "PV = sum of BAC × working hours from planned start to min(t, planned finish) ÷ planned working hours, per activity calendar",
          "EV = sum of BAC × earned % (earning rule per activity; default the programme's % complete)",
          `AC = sum of recorded actuals (ledger, then data-pack actuals, then assignments)${t.basis === "duration" ? "; duration basis: working hours elapsed since actual start" : ""}`,
          "SV = EV − PV · CV = EV − AC · SPI = EV ÷ PV · CPI = EV ÷ AC, all from totals",
          "ETC = BAC − EV (or ÷ CPI, ÷ CPI×SPI) · EAC = AC + ETC · VAC = BAC − EAC · TCPI = (BAC − EV) ÷ (BAC − AC)",
          "ES = instant when cumulative PV equals today's EV (exact calendar curve) · SPI(t) = ES ÷ AT · IEAC(t) = PD ÷ SPI(t)",
        ],
        7.2,
      ),
      d.p("Limits", {
        size: 8,
        style: "bold",
      }),
      d.bullets(
        [
          "Not an EVMS: the report is built from the files supplied and states where values are reconstructed or missing.",
          "Missing is not zero: activities without a budget in the chosen basis are excluded and counted; AC without actuals is 'not recorded'.",
          "Without a baseline, PV follows current dates and SV measures slippage inside this update only.",
          "Reconstructed histories (no period ledger) are uniform over working time between actual dates.",
          "Actuals are what the data pack calls actuals; commitments and payments are not mixed in.",
        ],
        7.2,
      ));
  }
  return (
    d.guide({
      intro:
        "Earned value compares what was planned, what was achieved and what it took, all in one unit (hours, cost or duration). Everything here is derived from the programme and the data pack you supplied.",
      sections: [
        {
          title: "Headline",
          text: "The key figures at the reporting date, the S-curve and a table restating each one.",
        },
        {
          title: "S-curves & period values",
          text: "Cumulative planned, earned and actual curves with the early–late envelope, plus the same values per period.",
        },
        {
          title: "Labour & productivity",
          text: "Earned ÷ actual hours by period and trade, and the rate needed to finish on the target date.",
        },
        {
          title: "Progress by group",
          text: "The same measures rolled up by WBS or data-pack dimension, with ratios recomputed from each group's totals.",
        },
        {
          title: "Systems & equipment",
          text: "Gate status per system with evidence references, expected dates from the programme and conflicts.",
        },
        {
          title: "Forecast & recovery",
          text: "Estimates at completion by method, time forecasts by method, and the required rate.",
        },
        {
          title: "Data, formulas & limits",
          text: "Where every number comes from, what was reconstructed, and what the report does not claim.",
        },
      ],
      terms: [
        ["BAC", "Budget at completion: the total budget of the activities that carry one, in the chosen basis."],
        [
          "PV (planned value)",
          "The share of BAC that should have been earned by the reporting date, time-phased over each activity's calendar.",
        ],
        ["EV (earned value)", "The share of BAC earned so far: BAC × earned %, using each activity's earning rule."],
        [
          t.basis === "duration" ? "Elapsed" : "AC (actual)",
          t.basis === "duration"
            ? "Working time elapsed on started activities (duration basis has no cost or labour actuals)."
            : "Actual hours or cost recorded to date.",
        ],
        ["SV / SPI", "Schedule variance EV − PV and index EV ÷ PV; below 1.0 means behind the plan."],
        [
          t.basis === "duration" ? "DV / DPI" : "CV / CPI",
          t.basis === "duration"
            ? "Earned duration minus elapsed, and their ratio; below 1.0 means activities take longer than planned."
            : "Cost variance EV − AC and index EV ÷ AC; below 1.0 means over budget.",
        ],
        [
          "ES / SPI(t)",
          "Earned schedule: the date the planned curve reached today's EV; SPI(t) = ES ÷ actual time. Stays meaningful late in the programme when SPI drifts to 1.0.",
        ],
        [
          "ETC / EAC / VAC",
          "Estimate to complete, estimate at completion (AC + ETC) and variance at completion (BAC − EAC).",
        ],
        [
          "TCPI",
          "Performance needed on the remaining work to finish on BAC; above 1.0 means better than budget is required.",
        ],
        ["IEAC(t)", "Independent time estimate: planned duration ÷ SPI(t)."],
        ["% complete", "The programme's own duration-weighted progress, independent of budgets."],
        [
          "Reconstructed",
          "History spread over actual dates because no period ledger was supplied; dashed on the charts.",
        ],
        [
          "Required / demonstrated rate",
          "Value per week needed to hit the target vs value per week achieved in the recent window (labelled 'estimated' when the history is reconstructed).",
        ],
      ],
      notes: [
        "Missing is not zero: activities without a budget are excluded and counted in coverage.",
        "Ratios are always computed from totals, never averaged across activities.",
        "Without a baseline programme, PV follows current dates and schedule variance only measures slippage inside this update.",
        "This is not an EVMS-compliant system; it reports from the files supplied and says where values are reconstructed.",
      ],
    }),
    d.finish()
  );
}
export { vu, bu, SCurveChart, evmPdf };
