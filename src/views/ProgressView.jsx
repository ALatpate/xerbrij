import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { WorkCalendar } from "../engine/cpm.js";
import { readScheduleFile } from "../readers/index.js";
import { PDF_COLOURS, PdfReport } from "../reports/pdf.js";
import { boldCell, headerCell, writeXlsx } from "../reports/xlsx.js";
import { FileDrop, downloadFile } from "../ui/shell.jsx";
import { programmeName, revisionOf } from "../core/names.js";
import { CHART, Chart, chartToPdf, xgFit } from "../ui/report-charts.jsx";
import { formatDay, formatNumber } from "../core/format.js";
import { xcM } from "./CompareView.jsx";
import { WORK_TYPES, XD_BUF, xdGroup } from "../decide/engine.js";
import { openFiles, useOpenFiles, xdD, xdPc } from "./DecisionsView.jsx";
import { sheetHeader } from "../app/brand.js";
import { wantedSample } from "./HomeView.jsx";
/* ===== progress check: several updates of one programme ===== */
function checkProgress(L) {
  const O = [...L].sort(
      (a, b) => (parseDateTime(a.sch.dataDate || "") || 0) - (parseDateTime(b.sch.dataDate || "") || 0),
    ),
    U = O.map((f, k) => {
      const s = f.sch,
        H = new Map(s.calendars.map((c) => [c.id, c.hoursPerDay || 8])),
        A = new Map();
      for (const a of s.activities)
        if (!a.summary && a.activityType !== "WBS Summary" && !a.inactive) A.set(a.id.trim(), a);
      let e = -Infinity;
      for (const a of A.values()) {
        const v = xcM(a.actualFinish || a.finish);
        v > e && (e = v);
      }
      const st = f.name.replace(/\.[^.]+$/, "");
      return {
        f,
        s,
        A,
        h: (a) => H.get(a.calendarId) || 8,
        dd: xcM(s.dataDate),
        end: e,
        l: revisionOf(st) || `Update ${k + 1}`,
      };
    }),
    z = U.at(-1),
    u0 = U[0],
    cals = new Map(),
    days = (a, x, y) => {
      if (x == null || y == null || x === y) return 0;
      let c = cals.get(a.calendarId);
      if (!c) {
        c = new WorkCalendar(z.s.calendars.find((q) => q.id === a.calendarId) || z.s.calendars[0], u0.dd || Date.now());
        cals.set(a.calendarId, c);
      }
      return Math.round((c.hoursBetween(x, y) / z.h(a)) * 10) / 10;
    };
  if (new Set(U.map((u) => u.l)).size < U.length)
    U.forEach((u, k) => {
      u.l = u.dd == null ? `Update ${k + 1}` : formatDay(u.dd);
    });
  const fin = (a) => xcM(a.actualFinish || a.finish),
    rep = [...z.A.values()].filter((a) => a.milestone),
    ms = rep
      .map((a) => {
        const v = U.map((u) => {
          const q = u.A.get(a.id.trim());
          return q ? fin(q) : null;
        });
        let n = 0,
          p = null;
        for (const x of v) {
          if (x == null) continue;
          p != null && days(a, p, x) > 0.5 && n++;
          p = x;
        }
        const f0 = v.find((x) => x != null);
        return {
          id: a.id,
          name: a.name,
          v,
          n,
          d: days(a, f0, v.at(-1)),
          done: !!a.actualFinish,
        };
      })
      .filter((m) => m.v.filter((x) => x != null).length > 1);
  const T = [];
  let cut = [],
    rew = [],
    gone = [],
    stall = [];
  for (let k = 1; k < U.length; k++) {
    const a = U[k - 1],
      b = U[k];
    let pf = 0,
      df = 0,
      ps = 0,
      ds = 0,
      kd = 0,
      kn = 0;
    const c1 = b.dd;
    for (const [id, x] of a.A) {
      const y = b.A.get(id);
      if (!y) {
        x.actualStart &&
          gone.push({
            id,
            name: x.name,
            u: b.l,
            what: `Had started ${formatDay(xcM(x.actualStart))}, then deleted`,
          });
        continue;
      }
      if (c1 != null && !x.actualFinish) {
        const f = xcM(x.finish);
        if (f != null && f <= c1) {
          pf++;
          y.actualFinish && df++;
        }
        if (!x.actualStart && !x.milestone) {
          const s = xcM(x.start);
          if (s != null && s < c1) {
            ps++;
            y.actualStart && ds++;
          }
        }
      }
      const p0 = x.durationHours / a.h(x),
        p1 = y.durationHours / b.h(y);
      if (!y.actualStart && !x.actualStart && !x.milestone && p0 - p1 > 0.5) {
        kn++;
        kd += p0 - p1;
        cut.push({
          id,
          name: x.name,
          u: b.l,
          d: p0 - p1,
          pc: 1 - p1 / p0,
          what: `${formatNumber(p0)} to ${formatNumber(p1)} days`,
        });
      }
      for (const [q, l] of [
        ["actualStart", "Actual start"],
        ["actualFinish", "Actual finish"],
      ]) {
        const u = xcM(x[q]),
          v = xcM(y[q]);
        u != null &&
          (v == null || Math.abs(v - u) > 36e5) &&
          rew.push({
            id,
            name: x.name,
            u: b.l,
            what: v == null ? `${l} ${formatDay(u)} removed` : `${l} ${formatDay(u)} changed to ${formatDay(v)}`,
          });
      }
      if (
        x.actualStart &&
        !x.actualFinish &&
        y.actualStart &&
        !y.actualFinish &&
        x.remainingHours > 0 &&
        Math.abs((x.remainingHours || 0) - (y.remainingHours || 0)) < 0.02 &&
        !/Level of Effort/.test(y.activityType || "")
      )
        stall.push({
          id,
          name: x.name,
          u: b.l,
          what: `${formatNumber(y.remainingHours / b.h(y))} days left in both updates`,
        });
    }
    const cE = new WorkCalendar(b.s.calendars.find((c) => c.isDefault) || b.s.calendars[0], b.dd || Date.now());
    T.push({
      from: a.l,
      to: b.l,
      pf,
      df,
      ps,
      ds,
      kn,
      kd,
      slip: a.end === b.end ? 0 : Math.round((cE.hoursBetween(a.end, b.end) / cE.hoursPerDay) * 10) / 10,
      dd: b.dd,
      end: b.end,
    });
  }
  const m =
    O.length > 1 && z.A.size ? [...u0.A.keys()].filter((id) => z.A.has(id)).length / Math.min(z.A.size, u0.A.size) : 1;
  cut.sort((x, y) => y.d - x.d);
  const key = ms.filter((q) => !q.done),
    slip = key.filter((q) => q.d > 0.5).sort((x, y) => y.n - x.n || y.d - x.d);
  const seen = new Set(),
    S = slip.filter((q) => {
      const j = q.name.replace(/\s*\([^)]*\)\s*$/, "").toLowerCase();
      return !seen.has(j) && seen.add(j);
    });
  return {
    U,
    ms,
    slip: S,
    T,
    cut,
    rew,
    gone,
    stall,
    match: m,
    move: Math.round(T.reduce((x, q) => x + q.slip, 0) * 10) / 10,
    held: T.filter((q) => q.kd > 5 && q.slip <= 0.5),
    pf: T.reduce((x, q) => x + q.pf, 0),
    df: T.reduce((x, q) => x + q.df, 0),
    ps: T.reduce((x, q) => x + q.ps, 0),
    ds: T.reduce((x, q) => x + q.ds, 0),
  };
}
function progressFindings(r) {
  const L = [],
    many = r.slip.filter((m) => m.n > 1),
    z = r.U.at(-1);
  L.push([
    r.move > 0.5 ? "bad" : "good",
    r.move > 0.5
      ? `The finish has slipped by ${xdD(r.move)} over ${r.T.length} update${r.T.length === 1 ? "" : "s"}`
      : r.move < -0.5
        ? `The finish has come in by ${xdD(r.move)}`
        : "The finish has held",
    `${formatDay(r.U[0].end)} in ${r.U[0].l}, ${formatDay(z.end)} in ${z.l}.`,
  ]);
  if (many.length)
    L.push([
      "bad",
      `${many.length} milestone${many.length === 1 ? " has" : "s have"} slipped more than once`,
      `Worst: ${many[0].name}, ${many[0].n} times, ${xdD(many[0].d)} in total.`,
    ]);
  if (r.pf >= 5) {
    const p = r.df / r.pf;
    L.push([
      p < 0.6 ? "bad" : p < 0.85 ? "warn" : "good",
      `${xdPc(p)} of the work due to finish did finish`,
      `${r.df.toLocaleString("en-GB")} of ${r.pf.toLocaleString("en-GB")} activities due between updates. ${r.ps ? `${xdPc(r.ds / r.ps)} of the planned starts were made.` : ""}`,
    ]);
  }
  if (r.held.length) {
    const h = r.held[0];
    L.push([
      "bad",
      h.slip < -0.5
        ? `The finish came in by ${xdD(h.slip)} in ${h.to}, with shorter durations`
        : `Durations were cut while the finish held in ${h.to}`,
      `${h.kn} activit${h.kn === 1 ? "y" : "ies"} not yet started lost ${xdD(h.kd)} between them. Ask what makes the shorter durations possible.`,
    ]);
  } else if (r.cut.length)
    L.push([
      "warn",
      `${r.cut.length} future duration${r.cut.length === 1 ? " was" : "s were"} cut`,
      "Ask what makes the shorter durations possible.",
    ]);
  if (r.rew.length)
    L.push([
      "bad",
      `${r.rew.length} actual date${r.rew.length === 1 ? " was" : "s were"} changed after being reported`,
      "Actual dates should not change once issued. Ask for the site records.",
    ]);
  if (r.gone.length)
    L.push(["bad", `${r.gone.length} activit${r.gone.length === 1 ? "y was" : "ies were"} deleted after starting`, ""]);
  if (r.stall.length)
    L.push([
      "warn",
      `${r.stall.length} started activit${r.stall.length === 1 ? "y shows" : "ies show"} no progress between updates`,
      "The remaining duration did not change.",
    ]);
  if (r.match < 0.5)
    L.unshift(["bad", "Fewer than half of the activity IDs match", "These may not be updates of the same programme."]);
  return L;
}
/* forecast date of a milestone at each update: up means later */
function trendChart(g, D) {
  const W = g.W,
    L = 74,
    R = 300,
    T = 18,
    H = 186,
    X0 = D.x[0],
    X1 = D.x.at(-1),
    v = D.rows.flatMap((r) => r.v.filter((q) => q != null)),
    a = Math.min(...v),
    b = Math.max(...v),
    pad = Math.max(864e5 * 10, (b - a) * 0.08),
    lo = a - pad,
    hi = b + pad,
    X = (t) => L + (W - L - R) * (X1 === X0 ? 0 : (t - X0) / (X1 - X0)),
    Y = (t) => H - ((H - T) * (t - lo)) / (hi - lo),
    mo = (hi - lo) / 2629e6,
    st = mo > 60 ? 24 : mo > 30 ? 12 : mo > 14 ? 6 : mo > 6 ? 3 : mo > 2.5 ? 1 : 0;
  if (st) {
    const d0 = new Date(lo);
    for (
      let d = new Date(Date.UTC(d0.getUTCFullYear(), Math.ceil((d0.getUTCMonth() + 0.01) / st) * st, 1));
      +d <= hi;
      d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + st, 1))
    ) {
      g.line(L, Y(+d), W - R, Y(+d), CHART.grid);
      g.text(
        d.toLocaleDateString("en-GB", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        }),
        L - 10,
        Y(+d) + 4,
        11,
        CHART.mut,
        "end",
      );
    }
  } else
    for (const t of [a, b]) {
      g.line(L, Y(t), W - R, Y(t), CHART.grid);
      g.text(
        new Date(t).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }),
        L - 10,
        Y(t) + 4,
        11,
        CHART.mut,
        "end",
      );
    }
  const pl = [];
  D.rows
    .map((r, i) => ({
      r,
      i,
      y: Y(r.v.at(-1)),
    }))
    .sort((p, q) => p.y - q.y)
    .forEach((q) => {
      const y = Math.max(q.y, (pl.at(-1)?.t ?? -99) + 17);
      pl.push({
        ...q,
        t: y,
      });
    });
  const ov = (pl.at(-1)?.t ?? 0) - H;
  if (ov > 0)
    for (let i = pl.length - 1, m = H; i >= 0; i--) {
      pl[i].t = Math.min(pl[i].t, m);
      m = pl[i].t - 17;
    }
  D.rows
    .map((r, i) => [r, i])
    .reverse()
    .forEach(([r, i]) => {
      const c = i ? "#a7a1c1" : CHART.critical;
      let p = null;
      r.v.forEach((q, k) => {
        if (q == null) return;
        p && g.line(X(D.x[p[0]]), Y(p[1]), X(D.x[k]), Y(q), c, i ? 2 : 3);
        p = [k, q];
      });
      r.v.forEach(
        (q, k) => q != null && g.mark("c", X(D.x[k]), Y(q), i ? 4 : 5.5, c, `${r.l}: ${formatDay(q)} in ${D.n[k]}`),
      );
    });
  pl.forEach((q) => {
    g.text(xgFit(`${q.r.l}`, R - 74, 12), W - R + 18, q.t + 4, 12, CHART.ink, "start", !q.i);
    g.text(q.r.t, W, q.t + 4, 12, CHART.ink, "end", 1);
  });
  let lx = -99;
  D.x.forEach((t, k) => {
    const x = X(t);
    if (x - lx < 84 && k < D.x.length - 1) return;
    if (k === D.x.length - 1 && x - lx < 84 && k) return;
    lx = x;
    g.text(D.n[k], x, H + 20, 11, CHART.mut, "middle");
  });
  return H + 28;
}
const prTrend = (r) => {
    const s = r.slip.filter((m) => m.v.at(-1) != null).slice(0, 6);
    return s.length && r.U.every((u) => u.dd != null) && r.U.length > 1
      ? {
          x: r.U.map((u) => u.dd),
          n: r.U.map((u) => u.l),
          rows: s.map((m) => ({
            l: m.name,
            v: m.v,
            t: `+${formatNumber(m.d)} d`,
          })),
        }
      : null;
  },
  prName = (r, x) => `${programmeName(r.U.at(-1).f.name.replace(/\.[^.]+$/, ""))} - Progress Check.${x}`,
  PR_T = [
    ["cut", "Durations cut"],
    ["rew", "Actual dates changed"],
    ["gone", "Started, then deleted"],
    ["stall", "No progress"],
  ],
  prMs = (r, n) => [...r.slip, ...r.ms.filter((m) => !m.done && !r.slip.includes(m) && !(m.d > 0.5))].slice(0, n);
function progressPdf(r) {
  const z = r.U.at(-1),
    f = new PdfReport({
      title: "Progress Check",
      project: programmeName(z.f.name.replace(/\.[^.]+$/, "")),
      preparedBy: preparedByText(),
    }),
    sg = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + formatNumber(Math.abs(v));
  f.cover(
    programmeName(z.f.name.replace(/\.[^.]+$/, "")),
    `Progress check · ${r.U[0].l} to ${z.l}`,
    [
      ["Updates", String(r.U.length)],
      ["First data date", formatDay(r.U[0].dd)],
      ["Last data date", formatDay(z.dd)],
      ["Finish", formatDay(z.end)],
    ],
    {
      v: sg(r.move),
      l: "working days on the finish",
    },
  );
  f.h2("Summary");
  f.lines(
    progressFindings(r).map((k) => ({
      text: k[1],
      sub: k[2],
      tone: k[0],
    })),
  );
  const q = prTrend(r);
  if (q) {
    f.h2(
      "Milestones that keep moving",
      "Forecast date at each update. A flat line has held, a rising line is slipping.",
      50,
    );
    chartToPdf(f, trendChart, q);
  }
  f.h2("Each update", "", 30);
  f.table(
    ["From", "To", "Finish", "Moved, days", "Finishes made", "Starts made", "Days cut"],
    r.T.map((t) => [
      t.from,
      t.to,
      formatDay(t.end),
      sg(t.slip),
      t.pf ? `${t.df} of ${t.pf}` : "",
      t.ps ? `${t.ds} of ${t.ps}` : "",
      t.kd ? formatNumber(t.kd) : "",
    ]),
    {
      align: {
        3: "right",
        4: "right",
        5: "right",
        6: "right",
      },
      fontSize: 7.8,
    },
  );
  f.h2("Milestones", "", 30);
  const U = r.U.length > 5 ? [r.U[0], ...r.U.slice(-4)] : r.U,
    ix = U.map((u) => r.U.indexOf(u));
  f.table(
    ["Milestone", ...U.map((u) => u.l), "Slips", "Days"],
    prMs(r, 30).map((m) => [m.name, ...ix.map((i) => (m.v[i] == null ? "" : formatDay(m.v[i]))), String(m.n), sg(m.d)]),
    {
      widths: Object.fromEntries([...ix.map((_, i) => [i + 1, 22]), [ix.length + 1, 12], [ix.length + 2, 14]]),
      align: {
        [ix.length + 1]: "right",
        [ix.length + 2]: "right",
      },
      fontSize: 7,
    },
  );
  for (const [k, l] of PR_T)
    if (r[k].length) {
      f.h2(`${l}: ${r[k].length.toLocaleString("en-GB")}`, "", 30);
      f.table(
        ["Activity ID", "Activity", "Update", "Finding"],
        r[k].slice(0, 25).map((x) => [x.id, x.name, x.u, x.what]),
        {
          widths: {
            0: 40,
            2: 26,
            3: 60,
          },
          fontSize: 7.2,
        },
      );
      r[k].length > 25 &&
        f.p(`${(r[k].length - 25).toLocaleString("en-GB")} more are in the Excel file.`, {
          size: 7.4,
          color: PDF_COLOURS.muted,
        });
    }
  return f.finish();
}
function progressXlsx(r) {
  const sh = (name, title, rows, widths, fr) => {
    const h = sheetHeader(title, r.U.map((u) => u.f.name).join(", "));
    return {
      name,
      rows: [...h.rows, [], ...rows],
      widths,
      images: h.images,
      merges: h.merges,
      rowHeights: h.rowHeights,
      freeze: fr,
    };
  };
  return writeXlsx(
    [
      sh(
        "Summary",
        "PROGRESS CHECK",
        [
          ...progressFindings(r).map((k) => [boldCell(k[1]), k[2]]),
          [],
          [
            "From",
            "To",
            "Finish",
            "Moved, days",
            "Finishes due",
            "Finishes made",
            "Starts due",
            "Starts made",
            "Days cut",
          ].map((x) => headerCell(x)),
          ...r.T.map((t) => [
            t.from,
            t.to,
            formatDay(t.end),
            t.slip,
            t.pf,
            t.df,
            t.ps,
            t.ds,
            Math.round(t.kd * 10) / 10,
          ]),
        ],
        [54, 40, 16, 14, 14, 14, 14, 14, 12],
      ),
      sh(
        "Milestones",
        "MILESTONES",
        [
          ["Activity ID", "Milestone", ...r.U.map((u) => u.l), "Times slipped", "Days"].map((x) => headerCell(x)),
          ...r.ms.map((m) => [m.id, m.name, ...m.v.map((v) => (v == null ? "" : formatDay(v))), m.n, m.d]),
        ],
        [26, 56, ...r.U.map(() => 16), 14, 10],
        4,
      ),
      ...PR_T.filter(([k]) => r[k].length).map(([k, l]) =>
        sh(
          l,
          l.toUpperCase(),
          [
            ["Activity ID", "Activity", "Update", "Finding"].map((x) => headerCell(x)),
            ...r[k].map((x) => [x.id, x.name, x.u, x.what]),
          ],
          [28, 60, 18, 50],
          4,
        ),
      ),
    ],
    {
      title: "Progress Check",
    },
  );
}
function ProgressView() {
  const [L, setL] = React.useState([]),
    [busy, setBusy] = React.useState(""),
    [err, setErr] = React.useState(""),
    [tab, setTab] = React.useState("cut"),
    pool = useOpenFiles(),
    add = (l) => setL((q) => [...q.filter((x) => !l.some((y) => y.name === x.name)), ...l].slice(-12));
  React.useEffect(() => {
    const h = () => {
      if (wantedSample.many.length < 2) return;
      const l = wantedSample.many.map((n) => openFiles.find((q) => q.name === n)).filter(Boolean);
      l.length > 1 && setL(l);
    };
    h();
    window.addEventListener("xb-sample", h);
    return () => window.removeEventListener("xb-sample", h);
  }, []);
  const load = async (fl) => {
    setErr("");
    const o = [];
    for (const f of fl.slice(0, 12)) {
      setBusy(`Reading ${f.name}…`);
      await new Promise((r) => setTimeout(r, 15));
      try {
        const r = await readScheduleFile(f);
        if (!r.schedule) throw new Error(r.issues?.[0]?.message || "could not be read");
        o.push({
          name: f.name,
          sch: r.schedule,
          kind: r.detected,
        });
      } catch (e) {
        setErr(`${f.name}: ${e.message}`);
      }
    }
    add(o);
    setBusy("");
  };
  const r = React.useMemo(() => {
      if (L.length < 2) return null;
      try {
        return checkProgress(L);
      } catch (e) {
        return {
          err: e.message,
        };
      }
    }, [L]),
    ok = r && !r.err;
  React.useEffect(() => {
    ok && !r[tab].length && setTab(PR_T.find(([k]) => r[k].length)?.[0] || "cut");
  }, [r]);
  const say = ok ? progressFindings(r) : [],
    sg = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + formatNumber(Math.abs(v)),
    q = ok && prTrend(r),
    rest = pool.filter((p) => !L.some((x) => x.name === p.name)),
    dl = (x) => {
      try {
        x === "pdf"
          ? downloadFile(progressPdf(r), prName(r, "pdf"), "application/pdf")
          : downloadFile(
              progressXlsx(r),
              prName(r, "xlsx"),
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            );
      } catch (e) {
        setErr("Export failed: " + e.message);
      }
    };
  return (
    <div className="view-shell xt">
      <section className="workspace-card">
        <div className="xt-lh">
          <div>
            <h2>Progress check</h2>
            <p>
              Add two or more updates of the same programme. It shows which milestones keep slipping, which durations
              were cut, and whether reported dates were changed later.
            </p>
          </div>
          {ok && (
            <div className="xt-ex">
              <button className="button primary small" onClick={() => dl("pdf")}>
                PDF report
              </button>
              <button className="button secondary small" onClick={() => dl("xlsx")}>
                Excel
              </button>
              <button
                className="button secondary small"
                onClick={() => {
                  setL([]);
                  setErr("");
                }}
              >
                Clear
              </button>
            </div>
          )}
        </div>
        {React.createElement(FileDrop, {
          onFiles: load,
          multiple: true,
          compact: L.length > 0,
          title: L.length ? "Add another update" : "Drop the updates here",
          hint: "Up to 12 files. They are put in order by data date",
        })}
        {rest.length > 0 && (
          <p className="xs-l">
            Already open:{" "}
            {rest.map((x) => (
              <button key={x.name} className="xv-chip" onClick={() => add([x])}>
                {x.name}
              </button>
            ))}
          </p>
        )}
        {L.length > 0 && (
          <div className="pr-f">
            {(ok ? r.U.map((u) => u.f) : L).map((f) => (
              <span key={f.name}>
                <b>{f.name}</b>
                <em>data date {formatDay(xcM(f.sch.dataDate))}</em>
                <button aria-label={`Remove ${f.name}`} onClick={() => setL(L.filter((x) => x.name !== f.name))}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {L.length === 1 && <p className="xt-n">Add at least one more update.</p>}
        {busy && <p className="engine-line">{busy}</p>}
        {(err || r?.err) && <p className="xt-m bad">{err || r.err}</p>}
      </section>
      {ok && (
        <>
          <section className={"workspace-card xt-win" + (say[0][0] === "bad" ? " close" : "")}>
            <div>
              <span>
                {r.U[0].l} to {r.U.at(-1).l}
              </span>
              <h2>{say[0][1]}</h2>
              <p>{say[0][2]}</p>
            </div>
            <strong>
              {sg(r.move)}
              <small>working days</small>
            </strong>
          </section>
          {say.length > 1 && (
            <section className="workspace-card">
              <div className="xt-h">
                <h3>What to ask about</h3>
              </div>
              {say.slice(1).map((k, i) => (
                <div key={i} className={"xd-l " + k[0]}>
                  <b>{k[1]}</b>
                  <span>{k[2]}</span>
                </div>
              ))}
            </section>
          )}
          {q && (
            <section className="workspace-card">
              <div className="xt-h">
                <h3>Milestones that keep moving</h3>
              </div>
              <p className="xt-n">Forecast date at each update. A flat line has held, a rising line is slipping.</p>
              <Chart draw={trendChart} data={q} label="Forecast date of each milestone at each update" />
            </section>
          )}
          <section className="workspace-card">
            <div className="xt-h">
              <h3>Each update</h3>
            </div>
            <div className="xt-sc">
              <table className="xt-c xc-t">
                <thead>
                  <tr>
                    <th>Update</th>
                    <th>Finish</th>
                    <th>Moved, days</th>
                    <th>Finishes made</th>
                    <th>Starts made</th>
                    <th>Days cut</th>
                  </tr>
                </thead>
                <tbody>
                  {r.T.map((t, i) => (
                    <tr key={i}>
                      <td>
                        {t.from} to {t.to}
                      </td>
                      <td>{formatDay(t.end)}</td>
                      <td className={t.slip > 0.5 ? "xt-badt" : ""}>{sg(t.slip)}</td>
                      <td>{t.pf ? `${t.df} of ${t.pf}` : "–"}</td>
                      <td>{t.ps ? `${t.ds} of ${t.ps}` : "–"}</td>
                      <td>{t.kd ? formatNumber(t.kd) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="workspace-card">
            <div className="xt-h">
              <h3>Milestones</h3>
            </div>
            <div className="xt-sc">
              <table className="xt-c">
                <thead>
                  <tr>
                    <th>Milestone</th>
                    {r.U.map((u, i) => (
                      <th key={i}>{u.l}</th>
                    ))}
                    <th>Times slipped</th>
                    <th>Days</th>
                  </tr>
                </thead>
                <tbody>
                  {prMs(r, 40).map((m) => (
                    <tr key={m.id}>
                      <td>{m.name}</td>
                      {m.v.map((v, i) => (
                        <td key={i}>{v == null ? "–" : formatDay(v)}</td>
                      ))}
                      <td>{m.n}</td>
                      <td className={m.d > 0.5 ? "xt-badt" : ""}>{sg(m.d)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {PR_T.some(([k]) => r[k].length) && (
            <section className="workspace-card">
              <div className="xc-tabs">
                {PR_T.map(([k, l]) => (
                  <button key={k} className={tab === k ? "on" : ""} disabled={!r[k].length} onClick={() => setTab(k)}>
                    {l} <b>{r[k].length.toLocaleString("en-GB")}</b>
                  </button>
                ))}
              </div>
              <div className="xt-sc">
                <table className="xt-c">
                  <thead>
                    <tr>
                      <th>Activity ID</th>
                      <th>Activity</th>
                      <th>Update</th>
                      <th>Finding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r[tab].slice(0, 200).map((x, i) => (
                      <tr key={i}>
                        <td>{x.id}</td>
                        <td>{x.name}</td>
                        <td>{x.u}</td>
                        <td>{x.what}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {r[tab].length > 200 && (
                <p className="xt-n">{(r[tab].length - 200).toLocaleString("en-GB")} more are in the Excel file.</p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
/* ===== risk ranges from finished work ===== */
function measureRanges(base, now) {
  const own = !base,
    A = own ? null : new Map(base.sch.activities.map((a) => [a.id.trim(), a])),
    C = new Map(),
    V = WORK_TYPES.map(() => []);
  let done = 0;
  for (const z of now.sch.activities) {
    if (
      z.summary ||
      z.milestone ||
      !z.actualStart ||
      !z.actualFinish ||
      /Level of Effort|WBS Summary/.test(z.activityType || "") ||
      XD_BUF.test(z.name)
    )
      continue;
    done++;
    const x = own ? z : A.get(z.id.trim());
    if (!x) continue;
    let c = C.get(z.calendarId);
    if (!c) {
      c = new WorkCalendar(
        now.sch.calendars.find((q) => q.id === z.calendarId) || now.sch.calendars[0],
        parseDateTime(z.actualStart),
      );
      C.set(z.calendarId, c);
    }
    let p;
    if (own) {
      const s = parseDateTime(z.baselineStart || ""),
        f = parseDateTime(z.baselineFinish || "");
      p = Number.isFinite(s) && Number.isFinite(f) ? c.hoursBetween(s, f) : NaN;
    } else p = x.durationHours;
    const a = c.hoursBetween(parseDateTime(z.actualStart), parseDateTime(z.actualFinish));
    if (!(p >= 2 * (c.hoursPerDay || 8)) || !(a > 0)) continue;
    V[xdGroup(z.name)].push(a / p);
  }
  return {
    done,
    src: now.name,
    G: WORK_TYPES.map((g, k) => {
      const s = V[k].sort((a, b) => a - b),
        n = s.length,
        q = (p) => {
          const i = p * (n - 1),
            l = Math.floor(i);
          return s[l] + (s[Math.min(n - 1, l + 1)] - s[l]) * (i - l);
        };
      return n < 20
        ? {
            n,
          }
        : {
            n,
            lo: Math.max(-90, Math.min(0, Math.round((q(0.1) - 1) * 100))),
            hi: Math.min(400, Math.max(0, Math.round((q(0.9) - 1) * 100))),
            mid: Math.round((q(0.5) - 1) * 100),
          };
    }),
  };
}
function MeasuredRanges({ S, setS }) {
  const [on, setOn] = React.useState(false),
    pool = useOpenFiles(),
    [a, setA] = React.useState(""),
    [b, setB] = React.useState(""),
    [err, setErr] = React.useState(""),
    [busy, setBusy] = React.useState(false),
    F = (n) => pool.find((x) => x.name === n),
    own = (f) => f?.sch.activities.some((x) => x.baselineFinish),
    load = async (fl) => {
      setErr("");
      setBusy(true);
      const o = [];
      for (const f of fl.slice(0, 2)) {
        try {
          const r = await readScheduleFile(f);
          if (!r.schedule) throw new Error("could not be read");
          o.push(f.name);
        } catch (e) {
          setErr(`${f.name}: ${e.message}`);
        }
      }
      setBusy(false);
      const l = o
        .map(F2)
        .filter(Boolean)
        .sort((x, y) => (x.sch.dataDate || "").localeCompare(y.sch.dataDate || ""));
      if (l.length === 2) {
        setA(l[0].name);
        setB(l[1].name);
      } else if (l.length === 1) {
        b && b !== l[0].name ? setA(l[0].name) : setB(l[0].name);
      }
    },
    F2 = (n) => openFiles.find((x) => x.name === n);
  const now = F(b),
    base = a === "*" ? null : F(a),
    r = React.useMemo(() => {
      if (!now || (!base && a !== "*") || a === b) return null;
      try {
        return measureRanges(base, now);
      } catch {
        return null;
      }
    }, [now, base, a, b]),
    any = r?.G.some((g) => g.n >= 20);
  if (!on)
    return (
      <p className="xt-n xl-o">
        <button className="link-button" onClick={() => setOn(true)}>
          Work these out from a finished programme
        </button>
      </p>
    );
  return (
    <div className="xl">
      <div className="xt-h">
        <h3>Ranges from finished work</h3>
        <button className="link-button" onClick={() => setOn(false)}>
          Close
        </button>
      </div>
      <p className="xt-n">
        Add the baseline and the latest update of a job that is finished or well under way. The planned and actual
        durations of its completed activities set the ranges.
      </p>
      {React.createElement(FileDrop, {
        onFiles: load,
        multiple: true,
        compact: true,
        title: "Drop the baseline and the latest update",
        hint: "They stay on this device",
      })}
      {busy && <p className="engine-line">Reading…</p>}
      {err && <p className="xt-m bad">{err}</p>}
      {pool.length > 0 && (
        <div className="ic-o">
          <label>
            Baseline
            <select value={a} onChange={(e) => setA(e.target.value)}>
              <option value="">Choose</option>
              {own(now) && <option value="*">Baseline saved in the latest update</option>}
              {pool.map((x) => (
                <option key={x.name} value={x.name}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Latest update
            <select value={b} onChange={(e) => setB(e.target.value)}>
              <option value="">Choose</option>
              {pool.map((x) => (
                <option key={x.name} value={x.name}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {r && (
        <>
          <table className="xt-c xc-t">
            <thead>
              <tr>
                <th>Type of work</th>
                <th>Completed activities</th>
                <th>Usual result</th>
                <th>Range</th>
              </tr>
            </thead>
            <tbody>
              {r.G.map((g, k) => (
                <tr key={k}>
                  <td>{WORK_TYPES[k][1]}</td>
                  <td>{g.n}</td>
                  <td>
                    {g.n < 20
                      ? "–"
                      : g.mid === 0
                        ? "as planned"
                        : `${Math.abs(g.mid)}% ${g.mid > 0 ? "longer" : "shorter"}`}
                  </td>
                  <td>{g.n < 20 ? "Too few to use, current range kept" : `${g.lo}% to +${g.hi}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {any ? (
            <p>
              <button
                className="button primary small"
                onClick={() => {
                  setS((s) => ({
                    ...s,
                    src: r.src,
                    g: Object.fromEntries(
                      WORK_TYPES.map((g, k) => [g[0], r.G[k].n >= 20 ? [r.G[k].lo, r.G[k].hi] : s.g[g[0]]]),
                    ),
                  }));
                  setOn(false);
                }}
              >
                Use these ranges
              </button>
            </p>
          ) : (
            <p className="xt-m bad">
              {r.done
                ? "No type of work has 20 completed activities that match the baseline and were planned for two days or more."
                : "The latest update has no completed activities."}
            </p>
          )}
          <p className="xt-n">This measures how long work took once it started. It does not measure late starts.</p>
        </>
      )}
    </div>
  );
}
export { ProgressView, MeasuredRanges };
