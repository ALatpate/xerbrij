import { analysePaths } from "../engine/paths.js";
const Zg = 864e5;
function suggestFixes(t, e, n = {}, i) {
  const o = [],
    r = (I, M) => !!M && I.activities.some((z) => z.id === M),
    c = r(t, n.endpointId) ? n.endpointId : undefined,
    d = analysePaths(
      t,
      {
        ...n,
        endpointId: c,
      },
      i?.a,
    ),
    u = r(e, d.endpointId);
  u ||
    o.push(
      `Endpoint ${d.endpointId} does not exist in the other programme; its own default endpoint is used, so finish movement is indicative only.`,
    );
  const f = analysePaths(
      e,
      {
        ...n,
        endpointId: u ? d.endpointId : undefined,
      },
      i?.b,
    ),
    A = (I) => e.activities.find((M) => M.id === I)?.name || t.activities.find((M) => M.id === I)?.name || "",
    p = new Set(d.critical),
    g = new Set(f.critical),
    m = d.paths[0]?.ids || [],
    w = f.paths[0]?.ids || [],
    v = new Set(m),
    y = new Set(w),
    x = new Set([...Object.keys(d.metrics), ...Object.keys(f.metrics)]),
    k = new Map();
  for (const I of x) {
    const M = d.metrics[I] || null,
      z = f.metrics[I] || null,
      U =
        M && z && Number.isFinite(M.tfToEndpoint) && Number.isFinite(z.tfToEndpoint)
          ? z.tfToEndpoint - M.tfToEndpoint
          : null,
      O = M && z && Number.isFinite(M.ef) && Number.isFinite(z.ef) ? (z.ef - M.ef) / Zg : null,
      re = M && z && Number.isFinite(M.es) && Number.isFinite(z.es) ? (z.es - M.es) / Zg : null;
    let oe = "same";
    (M
      ? z
        ? !p.has(I) && g.has(I)
          ? (oe = "joined")
          : p.has(I) && !g.has(I)
            ? (oe = "left")
            : U != null && U < -4
              ? (oe = "eroded")
              : U != null && U > 4 && (oe = "gained")
        : (oe = "removed")
      : (oe = "added"),
      k.set(I, {
        id: I,
        name: A(I),
        kind: oe,
        before: M,
        after: z,
        dTfHours: U,
        dFinishDays: O,
        dStartDays: re,
        onPath1Before: v.has(I),
        onPath1After: y.has(I),
      }));
  }
  const j = [...k.values()],
    S = d.finish,
    N = f.finish,
    D = [],
    T = (I, M) => {
      const z = I.indexOf(M);
      return z > 0 ? I[z - 1] : null;
    };
  for (const I of w)
    if (v.has(I)) {
      const M = T(m, I),
        z = T(w, I);
      M !== z &&
        D.push({
          id: I,
          before: M,
          after: z,
        });
    }
  return {
    from: d,
    to: f,
    endpointId: d.endpointId,
    endpointShared: u,
    finish: {
      before: S,
      after: N,
      slipDays: Number.isFinite(S) && Number.isFinite(N) ? Math.round(((N - S) / Zg) * 10) / 10 : null,
    },
    critical: {
      before: p.size,
      after: g.size,
      joined: [...g].filter((I) => !p.has(I)),
      left: [...p].filter((I) => !g.has(I)),
      stayed: [...g].filter((I) => p.has(I)).length,
    },
    deltas: k,
    list: j,
    erosion: j
      .filter((I) => I.dTfHours != null && I.dTfHours < -4 && I.after && I.after.status !== 2)
      .sort((I, M) => I.dTfHours - M.dTfHours),
    added: j.filter((I) => I.kind === "added"),
    removed: j.filter((I) => I.kind === "removed"),
    path1: {
      before: m,
      after: w,
      common: w.filter((I) => v.has(I)),
      onlyBefore: m.filter((I) => !y.has(I)),
      onlyAfter: w.filter((I) => !v.has(I)),
    },
    drivers: D,
    notes: o,
  };
}
function applyWhatIf(t, e) {
  if (!e.length) return t;
  const n = t.activities.map((c) => ({
    ...c,
  }));
  let i = t.relationships.map((c) => ({
    ...c,
  }));
  const o = new Map(n.map((c) => [c.id, c]));
  let r = 0;
  for (const c of e)
    if (c.kind === "duration") {
      const d = o.get(c.id);
      if (!d) continue;
      const u = (d.percentComplete || 0) / 100;
      ((d.durationHours = Math.max(0, c.hours)),
        (d.remainingHours = d.actualFinish ? 0 : Math.max(0, c.hours * (1 - u))));
    } else if (c.kind === "add-rel") {
      if (
        !o.has(c.pred) ||
        !o.has(c.succ) ||
        c.pred === c.succ ||
        i.some((d) => d.predecessorId === c.pred && d.successorId === c.succ)
      )
        continue;
      i.push({
        id: `whatif-${++r}`,
        predecessorId: c.pred,
        successorId: c.succ,
        type: c.type,
        lagHours: c.lagHours || 0,
        external: false,
      });
    } else if (c.kind === "remove-rel") i = i.filter((d) => !(d.predecessorId === c.pred && d.successorId === c.succ));
    else if (c.kind === "lag") {
      const d = i.find((u) => u.predecessorId === c.pred && u.successorId === c.succ);
      d && (d.lagHours = c.lagHours);
    } else if (c.kind === "constraint") {
      const d = o.get(c.id);
      d && ((d.constraintType = c.type), (d.constraintDate = c.date));
    } else if (c.kind === "clear-constraint") {
      const d = o.get(c.id);
      d && ((d.constraintType = ""), (d.constraintDate = ""));
    }
  return {
    ...t,
    activities: n,
    relationships: i,
  };
}
const describeChange = (t) =>
    t.kind === "duration"
      ? `${t.id}: duration → ${Math.round((t.hours / 8) * 10) / 10} d`
      : t.kind === "add-rel"
        ? `add ${t.pred} → ${t.succ} (${t.type}${t.lagHours ? (t.lagHours > 0 ? " +" : " ") + t.lagHours + " h" : ""})`
        : t.kind === "remove-rel"
          ? `remove ${t.pred} → ${t.succ}`
          : t.kind === "lag"
            ? `${t.pred} → ${t.succ}: lag → ${t.lagHours} h`
            : t.kind === "constraint"
              ? `${t.id}: constraint ${t.type} ${t.date.slice(0, 10)}`
              : `${t.id}: constraint cleared`,
  Ha = 864e5,
  op = (t) => Math.floor(t / Ha) * Ha,
  gr = (t) => (t == null || t === "" ? null : Number.isFinite(Number(t)) ? Number(t) : null);
export { suggestFixes, applyWhatIf, describeChange, Ha, op, gr };
