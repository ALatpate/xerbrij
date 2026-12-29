import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { readScheduleFile } from "../readers/index.js";
import { PDF_COLOURS, PdfReport, formatDate } from "../reports/pdf.js";
import { FileDrop, downloadFile } from "../ui/shell.jsx";
import { programmeName, revisionOf } from "../core/names.js";
import { delayChance, runSimulation } from "../risk/blood.js";
import { CHART, Chart, chartToPdf, xgFit, xgLegend } from "../ui/report-charts.jsx";
import { formatDay, formatNumber } from "../core/format.js";
import {
  KEY_MILESTONE,
  WORK_TYPES,
  XD_ST,
  checkOrders,
  simulationBase,
  simulationDefaults,
  testDelay,
} from "../decide/engine.js";
import { MeasuredRanges } from "./ProgressView.jsx";
import { useSample } from "./HomeView.jsx";
/* ===== files opened in this session, shared by the newer tabs. Memory only, gone on refresh ===== */
const openFiles = [],
  xsSubs = new Set();
function addOpenFile(file, r) {
  const i = openFiles.findIndex((x) => x.name === file.name);
  i >= 0 && openFiles.splice(i, 1);
  openFiles.unshift({
    name: file.name,
    file,
    kind: r.detected,
    sch: r.schedule,
  });
  openFiles.length > 8 && openFiles.pop();
  xsSubs.forEach((f) => f());
}
function useOpenFiles() {
  const [, s] = React.useState(0);
  React.useEffect(() => {
    const f = () => s((v) => v + 1);
    xsSubs.add(f);
    return () => xsSubs.delete(f);
  }, []);
  return openFiles;
}
const xsGo = {
    id: "",
    name: "",
  },
  goTo = (view, id, name) => {
    if (id != null) {
      xsGo.id = id;
      xsGo.name = name || "";
    }
    window.dispatchEvent(
      new CustomEvent("xb-go", {
        detail: {
          view,
          id,
          name,
        },
      }),
    );
  };
const ActivityLink = ({ id, f }) =>
  f && f.kind === "xer" ? (
    <button
      className="link-button xd-id"
      title="Show this activity in the XER file"
      onClick={() => goTo("raw", id, f.name)}
    >
      {id}
    </button>
  ) : (
    <span>{id}</span>
  );
function FilePicker({ f, set, title, text, children }) {
  useSample(f, set);
  const L = useOpenFiles(),
    [busy, setBusy] = React.useState(""),
    [err, setErr] = React.useState("");
  const load = async (fl) => {
    if (!fl[0]) return;
    setErr("");
    setBusy(`Reading ${fl[0].name}…`);
    await new Promise((r) => setTimeout(r, 15));
    try {
      const r = await readScheduleFile(fl[0]);
      if (!r.schedule) throw new Error(r.issues?.[0]?.message || "could not be read");
      set(openFiles.find((x) => x.name === fl[0].name));
    } catch (e) {
      setErr(`${fl[0].name}: ${e.message}`);
    }
    setBusy("");
  };
  const o = L.filter((x) => x.name !== f?.name);
  return (
    <section className="workspace-card">
      <div className="xt-lh">
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <div className="xt-ex">{children}</div>
      </div>
      {React.createElement(FileDrop, {
        onFiles: load,
        compact: !!f,
        title: f ? f.name : "Drop a programme file here",
        hint: f ? "Drop another file to replace it" : "XER, MPP, P6 XML or MS Project XML. It stays on this device",
      })}
      {o.length > 0 && (
        <p className="xs-l">
          Already open:{" "}
          {o.map((x) => (
            <button
              key={x.name}
              className="xv-chip"
              onClick={() => {
                setErr("");
                set(x);
              }}
            >
              {x.name}
            </button>
          ))}
        </p>
      )}
      {busy && <p className="engine-line">{busy}</p>}
      {err && <p className="xt-m bad">{err}</p>}
    </section>
  );
}
/* ===== charts for this tab ===== */
function rangeChart(g, D) {
  const W = g.W,
    L = 300,
    R = 60,
    rh = 34,
    v = D.rows.flatMap((r) => [r.p10, r.p90, r.plan]),
    lo = Math.min(...v),
    hi = Math.max(...v),
    sp = Math.max(864e5, hi - lo),
    X = (t) => L + ((W - L - R) * (t - lo)) / sp,
    H = 48 + D.rows.length * rh;
  xgLegend(
    g,
    [
      ["Planned date", "#140b2e", "d"],
      ["50% to 80% confidence", CHART.critical],
      ["Likely range", "#d4d0e2"],
    ],
    L,
    13,
  );
  const mo = sp / 2629e6,
    st = mo > 72 ? 24 : mo > 30 ? 12 : mo > 14 ? 6 : mo > 6 ? 3 : 1,
    d0 = new Date(lo);
  for (
    let d = new Date(Date.UTC(d0.getUTCFullYear(), Math.ceil((d0.getUTCMonth() + 0.01) / st) * st, 1));
    +d <= hi;
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + st, 1))
  ) {
    g.line(X(+d), 38, X(+d), H, CHART.grid);
    g.text(
      d.toLocaleDateString("en-GB", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }),
      X(+d),
      33,
      10.5,
      CHART.mut,
      "middle",
    );
  }
  D.rows.forEach((r, i) => {
    const y = 60 + i * rh;
    g.text(xgFit(r.l, L - 16, 12.5), 0, y + 4, 12.5, CHART.ink, "start", r.b);
    g.rect(
      X(r.p10),
      y - 3,
      X(r.p90) - X(r.p10),
      6,
      "#d4d0e2",
      `${r.l}: 10% to 90% range, ${formatDay(r.p10)} to ${formatDay(r.p90)}`,
      3,
    );
    g.rect(
      X(r.p50),
      y - 8,
      Math.max(3, X(r.p80) - X(r.p50)),
      16,
      CHART.critical,
      `${r.l}: 50% ${formatDay(r.p50)}, 80% ${formatDay(r.p80)}`,
      3,
    );
    g.mark("d", X(r.plan), y, 6, "#140b2e", `${r.l}: planned ${formatDay(r.plan)}`);
    g.text(`${Math.round(r.ok * 100)}%`, W, y + 4, 13, CHART.ink, "end", 1);
  });
  g.text("On time", W, 33, 10.5, CHART.mut, "end");
  return H + 6;
}
function rankedBars(g, D) {
  const W = g.W,
    L = 430,
    R = 150,
    rh = D.rh || 27,
    mx = Math.max(0.1, ...D.rows.map((r) => r.v));
  D.rows.forEach((r, i) => {
    const y = 6 + i * rh;
    g.text(String(i + 1), 12, y + 14, 12, CHART.mut, "middle");
    g.text(xgFit(r.l, L - 46, 12.5), 28, y + 14, 12.5, CHART.ink);
    const w = ((W - L - R) * r.v) / mx;
    g.rect(L, y + 1, Math.max(2, w), 18, r.c || CHART.critical, `${r.l}: ${r.t}`, 3);
    g.text(r.t, L + w + 8, y + 14, 12, CHART.ink, "start", 1);
  });
  return 8 + D.rows.length * rh;
}
function histogram(g, D) {
  const W = g.W,
    L = 14,
    R = 14,
    H = 190,
    T = 40,
    n = 44,
    s = D.s,
    lo = Math.min(s[0], D.plan),
    hi = Math.max(s[Math.floor(s.length * 0.995)], D.plan),
    sp = Math.max(864e5, hi - lo),
    X = (t) => L + ((W - L - R) * (t - lo)) / sp,
    c = new Array(n).fill(0);
  for (const v of s) v <= hi && c[Math.min(n - 1, Math.floor(((v - lo) / sp) * n))]++;
  const mx = Math.max(...c),
    bw = (W - L - R) / n;
  c.forEach((v, i) => {
    const h = ((H - T) * v) / mx,
      t = lo + ((i + 0.5) / n) * sp;
    g.rect(
      L + i * bw + 1,
      H - h,
      bw - 2,
      h,
      t <= D.plan ? CHART.blue : "#cfcae0",
      `${((100 * v) / s.length).toFixed(1)}% of runs finish around ${formatDay(t)}`,
      2,
    );
  });
  g.line(L, H, W - R, H, CHART.grey);
  const ln = (t, l, y, col, b) => {
    const x = X(t),
      a = x > W * 0.78 ? "end" : "start";
    g.line(x, y + 4, x, H, col, 1.6, !b);
    g.text(`${l} ${formatDay(t)}`, x + (a === "end" ? -5 : 5), y + 10, 11.5, CHART.ink, a, 1);
  };
  ln(D.plan, "Planned", 0, "#140b2e", 1);
  ln(D.p50, "50%", 14, CHART.critical);
  ln(D.p80, "80%", 28, CHART.critical);
  const m0 = new Date(lo),
    st = sp / 2629e6 > 24 ? 6 : 3;
  for (
    let d = new Date(Date.UTC(m0.getUTCFullYear(), (Math.floor(m0.getUTCMonth() / st) + 1) * st, 1));
    +d < hi;
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + st, 1))
  )
    g.text(
      d.toLocaleDateString("en-GB", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }),
      X(+d),
      H + 16,
      10.5,
      CHART.mut,
      "middle",
    );
  return H + 24;
}
/* ===== words ===== */
const xdN = (v) => formatNumber(Math.round(Math.abs(v))),
  xdD = (v) => `${xdN(v)} working day${Math.round(Math.abs(v)) === 1 ? "" : "s"}`,
  xdPc = (v) => `${Math.round(v * 100)}%`;
const xdWhy = (w) => {
  const f = Math.round(w.tf),
    l = w.dur >= 100 ? `long task, ${formatNumber(w.dur)} days` : `${formatNumber(w.dur)} days`;
  return f <= 0
    ? `Critical now, ${l}`
    : `${f} day${f === 1 ? "" : "s"} of float, ${l}${w.dur * 0.25 > f ? ". A normal overrun uses the float" : ""}`;
};
const xdTop = (M) => {
  const s = M.watch.reduce((a, w) => a + w.days, 0);
  let c = 0,
    n = 0;
  for (const w of M.watch) {
    if (c >= 0.8 * s) break;
    c += w.days;
    n++;
  }
  return n;
};
const xdHidden = (M) => M.watch.slice(0, 10).filter((w) => w.tf > 0.01).length;
function delayFindings(B, r, q, goal) {
  const x = B.N[r.i],
    g = B.N[goal],
    a = r.kind === "longer" || x.status === 1 ? `takes ${xdD(r.days)} longer` : `starts ${xdD(r.days)} later`,
    L = [];
  if (q.move < 0.01)
    L.push([
      "good",
      `${g.name} keeps its date: ${formatDay(q.plan)}`,
      `${x.name} ${a}. It has room for ${q.room >= 520 ? "more than 520 working days" : xdD(q.room)} before the date moves.`,
    ]);
  else
    L.push([
      "bad",
      `${g.name} moves by ${xdD(q.move)}, to ${formatDay(q.to)}`,
      `${x.name} ${a}. ${q.room ? `The longest delay that keeps the date is ${xdD(q.room)}.` : "Any delay here moves the date."}`,
    ]);
  if (q.used && q.move > 0.01)
    L.push(
      q.used.move < 0.01
        ? [
            "warn",
            "The date can still hold if the contingency is used",
            `With all contingency and timing holds given up, the longest delay that keeps the date is ${q.roomUsed >= 520 ? "more than 520 working days" : xdD(q.roomUsed)}.`,
          ]
        : ["bad", `Using all the contingency does not save the date`, `It would still be ${xdD(q.used.move)} late.`],
    );
  if (q.near.length) {
    const n = q.near[0];
    L.push([
      "neutral",
      `One way back: shorten ${n.x.name} from ${formatNumber(n.dur)} to ${formatNumber(n.dur - n.days)} days`,
      `That alone restores the date. It has to be agreed before the work starts on ${formatDay(n.by)}.`,
    ]);
  } else if (q.move > 0.01)
    L.push([
      "neutral",
      "No single activity can win the days back",
      "No later activity on this path recovers the date with a cut of 30% or less.",
    ]);
  const s = q.p0 - q.p1;
  q.p0 != null &&
    L.push([
      "neutral",
      s < 0.015
        ? "The chance of meeting the date hardly changes"
        : `The chance of meeting the date falls from ${xdPc(q.p0)} to ${xdPc(q.p1)}`,
      `On average the delay adds ${xdD(q.avg)} once normal overruns elsewhere are allowed for.${s < 0.015 && q.move > 0.01 ? " Other work is likely to run late too, so this does not mean the delay is free." : ""}`,
      1,
    ]);
  return L;
}
/* ===== report ===== */
function decisionPdf(F, B, R, J, dl, O, inner) {
  const t = F.sch,
    stem = F.name.replace(/\.[^.]+$/, ""),
    base = programmeName(stem),
    rev = revisionOf(stem),
    M = R.M[J],
    W = M.watch.slice(0, 10),
    f = new PdfReport({
      title: inner ? "Decision Report (Internal)" : "Decision Report",
      project: base + (rev ? " " + rev : ""),
      preparedBy: preparedByText(),
    }),
    n = xdTop(M),
    hid = xdHidden(M);
  f.cover(
    base,
    `What could move ${M.x.name}${rev ? " · revision " + rev : ""}`,
    [
      ["Data date", t.dataDate ? formatDate(t.dataDate) : "Not set"],
      ["Planned date", formatDay(M.plan)],
      ["Open activities", B.open.length.toLocaleString("en-GB")],
      ["Report date", formatDate(Date.now())],
    ],
    inner
      ? {
          v: xdPc(M.ok),
          l: "chance of the planned date",
        }
      : {
          v: String(n),
          l: "activities carry most of the risk",
        },
  );
  const S = [
    {
      text: `Watch first: ${W[0].x.name}`,
      sub: `${xdWhy(W[0])}. It adds the most delay to ${M.x.name}: ${formatNumber(W[0].days)} working days on average.`,
      tone: "bad",
    },
  ];
  hid &&
    S.push({
      text: `${hid} of the top ${W.length} activities ${hid === 1 ? "is" : "are"} not critical today`,
      sub: `A critical path list leaves ${hid === 1 ? "it" : "them"} out.`,
      tone: "warn",
    });
  inner &&
    S.push({
      text: `There is a ${xdPc(M.ok)} chance of ${formatDay(M.plan)}`,
      sub: `Half of the runs finish by ${formatDay(M.p50)}. 80% finish by ${formatDay(M.p80)}.`,
      tone: M.ok >= 0.5 ? "good" : "bad",
    });
  if (dl) {
    const k = delayFindings(B, dl.req, dl.res, dl.goal)[0];
    S.push({
      text: k[1],
      sub: k[2],
      tone: k[0],
    });
  }
  const ob = O.bad.filter((b) => b.kind === "order");
  O.pk.length &&
    S.push({
      text: ob.length
        ? `${ob.length} package${ob.length === 1 ? " is" : "s are"} out of sequence`
        : "Orders are in sequence",
      sub: ob.length
        ? `${ob[0].p}: ${ob[0].sb.toLowerCase()} starts before ${ob[0].sa.toLowerCase()} finishes.`
        : `Manufacture, factory test and delivery were checked for ${O.pk.length} packages.`,
      tone: ob.length ? "bad" : "good",
    });
  f.h2("Summary");
  f.lines(S);
  f.h2("Watch list", `Average working days each activity adds to ${M.x.name} when durations vary.`, 62);
  chartToPdf(f, rankedBars, {
    rows: W.map((w) => ({
      l: w.x.name,
      v: w.days,
      t: `${formatNumber(w.days)} days`,
      c: w.tf > 0.01 ? CHART.blue : CHART.critical,
    })),
    rh: 22,
  });
  f.p("Pink is critical today. Blue has float.", {
    size: 7.6,
    color: PDF_COLOURS.muted,
  });
  f.table(
    ["", "Activity ID", "Activity", "Why it matters", "On the driving path"],
    W.map((w, i) => [String(i + 1), w.x.id, w.x.name, xdWhy(w), `${xdPc(w.on)} of runs`]),
    {
      widths: {
        0: 8,
        1: 40,
        3: 70,
        4: 32,
      },
      align: {
        4: "right",
      },
    },
  );
  if (inner) {
    f.newPage();
    f.h2("Confidence dates", "Internal. The planned date against the dates reached in 50% and 80% of runs.");
    chartToPdf(f, rangeChart, {
      rows: R.M.map((m) => ({
        l: m.x.name,
        b: m === M,
        plan: m.plan,
        p10: m.p10,
        p50: m.p50,
        p80: m.p80,
        p90: m.p90,
        ok: m.ok,
      })),
    });
    f.table(
      ["Milestone", "Planned", "50%", "80%", "On time", "80% against plan"],
      R.M.map((m) => [
        m.x.name,
        formatDay(m.plan),
        formatDay(m.p50),
        formatDay(m.p80),
        xdPc(m.ok),
        `${m.late80 > 0 ? "+" : "−"}${xdN(m.late80)} days`,
      ]),
      {
        widths: {
          1: 26,
          2: 26,
          3: 26,
          4: 20,
          5: 32,
        },
        align: {
          4: "right",
          5: "right",
        },
      },
    );
    samplingMarginText(M) &&
      f.p(`${M.x.name}: ${samplingMarginText(M)[0].toLowerCase()}${samplingMarginText(M).slice(1)}`, {
        size: 7.8,
        color: PDF_COLOURS.muted,
      });
    f.h2(`${M.x.name}: spread of dates`, "", 60);
    chartToPdf(f, histogram, M);
  }
  R.pin.length &&
    (f.h2("Where paths meet", "Activities that wait for many others are the most likely to start late.", 30),
    f.table(
      ["Activity", "Waits for", ...(inner ? ["Starts on time"] : [])],
      R.pin.map((p) => [p.x.name, `${p.n} activities`, ...(inner ? [xdPc(p.ok)] : [])]),
      {
        widths: {
          1: 34,
          2: 30,
        },
        align: {
          2: "right",
        },
      },
    ));
  if (dl) {
    f.h2("Delay check", "", 40);
    f.lines(
      delayFindings(B, dl.req, dl.res, dl.goal)
        .filter((k) => inner || !k[3])
        .map((k) => ({
          text: k[1],
          sub: k[2],
          tone: k[0],
        })),
    );
    dl.res.near.length > 1 &&
      f.table(
        ["Other ways back", "Shorten by", "Agree before"],
        dl.res.near.slice(1, 6).map((n) => [n.x.name, `${n.days} of ${formatNumber(n.dur)} days`, formatDay(n.by)]),
        {
          widths: {
            1: 36,
            2: 30,
          },
        },
      );
  }
  if (O.bad.length) {
    f.h2("Order check", "", 30);
    f.table(
      ["Package", "First step", "Next step", "Finding"],
      O.bad
        .slice(0, 40)
        .map((b) => [
          b.p,
          `${b.a.id} ${b.sa}, to ${formatDay(parseDateTime(b.a.finish))}`,
          `${b.b.id} ${b.sb}, from ${formatDay(parseDateTime(b.b.start))}`,
          b.kind === "order"
            ? `Starts ${b.days} calendar days early${b.lots ? ". Several lots: check which one it needs" : ""}`
            : "No link between the two steps",
        ]),
      {
        widths: {
          0: 58,
          3: 60,
        },
      },
    );
  }
  f.h2("Basis", "", 20);
  f.p(
    `${R.runs.toLocaleString("en-GB")} runs of the programme's own logic and calendars. Ranges used, best to worst: ${WORK_TYPES.map((g) => `${g[1]} ${R.S.g[g[0]][0]}% to +${R.S.g[g[0]][1]}%`).join("; ")}. Delays move together: ${XD_RHO.find((r) => r[0] === R.S.rho)?.[1].toLowerCase()}. ${R.S.buf && B.buf.length + B.hold.length ? `${B.buf.length} contingency activities and ${B.hold.length} timing holds are treated as buffers. ` : ""}${R.S.src ? `The ranges were measured from the completed work in ${R.S.src}, except for types with fewer than 20 completed activities.` : "The ranges are planning assumptions, not measured results."}`,
    {
      size: 7.8,
      color: PDF_COLOURS.muted,
    },
  );
  return f.finish();
}
/* how far a confidence date could move if the simulation were repeated, in calendar days (95 times in 100) */
const samplingMargin = (m, v) => {
    const R = m.s.length,
      h = 1.96 * Math.sqrt(R * v * (1 - v)),
      at = (k) => m.s[Math.max(0, Math.min(R - 1, Math.round(k)))];
    return (at(R * v + h) - at(R * v - h)) / 2 / 864e5;
  },
  samplingMarginText = (m) => {
    const n = Math.ceil(samplingMargin(m, 0.8));
    return n < 1
      ? ""
      : `Repeating the simulation could move the 80% date by about ${n} calendar day${n === 1 ? "" : "s"} either way.`;
  };
const XD_RHO = [
    [0, "Not at all"],
    [0.3, "Partly"],
    [0.6, "Strongly"],
  ],
  XD_TABS = [
    ["watch", "Watch list"],
    ["conf", "Confidence dates"],
    ["delay", "Delay check"],
    ["order", "Order check"],
  ];
function DecisionsView() {
  const [F, setF] = React.useState(null),
    [S, setS] = React.useState(simulationDefaults),
    [R, setR] = React.useState(null),
    [pg, setPg] = React.useState(0),
    [J, setJ] = React.useState(0),
    [tab, setTab] = React.useState("watch"),
    [err, setErr] = React.useState(""),
    [inner, setInner] = React.useState(false),
    [q, setQ] = React.useState(""),
    [req, setReq] = React.useState(null),
    [days, setDays] = React.useState(20),
    [kind, setKind] = React.useState("later"),
    [goal, setGoal] = React.useState(null),
    [dl, setDl] = React.useState(null),
    run = React.useRef(0),
    dRun = React.useRef(0);
  const B = React.useMemo(() => {
      if (!F) return null;
      try {
        const b = simulationBase(F.sch);
        return b.open.length ? b : null;
      } catch {
        return null;
      }
    }, [F]),
    O = React.useMemo(() => {
      try {
        return F ? checkOrders(F.sch) : null;
      } catch {
        return {
          pk: [],
          bad: [],
        };
      }
    }, [F]);
  React.useEffect(() => {
    setR(null);
    setDl(null);
    setReq(null);
    setQ("");
    setErr("");
    if (F && !B) setErr("This file has no open activities to work with.");
    if (B) {
      let k = B.key.findIndex((x) => x.i === B.end.i);
      B.key.forEach((x, i) => {
        if (
          !KEY_MILESTONE.test(B.key[k]?.name || "") &&
          KEY_MILESTONE.test(x.name) &&
          B.b.re[x.i] >= B.b.re[B.end.i] - 864e5
        )
          k = i;
      });
      setJ(Math.max(0, k));
      const r = B.key.find((x) => /ready for service|\bRFS\b/i.test(x.name)) || B.end;
      setGoal(r.i);
    }
  }, [B, F]);
  React.useEffect(() => {
    if (!B) return;
    const id = ++run.current;
    setPg(0.01);
    const t = setTimeout(async () => {
      try {
        const r = await runSimulation(
          B,
          S,
          (p) => run.current === id && setPg(p),
          () => run.current !== id,
        );
        if (r && run.current === id) {
          setR(r);
          setPg(0);
        }
      } catch (e) {
        setErr("The simulation could not be run: " + e.message);
        setPg(0);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [B, S]);
  React.useEffect(() => {
    if (!B || req == null || goal == null) {
      setDl(null);
      return;
    }
    const t = setTimeout(() => {
      const r = {
        i: req,
        days: Math.max(0, +days || 0),
        kind,
      };
      try {
        const res = testDelay(B, S, r, goal),
          id = ++dRun.current;
        setDl({
          req: r,
          goal,
          res,
        });
        delayChance(B, S, r, goal).then(
          (c) =>
            dRun.current === id &&
            setDl({
              req: r,
              goal,
              res: {
                ...res,
                ...c,
              },
            }),
        );
      } catch (e) {
        setErr("The delay could not be tested: " + e.message);
      }
    }, 200);
    return () => {
      dRun.current++;
      clearTimeout(t);
    };
  }, [B, S, req, days, kind, goal]);
  const M = R?.M[J],
    hits =
      B && q.trim().length > 1 && (req == null || B.N[req].name !== q)
        ? B.open.filter((x) => (x.id + " " + x.name).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8)
        : [],
    upG = (k, i, v) =>
      setS((s) => {
        const g = {
          ...s.g,
          [k]: [...s.g[k]],
        };
        g[k][i] = Math.max(i ? 0 : -90, Math.min(i ? 400 : 0, +v || 0));
        return {
          ...s,
          g,
          src: "",
        };
      });
  const exp = () => {
    try {
      const b = programmeName(F.name.replace(/\.[^.]+$/, ""));
      downloadFile(
        decisionPdf(F, B, R, J, dl, O, inner),
        `${b} - Decision Report${inner ? " (Internal)" : ""}.pdf`,
        "application/pdf",
      );
    } catch (e) {
      setErr("Export failed: " + e.message);
    }
  };
  return (
    <div className="view-shell xt xd">
      <FilePicker
        f={F}
        set={setF}
        title="Decisions"
        text="See which activities can move the finish, test a delay before you accept it, and check that orders run in the right sequence."
      >
        {R && (
          <>
            <label className="xd-in">
              <input type="checkbox" checked={inner} onChange={(e) => setInner(e.target.checked)} />
              Internal version, with confidence dates
            </label>
            <button className="button primary small" onClick={exp}>
              PDF report
            </button>
          </>
        )}
      </FilePicker>
      {err && <p className="xt-m bad">{err}</p>}
      {B && (
        <>
          <div className="xd-tabs" role="tablist">
            {XD_TABS.map(([k, l]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                className={tab === k ? "on" : ""}
                onClick={() => setTab(k)}
              >
                {l}
                {k === "order" && O.bad.some((b) => b.kind === "order") ? (
                  <b>{O.bad.filter((b) => b.kind === "order").length}</b>
                ) : null}
              </button>
            ))}
            {pg > 0 && (
              <span className="xd-pg">
                <i
                  style={{
                    width: `${pg * 100}%`,
                  }}
                />
              </span>
            )}
          </div>
          {(tab === "watch" || tab === "conf") && !M && (
            <section className="workspace-card">
              <p className="engine-line">
                Running {S.runs.toLocaleString("en-GB")} simulations on {B.open.length.toLocaleString("en-GB")} open
                activities…
              </p>
            </section>
          )}
          {tab === "watch" && M && (
            <>
              <section className="workspace-card xt-win close">
                <div>
                  <span>
                    What could move{" "}
                    <select aria-label="Milestone" value={J} onChange={(e) => setJ(+e.target.value)}>
                      {R.M.map((m, i) => (
                        <option key={i} value={i}>
                          {m.x.name}
                        </option>
                      ))}
                    </select>
                  </span>
                  <h2>Watch first: {M.watch[0].x.name}</h2>
                  <p>
                    {xdWhy(M.watch[0])}.{" "}
                    {xdHidden(M)
                      ? `${xdHidden(M)} of the top ${Math.min(10, M.watch.length)} ${xdHidden(M) === 1 ? "is" : "are"} not critical today, so a critical path list leaves ${xdHidden(M) === 1 ? "it" : "them"} out.`
                      : "All of the top activities are critical today."}
                  </p>
                </div>
                <strong>
                  {xdTop(M)}
                  <small>activities carry most of the risk</small>
                </strong>
              </section>
              <section className="workspace-card">
                <div className="xt-h">
                  <h3>Average days each activity adds</h3>
                  <p className="xt-n">
                    <i
                      className="xd-k"
                      style={{
                        background: CHART.critical,
                      }}
                    />
                    Critical today
                    <i
                      className="xd-k"
                      style={{
                        background: CHART.blue,
                      }}
                    />
                    Has float
                  </p>
                </div>
                <Chart
                  draw={rankedBars}
                  data={{
                    rows: M.watch.slice(0, 10).map((w) => ({
                      l: w.x.name,
                      v: w.days,
                      t: `${formatNumber(w.days)} days`,
                      c: w.tf > 0.01 ? CHART.blue : CHART.critical,
                    })),
                  }}
                  label="Average days added by each activity"
                />
                <div className="xt-sc">
                  <table className="xt-c">
                    <thead>
                      <tr>
                        <th>Activity ID</th>
                        <th>Activity</th>
                        <th>Why it matters</th>
                        <th>On the driving path</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {M.watch.slice(0, 10).map((w) => (
                        <tr key={w.x.i}>
                          <td>
                            <ActivityLink id={w.x.id} f={F} />
                          </td>
                          <td>{w.x.name}</td>
                          <td>{xdWhy(w)}</td>
                          <td>{xdPc(w.on)} of runs</td>
                          <td>
                            <button
                              className="link-button"
                              onClick={() => {
                                setReq(w.x.i);
                                setQ(w.x.name);
                                setGoal(M.x.i);
                                setKind("longer");
                                setTab("delay");
                              }}
                            >
                              Test a delay
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {R.pin.length > 0 && (
                <section className="workspace-card">
                  <div className="xt-h">
                    <h3>Where paths meet</h3>
                  </div>
                  <p className="xt-n">The more activities one waits for, the less often it starts on time.</p>
                  <table className="xt-c xc-t">
                    <thead>
                      <tr>
                        <th>Activity</th>
                        <th>Waits for</th>
                        <th>Starts on time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {R.pin.map((p) => (
                        <tr key={p.x.i}>
                          <td>{p.x.name}</td>
                          <td>{p.n}</td>
                          <td>{xdPc(p.ok)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </>
          )}
          {tab === "conf" && M && (
            <>
              <section className={"workspace-card xt-win" + (M.ok < 0.5 ? " close" : "")}>
                <div>
                  <span>
                    Internal:{" "}
                    <select aria-label="Milestone" value={J} onChange={(e) => setJ(+e.target.value)}>
                      {R.M.map((m, i) => (
                        <option key={i} value={i}>
                          {m.x.name}
                        </option>
                      ))}
                    </select>
                  </span>
                  <h2>80% confidence date: {formatDay(M.p80)}</h2>
                  <p>
                    {Math.abs(M.late80) < 0.5
                      ? "The same as the plan."
                      : `${xdD(M.late80)} ${M.late80 > 0 ? "after" : "before"} the planned date of ${formatDay(M.plan)}.`}{" "}
                    Half of the runs finish by {formatDay(M.p50)}. {samplingMarginText(M)} This rests on the ranges at
                    the bottom of this page.
                  </p>
                </div>
                <strong>
                  {xdPc(M.ok)}
                  <small>chance of the planned date</small>
                </strong>
              </section>
              <section className="workspace-card">
                <div className="xt-h">
                  <h3>Key milestones</h3>
                </div>
                <Chart
                  draw={rangeChart}
                  data={{
                    rows: R.M.map((m, i) => ({
                      l: m.x.name,
                      b: i === J,
                      plan: m.plan,
                      p10: m.p10,
                      p50: m.p50,
                      p80: m.p80,
                      p90: m.p90,
                      ok: m.ok,
                    })),
                  }}
                  label="Planned and confidence dates for key milestones"
                />
              </section>
              <section className="workspace-card">
                <div className="xt-h">
                  <h3>{M.x.name}</h3>
                </div>
                <Chart draw={histogram} data={M} label="Spread of simulated dates" />
                <p className="xt-n">
                  Each bar is a share of the {R.runs.toLocaleString("en-GB")} runs. Blue bars meet the planned date.
                  {R.engine === "Blood"
                    ? " Calculated by the Blood engine, checked against the JavaScript engine on this file."
                    : ` Calculated by the JavaScript engine. ${R.why}.`}
                </p>
              </section>
              <section className="workspace-card">
                <div className="xt-h">
                  <h3>Ranges used</h3>
                  <button className="link-button" onClick={() => setS(simulationDefaults())}>
                    Reset
                  </button>
                </div>
                <p className="xt-n">
                  How much better or worse than planned the work usually turns out. One time in ten it goes beyond
                  either end.{" "}
                  {S.src
                    ? `Measured from the completed work in ${S.src}. Types with too few activities keep the starting values.`
                    : "These are starting values, not measured results, so change them to what you have seen."}
                </p>
                <MeasuredRanges S={S} setS={setS} />
                <div className="xd-set">
                  <table className="xt-c">
                    <thead>
                      <tr>
                        <th>Type of work</th>
                        <th>Open activities</th>
                        <th>Better by, %</th>
                        <th>Worse by, %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {WORK_TYPES.map((g, k) => (
                        <tr key={g[0]}>
                          <td>{g[1]}</td>
                          <td>
                            {B.open.filter((x) => B.grp[x.i] === k && B.dur[x.i] > 0).length.toLocaleString("en-GB")}
                          </td>
                          <td>
                            <input
                              type="number"
                              aria-label={`${g[1]}, better by`}
                              max="0"
                              min="-90"
                              value={S.g[g[0]][0]}
                              onChange={(e) => upG(g[0], 0, e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              aria-label={`${g[1]}, worse by`}
                              min="0"
                              max="400"
                              value={S.g[g[0]][1]}
                              onChange={(e) => upG(g[0], 1, e.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="xd-opt">
                    <label>
                      Do delays move together?
                      <select
                        value={S.rho}
                        onChange={(e) =>
                          setS({
                            ...S,
                            rho: +e.target.value,
                          })
                        }
                      >
                        {XD_RHO.map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Runs
                      <select
                        value={S.runs}
                        onChange={(e) =>
                          setS({
                            ...S,
                            runs: +e.target.value,
                          })
                        }
                      >
                        {[2000, 10000, 20000, 50000].map((v) => (
                          <option key={v} value={v}>
                            {v.toLocaleString("en-GB")}
                          </option>
                        ))}
                      </select>
                    </label>
                    {B.buf.length + B.hold.length > 0 && (
                      <label className="xd-in">
                        <input
                          type="checkbox"
                          checked={S.buf}
                          onChange={(e) =>
                            setS({
                              ...S,
                              buf: e.target.checked,
                            })
                          }
                        />
                        <span>
                          Treat {B.buf.length} contingency activities and {B.hold.length} timing holds as buffers
                        </span>
                      </label>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}
          {tab === "delay" && (
            <>
              <section className="workspace-card">
                <div className="xt-h">
                  <h3>Can we accept this delay?</h3>
                </div>
                <div className="xd-q">
                  <label className="xd-w">
                    Activity
                    <input
                      value={q}
                      placeholder="Type a name or ID"
                      onChange={(e) => {
                        setQ(e.target.value);
                        setReq(null);
                      }}
                    />
                    {hits.length > 0 && (
                      <div className="xd-h">
                        {hits.map((x) => (
                          <button
                            key={x.i}
                            onClick={() => {
                              setReq(x.i);
                              setQ(x.name);
                            }}
                          >
                            <b>{x.id}</b> {x.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </label>
                  <label>
                    What happens
                    <select value={kind} onChange={(e) => setKind(e.target.value)}>
                      <option value="later">Starts or arrives later</option>
                      <option value="longer">Takes longer</option>
                    </select>
                  </label>
                  <label>
                    Working days
                    <input type="number" min="0" max="1000" value={days} onChange={(e) => setDays(e.target.value)} />
                  </label>
                  <label className="xd-w">
                    Date to protect
                    <select value={goal ?? ""} onChange={(e) => setGoal(+e.target.value)}>
                      {[
                        ...B.key,
                        ...B.ms.filter((x) => !B.key.includes(x)).sort((a, b) => (a.name < b.name ? -1 : 1)),
                      ].map((x) => (
                        <option key={x.i} value={x.i}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {req == null && (
                  <p className="xt-n">
                    Pick an activity to see what its delay would do.
                    {q.length > 1 && !hits.length ? " Nothing open matches that text." : ""}
                  </p>
                )}
              </section>
              {dl && (
                <>
                  <section className={"workspace-card xt-win" + (dl.res.move > 0.01 ? " close" : "")}>
                    <div>
                      <span>{B.N[dl.req.i].id}</span>
                      <h2>{delayFindings(B, dl.req, dl.res, dl.goal)[0][1]}</h2>
                      <p>{delayFindings(B, dl.req, dl.res, dl.goal)[0][2]}</p>
                    </div>
                    <strong>
                      {dl.res.move < 0.01 ? "0" : "+" + xdN(dl.res.move)}
                      <small>working days</small>
                    </strong>
                  </section>
                  <div className="xt-two">
                    <section className="workspace-card">
                      <div className="xt-h">
                        <h3>What else to know</h3>
                      </div>
                      {delayFindings(B, dl.req, dl.res, dl.goal)
                        .slice(1)
                        .map((k, i) => (
                          <div key={i} className={"xd-l " + k[0]}>
                            <b>{k[1]}</b>
                            <span>{k[2]}</span>
                          </div>
                        ))}
                      {Math.abs(dl.res.endMove - dl.res.move) > 0.5 && (
                        <div className="xd-l neutral">
                          <b>
                            {dl.res.endMove < 0.01
                              ? "The overall finish does not move"
                              : `The overall finish moves by ${xdD(dl.res.endMove)}, to ${formatDay(dl.res.endTo)}`}
                          </b>
                        </div>
                      )}
                    </section>
                    <section className="workspace-card">
                      <div className="xt-h">
                        <h3>{dl.res.near.length ? "Ways to win the days back" : "How the delay gets there"}</h3>
                      </div>
                      {dl.res.near.length > 0 && (
                        <table className="xt-c">
                          <thead>
                            <tr>
                              <th>Shorten</th>
                              <th>By</th>
                              <th>Agree before</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dl.res.near.slice(0, 5).map((n) => (
                              <tr key={n.x.i}>
                                <td>{n.x.name}</td>
                                <td>
                                  {n.days} of {formatNumber(n.dur)} days
                                </td>
                                <td>{formatDay(n.by)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {dl.res.near.length > 0 && <h3 className="xd-h3">How the delay gets there</h3>}
                      {dl.res.chain.length > 0 ? (
                        <ol className="xd-ch">
                          {(dl.res.chain.length > 9
                            ? [...dl.res.chain.slice(0, 5), -1, ...dl.res.chain.slice(-3)]
                            : dl.res.chain
                          ).map((i, k) =>
                            i < 0 ? (
                              <li key={k} className="m">
                                {dl.res.chain.length - 8} more activities
                              </li>
                            ) : (
                              <li key={k}>{B.N[i].name}</li>
                            ),
                          )}
                        </ol>
                      ) : (
                        <p className="xt-n">The delay does not reach this milestone, so nothing needs winning back.</p>
                      )}
                    </section>
                  </div>
                </>
              )}
            </>
          )}
          {tab === "order" &&
            (O.pk.length ? (
              <>
                <section className={"workspace-card xt-win" + (O.bad.some((b) => b.kind === "order") ? " close" : "")}>
                  <div>
                    <span>Manufacture, factory test, delivery, installation</span>
                    <h2>
                      {O.bad.some((b) => b.kind === "order")
                        ? "Some steps start before the one before them finishes"
                        : "Every package is in sequence"}
                    </h2>
                    <p>
                      {O.pk.length} packages were found from their activity names.{" "}
                      {O.bad.filter((b) => b.kind === "link").length
                        ? `${O.bad.filter((b) => b.kind === "link").length} have steps with no link between them, so a late step would not move the next one.`
                        : "All of their steps are linked."}
                    </p>
                  </div>
                  <strong>
                    {O.bad.filter((b) => b.kind === "order").length}
                    <small>out of sequence</small>
                  </strong>
                </section>
                {O.bad.length > 0 && (
                  <section className="workspace-card">
                    <div className="xt-sc">
                      <table className="xt-c">
                        <thead>
                          <tr>
                            <th>Package</th>
                            <th>First step</th>
                            <th>Next step</th>
                            <th>Finding</th>
                          </tr>
                        </thead>
                        <tbody>
                          {O.bad.slice(0, 200).map((b, i) => (
                            <tr key={i}>
                              <td>{b.p}</td>
                              <td>
                                <ActivityLink id={b.a.id} f={F} /> {b.sa}, to {formatDay(parseDateTime(b.a.finish))}
                              </td>
                              <td>
                                <ActivityLink id={b.b.id} f={F} /> {b.sb}, from {formatDay(parseDateTime(b.b.start))}
                              </td>
                              <td className={b.kind === "order" ? "xt-badt" : ""}>
                                {b.kind === "order"
                                  ? `Starts ${b.days} calendar days early${b.lots ? ". Several lots: check which one it needs" : ""}`
                                  : "No link between the two steps"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
                <section className="workspace-card">
                  <div className="xt-h">
                    <h3>Packages checked</h3>
                  </div>
                  <table className="xt-c xc-t">
                    <thead>
                      <tr>
                        <th>Package</th>
                        {XD_ST.map((s) => (
                          <th key={s[0]}>{s[0]}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {O.pk.slice(0, 100).map((p, i) => (
                        <tr key={i}>
                          <td>{p.name}</td>
                          {p.s.map((l, k) => (
                            <td key={k}>{l.length || (k === 1 && p.both ? "with manufacture" : "–")}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </>
            ) : (
              <section className="workspace-card">
                <p className="xt-n">
                  No package has two or more of these steps by name: manufacture, factory test, delivery, installation.
                </p>
              </section>
            ))}
        </>
      )}
    </div>
  );
}
export {
  openFiles,
  addOpenFile,
  useOpenFiles,
  xsGo,
  goTo,
  ActivityLink,
  FilePicker,
  rankedBars,
  xdD,
  xdPc,
  DecisionsView,
};
