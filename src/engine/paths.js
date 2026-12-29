import { parseDateTime } from "../core/xml-and-dates.js";
import { constraintCode } from "../core/verify.js";
import { ScheduleModel } from "./cpm.js";
const A2 = ["FS", "SS", "FF", "SF"],
  Nk = [
    "As Soon As Possible",
    "As Late As Possible",
    "Must Start On",
    "Must Finish On",
    "Start No Earlier Than",
    "Start No Later Than",
    "Finish No Earlier Than",
    "Finish No Later Than",
  ];
function constraintLabel(t) {
  const e = constraintCode(t || "");
  return t ? Nk[e] || t : "none";
}
function logicStats(t) {
  const e = t.activities.filter((d) => !d.summary && d.activityType !== "WBS Summary" && !d.inactive),
    n = new Set(t.relationships.map((d) => d.predecessorId)),
    i = (d) => !d.actualFinish && (d.percentComplete || 0) < 100,
    o = e
      .filter((d) => !n.has(d.id) && d.finish && i(d))
      .sort((d, u) => parseDateTime(u.finish) - parseDateTime(d.finish));
  if (!o.length)
    return e.filter((d) => d.finish).sort((d, u) => parseDateTime(u.finish) - parseDateTime(d.finish))[0] || e[0];
  const r = parseDateTime(o[0].finish);
  return (
    o.find(
      (d) => (d.milestone || /milestone/i.test(d.activityType)) && Math.abs(parseDateTime(d.finish) - r) <= 864e5,
    ) || o[0]
  );
}
function Mk(t) {
  const e = new Set(t.relationships.map((n) => n.predecessorId));
  return t.activities
    .filter((n) => !n.summary && n.activityType !== "WBS Summary" && !n.inactive)
    .map((n) => ({
      id: n.id,
      name: n.name,
      milestone: !!n.milestone,
      finish: n.finish,
      sink: !e.has(n.id),
    }))
    .sort(
      (n, i) =>
        Number(i.sink) - Number(n.sink) ||
        Number(i.milestone) - Number(n.milestone) ||
        parseDateTime(i.finish) - parseDateTime(n.finish),
    );
}
function analysePaths(t, e = {}, n) {
  const i = e.basis || "recalculated",
    o = e.method || "driving",
    r = e.toleranceHours ?? 0.05,
    c = e.thresholdHours ?? 0,
    d = Math.max(1, Math.min(50, e.maxPaths ?? 5)),
    u = n?.model || new ScheduleModel(t),
    f = [],
    A = (e.endpointId && t.activities.find((W) => W.id === e.endpointId)) || logicStats(t);
  if (!A)
    return {
      basis: i,
      method: o,
      endpointId: "",
      endpointName: "",
      thresholdHours: c,
      paths: [],
      shared: {},
      nearCritical: [],
      critical: [],
      metrics: {},
      finish: NaN,
      dataDate: u.dataDate,
      notes: ["No activities."],
      cyclic: u.cyclic,
      importedPaths: [],
    };
  const p = u.byId.get(A.id);
  if (p == null)
    return {
      basis: i,
      method: o,
      endpointId: A.id,
      endpointName: A.name,
      thresholdHours: c,
      paths: [],
      shared: {},
      nearCritical: [],
      critical: [],
      metrics: {},
      finish: NaN,
      dataDate: u.dataDate,
      notes: ["Endpoint is not a scheduled activity."],
      cyclic: u.cyclic,
      importedPaths: [],
    };
  u.cyclic.length &&
    f.push(
      `Circular logic involving ${u.cyclic.length} activities (${u.cyclic.slice(0, 5).join(", ")}${u.cyclic.length > 5 ? "…" : ""}); paths through them are unreliable.`,
    );
  let g;
  if (i === "recalculated") g = n?.solution || u.solve("data_date");
  else {
    const W = u.nodes.length;
    g = {
      es: new Float64Array(W),
      ef: new Float64Array(W),
      ls: new Float64Array(W),
      lf: new Float64Array(W),
      tf: new Float64Array(W),
      ff: new Float64Array(W),
      finish: -1 / 0,
    };
    const L = new Map(t.activities.map((V) => [V.id, V]));
    for (const V of u.nodes) {
      const _ = L.get(V.id),
        q = parseDateTime(_.earlyStart || _.start),
        $ = parseDateTime(_.earlyFinish || _.finish);
      ((g.es[V.i] = Number.isFinite(q) ? q : NaN), (g.ef[V.i] = Number.isFinite($) ? $ : NaN));
      const ee = parseDateTime(_.lateStart || ""),
        te = parseDateTime(_.lateFinish || "");
      ((g.ls[V.i] = Number.isFinite(ee) ? ee : NaN),
        (g.lf[V.i] = Number.isFinite(te) ? te : NaN),
        (g.tf[V.i] = _.totalFloatHours != null ? _.totalFloatHours : NaN),
        (g.ff[V.i] = _.freeFloatHours != null ? _.freeFloatHours : NaN),
        Number.isFinite(g.ef[V.i]) && g.ef[V.i] > g.finish && (g.finish = g.ef[V.i]));
    }
    f.push(
      "Imported basis: dates and float are the ones stored in the source file; relationship slack is measured on those dates.",
    );
  }
  const m = u.backwardFrom(g, p),
    w = (W, L, V, _) => u.relationshipSlack(g, W, L, V, _),
    v = (W) => (i === "recalculated" || Number.isFinite(m.tf[W]) ? m.tf[W] : g.tf[W]),
    y = {};
  for (const W of u.nodes)
    y[W.id] = {
      id: W.id,
      es: g.es[W.i],
      ef: g.ef[W.i],
      ls: g.ls[W.i],
      lf: g.lf[W.i],
      tf: g.tf[W.i],
      ff: g.ff[W.i],
      tfToEndpoint: v(W.i),
      upstream: !!m.upstream[W.i],
      status: W.status,
      dur: W.dur,
      rem: W.rem,
    };
  const x = new Map(),
    k = [],
    j = (W, L) => {
      const V = u.nodes[L].preds.find((q) => q.i === W);
      if (!V) return null;
      const _ = w(W, L, V.type, V.lag);
      return {
        pred: u.nodes[W].id,
        succ: u.nodes[L].id,
        type: A2[V.type] || "FS",
        lagHours: V.lag,
        slackHours: Math.round(_ * 100) / 100,
        driving: Number.isFinite(_) && _ <= r,
      };
    },
    S = (W, L) => {
      const V = u.nodes[W],
        _ = v(W);
      let q = null,
        $ = 1 / 0,
        ee = 1 / 0,
        te = -1 / 0;
      for (const G of V.preds) {
        if (!m.upstream[G.i] || !L(G.i)) continue;
        const Z = w(G.i, W, G.type, G.lag);
        if (!Number.isFinite(Z) || Z > r) continue;
        const le = v(G.i),
          ye = Number.isFinite(le) && Number.isFinite(_) ? Math.abs(le - _) : 1 / 0,
          ae = g.ef[G.i];
        (ye < $ - 1e-9 || (Math.abs(ye - $) <= 1e-9 && (Z < ee - 1e-9 || (Math.abs(Z - ee) <= 1e-9 && ae > te)))) &&
          ((q = G.i), ($ = ye), (ee = Z), (te = ae));
      }
      return q;
    },
    N = (W, L) => {
      const V = u.nodes[W],
        _ = v(W);
      let q = null,
        $ = 1 / 0,
        ee = 1 / 0;
      for (const te of V.succs) {
        if (!m.upstream[te.i] || !L(te.i)) continue;
        const G = w(W, te.i, te.type, te.lag),
          Z = v(te.i);
        if (!Number.isFinite(G) || !Number.isFinite(Z)) continue;
        const le = Math.max(0, G) + Z;
        (le < $ - 1e-9 || (Math.abs(le - $) <= 1e-9 && G < ee - 1e-9)) && ((q = te.i), ($ = le), (ee = G));
      }
      return q != null && Number.isFinite(_) && $ > _ + Math.max(r, 0.5) ? null : q;
    },
    D = (W) => {
      const L = u.nodes[W];
      return L.status === 1
        ? "in progress"
        : L.status === 2
          ? "actual start"
          : (L.cdate != null &&
                (L.ctype === 2 || L.ctype === 4) &&
                Number.isFinite(g.es[W]) &&
                Math.abs(L.cal.hoursBetween(L.cdate, g.es[W])) <= r) ||
              (L.cdate != null &&
                (L.ctype === 3 || L.ctype === 6) &&
                Number.isFinite(g.ef[W]) &&
                Math.abs(L.cal.hoursBetween(L.cdate, g.ef[W])) <= r)
            ? "constraint"
            : i === "recalculated" &&
                Number.isFinite(g.es[W]) &&
                Math.abs(L.cal.hoursBetween(L.cal.nextWorkStart(u.dataDate), g.es[W])) <= r
              ? "data date"
              : null;
    };
  let T = "open start",
    I = null;
  const M = (W, L) => {
      const V = [W],
        _ = new Set([W]);
      let q = W;
      for (T = "open start", I = null; V.length < 5e3;) {
        const $ = S(q, (ee) => !_.has(ee));
        if ($ == null) {
          T = D(q) || "open start";
          break;
        }
        if ((V.push($), _.add($), (q = $), L($))) {
          ((T = "joins earlier path"), (I = $));
          break;
        }
      }
      return V.reverse();
    },
    z = (W, L) => {
      const V = [],
        _ = new Set([W]);
      let q = W;
      for (; V.length < 5e3;) {
        const $ = N(q, (ee) => !_.has(ee));
        if ($ == null || (V.push($), _.add($), (q = $), L($) || $ === p)) break;
      }
      return V;
    },
    U = (W, L, V, _, q) => {
      const $ = [];
      for (let ee = 1; ee < L.length; ee++) {
        const te = j(L[ee - 1], L[ee]);
        te && $.push(te);
      }
      return {
        rank: W,
        ids: L.map((ee) => u.nodes[ee].id),
        rels: $,
        floatHours: Number.isFinite(q) ? Math.round(q * 100) / 100 : NaN,
        joins: V == null ? null : u.nodes[V].id,
        label: W === 1 ? "Driving path" : `Float path ${W}`,
        origin: _,
      };
    },
    O = M(p, () => false);
  if ((O.forEach((W) => x.set(W, 1)), k.push(U(1, O, null, T, v(p))), o !== "driving")) {
    const W = (L) => (o === "total_float" ? v(L) : Number.isFinite(g.ff[L]) ? g.ff[L] : v(L));
    for (let L = 2; L <= d; L++) {
      let V = null,
        _ = 1 / 0,
        q = -1 / 0;
      for (const ye of u.nodes) {
        if (!m.upstream[ye.i] || x.has(ye.i) || ye.status === 2) continue;
        const ae = W(ye.i);
        if (!Number.isFinite(ae)) continue;
        const we = Math.round(ae * 100) / 100;
        (we < _ - 1e-9 || (Math.abs(we - _) <= 1e-9 && g.ef[ye.i] > q)) && ((V = ye.i), (_ = we), (q = g.ef[ye.i]));
      }
      if (V == null) break;
      const $ = M(V, (ye) => x.has(ye)),
        ee = T,
        te = I,
        G = z(V, (ye) => x.has(ye)),
        Z = [...$, ...G],
        le = G.length && x.has(G[G.length - 1]) ? G[G.length - 1] : null;
      (Z.forEach((ye) => {
        x.has(ye) || x.set(ye, L);
      }),
        k.push(U(L, Z, le ?? te, ee, v(V))));
    }
  }
  const re = {};
  for (const W of k) for (const L of W.ids) re[L] = (re[L] || 0) + 1;
  const oe = {};
  for (const [W, L] of Object.entries(re)) L > 1 && (oe[W] = L);
  const ie = [],
    J = [];
  for (const W of u.nodes) {
    if (!m.upstream[W.i] || W.status === 2) continue;
    const L = v(W.i);
    (Number.isFinite(L) && L <= r && J.push(W.id), Number.isFinite(L) && L <= c + r && L > r && ie.push(W.id));
  }
  const P = [],
    Y = new Map();
  for (const W of t.activities)
    W.floatPath != null && W.floatPath > 0 && (Y.get(W.floatPath) || Y.set(W.floatPath, []).get(W.floatPath)).push(W);
  return (
    [...Y.entries()]
      .sort((W, L) => W[0] - L[0])
      .forEach(([W, L]) =>
        P.push({
          path: W,
          ids: L.sort((V, _) => (V.floatPathOrder || 0) - (_.floatPathOrder || 0)).map((V) => V.id),
        }),
      ),
    P.length &&
      f.push(
        `${P.length} float path${P.length === 1 ? "" : "s"} were calculated by P6 and stored in the file; shown under "Imported P6 float paths".`,
      ),
    f.push(
      i === "recalculated"
        ? `Recalculated by Xerbrij's CPM at the data date; float is measured against "${A.name}" only (endpoint-relative), so an activity can show more float here than in the project-wide view.`
        : "Paths are traced through the stored relationships using the file's own dates.",
    ),
    {
      basis: i,
      method: o,
      endpointId: A.id,
      endpointName: A.name,
      thresholdHours: c,
      paths: k,
      shared: oe,
      nearCritical: ie,
      critical: J,
      metrics: y,
      finish: g.finish,
      dataDate: u.dataDate,
      notes: f,
      cyclic: u.cyclic,
      importedPaths: P,
    }
  );
}
function Mb(t, e, n, i) {
  const o = new Map(),
    r = new Map();
  for (const u of t.relationships)
    ((o.get(u.successorId) || o.set(u.successorId, []).get(u.successorId)).push(u.predecessorId),
      (r.get(u.predecessorId) || r.set(u.predecessorId, []).get(u.predecessorId)).push(u.successorId));
  const c = new Map([[e, 0]]),
    d = (u) => {
      let f = [e];
      for (let A = 1; A <= i && f.length; A++) {
        const p = [];
        for (const g of f)
          for (const m of (u === "up" ? o : r).get(g) || []) c.has(m) || (c.set(m, u === "up" ? -A : A), p.push(m));
        f = p;
      }
    };
  return (n !== "down" && d("up"), n !== "up" && d("down"), c);
}
function Ik(t, e, n, i) {
  const o = t.activities.find((f) => f.id === n),
    r = e.metrics[n],
    c = [];
  for (const f of e.paths)
    for (const A of f.rels) A.succ === n && A.driving && !c.some((p) => p.pred === A.pred) && c.push(A);
  if (!c.length && i && r) {
    const f = i.byId.get(n);
    if (f != null)
      for (const A of i.nodes[f].preds) {
        const p = i.nodes[A.i];
        e.metrics[p.id] &&
          c.push({
            pred: p.id,
            succ: n,
            type: A2[A.type] || "FS",
            lagHours: A.lag,
            slackHours: NaN,
            driving: false,
          });
      }
  }
  const d = o ? t.calendars.find((f) => f.id === o.calendarId) : undefined,
    u = e.paths.filter((f) => f.ids.includes(n)).map((f) => f.rank);
  return {
    drivers: c,
    constraint:
      o?.constraintType && constraintCode(o.constraintType)
        ? `${constraintLabel(o.constraintType)}${o.constraintDate ? " " + o.constraintDate.slice(0, 10) : ""}`
        : "none",
    calendar: d ? `${d.name} (${d.hoursPerDay} h/day)` : "project default",
    status: r ? (r.status === 2 ? "complete" : r.status === 1 ? "in progress" : "not started") : "",
    float:
      r && Number.isFinite(r.tfToEndpoint)
        ? `${Math.round((r.tfToEndpoint / 8) * 10) / 10} d to endpoint (${Number.isFinite(r.tf) ? Math.round((r.tf / 8) * 10) / 10 + " d project" : "n/a"})`
        : "n/a",
    onPaths: u,
  };
}
function Dk(t, e, n = 12) {
  const i = new Map(),
    o = new Map();
  for (const u of t.relationships)
    ((i.get(u.successorId) || i.set(u.successorId, []).get(u.successorId)).push(u.predecessorId),
      (o.get(u.predecessorId) || o.set(u.predecessorId, []).get(u.predecessorId)).push(u.successorId));
  const r = new Map(t.activities.map((u) => [u.id, u])),
    c = (u) => {
      const f = new Set(),
        A = [u];
      for (; A.length;) {
        const p = A.pop();
        for (const g of i.get(p) || []) f.has(g) || (f.add(g), A.push(g));
      }
      return f.size;
    },
    d = [];
  for (const [u, f] of Object.entries(e.metrics)) {
    if (!f.upstream || f.status === 2) continue;
    const A = (i.get(u) || []).length,
      p = (o.get(u) || []).length;
    (A >= 3 || (A >= 2 && p >= 2)) &&
      d.push({
        id: u,
        name: r.get(u)?.name || u,
        inDegree: A,
        outDegree: p,
        upstreamCount: c(u),
        tfToEndpoint: f.tfToEndpoint,
      });
  }
  return d
    .sort((u, f) => f.inDegree * f.outDegree - u.inDegree * u.outDegree || u.tfToEndpoint - f.tfToEndpoint)
    .slice(0, n);
}
export { constraintLabel, Mk, analysePaths, Mb, Ik, Dk };
