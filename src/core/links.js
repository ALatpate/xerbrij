function mergeDuplicateLinks(t, e) {
  const n = [],
    i = [],
    o = [],
    r = new Set(),
    c = (p, g) => `${e.key(p)}>${e.key(g)}`,
    d = (p) => p.reduce((g, m) => (g == null || e.startMs(m) < e.startMs(g) ? m : g), null),
    u = (p) => p.reduce((g, m) => (g == null || e.finishMs(m) > e.finishMs(g) ? m : g), null),
    f = t.filter((p) => !e.isSummary(p.pred) && !e.isSummary(p.succ)),
    A = t.filter((p) => e.isSummary(p.pred) || e.isSummary(p.succ));
  for (const p of f) {
    const g = c(p.pred, p.succ);
    if (r.has(g)) {
      o.push({
        link: p,
        reason: "duplicate pair",
      });
      continue;
    }
    (r.add(g), n.push(p));
  }
  for (const p of A) {
    let g = [p.pred];
    if (e.isSummary(p.pred)) {
      const S = e.childrenOf(p.pred);
      if (!S.length) {
        o.push({
          link: p,
          reason: `summary '${e.name(p.pred)}' has no scheduled activities`,
        });
        continue;
      }
      if (p.type === "FS" || p.type === "FF") g = S;
      else {
        const N = d(S);
        g = N == null ? [] : [N];
      }
    }
    let m = [p.succ],
      w = false;
    if (e.isSummary(p.succ)) {
      const S = e.childrenOf(p.succ);
      if (!S.length) {
        o.push({
          link: p,
          reason: `summary '${e.name(p.succ)}' has no scheduled activities`,
        });
        continue;
      }
      if (p.type === "FS" || p.type === "SS") m = S;
      else if (p.type === "FF") {
        const N = u(S);
        ((m = N == null ? [] : [N]), (w = true));
      } else {
        const N = d(S);
        ((m = N == null ? [] : [N]), (w = true));
      }
    }
    let v = 0;
    for (const S of g)
      for (const N of m) {
        if (e.key(S) === e.key(N)) continue;
        const D = c(S, N);
        r.has(D) ||
          (r.add(D),
          n.push({
            pred: S,
            succ: N,
            type: p.type,
            lag: p.lag,
            from: p,
          }),
          v++);
      }
    const y = e.isSummary(p.pred) ? p.pred : p.succ,
      x = w,
      k = e.isSummary(p.pred)
        ? `from summary '${e.name(p.pred)}' to '${e.name(p.succ)}'`
        : `from '${e.name(p.pred)}' to summary '${e.name(p.succ)}'`,
      j = e.isSummary(p.pred)
        ? p.type === "FS" || p.type === "FF"
          ? "every activity in the summary → successor"
          : "earliest-starting activity in the summary → successor"
        : p.type === "FS" || p.type === "SS"
          ? "predecessor → every activity in the summary"
          : p.type === "FF"
            ? "predecessor → latest-finishing activity (approximation: MS Project would move the whole group)"
            : "predecessor → earliest-starting activity (approximation)";
    i.push({
      summary: y,
      link: p,
      count: v,
      approx: x,
      text: `${p.type}${p.lag ? (p.lag > 0 ? "+" : "") + p.lag + "h" : ""} link ${k} applied as ${v} activity relationship${v === 1 ? "" : "s"} (${j}); P6 does not schedule relationships on WBS Summary activities`,
    });
  }
  return {
    links: n,
    notes: i,
    dropped: o,
  };
}
function w0(t) {
  return t.sourceKind === "mpp" || t.sourceKind === "mspdi" || t.sourceKind === "mpx";
}
function summaryChildren(t) {
  const e = new Map(t.activities.map((d) => [d.id, d])),
    n = new Set(t.activities.filter((d) => d.activityType === "WBS Summary").map((d) => d.id)),
    i = new Map();
  t.wbs.forEach((d) => {
    d.parentId && (i.get(d.parentId) || i.set(d.parentId, []).get(d.parentId)).push(d.id);
  });
  const o = new Map();
  t.activities.forEach((d) => {
    n.has(d.id) || (o.get(d.wbsId) || o.set(d.wbsId, []).get(d.wbsId)).push(d.id);
  });
  const r = new Map(),
    c = (d) => {
      const u = Date.parse(d || "");
      return Number.isFinite(u) ? u : d ? new Date(d.replace(" ", "T")).getTime() : NaN;
    };
  return {
    isSummary: (d) => n.has(d),
    childrenOf: (d) => {
      let u = r.get(d);
      if (u) return u;
      const f = e.get(d);
      if (((u = []), f)) {
        const A = [f.wbsId],
          p = new Set();
        for (; A.length;) {
          const g = A.pop();
          p.has(g) || (p.add(g), u.push(...(o.get(g) || [])), A.push(...(i.get(g) || [])));
        }
      }
      return (r.set(d, u), u);
    },
    startMs: (d) => c(e.get(d)?.start || ""),
    finishMs: (d) => c(e.get(d)?.finish || ""),
    name: (d) => e.get(d)?.name || d,
    key: (d) => d,
  };
}
function expandSummaryLinks(t) {
  const e = summaryChildren(t),
    n = t.relationships.map((r) => ({
      pred: r.predecessorId,
      succ: r.successorId,
      type: r.type || "FS",
      lag: r.lagHours || 0,
    }));
  if (!n.some((r) => e.isSummary(r.pred) || e.isSummary(r.succ)))
    return {
      relationships: t.relationships,
      notes: [],
      dropped: [],
      changed: false,
    };
  const i = mergeDuplicateLinks(n, e);
  return {
    relationships: i.links.map((r, c) => ({
      id: `R${c + 1}`,
      predecessorId: r.pred,
      successorId: r.succ,
      type: r.type,
      lagHours: r.lag,
      external: false,
    })),
    notes: i.notes,
    dropped: i.dropped,
    changed: true,
  };
}
export { mergeDuplicateLinks, w0, expandSummaryLinks };
