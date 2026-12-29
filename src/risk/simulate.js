import { ScheduleModel } from "../engine/cpm.js";
import { riskSolver, sortedOrder } from "./blood-dates.js";
const RISK_DEFAULTS = {
  iterations: 5e3,
  distribution: "pert",
  optimisticPct: 90,
  pessimisticPct: 130,
  correlation: 0.2,
  seed: 20260901,
  basis: "uncertainty",
  mitigation: "pre",
  register: null,
};
function mulberry32(t) {
  let e = t >>> 0;
  return () => {
    ((e |= 0), (e = (e + 1831565813) | 0));
    let n = Math.imul(e ^ (e >>> 15), 1 | e);
    return ((n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n), ((n ^ (n >>> 14)) >>> 0) / 4294967296);
  };
}
function inverseNormal(t) {
  const e = [
      -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716,
      2.506628277459239,
    ],
    n = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
    i = [
      -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968,
      2.938163982698783,
    ],
    o = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416],
    r = 0.02425;
  (t <= 0 && (t = 1e-12), t >= 1 && (t = 1 - 1e-12));
  let c, d;
  return t < r
    ? ((c = Math.sqrt(-2 * Math.log(t))),
      (((((i[0] * c + i[1]) * c + i[2]) * c + i[3]) * c + i[4]) * c + i[5]) /
        ((((o[0] * c + o[1]) * c + o[2]) * c + o[3]) * c + 1))
    : t > 1 - r
      ? ((c = Math.sqrt(-2 * Math.log(1 - t))),
        -(((((i[0] * c + i[1]) * c + i[2]) * c + i[3]) * c + i[4]) * c + i[5]) /
          ((((o[0] * c + o[1]) * c + o[2]) * c + o[3]) * c + 1))
      : ((c = t - 0.5),
        (d = c * c),
        ((((((e[0] * d + e[1]) * d + e[2]) * d + e[3]) * d + e[4]) * d + e[5]) * c) /
          (((((n[0] * d + n[1]) * d + n[2]) * d + n[3]) * d + n[4]) * d + 1));
}
function d0(t) {
  const e = [
    76.18009172947146, -86.50532032941678, 24.01409824083091, -1.231739572450155, 0.001208650973866179,
    -5395239384953e-18,
  ];
  let n = t,
    i = t + 5.5;
  i -= (t + 0.5) * Math.log(i);
  let o = 1.000000000190015;
  for (let r = 0; r < 6; r++) o += e[r] / ++n;
  return -i + Math.log((2.5066282746310007 * o) / t);
}
function jw(t, e, n) {
  let r = t + e,
    c = t + 1,
    d = t - 1,
    u = 1,
    f = 1 - (r * n) / c;
  (Math.abs(f) < 1e-300 && (f = 1e-300), (f = 1 / f));
  let A = f;
  for (let p = 1; p <= 200; p++) {
    const g = 2 * p;
    let m = (p * (e - p) * n) / ((d + g) * (t + g));
    ((f = 1 + m * f),
      Math.abs(f) < 1e-300 && (f = 1e-300),
      (u = 1 + m / u),
      Math.abs(u) < 1e-300 && (u = 1e-300),
      (f = 1 / f),
      (A *= f * u),
      (m = (-(t + p) * (r + p) * n) / ((t + g) * (c + g))),
      (f = 1 + m * f),
      Math.abs(f) < 1e-300 && (f = 1e-300),
      (u = 1 + m / u),
      Math.abs(u) < 1e-300 && (u = 1e-300),
      (f = 1 / f));
    const w = f * u;
    if (((A *= w), Math.abs(w - 1) < 3e-12)) break;
  }
  return A;
}
function betaCdf(t, e, n) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const i = Math.exp(d0(e + n) - d0(e) - d0(n) + e * Math.log(t) + n * Math.log(1 - t));
  return t < (e + 1) / (e + n + 2) ? (i * jw(e, n, t)) / e : 1 - (i * jw(n, e, 1 - t)) / n;
}
function a4(t, e, n) {
  let i = 0,
    o = 1;
  for (let r = 0; r < 60; r++) {
    const c = (i + o) / 2;
    betaCdf(c, e, n) < t ? (i = c) : (o = c);
  }
  return (i + o) / 2;
}
const Sw = new Map(),
  Fh = 2048;
function betaTable(t, e) {
  const n = `${t.toFixed(5)}|${e.toFixed(5)}`;
  let i = Sw.get(n);
  if (!i) {
    i = new Float64Array(Fh + 1);
    for (let o = 1; o < Fh; o++) i[o] = a4(o / Fh, t, e);
    ((i[0] = 0), (i[Fh] = 1), Sw.set(n, i));
  }
  return i;
}
function sampleDuration(t, e, n, i, o) {
  if (o <= n) return n;
  switch (t) {
    case "uniform":
      return n + e * (o - n);
    case "triangular": {
      const r = (i - n) / (o - n);
      return e < r ? n + Math.sqrt(e * (o - n) * (i - n)) : o - Math.sqrt((1 - e) * (o - n) * (o - i));
    }
    case "lognormal": {
      const r = Math.log(Math.max(1e-9, i)),
        c = Math.max(1e-6, (Math.log(Math.max(1e-9, o)) - Math.log(Math.max(1e-9, n))) / 3.29);
      return Math.min(o * 1.5, Math.max(n * 0.5, Math.exp(r + c * inverseNormal(e))));
    }
    default: {
      const r = o - n,
        c = 1 + (4 * (i - n)) / r,
        d = 1 + (4 * (o - i)) / r,
        u = betaTable(c, d),
        f = Math.min(Fh - 1e-9, Math.max(0, e * Fh)),
        A = Math.floor(f),
        p = f - A;
      return n + (u[A] + (u[A + 1] - u[A]) * p) * r;
    }
  }
}
const o4 = {
    pert: "PERT",
    triangular: "Triangular",
    uniform: "Uniform",
    lognormal: "Lognormal",
  },
  ad = (t) => o4[t] || t;
function latinHypercube(t, e) {
  const n = new Float64Array(t);
  for (let i = 0; i < t; i++) n[i] = (i + e()) / t;
  for (let i = t - 1; i > 0; i--) {
    const o = Math.floor(e() * (i + 1)),
      r = n[i];
    ((n[i] = n[o]), (n[o] = r));
  }
  return n;
}
function applyCorrelation(t, e, n) {
  if (e <= 0 || t.length < 2) return;
  const i = t[0].length,
    o = Math.sqrt(e),
    r = Math.sqrt(1 - e),
    c = new Float64Array(i);
  for (let d = 0; d < i; d++) c[d] = inverseNormal(n());
  for (let d = 0; d < t.length; d++) {
    const u = new Float64Array(i);
    for (let g = 0; g < i; g++) u[g] = o * c[g] + r * inverseNormal(n());
    const f = sortedOrder(u),
      A = Float64Array.from(t[d]).sort(),
      p = new Float64Array(i);
    for (let g = 0; g < i; g++) p[f[g]] = A[g];
    t[d] = p;
  }
}
const rankOf = (t) => {
  const e = t.length,
    n = sortedOrder(t),
    i = new Float64Array(e);
  return (
    n.forEach((o, r) => {
      i[o] = r;
    }),
    i
  );
};
function rankCorrelation(t, e) {
  const n = t.length;
  if (n < 3) return 0;
  const i = rankOf(t),
    o = rankOf(e),
    r = (n - 1) / 2;
  let c = 0,
    d = 0,
    u = 0;
  for (let f = 0; f < n; f++) {
    const A = i[f] - r,
      p = o[f] - r;
    ((c += A * p), (d += A * A), (u += p * p));
  }
  return d > 0 && u > 0 ? c / Math.sqrt(d * u) : 0;
}
const quantile = (t, e) => t[Math.min(t.length - 1, Math.max(0, Math.floor(e * t.length)))];
function simulateRisk(t, e, n, wasm) {
  const i = new ScheduleModel(t),
    o = i.nodes,
    r = o.length,
    c = Math.max(100, Math.floor(e.iterations)),
    d = mulberry32(e.seed),
    u = i.defaultCal,
    f = i.dataDate,
    A = u.hoursPerDay,
    p = e.basis === "register" && !!e.register,
    g = new Map(p ? e.register.uncertainty : []),
    m = p ? e.register.risks.filter((Qe) => Qe.targets.length && !/closed/i.test(Qe.status)) : [],
    w = e.mitigation === "post",
    v = new Float64Array(r),
    y = o.map((Qe, Nt) => {
      v[Nt] = Qe.status === 2 ? 0 : Qe.status === 1 ? Qe.rem : Qe.dur;
      const Mt = g.get(Qe.id);
      return Mt
        ? {
            optimistic: Mt.optimistic,
            likely: Mt.likely,
            pessimistic: Mt.pessimistic,
            distribution: Mt.distribution || e.distribution,
            group: Mt.group || "",
            source: Mt.source,
          }
        : {
            optimistic: e.optimisticPct,
            likely: 100,
            pessimistic: e.pessimisticPct,
            distribution: e.distribution,
            group: "",
            source: "default",
          };
    }),
    xq = wasm
      ? riskSolver(i, wasm)
      : {
          engine: "JavaScript",
          solve: (d) => i.solve("data_date", d),
        },
    x = i.solve("data_date"),
    k = u.hoursBetween(f, x.finish),
    j = i.reconcile(i.solve("project_start")),
    S = new Int32Array(r),
    N = [],
    D = new Map();
  for (let Qe = 0; Qe < r; Qe++) {
    const Nt = y[Qe].group ? `g:${y[Qe].group}` : `a:${Qe}`;
    let Mt = D.get(Nt);
    (Mt == null && ((Mt = N.length), D.set(Nt, Mt), N.push(Nt)), (S[Qe] = Mt));
  }
  const T = N.map(() => latinHypercube(c, d));
  applyCorrelation(T, Math.min(0.95, Math.max(0, e.correlation)), d);
  const I = [],
    M = [],
    z = [],
    U = new Map();
  for (const Qe of m) {
    const Nt = Qe.group ? `rg:${Qe.group}` : `r:${Qe.id}`;
    let Mt = U.get(Nt);
    (Mt || ((Mt = latinHypercube(c, d)), U.set(Nt, Mt)),
      I.push(Mt),
      M.push(latinHypercube(c, d)),
      z.push(latinHypercube(c, d)));
  }
  const O = m.map((Qe) => Qe.targets.map((Nt) => i.byId.get(Nt)).filter((Nt) => Nt != null && o[Nt].status !== 2)),
    re = m.map((Qe) =>
      w && Qe.post
        ? {
            p: Qe.post.probability,
            min: Qe.post.min,
            likely: Qe.post.likely,
            max: Qe.post.max,
          }
        : {
            p: Qe.probability,
            min: Qe.impact.min,
            likely: Qe.impact.likely,
            max: Qe.impact.max,
          },
    ),
    oe = m.map(() => new Uint8Array(c)),
    ie = m.map(() => new Float32Array(c)),
    J = new Float64Array(c),
    P = m.some((Qe) => Qe.cost),
    Y = Math.max(1, Math.ceil((r * c) / 12e6)),
    W = Math.ceil(c / Y),
    L = o.map(() => new Float32Array(W)),
    V = o.map(() => new Float32Array(W)),
    _ = new Float64Array(r),
    q = new Float64Array(c),
    $ = new Int32Array(r),
    ee = o.map(() => new Float32Array(c)),
    te = m.map(() => 0),
    G = [],
    Z = Math.max(1, Math.floor(c / 40)),
    le = new Float64Array(c),
    ye = (Qe, Nt) => {
      for (let ht = 0; ht < r; ht++) {
        const Kt = v[ht];
        if (Kt <= 0 || o[ht].status === 2) {
          _[ht] = Kt;
          continue;
        }
        const Dn = y[ht];
        _[ht] =
          Dn.optimistic === 100 && Dn.pessimistic === 100 && Dn.likely === 100
            ? Kt
            : sampleDuration(
                Dn.distribution,
                T[S[ht]][Qe],
                (Kt * Dn.optimistic) / 100,
                (Kt * Dn.likely) / 100,
                (Kt * Dn.pessimistic) / 100,
              );
      }
      let Mt = 0,
        xt = 0;
      for (let ht = 0; ht < m.length; ht++) {
        if (ht === Nt) continue;
        const Kt = re[ht];
        if (I[ht][Qe] >= Kt.p / 100) continue;
        const Dn = m[ht],
          pn = O[ht];
        if (!pn.length) continue;
        const In = sampleDuration(Dn.distribution, M[ht][Qe], Kt.min, Kt.likely, Kt.max),
          Fe = Dn.type === "opportunity" ? -1 : 1;
        if (Dn.mode === "percent") for (const kt of pn) _[kt] = Math.max(0, _[kt] * (In / 100));
        else {
          const kt = Dn.mode === "split" ? In / pn.length : In;
          for (const on of pn) {
            const ln = kt * o[on].cal.hoursPerDay;
            ((_[on] = Math.max(0, _[on] + Fe * ln)), (Mt += Fe * kt));
          }
        }
        Dn.cost && (xt += sampleDuration("triangular", z[ht][Qe], Dn.cost.min, Dn.cost.likely, Dn.cost.max));
      }
      return {
        riskDelay: Mt,
        cost: xt,
      };
    };
  for (let Qe = 0; Qe < c; Qe++) {
    const { riskDelay: Nt, cost: Mt } = ye(Qe, -1);
    for (let ht = 0; ht < r; ht++) ee[ht][Qe] = _[ht];
    for (let ht = 0; ht < m.length; ht++) {
      const Kt = re[ht];
      I[ht][Qe] < Kt.p / 100 &&
        O[ht].length &&
        ((oe[ht][Qe] = 1), (ie[ht][Qe] = sampleDuration(m[ht].distribution, M[ht][Qe], Kt.min, Kt.likely, Kt.max)));
    }
    ((le[Qe] = Nt), (J[Qe] = Mt));
    const xt = xq.solve(_);
    q[Qe] = u.hoursBetween(f, xt.finish);
    for (let ht = 0; ht < r; ht++) o[ht].status !== 2 && xt.tf[ht] <= 1e-6 && $[ht]++;
    for (let ht = 0; ht < m.length; ht++) oe[ht][Qe] && O[ht].some((Kt) => xt.tf[Kt] <= 1e-6) && te[ht]++;
    if (Qe % Y === 0) {
      const ht = Qe / Y;
      for (let Kt = 0; Kt < r; Kt++)
        ((L[Kt][ht] = o[Kt].cal.hoursBetween(f, xt.es[Kt])), (V[Kt][ht] = o[Kt].cal.hoursBetween(f, xt.ef[Kt])));
    }
    if (Qe % Z === 0) {
      const ht = Array.from(q.slice(0, Qe + 1)).sort((Kt, Dn) => Kt - Dn);
      (G.push({
        n: Qe + 1,
        p80: quantile(ht, 0.8),
      }),
        n?.(Math.round((100 * Qe) / c)));
    }
  }
  const ae = Array.from(q).sort((Qe, Nt) => Qe - Nt),
    we = ae.reduce((Qe, Nt) => Qe + Nt, 0) / ae.length,
    xe = Math.sqrt(ae.reduce((Qe, Nt) => Qe + (Nt - we) ** 2, 0) / ae.length),
    Je = (Qe) => new Date(u.addHours(f, Qe)).toISOString(),
    $e = {};
  for (const Qe of [10, 50, 70, 80, 90, 95]) {
    const Nt = quantile(ae, Qe / 100);
    $e[`P${Qe}`] = {
      hours: Nt,
      date: Je(Nt),
      slipDays: Math.round(((Nt - k) / A) * 10) / 10,
    };
  }
  const X = rankOf(q),
    He = (c - 1) / 2;
  let tt = 0;
  for (let Qe = 0; Qe < c; Qe++) tt += (X[Qe] - He) ** 2;
  const je = (Qe) => {
      let Nt = 0,
        Mt = 0;
      const xt = rankOf(Qe);
      for (let ht = 0; ht < c; ht++) {
        const Kt = xt[ht] - He,
          Dn = X[ht] - He;
        ((Nt += Kt * Dn), (Mt += Kt * Kt));
      }
      return Mt > 0 && tt > 0 ? Nt / Math.sqrt(Mt * tt) : 0;
    },
    Ae = (Qe) => new Date(Qe).toISOString(),
    Ie = new Map();
  m.forEach((Qe, Nt) =>
    O[Nt].forEach((Mt) => {
      const xt = o[Mt].id;
      (Ie.has(xt) || Ie.set(xt, []), Ie.get(xt).push(Qe.id));
    }),
  );
  const de = o.map((Qe, Nt) => {
      const Mt = Float32Array.from(V[Nt]).sort(),
        xt = Float32Array.from(L[Nt]).sort(),
        ht = x.es[Nt],
        Kt = x.ef[Nt],
        Dn = Qe.cal.hoursBetween(f, Kt),
        pn = (bn) => Ae(Qe.cal.addHours(f, bn)),
        In = (bn) => Ae(Qe.cal.nextWorkStart(Qe.cal.addHours(f, bn)));
      let Fe = 0,
        kt = 0;
      if (v[Nt] > 0 && Qe.status !== 2) {
        Fe = je(ee[Nt]);
        let bn = 0;
        for (let Gn = 0; Gn < c; Gn++) bn += ee[Nt][Gn];
        bn /= c;
        for (let Gn = 0; Gn < c; Gn++) kt += (ee[Nt][Gn] - bn) ** 2;
        kt = Math.sqrt(kt / c);
      }
      const on = $[Nt] / c;
      let ln = 0;
      for (let bn = 0; bn < Mt.length; bn++) Mt[bn] <= Dn + 1e-6 && ln++;
      let os = 0;
      for (let bn = 0; bn < Mt.length; bn++) os += Mt[bn];
      os /= Math.max(1, Mt.length);
      const Sn = y[Nt];
      return {
        id: Qe.id,
        name: Qe.name,
        status: Qe.status === 2 ? "complete" : Qe.status === 1 ? "in progress" : "not started",
        milestone: Qe.dur === 0 && Qe.status !== 2,
        baseDays: Math.round((v[Nt] / Qe.cal.hoursPerDay) * 10) / 10,
        detStart: Ae(ht),
        detFinish: Ae(Kt),
        meanFinish: pn(os),
        start: {
          P10: In(quantile(xt, 0.1)),
          P50: In(quantile(xt, 0.5)),
          P80: In(quantile(xt, 0.8)),
          P90: In(quantile(xt, 0.9)),
        },
        finish: {
          P10: pn(quantile(Mt, 0.1)),
          P50: pn(quantile(Mt, 0.5)),
          P80: pn(quantile(Mt, 0.8)),
          P90: pn(quantile(Mt, 0.9)),
        },
        slipP50Days: Math.round(((quantile(Mt, 0.5) - Dn) / Qe.cal.hoursPerDay) * 10) / 10,
        slipP80Days: Math.round(((quantile(Mt, 0.8) - Dn) / Qe.cal.hoursPerDay) * 10) / 10,
        onTimeProbability: Math.round((100 * ln) / Math.max(1, Mt.length)),
        criticality: Math.round(on * 1e3) / 10,
        sensitivity: Math.round(Fe * 1e3) / 1e3,
        cruciality: Math.round(on * Math.abs(Fe) * 1e3) / 10,
        ssi: xe > 0 ? Math.round(((kt * on) / xe) * 1e3) / 1e3 : 0,
        uncertainty: {
          optimistic: Sn.optimistic,
          likely: Sn.likely,
          pessimistic: Sn.pessimistic,
          distribution: Sn.distribution,
          source: Sn.source,
        },
        risks: Ie.get(Qe.id) || [],
      };
    }),
    ze = de
      .filter((Qe) => Qe.status !== "complete")
      .map((Qe) => ({
        id: Qe.id,
        name: Qe.name,
        index: Qe.criticality,
        sensitivity: Qe.sensitivity,
        baseDays: Qe.baseDays,
      }))
      .sort((Qe, Nt) => Math.abs(Nt.sensitivity) - Math.abs(Qe.sensitivity) || Nt.index - Qe.index),
    Pe = de.filter((Qe) => Qe.milestone).sort((Qe, Nt) => +new Date(Qe.detFinish) - +new Date(Nt.detFinish)),
    ge = Math.min(c, 400),
    nt = q.slice(0, ge).reduce((Qe, Nt) => Qe + Nt, 0) / ge,
    $t = quantile(
      Array.from(q.slice(0, ge)).sort((Qe, Nt) => Qe - Nt),
      0.8,
    ),
    Et = m.map((Qe, Nt) => {
      const Mt = new Float64Array(ge);
      for (let ht = 0; ht < ge; ht++) (ye(ht, Nt), (Mt[ht] = u.hoursBetween(f, xq.solve(_).finish)));
      const xt = Array.from(Mt).sort((ht, Kt) => ht - Kt);
      return {
        mean: Mt.reduce((ht, Kt) => ht + Kt, 0) / ge,
        p80: quantile(xt, 0.8),
      };
    }),
    Gt = m
      .map((Qe, Nt) => {
        const Mt = oe[Nt];
        let xt = 0,
          ht = 0,
          Kt = 0,
          Dn = 0;
        for (let Sn = 0; Sn < c; Sn++) Mt[Sn] ? (xt++, (ht += q[Sn]), (Dn += ie[Nt][Sn])) : (Kt += q[Sn]);
        const In = (xt && xt < c ? ht / xt - Kt / (c - xt) : xt ? nt - Et[Nt].mean : 0) / A,
          Fe = xt / c,
          kt = (nt - Et[Nt].mean) / A,
          on = ($t - Et[Nt].p80) / A,
          ln = [];
        if (Qe.cost)
          for (let Sn = 0; Sn < c; Sn++)
            ln.push(Mt[Sn] ? sampleDuration("triangular", z[Nt][Sn], Qe.cost.min, Qe.cost.likely, Qe.cost.max) : 0);
        const os = ln.sort((Sn, bn) => Sn - bn);
        return {
          id: Qe.id,
          title: Qe.title,
          type: Qe.type,
          probability: re[Nt].p,
          occurrences: Math.round(Fe * 1e3) / 10,
          targets: O[Nt].length,
          impactDaysMean: xt ? Math.round((Dn / xt) * 10) / 10 : 0,
          conditionalDelayDays: Math.round(In * 10) / 10,
          expectedDelayDays: Math.round(kt * 10) / 10,
          p80DelayDays: Math.round(on * 10) / 10,
          correlation: Math.round(rankCorrelation(Mt, q) * 1e3) / 1e3,
          criticalShare: xt ? Math.round((100 * te[Nt]) / xt) : 0,
          expectedCost: Qe.cost ? Math.round(os.reduce((Sn, bn) => Sn + bn, 0) / c) : null,
          costP80: Qe.cost ? Math.round(quantile(os, 0.8)) : null,
          mitigation: Qe.mitigation,
          status: Qe.status,
        };
      })
      .sort(
        (Qe, Nt) =>
          Math.abs(Nt.expectedDelayDays) - Math.abs(Qe.expectedDelayDays) ||
          Math.abs(Nt.correlation) - Math.abs(Qe.correlation),
      );
  let De = 0,
    Ge = 0;
  for (let Qe = 0; Qe < c; Qe++) Ge += le[Qe];
  for (const Qe of oe) for (let Nt = 0; Nt < c; Nt++) De += Qe[Nt];
  const Pt = Array.from(J).sort((Qe, Nt) => Qe - Nt),
    yt = 40,
    Te = ae[0],
    at = ae[ae.length - 1],
    qe = (at - Te) / yt || 1,
    St = Array.from(
      {
        length: yt,
      },
      (Qe, Nt) => ({
        dateMs: +new Date(Je(Te + (Nt + 0.5) * qe)),
        count: 0,
      }),
    );
  for (const Qe of ae) St[Math.min(yt - 1, Math.floor((Qe - Te) / qe))].count++;
  const vt = Array.from(
      {
        length: 50,
      },
      (Qe, Nt) => {
        const Mt = (Nt + 1) / 50;
        return {
          dateMs: +new Date(Je(quantile(ae, Mt))),
          p: Math.round(Mt * 100),
        };
      },
    ),
    nn = p
      ? w
        ? "Risk register - post-mitigation"
        : "Risk register - pre-mitigation"
      : "Duration uncertainty only (no risk register)";
  return {
    iterations: c,
    deterministicFinish: Ae(x.finish),
    deterministicHours: k,
    percentiles: $e,
    histogram: St,
    sCurve: vt,
    criticality: ze.slice(0, 25),
    meanHours: we,
    stdevHours: xe,
    minHours: ae[0],
    maxHours: ae[ae.length - 1],
    cyclic: i.cyclic,
    hoursPerDay: A,
    config: e,
    convergence: G,
    range: {
      minMs: +new Date(Je(Te)),
      maxMs: +new Date(Je(at)),
    },
    deterministicConfidence: Math.round((100 * ae.filter((Qe) => Qe <= k + 1e-9).length) / ae.length),
    dataDate: Ae(f),
    storedFinish: t.plannedFinish || "",
    activities: r,
    complete: o.filter((Qe) => Qe.status === 2).length,
    inProgress: o.filter((Qe) => Qe.status === 1).length,
    reconcile: {
      dateMatched: j.dateMatched,
      dateCompared: j.dateCompared,
      floatMatched: j.floatMatched,
      floatCompared: j.floatCompared,
    },
    scenario: {
      basis: e.basis,
      mitigation: e.mitigation,
      label: nn,
    },
    activityStats: de,
    milestones: Pe,
    riskDrivers: Gt,
    riskSummary: p
      ? {
          modelled: m.length,
          threats: m.filter((Qe) => Qe.type === "threat").length,
          opportunities: m.filter((Qe) => Qe.type === "opportunity").length,
          meanOccurrences: Math.round((De / c) * 100) / 100,
          meanRiskDelayDays: Math.round((Ge / c) * 10) / 10,
        }
      : null,
    costExposure:
      p && P
        ? {
            mean: Math.round(Pt.reduce((Qe, Nt) => Qe + Nt, 0) / c),
            P50: Math.round(quantile(Pt, 0.5)),
            P80: Math.round(quantile(Pt, 0.8)),
            P90: Math.round(quantile(Pt, 0.9)),
          }
        : null,
    engine: xq.engine,
    sampleStride: Y,
    meanFinish: Je(we),
    stdevDays: Math.round((xe / A) * 10) / 10,
  };
}
export { RISK_DEFAULTS, ad, simulateRisk };
