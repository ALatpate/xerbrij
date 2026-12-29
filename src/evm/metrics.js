import { parseDateTime } from "../core/xml-and-dates.js";
import { WorkCalendar } from "../engine/cpm.js";
import { Ha, gr, op } from "./what-if.js";
function kN(t) {
  const e = new Map(),
    n = t.activities.map((r) => parseDateTime(r.start)).filter((r) => Number.isFinite(r)),
    i = n.length ? Math.min(...n) : Date.now(),
    o = t.calendars.find((r) => r.isDefault) || t.calendars[0];
  return (r) => {
    const c = t.calendars.find((f) => f.id === r) || o,
      d = c?.id || "default";
    let u = e.get(d);
    return (u || ((u = new WorkCalendar(c, i)), e.set(d, u)), u);
  };
}
function Yd(t, e, n, i, o, r) {
  if (!Number.isFinite(e) || !Number.isFinite(n) || i === 0) return;
  n < e && ([e, n] = [n, e]);
  const c = t.hoursBetween(e, n),
    d = Math.floor((op(e) - o) / Ha),
    u = Math.floor((op(n) - o) / Ha);
  if (c <= 0) {
    const f = Math.max(0, Math.min(r.length - 1, u));
    r[f] += i;
    return;
  }
  for (let f = d; f <= u; f++) {
    const A = o + f * Ha,
      p = A + Ha,
      g = t.hoursBetween(Math.max(e, A), Math.min(n, p));
    if (g > 0) {
      const m = Math.max(0, Math.min(r.length - 1, f));
      r[m] += (i * g) / c;
    }
  }
}
function physicalPercent(t) {
  const e = t.actualFinish ? parseDateTime(t.actualFinish) : NaN,
    n = t.actualStart ? parseDateTime(t.actualStart) : NaN;
  return Number.isFinite(e) || (t.percentComplete || 0) >= 100
    ? 2
    : Number.isFinite(n) || (t.percentComplete || 0) > 0
      ? 1
      : 0;
}
function earnedPercent(t, e, n) {
  const i = e?.rule || "schedule",
    o = e?.started ?? physicalPercent(t) > 0,
    r = e?.completed ?? physicalPercent(t) === 2;
  switch (i) {
    case "quantity": {
      const c = gr(e?.quantity),
        d = gr(e?.accepted);
      return c == null || c <= 0 || d == null
        ? {
            pct: null,
            rule: i,
            note: "quantity rule needs planned quantity > 0 and accepted quantity",
          }
        : d > c
          ? {
              pct: null,
              rule: i,
              note: "accepted quantity exceeds the planned quantity",
            }
          : {
              pct: (100 * d) / c,
              rule: i,
            };
    }
    case "physical": {
      const c = gr(e?.physicalPercent);
      return c == null || c < 0 || c > 100
        ? {
            pct: null,
            rule: i,
            note: "physical rule needs a percentage between 0 and 100",
          }
        : {
            pct: c,
            rule: i,
          };
    }
    case "0/100":
      return {
        pct: r ? 100 : 0,
        rule: i,
      };
    case "50/50":
      return {
        pct: r ? 100 : o ? 50 : 0,
        rule: i,
      };
    case "20/80":
      return {
        pct: r ? 100 : o ? 20 : 0,
        rule: i,
      };
    case "milestones": {
      const c = e?.milestoneWeights || [],
        d = e?.milestoneDone || [],
        u = c.reduce((f, A) => f + A, 0);
      return !c.length || Math.abs(u - 1) > 0.001
        ? {
            pct: null,
            rule: i,
            note: "milestone weights must sum to 1",
          }
        : {
            pct: 100 * c.reduce((f, A, p) => f + (d[p] ? A : 0), 0),
            rule: i,
          };
    }
    case "loe":
      return {
        pct: n,
        rule: i,
        note: "level of effort earns with the plan",
      };
    case "planning":
      return {
        pct: 0,
        rule: i,
        note: "planning package: no earning until detailed",
      };
    case "imported": {
      const c = gr(e?.earnedHours),
        d = gr(e?.budgetHours);
      return c != null && d != null && d > 0
        ? {
            pct: (100 * c) / d,
            rule: i,
          }
        : {
            pct: null,
            rule: i,
            note: "imported rule needs earned and budget hours",
          };
    }
    default:
      return {
        pct: Math.max(0, Math.min(100, t.percentComplete || 0)),
        rule: "schedule",
      };
  }
}
function computeEvm(t, e = {}) {
  const n = e.basis || "duration",
    i = e.period || "week",
    o = e.etcMethod || "remaining",
    r = t.activities.filter((Fe) => !Fe.summary && Fe.activityType !== "WBS Summary" && !Fe.inactive),
    c = kN(t),
    d = [],
    u = [],
    f = new Map();
  (e.budgets || []).forEach((Fe) => f.set(Fe.activityId, Fe));
  const A = new Map();
  for (const Fe of t.assignments || []) {
    const kt =
      A.get(Fe.activityId) ||
      A.set(Fe.activityId, {
        hours: 0,
        cost: 0,
        actualHours: 0,
        actualCost: 0,
        n: 0,
      }).get(Fe.activityId);
    ((kt.hours += Fe.plannedHours || 0),
      (kt.cost += Fe.plannedCost || 0),
      (kt.actualHours += Fe.actualHours || 0),
      (kt.actualCost += Fe.actualCost || 0),
      kt.n++);
  }
  const p = new Map();
  if (e.baseline) for (const Fe of e.baseline.activities) p.set(Fe.id, Fe);
  const g = new Map();
  for (const Fe of e.ledger || []) (g.get(Fe.activityId) || g.set(Fe.activityId, []).get(Fe.activityId)).push(Fe);
  const m =
      e.reportingDate ?? (t.dataDate && Number.isFinite(parseDateTime(t.dataDate)) ? parseDateTime(t.dataDate) : NaN),
    w = r
      .flatMap((Fe) => [Fe.actualStart, Fe.actualFinish].map((kt) => (kt ? parseDateTime(kt) : NaN)))
      .filter((Fe) => Number.isFinite(Fe)),
    v = Number.isFinite(m)
      ? m
      : w.length
        ? Math.max(...w)
        : Math.min(...r.map((Fe) => parseDateTime(Fe.start)).filter((Fe) => Number.isFinite(Fe)));
  Number.isFinite(m) ||
    d.push("No data/status date in the file: the reporting date is the latest actual date in the plan.");
  let y = 0,
    x = 0,
    k = 0,
    j = 0;
  const S = [];
  for (const Fe of r) {
    const kt = f.get(Fe.id),
      on = A.get(Fe.id),
      ln = gr(kt?.budgetHours) ?? (on && on.hours > 0 ? on.hours : null),
      os = gr(kt?.budgetCost) ?? (on && on.cost > 0 ? on.cost : null);
    (os != null && y++, ln != null && x++, ((Fe.durationHours || 0) > 0 || Fe.milestone) && k++);
    const Sn = n === "cost" ? os : n === "hours" ? ln : Fe.milestone ? 0 : Fe.durationHours || 0,
      bn = p.get(Fe.id),
      Gn = parseDateTime(bn ? bn.start : Fe.baselineStart || ""),
      Oe = parseDateTime(bn ? bn.finish : Fe.baselineFinish || ""),
      rs = Number.isFinite(Gn) && Number.isFinite(Oe);
    rs && j++;
    const Kn = physicalPercent(Fe),
      Ss = {
        id: Fe.id,
        name: Fe.name,
        wbsId: Fe.wbsId,
        bac: Sn,
        pv: 0,
        ev: 0,
        ac: null,
        earnedPct: null,
        rule: kt?.rule || "schedule",
        plannedStart: rs ? Gn : parseDateTime(Fe.start),
        plannedFinish: rs ? Oe : parseDateTime(Fe.finish),
        start: parseDateTime(Fe.start),
        finish: parseDateTime(Fe.finish),
        actualStart: Fe.actualStart ? parseDateTime(Fe.actualStart) : null,
        actualFinish: Fe.actualFinish ? parseDateTime(Fe.actualFinish) : null,
        status: Kn,
        pvSpread: rs ? "baseline" : Number.isFinite(parseDateTime(Fe.start)) ? "current" : "none",
        evSpread: "none",
        acSpread: "none",
        notes: [],
      };
    S.push(Ss);
  }
  const N = S.flatMap((Fe) => [
      Fe.plannedStart,
      Fe.plannedFinish,
      Fe.start,
      Fe.finish,
      Fe.actualStart ?? NaN,
      Fe.actualFinish ?? NaN,
    ]).filter((Fe) => Number.isFinite(Fe)),
    D = op(Math.min(...N, v)) - 7 * Ha,
    T = op(Math.max(...N, v)) + 14 * Ha,
    I = Math.max(2, Math.min(2e4, Math.round((T - D) / Ha) + 1)),
    M = new Float64Array(I),
    z = new Float64Array(I),
    U = new Float64Array(I),
    O = new Float64Array(I),
    re = new Float64Array(I),
    oe = new Float64Array(I);
  let ie = false,
    J = false,
    P = 0,
    Y = 0,
    W = 0,
    L = 0,
    V = 0,
    _ = 0,
    q = 0,
    $ = 0,
    ee = 0;
  const te = (Fe) => Math.max(0, Math.min(I - 1, Math.floor((op(Fe) - D) / Ha))),
    G = te(v);
  for (const Fe of S) {
    const kt = r.find(($n) => $n.id === Fe.id),
      on = c(kt.calendarId),
      ln = f.get(kt.id),
      os = A.get(kt.id);
    if (Fe.bac == null) {
      Fe.notes.push(`no ${n} budget`);
      continue;
    }
    (Fe.pvSpread !== "none" && Yd(on, Fe.plannedStart, Fe.plannedFinish, Fe.bac, D, M), (Fe.pv = ow(Fe, on, v)));
    const Sn =
        Fe.pvSpread === "none"
          ? null
          : Fe.bac > 0
            ? (100 * Fe.pv) / Fe.bac
            : (() => {
                const $n = on.hoursBetween(Fe.plannedStart, Fe.plannedFinish);
                return $n <= 0
                  ? v >= Fe.plannedFinish
                    ? 100
                    : 0
                  : Math.max(
                      0,
                      Math.min(100, (100 * on.hoursBetween(Fe.plannedStart, Math.min(v, Fe.plannedFinish))) / $n),
                    );
              })(),
      bn = earnedPercent(kt, ln, Sn);
    ((Fe.rule = bn.rule),
      bn.note && Fe.notes.push(bn.note),
      (Fe.earnedPct = bn.pct),
      (Fe.ev = bn.pct == null ? 0 : (Fe.bac * bn.pct) / 100));
    const Gn = (g.get(kt.id) || []).filter(($n) => {
        const sn = parseDateTime($n.date);
        return Number.isFinite(sn) && sn <= v;
      }),
      Oe = Gn.filter(($n) => gr($n.earnedHours) != null),
      rs = n === "duration" ? [] : Gn.filter(($n) => gr(n === "cost" ? $n.actualCost : $n.actualHours) != null);
    if (n !== "cost" && Oe.length && Fe.bac > 0) {
      const $n = gr(ln?.budgetHours) ?? (os && os.hours > 0 ? os.hours : null),
        sn = n === "hours" ? 1 : $n && $n > 0 ? Fe.bac / $n : null;
      if (sn != null) {
        for (const Si of Oe) {
          const Bs = parseDateTime(Si.date);
          !Number.isFinite(Bs) || Bs > v || (z[te(Bs)] += gr(Si.earnedHours) * sn);
        }
        ((Fe.evSpread = "ledger"), P++, (ie = true), (_ += Fe.ev));
      }
    }
    if (Fe.evSpread !== "ledger" && Fe.ev > 0) {
      const $n = Fe.actualStart ?? Fe.start,
        sn = Fe.status === 2 ? (Fe.actualFinish ?? Fe.finish) : v;
      Number.isFinite($n) &&
        Number.isFinite(sn) &&
        (Yd(on, $n, Math.min(sn, v), Fe.ev, D, z), (Fe.evSpread = "actuals"), Y++, (ie = true), (q += Fe.ev));
    }
    const Kn = rs.reduce(($n, sn) => $n + (gr(n === "cost" ? sn.actualCost : sn.actualHours) || 0), 0),
      Ss = os ? (n === "cost" ? os.actualCost : os.actualHours) : null,
      Wn = gr(n === "cost" ? ln?.actualCost : ln?.actualHours);
    if (n === "duration") {
      if (Fe.status > 0) {
        const $n = Fe.actualStart ?? Fe.start,
          sn = Fe.status === 2 ? (Fe.actualFinish ?? Fe.finish) : v;
        if (Number.isFinite($n) && Number.isFinite(sn)) {
          const Si = Math.max(0, on.hoursBetween($n, Math.min(sn, v)));
          ((Fe.ac = Si), Si > 0 && Yd(on, $n, Math.min(sn, v), Si, D, U), (Fe.acSpread = "actuals"), L++, (J = true));
        }
      }
    } else if (rs.length) {
      Fe.ac = Kn;
      for (const $n of rs) U[te(parseDateTime($n.date))] += gr(n === "cost" ? $n.actualCost : $n.actualHours) || 0;
      ((Fe.acSpread = "ledger"), W++, (J = true), ($ += Fe.ac));
    } else if (Wn != null || (Ss != null && Ss > 0)) {
      Fe.ac = Wn ?? Ss;
      const $n = Fe.actualStart ?? Fe.start,
        sn = Fe.status === 2 ? (Fe.actualFinish ?? Fe.finish) : v;
      Number.isFinite($n) &&
        Number.isFinite(sn) &&
        Fe.ac &&
        (Yd(on, $n, Math.min(sn, v), Fe.ac, D, U),
        (Fe.acSpread = "actuals"),
        L++,
        Wn == null && V++,
        (J = true),
        (ee += Fe.ac));
    }
    const ia = Math.max(0, Fe.bac - Fe.ev);
    if (ia > 0 && Fe.status !== 2) {
      const $n = Math.max(v, Number.isFinite(Fe.start) ? Fe.start : v),
        sn = Number.isFinite(Fe.finish) ? Math.max(Fe.finish, $n) : $n;
      Yd(on, $n, sn, ia, D, O);
    }
    const rn = parseDateTime(kt.lateStart || ""),
      ls = parseDateTime(kt.lateFinish || "");
    (Yd(on, Fe.start, Fe.finish, Fe.bac, D, re),
      Number.isFinite(rn) && Number.isFinite(ls)
        ? Yd(on, rn, ls, Fe.bac, D, oe)
        : Yd(on, Fe.start, Fe.finish, Fe.bac, D, oe),
      Fe.status === 1 &&
        Fe.acSpread === "none" &&
        n !== "duration" &&
        u.push({
          code: "no-actuals",
          severity: "warning",
          message: `${kt.id} is in progress but has no recorded ${n === "cost" ? "cost" : "hours"}`,
          activityId: kt.id,
        }),
      Fe.ac != null &&
        Fe.ac > 0 &&
        Fe.ev === 0 &&
        Fe.status !== 2 &&
        u.push({
          code: "hours-no-progress",
          severity: "warning",
          message: `${kt.id} has ${n === "cost" ? "cost" : "hours"} booked but no accomplishment recorded`,
          activityId: kt.id,
        }),
      Fe.ev > 0 &&
        Fe.status === 0 &&
        u.push({
          code: "progress-not-started",
          severity: "warning",
          message: `${kt.id} earns value but has no actual start`,
          activityId: kt.id,
        }),
      Fe.status === 2 &&
        Fe.earnedPct != null &&
        Fe.earnedPct < 100 &&
        u.push({
          code: "complete-not-earned",
          severity: "info",
          message: `${kt.id} is complete but its earning rule gives ${Math.round(Fe.earnedPct)} %`,
          activityId: kt.id,
        }));
  }
  const Z = new Set(r.map((Fe) => Fe.id)),
    le = new Set();
  let ye = 0,
    ae = 0,
    we = 0;
  for (const Fe of e.ledger || []) {
    Z.has(Fe.activityId) || ye++;
    const kt = parseDateTime(Fe.date);
    Number.isFinite(kt) && kt > v && ae++;
    const on = `${Fe.activityId}|${Fe.date}|${Fe.trade || ""}|${Fe.crew || ""}|${Fe.contractor || ""}`;
    (le.has(on) && we++, le.add(on));
  }
  (ye &&
    u.push({
      code: "ledger-unmatched",
      severity: "warning",
      message: `${ye} ledger records refer to activity IDs that are not in the programme`,
      count: ye,
    }),
    ae &&
      u.push({
        code: "ledger-future",
        severity: "warning",
        message: `${ae} ledger records are dated after the reporting date and were excluded`,
        count: ae,
      }),
    we &&
      u.push({
        code: "ledger-duplicate",
        severity: "warning",
        message: `${we} ledger records duplicate an activity/date/trade/crew key (both were counted — reconcile upstream)`,
        count: we,
      }));
  const xe = (Fe) => {
      const kt = new Float64Array(I);
      let on = 0;
      for (let ln = 0; ln < I; ln++) ((on += Fe[ln]), (kt[ln] = on));
      return kt;
    },
    Je = xe(M),
    $e = xe(z),
    X = xe(U),
    He = xe(re),
    tt = xe(oe),
    je = xe(O),
    Ae = S.reduce((Fe, kt) => Fe + (kt.bac ?? 0), 0),
    Ie = new Map();
  for (const Fe of r) Ie.has(Fe.id) || Ie.set(Fe.id, c(Fe.calendarId));
  const de = (Fe) => {
      let kt = 0;
      for (const on of S) on.bac != null && (kt += ow(on, Ie.get(on.id), Fe));
      return kt;
    },
    ze = de(v),
    Pe = S.reduce((Fe, kt) => Fe + kt.ev, 0),
    ge = J ? S.reduce((Fe, kt) => Fe + (kt.ac ?? 0), 0) : null,
    nt = ge != null && ge > 0 ? Pe / ge : null,
    $t = ze > 0 ? Pe / ze : null,
    Et = (() => {
      const Fe = Math.max(0, Ae - Pe);
      return o === "cpi" && nt ? Fe / nt : o === "cpi_spi" && nt && $t ? Fe / (nt * $t) : Fe;
    })(),
    Gt = ge != null ? ge + Et : null,
    De = Math.min(...S.map((Fe) => Fe.plannedStart).filter((Fe) => Number.isFinite(Fe))),
    Ge = Math.max(...S.map((Fe) => Fe.plannedFinish).filter((Fe) => Number.isFinite(Fe)));
  let Pt = null;
  if (Ae > 0 && Pe > 0 && Number.isFinite(De) && Number.isFinite(Ge))
    if (Pe >= de(Ge) - 1e-9) Pt = Ge;
    else {
      let Fe = De,
        kt = Ge;
      for (let on = 0; on < 48; on++) {
        const ln = (Fe + kt) / 2;
        de(ln) < Pe ? (Fe = ln) : (kt = ln);
      }
      Pt = kt;
    }
  const yt = (v - De) / Ha,
    Te = (Ge - De) / Ha,
    at = Pt != null ? (Pt - De) / Ha : null,
    qe = at != null && yt > 0 ? at / yt : null,
    St = Math.max(...S.map((Fe) => Fe.finish).filter((Fe) => Number.isFinite(Fe))),
    vt = S.filter((Fe) => Fe.bac != null).length,
    nn = {
      basis: n,
      unit: n === "cost" ? t.currency || "" : "h",
      reportingDate: v,
      bac: Ae,
      pv: ze,
      ev: Pe,
      ac: ge,
      cv: ge != null ? Pe - ge : null,
      sv: Pe - ze,
      cpi: nt,
      spi: $t,
      etc: Et,
      eac: Gt,
      vac: Gt != null ? Ae - Gt : null,
      tcpiBac: ge != null && Ae - ge > 0 ? (Ae - Pe) / (Ae - ge) : null,
      tcpiEac: Gt != null && ge != null && Gt - ge > 0 ? (Ae - Pe) / (Gt - ge) : null,
      pctEarned: Ae > 0 ? (100 * Pe) / Ae : 0,
      pctPlanned: Ae > 0 ? (100 * ze) / Ae : 0,
      pctSpent: ge != null && Ae > 0 ? (100 * ge) / Ae : null,
      es: Pt,
      at: yt,
      svT: at != null ? at - yt : null,
      spiT: qe,
      ieacT: qe && qe > 0 ? Te / qe : null,
      plannedDuration: Te,
      plannedFinish: Ge,
      forecastFinish: Number.isFinite(St) ? St : null,
      covered: vt,
      total: S.length,
      coverage: S.length ? vt / S.length : 0,
      evRecordedShare: _ + q > 0 ? _ / (_ + q) : P ? 1 : 0,
      acRecordedShare: $ + ee > 0 ? $ / ($ + ee) : W ? 1 : 0,
      pctCompleteDuration: (() => {
        let Fe = 0,
          kt = 0;
        for (const on of r)
          ((Fe += on.durationHours || 0), (kt += ((on.durationHours || 0) * (on.percentComplete || 0)) / 100));
        return Fe ? (100 * kt) / Fe : 0;
      })(),
      countComplete: S.filter((Fe) => Fe.status === 2).length,
      countInProgress: S.filter((Fe) => Fe.status === 1).length,
      countNotStarted: S.filter((Fe) => Fe.status === 0).length,
      evSource:
        P && Y
          ? `period ledger (${P}) + reconstructed from actual dates (${Y})`
          : P
            ? "period ledger"
            : Y
              ? "reconstructed from actual dates and current % complete"
              : "none",
      acSource:
        n === "duration"
          ? J
            ? "working time elapsed since actual start (duration basis)"
            : "none"
          : W && L
            ? `period ledger (${W}) + reconstructed (${L})`
            : W
              ? "period ledger"
              : L
                ? V
                  ? "schedule assignments, reconstructed over actual dates"
                  : "imported actuals, reconstructed over actual dates"
                : "none",
      pvSource:
        j === S.length
          ? e.baseline
            ? "baseline programme dates"
            : "baseline dates in the file"
          : j
            ? `baseline dates for ${j} activities, current dates for the rest`
            : "current dates (no baseline supplied)",
    };
  (j ||
    d.push(
      "No baseline: planned value is spread over the current dates, so schedule variance measures slippage inside this update only. Load a baseline programme for a true PV.",
    ),
    n === "duration" &&
      d.push(
        "Duration-weighted basis: every activity is weighted by its original duration (hours) and 'actual' is the working time elapsed since its actual start. This measures schedule accomplishment and duration overrun, not labour or cost. Load budgets (data pack) or assignments for hours/cost EVM.",
      ),
    J ||
      d.push(
        n === "duration"
          ? "No activity has started: duration performance is unavailable."
          : `No actual ${n === "cost" ? "costs" : "hours"} recorded: AC, CPI, EAC and TCPI are unavailable (not zero).`,
      ),
    Y &&
      !P &&
      d.push(
        "The EV curve before the reporting date is reconstructed from actual dates (uniform over working time); import a period ledger for recorded accomplishment by period.",
      ));
  const Qe = [],
    Nt = (Fe) => {
      const kt = new Date(D + Fe * Ha);
      if (i === "day") return kt.toISOString().slice(0, 10);
      if (i === "month") return kt.toISOString().slice(0, 7);
      const on = kt.getUTCDay();
      return new Date(kt.getTime() - ((on + 6) % 7) * Ha).toISOString().slice(0, 10);
    };
  let Mt = "",
    xt = null,
    ht = 0,
    Kt = 0,
    Dn = 0,
    pn = 0;
  const In = Math.min(I - 1, Math.max(G, te(Math.max(T - 14 * Ha, St || 0))) + 1);
  for (let Fe = 0; Fe <= In; Fe++) {
    const kt = Nt(Fe),
      on = Fe <= G ? X[Fe] : X[G] + (je[Fe] - je[G]);
    (kt !== Mt &&
      (xt &&
        ((xt.pvP = xt.pv - ht),
        (xt.evP = xt.ev - Kt),
        (xt.acP = xt.ac - Dn),
        (xt.eacP = xt.eac - pn),
        (ht = xt.pv),
        (Kt = xt.ev),
        (Dn = xt.ac),
        (pn = xt.eac)),
      (Mt = kt),
      (xt = {
        t: D + Fe * Ha,
        label: kt,
        pv: 0,
        ev: 0,
        ac: 0,
        eac: 0,
        early: 0,
        late: 0,
        pvP: 0,
        evP: 0,
        acP: 0,
        eacP: 0,
        hasEv: false,
        hasAc: false,
      }),
      Qe.push(xt)),
      (xt.pv = Je[Fe]),
      (xt.ev = Fe <= G ? $e[Fe] : $e[G]),
      (xt.ac = Fe <= G ? X[Fe] : X[G]),
      (xt.eac = on),
      (xt.early = He[Fe]),
      (xt.late = tt[Fe]),
      (xt.hasEv = ie && Fe <= G),
      (xt.hasAc = J && Fe <= G));
  }
  return (
    xt && ((xt.pvP = xt.pv - ht), (xt.evP = xt.ev - Kt), (xt.acP = xt.ac - Dn), (xt.eacP = xt.eac - pn)),
    {
      options: {
        basis: n,
        period: i,
        etcMethod: o,
        reportingDate: v,
      },
      activities: S,
      metrics: nn,
      series: Qe,
      dailyIndex: {
        t0: D,
        days: I,
      },
      coverage: {
        cost: y,
        hours: x,
        duration: k,
        total: S.length,
        baselineDated: j,
        ledgerActivities: g.size,
        ledgerRecords: (e.ledger || []).length,
        assignments: (t.assignments || []).length,
      },
      exceptions: u,
      notes: d,
    }
  );
}
function NN(t, e, n = (i) => i) {
  const i = new Map();
  for (const o of t) {
    const r = e(o) || "Unassigned",
      c =
        i.get(r) ||
        i
          .set(r, {
            key: r,
            label: n(r),
            n: 0,
            bac: 0,
            pv: 0,
            ev: 0,
            ac: null,
            covered: 0,
            complete: 0,
            inProgress: 0,
            cpi: null,
            spi: null,
            pctEarned: null,
            pctPlanned: null,
            cv: null,
            sv: 0,
            ids: [],
          })
          .get(r);
    (c.n++,
      c.ids.push(o.id),
      o.status === 2 ? c.complete++ : o.status === 1 && c.inProgress++,
      o.bac != null &&
        (c.covered++, (c.bac += o.bac), (c.pv += o.pv), (c.ev += o.ev), o.ac != null && (c.ac = (c.ac ?? 0) + o.ac)));
  }
  for (const o of i.values())
    ((o.cpi = o.ac != null && o.ac > 0 ? o.ev / o.ac : null),
      (o.spi = o.pv > 0 ? o.ev / o.pv : null),
      (o.pctEarned = o.bac > 0 ? (100 * o.ev) / o.bac : null),
      (o.pctPlanned = o.bac > 0 ? (100 * o.pv) / o.bac : null),
      (o.cv = o.ac != null ? o.ev - o.ac : null),
      (o.sv = o.ev - o.pv));
  return [...i.values()].sort((o, r) => r.bac - o.bac);
}
function ow(t, e, n) {
  if (t.bac == null || t.pvSpread === "none") return 0;
  const i = e.hoursBetween(t.plannedStart, t.plannedFinish);
  return i <= 0
    ? n >= t.plannedFinish
      ? t.bac
      : 0
    : (t.bac * Math.max(0, Math.min(i, e.hoursBetween(t.plannedStart, Math.min(n, t.plannedFinish))))) / i;
}
function mm(t, e, n = 4) {
  const i = t.metrics,
    o = Math.max(0, i.bac - i.ev),
    r = Math.max(0, (e - i.reportingDate) / (7 * Ha)),
    c = r > 0 ? o / r : null,
    d = i.reportingDate,
    u = d - n * 7 * Ha,
    f = t.series.filter((m) => m.t <= d),
    A = f.filter((m) => m.t <= u).slice(-1)[0],
    p = f.slice(-1)[0],
    g = A && p && p.t > A.t ? (p.ev - A.ev) / ((p.t - A.t) / (7 * Ha)) : null;
  return {
    remaining: o,
    weeksLeft: r,
    requiredPerWeek: c,
    demonstratedPerWeek: g,
    ratio: c != null && g ? c / g : null,
    windowWeeks: n,
    unit: i.unit,
  };
}
export { computeEvm, NN, mm };
