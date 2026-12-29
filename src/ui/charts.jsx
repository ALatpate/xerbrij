import * as ReactDOM from "react-dom";
import * as React from "react";
var dx = ReactDOM;
const EVM_COLOURS = {
    pv: "#2563eb",
    ev: "#0f9f73",
    ac: "#6236e0",
    eac: "#b45309",
    early: "#7c3aed",
    plan: "#6d6689",
    actual: "#140b2e",
    extra: ["#db2777", "#0a94a8", "#c27803", "#3f9b35", "#475569", "#2b87c8", "#a16207", "#6c3ff0"],
  },
  Dm = "#211a3f",
  Lh = "#6d6689",
  ux = "#e5e3ed",
  nM = 864e5,
  Ts = (t, e = 0) =>
    t == null || !Number.isFinite(t)
      ? "—"
      : Math.abs(t) >= 1e6
        ? `${(t / 1e6).toFixed(2)} M`
        : Math.abs(t) >= 1e4
          ? `${Math.round(t).toLocaleString("en-GB")}`
          : t.toLocaleString("en-GB", {
              maximumFractionDigits: e,
              minimumFractionDigits: 0,
            }),
  kn = (t, e = true) =>
    t == null || !Number.isFinite(t)
      ? "—"
      : new Date(t).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          ...(e
            ? {
                year: "numeric",
              }
            : {}),
          timeZone: "UTC",
        }),
  hx = (t) => {
    if (t <= 0) return 1;
    const e = Math.pow(10, Math.floor(Math.log10(t))),
      n = t / e;
    return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((o) => n <= o) || 10) * e;
  };
function sM(t, e, n, i = 60) {
  const o = t.length,
    r = Math.ceil(o / i);
  if (r <= 1)
    return {
      categories: t,
      series: e,
      line: n,
      k: 1,
    };
  const c = Math.ceil(o / r),
    d = Array.from(
      {
        length: c,
      },
      (A, p) => t[p * r],
    ),
    u = (A) =>
      Array.from(
        {
          length: c,
        },
        (p, g) => {
          let m = 0;
          for (let w = g * r; w < Math.min(o, (g + 1) * r); w++) m += A[w] || 0;
          return m;
        },
      ),
    f = (A) =>
      Array.from(
        {
          length: c,
        },
        (p, g) => {
          let m = 0,
            w = 0;
          for (let v = g * r; v < Math.min(o, (g + 1) * r); v++) ((m += A[v] || 0), w++);
          return w ? m / w : 0;
        },
      );
  return {
    categories: d,
    series: e.map((A) => ({
      ...A,
      values: u(A.values),
    })),
    line: n
      ? {
          ...n,
          values: f(n.values),
        }
      : undefined,
    k: r,
  };
}
function useChartTip() {
  const [t, e] = React.useState(null);
  return {
    tip: t,
    show: (n, i, o) =>
      e({
        x: n,
        y: i,
        node: o,
      }),
    hide: () => e(null),
  };
}
function ChartTip({ tip: t, w: e }) {
  if (!t) return null;
  const n = t.x > e * 0.6;
  return (
    <div
      className="chart-tip"
      style={{
        left: n ? undefined : t.x + 12,
        right: n ? e - t.x + 12 : undefined,
        top: Math.max(4, t.y - 10),
      }}
    >
      {t.node}
    </div>
  );
}
function LineChart({
  series: t,
  envelope: e,
  markers: n = [],
  height: i = 260,
  yLabel: o = (A) => Ts(A),
  xMin: r,
  xMax: c,
  title: d,
  note: u,
  yMax: f,
}) {
  const A = React.useRef(null),
    [p, g] = React.useState(720),
    m = React.useRef(null),
    w = (Y) => {
      ((A.current = Y),
        m.current && (m.current.disconnect(), (m.current = null)),
        Y &&
          (g(Y.clientWidth || 720),
          (m.current = new ResizeObserver(() => g(Y.clientWidth || 720))),
          m.current.observe(Y)));
    },
    { tip: v, show: y, hide: x } = useChartTip(),
    k = {
      l: 54,
      r: 14,
      t: 12,
      b: 34,
    },
    j = i,
    S = React.useMemo(() => t.flatMap((Y) => Y.points).concat(e ? [...e.upper, ...e.lower] : []), [t, e]);
  if (!S.length) return <div className="chart-empty">{u || "No data for this chart."}</div>;
  const N = r ?? Math.min(...S.map((Y) => Y.x)),
    D = c ?? Math.max(...S.map((Y) => Y.x)),
    T = hx(f ?? Math.max(...S.map((Y) => Y.y), 1e-9)),
    I = (Y) => k.l + ((Y - N) / Math.max(1, D - N)) * (p - k.l - k.r),
    M = (Y) => k.t + (1 - Y / T) * (j - k.t - k.b),
    z = (Y) => Y.map((W, L) => `${L ? "L" : "M"}${I(W.x).toFixed(1)},${M(W.y).toFixed(1)}`).join(" "),
    U = 5,
    O = Math.max(3, Math.min(8, Math.floor((p - k.l - k.r) / 96))),
    re = Array.from(
      {
        length: O + 1,
      },
      (Y, W) => N + ((D - N) * W) / O,
    ),
    oe = D - N > 400 * nM,
    ie = (Y) =>
      oe
        ? new Date(Y).toLocaleDateString("en-GB", {
            month: "short",
            year: "2-digit",
            timeZone: "UTC",
          })
        : kn(Y, false),
    J = (Y) => {
      const W = Y.currentTarget.getBoundingClientRect(),
        L = Y.clientX - W.left;
      if (L < k.l || L > p - k.r) {
        x();
        return;
      }
      const V = N + ((L - k.l) / (p - k.l - k.r)) * (D - N),
        _ = t
          .map(($) => {
            if (!$.points.length) return null;
            let ee = $.points[0];
            for (const te of $.points) Math.abs(te.x - V) < Math.abs(ee.x - V) && (ee = te);
            return {
              s: $,
              p: ee,
            };
          })
          .filter(Boolean),
        q = _.length ? _[0].p.x : V;
      y(
        L,
        Y.clientY - W.top,
        <>
          <b>{kn(q)}</b>
          {_.map(({ s: $, p: ee }) => (
            <span key={$.key}>
              <i
                style={{
                  background: $.color,
                }}
              />
              {$.label}
              {": "}
              <b>{o(ee.y)}</b>
            </span>
          ))}
        </>,
      );
    },
    P = v ? v.x : null;
  return (
    <div className="chart-box" ref={w}>
      {d && <div className="chart-title">{d}</div>}
      <svg width={p} height={j} onMouseMove={J} onMouseLeave={x} role="img" aria-label={d || "chart"}>
        {Array.from(
          {
            length: U + 1,
          },
          (Y, W) => {
            const L = (T * W) / U;
            return (
              <g key={W}>
                <line x1={k.l} x2={p - k.r} y1={M(L)} y2={M(L)} stroke={ux} strokeWidth={1} />
                <text x={k.l - 6} y={M(L) + 3.5} textAnchor="end" fontSize={10} fill={Lh}>
                  {o(L)}
                </text>
              </g>
            );
          },
        )}
        {re.map((Y, W) => (
          <text
            key={W}
            x={I(Y)}
            y={j - k.b + 16}
            textAnchor={W === 0 ? "start" : W === O ? "end" : "middle"}
            fontSize={10}
            fill={Lh}
          >
            {ie(Y)}
          </text>
        ))}
        {e && e.upper.length > 1 && e.lower.length > 1 && (
          <path
            d={`${z(e.upper)} ${[...e.lower]
              .reverse()
              .map((Y) => `L${I(Y.x).toFixed(1)},${M(Y.y).toFixed(1)}`)
              .join(" ")} Z`}
            fill={e.color}
            opacity={0.14}
          />
        )}
        {t.map(
          (Y) =>
            Y.points.length > 1 && (
              <path
                key={Y.key}
                d={z(Y.points)}
                fill="none"
                stroke={Y.color}
                strokeWidth={Y.width ?? 2}
                strokeDasharray={Y.dashed ? "5 4" : undefined}
                strokeLinejoin="round"
              />
            ),
        )}
        {n.map((Y, W) => (
          <g key={W}>
            <line
              x1={I(Y.x)}
              x2={I(Y.x)}
              y1={k.t}
              y2={j - k.b}
              stroke={Y.color || Dm}
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text x={I(Y.x) + 4} y={k.t + 10 + W * 12} fontSize={10} fill={Dm} fontWeight={600}>
              {Y.label}
            </text>
          </g>
        ))}
        {P != null && <line x1={P} x2={P} y1={k.t} y2={j - k.b} stroke={Dm} strokeWidth={1} opacity={0.5} />}
        <line x1={k.l} x2={p - k.r} y1={j - k.b} y2={j - k.b} stroke={Lh} strokeWidth={1} />
      </svg>
      <ChartTip tip={v} w={p} />
      <div className="chart-legend">
        {t.map((Y) => (
          <span key={Y.key}>
            <i
              style={{
                background: Y.color,
                ...(Y.dashed
                  ? {
                      backgroundImage: `repeating-linear-gradient(90deg,${Y.color} 0 4px,transparent 4px 7px)`,
                      background: "none",
                    }
                  : {}),
              }}
            />
            {Y.label}
          </span>
        ))}
        {e && (
          <span>
            <i
              style={{
                background: e.color,
                opacity: 0.35,
              }}
            />
            {e.label}
          </span>
        )}
      </div>
      {u && <div className="chart-note">{u}</div>}
    </div>
  );
}
function BarChart({
  categories: t,
  series: e,
  line: n,
  stacked: i = false,
  height: o = 220,
  yLabel: r = (p) => Ts(p),
  title: c,
  note: d,
  onPick: u,
  highlight: f,
  maxBars: A = 60,
}) {
  const [p, g] = React.useState(720),
    m = React.useRef(null),
    w = React.useMemo(() => sM(t, e, n, A), [t, e, n, A]),
    v = w.categories,
    y = w.series,
    x = w.line,
    k = w.k,
    j = f == null ? f : Math.floor(f / k),
    S = u ? (P) => u(P * k) : undefined,
    N = (P) => {
      (m.current && (m.current.disconnect(), (m.current = null)),
        P &&
          (g(P.clientWidth || 720),
          (m.current = new ResizeObserver(() => g(P.clientWidth || 720))),
          m.current.observe(P)));
    },
    { tip: D, show: T, hide: I } = useChartTip(),
    M = {
      l: 50,
      r: 10,
      t: 12,
      b: 34,
    },
    z = o,
    U = v.length;
  if (!U) return <div className="chart-empty">{d || "No data for this chart."}</div>;
  const O = v.map((P, Y) =>
      i ? y.reduce((W, L) => W + Math.max(0, L.values[Y] || 0), 0) : Math.max(0, ...y.map((W) => W.values[Y] || 0)),
    ),
    re = hx(Math.max(...O, ...(x ? x.values : []), 1e-9)),
    oe = (P) => M.t + (1 - P / re) * (z - M.t - M.b),
    ie = (p - M.l - M.r) / U,
    J = Math.max(1, Math.ceil(U / Math.max(4, Math.floor((p - M.l - M.r) / 64))));
  return (
    <div className="chart-box" ref={N}>
      {c && <div className="chart-title">{c}</div>}
      <svg width={p} height={z} onMouseLeave={I} role="img" aria-label={c || "chart"}>
        {Array.from(
          {
            length: 5,
          },
          (P, Y) => {
            const W = (re * Y) / 4;
            return (
              <g key={Y}>
                <line x1={M.l} x2={p - M.r} y1={oe(W)} y2={oe(W)} stroke={ux} />
                <text x={M.l - 6} y={oe(W) + 3.5} textAnchor="end" fontSize={10} fill={Lh}>
                  {r(W)}
                </text>
              </g>
            );
          },
        )}
        {v.map((P, Y) => {
          const W = M.l + Y * ie,
            L = ie * 0.72;
          let V = 0;
          const _ = y.length;
          return (
            <g
              key={Y}
              className={S ? "col-pick" : undefined}
              onClick={() => S?.(Y)}
              onMouseMove={(q) => {
                const $ = q.currentTarget.ownerSVGElement.getBoundingClientRect();
                T(
                  q.clientX - $.left,
                  q.clientY - $.top,
                  <>
                    <b>{P}</b>
                    {y.map((ee) => (
                      <span key={ee.key}>
                        <i
                          style={{
                            background: ee.color,
                          }}
                        />
                        {ee.label}
                        {": "}
                        <b>{r(ee.values[Y] || 0)}</b>
                      </span>
                    ))}
                    {x && (
                      <span>
                        <i
                          style={{
                            background: x.color,
                          }}
                        />
                        {x.label}
                        {": "}
                        <b>{r(x.values[Y] || 0)}</b>
                      </span>
                    )}
                  </>,
                );
              }}
            >
              <rect x={W} y={M.t} width={ie} height={z - M.t - M.b} fill={j === Y ? "#f4f0ff" : "transparent"} />
              {y.map((q, $) => {
                const ee = Math.max(0, q.values[Y] || 0);
                if (!ee) return null;
                if (i) {
                  const G = oe(V),
                    Z = oe(V + ee);
                  return (
                    (V += ee),
                    (
                      <rect
                        key={q.key}
                        x={W + (ie - L) / 2}
                        y={Z}
                        width={L}
                        height={Math.max(0, G - Z - 1)}
                        fill={q.color}
                        rx={2}
                      />
                    )
                  );
                }
                const te = L / _;
                return (
                  <rect
                    key={q.key}
                    x={W + (ie - L) / 2 + $ * te}
                    y={oe(ee)}
                    width={Math.max(1, te - 2)}
                    height={z - M.b - oe(ee)}
                    fill={q.color}
                    rx={2}
                  />
                );
              })}
              {Y % J === 0 && (
                <text x={W + ie / 2} y={z - M.b + 16} textAnchor="middle" fontSize={10} fill={Lh}>
                  {P}
                </text>
              )}
            </g>
          );
        })}
        {x && (
          <path
            d={x.values
              .map((P, Y) => `${Y ? "L" : "M"}${(M.l + (Y + 0.5) * ie).toFixed(1)},${oe(P || 0).toFixed(1)}`)
              .join(" ")}
            fill="none"
            stroke={x.color}
            strokeWidth={2}
          />
        )}
        <line x1={M.l} x2={p - M.r} y1={z - M.b} y2={z - M.b} stroke={Lh} />
      </svg>
      <ChartTip tip={D} w={p} />
      {(y.length > 1 || x) && (
        <div className="chart-legend">
          {y.map((P) => (
            <span key={P.key}>
              <i
                style={{
                  background: P.color,
                }}
              />
              {P.label}
            </span>
          ))}
          {x && (
            <span>
              <i
                style={{
                  background: x.color,
                }}
              />
              {x.label}
            </span>
          )}
        </div>
      )}
      {(d || k > 1) && (
        <div className="chart-note">
          {k > 1
            ? `Each column sums ${k} periods (${t.length} periods in total)${x ? "; the line is averaged" : ""}. `
            : ""}
          {d}
        </div>
      )}
    </div>
  );
}
function UiIM({ rows: t, max: e, format: n = (r) => Ts(r), onPick: i, height: o = 22 }) {
  const r = e ?? Math.max(1e-9, ...t.map((c) => Math.max(Math.abs(c.value), c.ref ?? 0)));
  return (
    <div className="hbars">
      {t.map((c) => (
        <div
          key={c.key}
          className={`hbar-row ${i ? "pick" : ""}`}
          onClick={() => i?.(c.key)}
          style={{
            height: o,
          }}
          title={c.note}
        >
          <span className="hbar-label">{c.label}</span>
          <span className="hbar-track">
            <i
              style={{
                width: `${(100 * Math.abs(c.value)) / r}%`,
                background: c.color || EVM_COLOURS.pv,
              }}
            />
            {c.ref != null && (
              <b
                style={{
                  left: `${(100 * c.ref) / r}%`,
                }}
              />
            )}
          </span>
          <span className="hbar-value">{n(c.value)}</span>
        </div>
      ))}
    </div>
  );
}
function Heatmap({ rows: t, cols: e, value: n, format: i = (d) => Ts(d), onPick: o, legend: r, hue: c = "37,99,235" }) {
  let d = 1e-9;
  for (let u = 0; u < t.length; u++)
    for (let f = 0; f < e.length; f++) {
      const A = n(u, f);
      A != null && A > d && (d = A);
    }
  return (
    <div className="heatmap-wrap">
      <table className="heatmap">
        <thead>
          <tr>
            <th />
            {e.map((u) => (
              <th key={u}>{u}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.map((u, f) => (
            <tr key={u.key}>
              <th title={u.label}>{u.label}</th>
              {e.map((A, p) => {
                const g = n(f, p),
                  m = g == null ? 0 : 0.08 + 0.82 * Math.sqrt(g / d);
                return (
                  <td
                    key={A}
                    className={o ? "pick" : ""}
                    onClick={() => o?.(f, p)}
                    style={{
                      background: g == null ? "#f9f8fc" : `rgba(${c},${m.toFixed(2)})`,
                      color: m > 0.55 ? "#fff" : Dm,
                    }}
                    title={g == null ? "no data" : `${u.label} · ${A}: ${i(g)}`}
                  >
                    {g == null ? "" : i(g)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {r && <div className="chart-note">{r}</div>}
    </div>
  );
}
function Sparkline({ values: t, color: e = EVM_COLOURS.pv, width: n = 120, height: i = 28 }) {
  if (t.length < 2) return <span className="spark-empty">—</span>;
  const o = Math.min(...t),
    c = Math.max(...t) - o || 1,
    d = t
      .map(
        (u, f) =>
          `${f ? "L" : "M"}${((f / (t.length - 1)) * (n - 2) + 1).toFixed(1)},${(i - 2 - ((u - o) / c) * (i - 4)).toFixed(1)}`,
      )
      .join(" ");
  return (
    <svg width={n} height={i} className="spark">
      <path d={d} fill="none" stroke={e} strokeWidth={1.6} />
    </svg>
  );
}
export { dx, EVM_COLOURS, Ts, kn, LineChart, BarChart, UiIM, Heatmap, Sparkline };
