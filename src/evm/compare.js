import { parseDateTime } from "../core/xml-and-dates.js";
const zm = 864e5,
  gc = (t) => (t ? t.slice(0, 10) : "—"),
  vc = (t) => {
    const e = parseDateTime(t || "");
    return Number.isFinite(e) ? e : null;
  },
  hw = (t, e) => {
    const n = vc(t),
      i = vc(e);
    return n == null || i == null ? null : Math.round(((i - n) / zm) * 10) / 10;
  },
  z0 = (t) => !t.summary && t.activityType !== "WBS Summary",
  xh = (t) => t.critical === true || (t.totalFloatHours != null && t.totalFloatHours <= 0 && !t.actualFinish),
  Kd = {
    baseline: "Baseline",
    previous: "Previous update",
    current: "Current update",
    target: "Target / recovery",
    "what-if": "What-if",
  };
function compareRevisions(t, e) {
  const n = t.schedule,
    i = e.schedule,
    o = n.activities.filter(z0),
    r = i.activities.filter(z0),
    c = new Map(o.map((_) => [_.id, _])),
    d = new Map(r.map((_) => [_.id, _])),
    u = new Map(n.wbs.map((_) => [_.id, _.name])),
    f = new Map(i.wbs.map((_) => [_.id, _.name])),
    A = [],
    p = [];
  let g = 0,
    m = 0,
    w = 0,
    v = 0;
  for (const _ of r)
    c.has(_.id) ||
      A.push({
        id: _.id,
        name: _.name,
        wbs: f.get(_.wbsId) || "",
        kind: "added",
        changes: [],
        finishSlipDays: null,
        startSlipDays: null,
        durationDeltaHours: null,
        progressDelta: null,
        wasCritical: false,
        isCritical: xh(_),
      });
  for (const _ of o)
    d.has(_.id) ||
      A.push({
        id: _.id,
        name: _.name,
        wbs: u.get(_.wbsId) || "",
        kind: "removed",
        changes: [],
        finishSlipDays: null,
        startSlipDays: null,
        durationDeltaHours: null,
        progressDelta: null,
        wasCritical: xh(_),
        isCritical: false,
      });
  for (const _ of o) {
    const q = d.get(_.id);
    if (!q) continue;
    const $ = [];
    _.name !== q.name &&
      $.push({
        field: "Name",
        before: _.name,
        after: q.name,
      });
    const ee = hw(_.start, q.start),
      te = hw(_.finish, q.finish);
    (ee != null &&
      Math.abs(ee) >= 0.5 &&
      $.push({
        field: "Start",
        before: gc(_.start),
        after: gc(q.start),
        deltaDays: ee,
      }),
      te != null &&
        Math.abs(te) >= 0.5 &&
        $.push({
          field: "Finish",
          before: gc(_.finish),
          after: gc(q.finish),
          deltaDays: te,
        }),
      ((ee != null && Math.abs(ee) >= 0.5) || (te != null && Math.abs(te) >= 0.5)) && g++);
    const G = (q.durationHours || 0) - (_.durationHours || 0);
    Math.abs(G) > 0.01 &&
      ($.push({
        field: "Duration",
        before: `${_.durationHours} h`,
        after: `${q.durationHours} h`,
        deltaHours: G,
      }),
      m++);
    const Z = (q.percentComplete || 0) - (_.percentComplete || 0);
    if (
      (Math.abs(Z) > 0.01 &&
        $.push({
          field: "% complete",
          before: `${Math.round(_.percentComplete || 0)} %`,
          after: `${Math.round(q.percentComplete || 0)} %`,
        }),
      (_.actualStart || "") !== (q.actualStart || "") &&
        $.push({
          field: "Actual start",
          before: gc(_.actualStart),
          after: gc(q.actualStart),
        }),
      (_.actualFinish || "") !== (q.actualFinish || "") &&
        $.push({
          field: "Actual finish",
          before: gc(_.actualFinish),
          after: gc(q.actualFinish),
        }),
      ((_.constraintType || "") !== (q.constraintType || "") ||
        (_.constraintDate || "") !== (q.constraintDate || "")) &&
        ($.push({
          field: "Constraint",
          before: `${_.constraintType || "none"} ${gc(_.constraintDate)}`.trim(),
          after: `${q.constraintType || "none"} ${gc(q.constraintDate)}`.trim(),
        }),
        w++),
      _.calendarId !== q.calendarId)
    ) {
      const ae = n.calendars.find((xe) => xe.id === _.calendarId)?.name || _.calendarId,
        we = i.calendars.find((xe) => xe.id === q.calendarId)?.name || q.calendarId;
      ae !== we &&
        ($.push({
          field: "Calendar",
          before: ae,
          after: we,
        }),
        v++);
    }
    _.wbsId !== q.wbsId &&
      (u.get(_.wbsId) || "") !== (f.get(q.wbsId) || "") &&
      $.push({
        field: "WBS",
        before: u.get(_.wbsId) || _.wbsId,
        after: f.get(q.wbsId) || q.wbsId,
      });
    const le = _.totalFloatHours,
      ye = q.totalFloatHours;
    (le != null &&
      ye != null &&
      Math.abs(le - ye) >= 8 &&
      $.push({
        field: "Total float",
        before: `${Math.round(le / 8)} d`,
        after: `${Math.round(ye / 8)} d`,
        deltaHours: ye - le,
      }),
      $.length &&
        A.push({
          id: _.id,
          name: q.name,
          wbs: f.get(q.wbsId) || "",
          kind: "changed",
          changes: $,
          finishSlipDays: te,
          startSlipDays: ee,
          durationDeltaHours: Math.abs(G) > 0.01 ? G : null,
          progressDelta: Math.abs(Z) > 0.01 ? Z : null,
          wasCritical: xh(_),
          isCritical: xh(q),
        }));
  }
  const y = (_) => `${_.predecessorId}→${_.successorId}`,
    x = (_) => `${_.type}${_.lagHours ? (_.lagHours > 0 ? "+" : "") + Math.round(_.lagHours / 8) + "d" : ""}`,
    k = new Map(n.relationships.map((_) => [y(_), _])),
    j = new Map(i.relationships.map((_) => [y(_), _])),
    S = [];
  for (const [_, q] of j) {
    const $ = k.get(_);
    $
      ? x($) !== x(q) &&
        S.push({
          kind: "changed",
          predecessorId: q.predecessorId,
          successorId: q.successorId,
          before: x($),
          after: x(q),
        })
      : (c.has(q.predecessorId) || c.has(q.successorId)) &&
        S.push({
          kind: "added",
          predecessorId: q.predecessorId,
          successorId: q.successorId,
          before: "",
          after: x(q),
        });
  }
  for (const [_, q] of k)
    !j.has(_) &&
      (d.has(q.predecessorId) || d.has(q.successorId)) &&
      S.push({
        kind: "removed",
        predecessorId: q.predecessorId,
        successorId: q.successorId,
        before: x(q),
        after: "",
      });
  const N = [],
    D = new Set();
  for (const _ of [...o, ...r]) (_.milestone || /milestone/i.test(_.activityType)) && D.add(_.id);
  for (const _ of D) {
    const q = c.get(_),
      $ = d.get(_),
      ee = q ? vc(q.actualFinish || q.finish) : null,
      te = $ ? vc($.actualFinish || $.finish) : null;
    N.push({
      id: _,
      name: ($ || q).name,
      dates: [
        {
          key: t.key,
          finish: ee,
          actual: !!q?.actualFinish,
        },
        {
          key: e.key,
          finish: te,
          actual: !!$?.actualFinish,
        },
      ],
      slipDays: ee != null && te != null ? Math.round((te - ee) / zm) : null,
    });
  }
  N.sort((_, q) => (q.slipDays ?? -1 / 0) - (_.slipDays ?? -1 / 0));
  const T = (_) => {
      const q = _.map(($) => vc($.actualFinish || $.finish)).filter(($) => $ != null);
      return q.length ? Math.max(...q) : null;
    },
    I = T(o),
    M = T(r),
    z = (_) => {
      let q = 0,
        $ = 0;
      for (const ee of _) {
        const te = ee.durationHours || 0;
        ((q += te), ($ += (te * (ee.percentComplete || 0)) / 100));
      }
      return {
        tot: q,
        done: $,
        pct: q ? (100 * $) / q : 0,
      };
    },
    U = z(o),
    O = z(r),
    re = O.done - U.done,
    oe = vc(n.dataDate),
    ie = vc(i.dataDate);
  let J = 0;
  if (oe != null && ie != null && ie > oe)
    for (const _ of o) {
      const q = vc(_.start),
        $ = vc(_.finish);
      if (q == null || $ == null || $ <= q) continue;
      const ee = _.durationHours || 0,
        te = Math.max(0, Math.min($, ie) - Math.max(q, oe)) / ($ - q);
      J += ee * te;
    }
  const P = new Set(o.filter(xh).map((_) => _.id)),
    Y = new Set(r.filter(xh).map((_) => _.id)),
    W = [...Y].filter((_) => !P.has(_)),
    L = [...P].filter((_) => !Y.has(_));
  ((!n.activities.some((_) => _.totalFloatHours != null) || !i.activities.some((_) => _.totalFloatHours != null)) &&
    p.push(
      "Critical-set comparison uses the float stored in each file; a file without stored float shows no critical activities here (recalculate it in the Schedule graph tab).",
    ),
    (oe == null || ie == null) &&
      p.push("One of the programmes has no data date: planned progress movement cannot be measured."));
  const V = {
    activities: [o.length, r.length],
    relationships: [n.relationships.length, i.relationships.length],
    added: A.filter((_) => _.kind === "added").length,
    removed: A.filter((_) => _.kind === "removed").length,
    changed: A.filter((_) => _.kind === "changed").length,
    dateChanges: g,
    durationChanges: m,
    logicAdded: S.filter((_) => _.kind === "added").length,
    logicRemoved: S.filter((_) => _.kind === "removed").length,
    logicChanged: S.filter((_) => _.kind === "changed").length,
    constraintChanges: w,
    calendarChanges: v,
  };
  return {
    from: t,
    to: e,
    counts: V,
    changes: A.sort((_, q) => Math.abs(q.finishSlipDays ?? 0) - Math.abs(_.finishSlipDays ?? 0)),
    logic: S,
    milestones: N,
    finish: {
      before: I,
      after: M,
      slipDays: I != null && M != null ? Math.round((M - I) / zm) : null,
    },
    dataDate: {
      before: oe,
      after: ie,
    },
    progress: {
      before: U.pct,
      after: O.pct,
      movedHours: re,
      plannedMoveHours: J,
      ratio: J > 0 ? re / J : null,
    },
    critical: {
      before: P.size,
      after: Y.size,
      joined: W,
      left: L,
      stayed: [...Y].filter((_) => P.has(_)).length,
    },
    notes: p,
  };
}
function XN(t) {
  const e = ["baseline", "previous", "current", "target", "what-if"],
    n = [...t].sort((r, c) => e.indexOf(r.role) - e.indexOf(c.role)),
    i = new Map();
  for (const r of n)
    for (const c of r.schedule.activities)
      z0(c) && (c.milestone || /milestone/i.test(c.activityType)) && i.set(c.id, c.name);
  const o = [];
  for (const [r, c] of i) {
    const d = n.map((A) => {
        const p = A.schedule.activities.find((g) => g.id === r);
        return {
          key: A.key,
          finish: p ? vc(p.actualFinish || p.finish) : null,
          actual: !!p?.actualFinish,
        };
      }),
      u = d.find((A) => A.finish != null)?.finish ?? null,
      f = [...d].reverse().find((A) => A.finish != null)?.finish ?? null;
    o.push({
      id: r,
      name: c,
      dates: d,
      slipDays: u != null && f != null ? Math.round((f - u) / zm) : null,
    });
  }
  return o.sort((r, c) => (c.slipDays ?? -1 / 0) - (r.slipDays ?? -1 / 0));
}
export { Kd, compareRevisions, XN };
