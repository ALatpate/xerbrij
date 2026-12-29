function buildGraph(t, e) {
  const n = t.activities.filter((f) => !f.summary && f.activityType !== "WBS Summary" && !f.inactive),
    i = new Map(n.map((f) => [f.id, f])),
    o = new Map(),
    r = new Map();
  for (const f of t.relationships)
    !i.has(f.predecessorId) ||
      !i.has(f.successorId) ||
      ((o.get(f.successorId) || o.set(f.successorId, []).get(f.successorId)).push({
        id: f.predecessorId,
        type: f.type,
        lag: f.lagHours || 0,
      }),
      (r.get(f.predecessorId) || r.set(f.predecessorId, []).get(f.predecessorId)).push({
        id: f.successorId,
        type: f.type,
        lag: f.lagHours || 0,
      }));
  const c = {
      openStarts: [],
      openEnds: [],
      negativeLags: [],
      longLags: [],
      outOfSequence: [],
      constraints: [],
      danglingSS: [],
      danglingFF: [],
      cyclic: e?.cyclic || [],
    },
    d = (f) => !!f.actualFinish || (f.percentComplete || 0) >= 100,
    u = (f) => !!f.actualStart || (f.percentComplete || 0) > 0;
  for (const f of n) {
    const A = o.get(f.id) || [],
      p = r.get(f.id) || [];
    if (
      (!A.length && !u(f) && c.openStarts.push(f.id),
      !p.length && !d(f) && c.openEnds.push(f.id),
      A.length &&
        A.every((g) => g.type === "SS") &&
        !p.some((g) => g.type === "FF" || g.type === "FS") &&
        c.danglingSS.push(f.id),
      p.length &&
        p.every((g) => g.type === "FF") &&
        !A.some((g) => g.type === "FS" || g.type === "SS") &&
        c.danglingFF.push(f.id),
      f.constraintType &&
        f.constraintType !== "none" &&
        f.constraintType !== "0" &&
        f.constraintType !== "As Soon As Possible" &&
        c.constraints.push({
          id: f.id,
          type: f.constraintType,
          date: f.constraintDate || "",
        }),
      u(f))
    )
      for (const g of A) {
        const m = i.get(g.id);
        m &&
          ((g.type === "FS" && !d(m)) || (g.type === "SS" && !u(m))) &&
          c.outOfSequence.push({
            id: f.id,
            predecessor: g.id,
            type: g.type,
          });
      }
  }
  for (const f of t.relationships) {
    if (!i.has(f.predecessorId) || !i.has(f.successorId)) continue;
    const A = {
      pred: f.predecessorId,
      succ: f.successorId,
      type: f.type,
      lagHours: f.lagHours || 0,
      slackHours: NaN,
      driving: false,
    };
    (f.lagHours || 0) < 0 ? c.negativeLags.push(A) : (f.lagHours || 0) > 80 && c.longLags.push(A);
  }
  return c;
}
function Ek(t, e) {
  const n = new Map(t.activities.map((o) => [o.id, o])),
    i = new Map();
  for (const o of t.relationships) {
    const r = n.get(o.predecessorId),
      c = n.get(o.successorId);
    if (!r || !c) continue;
    const d = e(r),
      u = e(c);
    if (d === u) continue;
    const f = `${d}→${u}`,
      A =
        i.get(f) ||
        i
          .set(f, {
            from: d,
            to: u,
            count: 0,
            rels: [],
          })
          .get(f);
    (A.count++,
      A.rels.length < 200 &&
        A.rels.push({
          pred: r.id,
          succ: c.id,
          type: o.type,
          lagHours: o.lagHours || 0,
          slackHours: NaN,
          driving: false,
        }));
  }
  return [...i.values()].sort((o, r) => r.count - o.count);
}
function v2(t, e) {
  const n = t.length,
    i = new Array(n).fill(0),
    o = Array.from(
      {
        length: n,
      },
      () => [],
    );
  for (const f of e) f.kind === "logic" && (o[f.from].push(f.to), i[f.to]++);
  const r = new Array(n).fill(0),
    c = [];
  for (let f = 0; f < n; f++) i[f] === 0 && c.push(f);
  let d = 0;
  const u = new Array(n).fill(false);
  for (; d < c.length;) {
    const f = c[d++];
    u[f] = true;
    for (const A of o[f]) ((r[A] = Math.max(r[A], r[f] + 1)), --i[A] === 0 && c.push(A));
  }
  for (let f = 0; f < n; f++) u[f] || (r[f] = Math.max(r[f], 0));
  t.forEach((f, A) => {
    f.layer = r[A];
  });
}
function b2(t, e, n = 6) {
  const i = new Map();
  t.forEach((u, f) => (i.get(u.layer) || i.set(u.layer, []).get(u.layer)).push(f));
  const o = [...i.keys()].sort((u, f) => u - f),
    r = t.map(() => []),
    c = t.map(() => []);
  for (const u of e) u.kind === "logic" && (r[u.to].push(u.from), c[u.from].push(u.to));
  for (const u of o)
    i.get(u).sort((f, A) => (t[f].group < t[A].group ? -1 : t[f].group > t[A].group ? 1 : t[f].id < t[A].id ? -1 : 1));
  const d = () => {
    for (const u of o)
      i.get(u).forEach((f, A) => {
        t[f].order = A;
      });
  };
  d();
  for (let u = 0; u < n; u++) {
    const f = u % 2 === 0,
      A = f ? o : [...o].reverse();
    for (const p of A) {
      const g = i.get(p),
        m = new Map();
      for (const w of g) {
        const v = f ? r[w] : c[w];
        if (!v.length) {
          m.set(w, t[w].order);
          continue;
        }
        m.set(w, v.reduce((y, x) => y + t[x].order, 0) / v.length);
      }
      (g.sort((w, v) => m.get(w) - m.get(v) || (t[w].group < t[v].group ? -1 : 1)),
        g.forEach((w, v) => {
          t[w].order = v;
        }));
    }
  }
  d();
}
function Xf(t, e, n = {}) {
  (v2(t, e), b2(t, e));
  const i = n.dx ?? 150,
    o = n.dy ?? 36,
    r = new Map();
  t.forEach((d) => r.set(d.layer, Math.max(r.get(d.layer) || 0, d.order + 1)));
  const c = Math.max(1, ...r.values());
  t.forEach((d) => {
    if (d.pinned) return;
    const u = r.get(d.layer) || 1;
    ((d.x = d.layer * i), (d.y = (d.order - (u - 1) / 2) * o + (c * o) / 2), (d.vx = 0), (d.vy = 0));
  });
}
function Ib(t, e, n, i = {}) {
  (v2(t, e), b2(t, e));
  const o = i.pxPerDay ?? 4,
    r = i.dy ?? 34,
    c = t.map((A) => n(A.id)).filter((A) => Number.isFinite(A)),
    d = c.length ? Math.min(...c) : 0,
    u = new Map();
  t.forEach((A) => u.set(A.layer, Math.max(u.get(A.layer) || 0, A.order + 1)));
  const f = Math.max(1, ...u.values());
  t.forEach((A) => {
    if (A.pinned) return;
    const p = n(A.id),
      g = u.get(A.layer) || 1;
    ((A.x = Number.isFinite(p) ? ((p - d) / 864e5) * o : A.layer * 60),
      (A.y = (A.order - (g - 1) / 2) * r + (f * r) / 2),
      (A.vx = 0),
      (A.vy = 0));
  });
}
class GraphLayout {
  constructor(e, n, i = {}) {
    ((this.allNodes = e), (this.allEdges = n), (this.o = i));
  }
  allNodes;
  allEdges;
  o;
  alpha = 1;
  groupCentres = new Map();
  active = null;
  step() {
    const e = this.alpha;
    if (e < 0.003) return;
    const n = this.active,
      i = n ? this.allNodes.filter((m, w) => n[w]) : this.allNodes,
      o = n
        ? this.allEdges
            .filter((m) => n[m.from] && n[m.to])
            .map((m) => ({
              ...m,
              from: this.allNodes[m.from],
              to: this.allNodes[m.to],
            }))
        : this.allEdges.map((m) => ({
            ...m,
            from: this.allNodes[m.from],
            to: this.allNodes[m.to],
          })),
      r = this.o.linkDistance ?? 60,
      c = this.o.charge ?? 900,
      d = this.o.groupStrength ?? 0.05,
      u = this.o.centreStrength ?? 0.01;
    this.groupCentres.clear();
    for (const m of i) {
      const w =
        this.groupCentres.get(m.group) ||
        this.groupCentres
          .set(m.group, {
            x: 0,
            y: 0,
            n: 0,
          })
          .get(m.group);
      ((w.x += m.x), (w.y += m.y), w.n++);
    }
    for (const m of this.groupCentres.values()) ((m.x /= m.n), (m.y /= m.n));
    let f = 0,
      A = 0;
    for (const m of i) ((f += m.x), (A += m.y));
    ((f /= i.length || 1), (A /= i.length || 1));
    const p = r * 1.6,
      g = new Map();
    i.forEach((m, w) => {
      const v = `${Math.floor(m.x / p)},${Math.floor(m.y / p)}`;
      (g.get(v) || g.set(v, []).get(v)).push(w);
    });
    for (let m = 0; m < i.length; m++) {
      const w = i[m],
        v = Math.floor(w.x / p),
        y = Math.floor(w.y / p);
      for (let x = -1; x <= 1; x++)
        for (let k = -1; k <= 1; k++) {
          const j = g.get(`${v + x},${y + k}`);
          if (j)
            for (const S of j) {
              if (S <= m) continue;
              const N = i[S];
              let D = w.x - N.x,
                T = w.y - N.y,
                I = D * D + T * T;
              if ((I < 1 && ((D = (m % 7) - 3), (T = (S % 5) - 2), (I = D * D + T * T + 1)), I > p * p * 2.5)) continue;
              const M = (c * e) / I,
                z = (D * M) / Math.sqrt(I),
                U = (T * M) / Math.sqrt(I);
              (w.pinned || ((w.vx += z), (w.vy += U)), N.pinned || ((N.vx -= z), (N.vy -= U)));
            }
        }
    }
    for (const m of o) {
      const w = m.from,
        v = m.to,
        y = v.x - w.x,
        x = v.y - w.y,
        k = Math.sqrt(y * y + x * x) || 1,
        j = m.kind === "logic" ? r : r * 1.8,
        S = (m.kind === "logic" ? 0.08 : 0.02) * e,
        N = (k - j) * S,
        D = (y / k) * N,
        T = (x / k) * N;
      if (
        (w.pinned || ((w.vx += D), (w.vy += T)),
        v.pinned || ((v.vx -= D), (v.vy -= T)),
        m.kind === "logic" && y < j * 0.6)
      ) {
        const I = 0.02 * e;
        (w.pinned || (w.vx -= I * 10), v.pinned || (v.vx += I * 10));
      }
    }
    for (const m of i) {
      if (m.pinned) {
        ((m.vx = 0), (m.vy = 0));
        continue;
      }
      const w = this.groupCentres.get(m.group);
      (w && w.n > 1 && ((m.vx += (w.x - m.x) * d * e), (m.vy += (w.y - m.y) * d * e)),
        (m.vx += (f - m.x) * u * e),
        (m.vy += (A - m.y) * u * e),
        (m.vx *= 0.6),
        (m.vy *= 0.6),
        (m.x += m.vx),
        (m.y += m.vy));
    }
    this.alpha *= 0.985;
  }
  reheat(e = 0.6) {
    this.alpha = Math.max(this.alpha, e);
  }
}
function k0(t) {
  let e = 1 / 0,
    n = 1 / 0,
    i = -1 / 0,
    o = -1 / 0;
  for (const r of t) (r.x < e && (e = r.x), r.y < n && (n = r.y), r.x > i && (i = r.x), r.y > o && (o = r.y));
  return Number.isFinite(e)
    ? {
        minX: e,
        minY: n,
        maxX: i,
        maxY: o,
      }
    : {
        minX: 0,
        minY: 0,
        maxX: 1,
        maxY: 1,
      };
}
export { buildGraph, Ek, Xf, Ib, GraphLayout, k0 };
