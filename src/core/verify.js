import { parseDateTime } from "./xml-and-dates.js";
import { eS, tS } from "./text-encoding.js";
import { expandSummaryLinks } from "./links.js";
import { WorkCalendar } from "../engine/cpm.js";
const aS = {
  CS_ALAP: 1,
  CS_MSO: 2,
  CS_MANDSTART: 2,
  CS_MEO: 3,
  CS_MANDFIN: 3,
  CS_MSOA: 4,
  CS_MSOB: 5,
  CS_MEOA: 6,
  CS_MEOB: 7,
};
function constraintCode(t) {
  if (!t) return 0;
  const e = Number(t);
  return Number.isFinite(e) ? e : (aS[t] ?? 0);
}
const plainText = (t) => (t || "").replace(/\s+/g, " ").trim();
function rS(t, e) {
  let n = (t || "")
    .replace(/[\t\r\n\x00-\x08\x0b\x0c\x0e-\x1f]+/g, " ")
    .trim()
    .replace(/ {2,}/g, " ");
  return (e && n.length > e && (n = n.slice(0, e).replace(/\s+$/, "")), n);
}
function s2(t, e, n, i) {
  const o = plainText(t),
    r = plainText(e);
  if (o === r)
    return {
      ok: true,
    };
  if (!i)
    return {
      ok: false,
    };
  const c = rS(o, n),
    d = i.encoding ? eS(c, i.encoding) : c;
  if (plainText(d) === r || plainText(c) === r) {
    const u = [];
    return (
      n && o.length > n && u.push(`shortened to ${n} characters (P6 field limit)`),
      plainText(d) !== plainText(c) &&
        u.push(
          `${tS(c, i.encoding || "cp1252").join(", ")} (outside the ${i.encoding === "cp1250" ? "Windows-1250" : "Windows-1252"} code page)`,
        ),
      u.length || u.push("control characters removed"),
      {
        ok: true,
        note: u.join("; "),
      }
    );
  }
  return {
    ok: false,
  };
}
const Tm = (t) => {
  const e = parseDateTime(t);
  return Number.isFinite(e) ? Math.round(e / 6e4) : NaN;
};
function oS(t, e) {
  const n = t.calendars.find((c) => c.id === e) || t.calendars.find((c) => c.isDefault) || t.calendars[0],
    i = new Set(n?.exceptionDates || []),
    o = n?.weekPattern,
    r = (c) => {
      const d = c.getUTCDay() + 1;
      return o && o[d]
        ? o[d]
        : d >= 2 && d <= 6
          ? [
              [480, 720],
              [780, 1020],
            ]
          : [];
    };
  return {
    worksOn: (c) => !i.has(c.toISOString().slice(0, 10)) && r(c).length > 0,
    dayStart: (c) => {
      const d = r(c);
      return d.length ? d[0][0] : null;
    },
    dayEnd: (c) => {
      const d = r(c);
      return d.length ? d[d.length - 1][1] : null;
    },
  };
}
const lS = {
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
};
function calendarFacts(t, e, n = true) {
  const i = t.calendars.find((v) => v.id === e) || t.calendars.find((v) => v.isDefault) || t.calendars[0],
    o = !!i?.weekPattern && Object.values(i.weekPattern).some((v) => v.some(([y, x]) => x > y)),
    r = !n && !o,
    c = r ? lS : i?.weekPattern || {},
    d = new Set((i?.exceptionDates || []).map((v) => v.slice(0, 10))),
    u = new Map((i?.workingExceptions || []).map((v) => [v.date.slice(0, 10), v.intervals])),
    f = (v) => v.reduce((y, [x, k]) => y + Math.max(0, k - x), 0),
    A = (v, y) => u.get(v) ?? (d.has(v) ? [] : c[y] || []),
    p = (v, y, x) => v.reduce((k, [j, S]) => k + Math.max(0, Math.min(S, x) - Math.max(j, y)), 0),
    g = 864e5,
    m = (v) => Math.floor(v / g) * g,
    w = (v, y) => {
      if (!Number.isFinite(v) || !Number.isFinite(y) || y <= v) return 0;
      let x = 0;
      for (let k = m(v); k <= y; k += g) {
        const j = new Date(k),
          S = j.toISOString().slice(0, 10),
          N = j.getUTCDay() + 1;
        x += p(A(S, N), k === m(v) ? (v - k) / 6e4 : 0, Math.min(1440, (y - k) / 6e4));
      }
      return x / 60;
    };
  return {
    name: i?.name || "(no calendar)",
    workingDays: [1, 2, 3, 4, 5, 6, 7].filter((v) => f(c[v] || []) > 0).length,
    hoursPerWeek: Math.round(([1, 2, 3, 4, 5, 6, 7].reduce((v, y) => v + f(c[y] || []), 0) / 60) * 100) / 100,
    assumed: r,
    hoursBetween: w,
  };
}
function cS(t, e, n) {
  const i = Tm(t),
    o = Tm(e);
  if (isNaN(i) || isNaN(o)) return false;
  const [r, c] = i < o ? [t, e] : [e, t],
    d = new Date(parseDateTime(r)),
    u = new Date(parseDateTime(c)),
    f = n.dayEnd(d);
  if (f == null || d.getUTCHours() * 60 + d.getUTCMinutes() !== f) return false;
  const A = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 864e5);
  for (let p = 0; p < 400; p++, A.setUTCDate(A.getUTCDate() + 1)) {
    if (!n.worksOn(A)) continue;
    const g = n.dayStart(A);
    return g == null
      ? false
      : A.toISOString().slice(0, 10) === u.toISOString().slice(0, 10) && u.getUTCHours() * 60 + u.getUTCMinutes() === g;
  }
  return false;
}
function wbsPath(t, e) {
  const n = new Map(t.wbs.map((c) => [c.id, c])),
    i = [];
  let o = n.get(e),
    r = 0;
  for (; o && r++ < 100;) (i.unshift(plainText(o.name)), (o = o.parentId ? n.get(o.parentId) : undefined));
  return i;
}
function comparePaths(t, e, n) {
  if (t.join(" / ") === e.join(" / "))
    return {
      ok: true,
    };
  if (!n || t.length !== e.length)
    return {
      ok: false,
    };
  const i = [];
  for (let o = 0; o < t.length; o++) {
    if (t[o] === e[o]) continue;
    if (!t[o] || /^Summary \d+$/.test(t[o])) {
      i.push(`unnamed summary task written as "${e[o]}"`);
      continue;
    }
    const r = s2(t[o], e[o], n.wbsNameLimit, n);
    if (!r.ok)
      return {
        ok: false,
      };
    i.push(`"${t[o].length > 40 ? t[o].slice(0, 40) + "…" : t[o]}" ${r.note}`);
  }
  return {
    ok: true,
    note: i.join("; "),
  };
}
const yh = (t) => Math.round(t * 100) / 100,
  hb = (t) => t.sourceKind === "xer" || t.sourceKind === "pmxml" || !!t.p6Origin;
function fb(t, e, n) {
  const i = !!e.actualStart || (e.percentComplete || 0) > 0;
  if (!!e.actualFinish || (e.percentComplete || 0) >= 100) return null;
  if (hb(t) && i) {
    const r = parseDateTime(t.dataDate || ""),
      c = parseDateTime(e.finish);
    return !Number.isFinite(r) || !Number.isFinite(c)
      ? null
      : {
          expected: e.remainingHours || 0,
          span: n.hoursBetween(r, c),
          label: "remaining from the data date",
        };
  }
  return {
    expected: e.durationHours || 0,
    span: n.hoursBetween(parseDateTime(e.start), parseDateTime(e.finish)),
    label: hb(t) ? "original duration, start to finish" : "duration, start to finish",
  };
}
function verifyRoundTrip(t, e, n, i, o) {
  const r = new Map();
  e.activities.forEach(($) => {
    const ee = n($);
    ee != null && ee !== "" && !r.has(ee) && r.set(ee, $);
  });
  const c = {},
    d = ($, ee, te, G, Z, le) => {
      const ye =
        c[$] ||
        (c[$] = {
          field: $,
          compared: 0,
          matched: 0,
          mismatches: [],
        });
      (ye.compared++,
        le
          ? ye.matched++
          : ye.mismatches.length < 50 &&
            ye.mismatches.push({
              id: ee,
              name: te,
              expected: G,
              actual: Z,
            }));
    },
    u = [];
  let f = 0;
  const A = ($) => oS(t, $.calendarId),
    p = new Set(t.relationships.map(($) => $.successorId)),
    g = new Map(),
    m = (() => {
      const $ = t.activities.map((ee) => parseDateTime(ee.start)).filter((ee) => Number.isFinite(ee));
      return $.length ? Math.min(...$) : Date.now();
    })(),
    w = ($) => {
      const ee = t.calendars.find((Z) => Z.id === $) || t.calendars.find((Z) => Z.isDefault) || t.calendars[0],
        te = ee?.id || "default";
      let G = g.get(te);
      return (G || ((G = new WorkCalendar(ee, m)), g.set(te, G)), G);
    },
    v = ($) => {
      const ee = Math.max(0, $.durationHours || 0),
        te = $.percentComplete || 0,
        G = $.actualStart ? parseDateTime($.actualStart) : NaN,
        Z = $.actualFinish ? parseDateTime($.actualFinish) : NaN,
        le = parseDateTime($.finish || $.start),
        ye = Number.isFinite(Z) || (te >= 100 && !(hb(t) && ($.remainingHours || 0) > 0)),
        ae = !ye && (Number.isFinite(G) || te > 0);
      if (ye) return Number.isFinite(G) && Number.isFinite(Z) && Z >= G ? w($.calendarId).hoursBetween(G, Z) : ee;
      if (ae) {
        const we = Math.max(0, $.remainingHours != null ? $.remainingHours : ee * (1 - te / 100));
        return (
          (Number.isFinite(G) && Number.isFinite(le) && le >= G
            ? Math.max(0, w($.calendarId).hoursBetween(G, le) - we)
            : Math.max(0, ee - we)) + we
        );
      }
      return null;
    },
    y = ($, ee, te) =>
      !ee && !te
        ? true
        : !ee || !te
          ? false
          : Tm(ee) === Tm(te)
            ? true
            : cS(ee, te, A($)) || Math.abs(w($.calendarId).hoursBetween(parseDateTime(ee), parseDateTime(te))) < 1e-6,
    x = ($, ee) => Math.abs(($ || 0) - (ee || 0)) <= 0.01;
  for (const $ of t.activities) {
    const ee = i($),
      te = r.get(ee);
    if (!te) {
      u.push($.id);
      continue;
    }
    f++;
    const G = $.id,
      Z = $.name,
      le = s2($.name, te.name, o?.nameLimit, o);
    if ((d("name", G, Z, $.name, te.name, le.ok), le.ok && le.note)) {
      const Ie = c.name;
      (Ie.translated || (Ie.translated = [])).push({
        id: G,
        name: Z,
        note: le.note,
      });
    }
    (d("start", G, Z, $.start, te.start, y($, $.start, te.start)),
      d("finish", G, Z, $.finish, te.finish, y($, $.finish, te.finish)));
    const ye = v($),
      ae = x($.durationHours, te.durationHours) || (ye != null && x(ye, te.durationHours));
    if (
      (d("duration", G, Z, `${$.durationHours}h`, `${te.durationHours}h`, ae),
      ae && !x($.durationHours, te.durationHours))
    ) {
      const Ie = c.duration;
      (Ie.translated || (Ie.translated = [])).push({
        id: G,
        name: Z,
        note: `at-completion duration ${Math.round(te.durationHours * 100) / 100}h written (P6 original ${$.durationHours}h kept in Duration1)`,
      });
    }
    if (
      (d(
        "remaining duration",
        G,
        Z,
        `${$.remainingHours}h`,
        `${te.remainingHours}h`,
        x($.remainingHours, te.remainingHours),
      ),
      !$.summary &&
        !$.milestone &&
        $.activityType !== "WBS Summary" &&
        $.activityType !== "Level of Effort" &&
        te.start &&
        te.finish &&
        ($.durationHours > 0 || te.durationHours > 0))
    ) {
      const Ie = calendarFacts(e, te.calendarId),
        de = calendarFacts(t, $.calendarId, false),
        ze = fb(e, te, Ie),
        Pe = fb(t, $, de);
      if (ze && Pe) {
        const ge = (Gt) => Math.max(0.51, 0.02 * Gt),
          nt = Math.abs(Pe.span - Pe.expected) <= ge(Pe.expected),
          $t = Math.abs(ze.span - ze.expected) <= ge(ze.expected),
          noDd = !$t && nt && !hb(t) && !!$.actualStart && !$.actualFinish,
          Et = $t || !nt || noDd;
        if (
          (d(
            "duration on the target calendar",
            G,
            Z,
            `${yh(ze.expected)}h ${ze.label}`,
            `${yh(ze.span)}h on "${Ie.name}"${Ie.hoursPerWeek === 0 ? " (no working time)" : ""}`,
            Et,
          ),
          Et && !$t)
        ) {
          const Gt = c["duration on the target calendar"];
          (Gt.translated || (Gt.translated = [])).push({
            id: G,
            name: Z,
            note: noDd
              ? `in progress in MS Project; its remaining work does not run from the data date, so P6 will move the finish when scheduled (${yh(ze.expected)}h remaining, ${yh(ze.span)}h between the data date and the stored finish)`
              : de.assumed
                ? `the source carries no calendar detail; on the standard week its dates span ${yh(Pe.span)}h against ${yh(Pe.expected)}h ${Pe.label} — carried as stored`
                : `the source's own dates span ${yh(Pe.span)}h on "${de.name}" against ${yh(Pe.expected)}h ${Pe.label} (not rescheduled at source?); carried as stored`,
          });
        }
      }
    }
    const we = (() => {
        if (
          ye == null ||
          !(
            $.actualStart &&
            !$.actualFinish &&
            (($.percentComplete || 0) < 100 || (hb(t) && ($.remainingHours || 0) > 0))
          )
        )
          return null;
        const Ie = Math.max(
          0,
          $.remainingHours != null ? $.remainingHours : ($.durationHours || 0) * (1 - ($.percentComplete || 0) / 100),
        );
        return ye > 0 ? Math.max(1, Math.min(99, Math.round((100 * (ye - Ie)) / ye))) : null;
      })(),
      xbPt =
        e.sourceKind === "mspdi" &&
        !!e.p6Origin &&
        hb(t) &&
        /Physical|Units/.test($.percentType || "") &&
        !!$.actualStart &&
        !$.actualFinish &&
        $.durationHours > 0 &&
        Math.abs((100 * ($.durationHours - ($.remainingHours || 0))) / $.durationHours - (te.percentComplete || 0)) <=
          0.5,
      xe =
        Math.abs(($.percentComplete || 0) - (te.percentComplete || 0)) <= 0.5 ||
        (we != null && Math.abs(we - (te.percentComplete || 0)) <= 0.5) ||
        xbPt;
    if (
      (d("percent complete", G, Z, `${$.percentComplete}%`, `${te.percentComplete}%`, xe),
      xe && (we != null || xbPt) && Math.abs(($.percentComplete || 0) - (te.percentComplete || 0)) > 0.5)
    ) {
      const Ie = c["percent complete"];
      (Ie.translated || (Ie.translated = [])).push({
        id: G,
        name: Z,
        note: `MS Project % complete = actual ÷ duration (${te.percentComplete}%); P6 ${xbPt ? $.percentType.toLowerCase() : "duration"} % complete was ${$.percentComplete}%`,
      });
    }
    (d("actual start", G, Z, $.actualStart, te.actualStart, y($, $.actualStart, te.actualStart)),
      d("actual finish", G, Z, $.actualFinish, te.actualFinish, y($, $.actualFinish, te.actualFinish)));
    const Je =
        constraintCode($.constraintType) === 0 &&
        constraintCode(te.constraintType) === 4 &&
        ($.manual || !p.has($.id) || ($.milestone && $.activityType !== "Finish Milestone")) &&
        ($.manual || !$.actualStart) &&
        y($, $.start, te.constraintDate),
      $e =
        constraintCode($.constraintType) === 0 &&
        constraintCode(te.constraintType) === 7 &&
        !!$.deadline &&
        y($, $.deadline, te.constraintDate);
    if (
      (d(
        "constraint type",
        G,
        Z,
        $.constraintType || "none",
        te.constraintType || "none",
        Je || $e || constraintCode($.constraintType) === constraintCode(te.constraintType),
      ),
      Je)
    ) {
      const Ie = c["constraint type"];
      (Ie.translated || (Ie.translated = [])).push({
        id: G,
        name: Z,
        note: `Start On or After ${te.constraintDate} holds the stored start (${$.manual ? "manually scheduled in MS Project" : "no predecessors; P6 would start it at the Data Date"})`,
      });
    }
    if ($e) {
      const Ie = c["constraint type"];
      (Ie.translated || (Ie.translated = [])).push({
        id: G,
        name: Z,
        note: `Deadline ${$.deadline.slice(0, 10)} carried as Finish On or Before (P6 has no deadline field; late dates respect it, early dates follow logic)`,
      });
    }
    (constraintCode($.constraintType) >= 2 &&
      d("constraint date", G, Z, $.constraintDate, te.constraintDate, y($, $.constraintDate, te.constraintDate)),
      d("milestone", G, Z, String(!!$.milestone), String(!!te.milestone), !!$.milestone == !!te.milestone));
    const He =
      t.sourceKind === "xer" || t.sourceKind === "pmxml"
        ? ($.activityType || "Task Dependent") === (te.activityType || "Task Dependent")
        : ($.activityType === "WBS Summary") == (te.activityType === "WBS Summary");
    d("activity type", G, Z, $.activityType, te.activityType, He);
    const tt = wbsPath(t, $.wbsId),
      je = wbsPath(e, te.wbsId),
      Ae = comparePaths(tt, je, o);
    if ((d("WBS path", G, Z, tt.join(" / "), je.join(" / "), Ae.ok), Ae.ok && Ae.note)) {
      const Ie = c["WBS path"];
      (Ie.translated || (Ie.translated = [])).push({
        id: G,
        name: Z,
        note: Ae.note,
      });
    }
    (($.notes || te.notes) &&
      d(
        "notes",
        G,
        Z,
        plainText($.notes).slice(0, 60),
        plainText(te.notes).slice(0, 60),
        plainText($.notes) === plainText(te.notes),
      ),
      $.totalFloatHours != null &&
        te.totalFloatHours != null &&
        d(
          "total float",
          G,
          Z,
          `${$.totalFloatHours}h`,
          `${te.totalFloatHours}h`,
          x($.totalFloatHours, te.totalFloatHours),
        ));
  }
  const k = new Map(t.activities.map(($) => [$.id, i($)])),
    j = new Map(e.activities.map(($) => [$.id, n($) || ""])),
    S = ($, ee, te, G) => `${$}|${ee}|${te}|${Math.round(G * 100) / 100}`,
    N = o?.distributeSummaryLinks ? expandSummaryLinks(t).relationships : t.relationships,
    D = new Set(
      N.map(($) =>
        S(k.get($.predecessorId) || $.predecessorId, k.get($.successorId) || $.successorId, $.type, $.lagHours),
      ),
    ),
    T = new Set(
      e.relationships.map(($) =>
        S(j.get($.predecessorId) || $.predecessorId, j.get($.successorId) || $.successorId, $.type, $.lagHours),
      ),
    );
  let I = 0;
  const M = [];
  D.forEach(($) => {
    T.has($) ? I++ : M.push($);
  });
  const z = {
      field: "relationships (pred, succ, type, lag)",
      compared: D.size,
      matched: I,
      mismatches: M.slice(0, 50).map(($) => ({
        id: $.split("|")[1],
        name: "",
        expected: $,
        actual: "missing in target",
      })),
    },
    U = t.wbs.length,
    O = e.wbs.length,
    re = {
      field: "WBS nodes",
      compared: 1,
      matched: U === O ? 1 : 0,
      mismatches:
        U === O
          ? []
          : [
              {
                id: "",
                name: "",
                expected: String(U),
                actual: String(O),
              },
            ],
    },
    oe = ($) => $.calendars.find((ee) => ee.isDefault) || $.calendars[0],
    ie = new Set(
      (oe(t)?.exceptionDates || []).filter(($) => {
        const ee = new Date(parseDateTime($)).getUTCDay();
        return ee !== 0 && ee !== 6;
      }),
    ),
    J = new Set(
      (oe(e)?.exceptionDates || []).filter(($) => {
        const ee = new Date(parseDateTime($)).getUTCDay();
        return ee !== 0 && ee !== 6;
      }),
    );
  let P = 0;
  ie.forEach(($) => {
    J.has($) && P++;
  });
  const Y = {
      field: "calendar non-working days",
      compared: ie.size,
      matched: P,
      mismatches: [...ie]
        .filter(($) => !J.has($))
        .slice(0, 50)
        .map(($) => ({
          id: "",
          name: "",
          expected: $,
          actual: "missing",
        })),
    },
    W = {
      field: "calendar working week",
      compared: 0,
      matched: 0,
      mismatches: [],
    };
  {
    const $ = new Map();
    for (const te of t.activities) {
      const G = r.get(i(te));
      G && !$.has(te.calendarId) && $.set(te.calendarId, G.calendarId);
    }
    const ee = oe(t);
    if (ee && !$.has(ee.id)) {
      const te = oe(e);
      te && $.set(ee.id, te.id);
    }
    for (const [te, G] of $) {
      const Z = calendarFacts(t, te, false),
        le = calendarFacts(e, G),
        ye =
          le.hoursPerWeek > 0 &&
          (Z.assumed || (le.workingDays === Z.workingDays && Math.abs(le.hoursPerWeek - Z.hoursPerWeek) <= 0.01));
      (W.compared++,
        ye
          ? W.matched++
          : W.mismatches.push({
              id: te,
              name: Z.name,
              expected: Z.assumed
                ? "a working week (the source carries no calendar detail)"
                : `${Z.workingDays} days · ${Z.hoursPerWeek} h/week`,
              actual:
                le.hoursPerWeek > 0
                  ? `${le.workingDays} days · ${le.hoursPerWeek} h/week ("${le.name}")`
                  : `no working time ("${le.name}") — the target application cannot schedule on it`,
            }),
        ye &&
          Z.assumed &&
          (W.translated || (W.translated = [])).push({
            id: te,
            name: Z.name,
            note: `the source carries no calendar detail; written as ${le.workingDays} days · ${le.hoursPerWeek} h/week`,
          }));
    }
  }
  const L = [...Object.values(c), z, re, Y, W],
    V = [];
  u.length && V.push(`${u.length} activities could not be found in the target (${u.slice(0, 5).join(", ")}).`);
  const _ = ($) => ($.length > 70 ? $.slice(0, 70) + "…" : $);
  for (const $ of L)
    if ($.matched !== $.compared) {
      const ee = $.mismatches[0];
      V.push(
        `${$.field}: ${$.compared - $.matched} of ${$.compared} differ${ee ? ` (e.g. ${ee.id || ee.name || "item"}: "${_(ee.expected)}" vs "${_(ee.actual)}")` : ""}.`,
      );
    }
  const q = e.activities.length - f;
  return (
    q > 0 && V.push(`${q} extra activities appeared in the target.`),
    {
      passed: V.length === 0,
      checks: L,
      problems: V,
      activityTotal: t.activities.length,
      activityMatched: f,
      relationshipTotal: D.size,
      relationshipMatched: I,
      wbsTotal: U,
      wbsMatched: Math.min(U, O),
      unmatchedActivities: u,
      extraActivities: Math.max(0, q),
    }
  );
}
export { constraintCode, hb, verifyRoundTrip };
