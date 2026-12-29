const clockToMinutes = (t) => {
  const [e, n] = t.split(":").map((i) => parseInt(i, 10) || 0);
  return e * 60 + n;
};
function parseShifts(t) {
  const e = [];
  for (const n of t.matchAll(/\(([sf])\|(\d{1,2}:\d{2})\|([sf])\|(\d{1,2}:\d{2})\)/g)) {
    const i = {
      [n[1]]: n[2],
      [n[3]]: n[4],
    };
    if (!i.s || !i.f) continue;
    const o = clockToMinutes(i.s);
    let r = clockToMinutes(i.f);
    (r === 0 && o >= 0 && (r = 1440), r > o && e.push([o, r]));
  }
  return e;
}
const np = (t) => !!t && Object.values(t).some((e) => e.some(([n, i]) => i > n));
function standardWeek(t, e) {
  const n = t > 0 && t <= 24 ? t : 8,
    i = Math.max(1, Math.min(7, Math.round((e > 0 ? e : n * 5) / n))),
    o =
      n >= 24
        ? [[0, 1440]]
        : n <= 8
          ? [
              [480, 480 + Math.round(n * 30)],
              [780, 780 + Math.round(n * 30)],
            ]
          : [[480, Math.min(1440, 480 + Math.round(n * 60))]],
    r = i >= 7 ? [2, 3, 4, 5, 6, 7, 1] : i === 6 ? [2, 3, 4, 5, 6, 7] : [2, 3, 4, 5, 6, 7, 1].slice(0, i),
    c = {};
  for (let d = 1; d <= 7; d++) c[d] = r.includes(d) ? o.map(([u, f]) => [u, f]) : [];
  return c;
}
function weekPatternOf(t) {
  return np(t.weekPattern)
    ? {
        pattern: t.weekPattern,
        reconstructed: false,
      }
    : {
        pattern: standardWeek(t.hoursPerDay, t.hoursPerWeek),
        reconstructed: true,
      };
}
function parseP6Calendar(t) {
  const e = {},
    n = [],
    i = [];
  if (!t) {
    for (let u = 1; u <= 7; u++) e[u] = [];
    return {
      weekPattern: e,
      exceptionDates: n,
      workingExceptions: i,
      decoded: false,
    };
  }
  const o = t.indexOf("DaysOfWeek()"),
    r = t.indexOf("Exceptions()"),
    c = o >= 0 ? t.slice(o, r > o ? r : undefined) : "",
    d = [];
  for (const u of c.matchAll(/\(0\|\|([1-7])\(\)/g))
    d.push({
      day: parseInt(u[1], 10),
      at: u.index || 0,
    });
  for (let u = 0; u < d.length; u++) {
    const f = c.slice(d[u].at, u + 1 < d.length ? d[u + 1].at : undefined);
    e[d[u].day] = parseShifts(f);
  }
  for (let u = 1; u <= 7; u++) e[u] || (e[u] = []);
  if (r >= 0) {
    const u = t.slice(r),
      f = new Set(),
      A = [...u.matchAll(/\(d\|(\d+)\)/g)];
    for (let p = 0; p < A.length; p++) {
      const g = A[p],
        m = parseInt(g[1], 10);
      if (!Number.isFinite(m) || m <= 0) continue;
      const v = new Date(Date.UTC(1899, 11, 30) + m * 864e5).toISOString().slice(0, 10);
      if (f.has(v)) continue;
      f.add(v);
      const y = u.slice((g.index || 0) + g[0].length, p + 1 < A.length ? A[p + 1].index : undefined),
        x = parseShifts(y);
      x.length
        ? i.push({
            date: v,
            intervals: x,
          })
        : n.push(v);
    }
  }
  return {
    weekPattern: e,
    exceptionDates: n,
    workingExceptions: i,
    decoded: d.length > 0 && np(e),
  };
}
function calendarSummary(t) {
  const e = t.calendars.find((c) => c.isDefault) || t.calendars[0],
    n = Math.max(1, e?.hoursPerDay || 8),
    i = new Set(e?.exceptionDates || []),
    o = e?.weekPattern,
    r = (c) => {
      const d = c.toISOString().slice(0, 10);
      if (i.has(d)) return false;
      const u = c.getUTCDay() + 1;
      return o && o[u] ? o[u].length > 0 : u >= 2 && u <= 6;
    };
  return {
    hoursPerDay: n,
    holidays: i,
    worksOn: r,
    toDays: (c) => (c || 0) / n,
    workingDaysBetween: (c, d) => {
      if (!(c instanceof Date) || !(d instanceof Date) || isNaN(+c) || isNaN(+d)) return 0;
      let u = 1,
        f = c,
        A = d;
      d < c && ((u = -1), (f = d), (A = c));
      let p = 0;
      for (
        let g = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate()));
        g < A;
        g = new Date(+g + 864e5)
      )
        r(g) && p++;
      return u * p;
    },
  };
}
export { np, standardWeek, weekPatternOf, parseP6Calendar, calendarSummary };
