const DateParts = {
  make(t, e, n, i = 0, o = 0, r = 0) {
    return new Date(Date.UTC(t, e - 1, n, i, o, r));
  },
  fromDate(t) {
    return new Date(t.getTime());
  },
  y(t) {
    return t.getUTCFullYear();
  },
  mo(t) {
    return t.getUTCMonth() + 1;
  },
  d(t) {
    return t.getUTCDate();
  },
  h(t) {
    return t.getUTCHours();
  },
  mi(t) {
    return t.getUTCMinutes();
  },
  s(t) {
    return t.getUTCSeconds();
  },
  dow(t) {
    return t.getUTCDay();
  },
  mspDay(t) {
    return t.getUTCDay() + 1;
  },
  dateOnly(t) {
    return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
  },
  addDays(t, e) {
    return new Date(t.getTime() + e * 864e5);
  },
  addMin(t, e) {
    return new Date(t.getTime() + Math.round(e * 6e4));
  },
  minOfDay(t) {
    return t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60;
  },
  diffMin(t, e) {
    return (e.getTime() - t.getTime()) / 6e4;
  },
  daysInMonth(t, e) {
    return new Date(Date.UTC(t, e, 0)).getUTCDate();
  },
  key(t) {
    return t.getUTCFullYear() * 1e4 + (t.getUTCMonth() + 1) * 100 + t.getUTCDate();
  },
  serial(t) {
    return Math.round((Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - Date.UTC(1899, 11, 30)) / 864e5);
  },
  fmt(t, e = true) {
    const n = (o) => String(o).padStart(2, "0"),
      i = `${t.getUTCFullYear()}-${n(t.getUTCMonth() + 1)}-${n(t.getUTCDate())}`;
    return e ? `${i} ${n(t.getUTCHours())}:${n(t.getUTCMinutes())}` : i;
  },
  fmtNice(t) {
    const e = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      n = (i) => String(i).padStart(2, "0");
    return `${n(t.getUTCDate())}-${e[t.getUTCMonth()]}-${t.getUTCFullYear()} ${n(t.getUTCHours())}:${n(t.getUTCMinutes())}`;
  },
};
class ConversionError extends Error {}
const xS = [
    [480, 720],
    [780, 1020],
  ],
  jS = [[0, 1440]];
function bc(t) {
  const e = (t || [])
      .filter((i) => i[1] > i[0])
      .map((i) => [i[0], i[1]])
      .sort((i, o) => i[0] - o[0] || i[1] - o[1]),
    n = [];
  for (const [i, o] of e)
    n.length && i <= n[n.length - 1][1] ? (n[n.length - 1][1] = Math.max(n[n.length - 1][1], o)) : n.push([i, o]);
  return n;
}
function yb(t) {
  return t >= 2 && t <= 6 ? xS.map((e) => e.slice()) : [];
}
function vb(t, e, n, i) {
  const o = DateParts.daysInMonth(t, e),
    r = [];
  for (let d = 1; d <= o; d++) r.push(DateParts.make(t, e, d));
  let c;
  return (
    n === 0
      ? (c = r)
      : n === 1
        ? (c = r.filter((d) => DateParts.dow(d) !== 0 && DateParts.dow(d) !== 6))
        : n === 2
          ? (c = r.filter((d) => DateParts.dow(d) === 0 || DateParts.dow(d) === 6))
          : (c = r.filter((d) => DateParts.mspDay(d) === n - 2)),
    c.length ? (i >= 4 ? c[c.length - 1] : i < c.length ? c[i] : null) : null
  );
}
function expandRecurrence(t, e) {
  let n = DateParts.dateOnly(t.from),
    i = DateParts.dateOnly(t.to);
  if (i < n) {
    const A = n;
    ((n = i), (i = A));
  }
  const o = [],
    r = t.occurrences && t.occurrences > 0 ? t.occurrences : null,
    c = (A) => (A < n || A > i ? true : (o.push(A), !(r && o.length >= r) && o.length < e)),
    d = t.recType || 0,
    u = Math.max(1, t.period || 1);
  if (d === 0 || d === 1 || d === 7) {
    if (d === 0 || u === 1) {
      const A = Math.round(DateParts.diffMin(n, i) / 1440) + 1;
      for (let p = 0; p < Math.min(A, e); p++) o.push(DateParts.addDays(n, p));
      return o;
    }
    for (let A = n; A <= i && c(A); A = DateParts.addDays(A, u));
    return o;
  }
  if (d === 6) {
    const A = t.daysOfWeek || 1 << (DateParts.mspDay(n) - 1),
      p = DateParts.addDays(n, -(DateParts.mspDay(n) - 1));
    for (let g = 0; ; g++) {
      const m = DateParts.addDays(p, 7 * g * u);
      if (m > i) break;
      let w = false;
      for (let v = 0; v < 7; v++) {
        if (!(A & (1 << v))) continue;
        const y = DateParts.addDays(m, v);
        if (!(y < n) && (y > i || !c(y))) {
          w = true;
          break;
        }
      }
      if (w) break;
    }
    return o;
  }
  if (d === 4 || d === 5) {
    let A = DateParts.y(n),
      p = DateParts.mo(n);
    for (; DateParts.make(A, p, 1) <= i;) {
      let g =
        d === 4
          ? DateParts.make(A, p, Math.min(t.monthDay || DateParts.d(n), DateParts.daysInMonth(A, p)))
          : vb(A, p, t.monthItem || 0, t.monthPosition || 0);
      if (g && g >= n && !c(g)) break;
      for (p += u; p > 12;) ((p -= 12), A++);
    }
    return o;
  }
  if (d === 2 || d === 3) {
    const A = (t.month != null ? t.month : DateParts.mo(n) - 1) + 1;
    for (let p = DateParts.y(n); p <= DateParts.y(i); p++) {
      let g =
        d === 2
          ? DateParts.make(p, A, Math.min(t.monthDay || DateParts.d(n), DateParts.daysInMonth(p, A)))
          : vb(p, A, t.monthItem || 0, t.monthPosition || 0);
      if (g && g >= n && !c(g)) break;
    }
    return o;
  }
  const f = Math.round(DateParts.diffMin(n, i) / 1440) + 1;
  for (let A = 0; A < Math.min(f, e); A++) o.push(DateParts.addDays(n, A));
  return o;
}
class XerCalendar {
  constructor(e, n, i, o) {
    ((this.uid = e),
      (this.name = n),
      (this.weekdays = i),
      (this.exceptions = o),
      (this.baseUid = null),
      (this.isDerived = false),
      (this.notes = []));
  }
  rangesOn(e) {
    const n = DateParts.key(e);
    return this.exceptions.has(n) ? bc(this.exceptions.get(n)) : bc(this.weekdays[DateParts.mspDay(e)] || []);
  }
  hoursOn(e) {
    return this.rangesOn(e).reduce((n, i) => n + (i[1] - i[0]), 0) / 60;
  }
  isWorkingDay(e) {
    return this.rangesOn(e).length > 0;
  }
  weekdayHours(e) {
    return bc(this.weekdays[e] || []).reduce((n, i) => n + (i[1] - i[0]), 0) / 60;
  }
  get is24h() {
    for (let n = 1; n <= 7; n++) if (Math.abs(this.weekdayHours(n) - 24) > 1e-6) return false;
    let e = 0;
    for (const n of this.exceptions.keys()) {
      if (e++ >= 50) break;
      if (bc(this.exceptions.get(n)).reduce((r, c) => r + (c[1] - c[0]), 0) / 60 < 24) return false;
    }
    return true;
  }
  get hoursPerDay() {
    const e = [];
    for (let o = 1; o <= 7; o++) {
      const r = Math.round(this.weekdayHours(o) * 1e4) / 1e4;
      r > 0 && e.push(r);
    }
    if (!e.length) return 8;
    const n = new Map();
    e.forEach((o) => n.set(o, (n.get(o) || 0) + 1));
    const i = Math.max(...n.values());
    return Math.max(...[...n].filter(([o, r]) => r === i).map(([o]) => o));
  }
  get weekHours() {
    let e = 0;
    for (let n = 1; n <= 7; n++) e += this.weekdayHours(n);
    return Math.round(e * 1e4) / 1e4;
  }
  get workingDaysPerWeek() {
    let e = 0;
    for (let n = 1; n <= 7; n++) this.weekdayHours(n) > 0 && e++;
    return e;
  }
  signature() {
    let e = "";
    for (let i = 1; i <= 7; i++) {
      e += i + ":";
      for (const o of bc(this.weekdays[i] || [])) e += o[0] + "-" + o[1] + ",";
      e += ";";
    }
    const n = [...this.exceptions.keys()].sort((i, o) => i - o);
    for (const i of n) {
      e += i + ":";
      for (const o of bc(this.exceptions.get(i))) e += o[0] + "-" + o[1] + ",";
      e += ";";
    }
    return e;
  }
  addHours(e, n) {
    if (n < 0) return this.subHours(e, -n);
    let i = Math.round(n * 60 * 1e6) / 1e6;
    if (i <= 0) return e;
    let o = DateParts.dateOnly(e),
      r = DateParts.minOfDay(e);
    for (let c = 0; c < 4e4; c++) {
      for (const [d, u] of this.rangesOn(o)) {
        if (u <= r) continue;
        const f = Math.max(d, r),
          A = u - f;
        if (A >= i - 1e-6) return DateParts.addMin(o, f + i);
        i -= A;
      }
      ((o = DateParts.addDays(o, 1)), (r = 0));
    }
    throw new ConversionError(`calendar '${this.name}' has no working time to schedule ${n}h`);
  }
  subHours(e, n) {
    if (n < 0) return this.addHours(e, -n);
    let i = Math.round(n * 60 * 1e6) / 1e6;
    if (i <= 0) return e;
    let o = DateParts.dateOnly(e),
      r = DateParts.minOfDay(e);
    for (let c = 0; c < 4e4; c++) {
      const d = this.rangesOn(o);
      for (let u = d.length - 1; u >= 0; u--) {
        const [f, A] = d[u];
        if (f >= r) continue;
        const p = Math.min(A, r),
          g = p - f;
        if (g >= i - 1e-6) return DateParts.addMin(o, p - i);
        i -= g;
      }
      ((o = DateParts.addDays(o, -1)), (r = 1440));
    }
    throw new ConversionError(`calendar '${this.name}' has no working time to schedule ${n}h`);
  }
  hoursBetween(e, n) {
    if (n < e) return -this.hoursBetween(n, e);
    let i = 0;
    for (let o = DateParts.dateOnly(e); o <= DateParts.dateOnly(n); o = DateParts.addDays(o, 1)) {
      const r = DateParts.key(o) === DateParts.key(e) ? DateParts.minOfDay(e) : 0,
        c = DateParts.key(o) === DateParts.key(n) ? DateParts.minOfDay(n) : 1440;
      for (const [d, u] of this.rangesOn(o)) i += Math.max(0, Math.min(u, c) - Math.max(d, r));
    }
    return Math.round((i / 60) * 1e6) / 1e6;
  }
  nextWorkStart(e) {
    let n = DateParts.dateOnly(e),
      i = DateParts.minOfDay(e);
    for (let o = 0; o < 4e4; o++) {
      for (const [r, c] of this.rangesOn(n)) {
        if (r <= i && i < c) return DateParts.addMin(n, i);
        if (r >= i) return DateParts.addMin(n, r);
      }
      ((n = DateParts.addDays(n, 1)), (i = 0));
    }
    throw new ConversionError(`calendar '${this.name}' has no working time`);
  }
  prevWorkEnd(e) {
    let n = DateParts.dateOnly(e),
      i = DateParts.minOfDay(e);
    for (let o = 0; o < 4e4; o++) {
      const r = this.rangesOn(n);
      for (let c = r.length - 1; c >= 0; c--) {
        const [d, u] = r[c];
        if (d < i && i <= u) return DateParts.addMin(n, i);
        if (u <= i) return DateParts.addMin(n, u);
      }
      ((n = DateParts.addDays(n, -1)), (i = 1440));
    }
    throw new ConversionError(`calendar '${this.name}' has no working time`);
  }
}
function Tf(t) {
  if (t.is24h) return [24, 168, 720, 8760];
  const e = t.hoursPerDay,
    n = t.weekHours > 0 ? t.weekHours : e * 5;
  return [Math.round(e * 100) / 100, Math.round(n * 100) / 100, Math.round(n * 4.3 * 10) / 10, Math.round(n * 50)];
}
function bb(t) {
  let e = "";
  return (
    t.forEach((n, i) => {
      const o = n[0],
        r = n[1],
        c = (f) => String(f).padStart(2, "0"),
        d = `${c(Math.floor(o / 60))}:${c(o % 60)}`,
        u = r >= 1440 ? "00:00" : `${c(Math.floor(r / 60))}:${c(r % 60)}`;
      e += `(0||${i}(s|${d}|f|${u})())`;
    }),
    e
  );
}
function kS(t) {
  let e = "(0||CalendarData()((0||DaysOfWeek()(";
  for (let i = 1; i <= 7; i++) e += `(0||${i}()(${bb(bc(t.weekdays[i] || []))}))`;
  return (
    (e += "))(0||Exceptions()("),
    [...t.exceptions.keys()]
      .sort((i, o) => i - o)
      .forEach((i, o) => {
        const r = Math.floor(i / 1e4),
          c = Math.floor((i % 1e4) / 100),
          d = i % 100,
          u = DateParts.serial(DateParts.make(r, c, d));
        e += `(0||${o}(d|${u})(${bb(bc(t.exceptions.get(i)))}))`;
      }),
    (e += "))))"),
    e
  );
}
class calendarToXer {
  constructor(e, n) {
    ((this.p = e), (this.max = n), (this.cache = new Map()));
  }
  effective(e) {
    if (this.cache.has(e)) return this.cache.get(e);
    const n = this.p.calendars.get(e);
    if (!n) {
      const u = {};
      for (let A = 1; A <= 7; A++) u[A] = yb(A);
      const f = new XerCalendar(e, "Calendar " + e, u, new Map());
      return (
        f.notes.push("calendar definition missing in source; MS Project default week assumed"),
        this.cache.set(e, f),
        f
      );
    }
    let i = null;
    n.baseUid != null &&
      n.baseUid >= 0 &&
      n.baseUid !== e &&
      this.p.calendars.has(n.baseUid) &&
      (i = this.effective(n.baseUid));
    const o = {};
    for (let u = 1; u <= 7; u++)
      u in n.weekdays
        ? (o[u] = n.weekdays[u] == null ? [] : n.weekdays[u].map((f) => f.slice()))
        : i
          ? (o[u] = (i.weekdays[u] || []).map((f) => f.slice()))
          : (o[u] = yb(u));
    const r = new Map();
    if (i)
      for (const [u, f] of i.exceptions)
        r.set(
          u,
          f.map((A) => A.slice()),
        );
    const c = new XerCalendar(e, n.name, o, r);
    ((c.baseUid = n.baseUid), (c.isDerived = !!i));
    for (const u of n.workWeeks) {
      let f = 0;
      for (
        let A = DateParts.dateOnly(u.from);
        A <= DateParts.dateOnly(u.to) && f < this.max;
        A = DateParts.addDays(A, 1), f++
      ) {
        const p = DateParts.mspDay(A);
        p in u.days && r.set(DateParts.key(A), u.days[p] == null ? [] : u.days[p].map((g) => g.slice()));
      }
    }
    let d = 0;
    /* one-off exceptions win over recurring ones; among recurring: daily, yearly, monthly, weekly */
    const ord = n.exceptions
      .map((u) => {
        const f = expandRecurrence(u, this.max);
        return {
          u,
          f,
          p:
            f.length <= 1 || !u.recType || u.recType === 1
              ? 0
              : {
                  7: 1,
                  2: 2,
                  3: 2,
                  4: 3,
                  5: 3,
                  6: 4,
                }[u.recType] || 0,
        };
      })
      .sort((a, b) => b.p - a.p);
    for (const { u, f } of ord) {
      for (const A of f) r.set(DateParts.key(A), u.working ? u.ranges.map((p) => p.slice()) : []);
      d += f.length;
    }
    d > this.max && c.notes.push(d + " exception dates expanded (limit " + this.max + ")");
    for (const u of [...r.keys()]) {
      const f = Math.floor(u / 1e4),
        A = Math.floor((u % 1e4) / 100),
        p = u % 100,
        g = DateParts.mspDay(DateParts.make(f, A, p)),
        m = bc(r.get(u)),
        w = bc(o[g] || []);
      m.length === w.length && m.every((v, y) => v[0] === w[y][0] && v[1] === w[y][1]) && r.delete(u);
    }
    return (this.cache.set(e, c), c);
  }
  synthetic24h() {
    const e = {};
    for (let i = 1; i <= 7; i++) e[i] = jS.map((o) => o.slice());
    const n = new XerCalendar(-24, "24 Hours", e, new Map());
    return (this.cache.set(-24, n), n);
  }
}
export { DateParts, ConversionError, bc, Tf, kS, calendarToXer };
