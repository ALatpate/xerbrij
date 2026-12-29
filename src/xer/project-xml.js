import { DateParts } from "./dates-and-calendars.js";
const wb = {
    188743731: "Text1",
    188743732: "Start1",
    188743733: "Finish1",
    188743734: "Text2",
    188743735: "Start2",
    188743736: "Finish2",
    188743737: "Text3",
    188743738: "Start3",
    188743739: "Finish3",
    188743740: "Text4",
    188743741: "Start4",
    188743742: "Finish4",
    188743743: "Text5",
    188743744: "Start5",
    188743745: "Finish5",
    188743746: "Text6",
    188743747: "Text7",
    188743748: "Text8",
    188743749: "Text9",
    188743750: "Text10",
    188743752: "Flag1",
    188743753: "Flag2",
    188743754: "Flag3",
    188743755: "Flag4",
    188743756: "Flag5",
    188743757: "Flag6",
    188743758: "Flag7",
    188743759: "Flag8",
    188743760: "Flag9",
    188743761: "Flag10",
    188743767: "Number1",
    188743768: "Number2",
    188743769: "Number3",
    188743770: "Number4",
    188743771: "Number5",
    188743783: "Duration1",
    188743784: "Duration2",
    188743785: "Duration3",
    188743786: "Cost1",
    188743787: "Cost2",
    188743788: "Cost3",
    188743938: "Cost4",
    188743939: "Cost5",
    188743940: "Cost6",
    188743941: "Cost7",
    188743942: "Cost8",
    188743943: "Cost9",
    188743944: "Cost10",
    188743945: "Date1",
    188743946: "Date2",
    188743947: "Date3",
    188743948: "Date4",
    188743949: "Date5",
    188743950: "Date6",
    188743951: "Date7",
    188743952: "Date8",
    188743953: "Date9",
    188743954: "Date10",
    188743955: "Duration4",
    188743956: "Duration5",
    188743957: "Duration6",
    188743958: "Duration7",
    188743959: "Duration8",
    188743960: "Duration9",
    188743961: "Duration10",
    188743962: "Start6",
    188743963: "Finish6",
    188743964: "Start7",
    188743965: "Finish7",
    188743966: "Start8",
    188743967: "Finish8",
    188743968: "Start9",
    188743969: "Finish9",
    188743970: "Start10",
    188743971: "Finish10",
    188743972: "Flag11",
    188743973: "Flag12",
    188743974: "Flag13",
    188743975: "Flag14",
    188743976: "Flag15",
    188743977: "Flag16",
    188743978: "Flag17",
    188743979: "Flag18",
    188743980: "Flag19",
    188743981: "Flag20",
    188743982: "Number6",
    188743983: "Number7",
    188743984: "Number8",
    188743985: "Number9",
    188743986: "Number10",
    188743987: "Number11",
    188743988: "Number12",
    188743989: "Number13",
    188743990: "Number14",
    188743991: "Number15",
    188743992: "Number16",
    188743993: "Number17",
    188743994: "Number18",
    188743995: "Number19",
    188743996: "Number20",
    188743997: "Text11",
    188743998: "Text12",
    188743999: "Text13",
    188744e3: "Text14",
    188744001: "Text15",
    188744002: "Text16",
    188744003: "Text17",
    188744004: "Text18",
    188744005: "Text19",
    188744006: "Text20",
    188744007: "Text21",
    188744008: "Text22",
    188744009: "Text23",
    188744010: "Text24",
    188744011: "Text25",
    188744012: "Text26",
    188744013: "Text27",
    188744014: "Text28",
    188744015: "Text29",
    188744016: "Text30",
    188744096: "Outline Code1",
    188744098: "Outline Code2",
    188744100: "Outline Code3",
    188744102: "Outline Code4",
    188744104: "Outline Code5",
    188744106: "Outline Code6",
    188744108: "Outline Code7",
    188744110: "Outline Code8",
    188744112: "Outline Code9",
    188744114: "Outline Code10",
  },
  xb = {
    3: ["minutes", false],
    35: ["minutes", false],
    4: ["minutes", true],
    36: ["minutes", true],
    5: ["hours", false],
    37: ["hours", false],
    6: ["hours", true],
    38: ["hours", true],
    7: ["days", false],
    39: ["days", false],
    53: ["days", false],
    21: ["days", false],
    8: ["days", true],
    40: ["days", true],
    9: ["weeks", false],
    41: ["weeks", false],
    10: ["weeks", true],
    42: ["weeks", true],
    11: ["months", false],
    43: ["months", false],
    12: ["months", true],
    44: ["months", true],
    19: ["percent", false],
    51: ["percent", false],
    20: ["percent", true],
    52: ["percent", true],
  },
  jb = {
    0: "As Soon As Possible",
    1: "As Late As Possible",
    2: "Must Start On",
    3: "Must Finish On",
    4: "Start No Earlier Than",
    5: "Start No Later Than",
    6: "Finish No Earlier Than",
    7: "Finish No Later Than",
  },
  NS = {
    0: "FF",
    1: "FS",
    2: "SF",
    3: "SS",
  },
  MS = {
    1: "minute",
    2: "hour",
    3: "day",
    4: "week",
    5: "month",
    7: "year",
    8: "material",
  };
function IS(t) {
  const e = (t || "").toLowerCase(),
    n = [
      ["outline code", "outline_code"],
      ["text", "text"],
      ["number", "number"],
      ["cost", "cost"],
      ["date", "date"],
      ["start", "start"],
      ["finish", "finish"],
      ["duration", "duration"],
      ["flag", "flag"],
    ];
  for (const [i, o] of n) if (e.startsWith(i)) return o;
  return "";
}
const ISO_DURATION =
  /^(-)?P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;
function durationHours(t) {
  if (!t) return 0;
  const e = ISO_DURATION.exec(t.trim());
  if (!e) return 0;
  const n = (o) => (e[o] ? parseFloat(e[o]) : 0);
  let i = n(4) * 7 * 24 + n(5) * 24 + n(6) + n(7) / 60 + n(8) / 3600 + n(2) * 365 * 24 + n(3) * 30 * 24;
  return e[1] ? -i : i;
}
function parseLocalDate(t) {
  if (!t) return null;
  t = t.trim();
  let e = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(t);
  return e
    ? DateParts.make(+e[1], +e[2], +e[3], +e[4], +e[5], +e[6])
    : ((e = /^(\d{4})-(\d{2})-(\d{2})/.exec(t)), e ? DateParts.make(+e[1], +e[2], +e[3]) : null);
}
function Sb(t) {
  if (!t) return null;
  const e = t.trim().split(":"),
    n = (parseInt(e[0], 10) || 0) % 24,
    i = (e.length > 1 && parseInt(e[1], 10)) || 0;
  return n * 60 + i;
}
function parseProjectXml(t) {
  const e = new DOMParser().parseFromString(t, "application/xml");
  if (e.querySelector("parsererror"))
    throw new Error("This does not look like valid XML. In Microsoft Project use File > Save As > XML Format (*.xml).");
  const i = e.documentElement;
  if (!i || i.localName !== "Project")
    throw new Error(
      "Not a Microsoft Project XML file (expected a <Project> root). Use File > Save As > XML Format (*.xml).",
    );
  const o = (D, T) => {
      const I = [];
      if (!D) return I;
      for (const M of D.children) M.localName === T && I.push(M);
      return I;
    },
    r = (D, T) => {
      if (!D) return null;
      for (const I of D.children) if (I.localName === T) return I;
      return null;
    },
    c = (D, T) => {
      const I = r(D, T);
      return I ? I.textContent.trim() : null;
    },
    d = (D, T) => c(D, T) || "",
    u = (D, T) => {
      const I = c(D, T);
      if (I == null || I === "") return null;
      const M = parseFloat(I);
      return isNaN(M) ? null : Math.trunc(M);
    },
    f = (D, T, I) => {
      const M = u(D, T);
      return M ?? I;
    },
    A = (D, T, I = 0) => {
      const M = c(D, T);
      if (M == null || M === "") return I;
      const z = parseFloat(M);
      return isNaN(z) ? I : z;
    },
    p = (D, T, I) => {
      const M = c(D, T);
      if (M == null) return I;
      const z = M.toLowerCase();
      return z === "1" || z === "true" || z === "yes";
    },
    g = (D, T) => parseLocalDate(c(D, T)),
    m = (D, T) => {
      const I = c(D, T);
      return I ? durationHours(I) : 0;
    },
    w = (D) => {
      const T = [];
      for (const I of o(D, "WorkingTime")) {
        const M = Sb(c(I, "FromTime")),
          z = Sb(c(I, "ToTime"));
        M != null && z != null && T.push([M, z === 0 ? 1440 : z]);
      }
      return T;
    },
    v = {
      name: d(i, "Name") || d(i, "Title") || "Project",
      title: d(i, "Title"),
      author: d(i, "Author"),
      startDate: g(i, "StartDate"),
      finishDate: g(i, "FinishDate"),
      currentDate: g(i, "CurrentDate"),
      statusDate: g(i, "StatusDate"),
      creationDate: g(i, "CreationDate"),
      calendarUid: u(i, "CalendarUID"),
      minutesPerDay: f(i, "MinutesPerDay", 480) || 480,
      minutesPerWeek: f(i, "MinutesPerWeek", 2400) || 2400,
      daysPerMonth: f(i, "DaysPerMonth", 20) || 20,
      currencyCode: d(i, "CurrencyCode"),
      currencySymbol: d(i, "CurrencySymbol"),
      currencyDigits: f(i, "CurrencyDigits", 2),
      defaultTaskType: f(i, "DefaultTaskType", 0),
      honorConstraints: p(i, "HonorConstraints", true),
      calendars: new Map(),
      tasks: [],
      resources: new Map(),
      assignments: [],
      extFieldDefs: new Map(),
      outlineCodes: new Map(),
      sourcePath: "",
    },
    y = r(i, "ExtendedAttributes");
  if (y)
    for (const D of o(y, "ExtendedAttribute")) {
      const T = u(D, "FieldID");
      T != null &&
        v.extFieldDefs.set(T, {
          fieldId: T,
          fieldName: d(D, "FieldName"),
          alias: d(D, "Alias"),
        });
    }
  const x = r(i, "OutlineCodes");
  if (x)
    for (const D of o(x, "OutlineCode")) {
      const T = u(D, "FieldID");
      if (T == null) continue;
      const I = {
          fieldId: T,
          fieldName: d(D, "FieldName"),
          alias: d(D, "Alias"),
          values: new Map(),
        },
        M = r(D, "Values");
      if (M)
        for (const z of o(M, "Value")) {
          const U = u(z, "ValueID");
          U != null &&
            I.values.set(U, {
              valueId: U,
              value: d(z, "Value"),
              parentValueId: u(z, "ParentValueID"),
              description: d(z, "Description"),
            });
        }
      v.outlineCodes.set(T, I);
    }
  const k = r(i, "Calendars");
  if (k)
    for (const D of o(k, "Calendar")) {
      const T = u(D, "UID");
      if (T == null) continue;
      const I = {
        uid: T,
        name: d(D, "Name") || "Calendar " + T,
        isBase: p(D, "IsBaseCalendar", true),
        baseUid: u(D, "BaseCalendarUID"),
        weekdays: {},
        exceptions: [],
        workWeeks: [],
      };
      I.baseUid != null && I.baseUid < 0 && (I.baseUid = null);
      const M = r(D, "WeekDays");
      if (M)
        for (const O of o(M, "WeekDay")) {
          const re = f(O, "DayType", 0),
            oe = p(O, "DayWorking", false),
            ie = w(r(O, "WorkingTimes"));
          if (re >= 1 && re <= 7)
            I.weekdays[re] = oe
              ? ie.length
                ? ie
                : [
                    [480, 720],
                    [780, 1020],
                  ]
              : null;
          else if (re === 0) {
            const J = r(O, "TimePeriod"),
              P = g(J, "FromDate"),
              Y = g(J, "ToDate");
            P &&
              Y &&
              I.exceptions.push({
                from: P,
                to: Y,
                working: oe,
                ranges: ie,
                name: "",
                recType: 0,
                period: 1,
              });
          }
        }
      const z = r(D, "Exceptions");
      if (z)
        for (const O of o(z, "Exception")) {
          const re = r(O, "TimePeriod"),
            oe = g(re, "FromDate"),
            ie = g(re, "ToDate");
          oe &&
            ie &&
            I.exceptions.push({
              from: oe,
              to: ie,
              working: p(O, "DayWorking", false),
              ranges: w(r(O, "WorkingTimes")),
              name: d(O, "Name"),
              recType: f(O, "Type", 0),
              period: f(O, "Period", 1) || 1,
              occurrences: u(O, "Occurrences"),
              daysOfWeek: f(O, "DaysOfWeek", 0),
              month: u(O, "Month"),
              monthDay: u(O, "MonthDay"),
              monthItem: u(O, "MonthItem"),
              monthPosition: u(O, "MonthPosition"),
            });
        }
      const U = r(D, "WorkWeeks");
      if (U)
        for (const O of o(U, "WorkWeek")) {
          const re = r(O, "TimePeriod"),
            oe = g(re, "FromDate"),
            ie = g(re, "ToDate");
          if (!(oe && ie)) continue;
          const J = {
              from: oe,
              to: ie,
              name: d(O, "Name"),
              days: {},
            },
            P = r(O, "WeekDays");
          if (P)
            for (const Y of o(P, "WeekDay")) {
              const W = f(Y, "DayType", 0);
              if (W >= 1 && W <= 7) {
                const L = w(r(Y, "WorkingTimes"));
                J.days[W] = p(Y, "DayWorking", false)
                  ? L.length
                    ? L
                    : [
                        [480, 720],
                        [780, 1020],
                      ]
                  : null;
              }
            }
          I.workWeeks.push(J);
        }
      v.calendars.set(T, I);
    }
  const j = r(i, "Tasks");
  if (j)
    for (const D of o(j, "Task")) {
      const T = u(D, "UID");
      if (T == null) continue;
      const I = xb[f(D, "DurationFormat", 7)] || ["days", false],
        M = {
          uid: T,
          id: f(D, "ID", 0),
          name: d(D, "Name"),
          isNull: p(D, "IsNull", false),
          outlineLevel: f(D, "OutlineLevel", 1),
          outlineNumber: d(D, "OutlineNumber"),
          wbs: d(D, "WBS"),
          summary: p(D, "Summary", false),
          milestone: p(D, "Milestone", false),
          external: p(D, "ExternalTask", false),
          active: p(D, "Active", true),
          manual: p(D, "Manual", false),
          taskType: f(D, "Type", v.defaultTaskType),
          effortDriven: p(D, "EffortDriven", false),
          estimated: p(D, "Estimated", false),
          critical: p(D, "Critical", false),
          durationHours: m(D, "Duration"),
          durationFormat: f(D, "DurationFormat", 7),
          elapsed: I[1],
          start: g(D, "Start"),
          finish: g(D, "Finish"),
          earlyStart: g(D, "EarlyStart"),
          earlyFinish: g(D, "EarlyFinish"),
          lateStart: g(D, "LateStart"),
          lateFinish: g(D, "LateFinish"),
          actualStart: g(D, "ActualStart"),
          actualFinish: g(D, "ActualFinish"),
          remainingDurationHours: c(D, "RemainingDuration") ? durationHours(c(D, "RemainingDuration")) : null,
          actualDurationHours: m(D, "ActualDuration"),
          percentComplete: A(D, "PercentComplete"),
          percentWorkComplete: A(D, "PercentWorkComplete"),
          physicalPercentComplete: A(D, "PhysicalPercentComplete"),
          workHours: m(D, "Work"),
          actualWorkHours: m(D, "ActualWork"),
          remainingWorkHours: m(D, "RemainingWork"),
          cost: A(D, "Cost"),
          actualCost: A(D, "ActualCost"),
          remainingCost: A(D, "RemainingCost"),
          fixedCost: A(D, "FixedCost"),
          fixedCostAccrual: f(D, "FixedCostAccrual", 2),
          constraintType: f(D, "ConstraintType", 0),
          constraintDate: g(D, "ConstraintDate"),
          deadline: g(D, "Deadline"),
          calendarUid: (() => {
            const z = u(D, "CalendarUID");
            return z != null && z >= 0 ? z : null;
          })(),
          ignoreResourceCalendar: p(D, "IgnoreResourceCalendar", false),
          priority: f(D, "Priority", 500),
          notes: d(D, "Notes"),
          createDate: g(D, "CreateDate"),
          predecessors: [],
          extValues: [],
          outlineCodes: [],
          baselines: new Map(),
          totalSlackHours: c(D, "TotalSlack") ? parseFloat(c(D, "TotalSlack")) / 600 : null,
          freeSlackHours: c(D, "FreeSlack") ? parseFloat(c(D, "FreeSlack")) / 600 : null,
          levelingDelayHours: c(D, "LevelingDelay") ? parseFloat(c(D, "LevelingDelay")) / 600 : 0,
          stop: g(D, "Stop"),
          resume: g(D, "Resume"),
        };
      for (const z of o(D, "PredecessorLink")) {
        const U = u(z, "PredecessorUID");
        if (U == null) continue;
        const O = xb[f(z, "LagFormat", 7)] || ["days", false],
          re = A(z, "LinkLag", 0),
          oe = {
            predUid: U,
            type: NS[f(z, "Type", 1)] || "FS",
            crossProject: p(z, "CrossProject", false),
            crossProjectName: d(z, "CrossProjectName"),
            elapsed: O[1],
          };
        (O[0] === "percent"
          ? ((oe.lagUnit = O[1] ? "epercent" : "percent"), (oe.lagValue = re))
          : ((oe.lagUnit = "hours"), (oe.lagValue = re / 600)),
          M.predecessors.push(oe));
      }
      for (const z of o(D, "ExtendedAttribute")) {
        const U = u(z, "FieldID");
        U != null &&
          M.extValues.push({
            fieldId: U,
            value: c(z, "Value"),
            valueId: u(z, "ValueID"),
          });
      }
      for (const z of o(D, "OutlineCode")) {
        const U = u(z, "FieldID"),
          O = u(z, "ValueID");
        U != null && O != null && M.outlineCodes.push([U, O]);
      }
      for (const z of o(D, "Baseline")) {
        const U = f(z, "Number", 0),
          O = c(z, "Duration");
        M.baselines.set(U, {
          number: U,
          start: g(z, "Start"),
          finish: g(z, "Finish"),
          durationHours: O ? durationHours(O) : null,
        });
      }
      v.tasks.push(M);
    }
  const S = r(i, "Resources");
  if (S)
    for (const D of o(S, "Resource")) {
      const T = u(D, "UID");
      if (T == null) continue;
      const I = f(D, "Type", 1),
        M = {
          uid: T,
          id: f(D, "ID", 0),
          name: d(D, "Name"),
          type: I,
          isCostResource: p(D, "IsCostResource", false) || I === 2,
          isNull: p(D, "IsNull", false),
          isGeneric: p(D, "IsGeneric", false),
          isInactive: p(D, "IsInactive", false),
          initials: d(D, "Initials"),
          group: d(D, "Group"),
          code: d(D, "Code"),
          email: d(D, "EmailAddress"),
          maxUnits: A(D, "MaxUnits", 1),
          standardRate: A(D, "StandardRate"),
          standardRateFormat: f(D, "StandardRateFormat", 2),
          calendarUid: (() => {
            const U = u(D, "CalendarUID");
            return U != null && U >= 0 ? U : null;
          })(),
          materialLabel: d(D, "MaterialLabel"),
          notes: d(D, "Notes"),
          rates: [],
        },
        z = r(D, "Rates");
      if (z)
        for (const U of o(z, "Rate"))
          f(U, "RateTable", 0) === 0 &&
            M.rates.push({
              from: g(U, "RatesFrom"),
              to: g(U, "RatesTo"),
              standardRate: A(U, "StandardRate"),
              standardRateFormat: f(U, "StandardRateFormat", 2),
            });
      v.resources.set(T, M);
    }
  const N = r(i, "Assignments");
  if (N)
    for (const D of o(N, "Assignment")) {
      const T = u(D, "UID"),
        I = u(D, "TaskUID"),
        M = u(D, "ResourceUID");
      T == null ||
        I == null ||
        M == null ||
        M < 0 ||
        v.assignments.push({
          uid: T,
          taskUid: I,
          resourceUid: M,
          units: A(D, "Units", 1),
          workHours: m(D, "Work"),
          actualWorkHours: m(D, "ActualWork"),
          remainingWorkHours: m(D, "RemainingWork"),
          start: g(D, "Start"),
          finish: g(D, "Finish"),
          actualStart: g(D, "ActualStart"),
          actualFinish: g(D, "ActualFinish"),
          cost: A(D, "Cost"),
          actualCost: A(D, "ActualCost"),
          remainingCost: A(D, "RemainingCost"),
          delayHours: c(D, "Delay") ? parseFloat(c(D, "Delay")) / 600 : 0,
        });
    }
  return v;
}
export { wb, jb, MS, IS, durationHours, parseLocalDate, parseProjectXml };
