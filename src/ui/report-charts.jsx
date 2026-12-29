import * as React from "react";
import { parseDateTime } from "../core/xml-and-dates.js";
import { withFloat } from "../quality/dcma.js";
import { pdfSafe } from "../reports/pdf.js";
import { revisionOf } from "../core/names.js";
import { formatDay, formatNumber } from "../core/format.js";
/* ===== charts: one drawing routine, two outputs (screen and PDF) ===== */
const CHART = {
  blue: "#2b87c8",
  critical: "#db2777",
  green: "#3f9b35",
  grey: "#b0abc3",
  ink: "#1d1535",
  mut: "#635c7e",
  grid: "#e5e3ed",
};
const xgTw = (s, z) => String(s).length * z * 0.56,
  xgFit = (s, w, z) => {
    s = String(s);
    const n = Math.floor(w / (z * 0.54));
    return s.length > n ? s.slice(0, Math.max(1, n - 1)).trimEnd() + "…" : s;
  };
const xgNice = (m) => {
  if (m <= 5) return 1;
  const p = 10 ** Math.floor(Math.log10(m / 4)),
    q = m / 4 / p;
  return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p;
};
function svgPen(W, H) {
  const o = [];
  let k = 0;
  return {
    o,
    W,
    H,
    rect: (x, y, w, h, c, tip, r = 2) =>
      o.push(
        <rect
          key={k++}
          x={x}
          y={y}
          width={Math.max(0, w)}
          height={Math.max(0, h)}
          fill={c}
          rx={Math.max(0, Math.min(r, w / 2, h / 2))}
          data-tip={tip}
        />,
      ),
    line: (x1, y1, x2, y2, c, w = 1, d) =>
      o.push(
        <line
          key={k++}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={c}
          strokeWidth={w}
          strokeDasharray={d ? "4 3" : undefined}
        />,
      ),
    text: (s, x, y, z = 11, c = CHART.mut, a = "start", b) =>
      o.push(
        <text key={k++} x={x} y={y} fontSize={z} fill={c} textAnchor={a} fontWeight={b ? 700 : 400}>
          {s}
        </text>,
      ),
    mark: (t, x, y, r, c, tip) =>
      o.push(
        t === "s" ? (
          <rect
            key={k++}
            x={x - r * 0.9}
            y={y - r * 0.9}
            width={r * 1.8}
            height={r * 1.8}
            fill={c}
            stroke="#fff"
            strokeWidth="1.5"
            data-tip={tip}
          />
        ) : t === "d" ? (
          <path
            key={k++}
            d={`M${x} ${y - r * 1.25}L${x + r * 1.25} ${y}L${x} ${y + r * 1.25}L${x - r * 1.25} ${y}Z`}
            fill={c}
            stroke="#fff"
            strokeWidth="1.5"
            data-tip={tip}
          />
        ) : t === "t" ? (
          <path
            key={k++}
            d={`M${x} ${y - r * 1.15}L${x + r * 1.15} ${y + r * 0.9}L${x - r * 1.15} ${y + r * 0.9}Z`}
            fill={c}
            stroke="#fff"
            strokeWidth="1.5"
            data-tip={tip}
          />
        ) : (
          <circle key={k++} cx={x} cy={y} r={r} fill={c} stroke="#fff" strokeWidth="1.5" data-tip={tip} />
        ),
      ),
  };
}
function Chart({ draw, data, w = 1060, label }) {
  const g = svgPen(w, 0),
    h = draw(g, data),
    [t, setT] = React.useState(null);
  return (
    <div
      className="xg"
      onMouseMove={(e) => {
        const v = e.target.getAttribute?.("data-tip");
        if (!v) return t && setT(null);
        const b = e.currentTarget.getBoundingClientRect();
        setT({
          v,
          x: e.clientX - b.left,
          y: e.clientY - b.top,
          r: e.clientX - b.left > b.width * 0.65,
        });
      }}
      onMouseLeave={() => setT(null)}
    >
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={label}>
        {g.o}
      </svg>
      {t && (
        <div
          className="xg-tip"
          style={{
            top: t.y + 14,
            ...(t.r
              ? {
                  right: `calc(100% - ${t.x - 10}px)`,
                }
              : {
                  left: t.x + 14,
                }),
          }}
        >
          {t.v}
        </div>
      )}
    </div>
  );
}
function chartToPdf(f, draw, data, W = 1060) {
  const rec = [],
    P =
      (n) =>
      (...a) =>
        rec.push([n, a]),
    g = {
      W,
      rect: P("r"),
      line: P("l"),
      text: P("t"),
      mark: P("m"),
    },
    H = draw(g, data),
    k = f.innerW / W,
    d = f.doc,
    rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  f.ensure(H * k + 2);
  const X = (v) => f.m.l + v * k,
    y0 = f.y,
    Y = (v) => y0 + v * k;
  for (const [n, a] of rec) {
    if (n === "r") {
      if (a[2] <= 0 || a[3] <= 0) continue;
      d.setFillColor(...rgb(a[4]));
      const r = Math.min((a[6] ?? 2) * k, (a[2] * k) / 2, (a[3] * k) / 2);
      d.roundedRect(X(a[0]), Y(a[1]), a[2] * k, a[3] * k, r, r, "F");
    } else if (n === "l") {
      d.setDrawColor(...rgb(a[4]));
      d.setLineWidth((a[5] || 1) * k);
      a[6] && d.setLineDashPattern([1, 0.8], 0);
      d.line(X(a[0]), Y(a[1]), X(a[2]), Y(a[3]));
      a[6] && d.setLineDashPattern([], 0);
    } else if (n === "t") {
      f.font(a[6] ? "bold" : "normal", (a[3] || 11) * k * 2.62, rgb(a[4] || CHART.mut));
      d.text(pdfSafe(String(a[0])), X(a[1]), Y(a[2]), {
        align: {
          start: "left",
          middle: "center",
          end: "right",
        }[a[5] || "start"],
      });
    } else {
      const [t, x, y, r, c] = a;
      d.setFillColor(...rgb(c));
      d.setDrawColor(255, 255, 255);
      d.setLineWidth(0.25);
      const q = r * k;
      if (t === "s") d.rect(X(x) - q * 0.9, Y(y) - q * 0.9, q * 1.8, q * 1.8, "FD");
      else if (t === "d") {
        d.triangle(X(x) - q * 1.25, Y(y), X(x), Y(y) - q * 1.25, X(x) + q * 1.25, Y(y), "F");
        d.triangle(X(x) - q * 1.25, Y(y), X(x), Y(y) + q * 1.25, X(x) + q * 1.25, Y(y), "F");
      } else if (t === "t")
        d.triangle(X(x), Y(y) - q * 1.15, X(x) + q * 1.15, Y(y) + q * 0.9, X(x) - q * 1.15, Y(y) + q * 0.9, "FD");
      else d.circle(X(x), Y(y), q, "FD");
    }
  }
  f.y += H * k + 4;
}
const xgLegend = (g, l, x, y) => {
  for (const [n, c, m] of l) {
    m ? g.mark(m, x + 5, y - 4, 5, c) : g.rect(x, y - 9, 10, 10, c);
    g.text(n, x + 16, y, 11.5);
    x += 34 + xgTw(n, 11.5);
  }
};
/* columns, optionally stacked: {cols:[{l, v:[a,b], tip}], series:[[name,colour]], every, mark} */
function columnChart(g, D) {
  const W = g.W,
    L = 46,
    T = D.series.length > 1 ? 30 : 16,
    H = D.h || 210,
    B = 26,
    n = D.cols.length,
    mx = Math.max(1, ...D.cols.map((c) => c.v.reduce((a, b) => a + b, 0))),
    st = xgNice(mx),
    top = Math.ceil(mx / st) * st,
    y = (v) => T + (H - T) * (1 - v / top),
    cw = (W - L - 8) / n,
    bw = Math.min(56, cw * 0.72),
    ev = D.every ? Math.max(1, Math.ceil(66 / cw)) : 0;
  if (D.series.length > 1) xgLegend(g, D.series, L, 12);
  for (let v = 0; v <= top; v += st) {
    g.line(L, y(v), W - 8, y(v), CHART.grid);
    g.text(v.toLocaleString("en-GB"), L - 8, y(v) + 4, 11, CHART.mut, "end");
  }
  D.cols.forEach((c, i) => {
    const x = L + i * cw + (cw - bw) / 2;
    let b = 0;
    c.v.forEach((v, j) => {
      if (v > 0) {
        const y1 = y(b + v),
          h = y(b) - y1 - (b ? 1.5 : 0);
        g.rect(
          x,
          y1,
          bw,
          h,
          c.c || D.series[j][1],
          `${c.tl || c.l}: ${D.series.length > 1 ? D.series[j][0] + " " : ""}${v.toLocaleString("en-GB")}${D.unit || ""}`,
        );
      }
      b += v;
    });
    if (D.num) g.text(b.toLocaleString("en-GB"), x + bw / 2, y(b) - 5, 11.5, CHART.ink, "middle", 1);
    if (!ev || i % ev === 0) g.text(c.l, x + bw / 2, H + 17, 11, CHART.mut, "middle");
  });
  return H + B;
}
/* waterfall of working days: {start, end, steps:[[name, days]], unit} */
function waterfallChart(g, D) {
  const W = g.W,
    L = 270,
    R = 96,
    rh = 34,
    c = [0];
  D.steps.forEach((s) => c.push(c.at(-1) + s[1]));
  const lo = Math.min(0, ...c),
    hi = Math.max(0, ...c),
    sp = Math.max(1, hi - lo),
    X = (v) => L + ((W - L - R) * (v - lo)) / sp;
  let y = 8;
  g.line(X(0), 4, X(0), rh * (D.steps.length + 1) + 6, CHART.grid, 1.5);
  D.steps.forEach(([n, v], i) => {
    const a = X(c[i]),
      b = X(c[i + 1]);
    g.text(n, L - 14, y + 17, 12.5, CHART.ink, "end");
    if (v)
      g.rect(
        Math.min(a, b),
        y + 3,
        Math.max(2, Math.abs(b - a)),
        20,
        v > 0 ? CHART.critical : CHART.green,
        `${n}: ${v > 0 ? "+" : ""}${formatNumber(v)} days`,
      );
    g.text(
      v ? `${v > 0 ? "+" : "−"}${formatNumber(Math.abs(v))} days` : "no effect",
      Math.max(a, b) + 8,
      y + 17,
      12,
      v ? CHART.ink : CHART.mut,
      "start",
      !!v,
    );
    g.line(b, y + 25, b, y + rh + 1, CHART.grey);
    y += rh;
  });
  const t = c.at(-1),
    a = X(0),
    b = X(t);
  g.text("Total", L - 14, y + 17, 12.5, CHART.ink, "end", 1);
  g.rect(
    Math.min(a, b),
    y + 3,
    Math.max(2, Math.abs(b - a)),
    20,
    "#140b2e",
    `Total: ${t > 0 ? "+" : ""}${formatNumber(t)} days`,
  );
  g.text(
    `${t > 0 ? "+" : t < 0 ? "−" : ""}${formatNumber(Math.abs(t))} days`,
    Math.max(a, b) + 8,
    y + 17,
    12,
    CHART.ink,
    "start",
    1,
  );
  return y + rh + 4;
}
/* dumbbells: {rows:[{l, a, b, t}], names:[first, second]} */
function dumbbellChart(g, D) {
  const W = g.W,
    L = 400,
    R = 74,
    rh = 25,
    v = D.rows.flatMap((r) => [r.a, r.b]),
    lo = Math.min(...v),
    hi = Math.max(...v),
    sp = Math.max(864e5, hi - lo),
    X = (t) => L + ((W - L - R) * (t - lo)) / sp,
    H = 46 + D.rows.length * rh;
  xgLegend(
    g,
    [
      [D.names[0], CHART.grey, "c"],
      [D.names[1], CHART.blue, "c"],
    ],
    L,
    13,
  );
  const mo = sp / 864e5 / 30.4,
    st = mo > 72 ? 24 : mo > 30 ? 12 : mo > 14 ? 6 : mo > 6 ? 3 : 1,
    d0 = new Date(lo);
  for (
    let d = new Date(Date.UTC(d0.getUTCFullYear(), Math.ceil(d0.getUTCMonth() / st) * st, 1));
    +d <= hi;
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + st, 1))
  ) {
    g.line(X(+d), 36, X(+d), H, CHART.grid);
    g.text(
      d.toLocaleDateString("en-GB", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }),
      X(+d),
      32,
      10.5,
      CHART.mut,
      "middle",
    );
  }
  D.rows.forEach((r, i) => {
    const y = 54 + i * rh,
      a = X(r.a),
      b = X(r.b);
    g.text(xgFit(r.l, L - 24, 12), 0, y + 4, 12, CHART.ink);
    g.line(a, y, b, y, r.b > r.a ? CHART.critical : CHART.green, 3);
    g.mark("c", a, y, 5, CHART.grey, `${r.l}: ${D.names[0]} ${formatDay(r.a)}`);
    g.mark("c", b, y, 6, CHART.blue, `${r.l}: ${D.names[1]} ${formatDay(r.b)}, ${r.t}`);
    g.text(r.t, W, y + 4, 12, CHART.ink, "end", 1);
  });
  return H + 4;
}
/* data for the programme charts */
const xgC = new WeakMap();
function xgProg(t, lim = 44) {
  const k = xgC.get(t);
  if (k && k.lim === lim) return k;
  const f = withFloat(t),
    H = new Map(t.calendars.map((c) => [c.id, c.hoursPerDay || 8])),
    A = f.activities.filter((a) => !a.summary && !a.inactive && !(a.percentComplete >= 100)),
    T = A.filter((a) => !a.milestone && a.durationHours > 0)
      .map((a) => ({
        s: parseDateTime(a.actualStart || a.start),
        f: parseDateTime(a.finish),
        c: a.totalFloatHours != null && a.totalFloatHours <= 0,
      }))
      .filter((a) => Number.isFinite(a.s) && Number.isFinite(a.f)),
    out = {
      lim,
      work: null,
      float: null,
    };
  if (T.length > 4) {
    const d0 = parseDateTime(t.dataDate || ""),
      lo = new Date(Number.isFinite(d0) ? d0 : Math.min(...T.map((a) => a.s))),
      hi = Math.max(...T.map((a) => a.f)),
      m = (hi - lo) / 2629e6,
      st = m > 72 ? 3 : 1,
      cols = [];
    for (
      let d = new Date(Date.UTC(lo.getUTCFullYear(), Math.floor(lo.getUTCMonth() / st) * st, 1));
      +d <= hi && cols.length < 120;
      d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + st, 1))
    ) {
      const e = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + st, 1),
        x = T.filter((a) => a.s < e && a.f > Math.max(+d, +lo)),
        c = x.filter((a) => a.c).length,
        y = d.getUTCFullYear() % 100;
      cols.push({
        l:
          st === 3
            ? `Q${d.getUTCMonth() / 3 + 1} ${y}`
            : d.toLocaleDateString("en-GB", {
                month: "short",
                timeZone: "UTC",
              }) +
              " " +
              y,
        v: [c, x.length - c],
      });
    }
    out.work = {
      cols,
      every: Math.ceil(cols.length / 16),
      series: [
        ["Critical", CHART.critical],
        ["Other", CHART.blue],
      ],
      unit: " tasks",
      h: 200,
    };
    const pk = cols.reduce((a, c) => (c.v[0] + c.v[1] > a.v[0] + a.v[1] ? c : a));
    out.peak = `${(pk.v[0] + pk.v[1]).toLocaleString("en-GB")} tasks in ${pk.l}`;
  }
  const F = A.filter((a) => a.totalFloatHours != null).map((a) => a.totalFloatHours / (H.get(a.calendarId) || 8));
  if (F.length) {
    const b = [
      [-1e9, -0.01, "Negative"],
      [-0.01, 0.01, "0"],
      [0.01, 10, "1 to 10"],
      [10, lim, `11 to ${lim}`],
      [lim, 100, `${lim + 1} to 100`],
      [100, 200, "101 to 200"],
      [200, 400, "201 to 400"],
      [400, 1e9, "Over 400"],
    ].filter(([u, v]) => v > u);
    out.float = {
      cols: b
        .map(([u, v, l]) => ({
          l,
          tl: l + " days of float",
          v: [F.filter((x) => (u < -1 ? x < -0.01 : x > u || (u === -0.01 && x >= u)) && x <= v).length],
          c: u >= lim ? CHART.critical : CHART.blue,
        }))
        .filter((c) => c.l !== "Negative" || c.v[0]),
      series: [["Open activities", CHART.blue]],
      num: 1,
      h: 190,
      unit: " activities",
    };
  }
  xgC.set(t, out);
  return out;
}
function XgQa({ sch, lim }) {
  const d = xgProg(sch, lim);
  if (!d.work && !d.float) return null;
  return (
    <div className="xt-two xg-qa">
      {d.work && (
        <section className="workspace-card">
          <h3>Tasks under way</h3>
          <p className="xt-n">Open tasks active in each period. The peak is {d.peak}.</p>
          <Chart draw={columnChart} data={d.work} w={620} label="Open tasks active in each period" />
        </section>
      )}
      {d.float && (
        <section className="workspace-card">
          <h3>Total float, working days</h3>
          <p className="xt-n">Pink is above the {lim}-day limit.</p>
          <Chart draw={columnChart} data={d.float} w={620} label="Open activities by total float" />
        </section>
      )}
    </div>
  );
}
const xgMsData = (d, n = 15) => {
  const r = d.out.ms.filter((x) => x.a != null && x.b != null && x.d).slice(0, n);
  return r.length
    ? {
        rows: r.map((x) => ({
          l: x.name,
          a: x.a,
          b: x.b,
          t: (x.d > 0 ? "+" : "−") + formatNumber(Math.abs(x.d)) + " d",
        })),
        names: [revisionOf(d.a.stem) || "First file", revisionOf(d.b.stem) || "Second file"],
      }
    : null;
};

export {
  CHART,
  xgFit,
  Chart,
  chartToPdf,
  xgLegend,
  columnChart,
  waterfallChart,
  dumbbellChart,
  xgProg,
  XgQa,
  xgMsData,
};
