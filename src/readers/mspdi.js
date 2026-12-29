import { normaliseSchedule, xbCalFrom, xbElapsed } from "./mpp-schedule.js";
import {
  formatDateTime,
  parseDateTime,
  parseIsoDuration,
  parseXml,
  toIsoDateTime,
  toNumber,
  xmlChild,
  xmlChildren,
  xmlFlag,
  xmlText,
} from "../core/xml-and-dates.js";
import { calendarToXer } from "../xer/dates-and-calendars.js";
import { parseProjectXml } from "../xer/project-xml.js";
const Jf = {
    Text1: 188743731,
    Text2: 188743734,
    Text3: 188743737,
    Text4: 188743740,
    Text5: 188743743,
    Text6: 188743746,
    Text7: 188743747,
    Text8: 188743748,
    Text9: 188743749,
    Text10: 188743750,
    Text11: 188743997,
    Text12: 188743998,
    Text13: 188743999,
    Text14: 188744e3,
    Text15: 188744001,
    Text16: 188744002,
    Text17: 188744003,
    Text18: 188744004,
    Text19: 188744005,
    Text20: 188744006,
    Text21: 188744007,
    Text22: 188744008,
    Text23: 188744009,
    Text24: 188744010,
    Text25: 188744011,
    Text26: 188744012,
    Text27: 188744013,
    Text28: 188744014,
    Text29: 188744015,
    Text30: 188744016,
    Number1: 188743767,
    Number2: 188743768,
    Number3: 188743769,
    Number4: 188743770,
    Number5: 188743771,
    Number6: 188743982,
    Number7: 188743983,
    Number8: 188743984,
    Number9: 188743985,
    Number10: 188743986,
    Number11: 188743987,
    Number12: 188743988,
    Number13: 188743989,
    Number14: 188743990,
    Number15: 188743991,
    Number16: 188743992,
    Number17: 188743993,
    Number18: 188743994,
    Number19: 188743995,
    Number20: 188743996,
    Flag1: 188743752,
    Flag2: 188743753,
    Flag3: 188743754,
    Flag4: 188743755,
    Flag5: 188743756,
    Flag6: 188743757,
    Flag7: 188743758,
    Flag8: 188743759,
    Flag9: 188743760,
    Flag10: 188743761,
    Flag11: 188743972,
    Flag12: 188743973,
    Flag13: 188743974,
    Flag14: 188743975,
    Flag15: 188743976,
    Flag16: 188743977,
    Flag17: 188743978,
    Flag18: 188743979,
    Flag19: 188743980,
    Flag20: 188743981,
    Date1: 188743945,
    Date2: 188743946,
    Date3: 188743947,
    Date4: 188743948,
    Date5: 188743949,
    Date6: 188743950,
    Date7: 188743951,
    Date8: 188743952,
    Date9: 188743953,
    Date10: 188743954,
    Duration1: 188743783,
    Duration2: 188743784,
    Duration3: 188743785,
    Duration4: 188743955,
    Duration5: 188743956,
    Duration6: 188743957,
    Duration7: 188743958,
    Duration8: 188743959,
    Duration9: 188743960,
    Duration10: 188743961,
    Cost1: 188743786,
    Cost2: 188743787,
    Cost3: 188743788,
    Cost4: 188743938,
    Cost5: 188743939,
    Cost6: 188743940,
    Cost7: 188743941,
    Cost8: 188743942,
    Cost9: 188743943,
    Cost10: 188743944,
    Start1: 188743732,
    Start2: 188743735,
    Start3: 188743738,
    Start4: 188743741,
    Start5: 188743744,
    Start6: 188743962,
    Start7: 188743964,
    Start8: 188743966,
    Start9: 188743968,
    Start10: 188743970,
    Finish1: 188743733,
    Finish2: 188743736,
    Finish3: 188743739,
    Finish4: 188743742,
    Finish5: 188743745,
    Finish6: 188743963,
    Finish7: 188743965,
    Finish8: 188743967,
    Finish9: 188743969,
    Finish10: 188743971,
    OutlineCode1: 188744096,
    OutlineCode2: 188744098,
    OutlineCode3: 188744100,
    OutlineCode4: 188744102,
    OutlineCode5: 188744104,
    OutlineCode6: 188744106,
    OutlineCode7: 188744108,
    OutlineCode8: 188744110,
    OutlineCode9: 188744112,
    OutlineCode10: 188744114,
  },
  Wj = Object.fromEntries(Object.entries(Jf).map(([t, e]) => [e, t])),
  qj = ["activity id", "p6 activity id", "xerbrij activity id", "activity_id", "act id"];
function om(t) {
  const e = /^(\d{1,2}):(\d{2})/.exec(t || "");
  return e ? +e[1] * 60 + +e[2] : null;
}
function readMspdi(t, e) {
  const i = parseXml(e).documentElement;
  if (i.localName !== "Project") throw new Error("This is not a Microsoft Project XML file.");
  const o = [],
    r = xmlText(i, "Title") || xmlText(i, "Name").replace(/\.(xml|mpp)$/i, "") || t.replace(/\.[^.]+$/, ""),
    c = toNumber(xmlText(i, "MinutesPerDay"), 480),
    d = {
      sourceKind: "mspdi",
      sourceName: t,
      sourceVersion: `MSPDI save version ${xmlText(i, "SaveVersion") || "?"}`,
      projectId:
        r
          .replace(/[^A-Za-z0-9_.-]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 20)
          .toUpperCase() || "PROJECT",
      projectName: r,
      dataDate: toIsoDateTime(xmlText(i, "StatusDate")),
      plannedStart: toIsoDateTime(xmlText(i, "StartDate")),
      plannedFinish: toIsoDateTime(xmlText(i, "FinishDate")),
      currency: xmlText(i, "CurrencyCode") || "EUR",
      wbs: [],
      activities: [],
      relationships: [],
      calendars: [],
      resources: [],
      assignments: [],
      originalText: e,
    },
    u = new Map();
  for (const L of xmlChildren(xmlChild(i, "ExtendedAttributes"), "ExtendedAttribute")) {
    const V = toNumber(xmlText(L, "FieldID"));
    V &&
      u.set(V, {
        name: xmlText(L, "FieldName"),
        alias: xmlText(L, "Alias"),
      });
  }
  const f = (L) => u.get(L)?.alias || u.get(L)?.name || Wj[L] || String(L);
  d.p6Origin = [...u.values()].some((L) => L.alias === "P6 Original Duration");
  let A = null;
  for (const [L, V] of u)
    if (qj.includes((V.alias || "").trim().toLowerCase())) {
      A = L;
      break;
    }
  let p = null;
  for (const [L, V] of u)
    if ((V.alias || "").trim().toLowerCase() === "p6 activity type") {
      p = L;
      break;
    }
  const g = new Set([
      "Task Dependent",
      "Resource Dependent",
      "Level of Effort",
      "WBS Summary",
      "Start Milestone",
      "Finish Milestone",
    ]),
    m = xmlText(i, "CalendarUID") || "1",
    w = xmlChildren(xmlChild(i, "Calendars"), "Calendar"),
    v = new Map(),
    y = new Map();
  w.forEach((L) => y.set(xmlText(L, "UID"), L));
  const xbEff = (() => {
    let eng = null;
    try {
      eng = new calendarToXer(parseProjectXml(e), 5000);
    } catch {}
    return (id) => {
      try {
        return eng && eng.p.calendars.has(+id) ? xbCalFrom(eng.effective(+id)) : null;
      } catch {
        return null;
      }
    };
  })();
  const x = (L, V = 0) => {
    const _ = xmlText(L, "UID");
    if (v.has(_)) return v.get(_);
    const q = xmlText(L, "BaseCalendarUID"),
      $ = q && q !== "-1" && y.has(q) && V < 10 ? x(y.get(q), V + 1) : null,
      ee = {};
    let te = false;
    for (const xe of xmlChildren(xmlChild(L, "WeekDays"), "WeekDay")) {
      const Je = toNumber(xmlText(xe, "DayType"));
      if (Je < 1 || Je > 7) continue;
      if (((te = true), !xmlFlag(xmlText(xe, "DayWorking")))) {
        ee[Je] = [];
        continue;
      }
      const $e = [];
      for (const X of xmlChildren(xmlChild(xe, "WorkingTimes"), "WorkingTime")) {
        const He = om(xmlText(X, "FromTime")),
          tt = om(xmlText(X, "ToTime"));
        He != null && tt != null && $e.push([He, tt === 0 ? 1440 : tt]);
      }
      ee[Je] = $e.length
        ? $e
        : [
            [480, 720],
            [780, 1020],
          ];
    }
    const G = te
      ? ee
      : $?.weekPattern || {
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
    for (let xe = 1; xe <= 7; xe++) G[xe] || (G[xe] = []);
    const Z = new Set($?.exceptionDates || []),
      le = [...($?.workingExceptions || [])];
    let ye = 0;
    for (const xe of xmlChildren(xmlChild(L, "Exceptions"), "Exception")) {
      const Je = xmlChild(xe, "TimePeriod"),
        $e = toIsoDateTime(xmlText(Je, "FromDate")).slice(0, 10),
        X = toIsoDateTime(xmlText(Je, "ToDate")).slice(0, 10);
      if (!$e) continue;
      toNumber(xmlText(xe, "Type"), 1) !== 1 && toNumber(xmlText(xe, "Occurrences"), 1) > 1 && ye++;
      const tt = xmlFlag(xmlText(xe, "DayWorking")),
        je = [];
      if (tt)
        for (const ze of xmlChildren(xmlChild(xe, "WorkingTimes"), "WorkingTime")) {
          const Pe = om(xmlText(ze, "FromTime")),
            ge = om(xmlText(ze, "ToTime"));
          Pe != null && ge != null && je.push([Pe, ge === 0 ? 1440 : ge]);
        }
      let Ae = parseDateTime($e);
      const Ie = parseDateTime(X || $e);
      let de = 0;
      for (; Ae <= Ie && de++ < 2e4;) {
        const ze = formatDateTime(Ae).slice(0, 10);
        (tt
          ? (Z.delete(ze),
            le.push({
              date: ze,
              intervals: je,
            }))
          : Z.add(ze),
          (Ae += 864e5));
      }
    }
    const effc = xbEff(_);
    effc &&
      (Object.assign(G, effc.weekPattern),
      Z.clear(),
      effc.exceptionDates.forEach((q) => Z.add(q)),
      (le.length = 0),
      le.push(...effc.workingExceptions));
    const ae = Object.values(G).filter((xe) => xe.length).length,
      we = {
        id: _,
        name: xmlText(L, "Name") || `Calendar ${_}`,
        hoursPerDay: c / 60,
        hoursPerWeek: toNumber(xmlText(i, "MinutesPerWeek"), 2400) / 60,
        isDefault: _ === m,
        workingDays: ae || 5,
        exceptions: Z.size,
        exceptionDates: [...Z].sort(),
        weekPattern: G,
        workingExceptions: le,
        baseCalendarId: $ ? $.id : undefined,
        sourceId: _,
      };
    return (v.set(_, we), we);
  };
  (w.forEach((L) => x(L)), (d.calendars = w.map((L) => v.get(xmlText(L, "UID")))));
  const k = [];
  for (const L of xmlChildren(xmlChild(i, "Tasks"), "Task")) {
    if (xmlFlag(xmlText(L, "IsNull"))) continue;
    const V = xmlText(L, "UID");
    V !== "" &&
      k.push({
        el: L,
        uid: V,
        id: xmlText(L, "ID", V),
        name: xmlText(L, "Name"),
        level: toNumber(xmlText(L, "OutlineLevel"), 1),
        outline: xmlText(L, "OutlineNumber"),
        wbs: xmlText(L, "WBS"),
        summaryFlag: xmlFlag(xmlText(L, "Summary")),
      });
  }
  const j = new Set();
  for (let L = 0; L < k.length; L++) L + 1 < k.length && k[L + 1].level > k[L].level && j.add(k[L].uid);
  let S = 0;
  for (const L of k) L.summaryFlag !== j.has(L.uid) && L.uid !== "0" && S++;
  S &&
    o.push({
      code: "mspdi-summary-flag",
      severity: "info",
      message: `${S} tasks had a Summary flag that disagreed with the outline structure; the outline structure was used.`,
      hint: "",
    });
  const N = (L) => L.uid === "0" || j.has(L.uid) || L.summaryFlag,
    D = k.find((L) => L.uid === "0" && L.level === 0),
    T = {
      id: "W0",
      code: xmlText(D?.el || null, "WBS") || d.projectId,
      name: D?.name || d.projectName,
      parentId: null,
      sourceId: "0",
      isProjectNode: true,
    };
  (d.wbs.push(T), D && D.name && (d.projectName = D.name));
  const I = [
      {
        level: 0,
        wbsId: T.id,
      },
    ],
    M = new Map(),
    z = [],
    U = d.calendars.find((L) => L.isDefault)?.id || d.calendars[0]?.id || "1",
    O = new Set(),
    re = [],
    oe = new Set(k.filter((L) => N(L) && !(L.uid === "0" && L.level === 0)).map((L) => L.uid)),
    ie = new Set();
  for (const L of k)
    for (const V of xmlChildren(L.el, "PredecessorLink")) {
      const _ = xmlText(V, "PredecessorUID");
      oe.has(_) && ie.add(_);
    }
  for (const L of k) {
    if (L.uid === "0" && L.level === 0) continue;
    for (; I.length > 1 && I[I.length - 1].level >= L.level;) I.pop();
    const V = I[I.length - 1].wbsId;
    if (N(L)) {
      const _ = {
        id: `W${L.uid}`,
        code: L.wbs || L.outline || L.id,
        name: L.name || `Summary ${L.id}`,
        parentId: V,
        sourceId: L.id,
        sequence: d.wbs.length,
      };
      (d.wbs.push(_),
        I.push({
          level: L.level,
          wbsId: _.id,
        }),
        (xmlChildren(L.el, "PredecessorLink").length > 0 || ie.has(L.uid)) && z.push(L),
        re.push({
          r: L,
          wbsId: _.id,
          isSummaryTask: true,
        }));
    } else
      re.push({
        r: L,
        wbsId: V,
        isSummaryTask: false,
      });
  }
  const J = new Set(xmlChildren(xmlChild(i, "Assignments"), "Assignment").map((L) => xmlText(L, "TaskUID")));
  for (const { r: L, wbsId: V, isSummaryTask: _ } of re) {
    const q =
      _ &&
      (z.includes(L) ||
        J.has(L.uid) ||
        xmlText(L.el, "Deadline") !== "" ||
        ((xmlText(L.el, "ConstraintType") || "0") !== "0" && xmlText(L.el, "ConstraintDate") !== ""));
    if (_ && !q) continue;
    const $ = L.el;
    let ee = "";
    if (A != null)
      for (const Je of xmlChildren($, "ExtendedAttribute"))
        toNumber(xmlText(Je, "FieldID")) === A && (ee = xmlText(Je, "Value").trim());
    if ((ee || (ee = _ ? `S${L.uid}` : `T${L.uid}`), O.has(ee))) {
      let Je = 2;
      for (; O.has(`${ee}-${Je}`);) Je++;
      ee = `${ee}-${Je}`;
    }
    O.add(ee);
    const te = parseIsoDuration(xmlText($, "Duration")),
      G = toNumber(xmlText($, "PercentComplete")),
      Z = xmlText($, "RemainingDuration"),
      le = {};
    let ye = "",
      xbHd = false;
    for (const Je of xmlChildren($, "ExtendedAttribute")) {
      const $e = toNumber(xmlText(Je, "FieldID"));
      if ($e === A) continue;
      const X = xmlText(Je, "Value") || xmlText(Je, "ValueID");
      if ($e === p) {
        const hv = X.trim().replace(/ \(date held\)$/, "");
        hv !== X.trim() && (xbHd = true);
        g.has(hv) && (ye = hv);
        continue;
      }
      $e && X && (le[f($e)] = X);
    }
    const ae = xmlFlag(xmlText($, "Milestone")),
      we = xmlText($, "ConstraintType") || "0",
      xe = {
        id: ee,
        uid: L.uid,
        sourceId: L.id,
        name: L.name || `Task ${L.id}`,
        wbsId: V,
        outline: L.outline,
        summary: false,
        milestone: ae,
        activityType: _
          ? "WBS Summary"
          : ye && ye.includes("Milestone") === (ae && te === 0)
            ? ye
            : ae
              ? te === 0 && /finish|complete|end/i.test(L.name)
                ? "Finish Milestone"
                : "Start Milestone"
              : "Task Dependent",
        calendarId: xmlText($, "CalendarUID") && xmlText($, "CalendarUID") !== "-1" ? xmlText($, "CalendarUID") : U,
        durationHours: te,
        remainingHours: Z ? parseIsoDuration(Z) : Math.max(0, te * (1 - G / 100)),
        percentComplete: G,
        start: toIsoDateTime(xmlText($, "Start")),
        finish: toIsoDateTime(xmlText($, "Finish")),
        actualStart: toIsoDateTime(xmlText($, "ActualStart")),
        actualFinish: toIsoDateTime(xmlText($, "ActualFinish")),
        constraintType: we,
        constraintDate: toIsoDateTime(xmlText($, "ConstraintDate")),
        deadline: toIsoDateTime(xmlText($, "Deadline")),
        totalFloatHours: xmlText($, "TotalSlack") !== "" ? toNumber(xmlText($, "TotalSlack")) / 600 : null,
        freeFloatHours: xmlText($, "FreeSlack") !== "" ? toNumber(xmlText($, "FreeSlack")) / 600 : null,
        notes: xmlText($, "Notes"),
        manual: xmlFlag(xmlText($, "Manual")),
        elapsed: [6, 8, 10, 12, 38, 40, 42, 44].includes(toNumber(xmlText($, "DurationFormat"), 7)),
        inactive: xmlText($, "Active") === "0",
        codes: le,
        earlyStart: toIsoDateTime(xmlText($, "EarlyStart")),
        earlyFinish: toIsoDateTime(xmlText($, "EarlyFinish")),
        lateStart: toIsoDateTime(xmlText($, "LateStart")),
        lateFinish: toIsoDateTime(xmlText($, "LateFinish")),
        baselineStart: "",
        baselineFinish: "",
        outlineLevel: L.level,
        wbsCode: L.wbs,
        critical: xmlFlag(xmlText($, "Critical")),
      };
    for (const Je of xmlChildren($, "Baseline"))
      xmlText(Je, "Number") === "0" &&
        ((xe.baselineStart = toIsoDateTime(xmlText(Je, "Start"))),
        (xe.baselineFinish = toIsoDateTime(xmlText(Je, "Finish"))));
    if (xbHd && xe.constraintType === "4") ((xe.constraintType = "0"), (xe.constraintDate = ""));
    if (xe.codes["P6 Original Duration"]) {
      const od = parseIsoDuration(xe.codes["P6 Original Duration"]);
      const run = xe.actualStart && !xe.actualFinish && G < 100,
        pc = od > 0 ? (100 * (od - (xe.remainingHours || 0))) / od : NaN;
      od > 0 &&
        (!run || (pc >= 0 && pc < 100)) &&
        ((xe.durationHours = od), run && (xe.percentComplete = Math.round(pc * 1e4) / 1e4));
      delete xe.codes["P6 Original Duration"];
    }
    (xe.finish || (xe.finish = xe.start), d.activities.push(xe), M.set(L.uid, ee));
  }
  z.length &&
    o.push({
      code: "mspdi-summary-logic",
      severity: "info",
      message: `${z.length} summary tasks carry relationships; each is kept as a WBS Summary activity so the logic is not lost.`,
      hint: "",
    });
  const P = {
    0: "FF",
    1: "FS",
    2: "SF",
    3: "SS",
  };
  let Y = 0;
  for (const { r: L } of re) {
    const V = M.get(L.uid);
    if (V)
      for (const _ of xmlChildren(L.el, "PredecessorLink")) {
        const q = M.get(xmlText(_, "PredecessorUID"));
        if (!q) {
          Y++;
          continue;
        }
        const $ = toNumber(xmlText(_, "LinkLag")),
          ee = toNumber(xmlText(_, "LagFormat"), 7),
          pct = [19, 20, 51, 52].includes(ee),
          te = pct ? 0 : $ / 600;
        d.relationships.push({
          id: `${q}>${V}`,
          predecessorId: q,
          successorId: V,
          type: P[xmlText(_, "Type")] || "FS",
          lagHours: te,
          ...(pct
            ? {
                lagKind: "percent",
                lagRaw: $,
              }
            : $ && [6, 8, 10, 12, 38, 40, 42, 44].includes(ee)
              ? {
                  lagKind: "elapsed",
                  lagRaw: te,
                }
              : {}),
          external: xmlFlag(xmlText(_, "CrossProject")),
        });
      }
  }
  Y &&
    o.push({
      code: "mspdi-link-to-summary",
      severity: "warning",
      message: `${Y} relationships point at summary tasks without logic of their own and could not be attached.`,
      hint: "",
    });
  for (const L of xmlChildren(xmlChild(i, "Resources"), "Resource")) {
    const V = xmlText(L, "UID");
    if (!V || V === "0" || xmlFlag(xmlText(L, "IsNull"))) continue;
    const _ = toNumber(xmlText(L, "Type"), 1);
    d.resources.push({
      id: V,
      name: xmlText(L, "Name") || `Resource ${V}`,
      type: xmlFlag(xmlText(L, "IsCostResource")) || _ === 2 ? "cost" : _ === 0 ? "material" : "labor",
      email: xmlText(L, "EmailAddress"),
      maxUnits: toNumber(xmlText(L, "MaxUnits"), 1),
      standardRate: toNumber(xmlText(L, "StandardRate")),
    });
  }
  const W = new Set(d.resources.map((L) => L.id));
  for (const L of xmlChildren(xmlChild(i, "Assignments"), "Assignment")) {
    const V = M.get(xmlText(L, "TaskUID")),
      _ = xmlText(L, "ResourceUID");
    !V ||
      !W.has(_) ||
      d.assignments.push({
        id: xmlText(L, "UID"),
        activityId: V,
        resourceId: _,
        units: toNumber(xmlText(L, "Units"), 1),
        plannedHours: parseIsoDuration(xmlText(L, "Work")),
        actualHours: parseIsoDuration(xmlText(L, "ActualWork")),
        remainingHours: parseIsoDuration(xmlText(L, "RemainingWork")),
        plannedCost: toNumber(xmlText(L, "Cost")),
        actualCost: toNumber(xmlText(L, "ActualCost")),
      });
  }
  xbElapsed(d, o);
  return (
    o.push(...normaliseSchedule(d)),
    {
      schedule: d,
      findings: o,
    }
  );
}
export { Jf, qj, readMspdi };
