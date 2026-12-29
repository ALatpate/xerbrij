import * as React from "react";
import { parseDateTime } from "../core/xml-and-dates.js";
import { withFloat } from "../quality/dcma.js";
import { groupActivities } from "../quality/tests.js";
import { formatDay } from "../core/format.js";
import { ActivityLink, FilePicker } from "./DecisionsView.jsx";
/* ===== the programme in 3D: time across, areas of work back, height = tasks under way. Plain canvas, no library ===== */
const X3_C = {
  a: [43, 135, 200],
  b: [219, 39, 119],
  g: [15, 181, 160],
};
function programmeCells(t) {
  const f = withFloat(t),
    grp = groupActivities(t),
    A = f.activities
      .filter((a) => !a.summary && !a.inactive && !a.milestone && a.durationHours > 0)
      .map((a) => ({
        a,
        s: parseDateTime(a.actualStart || a.start),
        f: parseDateTime(a.actualFinish || a.finish),
        g: grp(a),
        c: !(a.percentComplete >= 100) && a.totalFloatHours != null && a.totalFloatHours <= 0,
        d: a.percentComplete >= 100,
      }))
      .filter((x) => Number.isFinite(x.s) && Number.isFinite(x.f));
  if (!A.length) return null;
  const lo = Math.min(...A.map((x) => x.s)),
    hi = Math.max(...A.map((x) => x.f)),
    mo = (hi - lo) / 2629e6,
    st = mo > 90 ? 6 : mo > 30 ? 3 : 1,
    P = [],
    d0 = new Date(lo);
  for (
    let y = d0.getUTCFullYear(), m = Math.floor(d0.getUTCMonth() / st) * st;
    Date.UTC(y, m, 1) <= hi && P.length < 60;
    m += st
  )
    P.push([Date.UTC(y, m, 1), Date.UTC(y, m + st, 1)]);
  const G = new Map();
  for (const x of A) {
    G.has(x.g) ||
      G.set(x.g, {
        n: x.g,
        k: 0,
        s: Infinity,
      });
    const g = G.get(x.g);
    g.k++;
    g.s = Math.min(g.s, x.s);
  }
  let L = [...G.values()].sort((p, q) => q.k - p.k);
  const keep = new Set(L.slice(0, 13).map((g) => g.n)),
    more = L.length > 13;
  L = L.slice(0, 13);
  more &&
    L.push({
      n: "Other areas",
      k: 0,
      s: Infinity,
    });
  L.sort((p, q) => p.s - q.s);
  const gi = new Map(L.map((g, i) => [g.n, i])),
    C = new Map();
  for (const x of A) {
    const z = gi.get(keep.has(x.g) ? x.g : "Other areas");
    P.forEach(([p, q], i) => {
      if (x.s < q && x.f > p) {
        const k = i + "," + z;
        C.has(k) ||
          C.set(k, {
            i,
            z,
            l: [],
            c: 0,
            d: 0,
          });
        const c = C.get(k);
        c.l.push(x);
        x.c && c.c++;
        x.d && c.d++;
      }
    });
  }
  const ql = (p) => {
    const d = new Date(p);
    return st === 1
      ? d.toLocaleDateString("en-GB", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        })
      : st === 3
        ? `Q${d.getUTCMonth() / 3 + 1} ${d.getUTCFullYear() % 100}`
        : `${d.getUTCMonth() ? "H2" : "H1"} ${d.getUTCFullYear() % 100}`;
  };
  const cells = [...C.values()].map((c) => ({
      i: c.i,
      z: c.z,
      h: c.l.length,
      col: c.c ? "b" : c.d === c.l.length ? "g" : "a",
      l: c.l,
      c: c.c,
    })),
    dd = parseDateTime(t.dataDate || "");
  return {
    nx: P.length,
    nz: L.length,
    cells,
    max: Math.max(...cells.map((c) => c.h)),
    xl: P.map((p) => ql(p[0])),
    zl: L.map((g) => g.n),
    dd: Number.isFinite(dd) ? P.findIndex((p) => dd < p[1]) : -1,
  };
}
function drawProgramme(cv, D, V, hot) {
  const r = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  if (cv.width !== Math.round(W * r)) cv.width = Math.round(W * r);
  if (cv.height !== Math.round(H * r)) cv.height = Math.round(H * r);
  const x = cv.getContext("2d");
  x.setTransform(r, 0, 0, r, 0, 0);
  x.clearRect(0, 0, W, H);
  const sy = Math.sin(V.yaw),
    cy = Math.cos(V.yaw),
    sp = Math.sin(V.pitch),
    cp = Math.cos(V.pitch),
    dx = D.nx,
    dz = D.nz * V.dz,
    S =
      V.zoom *
      Math.min(
        W / (Math.abs(dx * cy) + Math.abs(dz * sy) + 5),
        H / ((Math.abs(dx * sy) + Math.abs(dz * cy)) * sp + V.hh * cp * 0.7 + 1.6),
      ),
    P = (a, h, b) => {
      const u = a - dx / 2,
        v = b * V.dz - dz / 2,
        X = u * cy - v * sy,
        Z = u * sy + v * cy;
      return [W / 2 + X * S + V.ox, H * V.cy + (Z * sp - h * cp) * S + V.oy];
    };
  const poly = (p, f, st) => {
      x.beginPath();
      p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])));
      x.closePath();
      f && ((x.fillStyle = f), x.fill());
      st && ((x.strokeStyle = st), x.stroke());
    },
    rgb = (c, k) =>
      `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, k > 1 ? v + (255 - v) * (k - 1) : v * k)))).join()})`;
  x.lineWidth = 1;
  poly([P(0, 0, 0), P(dx, 0, 0), P(dx, 0, D.nz), P(0, 0, D.nz)], V.dark ? "rgba(255,255,255,.035)" : "#f5f3fa");
  x.strokeStyle = V.dark ? "rgba(255,255,255,.09)" : "#e2e0ed";
  x.beginPath();
  for (let i = 0; i <= D.nx; i += D.nx > 30 ? 2 : 1) {
    const a = P(i, 0, 0),
      b = P(i, 0, D.nz);
    x.moveTo(...a);
    x.lineTo(...b);
  }
  for (let i = 0; i <= D.nz; i++) {
    const a = P(0, 0, i),
      b = P(dx, 0, i);
    x.moveTo(...a);
    x.lineTo(...b);
  }
  x.stroke();
  if (D.dd >= 0)
    poly([P(D.dd, 0, 0), P(D.dd + 1, 0, 0), P(D.dd + 1, 0, D.nz), P(D.dd, 0, D.nz)], "rgba(108,63,240,.16)");
  const dep = (c) => (c.i + 0.5 - dx / 2) * sy + ((c.z + 0.5) * V.dz - dz / 2) * cy,
    L = D.cells.map((c) => [dep(c), c]).sort((a, b) => a[0] - b[0]),
    hit = [],
    e = 0.1;
  for (const [, c] of L) {
    const h = Math.max(
        0.05,
        V.hh * Math.pow(c.h / D.max, 0.75) * Math.max(0, Math.min(1, V.t * 1.7 - (c.i / dx) * 0.7)),
      ),
      a = c.i + e,
      b = c.i + 1 - e,
      u = c.z + e,
      v = c.z + 1 - e,
      k = c === hot ? 1.35 : 1,
      col = X3_C[c.col],
      T = [P(a, h, u), P(b, h, u), P(b, h, v), P(a, h, v)],
      fz = cy >= 0 ? v : u,
      fx = sy >= 0 ? b : a;
    const s1 = [P(a, h, fz), P(b, h, fz), P(b, 0, fz), P(a, 0, fz)],
      s2 = [P(fx, h, u), P(fx, h, v), P(fx, 0, v), P(fx, 0, u)];
    poly(s1, rgb(col, 0.8 * k));
    poly(s2, rgb(col, 0.62 * k));
    poly(T, rgb(col, 1.12 * k), "rgba(255,255,255,.25)");
    hit.push([c, T, s1, s2]);
  }
  if (!V.dark) {
    x.fillStyle = "#554e70";
    x.font = "11px Manrope, sans-serif";
    const ev = Math.ceil(D.nx / 14),
      nz = cy >= 0 ? D.nz + 0.35 : -0.35;
    x.textAlign = "center";
    x.textBaseline = "top";
    for (let i = 0; i < D.nx; i += ev) {
      const q = P(i + 0.5, 0, nz);
      x.fillText(D.xl[i], q[0], q[1] + (cy >= 0 ? 2 : -14));
    }
    x.textBaseline = "middle";
    const lx = sy >= 0 ? -0.3 : -0.3,
      right = P(0, 0, 0)[0] > P(dx, 0, 0)[0];
    x.textAlign = right ? "left" : "right";
    D.zl.forEach((n, i) => {
      const q = P(lx, 0, i + 0.5);
      x.fillText(n.length > 30 ? n.slice(0, 29) + "…" : n, q[0] + (right ? 4 : -4), q[1]);
    });
  }
  return hit;
}
const x3In = (p, X, Y) => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      if (p[i][1] > Y !== p[j][1] > Y && X < ((p[j][0] - p[i][0]) * (Y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
        c = !c;
    return c;
  },
  x3Still = () => {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  };
function ProgrammeCanvas({ D, dark, spin, onPick, h = 560, label }) {
  const ref = React.useRef(null),
    V = React.useRef({
      yaw: -0.5,
      pitch: 0.62,
      zoom: 1,
      hh: 6.5,
      dz: 1.25,
      cy: dark ? 0.6 : 0.55,
      ox: 0,
      oy: 0,
      t: 0,
      dark,
    }),
    hit = React.useRef([]),
    hot = React.useRef(null),
    [tip, setTip] = React.useState(null),
    drag = React.useRef(null),
    kick = React.useRef(() => {});
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv || !D) return;
    const v = V.current;
    v.hh = Math.max(4, Math.min(9, (D.nx + D.nz) * 0.16));
    v.dz = Math.max(1.1, Math.min(3, (D.nx * 0.55) / D.nz));
    if (!dark) {
      v.ox = 60;
    }
    v.t = x3Still() ? 1 : 0;
    let raf = 0,
      on = true,
      last = 0;
    const draw = (now) => {
        raf = 0;
        if (!on || !cv.clientWidth) return;
        const dt = Math.min(60, now - (last || now));
        last = now;
        if (v.t < 1) v.t = Math.min(1, v.t + dt / 1100);
        if (spin && !drag.current && !x3Still()) v.yaw = -0.5 + 0.28 * Math.sin(now / 5200);
        hit.current = drawProgramme(cv, D, v, hot.current);
        if (v.t < 1 || (spin && !x3Still())) go();
        else last = 0;
      },
      go = () => {
        raf || (raf = requestAnimationFrame(draw));
      };
    kick.current = go;
    go();
    const ro2 = new ResizeObserver(go);
    ro2.observe(cv);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      ro2.disconnect();
    };
  }, [D, dark, spin]);
  const at = (e) => {
    const b = ref.current.getBoundingClientRect(),
      X = e.clientX - b.left,
      Y = e.clientY - b.top;
    for (let i = hit.current.length - 1; i >= 0; i--) {
      const [c, ...p] = hit.current[i];
      if (p.some((q) => x3In(q, X, Y))) return [c, X, Y];
    }
    return null;
  };
  const mv = (e) => {
    if (drag.current) {
      const d = drag.current;
      V.current.yaw = d.y + (e.clientX - d.X) * 0.006;
      V.current.pitch = Math.max(0.2, Math.min(1.45, d.p + (e.clientY - d.Y) * 0.005));
      Math.abs(e.clientX - d.X) + Math.abs(e.clientY - d.Y) > 4 && (d.m = true);
      setTip(null);
      kick.current();
      return;
    }
    if (dark) return;
    const q = at(e);
    (q?.[0] || null) !== hot.current && ((hot.current = q?.[0] || null), kick.current());
    setTip(
      q
        ? {
            c: q[0],
            X: q[1],
            Y: q[2],
          }
        : null,
    );
  };
  const nd = (f) => {
    f(V.current);
    kick.current();
  };
  return (
    <div
      className={"x3" + (dark ? " dark" : "")}
      style={{
        height: h,
      }}
    >
      <canvas
        ref={ref}
        role="img"
        aria-label={label}
        tabIndex={dark ? -1 : 0}
        onKeyDown={(e) => {
          const k = {
            ArrowLeft: [-0.12, 0],
            ArrowRight: [0.12, 0],
            ArrowUp: [0, 0.08],
            ArrowDown: [0, -0.08],
          }[e.key];
          if (k) {
            e.preventDefault();
            nd((v) => {
              v.yaw += k[0];
              v.pitch = Math.max(0.2, Math.min(1.45, v.pitch + k[1]));
            });
          }
        }}
        onPointerDown={(e) => {
          drag.current = {
            X: e.clientX,
            Y: e.clientY,
            y: V.current.yaw,
            p: V.current.pitch,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.m && onPick) {
            const q = at(e);
            onPick(q ? q[0] : null);
          }
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerMove={mv}
        onPointerLeave={() => {
          hot.current = null;
          setTip(null);
          kick.current();
        }}
      />
      {!dark && (
        <div className="x3-b">
          <button onClick={() => nd((v) => (v.zoom = Math.min(3, v.zoom * 1.2)))} aria-label="Zoom in">
            +
          </button>
          <button onClick={() => nd((v) => (v.zoom = Math.max(0.5, v.zoom / 1.2)))} aria-label="Zoom out">
            −
          </button>
          <button
            onClick={() =>
              nd((v) => {
                v.yaw = -0.5;
                v.pitch = 0.62;
                v.zoom = 1;
              })
            }
          >
            Reset
          </button>
          <button
            onClick={() =>
              nd((v) => {
                v.yaw = 0;
                v.pitch = 1.45;
              })
            }
          >
            From above
          </button>
        </div>
      )}
      {tip && (
        <div
          className="xg-tip"
          style={{
            left: Math.min(tip.X + 14, (ref.current?.clientWidth || 800) - 250),
            top: tip.Y + 14,
          }}
        >
          {D.zl[tip.c.z]}, {D.xl[tip.c.i]}: {tip.c.h} task{tip.c.h === 1 ? "" : "s"}
          {tip.c.c ? `, ${tip.c.c} critical` : ""}
        </div>
      )}
    </div>
  );
}
function ThreeView() {
  const [F, setF] = React.useState(null),
    [p, setP] = React.useState(null),
    D = React.useMemo(() => {
      try {
        return F ? programmeCells(F.sch) : null;
      } catch {
        return null;
      }
    }, [F]);
  React.useEffect(() => setP(null), [F]);
  const l = p ? [...p.l].sort((a, b) => b.c - a.c || a.f - b.f) : [];
  return (
    <div className="view-shell xt">
      <FilePicker
        f={F}
        set={setF}
        title="Programme in 3D"
        text="Time runs across, areas of work run back, and the height is the number of tasks under way."
      />
      {F && !D && <p className="xt-m bad">This file has no dated tasks to draw.</p>}
      {D && (
        <section className="workspace-card x3-card">
          <div className="x3-leg">
            <span>
              <i
                style={{
                  background: "#db2777",
                }}
              />
              Includes critical work
            </span>
            <span>
              <i
                style={{
                  background: "#2b87c8",
                }}
              />
              Other open work
            </span>
            <span>
              <i
                style={{
                  background: "#0fb5a0",
                }}
              />
              Complete
            </span>
            <em>Drag to turn. Click a block to list its tasks.</em>
          </div>
          <ProgrammeCanvas
            D={D}
            onPick={setP}
            label="Programme drawn as blocks by area and period"
            h={Math.min(640, Math.max(420, window.innerHeight - 330))}
          />
        </section>
      )}
      {p && (
        <section className="workspace-card">
          <div className="xt-h">
            <h3>
              {D.zl[p.z]}, {D.xl[p.i]}: {p.h} tasks
            </h3>
            <button className="link-button" onClick={() => setP(null)}>
              Close
            </button>
          </div>
          <div className="xt-sc">
            <table className="xt-c">
              <thead>
                <tr>
                  <th>Activity ID</th>
                  <th>Activity</th>
                  <th>Start</th>
                  <th>Finish</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {l.slice(0, 300).map((x) => (
                  <tr key={x.a.id}>
                    <td>
                      <ActivityLink id={x.a.id} f={F} />
                    </td>
                    <td>{x.a.name}</td>
                    <td>{formatDay(x.s)}</td>
                    <td>{formatDay(x.f)}</td>
                    <td className={x.c ? "xt-badt" : ""}>{x.c ? "Critical" : x.d ? "Complete" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
export { x3Still, ProgrammeCanvas, ThreeView };
