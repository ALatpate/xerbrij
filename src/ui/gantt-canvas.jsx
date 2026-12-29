import * as React from "react";
import { calendarSummary } from "../core/calendars.js";
const Tk = {
    day: 26,
    week: 7.2,
    month: 2.6,
    quarter: 0.95,
  },
  Ri = 26,
  Li = 46,
  $a = 330;
function ganttRows(t) {
  calendarSummary(t);
  const e = [],
    n = new Set(t.wbs.map((p) => p.id)),
    i = new Map(),
    o = [];
  t.wbs.forEach((p) => {
    const g = p.parentId && n.has(p.parentId) && p.parentId !== p.id ? p.parentId : "";
    g ? (i.has(g) || i.set(g, []), i.get(g).push(p)) : o.push(p);
  });
  const r = new Map(),
    c = [];
  t.activities
    .filter((p) => !p.summary)
    .forEach((p) => {
      p.wbsId && n.has(p.wbsId) ? (r.has(p.wbsId) || r.set(p.wbsId, []), r.get(p.wbsId).push(p)) : c.push(p);
    });
  const d = (p) => (p ? +new Date(p) : NaN),
    u = (p, g) => {
      const m = d(p.start),
        w = d(p.finish);
      isNaN(m) ||
        isNaN(w) ||
        e.push({
          key: `a:${p.id}:${e.length}`,
          level: g,
          name: p.name,
          id: p.id,
          summary: false,
          milestone: !!p.milestone,
          start: m,
          finish: Math.max(w, m),
          pct: p.percentComplete || 0,
          floatH: p.totalFloatHours ?? null,
          critical: p.totalFloatHours != null && p.totalFloatHours <= 0,
          index: e.length,
        });
    },
    f = new Set(),
    A = (p, g) => {
      if (f.has(p.id) || g > 40) return;
      f.add(p.id);
      const m = e.length;
      e.push({
        key: `w:${p.id}`,
        level: g,
        name: p.name || p.code || p.id,
        id: p.code || "",
        summary: true,
        milestone: false,
        start: NaN,
        finish: NaN,
        pct: 0,
        floatH: null,
        critical: false,
        index: m,
      });
      for (const v of i.get(p.id) || []) A(v, g + 1);
      for (const v of r.get(p.id) || []) u(v, g + 1);
      const w = e.slice(m + 1).filter((v) => !v.summary && !isNaN(v.start));
      w.length &&
        ((e[m].start = Math.min(...w.map((v) => v.start))), (e[m].finish = Math.max(...w.map((v) => v.finish))));
    };
  return (
    o.forEach((p) => A(p, 0)),
    t.wbs.forEach((p) => {
      f.has(p.id) || A(p, 0);
    }),
    c.forEach((p) => u(p, 0)),
    e
  );
}
function GanttCanvas({ schedule: t, pDates: e, sync: n, height: i }) {
  const o = React.useMemo(() => ganttRows(t), [t]),
    r = React.useMemo(() => {
      const Y = new Map();
      return (
        o.forEach((W) => {
          !W.summary && !Y.has(W.id) && Y.set(W.id, W);
        }),
        t.relationships
          .map((W) => ({
            p: Y.get(W.predecessorId),
            s: Y.get(W.successorId),
            type: W.type,
          }))
          .filter((W) => W.p && W.s)
      );
    }, [o, t]),
    [c, d] = React.useState("month"),
    [u, f] = React.useState(true),
    [A, p] = React.useState(false),
    [g, m] = React.useState(""),
    w = React.useRef(null),
    v = React.useRef(null),
    [y, x] = React.useState({
      top: 0,
      left: 0,
    }),
    [k, j] = React.useState({
      w: 900,
      h: 620,
    }),
    S = n?.only || null,
    N = React.useMemo(() => {
      const Y = g.trim().toLowerCase();
      if (!Y && !A && !S) return o;
      const W = new Set();
      return (
        o.forEach((L, V) => {
          const _ = !Y || L.name.toLowerCase().includes(Y) || L.id.toLowerCase().includes(Y),
            q = !A || L.critical || L.summary,
            $ = !S || S.has(L.id);
          _ && q && $ && !L.summary && W.add(V);
        }),
        o.forEach((L, V) => {
          if (L.summary) {
            for (let _ = V + 1; _ < o.length && o[_].level > L.level; _++)
              if (W.has(_)) {
                W.add(V);
                break;
              }
          }
        }),
        o.filter((L, V) => W.has(V))
      );
    }, [o, g, A, S]);
  React.useEffect(() => {
    if (!n?.selectedId || !w.current) return;
    const Y = N.findIndex((_) => !_.summary && _.id === n.selectedId);
    if (Y < 0) return;
    const W = w.current,
      L = Li + Y * Ri - W.clientHeight / 2 + Ri;
    W.scrollTo({
      top: Math.max(0, L),
      behavior: "smooth",
    });
    const V = N[Y];
    if (!isNaN(V.start)) {
      const _ = ((V.start - z) / 864e5) * O;
      (_ < W.scrollLeft || _ > W.scrollLeft + W.clientWidth - $a - 40) &&
        W.scrollTo({
          left: Math.max(0, _ - 120),
          behavior: "smooth",
        });
    }
  }, [n?.scrollKey, n?.selectedId]);
  const D = N.filter((Y) => !isNaN(Y.start)),
    T = D.length ? Math.min(...D.map((Y) => Y.start)) : Date.now(),
    I = D.length ? Math.max(...D.map((Y) => Y.finish)) : Date.now() + 864e5 * 30,
    M = 864e5 * 10,
    z = T - M,
    U = I + M,
    O = Tk[c],
    re = Math.max(400, ((U - z) / 864e5) * O),
    oe = Li + N.length * Ri + 20,
    ie = t.dataDate ? +new Date(t.dataDate) : NaN,
    J = (Y) => $a + ((Y - z) / 864e5) * O - y.left;
  (React.useEffect(() => {
    const Y = w.current;
    if (!Y) return;
    const W = new ResizeObserver(() =>
      j({
        w: Y.clientWidth,
        h: Y.clientHeight,
      }),
    );
    return (
      W.observe(Y),
      j({
        w: Y.clientWidth,
        h: Y.clientHeight,
      }),
      () => W.disconnect()
    );
  }, []),
    React.useEffect(() => {
      const Y = v.current;
      if (!Y) return;
      const W = Math.min(2, window.devicePixelRatio || 1);
      ((Y.width = k.w * W), (Y.height = k.h * W));
      const L = Y.getContext("2d");
      if (!L) return;
      (L.setTransform(W, 0, 0, W, 0, 0),
        L.clearRect(0, 0, k.w, k.h),
        (L.font = "12px 'Segoe UI', system-ui, sans-serif"),
        (L.textBaseline = "middle"),
        (L.fillStyle = "#f9f8fc"),
        L.fillRect(0, 0, k.w, Li),
        (L.strokeStyle = "#e6e4ef"),
        L.beginPath(),
        L.moveTo(0, Li + 0.5),
        L.lineTo(k.w, Li + 0.5),
        L.stroke());
      const V = new Date(z),
        _ = c === "quarter" ? 3 : c === "month" ? 1 : 0;
      if (_) {
        const te = _ === 3 ? Math.floor(V.getUTCMonth() / 3) * 3 : V.getUTCMonth(),
          G = new Date(Date.UTC(V.getUTCFullYear(), te, 1));
        for (; +G < U;) {
          const Z = J(+G);
          if (Z > $a - 80 && Z < k.w + 80) {
            ((L.strokeStyle = "#f0eef7"),
              L.beginPath(),
              L.moveTo(Z, Li),
              L.lineTo(Z, k.h),
              L.stroke(),
              (L.fillStyle = "#6d6689"));
            const le =
              c === "quarter"
                ? `Q${Math.floor(G.getUTCMonth() / 3) + 1} ${String(G.getUTCFullYear()).slice(2)}`
                : G.toLocaleString(undefined, {
                    month: "short",
                    year: "2-digit",
                    timeZone: "UTC",
                  });
            le && L.fillText(le, Z + 4, Li - 14);
          }
          G.setUTCMonth(G.getUTCMonth() + (_ || 1));
        }
      } else {
        const te = c === "day" ? 864e5 : 6048e5;
        for (let G = z - (z % te); G < U; G += te) {
          const Z = J(G);
          Z < $a - 60 ||
            Z > k.w + 60 ||
            ((L.strokeStyle = "#f0eef7"),
            L.beginPath(),
            L.moveTo(Z, Li),
            L.lineTo(Z, k.h),
            L.stroke(),
            (L.fillStyle = "#6d6689"),
            L.fillText(
              new Date(G).toLocaleDateString(undefined, {
                day: "2-digit",
                month: "short",
                timeZone: "UTC",
              }),
              Z + 4,
              Li - 14,
            ));
        }
      }
      const q = Math.max(0, Math.floor((y.top - Li) / Ri) - 2),
        $ = Math.min(N.length, q + Math.ceil(k.h / Ri) + 4);
      for (let te = q; te < $; te++) {
        const G = N[te],
          Z = Li + te * Ri - y.top + Ri / 2;
        if (
          Z < Li - Ri ||
          Z > k.h + Ri ||
          (te % 2 === 1 && ((L.fillStyle = "#fbfafd"), L.fillRect($a, Z - Ri / 2, k.w - $a, Ri)), isNaN(G.start))
        )
          continue;
        const le = J(G.start),
          ye = Math.max(c === "quarter" ? 1.5 : 3, ((G.finish - G.start) / 864e5) * O);
        if (!(le > k.w || le + ye < $a)) {
          if (G.summary)
            ((L.fillStyle = "#393256"),
              L.fillRect(le, Z - 4, ye, 7),
              L.beginPath(),
              L.moveTo(le, Z + 3),
              L.lineTo(le + 5, Z + 9),
              L.lineTo(le, Z + 9),
              L.fill(),
              L.beginPath(),
              L.moveTo(le + ye, Z + 3),
              L.lineTo(le + ye - 5, Z + 9),
              L.lineTo(le + ye, Z + 9),
              L.fill());
          else if (G.milestone) {
            const ae = n?.highlight?.get(G.id),
              we = !!n?.dim && !!n?.highlight && !ae;
            ((L.fillStyle = ae || (we ? "#c8c4d7" : G.critical ? "#b91c1c" : "#150e2e")),
              L.beginPath(),
              L.moveTo(le, Z - 7),
              L.lineTo(le + 7, Z),
              L.lineTo(le, Z + 7),
              L.lineTo(le - 7, Z),
              L.closePath(),
              L.fill());
          } else {
            const ae = n?.highlight?.get(G.id),
              we = !!n?.dim && !!n?.highlight && !ae;
            if (G.floatH != null && G.floatH > 0) {
              const xe = (G.floatH / 8 / 1) * O;
              ((L.fillStyle = we ? "#f0eef6" : "#dfdced"), L.fillRect(le + ye, Z - 2, Math.min(xe, 4e3), 4));
            }
            ((L.fillStyle = ae || (we ? "#d9d6e7" : G.critical ? "#e05252" : "#8980af")),
              L.fillRect(le, Z - 7, ye, 14),
              G.pct > 0 &&
                ((L.fillStyle = ae ? "rgba(20,11,46,.45)" : we ? "#c8c4d7" : G.critical ? "#8f1d1d" : "#4a4074"),
                L.fillRect(le, Z - 7, (ye * Math.min(100, G.pct)) / 100, 14)),
              (L.strokeStyle = ae ? "rgba(20,11,46,.35)" : we ? "#d9d6e7" : G.critical ? "#a83232" : "#69608f33"),
              L.strokeRect(le + 0.5, Z - 6.5, ye - 1, 13));
          }
          n?.selectedId &&
            G.id === n.selectedId &&
            !G.summary &&
            ((L.strokeStyle = "#140b2e"),
            (L.lineWidth = 2),
            L.strokeRect(le - 2.5, Z - 9.5, ye + 5, 19),
            (L.lineWidth = 1));
        }
      }
      if (u && c !== "quarter") {
        const te = new Map();
        for (let G = q; G < $; G++) {
          const Z = N[G];
          Z.summary ||
            te.set(Z.id, {
              y: Li + G * Ri - y.top + Ri / 2,
              s: Z.start,
              f: Z.finish,
            });
        }
        ((L.strokeStyle = "#9c96b6"), (L.lineWidth = 1));
        for (const G of r) {
          const Z = te.get(G.p.id),
            le = te.get(G.s.id);
          if (!Z || !le) continue;
          const ye = G.type === "SS" || G.type === "SF" ? J(Z.s) : J(Z.f),
            ae = G.type === "FF" || G.type === "SF" ? J(le.f) : J(le.s);
          if ((ye < $a && ae < $a) || (ye > k.w && ae > k.w)) continue;
          (L.beginPath(), L.moveTo(ye, Z.y));
          const we = Math.max(ye, ae) + 8;
          (L.lineTo(we, Z.y),
            L.lineTo(we, le.y),
            L.lineTo(ae, le.y),
            L.stroke(),
            L.beginPath(),
            L.moveTo(ae, le.y),
            L.lineTo(ae - 4, le.y - 3),
            L.lineTo(ae - 4, le.y + 3),
            L.closePath(),
            (L.fillStyle = "#9c96b6"),
            L.fill());
        }
      }
      const ee = (te, G, Z, le) => {
        const ye = J(te);
        ye < $a ||
          ye > k.w ||
          (L.save(),
          L.setLineDash(le),
          (L.strokeStyle = G),
          (L.lineWidth = 1.5),
          L.beginPath(),
          L.moveTo(ye, Li),
          L.lineTo(ye, k.h),
          L.stroke(),
          L.restore(),
          (L.fillStyle = G),
          L.fillRect(ye - 1, Li - 15, 2, 13),
          L.fillText(Z, ye + 4, Li - 30));
      };
      (isNaN(ie) || ((L.fillStyle = "#0f766e"), ee(ie, "#0f766e", "Data date", [4, 3])),
        (e || []).forEach((te, G) => {
          ((L.fillStyle = "#b45309"), ee(te.ms, G === 0 ? "#d97706" : "#b45309", te.label, [2, 3]));
        }),
        (L.fillStyle = "#ffffff"),
        L.fillRect(0, Li, $a, k.h - Li));
      for (let te = q; te < $; te++) {
        const G = N[te],
          Z = Li + te * Ri - y.top + Ri / 2;
        if (Z < Li - Ri || Z > k.h + Ri) continue;
        (te % 2 === 1 && ((L.fillStyle = "#fbfafd"), L.fillRect(0, Z - Ri / 2, $a, Ri)),
          n?.selectedId &&
            G.id === n.selectedId &&
            !G.summary &&
            ((L.fillStyle = "#f1ecff"), L.fillRect(0, Z - Ri / 2, $a, Ri)));
        const le = n?.highlight?.get(G.id);
        (le && !G.summary && ((L.fillStyle = le), L.fillRect($a - 8, Z - Ri / 2 + 4, 4, Ri - 8)),
          (L.fillStyle = G.summary ? "#150e2e" : n?.dim && n?.highlight && !le ? "#9c96b6" : "#393256"),
          (L.font = G.summary
            ? "600 12px 'Segoe UI', system-ui, sans-serif"
            : "12px 'Segoe UI', system-ui, sans-serif"));
        const ye = 10 + G.level * 12;
        let ae = G.name || G.id;
        const we = $a - ye - 12,
          xe = !G.summary && n?.tag?.get(G.id),
          Je = xe ? L.measureText(xe).width + 10 : 0;
        for (; L.measureText(ae).width > we - Je && ae.length > 4;) ae = ae.slice(0, -2);
        (ae !== (G.name || G.id) && (ae += "…"),
          L.fillText(ae, ye, Z),
          xe &&
            ((L.fillStyle = "#6d6689"),
            (L.font = "10px 'Segoe UI', system-ui, sans-serif"),
            L.fillText(xe, $a - 12 - L.measureText(xe).width, Z)),
          G.critical && !G.summary && ((L.fillStyle = "#b91c1c"), L.fillRect(2, Z - Ri / 2 + 3, 3, Ri - 6)));
      }
      ((L.fillStyle = "#f9f8fc"),
        L.fillRect(0, 0, $a, Li),
        (L.fillStyle = "#6d6689"),
        (L.font = "600 11px 'Segoe UI', system-ui, sans-serif"),
        L.fillText(`ACTIVITY  (${N.length} rows)`, 10, Li / 2 + 4),
        (L.strokeStyle = "#e6e4ef"),
        L.beginPath(),
        L.moveTo($a + 0.5, 0),
        L.lineTo($a + 0.5, k.h),
        L.stroke(),
        L.beginPath(),
        L.moveTo(0, Li + 0.5),
        L.lineTo(k.w, Li + 0.5),
        L.stroke());
    }, [N, r, c, y, k, u, z, O, ie, e, n?.highlight, n?.dim, n?.selectedId, n?.tag]));
  const P = (Y) => {
    if (!n?.onSelect) return;
    const W = Y.currentTarget.getBoundingClientRect(),
      L = Y.clientY - W.top;
    if (L < Li) return;
    const V = Math.floor((L - Li + y.top) / Ri),
      _ = N[V];
    _ && n.onSelect(_.summary ? null : _.id);
  };
  return (
    <div className="gantt">
      <div className="gantt-toolbar">
        <div className="gantt-zoom">
          {["day", "week", "month", "quarter"].map((Y) => (
            <button key={Y} className={c === Y ? "on" : ""} onClick={() => d(Y)}>
              {Y[0].toUpperCase() + Y.slice(1)}
            </button>
          ))}
        </div>
        <label className="gantt-check">
          <input type="checkbox" checked={u} onChange={(Y) => f(Y.target.checked)} />
          Logic
        </label>
        <label className="gantt-check">
          <input type="checkbox" checked={A} onChange={(Y) => p(Y.target.checked)} />
          Critical only
        </label>
        <input
          className="gantt-search"
          placeholder="Filter activities…"
          value={g}
          onChange={(Y) => m(Y.target.value)}
        />
        <span className="gantt-legend">
          <i className="bar" />
          Activity
          <i className="crit" />
          Critical
          <i className="float" />
          Float
          <i className="dd" />
          Data date
        </span>
      </div>
      <div
        className="gantt-wrap"
        ref={w}
        style={
          i
            ? {
                height: i,
              }
            : undefined
        }
        onScroll={(Y) =>
          x({
            top: Y.currentTarget.scrollTop,
            left: Y.currentTarget.scrollLeft,
          })
        }
      >
        <canvas
          ref={v}
          onClick={P}
          style={{
            width: k.w,
            height: k.h,
            position: "sticky",
            top: 0,
            left: 0,
            cursor: n?.onSelect ? "pointer" : "default",
          }}
        />
        <div
          style={{
            width: $a + re,
            height: oe,
            marginTop: -k.h,
          }}
        />
      </div>
    </div>
  );
}
export { ganttRows, GanttCanvas };
