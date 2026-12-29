import { normaliseSchedule } from "./mpp-schedule.js";
import {
  htmlToText,
  parseXml,
  toIsoDateTime,
  toNumber,
  xmlChild,
  xmlChildren,
  xmlText,
} from "../core/xml-and-dates.js";
import { p6ConstraintName, xbP6d } from "../writers/p6xml.js";
function readP6Xml(t, e) {
  const n = parseXml(e),
    i = [],
    o = n.documentElement,
    r = xmlChildren(o, "Project");
  if (!r.length) throw new Error("The Primavera XML file does not contain a Project object.");
  const c = r[0];
  (r.length > 1 &&
    i.push({
      code: "pmxml-multi-project",
      severity: "warning",
      message: `The file contains ${r.length} projects; '${xmlText(c, "Name")}' was converted.`,
      hint: "",
    }),
    xmlText(c, "ObjectId"));
  const d = {
      sourceKind: "pmxml",
      sourceName: t,
      sourceVersion: o.getAttribute("Version") || "PMXML",
      projectId: xmlText(c, "Id") || "PROJECT",
      projectName: xmlText(c, "Name") || xmlText(c, "Id") || "Project",
      dataDate: toIsoDateTime(xmlText(c, "DataDate")),
      plannedStart: toIsoDateTime(xmlText(c, "PlannedStartDate")),
      plannedFinish: toIsoDateTime(xmlText(c, "ScheduledFinishDate") || xmlText(c, "FinishDate")),
      currency: "EUR",
      wbs: [],
      activities: [],
      relationships: [],
      calendars: [],
      resources: [],
      assignments: [],
      originalText: e,
    },
    u = {
      sunday: 1,
      monday: 2,
      tuesday: 3,
      wednesday: 4,
      thursday: 5,
      friday: 6,
      saturday: 7,
    },
    f = (S) => {
      const N = /^(\d{1,2}):(\d{2})/.exec(S || "");
      return N ? +N[1] * 60 + +N[2] : null;
    },
    fE = (S) => {
      const N = f(S);
      return N == null ? null : N % 60 === 59 || N % 5 === 4 ? N + 1 : N;
    },
    A = xmlText(c, "ActivityDefaultCalendarObjectId");
  for (const S of xmlChildren(o, "Calendar")) {
    const N = `C${xmlText(S, "ObjectId")}`,
      D = {};
    for (const M of xmlChildren(xmlChild(S, "StandardWorkWeek"), "StandardWorkHours")) {
      const z = u[xmlText(M, "DayOfWeek").toLowerCase()];
      z &&
        (D[z] = xmlChildren(M, "WorkTime")
          .map((U) => [f(xmlText(U, "Start")) ?? 0, fE(xmlText(U, "Finish")) ?? 0])
          .filter(([U, O]) => O > U));
    }
    for (let M = 1; M <= 7; M++) D[M] || (D[M] = []);
    const T = [],
      I = [];
    for (const M of xmlChildren(xmlChild(S, "HolidayOrExceptions"), "HolidayOrException")) {
      const z = toIsoDateTime(xmlText(M, "Date")).slice(0, 10);
      if (!z) continue;
      const U = xmlChildren(M, "WorkTime")
        .map((O) => [f(xmlText(O, "Start")) ?? 0, fE(xmlText(O, "Finish")) ?? 0])
        .filter(([O, re]) => re > O);
      U.length
        ? I.push({
            date: z,
            intervals: U,
          })
        : T.push(z);
    }
    d.calendars.push({
      id: N,
      name: xmlText(S, "Name") || N,
      hoursPerDay: toNumber(xmlText(S, "HoursPerDay"), 8),
      hoursPerWeek: toNumber(xmlText(S, "HoursPerWeek"), 40),
      isDefault: xmlText(S, "ObjectId") === A || (!A && xmlText(S, "IsDefault") === "1"),
      workingDays: Object.values(D).filter((M) => M.length).length || 5,
      exceptions: T.length,
      exceptionDates: T.sort(),
      weekPattern: D,
      workingExceptions: I,
      baseCalendarId: xmlText(S, "BaseCalendarObjectId") ? `C${xmlText(S, "BaseCalendarObjectId")}` : undefined,
      sourceId: xmlText(S, "ObjectId"),
    });
  }
  const p = xmlChildren(c, "WBS"),
    g = new Set(p.map((S) => xmlText(S, "ObjectId")));
  const topw = p.filter((S) => !g.has(xmlText(S, "ParentObjectId"))),
    oneTop = topw.length === 1 && xmlText(topw[0], "Name") === d.projectName;
  oneTop ||
    d.wbs.push({
      id: "W0",
      code: d.projectId,
      name: d.projectName,
      parentId: null,
      sourceId: "0",
      sequence: -1,
      isProjectNode: true,
    });
  p.forEach((S, N) => {
    const D = xmlText(S, "ObjectId"),
      T = xmlText(S, "ParentObjectId");
    d.wbs.push({
      id: `W${D}`,
      code: xmlText(S, "Code") || D,
      name: xmlText(S, "Name") || xmlText(S, "Code") || D,
      parentId: T && g.has(T) ? `W${T}` : oneTop ? null : "W0",
      sourceId: D,
      sequence: toNumber(xmlText(S, "SequenceNumber"), N),
      isProjectNode: oneTop && !(T && g.has(T)),
    });
  });
  const m = new Map();
  for (const S of xmlChildren(o, "UDFType")) m.set(xmlText(S, "ObjectId"), xmlText(S, "Title"));
  const actT = new Map(),
    actV = new Map();
  d.codeKinds = {};
  d.codeValues = {};
  for (const S of m.values()) d.codeKinds[S] = "udf";
  for (const N of [o, c])
    for (const S of xmlChildren(N, "ActivityCodeType"))
      (actT.set(xmlText(S, "ObjectId"), xmlText(S, "Name")), (d.codeKinds[xmlText(S, "Name")] = "code"));
  for (const N of [o, c])
    for (const S of xmlChildren(N, "ActivityCode")) {
      const D = xmlText(S, "CodeValue"),
        T = xmlText(S, "Description") || D,
        I = actT.get(xmlText(S, "CodeTypeObjectId"));
      if (!I) continue;
      const M = D + (T !== D ? ` - ${T}` : "");
      (actV.set(xmlText(S, "ObjectId"), M), ((d.codeValues[I] || (d.codeValues[I] = {}))[M] = [D, T]));
    }
  d.lagCalendar =
    {
      "predecessor activity calendar": "rcal_Predecessor",
      "successor activity calendar": "rcal_Successor",
      "24 hour calendar": "rcal_24Hour",
      "project default calendar": "rcal_ProjDefault",
    }[
      (
        xmlText(c, "RelationshipLagCalendar") || xmlText(xmlChild(o, "ScheduleOptions"), "RelationshipLagCalendar")
      ).toLowerCase()
    ] || "rcal_Predecessor";
  d.p6Sched = {
    sched_calendar_on_relationship_lag: d.lagCalendar,
  };
  const w = new Map();
  for (const S of xmlChildren(c, "ActivityNote")) {
    const N = xmlText(S, "ActivityObjectId"),
      D = htmlToText(xmlText(S, "Note") || xmlText(S, "RawTextNote"));
    N && D && (w.get(N) || w.set(N, []).get(N)).push(D);
  }
  const pcs = xmlChildren(c, "Activity").flatMap((S) =>
      ["PercentComplete", "DurationPercentComplete", "PhysicalPercentComplete", "UnitsPercentComplete"].map((q) =>
        toNumber(xmlText(S, q)),
      ),
    ),
    pcf = pcs.some((q) => q > 1) ? 1 : 100;
  const v = new Map(),
    y = new Set();
  for (const S of xmlChildren(c, "Activity")) {
    const N = xmlText(S, "ObjectId");
    let D = xmlText(S, "Id") || `A${N}`;
    if (y.has(D)) {
      let J = 2;
      for (; y.has(`${D}-${J}`);) J++;
      D = `${D}-${J}`;
    }
    (y.add(D), v.set(N, D));
    const T = xmlText(S, "Type") || "Task Dependent",
      I = xmlText(S, "Status") || "Not Started",
      M = /milestone/i.test(T),
      z = toNumber(xmlText(S, "PlannedDuration")),
      U = I === "Completed" ? 0 : toNumber(xmlText(S, "RemainingDuration"), z),
      O = xmlText(S, "PercentCompleteType") || "Duration",
      re =
        I === "Completed"
          ? 100
          : I === "Not Started"
            ? 0
            : O === "Physical"
              ? pcf * toNumber(xmlText(S, "PhysicalPercentComplete"))
              : O === "Units"
                ? pcf * toNumber(xmlText(S, "UnitsPercentComplete"))
                : xmlText(S, "DurationPercentComplete") !== ""
                  ? pcf * toNumber(xmlText(S, "DurationPercentComplete"))
                  : z > 0
                    ? (100 * (z - U)) / z
                    : 0,
      oe = {};
    for (const J of xmlChildren(S, "UDF")) {
      const P = m.get(xmlText(J, "TypeObjectId")),
        Y =
          xmlText(J, "TextValue") ||
          xmlText(J, "DoubleValue") ||
          xmlText(J, "IntegerValue") ||
          xmlText(J, "StartDateValue") ||
          xmlText(J, "CodeValue");
      P && Y && (oe[P] = Y);
    }
    for (const J of xmlChildren(S, "Code")) {
      const P = actT.get(xmlText(J, "TypeObjectId")),
        Y = actV.get(xmlText(J, "ValueObjectId"));
      P && Y && (oe[P] = Y);
    }
    const ie = {
      id: D,
      uid: N,
      sourceId: N,
      name: xmlText(S, "Name") || D,
      wbsId: g.has(xmlText(S, "WBSObjectId"))
        ? `W${xmlText(S, "WBSObjectId")}`
        : d.wbs.find((J) => J.isProjectNode)?.id || d.wbs[0]?.id || "W0",
      outline: D,
      summary: false,
      milestone: M,
      activityType: T,
      calendarId: `C${xmlText(S, "CalendarObjectId")}`,
      durationHours: M ? 0 : z,
      remainingHours: M ? 0 : U,
      percentComplete: Math.round(Math.max(0, Math.min(100, re)) * 100) / 100,
      percentType: O === "Physical" || O === "Units" ? O : "Duration",
      physicalPercent: Math.round(pcf * toNumber(xmlText(S, "PhysicalPercentComplete")) * 100) / 100,
      p6: {
        complete_pct_type: O === "Physical" ? "CP_Phys" : O === "Units" ? "CP_Units" : "CP_Drtn",
        phys_complete_pct: Math.round(pcf * toNumber(xmlText(S, "PhysicalPercentComplete")) * 100) / 100,
        status_code: I === "Completed" ? "TK_Complete" : I === "In Progress" ? "TK_Active" : "TK_NotStart",
        act_start_date: xbP6d(xmlText(S, "ActualStartDate")),
        act_end_date: xbP6d(xmlText(S, "ActualFinishDate")),
        remain_drtn_hr_cnt: M ? 0 : U,
        cstr_type: p6ConstraintName(xmlText(S, "PrimaryConstraintType")),
        cstr_date: xbP6d(xmlText(S, "PrimaryConstraintDate")),
        cstr_type2: p6ConstraintName(xmlText(S, "SecondaryConstraintType")),
        cstr_date2: xbP6d(xmlText(S, "SecondaryConstraintDate")),
        ...(xmlText(S, "PlannedStartDate")
          ? {
              target_start_date: xbP6d(xmlText(S, "PlannedStartDate")),
            }
          : {}),
        ...(xmlText(S, "PlannedFinishDate")
          ? {
              target_end_date: xbP6d(xmlText(S, "PlannedFinishDate")),
            }
          : {}),
      },
      start: toIsoDateTime(xmlText(S, "StartDate") || xmlText(S, "PlannedStartDate")),
      finish: toIsoDateTime(xmlText(S, "FinishDate") || xmlText(S, "PlannedFinishDate")),
      actualStart: toIsoDateTime(xmlText(S, "ActualStartDate")),
      actualFinish: toIsoDateTime(xmlText(S, "ActualFinishDate")),
      constraintType: p6ConstraintName(xmlText(S, "PrimaryConstraintType")),
      constraintDate: toIsoDateTime(xmlText(S, "PrimaryConstraintDate")),
      secondaryConstraintType: p6ConstraintName(xmlText(S, "SecondaryConstraintType")),
      secondaryConstraintDate: toIsoDateTime(xmlText(S, "SecondaryConstraintDate")),
      deadline:
        p6ConstraintName(xmlText(S, "SecondaryConstraintType")) === "CS_MEOB"
          ? toIsoDateTime(xmlText(S, "SecondaryConstraintDate"))
          : "",
      totalFloatHours: xmlText(S, "TotalFloat") !== "" ? toNumber(xmlText(S, "TotalFloat")) : null,
      freeFloatHours: xmlText(S, "FreeFloat") !== "" ? toNumber(xmlText(S, "FreeFloat")) : null,
      notes: (w.get(N) || []).join(`

`),
      manual: false,
      inactive: false,
      codes: oe,
      earlyStart: toIsoDateTime(xmlText(S, "EarlyStartDate")),
      earlyFinish: toIsoDateTime(xmlText(S, "EarlyFinishDate")),
      lateStart: toIsoDateTime(xmlText(S, "LateStartDate")),
      lateFinish: toIsoDateTime(xmlText(S, "LateFinishDate")),
    };
    (ie.finish || (ie.finish = ie.start), d.activities.push(ie));
  }
  const x = {
    "finish to start": "FS",
    "start to start": "SS",
    "finish to finish": "FF",
    "start to finish": "SF",
  };
  for (const S of xmlChildren(c, "Relationship")) {
    const N = v.get(xmlText(S, "PredecessorActivityObjectId")),
      D = v.get(xmlText(S, "SuccessorActivityObjectId"));
    !N ||
      !D ||
      d.relationships.push({
        id: xmlText(S, "ObjectId") || `R${d.relationships.length + 1}`,
        predecessorId: N,
        successorId: D,
        type: x[xmlText(S, "Type").toLowerCase()] || "FS",
        lagHours: toNumber(xmlText(S, "Lag")),
        external: xmlText(S, "PredecessorProjectObjectId") !== xmlText(S, "SuccessorProjectObjectId"),
      });
  }
  const k = new Map();
  for (const S of xmlChildren(o, "Resource")) {
    const N = xmlText(S, "ObjectId"),
      D = xmlText(S, "Id") || N;
    k.set(N, D);
    const T = xmlText(S, "ResourceType");
    d.resources.push({
      id: D,
      name: xmlText(S, "Name") || D,
      type: T === "Material" ? "material" : T === "Nonlabor" ? "nonlabor" : "labor",
      email: xmlText(S, "EmailAddress"),
      maxUnits: 1,
      standardRate: 0,
    });
  }
  const j = new Set();
  for (const S of xmlChildren(c, "ResourceAssignment")) {
    const N = v.get(xmlText(S, "ActivityObjectId")),
      D = k.get(xmlText(S, "ResourceObjectId"));
    !N ||
      !D ||
      (j.add(D),
      d.assignments.push({
        id: xmlText(S, "ObjectId"),
        activityId: N,
        resourceId: D,
        units: toNumber(xmlText(S, "PlannedUnitsPerTime"), 1),
        plannedHours: toNumber(xmlText(S, "PlannedUnits")),
        actualHours: toNumber(xmlText(S, "ActualUnits")),
        remainingHours: toNumber(xmlText(S, "RemainingUnits")),
        plannedCost: toNumber(xmlText(S, "PlannedCost")),
        actualCost: toNumber(xmlText(S, "ActualCost")),
      }));
  }
  return (
    (d.resources = d.resources.filter((S) => j.has(S.id))),
    i.push(...normaliseSchedule(d)),
    {
      schedule: d,
      findings: i,
    }
  );
}
export { readP6Xml };
