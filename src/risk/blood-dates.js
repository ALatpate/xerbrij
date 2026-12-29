/* Risk tab: dates and float for one set of durations, from Blood. Works with any copy of the calculation engine */
function bloodDates(e, b64, years) {
  const N = e.nodes,
    n = N.length,
    cals = [],
    ci = new Map(),
    cal = (c) => {
      ci.has(c) || (ci.set(c, cals.length), cals.push(c));
      return ci.get(c);
    },
    node = new Uint32Array(n * 6),
    nf = new Float64Array(n * 11),
    bn = new Uint32Array(n * 5),
    bf = new Float64Array(n * 6),
    L = [],
    BL = [],
    SL = [],
    ok = Number.isFinite,
    two = (t) => t === 2 || t === 3 || t === 4 || t === 6,
    p6 = !!e.p6,
    dd = e.dataDate;
  for (const q of N) {
    const i = q.i,
      p0 = L.length,
      b0 = BL.length,
      s0 = SL.length;
    if (p6) {
      if (!q.loe)
        for (const l of q.preds) {
          const p = N[l.i];
          if (p.loe) continue;
          const t = e.tie(p, q, l.type);
          if (e.override && ((q.status === 1 && (t === 0 || t === 1)) || p.status === 2)) continue;
          let lag = l.lag || 0;
          if (lag) {
            const c = e.lagCal(p, q),
              from = t === 1 || t === 3 ? p.actualStart : p.status === 2 ? p.actualFinish : null;
            if (from != null) {
              const left = Math.max(0, lag - c.hoursBetween(from, dd));
              lag = left === 0 || (q.status === 2 && t !== 1 && t !== 3) ? 0 : left;
            }
          }
          L.push([l.i, t, lag ? cal(e.lagCal(p, q)) : 0, lag]);
        }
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
          if (dt == null || !two(ty)) continue;
          const st = ty === 2 || ty === 4;
          if ((st && q.milestone === "finish") || (!st && q.milestone === "start")) continue;
          cs.push([(st ? 1 : 2) + (q.mand && ty === q.ctype && ty < 4 ? 2 : 0), dt]);
        }
      nf.set(
        [
          0,
          0,
          0,
          0,
          -Infinity,
          cs[0]?.[0] || 0,
          q.loe ? q.start : cs[0]?.[1] || 0,
          cs[1]?.[0] || 0,
          q.loe ? q.finish || NaN : cs[1]?.[1] || 0,
          q.status === 1 && ok(q.resume) ? q.resume : -Infinity,
          0,
        ],
        i * 11,
      );
      if (q.loe) {
        for (const l of q.preds) {
          const p = N[l.i];
          SL.push([
            l.i,
            l.type === 0 ? 0 : l.type === 1 ? 1 : l.type === 2 ? 2 : 3,
            p.status === 0 || p.actualStart == null ? NaN : p.actualStart,
          ]);
        }
        for (const l of q.succs) SL.push([l.i, l.type === 2 ? 5 : 4, NaN]);
      } else
        for (const l of q.succs) {
          const w = N[l.i];
          if (w.loe || (e.override && w.status)) continue;
          const t = e.tie(q, w, l.type),
            lag = l.lag;
          let mode = 0,
            g = 0;
          if (lag) {
            const c = e.lagCal(q, w);
            if (q.status === 2) {
              if (lag > 0 && t !== 1 && t !== 3 && q.actualFinish != null) {
                g = Math.max(0, lag - Math.max(0, c.hoursBetween(q.actualFinish, dd)));
                mode = g ? 1 : 0;
              }
            } else if (t === 1 && lag > 0 && q.actualStart != null) {
              g = Math.max(0, lag - Math.max(0, c.hoursBetween(q.actualStart, dd)));
              mode = g ? 1 : 0;
            } else {
              g = lag;
              mode = lag >= 0 ? 1 : 2;
            }
          }
          BL.push([l.i, t, mode ? cal(e.lagCal(q, w)) : 0, mode, g]);
        }
      const lim = [],
        late = (d) => (q.cal.isWorkingInstant(d) ? d : q.cal.prevWorkEnd(d));
      if (q.status !== 2)
        for (const [ty, d] of [
          [q.ctype, q.cdate],
          [q.c2, q.d2],
        ]) {
          if (d == null || !(ty === 2 || ty === 3 || ty === 5 || ty === 7)) continue;
          const st = ty === 2 || ty === 5;
          if ((st && (q.milestone === "finish" || q.status)) || (!st && q.milestone === "start")) continue;
          lim.push([(st ? 1 : 2) + (q.mand && ty === q.ctype && ty < 4 && q.status === 0 ? 2 : 0), st ? late(d) : d]);
        }
      const f1 = !!(q.actualStart != null && q.status),
        f2 = q.status === 2;
      bn.set([b0, BL.length, s0, SL.length, (f1 || f2 ? 1 : 0) + (f2 ? 2 : 0)], i * 5);
      bf.set(
        [
          f1 ? q.actualStart : q.start,
          q.actualFinish ?? q.finish,
          lim[0]?.[0] || 0,
          lim[0]?.[1] || 0,
          lim[1]?.[0] || 0,
          lim[1]?.[1] || 0,
        ],
        i * 6,
      );
    } else {
      const held = q.status === 2,
        st = q.actualStart ?? q.start;
      if (!held && q.status === 0) for (const l of q.preds) L.push([l.i, l.type, 0, l.lag || 0]);
      node.set([q.status, q.milestone === "finish" ? 2 : 1, cal(q.cal), held ? 3 : 2, p0, L.length], i * 6);
      const c = q.status === 0 && q.cdate != null && two(q.ctype);
      nf.set(
        [
          0,
          0,
          0,
          0,
          -Infinity,
          c ? q.ctype : 0,
          q.status ? st : c ? q.cdate : 0,
          0,
          held ? (q.actualFinish ?? q.finish) : 0,
          0,
          0,
        ],
        i * 11,
      );
      for (const l of q.succs) {
        const w = N[l.i];
        if (w.status === 2 || (w.status === 1 && (l.type === 0 || l.type === 1))) continue;
        BL.push([l.i, l.type, cal(w.cal), l.lag ? 1 : 0, l.lag || 0]);
      }
      bn.set([b0, BL.length, 0, 0, 0], i * 5);
      bf.set([0, 0, q.cdate != null ? q.ctype : 0, q.cdate ?? 0, q.deadline != null ? 1 : 0, q.deadline ?? 0], i * 6);
    }
  }
  const DAY = 864e5,
    base = Date.UTC(1990, 0, 1),
    d0 = Math.floor((dd - base) / DAY),
    lo = d0 - 100 * years,
    hi = d0 + 365 * years,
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
  let done = -Infinity;
  for (const q of N) q.actualFinish > done && (done = +q.actualFinish);
  const U = (a) => Uint32Array.from(a),
    D = (a) => Float64Array.from(a),
    flat = (l, a, b) => l.flatMap((x) => x.slice(a, b)),
    F = () => new Float64Array(n),
    inp = [
      U(e.order),
      node,
      nf,
      U(flat(L, 0, 3)),
      D(L.map((l) => l[3])),
      U(cn),
      D(cum),
      U(dr),
      D(rg),
      bn,
      U(flat(BL, 0, 4)),
      D(BL.map((l) => l[4])),
      bf,
      U(flat(SL, 0, 2)),
      D(SL.map((l) => l[2])),
      D([dd, 0, 1, lo + Math.round(base / DAY), hi - lo]),
      D([
        p6 ? 1 : 0,
        ok(e.mustFinish) ? e.mustFinish : NaN,
        e.floatType === "FT_FF" ? 0 : e.floatType === "FT_SF" ? 1 : 2,
        done,
      ]),
      F(),
      F(),
      F(),
      new Uint32Array(n),
      F(),
      F(),
      F(),
      F(),
      F(),
    ];
  const x = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), {})
    .exports;
  x.__wasm_call_ctors && x.__wasm_call_ctors();
  const ptr = inp.map((A) => {
      const p = x.blood_alloc(Math.max(8, A.byteLength), 16) >>> 0;
      if (!p) throw new Error("out of memory");
      return p;
    }),
    V = inp.map((A, k) => {
      const v = new A.constructor(x.memory.buffer, ptr[k], A.length);
      return v;
    });
  inp.forEach((A, k) => V[k].set(A));
  const args = inp.flatMap((A, k) => [ptr[k], A.length]);
  return (dur) => {
    V[17].set(dur);
    const finish = x.xb_dates(...args);
    return {
      rs: V[18],
      re: V[19],
      ls: V[21],
      lf: V[22],
      tf: V[23],
      es: V[24],
      ef: V[25],
      finish,
    };
  };
}
/* both engines run the first 12 sets and must agree on every date and float; after that Blood runs alone. Any doubt goes back to the standard engine */
function riskSolver(e, b64) {
  let f = null,
    k = 0,
    years = 38;
  const st = {
      engine: "standard",
    },
    same = (a, b, t) => (a !== a && b !== b) || a === b || Math.abs(a - b) < t,
    open = () => {
      try {
        f = bloodDates(e, b64, years);
        st.engine = "Blood";
      } catch (x) {
        f = null;
        st.engine = "standard";
      }
    };
  open();
  st.solve = (dur) => {
    if (!f) return e.solve("data_date", dur);
    let r;
    try {
      r = f(dur);
    } catch (x) {
      if (years < 150) {
        years = 150;
        open();
        if (f) return st.solve(dur);
      }
      f = null;
      st.engine = "standard";
      return e.solve("data_date", dur);
    }
    if (k++ < 12) {
      const s = e.solve("data_date", dur);
      let g = same(r.finish, s.finish, 1);
      for (let i = 0; g && i < e.nodes.length; i++)
        g = same(r.es[i], s.es[i], 1) && same(r.ef[i], s.ef[i], 1) && same(r.tf[i], s.tf[i], 1e-5);
      if (!g) {
        f = null;
        st.engine = "standard";
      }
      return s;
    }
    return r;
  };
  return st;
}
/* index order of an array, quicker than a comparator sort; ties go the old way so the result is the same */
function sortedOrder(v) {
  const n = v.length,
    s = Float64Array.from(v).sort();
  let ok = !(n && s[n - 1] !== s[n - 1]);
  for (let i = 1; ok && i < n; i++) if (s[i] === s[i - 1]) ok = false;
  if (!ok)
    return Array.from(
      {
        length: n,
      },
      (_, i) => i,
    ).sort((a, b) => v[a] - v[b]);
  const o = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const x = v[i];
    let l = 0,
      h = n - 1;
    while (l < h) {
      const m = (l + h) >> 1;
      s[m] < x ? (l = m + 1) : (h = m);
    }
    o[l] = i;
  }
  return o;
}
export { riskSolver, sortedOrder, bloodDates };
