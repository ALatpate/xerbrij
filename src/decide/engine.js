import { parseDateTime } from "../core/xml-and-dates.js";
import { calculateSchedule } from "../engine/cpm.js";
import { formatDay, formatNumber } from "../core/format.js";
/* ===== decisions: confidence dates, watch list, delay check, order check. All on the tool's own calculation engine ===== */
const WORK_TYPES = [
  [
    "proc",
    "Procurement and manufacture",
    /manufactur|fabricat|factory|\bFATs?\b|\bship|deliver|purchase|\border|procure|tender|vendor|supplier|long[- ]?lead|\bOFCI\b/i,
    -10,
    40,
  ],
  [
    "perm",
    "Permits and grid",
    /permit|consent|licen[cs]e|authorit|appeal|statutory|grid operator|\bTSO\b|\bDSO\b|utility|planning (?:approval|application|decision)/i,
    -10,
    60,
  ],
  [
    "comm",
    "Testing and commissioning",
    /commission|energis|energiz|start up|start-up|integrat|\btest|\bL[1-5]\b|\bCX ?[1-5]\b|\bIST\b|\bSAT\b|level [1-5]|sign off|soak/i,
    -10,
    35,
  ],
  [
    "des",
    "Design",
    /design|engineer|drawing|\bIFC\b|\bBIM\b|\bRIBA\b|calculat|layout|schematic|survey|stud(?:y|ies)|specification/i,
    -10,
    30,
  ],
  ["con", "Construction and other", /./, -10, 25],
];
const XD_BUF = /\b(?:contingency|time risk allowance|schedule reserve|programme buffer|schedule buffer|buffer)\b/i,
  XD_HOLD = /\btiming hold\b|\bhold (?:before|until|period)\b/i,
  KEY_MILESTONE =
    /^(?!.*\bstart\b)(?!.*ready to energi).*(?:ready for (?:service|use|occupation)|\bRFS\b|energis|energiz|power[- ]?on|practical completion|project complete|substantial completion|building complete|taking over)/i;
const xdGroup = (n) => WORK_TYPES.findIndex((g) => g[2].test(n)),
  xdRng = (s) => () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
const xdNorm = (r) => {
    const u = Math.max(1e-12, r()),
      v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307179586 * v);
  },
  xdH = (x) => x.cal.hoursPerDay || 8;
const xdDays = (x, a, b) => (a === b ? 0 : x.cal.hoursBetween(a, b) / xdH(x)),
  simulationDefaults = () => ({
    g: Object.fromEntries(WORK_TYPES.map((g) => [g[0], [g[3], g[4]]])),
    rho: 0.3,
    runs: 10000,
    buf: true,
  });
/* one-off set-up per file: base dates, buffers, holds, groups, key milestones */
const xdC = new WeakMap();
function simulationBase(t) {
  if (xdC.has(t)) return xdC.get(t);
  const { model: m, solution: q } = calculateSchedule(t),
    N = m.nodes,
    n = N.length,
    dur = Float64Array.from(N, (x) => (x.status === 2 ? 0 : x.status === 1 ? x.rem : x.dur)),
    b = m.solve("data_date", dur, {});
  const open = N.filter((x) => x.status !== 2 && !x.loe && Number.isFinite(b.re[x.i])),
    buf = open.filter((x) => dur[x.i] > 0 && XD_BUF.test(x.name)).map((x) => x.i),
    hold = open.filter((x) => dur[x.i] > 0 && !XD_BUF.test(x.name) && XD_HOLD.test(x.name)).map((x) => x.i);
  let end = open[0];
  for (const x of open) if (b.re[x.i] > b.re[end.i]) end = x;
  const act = new Map(t.activities.map((a) => [a.id, a])),
    ms = open.filter((x) => (act.get(x.id)?.milestone || x.dur === 0) && x.preds.length),
    seen = new Set(),
    key = [];
  const bn = (x) =>
      x.name
        .replace(/\s*\([^)]*\)\s*$/, "")
        .toLowerCase()
        .trim(),
    full = new Set(ms.filter((x) => !/\)\s*$/.test(x.name)).map(bn)),
    uniq = (l) =>
      l
        .sort((u, v) => b.re[u.i] - b.re[v.i])
        .filter((x) => {
          if (/\)\s*$/.test(x.name) && full.has(bn(x))) return false;
          const k = bn(x) + Math.floor(b.re[x.i] / 864e5);
          return !seen.has(k) && seen.add(k);
        });
  const rfs = uniq(ms.filter((x) => /ready for service|\bRFS\b/i.test(x.name))),
    oth = uniq(ms.filter((x) => KEY_MILESTONE.test(x.name) && !/ready for service|\bRFS\b/i.test(x.name)));
  key.push(...rfs.slice(0, 7));
  const pick = (l, k) =>
    l.length <= k
      ? l
      : Array.from(
          {
            length: k,
          },
          (_, i) => l[Math.round((i * (l.length - 1)) / (k - 1))],
        );
  key.push(
    ...pick(
      oth.filter((x) => x.i !== end.i),
      Math.max(4, 11 - key.length),
    ),
  );
  if (!key.some((x) => x.i === end.i)) key.push(end);
  key.sort((u, v) => b.re[u.i] - b.re[v.i]);
  const r = {
    t,
    m,
    q,
    N,
    n,
    dur,
    b,
    open,
    buf,
    hold,
    end,
    key,
    ms,
    act,
    grp: Int8Array.from(N, (x) => xdGroup(x.name)),
    tf: (i) => q.tf[i] / xdH(N[i]),
  };
  xdC.set(t, r);
  return r;
}
/* the plan as the simulation sees it: contingency is there to be used, holds keep their successor's date */
function simulationPlan(B, buf) {
  const d = Float64Array.from(B.dur),
    fl = new Float64Array(B.n).fill(-Infinity);
  if (buf) {
    for (const i of B.buf) d[i] = 0;
    for (const i of B.hold) {
      d[i] = 0;
      for (const s of B.N[i].succs) fl[s.i] = Math.max(fl[s.i], B.b.rs[s.i]);
    }
  }
  return {
    d,
    fl,
  };
}
const rangeShapes = (S) =>
  WORK_TYPES.map((g) => {
    const [l, h] = S.g[g[0]],
      a = Math.log(Math.max(0.05, 1 + l / 100)),
      b = Math.log(Math.max(1 + l / 100 + 0.001, 1 + h / 100));
    return [(a + b) / 2, (b - a) / 2.5631];
  });
async function runSimulationJs(B, S, tick, stop) {
  const { N, n, m } = B,
    { d, fl } = simulationPlan(B, S.buf),
    sh = rangeShapes(S),
    R = S.runs,
    r = xdRng(20261229),
    T = B.key,
    K = T.length,
    ms = [...new Set([...B.ms, B.end])],
    pos = new Map(ms.map((x, k) => [x.i, k])),
    out = ms.map(() => new Float64Array(R)),
    hit = T.map(() => new Uint32Array(n)),
    add = T.map(() => new Float64Array(n)),
    jn = B.open.filter((x) => x.status === 0 && x.preds.filter((p) => N[p.i].status !== 2).length >= 5),
    ok = new Uint32Array(jn.length);
  const act = B.open.filter((x) => d[x.i] > 0).map((x) => x.i),
    D = new Float64Array(n),
    c = Math.sqrt(S.rho),
    u = Math.sqrt(1 - S.rho);
  D.set(d);
  let t0 = performance.now();
  for (let k = 0; k < R; k++) {
    const z = xdNorm(r);
    for (const i of act) {
      const [mu, sg] = sh[B.grp[i]];
      D[i] = d[i] * Math.exp(mu + sg * (c * z + u * xdNorm(r)));
    }
    const q = m.solve("data_date", D, {
      floor: fl,
    });
    for (let j = 0; j < ms.length; j++) out[j][k] = q.re[ms[j].i];
    for (let j = 0; j < jn.length; j++) q.rs[jn[j].i] <= B.b.rs[jn[j].i] + 6e4 && ok[j]++;
    for (let j = 0; j < K; j++) {
      let i = T[j].i,
        g = 0;
      while (i >= 0 && g++ < n) {
        hit[j][i]++;
        const o = D[i] - d[i];
        o > 0 && (add[j][i] += o);
        i = q.drv[i];
      }
    }
    if (performance.now() - t0 > 60) {
      tick && tick((k + 1) / R);
      await new Promise((f) => setTimeout(f, 0));
      if (stop && stop()) return null;
      t0 = performance.now();
    }
  }
  const M = T.map((x, j) => {
    const s = Float64Array.from(out[pos.get(x.i)]).sort(),
      p = (v) => s[Math.min(R - 1, Math.floor(v * R))],
      pl = B.b.re[x.i];
    let c0 = 0;
    while (c0 < R && s[c0] <= pl + 6e4) c0++;
    const w = B.open
      .filter((y) => hit[j][y.i] && d[y.i] > 0)
      .map((y) => ({
        x: y,
        on: hit[j][y.i] / R,
        days: add[j][y.i] / R / xdH(y),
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
  const pin = jn
    .map((x, j) => ({
      x,
      n: x.preds.filter((p) => N[p.i].status !== 2).length,
      ok: ok[j] / R,
    }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  return {
    S: JSON.parse(JSON.stringify(S)),
    M,
    pin,
    runs: R,
  };
}
/* the delay question. req = {i, days, kind}: starts or arrives later, or takes longer */
function applyDelay(B, req, days, base) {
  const x = B.N[req.i],
    D = Float64Array.from(base.d),
    fl = Float64Array.from(base.fl);
  if (req.kind === "longer" || x.status === 1) D[req.i] += days * xdH(x);
  else fl[req.i] = Math.max(fl[req.i], x.cal.nextWorkStart(x.cal.addHours(B.b.rs[req.i], days * xdH(x))));
  return {
    D,
    fl,
  };
}
function testDelay(B, S, req, goal) {
  const run = (d, base) => {
      const z = applyDelay(B, req, d, base);
      return B.m.solve("data_date", z.D, {
        floor: z.fl,
      });
    },
    full = simulationPlan(B, false),
    used = simulationPlan(B, true),
    g = B.N[goal],
    pl = B.b.re[goal],
    e = B.end,
    a = run(req.days, full),
    c = run(req.days, used),
    out = {
      plan: pl,
      to: a.re[goal],
      move: xdDays(g, pl, a.re[goal]),
      endTo: a.re[e.i],
      endMove: xdDays(e, B.b.re[e.i], a.re[e.i]),
      used:
        S.buf && B.buf.length
          ? {
              to: c.re[goal],
              move: xdDays(g, pl, c.re[goal]),
            }
          : null,
      from: B.b.rs[req.i],
      fin: B.b.re[req.i],
      newFin: a.re[req.i],
    };
  const top = (base) => {
    const ok = (d) => run(d, base).re[goal] <= pl + 6e4;
    if (ok(520)) return 520;
    let l = 0,
      h = 520;
    if (!ok(0)) return null;
    while (h - l > 1) {
      const m = (l + h) >> 1;
      ok(m) ? (l = m) : (h = m);
    }
    return l;
  };
  out.room = top(full);
  out.roomUsed = out.used ? top(used) : null;
  /* what is on the path between the delay and the goal, and one activity that could win the days back */
  const chain = [];
  {
    let i = goal,
      k = 0;
    while (i >= 0 && k++ < B.n) {
      chain.push(i);
      if (i === req.i) break;
      i = a.drv[i];
    }
  }
  out.hit = chain.at(-1) === req.i;
  out.chain = out.hit ? chain.reverse() : [];
  out.near = [];
  if (out.move > 0.01) {
    const base = applyDelay(B, req, req.days, full);
    for (const i of out.chain) {
      const x = B.N[i];
      if (i === req.i || x.status !== 0 || full.d[i] < 2 * xdH(x) || B.buf.includes(i)) continue;
      const h = xdH(x),
        mx = Math.floor((full.d[i] / h) * 0.3),
        t = (v) => {
          const D = Float64Array.from(base.D);
          D[i] -= v * h;
          return (
            B.m.solve("data_date", D, {
              floor: base.fl,
            }).re[goal] <=
            pl + 6e4
          );
        };
      if (mx < 1 || !t(mx)) continue;
      let l = 0,
        u = mx;
      while (u - l > 1) {
        const m = (l + u) >> 1;
        t(m) ? (u = m) : (l = m);
      }
      out.near.push({
        x,
        days: u,
        dur: full.d[i] / h,
        by: B.b.rs[i],
      });
    }
    out.near.sort((p, q) => p.days / p.dur - q.days / q.dur);
  }
  return out;
}
/* order check: manufacture, factory test, delivery, installation, in the right sequence and linked */
const XD_ST = [
  ["Manufacture", /manufactur(?!er)|fabricat/i],
  ["Factory test", /\bFATs?\b|factory (?:acceptance|witness|test)/i],
  ["Delivery", /\bdeliver(?:y|ies|ed)?\b|\bship(?:ping|ment|ped)?\b/i],
  ["Installation", /\binstall(?:ation|ed|ing)?\b/i],
];
function checkOrders(t) {
  const A = t.activities.filter((a) => !a.summary && a.start && a.finish),
    S = new Map(),
    P = new Map();
  for (const r of t.relationships)
    S.has(r.predecessorId) ? S.get(r.predecessorId).push(r.successorId) : S.set(r.predecessorId, [r.successorId]);
  for (const a of A) {
    const st = XD_ST.map((s, k) => (s[1].test(a.name) ? k : -1)).filter((k) => k >= 0);
    if (
      !st.length ||
      XD_BUF.test(a.name) ||
      /purchase order|\bPO\b|\bprepare|\bplan\b|\bissue\b|approv|design|review|book|confirm/i.test(a.name)
    )
      continue;
    const c = a.name.indexOf(":"),
      lot = /\b(?:batch|lot|shipment|consignment)\s*#?\s*[\w.]+/i.exec(a.name)?.[0] || "";
    let k =
      c > 3 && c < 90
        ? a.name.slice(0, c)
        : a.name.replace(
            /manufactur\w*|fabricat\w*|\bFATs?\b|factory (?:acceptance |witness )?tests?(?:ing)?|factory acceptance|\bdeliver\w*|\bship\w*|\binstall\w*|to site|on site|complete[ds]?|\band\b|\bof\b|\bfor\b|\bthe\b/gi,
            " ",
          );
    k = (k + " " + (k.includes(lot) ? "" : lot))
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .toLowerCase();
    if (k.length < 3) continue;
    P.has(k) ||
      P.set(k, {
        name:
          (c > 3 && c < 90
            ? a.name.slice(0, c)
            : a.name.replace(
                /[:,;–-]?\s*(?:manufactur\w*|fabricat\w*|\bFATs?\b|factory (?:acceptance |witness )?tests?|\bdeliver\w*|\bship\w*|\binstall\w*).*$/i,
                "",
              ) || a.name) + (lot && !a.name.slice(0, Math.max(0, c)).includes(lot) ? " " + lot : ""),
        s: [[], [], [], []],
      });
    P.get(k).s[st[0]].push(a);
    if (st.length > 1 && st.includes(1) && st[0] === 0) P.get(k).both = 1;
  }
  const reach = (a, b) => {
      const seen = new Set([a.id]),
        q = [a.id];
      while (q.length)
        for (const s of S.get(q.pop()) || []) {
          if (s === b.id) return true;
          seen.has(s) || (seen.add(s), q.push(s));
        }
      return false;
    },
    C = new Map(t.calendars.map((c) => [c.id, c.hoursPerDay || 8])),
    pk = [],
    bad = [];
  for (const p of P.values()) {
    const L = p.s.map((l, k) => [k, l]).filter(([, l]) => l.length);
    if (L.length < 2) continue;
    pk.push(p);
    for (let i = 1; i < L.length; i++) {
      const [k0, e] = L[i - 1],
        [k1, l] = L[i],
        f = e.reduce((a, b) =>
          parseDateTime(b.actualFinish || b.finish) > parseDateTime(a.actualFinish || a.finish) ? b : a,
        ),
        g = l.reduce((a, b) =>
          parseDateTime(b.actualStart || b.start) < parseDateTime(a.actualStart || a.start) ? b : a,
        ),
        x = parseDateTime(f.actualFinish || f.finish),
        y = parseDateTime(g.actualStart || g.start),
        lots = e.length > 1 || l.length > 1,
        d = (x - y) / 864e5;
      if (d > 0.5)
        bad.push({
          p: p.name,
          a: f,
          b: g,
          sa: XD_ST[k0][0],
          sb: XD_ST[k1][0],
          days: Math.round(d),
          lots,
          kind: "order",
        });
      else if (!reach(f, g) && !(f.actualFinish && g.actualStart))
        bad.push({
          p: p.name,
          a: f,
          b: g,
          sa: XD_ST[k0][0],
          sb: XD_ST[k1][0],
          days: 0,
          lots,
          kind: "link",
        });
    }
  }
  return {
    pk,
    bad: bad.sort((a, b) => (a.kind === b.kind ? b.days - a.days : a.kind === "order" ? -1 : 1)),
  };
}
/* recovery check: which few changes carry the days won back between two files */
function checkRecovery(A, B, goalId) {
  try {
    const Z = simulationBase(B),
      N = Z.N,
      a0 = new Map(A.activities.map((a) => [a.id.trim(), a])),
      b0 = new Map(B.activities.map((a) => [a.id.trim(), a])),
      MA = calculateSchedule(A),
      ia = new Map(MA.model.nodes.map((x) => [x.id.trim(), x])),
      ib = new Map(N.map((x) => [x.id.trim(), x])),
      goal = goalId ? ib.get(goalId.trim()) : Z.end,
      oldGoal = goalId ? ia.get(goalId.trim()) : null;
    const endA = MA.model.nodes
        .filter((x) => x.status !== 2 && !x.loe)
        .reduce((e, x) => Math.max(e, MA.solution.ef[x.i]), -Infinity),
      was = oldGoal ? MA.solution.ef[oldGoal.i] : endA,
      now = Z.b.re[goal.i],
      E = [],
      pre = N.map((x) => x.preds),
      dur = Float64Array.from(Z.dur),
      cs = N.map((x) => [x.ctype, x.cdate, x.c2, x.d2]);
    const sig = (l) =>
      l
        .map((p) => `${p.i}|${p.type}|${p.lag}`)
        .sort()
        .join(",");
    for (const x of N) {
      const y = ia.get(x.id.trim());
      if (!y || x.status !== 0 || y.status === 2 || x.loe) continue;
      const hd = xdH(x);
      if (x.dur < y.dur - 0.01 && y.status === 0)
        E.push({
          k: "dur",
          i: x.i,
          old: y.dur,
          neu: x.dur,
          from: `${formatNumber(y.dur / xdH(y))} days`,
          to: `${formatNumber(x.dur / hd)} days`,
          cut: 1 - x.dur / y.dur,
        });
      const o = y.preds
          .map((p) => ({
            i: ib.get(MA.model.nodes[p.i].id.trim())?.i,
            type: p.type,
            lag: p.lag,
          }))
          .filter((p) => p.i != null),
        keep = x.preds.filter((p) => !ia.has(N[p.i].id.trim())),
        cur = x.preds.filter((p) => ia.has(N[p.i].id.trim()));
      if (sig(o) !== sig(cur)) {
        const lost = o.filter((p) => !cur.some((q) => sig([q]) === sig([p]))),
          got = cur.filter((p) => !o.some((q) => sig([q]) === sig([p]))),
          nm = (l) =>
            l
              .slice(0, 3)
              .map(
                (p) =>
                  N[p.i].id +
                  (p.type ? " " + ["FS", "SS", "FF", "SF"][p.type] : "") +
                  (p.lag ? ` ${p.lag > 0 ? "+" : "−"}${formatNumber(Math.abs(p.lag) / hd)}d` : ""),
              )
              .join(", ") + (l.length > 3 ? ` +${l.length - 3}` : "");
        E.push({
          k: "link",
          i: x.i,
          old: [...keep, ...o],
          neu: x.preds,
          from: lost.length ? nm(lost) : "—",
          to: got.length ? nm(got) : "removed",
        });
      }
      if (x.ctype !== y.ctype || x.cdate !== y.cdate)
        E.push({
          k: "cstr",
          i: x.i,
          old: [y.ctype, y.cdate, y.c2, y.d2],
          neu: cs[x.i],
          from: y.cdate ? formatDay(y.cdate) : "None",
          to: x.cdate ? formatDay(x.cdate) : "None",
        });
    }
    /* one order that is valid for the old and the new links together */
    const n = N.length,
      sc = N.map(() => []),
      dg = new Int32Array(n);
    for (const x of N) {
      const s = new Set(x.preds.map((p) => p.i));
      for (const e of E) e.k === "link" && e.i === x.i && e.old.forEach((p) => s.add(p.i));
      for (const p of s) {
        sc[p].push(x.i);
        dg[x.i]++;
      }
    }
    const ord = [],
      st = [];
    for (let i = 0; i < n; i++) dg[i] || st.push(i);
    while (st.length) {
      const i = st.pop();
      ord.push(i);
      for (const j of sc[i]) --dg[j] || st.push(j);
    }
    if (ord.length < n)
      return {
        no: "The order of work was reversed between the files, so the changes cannot be separated.",
      };
    const set = (e, v) => {
        if (e.k === "dur") dur[e.i] = v;
        else if (e.k === "link") pre[e.i] = v;
        else [N[e.i].ctype, N[e.i].cdate, N[e.i].c2, N[e.i].d2] = v;
      },
      run = () =>
        Z.m.solve("data_date", dur, {
          preds: pre,
          order: ord,
        }),
      g = goal,
      D = (a, b) => xdDays(g, a, b);
    let res;
    try {
      E.forEach((e) => set(e, e.old));
      let q = run(),
        cur = q.re[g.i];
      const start = cur,
        gain = D(now, start),
        pick = [],
        left = new Set(E);
      while (left.size && pick.length < 40 && D(now, cur) > 0.1 * gain && gain > 0.5) {
        const path = new Set();
        let i = g.i,
          k = 0;
        while (i >= 0 && k++ < n) {
          path.add(i);
          i = q.drv[i];
        }
        let best = null;
        const C = [...left].filter((e) => path.has(e.i));
        if (!C.length) break;
        for (const e of C) {
          set(e, e.neu);
          const v = run().re[g.i];
          set(e, e.old);
          if (!best || v < best.v)
            best = {
              e,
              v,
            };
        }
        if (best.v >= cur) {
          const w = (e) => (e.k === "dur" ? e.old - e.neu : 0);
          best = C.filter((e) => e.k === "dur")
            .sort((a, b) => w(b) - w(a))
            .map((e) => ({
              e,
              v: cur,
            }))[0];
          if (!best) break;
        }
        set(best.e, best.e.neu);
        left.delete(best.e);
        q = run();
        const nx = q.re[g.i];
        pick.push({
          ...best.e,
          x: N[best.e.i],
          gain: D(nx, cur),
        });
        cur = nx;
      }
      res = {
        gain,
        pick,
        all: E.length,
        share: gain > 0 ? 1 - D(now, cur) / gain : 0,
      };
    } finally {
      N.forEach((x, i) => {
        [x.ctype, x.cdate, x.c2, x.d2] = cs[i];
      });
    }
    const won = D(now, was),
      dd = Z.m.dataDate,
      ms = Z.ms
        .map((x) => {
          const y = ia.get(x.id.trim());
          return y && y.status !== 2
            ? {
                x,
                was: MA.solution.ef[y.i],
                now: Z.b.re[x.i],
              }
            : null;
        })
        .filter(Boolean)
        .map((r) => ({
          ...r,
          d: xdDays(r.x, r.now, r.was),
        }))
        .sort((a, b) => a.now - b.now),
      first = ms.find((r) => r.d >= Math.min(5, Math.max(1, won * 0.25)) && r.now > dd),
      half = dd + (now - dd) / 2,
      early = Math.max(0, ...ms.filter((r) => r.now <= half).map((r) => r.d));
    return {
      goal,
      was,
      now,
      won,
      ...res,
      first,
      early: won > 0 ? Math.min(1, early / won) : 0,
      half,
      hard: res.pick.filter((e) => e.k === "dur" && e.cut > 0.3).length,
    };
  } catch (e) {
    return {
      no: "The recovery check could not be run on these files.",
      err: String(e),
    };
  }
}
export {
  WORK_TYPES,
  XD_BUF,
  KEY_MILESTONE,
  xdGroup,
  xdRng,
  xdNorm,
  xdH,
  xdDays,
  simulationDefaults,
  simulationBase,
  simulationPlan,
  rangeShapes,
  runSimulationJs,
  applyDelay,
  testDelay,
  XD_ST,
  checkOrders,
  checkRecovery,
};
