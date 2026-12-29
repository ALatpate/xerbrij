import WASM_B64 from "../../engine/sim.wasm";
import { DAY_MS, EPOCH_1990 } from "../engine/cpm.js";
import {
  WORK_TYPES,
  applyDelay,
  rangeShapes,
  runSimulationJs,
  simulationPlan,
  xdDays,
  xdH,
  xdNorm,
  xdRng,
} from "../decide/engine.js";
/* ===== fast simulation engine, written in Blood and built as a 36 KB WebAssembly module ===== */
const BLOOD = {
  b64: WASM_B64,
  x: null,
};
async function loadBlood() {
  if (BLOOD.x) return BLOOD.x;
  const b = Uint8Array.from(atob(BLOOD.b64), (c) => c.charCodeAt(0)),
    { instance } = await WebAssembly.instantiate(b, {}),
    x = instance.exports;
  x.__wasm_call_ctors && x.__wasm_call_ctors();
  return (BLOOD.x = x);
}
function encodeForBlood(B, S, all, years = 38) {
  const { m, N, n } = B,
    { d, fl } = S.set || simulationPlan(B, S.buf),
    ex = S.extra,
    G = S.plan ? WORK_TYPES.map(() => [0, 0]) : rangeShapes(S),
    cals = [],
    ci = new Map(),
    cal = (c) => {
      ci.has(c) || (ci.set(c, cals.length), cals.push(c));
      return ci.get(c);
    },
    node = new Uint32Array(n * 6),
    nf = new Float64Array(n * 11),
    L = [];
  if (!m.p6)
    for (const q of N) {
      const p0 = L.length,
        i = q.i,
        held = q.status === 2 || (q.manual && Number.isFinite(q.start) && Number.isFinite(q.finish));
      if (!held && q.status === 0) for (const l of q.preds) L.push([l.i, l.type, 0, l.lag || 0]);
      node.set([q.status, q.milestone === "finish" ? 2 : 1, cal(q.cal), held ? 3 : 2, p0, L.length], i * 6);
      const [mu, sg] = G[B.grp[i]],
        act = q.status !== 2 && !q.loe && Number.isFinite(B.b.re[i]) && (S.fix || d)[i] > 0,
        s0 = q.actualStart ?? q.start,
        two = q.cdate != null && (q.ctype === 2 || q.ctype === 3 || q.ctype === 4 || q.ctype === 6);
      nf.set(
        held
          ? [
              d[i],
              act ? mu : 0,
              act ? sg : 0,
              act ? 1 : 0,
              fl[i],
              0,
              q.status === 2 ? s0 : q.start,
              0,
              q.status === 2 ? (q.actualFinish ?? q.finish) : q.finish,
              0,
              ex ? ex[i] : 0,
            ]
          : [
              d[i],
              act ? mu : 0,
              act ? sg : 0,
              act ? 1 : 0,
              q.status === 0 ? fl[i] : -Infinity,
              q.status === 0 && two ? q.ctype : 0,
              q.status === 1 ? s0 : two ? q.cdate : 0,
              0,
              0,
              0,
              ex ? ex[i] : 0,
            ],
        i * 11,
      );
    }
  else
    for (const q of N) {
      const p0 = L.length;
      if (!q.loe)
        for (const l of q.preds) {
          const p = N[l.i];
          if (p.loe) continue;
          const t = m.tie(p, q, l.type);
          if (m.override && ((q.status === 1 && (t === 0 || t === 1)) || p.status === 2)) continue;
          let lag = l.lag || 0;
          if (lag) {
            const c = m.lagCal(p, q),
              from = t === 1 || t === 3 ? p.actualStart : p.status === 2 ? p.actualFinish : null;
            if (from != null) {
              const left = Math.max(0, lag - c.hoursBetween(from, m.dataDate));
              lag = left === 0 || (q.status === 2 && t !== 1 && t !== 3) ? 0 : left;
            }
          }
          L.push([l.i, t, lag ? cal(m.lagCal(p, q)) : 0, lag]);
        }
      const i = q.i;
      node.set(
        [
          q.status,
          q.milestone === "start" ? 1 : q.milestone === "finish" ? 2 : 0,
          cal(q.cal),
          q.loe ? 1 : 0,
          p0,
          L.length,
        ],
        i * 6,
      );
      const cs = [];
      if (q.status === 0)
        for (const [k, ty, dt] of [
          [0, q.ctype, q.cdate],
          [1, q.c2, q.d2],
        ]) {
          if (dt == null || !(ty === 2 || ty === 3 || ty === 4 || ty === 6)) continue;
          const st = ty === 2 || ty === 4;
          if ((st && q.milestone === "finish") || (!st && q.milestone === "start")) continue;
          cs.push([(st ? 1 : 2) + (q.mand && k === 0 && ty < 4 ? 2 : 0), dt]);
        }
      const [mu, sg] = G[B.grp[i]],
        act = q.status !== 2 && !q.loe && Number.isFinite(B.b.re[i]) && (S.fix || d)[i] > 0;
      nf.set(
        [
          d[i],
          act ? mu : 0,
          act ? sg : 0,
          act ? 1 : 0,
          fl[i],
          cs[0]?.[0] || 0,
          cs[0]?.[1] || 0,
          cs[1]?.[0] || 0,
          cs[1]?.[1] || 0,
          q.status === 1 && Number.isFinite(q.resume) ? q.resume : -Infinity,
          ex ? ex[i] : 0,
        ],
        i * 11,
      );
    }
  const T0 = EPOCH_1990 / DAY_MS,
    day0 = Math.floor((m.dataDate - EPOCH_1990) / DAY_MS),
    lo = day0 - 100 * years,
    hi = day0 + 365 * years,
    cn = [],
    cum = [],
    dr = [],
    rg = [];
  for (const c of cals) {
    c.ensureDay(lo);
    c.ensureDay(hi + 1);
    cn.push(cum.length, dr.length);
    for (let k = lo; k < hi; k++) {
      cum.push(c.cum[k - c.lo]);
      dr.push(rg.length / 2);
      for (const [a, b] of c.ranges[k - c.lo]) rg.push(a, b);
    }
    cum.push(c.cum[hi - c.lo]);
    dr.push(rg.length / 2);
  }
  const T = B.key.map((x) => x.i),
    jn = B.open.filter((x) => x.status === 0 && x.preds.filter((p) => N[p.i].status !== 2).length >= 5),
    U = (a) => Uint32Array.from(a),
    D = (a) => Float64Array.from(a);
  return {
    n,
    d,
    jn,
    ins: [
      U(m.order),
      node,
      nf,
      U(L.flatMap((l) => l.slice(0, 3))),
      D(L.map((l) => l[3])),
      U(cn),
      D(cum),
      U(dr),
      D(rg),
      U(T),
      all ? U(all === true ? N.map((x) => x.i) : all) : U(T),
      U(jn.map((x) => x.i)),
      D([m.dataDate, Math.sqrt(S.rho), Math.sqrt(1 - S.rho), lo + T0, hi - lo, ...jn.map((x) => B.b.rs[x.i])]),
    ],
  };
}
async function runBlood(B, S, tick, stop, all) {
  for (const y of [38, 150]) {
    try {
      return await runBloodOnce(B, S, tick, stop, all, y);
    } catch (e) {
      if (y === 150) throw e;
    }
  }
}
async function runBloodOnce(B, S, tick, stop, all0, years) {
  const x = await loadBlood(),
    E = encodeForBlood(B, S, all0, years),
    R = S.runs,
    K = B.key.length,
    n = E.n,
    J = all0 ? (all0 === true ? n : all0.length) : K,
    C = Math.min(R, 250),
    ptr = [],
    sz = (A) => Math.max(8, A.byteLength),
    outs = [
      new Float64Array(J * C),
      new Uint32Array(K * n),
      new Float64Array(K * n),
      new Uint32Array(E.jn.length),
      new Float64Array(n),
      new Float64Array(n),
      new Float64Array(n),
      new Uint32Array(n),
    ],
    all = [...E.ins, ...outs];
  try {
    for (const A of all) {
      const p = x.blood_alloc(sz(A), 16) >>> 0;
      if (!p) throw new Error("out of memory");
      ptr.push(p);
    }
    const see = (i, l) => new all[i].constructor(x.memory.buffer, ptr[i], l ?? all[i].length);
    all.forEach((A, i) => see(i).set(A));
    const o0 = E.ins.length,
      res = Array.from(
        {
          length: J,
        },
        () => new Float64Array(R),
      );
    let seed = S.seed ?? 20261229,
      t0 = performance.now();
    for (let k = 0; k < R; k += C) {
      const c = Math.min(C, R - k),
        a = [];
      all.forEach((A, i) => {
        i === o0 && a.push(c, seed);
        a.push(ptr[i], i === o0 ? J * c : A.length);
      });
      seed = x.xb_sim(...a) >>> 0;
      const o = see(o0, J * c);
      for (let j = 0; j < J; j++) res[j].set(o.subarray(j * c, (j + 1) * c), k);
      if (performance.now() - t0 > 60) {
        tick && tick((k + c) / R);
        await new Promise((f) => setTimeout(f, 0));
        if (stop && stop()) return null;
        t0 = performance.now();
      }
    }
    return {
      res,
      hit: see(o0 + 1).slice(),
      add: see(o0 + 2).slice(),
      ok: see(o0 + 3).slice(),
      rs: see(o0 + 5).slice(),
      drv: see(o0 + 7).slice(),
      E,
    };
  } catch (e) {
    BLOOD.x = null;
    throw e;
  } finally {
    if (BLOOD.x) ptr.forEach((p, i) => x.blood_free(p, sz(all[i])));
  }
}
/* the standard engine's dates for every activity, on the same random draws */
function runJsAllDates(B, S) {
  const { d, fl } = simulationPlan(B, S.buf),
    sh = rangeShapes(S),
    r = xdRng(20261229),
    act = B.open.filter((x) => d[x.i] > 0).map((x) => x.i),
    D = new Float64Array(B.n),
    c = Math.sqrt(S.rho),
    u = Math.sqrt(1 - S.rho),
    out = [];
  D.set(d);
  for (let k = 0; k < S.runs; k++) {
    const z = xdNorm(r);
    for (const i of act) {
      const [mu, sg] = sh[B.grp[i]];
      D[i] = d[i] * Math.exp(mu + sg * (c * z + u * xdNorm(r)));
    }
    out.push(
      B.m.solve("data_date", D, {
        floor: fl,
      }),
    );
  }
  return out;
}
const sameValue = (a, b, t) => (a !== a && b !== b) || a === b || Math.abs(a - b) < t;
/* before Blood is used on a file, both engines run 24 simulations and every activity's finish, last start and driver must match */
const xblOk = new WeakMap();
async function enginesAgree(B, S) {
  const s = {
      ...S,
      runs: 24,
    },
    a = await runBlood(B, s, null, null, true),
    b = runJsAllDates(B, s),
    z = b.at(-1);
  for (let i = 0; i < B.n; i++) {
    for (let k = 0; k < 24; k++) if (!sameValue(a.res[i][k], b[k].re[i], 1)) return false;
    if (!sameValue(a.rs[i], z.rs[i], 1) || (B.N[i].status !== 2 && !B.N[i].loe && (a.drv[i] | 0) !== z.drv[i]))
      return false;
  }
  return true;
}
async function runSimulation(B, S, tick, stop) {
  const std = async (why) => {
    const r = await runSimulationJs(B, S, tick, stop);
    return (
      r && {
        ...r,
        engine: "standard",
        why,
      }
    );
  };
  try {
    const key = JSON.stringify([S.g, S.rho, S.buf]);
    if (xblOk.get(B)?.key !== key)
      xblOk.set(B, {
        key,
        ok: await enginesAgree(B, S),
      });
    if (!xblOk.get(B).ok) return std("The two engines did not agree on this file");
    const q = await runBlood(B, S, tick, stop);
    if (!q) return null;
    const R = S.runs,
      n = q.E.n,
      N = B.N,
      d = q.E.d;
    const M = B.key.map((x, j) => {
      const s = q.res[j].sort(),
        p = (v) => s[Math.min(R - 1, Math.floor(v * R))],
        pl = B.b.re[x.i];
      let c0 = 0;
      while (c0 < R && s[c0] <= pl + 6e4) c0++;
      const w = B.open
        .filter((y) => q.hit[j * n + y.i] && d[y.i] > 0)
        .map((y) => ({
          x: y,
          on: q.hit[j * n + y.i] / R,
          days: q.add[j * n + y.i] / R / xdH(y),
          tf: B.tf(y.i),
          g: B.grp[y.i],
          dur: d[y.i] / xdH(y),
        }))
        .sort((a, b) => b.days - a.days);
      return {
        x,
        plan: pl,
        p10: p(0.1),
        p50: p(0.5),
        p80: p(0.8),
        p90: p(0.9),
        ok: c0 / R,
        s,
        late80: xdDays(x, pl, p(0.8)),
        late50: xdDays(x, pl, p(0.5)),
        watch: w,
      };
    });
    const pin = q.E.jn
      .map((x, j) => ({
        x,
        n: x.preds.filter((p) => N[p.i].status !== 2).length,
        ok: q.ok[j] / R,
      }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 8);
    return {
      S: JSON.parse(JSON.stringify(S)),
      M,
      pin,
      runs: R,
      engine: "Blood",
    };
  } catch (e) {
    return std("The fast engine could not run here");
  }
}

/* delay check: chance of the date with and without the delay, on the same random draws. Blood runs 5,000, the standard engine 400 */
async function delayChance(B, S, req, goal) {
  const g = B.N[goal],
    pl = B.b.re[goal],
    base = simulationPlan(B, S.buf),
    mv = applyDelay(B, req, req.days, base),
    extra = new Float64Array(B.n),
    d = Float64Array.from(base.d);
  for (let i = 0; i < B.n; i++) {
    if (base.d[i] > 0) extra[i] = mv.D[i] - base.d[i];
    else d[i] = mv.D[i];
  }
  /* an activity that had no duration keeps its new one fixed */
  const sum = (a, b) => {
    let k0 = 0,
      k1 = 0,
      t = 0;
    const R = a.length;
    for (let k = 0; k < R; k++) {
      a[k] <= pl + 6e4 && k0++;
      b[k] <= pl + 6e4 && k1++;
      t += xdDays(g, a[k], b[k]);
    }
    return {
      p0: k0 / R,
      p1: k1 / R,
      avg: t / R,
      chanceRuns: R,
    };
  };
  const std = (R) => {
    const r = xdRng(77),
      sh = rangeShapes(S),
      act = B.open.filter((x) => base.d[x.i] > 0).map((x) => x.i),
      u = Math.sqrt(1 - S.rho),
      v = Math.sqrt(S.rho),
      F = new Float64Array(B.n),
      D0 = new Float64Array(B.n),
      a = [],
      b = [];
    for (let k = 0; k < R; k++) {
      D0.set(base.d);
      F.set(mv.D);
      const z = xdNorm(r);
      for (const i of act) {
        const [mu, sg] = sh[B.grp[i]],
          f = Math.exp(mu + sg * (v * z + u * xdNorm(r)));
        D0[i] *= f;
        F[i] = base.d[i] * f + (mv.D[i] - base.d[i]);
      }
      a.push(
        B.m.solve("data_date", D0, {
          floor: base.fl,
        }).re[goal],
      );
      b.push(
        B.m.solve("data_date", F, {
          floor: mv.fl,
        }).re[goal],
      );
    }
    return [a, b];
  };
  const blood = async (R) => {
    const s = {
        ...S,
        runs: R,
        seed: 77,
      },
      p = await runBlood(
        B,
        {
          ...s,
          set: {
            d: base.d,
            fl: base.fl,
          },
        },
        null,
        null,
        [goal],
      ),
      q = await runBlood(
        B,
        {
          ...s,
          set: {
            d,
            fl: mv.fl,
          },
          extra,
          fix: base.d,
        },
        null,
        null,
        [goal],
      );
    return [p.res[0], q.res[0]];
  };
  try {
    const [a, b] = await blood(24),
      [c, e] = std(24);
    for (let k = 0; k < 24; k++) if (!sameValue(a[k], c[k], 1) || !sameValue(b[k], e[k], 1)) throw 0;
    return {
      ...sum(...(await blood(5000))),
      engine: "Blood",
    };
  } catch {
    return {
      ...sum(...std(400)),
      engine: "standard",
    };
  }
}
export { BLOOD, runSimulation, delayChance, runBlood, runJsAllDates };
