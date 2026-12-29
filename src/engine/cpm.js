import { parseDateTime } from "../core/xml-and-dates.js";
import { constraintCode } from "../core/verify.js";
const DAY_MS = 864e5,
  EPOCH_1990 = Date.UTC(1990, 0, 1),
  pb = {
    1: [],
    2: [
      [480, 720],
      [780, 1020],
    ],
    3: [
      [480, 720],
      [780, 1020],
    ],
    4: [
      [480, 720],
      [780, 1020],
    ],
    5: [
      [480, 720],
      [780, 1020],
    ],
    6: [
      [480, 720],
      [780, 1020],
    ],
    7: [],
  },
  mb = [];
function mergeRanges(t) {
  const e = t
      .filter((i) => i[1] > i[0])
      .map((i) => [i[0], i[1]])
      .sort((i, o) => i[0] - o[0]),
    n = [];
  for (const i of e) {
    const o = n[n.length - 1];
    o && i[0] <= o[1] ? (o[1] = Math.max(o[1], i[1])) : n.push(i);
  }
  return n;
}
class WorkCalendar {
  id;
  name;
  pattern;
  special = new Map();
  lo = 0;
  hi = 0;
  cum = [];
  ranges = [];
  hoursPerDay;
  constructor(e, n) {
    ((this.id = e?.id || "default"), (this.name = e?.name || "Standard"));
    const i = {};
    for (let c = 1; c <= 7; c++) i[c] = mergeRanges(e?.weekPattern?.[c] || (e?.weekPattern ? [] : pb[c]));
    if (!e?.weekPattern || Object.values(i).every((c) => c.length === 0)) for (let c = 1; c <= 7; c++) i[c] = pb[c];
    this.pattern = i;
    for (const c of e?.workingExceptions || [])
      c.date && this.special.set(c.date.slice(0, 10), mergeRanges(c.intervals || []));
    for (const c of e?.exceptionDates || []) this.special.has(c.slice(0, 10)) || this.special.set(c.slice(0, 10), mb);
    const o = Object.values(i)
      .map((c) => c.reduce((d, u) => d + (u[1] - u[0]), 0) / 60)
      .filter((c) => c > 0);
    this.hoursPerDay =
      e?.hoursPerDay && e.hoursPerDay > 0
        ? e.hoursPerDay
        : o.length
          ? o.sort((c, d) => c - d)[Math.floor(o.length / 2)]
          : 8;
    const r = Math.floor((n - EPOCH_1990) / DAY_MS);
    ((this.lo = r - 400), (this.hi = this.lo), (this.cum = [0]), this.extendTo(r + 2e3));
  }
  rangesFor(e) {
    const n = new Date(EPOCH_1990 + e * DAY_MS).toISOString().slice(0, 10),
      i = this.special.get(n);
    return i || this.pattern[new Date(EPOCH_1990 + e * DAY_MS).getUTCDay() + 1] || mb;
  }
  extendTo(e) {
    for (; this.hi <= e + 1;) {
      const n = this.rangesFor(this.hi);
      this.ranges.push(n);
      const i = this.cum[this.cum.length - 1];
      if ((this.cum.push(i + n.reduce((o, r) => o + (r[1] - r[0]), 0)), this.hi++, this.hi - this.lo > 4e5))
        throw new Error(`calendar '${this.name}' has no working time`);
    }
  }
  extendBefore(e) {
    if (e >= this.lo) return;
    const n = this.lo - e + 400,
      i = [];
    let o = 0;
    for (let c = this.lo - n; c < this.lo; c++) {
      const d = this.rangesFor(c);
      (i.push(d), (o += d.reduce((u, f) => u + (f[1] - f[0]), 0)));
    }
    const r = [0];
    for (const c of i) r.push(r[r.length - 1] + c.reduce((d, u) => d + (u[1] - u[0]), 0));
    ((this.ranges = i.concat(this.ranges)),
      (this.cum = r.map((c) => c - o + this.cum[0]).concat(this.cum.slice(1))),
      (this.lo -= n));
  }
  ensureDay(e) {
    (e < this.lo && this.extendBefore(e), e + 1 >= this.hi && this.extendTo(e));
  }
  day(e) {
    const n = Math.floor((e - EPOCH_1990) / DAY_MS);
    return (this.ensureDay(n), n);
  }
  rangesAt(e) {
    return (this.ensureDay(e), this.ranges[e - this.lo]);
  }
  toWork(e) {
    const n = this.day(e),
      i = (e - (EPOCH_1990 + n * DAY_MS)) / 6e4;
    let o = this.cum[n - this.lo];
    for (const [r, c] of this.ranges[n - this.lo]) o += Math.max(0, Math.min(c, i) - r);
    return o;
  }
  fromWork(e, n) {
    for (; this.cum[this.cum.length - 1] <= e;) this.extendTo(this.hi + 1e3);
    for (; this.cum[0] > e || (n === "end" && this.cum[0] >= e);) this.extendBefore(this.lo - 1e3);
    let i = 0,
      o = this.cum.length - 1;
    for (; i < o;) {
      const f = (i + o + 1) >> 1;
      (n === "end" ? this.cum[f] < e : this.cum[f] <= e) ? (i = f) : (o = f - 1);
    }
    const r = i,
      c = EPOCH_1990 + (this.lo + r) * DAY_MS,
      d = this.ranges[r];
    let u = e - this.cum[r];
    for (let f = 0; f < d.length; f++) {
      const [A, p] = d[f],
        g = p - A;
      if (u < g - 1e-9) return c + (A + u) * 6e4;
      if (Math.abs(u - g) <= 1e-9)
        return n === "end"
          ? c + p * 6e4
          : f + 1 < d.length
            ? c + d[f + 1][0] * 6e4
            : this.nextStartAfterDay(this.lo + r);
      u -= g;
    }
    return n === "end" ? this.prevEndBeforeDay(this.lo + r + 1) : this.nextStartAfterDay(this.lo + r);
  }
  nextStartAfterDay(e) {
    for (let n = e + 1; n < e + 4e5; n++) {
      const i = this.rangesAt(n);
      if (i.length) return EPOCH_1990 + n * DAY_MS + i[0][0] * 6e4;
    }
    throw new Error(`calendar '${this.name}' has no working time`);
  }
  prevEndBeforeDay(e) {
    for (let n = e - 1; n > e - 4e5; n--) {
      const i = this.rangesAt(n);
      if (i.length) return EPOCH_1990 + n * DAY_MS + i[i.length - 1][1] * 6e4;
    }
    throw new Error(`calendar '${this.name}' has no working time`);
  }
  addHours(e, n) {
    const i = Math.round(n * 60 * 1e6) / 1e6;
    return i === 0 ? e : i > 0 ? this.fromWork(this.toWork(e) + i, "end") : this.fromWork(this.toWork(e) + i, "start");
  }
  subHours(e, n) {
    return this.addHours(e, -n);
  }
  hoursBetween(e, n) {
    return Math.round(((this.toWork(n) - this.toWork(e)) / 60) * 1e6) / 1e6;
  }
  isWorkingInstant(e) {
    const n = this.day(e),
      i = (e - (EPOCH_1990 + n * DAY_MS)) / 6e4;
    return this.ranges[n - this.lo].some(([o, r]) => o <= i && i < r);
  }
  nextWorkStart(e) {
    return this.isWorkingInstant(e) ? e : this.fromWork(this.toWork(e), "start");
  }
  prevWorkEnd(e) {
    const n = this.day(e),
      i = (e - (EPOCH_1990 + n * DAY_MS)) / 6e4;
    return this.ranges[n - this.lo].some(([o, r]) => o < i && i <= r) ? e : this.fromWork(this.toWork(e), "end");
  }
  worksOn(e) {
    return this.rangesAt(Math.floor((e - EPOCH_1990) / DAY_MS)).length > 0;
  }
}
const hS =
    /\b(complete|completion|finish|finished|end|handover|hand-over|hand over|close-?out|closed|achieved|accepted|delivered|energi[sz]|ready for)\b/i,
  fS = /\b(start|commence|kick-?off|mobili[sz]|award|notice to proceed|ntp)\b/i,
  pS = {
    FS: 0,
    SS: 1,
    FF: 2,
    SF: 3,
  };
class ScheduleModel {
  constructor(e, n = {}) {
    this.schedule = e;
    this.p6 = e.sourceKind === "xer" || e.sourceKind === "pmxml";
    const so = e.p6Sched || {};
    this.lagMode = this.p6
      ? {
          rcal_Successor: "s",
          rcal_24Hour: "24",
          rcal_ProjDefault: "p",
        }[so.sched_calendar_on_relationship_lag || e.lagCalendar] || "d"
      : "s";
    this.override = so.sched_progress_override === "Y" && so.sched_retained_logic !== "Y";
    this.floatType = so.sched_float_type || "FT_FF";
    this.mustFinish =
      this.p6 && e.p6Proj && e.p6Proj.plan_end_date ? parseDateTime(e.p6Proj.plan_end_date.replace(" ", "T")) : NaN;
    const i = e.activities.filter((g) => !g.summary && g.activityType !== "WBS Summary" && !g.inactive),
      o = i.map((g) => parseDateTime(g.start)).filter((g) => Number.isFinite(g)),
      r = o.length ? Math.min(...o) : Date.now(),
      c = e.calendars.find((g) => g.isDefault) || e.calendars[0];
    this.defaultCal = new WorkCalendar(c, r);
    const d = (g) => {
      const m = e.calendars.find((v) => v.id === g);
      if (!m) return this.defaultCal;
      let w = this.calendars.get(m.id);
      return (w || ((w = new WorkCalendar(m, r)), this.calendars.set(m.id, w)), w);
    };
    c && this.calendars.set(c.id, this.defaultCal);
    const u = [];
    i.forEach((g, m) => {
      const w = parseDateTime(g.start),
        v = parseDateTime(g.finish),
        y = g.actualStart ? parseDateTime(g.actualStart) : NaN,
        x = g.actualFinish ? parseDateTime(g.actualFinish) : NaN;
      (Number.isFinite(y) && u.push(y), Number.isFinite(x) && u.push(x));
      const k = Number.isFinite(x) || (g.percentComplete || 0) >= 100,
        j = !k && (Number.isFinite(y) || (g.percentComplete || 0) > 0),
        S = Math.max(0, g.durationHours || 0),
        N = k
          ? 0
          : j
            ? Math.max(0, g.remainingHours != null ? g.remainingHours : S * (1 - (g.percentComplete || 0) / 100))
            : S,
        D = constraintCode(g.constraintType),
        T = g.constraintDate ? parseDateTime(g.constraintDate) : NaN;
      let I = "";
      (S === 0 &&
        (g.activityType === "Finish Milestone" || (!this.p6 && hS.test(g.name))
          ? (I = "finish")
          : g.activityType === "Start Milestone" && (this.p6 || fS.test(g.name))
            ? (I = "start")
            : (I = "pending")),
        this.nodes.push({
          i: m,
          id: g.id,
          name: g.name,
          cal: d(g.calendarId),
          dur: S,
          rem: N,
          status: k ? 2 : j ? 1 : 0,
          start: Number.isFinite(w) ? w : NaN,
          finish: Number.isFinite(v) ? v : NaN,
          actualStart: Number.isFinite(y) ? y : null,
          actualFinish: Number.isFinite(x) ? x : null,
          ctype: D,
          mand: /MAND|Mandatory/i.test(String(g.constraintType)) || g.constraintType === "CS_MANDSTART",
          c2: g.secondaryConstraintType ? constraintCode(g.secondaryConstraintType) : 0,
          d2:
            g.secondaryConstraintDate && Number.isFinite(parseDateTime(g.secondaryConstraintDate))
              ? parseDateTime(g.secondaryConstraintDate)
              : null,
          resume: g.p6 && g.p6.resume_date ? parseDateTime(g.p6.resume_date.replace(" ", "T")) : NaN,
          loe: g.activityType === "Level of Effort",
          cdate: Number.isFinite(T) ? T : null,
          deadline: g.deadline && Number.isFinite(parseDateTime(g.deadline)) ? parseDateTime(g.deadline) : null,
          milestone: I,
          manual: !!g.manual,
          preds: [],
          succs: [],
          storedFloat: g.totalFloatHours != null ? g.totalFloatHours : null,
          critical: g.critical == null ? null : !!g.critical,
        }),
        this.byId.set(g.id, m));
    });
    for (const g of e.relationships) {
      const m = this.byId.get(g.predecessorId),
        w = this.byId.get(g.successorId);
      if (m == null || w == null || m === w) continue;
      const v = pS[g.type] ?? 0,
        y = g.lagHours || 0;
      (this.nodes[w].preds.push({
        i: m,
        type: v,
        lag: y,
      }),
        this.nodes[m].succs.push({
          i: w,
          type: v,
          lag: y,
        }));
    }
    for (const g of this.nodes)
      g.milestone === "pending" &&
        (g.milestone =
          (g.preds.length && !g.succs.length) || (g.preds.length && g.preds.every((m) => m.type === 2))
            ? "finish"
            : "start");
    const f = this.nodes.map((g) => g.preds.length),
      A = this.nodes
        .filter((g, m) => f[m] === 0)
        .map((g) => g.i)
        .sort((g, m) => (this.nodes[g].start || 0) - (this.nodes[m].start || 0));
    for (; A.length;) {
      const g = A.shift();
      this.order.push(g);
      for (const m of this.nodes[g].succs) --f[m.i] === 0 && A.push(m.i);
    }
    if (this.order.length < this.nodes.length)
      for (const g of this.nodes) this.order.includes(g.i) || (this.cyclic.push(g.id), this.order.push(g.i));
    ((this.earliestStart = r),
      (this.projectStart =
        e.plannedStart && Number.isFinite(parseDateTime(e.plannedStart)) ? parseDateTime(e.plannedStart) : null));
    const p =
      n.dataDate ?? (e.dataDate && Number.isFinite(parseDateTime(e.dataDate)) ? parseDateTime(e.dataDate) : NaN);
    this.dataDate = Number.isFinite(p)
      ? p
      : u.length
        ? Math.max(...u)
        : this.projectStart != null
          ? Math.min(this.projectStart, r)
          : r;
  }
  schedule;
  nodes = [];
  order = [];
  cyclic = [];
  dataDate;
  projectStart;
  earliestStart;
  defaultCal;
  calendars = new Map();
  byId = new Map();
  lagCal(p, q) {
    return this.lagMode === "s"
      ? q.cal
      : this.lagMode === "d"
        ? p.cal
        : this.lagMode === "p"
          ? this.defaultCal
          : this.cal24 ||
            (this.cal24 = new WorkCalendar(
              {
                id: "24",
                name: "24",
                weekPattern: {
                  1: [[0, 1440]],
                  2: [[0, 1440]],
                  3: [[0, 1440]],
                  4: [[0, 1440]],
                  5: [[0, 1440]],
                  6: [[0, 1440]],
                  7: [[0, 1440]],
                },
              },
              this.earliestStart,
            ));
  }
  /* logical tie type: milestones have one end only */
  tie(p, q, t) {
    const a = p.milestone,
      b = q.milestone;
    if (a === "start") return b === "start" ? 1 : b === "finish" ? 3 : t === 2 ? 3 : t === 0 ? 1 : t;
    if (a === "finish") return b === "start" ? 0 : b === "finish" ? 2 : t === 3 ? 2 : t === 1 ? 0 : t;
    if (b === "start") return t === 3 ? 1 : t === 2 ? 0 : t;
    if (b === "finish") return t === 1 ? 3 : t === 0 ? 2 : t;
    return t;
  }
  /* date a tie gives its successor; lag already used up before the data date is not counted again */
  fwd(p, q, t, lag, base) {
    if (!lag) return base;
    const c = this.lagCal(p, q);
    let left = lag;
    const from = t === 1 || t === 3 ? p.actualStart : p.status === 2 ? p.actualFinish : null;
    if (from != null) {
      left = Math.max(0, lag - c.hoursBetween(from, this.dataDate));
      if (left === 0 || (q.status === 2 && t !== 1 && t !== 3)) return base;
    }
    return left > 0 ? c.addHours(base, left) : c.subHours(base, -left);
  }
  bwd(p, q, t, lag, d) {
    if (!lag) return d;
    const c = this.lagCal(p, q);
    if (p.status === 2) {
      if (lag <= 0 || t === 1 || t === 3 || p.actualFinish == null) return d;
      const left = Math.max(0, lag - Math.max(0, c.hoursBetween(p.actualFinish, this.dataDate)));
      return left ? c.subHours(d, left) : d;
    }
    if (t === 1 && lag > 0 && p.actualStart != null) {
      const left = Math.max(0, lag - Math.max(0, c.hoursBetween(p.actualStart, this.dataDate)));
      return left ? c.subHours(d, left) : d;
    }
    return lag >= 0 ? c.subHours(d, lag) : c.fromWork(c.toWork(d) - Math.round(lag * 60 * 1e6) / 1e6, "start");
  }
  solveP6(dur, O) {
    const N = this.nodes,
      n = N.length,
      dd = this.dataDate,
      rs = new Float64Array(n),
      re = new Float64Array(n),
      es = new Float64Array(n),
      ef = new Float64Array(n),
      rem = new Float64Array(n);
    const early = (c, d) => (c.isWorkingInstant(d - 6e4) ? d : c.nextWorkStart(d));
    const drv = O ? new Int32Array(n).fill(-1) : null;
    for (const i of (O && O.order) || this.order) {
      const q = N[i],
        c = q.cal,
        r = q.status === 2 ? 0 : Math.max(0, dur ? dur[i] : q.status === 1 ? q.rem : q.dur);
      rem[i] = r;
      if (q.loe) {
        rs[i] = re[i] = NaN;
        continue;
      }
      const done = q.status === 2,
        sub = (d) => (r ? c.subHours(d, r) : d);
      let start = -1 / 0,
        fin = -1 / 0,
        ds = -1,
        df = -1;
      for (const l of O && O.preds ? O.preds[i] : q.preds) {
        const p = N[l.i];
        if (p.loe) continue;
        const t = this.tie(p, q, l.type);
        if (this.override && q.status === 1 && (t === 0 || t === 1)) continue;
        if (this.override && p.status === 2) continue;
        const b = t === 0 || t === 2 ? re[l.i] : rs[l.i];
        if (!Number.isFinite(b)) continue;
        const d = this.fwd(p, q, t, l.lag, b);
        if (t === 0 || t === 1) d > start && ((start = d), (ds = l.i));
        else {
          const e = done ? d : early(c, d);
          e > fin && ((fin = e), (df = l.i));
        }
      }
      let e = Math.max(dd, start),
        ffd = false;
      if (fin > -1 / 0) {
        const k = sub(fin);
        if (k > start) {
          e = Math.max(dd, k);
          ffd = true;
        }
      }
      const e00 = e;
      let pin = null;
      if (q.status === 0)
        for (const [ty, d] of [
          [q.ctype, q.cdate],
          [q.c2, q.d2],
        ]) {
          if (d == null || !(ty === 2 || ty === 3 || ty === 4 || ty === 6)) continue;
          const st = ty === 2 || ty === 4;
          if ((st && q.milestone === "finish") || (!st && q.milestone === "start")) continue;
          let k = st ? d : sub(early(c, d));
          k = q.milestone === "finish" ? early(c, k) : c.nextWorkStart(k);
          if (q.mand && ty === q.ctype && ty < 4) pin = k;
          else if (k > e) {
            e = k;
            ffd = false;
          }
        }
      if (pin != null) {
        e = Math.max(pin, dd);
        ffd = false;
      }
      if (Number.isFinite(q.resume) && q.status === 1 && q.resume > e) e = q.resume;
      if (drv) {
        drv[i] = e > e00 || (e === dd && !(start >= dd || ffd)) ? -1 : ffd ? df : ds;
        const w = O.floor ? O.floor[i] : -1 / 0;
        if (w > e && q.status === 0) {
          e = w;
          drv[i] = -1;
          ffd = false;
        }
      }
      if (r === 0) {
        if (done) rs[i] = re[i] = e;
        else {
          const k = q.milestone === "finish" ? early(c, e) : c.nextWorkStart(e);
          rs[i] = k;
          re[i] = k;
        }
      } else {
        rs[i] = c.nextWorkStart(e);
        re[i] = c.addHours(rs[i], r);
      }
      if (ffd && re[i] < fin && !done && c.hoursBetween(re[i], fin) === 0) {
        re[i] = fin;
        r === 0 && q.milestone && (rs[i] = fin);
      }
    }
    if (O)
      return {
        rs,
        re,
        rem,
        drv,
      };
    let end = -1 / 0;
    for (let i = 0; i < n; i++) if (N[i].status !== 2 && re[i] > end) end = re[i];
    if (end === -1 / 0)
      for (let i = 0; i < n; i++) {
        const v = N[i].actualFinish;
        v > end && (end = v);
      }
    for (let i = 0; i < n; i++) {
      const q = N[i];
      if (q.loe) {
        let a = 1 / 0,
          b = -1 / 0;
        for (const l of q.preds) {
          const p = N[l.i],
            v = l.type === 0 ? re[l.i] : rs[l.i];
          (l.type === 0 || l.type === 1) && v < a && (a = p.status === 0 ? v : (p.actualStart ?? v));
          l.type === 2 && re[l.i] > b && (b = re[l.i]);
        }
        for (const l of q.succs) {
          const v = l.type === 2 ? re[l.i] : rs[l.i];
          v > b && (b = v);
        }
        rs[i] = Number.isFinite(a) ? a : q.start;
        re[i] = Number.isFinite(b) && b >= rs[i] ? b : Math.max(rs[i], q.finish || rs[i]);
      }
      es[i] = q.actualStart != null && q.status ? q.actualStart : q.status === 2 ? q.start : rs[i];
      ef[i] = q.status === 2 ? (q.actualFinish ?? q.finish) : re[i];
    }
    const lim = Number.isFinite(this.mustFinish) ? this.mustFinish : end,
      B = this.backP6(rs, re, rem, lim),
      tf = new Float64Array(n),
      ff = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const q = N[i];
      if (q.status === 2) {
        tf[i] = ff[i] = 0;
        B.ls[i] = es[i];
        B.lf[i] = ef[i];
        continue;
      }
      const b = q.cal.hoursBetween(re[i], B.lf[i]),
        a = this.floatType === "FT_FF" ? b : q.cal.hoursBetween(rs[i], B.ls[i]);
      tf[i] = this.floatType === "FT_FF" ? b : this.floatType === "FT_SF" ? a : Math.min(a, b);
      let v = 1 / 0;
      for (const l of q.succs) {
        const w = N[l.i];
        if (w.loe) continue;
        const t = l.type,
          d = this.fwd(q, w, t, l.lag, t === 0 || t === 2 ? re[i] : rs[i]),
          g = q.cal.hoursBetween(d, t === 0 || t === 1 ? rs[l.i] : re[l.i]);
        g < v && (v = g);
      }
      ff[i] = v === 1 / 0 ? q.cal.hoursBetween(re[i], end) : v;
    }
    return {
      es,
      ef,
      ls: B.ls,
      lf: B.lf,
      tf,
      ff,
      finish: end,
      rs,
      re,
      rem,
    };
  }
  backP6(rs, re, rem, lim, only, target) {
    const N = this.nodes,
      n = N.length,
      ls = new Float64Array(n).fill(NaN),
      lf = new Float64Array(n).fill(NaN);
    const late = (c, d) => (c.isWorkingInstant(d) ? d : c.prevWorkEnd(d));
    for (let k = this.order.length - 1; k >= 0; k--) {
      const i = this.order[k],
        q = N[i];
      if (only && !only[i]) continue;
      if (q.loe) {
        lf[i] = re[i];
        ls[i] = rs[i];
        continue;
      }
      const c = q.cal,
        r = rem[i],
        done = q.status === 2,
        add = (d) => (r ? c.addHours(d, r) : d);
      let e = only ? (i === target ? re[i] : 1 / 0) : lim,
        sl = 1 / 0;
      for (const l of q.succs) {
        const w = N[l.i];
        if ((only && !only[l.i]) || w.loe || (this.override && w.status)) continue;
        const t = this.tie(q, w, l.type),
          b = t === 2 || t === 3 ? lf[l.i] : ls[l.i];
        if (!Number.isFinite(b)) continue;
        let d = this.bwd(q, w, t, l.lag, b);
        if (t === 0 || t === 2) d < e && (e = d);
        else {
          d = done ? d : late(c, d);
          d < sl && (sl = d);
        }
      }
      if (sl < 1 / 0) {
        const d = add(sl);
        d < e && (e = d);
      }
      if (!done && !only) {
        let pin = null;
        for (const [ty, d] of [
          [q.ctype, q.cdate],
          [q.c2, q.d2],
        ]) {
          if (d == null || !(ty === 2 || ty === 3 || ty === 5 || ty === 7)) continue;
          const st = ty === 2 || ty === 5;
          if ((st && (q.milestone === "finish" || q.status)) || (!st && q.milestone === "start")) continue;
          const v = st ? add(late(c, d)) : d;
          if (q.mand && ty === q.ctype && ty < 4 && q.status === 0) pin = Math.min(v, lim);
          else v < e && (e = v);
        }
        pin != null && (e = pin);
      }
      if (!Number.isFinite(e)) continue;
      if (!done) e = q.milestone === "start" ? late(c, e) : c.prevWorkEnd(e);
      lf[i] = e;
      ls[i] = r ? c.subHours(e, r) : e;
      if (!done && ls[i] > sl && c.hoursBetween(sl, ls[i]) === 0) ls[i] = sl;
    }
    return {
      ls,
      lf,
    };
  }
  solve(e = "data_date", n, O) {
    if (this.p6) return this.solveP6(n, O);
    const drv = O ? new Int32Array(this.nodes.length).fill(-1) : null;
    const i = this.nodes.length,
      o = new Float64Array(i),
      r = new Float64Array(i),
      c = new Float64Array(i),
      d = new Float64Array(i),
      u = new Float64Array(i),
      f = new Float64Array(i),
      A = this.dataDate,
      p = (m) => (n ? n[m.i] : m.status === 1 ? m.rem : m.dur);
    for (const m of (O && O.order) || this.order) {
      const w = this.nodes[m],
        v = w.cal;
      if (w.status === 2) {
        ((o[m] = w.actualStart ?? w.start), (r[m] = w.actualFinish ?? w.finish));
        continue;
      }
      if (w.manual && Number.isFinite(w.start) && Number.isFinite(w.finish) && (!n || O)) {
        ((o[m] = w.start), (r[m] = w.finish));
        continue;
      }
      if (w.status === 1) {
        const k = w.actualStart ?? w.start;
        let j = Math.max(k, A);
        e === "project_start" && (j = k > A ? k : A);
        const S = Math.max(0, p(w));
        ((o[m] = k), (r[m] = S > 0 ? v.addHours(v.nextWorkStart(j), S) : v.prevWorkEnd(j)));
        continue;
      }
      const y = Math.max(0, p(w));
      let x = -1 / 0;
      let dv = -1;
      for (const k of O && O.preds ? O.preds[m] : w.preds) {
        const j = o[k.i],
          S = r[k.i];
        if (!Number.isFinite(j) || !Number.isFinite(S)) continue;
        let N;
        if (k.type === 0) N = k.lag ? v.addHours(S, k.lag) : S;
        else if (k.type === 1) N = k.lag ? v.addHours(j, k.lag) : j;
        else {
          const D = k.lag ? v.addHours(k.type === 2 ? S : j, k.lag) : k.type === 2 ? S : j;
          N = y > 0 ? v.subHours(D, y) : D;
        }
        N > x && ((x = N), (dv = k.i));
      }
      const x00 = x;
      if (
        (e === "data_date"
          ? (!Number.isFinite(x) || x < A) && (x = A)
          : Number.isFinite(x) ||
            (w.cdate != null && (w.ctype === 4 || w.ctype === 2)
              ? (x = w.cdate)
              : w.cdate != null && (w.ctype === 6 || w.ctype === 3)
                ? (x = y > 0 ? v.subHours(w.cdate, y) : w.cdate)
                : (x = this.projectStart ?? (Number.isFinite(w.start) ? w.start : this.earliestStart))),
        w.cdate != null &&
          ((w.ctype === 4 || w.ctype === 2) && w.cdate > x && (x = w.cdate),
          w.ctype === 2 && (x = w.cdate),
          w.ctype === 6 || w.ctype === 3))
      ) {
        const k = y > 0 ? v.subHours(w.cdate, y) : w.cdate;
        (w.ctype === 3 || k > x) && (x = k);
      }
      if (drv) {
        drv[m] = x > x00 || x < x00 ? -1 : dv;
        const k = O.floor ? O.floor[m] : -1 / 0;
        if (k > x) {
          x = k;
          drv[m] = -1;
        }
      }
      y > 0
        ? ((o[m] = v.nextWorkStart(x)), (r[m] = v.addHours(o[m], y)))
        : w.milestone === "finish"
          ? ((o[m] = v.prevWorkEnd(x)), (r[m] = o[m]))
          : ((o[m] = v.nextWorkStart(x)), (r[m] = o[m]));
    }
    if (O)
      return {
        rs: o,
        re: r,
        drv,
      };
    let g = -1 / 0;
    for (let m = 0; m < i; m++) Number.isFinite(r[m]) && r[m] > g && (g = r[m]);
    for (let m = this.order.length - 1; m >= 0; m--) {
      const w = this.order[m],
        v = this.nodes[w],
        y = v.cal,
        x = v.status === 2 ? 0 : Math.max(0, p(v));
      if (v.status === 2) {
        ((c[w] = o[w]), (d[w] = r[w]));
        continue;
      }
      let k = Number.isFinite(g) ? g : r[w];
      for (const N of v.succs) {
        const D = this.nodes[N.i];
        if (D.status === 2 || (D.status === 1 && (N.type === 0 || N.type === 1))) continue;
        const T = c[N.i],
          I = d[N.i];
        if (!Number.isFinite(T) || !Number.isFinite(I)) continue;
        const M = D.cal;
        let z;
        if (N.type === 0) z = N.lag ? M.subHours(T, N.lag) : T;
        else if (N.type === 2) z = N.lag ? M.subHours(I, N.lag) : I;
        else {
          const U = N.lag ? M.subHours(N.type === 1 ? T : I, N.lag) : N.type === 1 ? T : I;
          z = x > 0 ? y.addHours(U, x) : U;
        }
        z < k && (k = z);
      }
      if (v.cdate != null) {
        if (((v.ctype === 7 || v.ctype === 3) && v.cdate < k && (k = v.cdate), v.ctype === 5)) {
          const N = x > 0 ? y.addHours(v.cdate, x) : v.cdate;
          N < k && (k = N);
        }
        (v.ctype === 3 && (k = v.cdate), v.ctype === 2 && (k = x > 0 ? y.addHours(v.cdate, x) : v.cdate));
      }
      v.deadline != null && v.deadline < k && (k = v.deadline);
      const j = y.nextWorkStart(k),
        S = y.prevWorkEnd(k);
      (j === k && S !== k && (k = S), (d[w] = k), (c[w] = x > 0 ? y.subHours(k, x) : k));
    }
    for (let m = 0; m < i; m++) {
      const w = this.nodes[m];
      if (!Number.isFinite(o[m]) || !Number.isFinite(r[m]) || !Number.isFinite(d[m])) {
        ((u[m] = NaN), (f[m] = NaN));
        continue;
      }
      u[m] = w.status === 2 ? 0 : w.cal.hoursBetween(r[m], d[m]);
      let v = 1 / 0;
      for (const y of w.succs) {
        const x = o[y.i],
          k = r[y.i];
        if (!Number.isFinite(x) || !Number.isFinite(k)) continue;
        const j = this.nodes[y.i].cal,
          S =
            y.type === 0 || y.type === 2
              ? y.lag
                ? j.addHours(r[m], y.lag)
                : r[m]
              : y.lag
                ? j.addHours(o[m], y.lag)
                : o[m],
          N = y.type === 0 || y.type === 1 ? x : k,
          D = w.cal.hoursBetween(S, N);
        D < v && (v = D);
      }
      f[m] = v === 1 / 0 ? u[m] : v;
    }
    return {
      es: o,
      ef: r,
      ls: c,
      lf: d,
      tf: u,
      ff: f,
      finish: g,
    };
  }
  backwardFrom(e, n) {
    if (this.p6 && e.rs) {
      const up = new Uint8Array(this.nodes.length),
        st = [n];
      up[n] = 1;
      for (; st.length;) for (const l of this.nodes[st.pop()].preds) up[l.i] || ((up[l.i] = 1), st.push(l.i));
      const B = this.backP6(e.rs, e.re, e.rem, NaN, up, n),
        tf = new Float64Array(this.nodes.length).fill(NaN);
      for (let q = 0; q < tf.length; q++)
        up[q] && (tf[q] = this.nodes[q].status === 2 ? 0 : this.nodes[q].cal.hoursBetween(e.re[q], B.lf[q]));
      return {
        ls: B.ls,
        lf: B.lf,
        tf,
        upstream: up,
      };
    }
    const i = this.nodes.length,
      o = new Float64Array(i).fill(NaN),
      r = new Float64Array(i).fill(NaN),
      c = new Float64Array(i).fill(NaN),
      d = new Uint8Array(i);
    d[n] = 1;
    const u = [n];
    for (; u.length;) {
      const p = u.pop();
      for (const g of this.nodes[p].preds) d[g.i] || ((d[g.i] = 1), u.push(g.i));
    }
    const { es: f, ef: A } = e;
    for (let p = this.order.length - 1; p >= 0; p--) {
      const g = this.order[p];
      if (!d[g]) continue;
      const m = this.nodes[g],
        w = m.cal,
        v = m.status === 2 ? 0 : Math.max(0, m.status === 1 ? m.rem : m.dur);
      if (m.status === 2) {
        ((o[g] = f[g]), (r[g] = A[g]), (c[g] = 0));
        continue;
      }
      let y = g === n ? A[g] : 1 / 0;
      for (const j of m.succs) {
        if (!d[j.i]) continue;
        const S = this.nodes[j.i];
        if (S.status === 2 || (S.status === 1 && (j.type === 0 || j.type === 1))) continue;
        const N = o[j.i],
          D = r[j.i];
        if (!Number.isFinite(N) || !Number.isFinite(D)) continue;
        const T = S.cal;
        let I;
        if (j.type === 0) I = j.lag ? T.subHours(N, j.lag) : N;
        else if (j.type === 2) I = j.lag ? T.subHours(D, j.lag) : D;
        else {
          const M = j.lag ? T.subHours(j.type === 1 ? N : D, j.lag) : j.type === 1 ? N : D;
          I = v > 0 ? w.addHours(M, v) : M;
        }
        I < y && (y = I);
      }
      if (!Number.isFinite(y)) continue;
      const x = w.nextWorkStart(y),
        k = w.prevWorkEnd(y);
      (x === y && k !== y && (y = k),
        (r[g] = y),
        (o[g] = v > 0 ? w.subHours(y, v) : y),
        (c[g] = Number.isFinite(A[g]) ? w.hoursBetween(A[g], r[g]) : NaN));
    }
    return {
      ls: o,
      lf: r,
      tf: c,
      upstream: d,
    };
  }
  relationshipSlack(e, n, i, o, r) {
    if (this.p6 && e.rs) {
      const p = this.nodes[n],
        q = this.nodes[i],
        b = o === 0 || o === 2 ? e.re[n] : e.rs[n],
        y = o === 0 || o === 1 ? e.rs[i] : e.re[i];
      return Number.isFinite(b) && Number.isFinite(y) ? q.cal.hoursBetween(this.fwd(p, q, o, r, b), y) : NaN;
    }
    const c = this.nodes[i].cal,
      d = o === 0 || o === 2 ? (r ? c.addHours(e.ef[n], r) : e.ef[n]) : r ? c.addHours(e.es[n], r) : e.es[n],
      u = o === 0 || o === 1 ? e.es[i] : e.ef[i];
    return !Number.isFinite(d) || !Number.isFinite(u) ? NaN : c.hoursBetween(d, u);
  }
  reconcile(e, n = 0.1) {
    const i = {
        dateCompared: 0,
        dateMatched: 0,
        floatCompared: 0,
        floatMatched: 0,
        criticalCompared: 0,
        criticalMatched: 0,
        mismatches: [],
      },
      o = (r) => (Number.isFinite(r) ? new Date(r).toISOString().slice(0, 16).replace("T", " ") : "");
    for (const r of this.nodes)
      r.status !== 0 ||
        r.manual ||
        r.ctype === 1 ||
        (Number.isFinite(r.start) &&
          Number.isFinite(r.finish) &&
          Number.isFinite(e.es[r.i]) &&
          Number.isFinite(e.ef[r.i]) &&
          (i.dateCompared++,
          Math.abs(r.cal.hoursBetween(r.start, e.es[r.i])) <= n &&
          Math.abs(r.cal.hoursBetween(r.finish, e.ef[r.i])) <= n
            ? i.dateMatched++
            : i.mismatches.push({
                id: r.id,
                name: r.name,
                field: "dates",
                stored: `${o(r.start)} → ${o(r.finish)}`,
                cpm: `${o(e.es[r.i])} → ${o(e.ef[r.i])}`,
              })),
        r.storedFloat != null &&
          Number.isFinite(e.tf[r.i]) &&
          (i.floatCompared++,
          Math.abs(r.storedFloat - e.tf[r.i]) <= n
            ? i.floatMatched++
            : i.mismatches.push({
                id: r.id,
                name: r.name,
                field: "total float",
                stored: `${r.storedFloat}h`,
                cpm: `${Math.round(e.tf[r.i] * 100) / 100}h`,
              }),
          r.critical != null &&
            (i.criticalCompared++,
            e.tf[r.i] <= 0.001 === r.critical
              ? i.criticalMatched++
              : i.mismatches.push({
                  id: r.id,
                  name: r.name,
                  field: "critical",
                  stored: String(r.critical),
                  cpm: String(e.tf[r.i] <= 0.001),
                }))));
    return i;
  }
}
function calculateSchedule(t) {
  const e = new ScheduleModel(t);
  return {
    model: e,
    solution: e.solve("data_date"),
  };
}
export { DAY_MS, EPOCH_1990, WorkCalendar, ScheduleModel, calculateSchedule };
