import { weekPatternOf } from "../core/calendars.js";
import { escapeXml, toIsoDateTime } from "../core/xml-and-dates.js";
import { hb } from "../core/verify.js";
const x0 = {
    CS_MSO: "Start On",
    CS_MSOB: "Start On or Before",
    CS_MSOA: "Start On or After",
    CS_MEO: "Finish On",
    CS_MEOB: "Finish On or Before",
    CS_MEOA: "Finish On or After",
    CS_ALAP: "As Late As Possible",
    CS_MANDSTART: "Mandatory Start",
    CS_MANDFIN: "Mandatory Finish",
  },
  gS = Object.fromEntries(Object.entries(x0).map(([t, e]) => [e.toLowerCase(), t])),
  gb = {
    1: "CS_ALAP",
    2: "CS_MSO",
    3: "CS_MEO",
    4: "CS_MSOA",
    5: "CS_MSOB",
    6: "CS_MEOA",
    7: "CS_MEOB",
  };
function p6ConstraintName(t) {
  return !t || t === "0" ? "" : t.startsWith("CS_") ? t : gb[t] ? gb[t] : gS[t.toLowerCase()] || "";
}
const yS = {
    FS: "Finish to Start",
    SS: "Start to Start",
    FF: "Finish to Finish",
    SF: "Start to Finish",
  },
  vS = ["", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  na = (t, e) => {
    const n = e == null ? "" : String(e).trim();
    return n ? `<${t}>${escapeXml(n)}</${t}>` : "";
  },
  dm = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}:00`,
  p6DateTime = (t) => (t ? toIsoDateTime(t).slice(0, 19) : "");
const xbPc = (v) => Math.round((v || 0) * 100) / 1e4,
  xbDur = (k) =>
    k.durationHours > 0
      ? Math.max(0, Math.min(100, (100 * (k.durationHours - (k.remainingHours ?? k.durationHours))) / k.durationHours))
      : 0;
function writeP6Xml(t, e = "23.12") {
  const n = [],
    o = new Map();
  t.calendars.forEach((k, j) => o.set(k.id, 100 + j));
  const r = new Map();
  t.wbs.forEach((k, j) => r.set(k.id, 1e3 + j));
  const c = new Map();
  t.activities.forEach((k, j) => c.set(k.id, 1e4 + j));
  const d = new Map();
  t.resources.forEach((k, j) => d.set(k.id, 5e3 + j));
  const u = o.get((t.calendars.find((k) => k.isDefault) || t.calendars[0])?.id || "") || 100,
    f = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<APIBusinessObjects xmlns="http://xmlns.oracle.com/Primavera/P6/V${escapeXml(e)}/API/BusinessObjects" Version="${escapeXml(e)}">`,
    ],
    A = new Set();
  t.activities.forEach((k) => Object.keys(k.codes || {}).forEach((j) => A.add(j)));
  const p = new Map(),
    act = new Map(),
    actv = new Map();
  let acn = 0;
  const kinds = t.codeKinds || {},
    acx = [];
  [...A].sort().forEach((k, j) => (kinds[k] === "code" ? act.set(k, 6e4 + j) : p.set(k, 2e4 + j)));
  for (const [k, j] of act)
    acx.push(
      `<ActivityCodeType><IsSecureCode>0</IsSecureCode><Length>20</Length>${na("Name", k.slice(0, 40))}<ObjectId>${j}</ObjectId><Scope>Global</Scope><SequenceNumber>${j - 59999}</SequenceNumber></ActivityCodeType>`,
    );
  for (const k of t.activities)
    for (const [j, S] of Object.entries(k.codes || {})) {
      if (!act.has(j) || S === "" || actv.has(j + "\u0001" + S)) continue;
      const N = 7e4 + ++acn,
        D = (t.codeValues && t.codeValues[j] && t.codeValues[j][S]) || [S, S];
      actv.set(j + "\u0001" + S, N);
      acx.push(
        `<ActivityCode><CodeTypeObjectId>${act.get(j)}</CodeTypeObjectId>${na("CodeValue", String(D[0]).slice(0, 60))}${na("Description", String(D[1]).slice(0, 120))}<ObjectId>${N}</ObjectId><SequenceNumber>${acn}</SequenceNumber></ActivityCode>`,
      );
    }
  for (const [k, j] of p)
    f.push(
      `<UDFType><DataType>Text</DataType><ObjectId>${j}</ObjectId><SubjectArea>Activity</SubjectArea><Title>${escapeXml(k.slice(0, 40))}</Title></UDFType>`,
    );
  t.activities.some((k) => k.notes) &&
    f.push(
      "<NotebookTopic><AvailableForActivity>1</AvailableForActivity><AvailableForEPS>1</AvailableForEPS><AvailableForProject>1</AvailableForProject><AvailableForWBS>1</AvailableForWBS><Name>Notes</Name><ObjectId>1</ObjectId></NotebookTopic>",
    );
  for (const k of t.calendars) {
    const j = o.get(k.id),
      S = k.hoursPerDay || 8,
      N = k.hoursPerWeek || S * 5,
      D = k.baseCalendarId && o.has(k.baseCalendarId) ? o.get(k.baseCalendarId) : null,
      T = [
        "<Calendar>",
        D != null ? `<BaseCalendarObjectId>${D}</BaseCalendarObjectId>` : "",
        `<HoursPerDay>${S}</HoursPerDay><HoursPerMonth>${Math.round(N * 4.33 * 100) / 100}</HoursPerMonth><HoursPerWeek>${N}</HoursPerWeek><HoursPerYear>${Math.round(N * 52)}</HoursPerYear><IsBaseline>0</IsBaseline><IsDefault>${k.isDefault ? 1 : 0}</IsDefault><IsPersonal>0</IsPersonal>`,
        na("Name", k.name || `Calendar ${j}`),
        `<ObjectId>${j}</ObjectId><Type>Global</Type><StandardWorkWeek>`,
      ],
      I = weekPatternOf(k).pattern;
    for (let U = 1; U <= 7; U++) {
      const O = I[U] || [];
      T.push(
        `<StandardWorkHours><DayOfWeek>${vS[U]}</DayOfWeek>${O.map(([re, oe]) => `<WorkTime><Start>${dm(re)}</Start><Finish>${dm(oe - 1)}</Finish></WorkTime>`).join("")}</StandardWorkHours>`,
      );
    }
    T.push("</StandardWorkWeek>");
    const M = [...(k.exceptionDates || [])].sort(),
      z = k.workingExceptions || [];
    if (M.length || z.length) {
      T.push("<HolidayOrExceptions>");
      for (const U of M) T.push(`<HolidayOrException><Date>${U}T00:00:00</Date></HolidayOrException>`);
      for (const U of z)
        T.push(
          `<HolidayOrException><Date>${U.date}T00:00:00</Date>${U.intervals.map(([O, re]) => `<WorkTime><Start>${dm(O)}</Start><Finish>${dm(re - 1)}</Finish></WorkTime>`).join("")}</HolidayOrException>`,
        );
      T.push("</HolidayOrExceptions>");
    }
    (T.push("</Calendar>"), f.push(T.join("")));
  }
  for (const k of t.resources) {
    const j = k.type === "material" ? "Material" : k.type === "nonlabor" ? "Nonlabor" : "Labor";
    f.push(
      `<Resource><CalendarObjectId>${u}</CalendarObjectId>${na("EmailAddress", k.email)}${na("Id", k.id.slice(0, 20))}<IsActive>1</IsActive>${na("Name", k.name)}<ObjectId>${d.get(k.id)}</ObjectId><ResourceType>${j}</ResourceType></Resource>`,
    );
  }
  f.push(...acx);
  const g = t.wbs.find((k) => !k.parentId) || t.wbs[0],
    m = t.plannedStart || t.activities.reduce((k, j) => (j.start && (!k || j.start < k) ? j.start : k), ""),
    w = t.plannedFinish || t.activities.reduce((k, j) => (j.finish && (!k || j.finish > k) ? j.finish : k), "");
  f.push(
    `<Project><ActivityDefaultCalendarObjectId>${u}</ActivityDefaultCalendarObjectId><ActivityDefaultDurationType>Fixed Duration and Units</ActivityDefaultDurationType><ActivityDefaultPercentCompleteType>Duration</ActivityDefaultPercentCompleteType><ActivityIdIncrement>10</ActivityIdIncrement><ActivityIdPrefix>A</ActivityIdPrefix><ActivityIdSuffix>1000</ActivityIdSuffix><ActivityPercentCompleteBasedOnActivitySteps>0</ActivityPercentCompleteBasedOnActivitySteps><AddActualToRemaining>0</AddActualToRemaining><AllowNegativeActualUnitsFlag>0</AllowNegativeActualUnitsFlag><CriticalActivityFloatLimit>0</CriticalActivityFloatLimit><CriticalActivityPathType>Critical Float</CriticalActivityPathType>${na("DataDate", p6DateTime(t.dataDate || m))}<DefaultPriceTimeUnits>Hour</DefaultPriceTimeUnits>${na("FinishDate", p6DateTime(w))}${na("Id", (t.projectId || "PROJECT").slice(0, 20))}<LevelingPriority>10</LevelingPriority><LinkActualToActualThisPeriod>1</LinkActualToActualThisPeriod><LinkPercentCompleteWithActual>0</LinkPercentCompleteWithActual><LinkPlannedAndAtCompletionFlag>1</LinkPlannedAndAtCompletionFlag>${na("Name", t.projectName)}<ObjectId>1</ObjectId>${na("PlannedStartDate", p6DateTime(m))}<PrimaryResourcesCanMarkActivitiesAsCompleted>1</PrimaryResourcesCanMarkActivitiesAsCompleted><RelationshipLagCalendar>${
      {
        rcal_Predecessor: "Predecessor Activity Calendar",
        rcal_24Hour: "24 Hour Calendar",
        rcal_ProjDefault: "Project Default Calendar",
      }[t.lagCalendar] || (hb(t) && !t.lagCalendar ? "Predecessor Activity Calendar" : "Successor Activity Calendar")
    }</RelationshipLagCalendar><ResetPlannedToRemainingFlag>0</ResetPlannedToRemainingFlag><ResourceCanBeAssignedToSameActivityMoreThanOnce>1</ResourceCanBeAssignedToSameActivityMoreThanOnce><ResourcesCanAssignThemselvesToActivities>1</ResourcesCanAssignThemselvesToActivities>${na("ScheduledFinishDate", p6DateTime(w))}<Status>Active</Status><StrategicPriority>500</StrategicPriority><SummarizeToWBSLevel>2</SummarizeToWBSLevel><WBSCodeSeparator>.</WBSCodeSeparator>`,
  );
  const v = new Map();
  (t.wbs.forEach((k) => {
    k.parentId && (v.get(k.parentId) || v.set(k.parentId, []).get(k.parentId)).push(k);
  }),
    v.forEach((k) => k.sort((j, S) => (j.sequence ?? 0) - (S.sequence ?? 0))));
  const y = new Set(),
    x = (k, j) => {
      if (y.has(k.id)) return;
      y.add(k.id);
      const S = k.parentId && k.parentId !== g.id && r.has(k.parentId) ? r.get(k.parentId) : null;
      k !== g &&
        f.push(
          `<WBS>${na("Code", (k.code || k.id).slice(0, 40))}${na("Name", (k.name || k.code || k.id).slice(0, 100))}<ObjectId>${r.get(k.id)}</ObjectId>${S != null ? `<ParentObjectId>${S}</ParentObjectId>` : ""}<ProjectObjectId>1</ProjectObjectId><SequenceNumber>${j}</SequenceNumber><Status>Active</Status></WBS>`,
        );
      let N = 0;
      for (const D of v.get(k.id) || []) x(D, ++N);
    };
  (x(g, 1), t.wbs.forEach((k) => x(k, 99)));
  for (const k of t.activities) {
    const j =
        k.actualFinish || (k.percentComplete >= 100 && !(t.sourceKind === "xer" || t.sourceKind === "pmxml"))
          ? "Completed"
          : k.actualStart || k.percentComplete > 0
            ? "In Progress"
            : "Not Started",
      S =
        k.activityType === "WBS Summary"
          ? "WBS Summary"
          : k.milestone
            ? /finish/i.test(k.activityType)
              ? "Finish Milestone"
              : "Start Milestone"
            : /level of effort/i.test(k.activityType)
              ? "Level of Effort"
              : /resource/i.test(k.activityType)
                ? "Resource Dependent"
                : "Task Dependent",
      N = Math.max(0, k.durationHours || 0),
      D = j === "Completed" ? 0 : Math.max(0, k.remainingHours ?? N),
      T = p6ConstraintName(k.constraintType),
      I = p6ConstraintName(k.secondaryConstraintType || (k.deadline ? "CS_MEOB" : "")),
      M = [
        "<Activity>",
        `<ActualDuration>${j === "Not Started" ? 0 : Math.max(0, N - D)}</ActualDuration>`,
        na("ActualFinishDate", j === "Completed" ? p6DateTime(k.actualFinish || k.finish) : ""),
        na("ActualStartDate", j !== "Not Started" ? p6DateTime(k.actualStart || k.start) : ""),
        `<AtCompletionDuration>${Math.max(N, D)}</AtCompletionDuration><CalendarObjectId>${o.get(k.calendarId) ?? u}</CalendarObjectId><DurationPercentComplete>${xbPc(k.percentType === "Physical" ? xbDur(k) : k.percentComplete)}</DurationPercentComplete><DurationType>Fixed Duration and Units</DurationType>`,
        na("FinishDate", p6DateTime(k.finish || k.start)),
        na("Id", k.id.slice(0, 40)),
        "<IsNewFeedback>0</IsNewFeedback><LevelingPriority>Normal</LevelingPriority>",
        na("Name", k.name.slice(0, 120)),
        `<ObjectId>${c.get(k.id)}</ObjectId>`,
        `<PercentComplete>${xbPc(k.percentComplete)}</PercentComplete><PercentCompleteType>${k.percentType || "Duration"}</PercentCompleteType><PhysicalPercentComplete>${xbPc(k.physicalPercent ?? k.percentComplete)}</PhysicalPercentComplete>`,
        `<PlannedDuration>${N}</PlannedDuration>`,
        na("PlannedFinishDate", p6DateTime(k.finish || k.start)),
        na("PlannedStartDate", p6DateTime(k.start)),
        T ? na("PrimaryConstraintDate", p6DateTime(k.constraintDate)) : "",
        T ? `<PrimaryConstraintType>${x0[T]}</PrimaryConstraintType>` : "",
        `<ProjectObjectId>1</ProjectObjectId><RemainingDuration>${D}</RemainingDuration>`,
        na("RemainingEarlyFinishDate", j === "Completed" ? "" : p6DateTime(k.finish || k.start)),
        na(
          "RemainingEarlyStartDate",
          j === "Completed" ? "" : p6DateTime(j === "In Progress" && t.dataDate > k.start ? t.dataDate : k.start),
        ),
        I ? na("SecondaryConstraintDate", p6DateTime(k.secondaryConstraintDate || k.deadline)) : "",
        I ? `<SecondaryConstraintType>${x0[I]}</SecondaryConstraintType>` : "",
        na("StartDate", p6DateTime(k.start)),
        `<Status>${j}</Status><Type>${S}</Type>${k.percentType === "Units" ? `<UnitsPercentComplete>${xbPc(k.percentComplete)}</UnitsPercentComplete>` : ""}${k.wbsId !== g.id && r.has(k.wbsId) ? `<WBSObjectId>${r.get(k.wbsId)}</WBSObjectId>` : ""}`,
      ];
    for (const [z, U] of Object.entries(k.codes || {}))
      act.has(z) &&
        U !== "" &&
        M.push(
          `<Code><TypeObjectId>${act.get(z)}</TypeObjectId><ValueObjectId>${actv.get(z + "\u0001" + U)}</ValueObjectId></Code>`,
        );
    for (const [z, U] of Object.entries(k.codes || {})) {
      const O = p.get(z);
      O &&
        U !== "" &&
        M.push(
          `<UDF><TypeObjectId>${O}</TypeObjectId><TextValue>${escapeXml(String(U).slice(0, 255))}</TextValue></UDF>`,
        );
    }
    (M.push("</Activity>"), f.push(M.join("")));
  }
  return (
    t.activities.forEach((k, j) => {
      k.notes &&
        f.push(
          `<ActivityNote><ActivityObjectId>${c.get(k.id)}</ActivityObjectId><Note>${escapeXml(k.notes)}</Note><NotebookTopicObjectId>1</NotebookTopicObjectId><ObjectId>${3e4 + j}</ObjectId><ProjectObjectId>1</ProjectObjectId></ActivityNote>`,
        );
    }),
    t.relationships.forEach((k, j) => {
      const S = c.get(k.predecessorId),
        N = c.get(k.successorId);
      S == null ||
        N == null ||
        f.push(
          `<Relationship><Lag>${Math.round((k.lagHours || 0) * 100) / 100}</Lag><ObjectId>${4e4 + j}</ObjectId><PredecessorActivityObjectId>${S}</PredecessorActivityObjectId><PredecessorProjectObjectId>1</PredecessorProjectObjectId><SuccessorActivityObjectId>${N}</SuccessorActivityObjectId><SuccessorProjectObjectId>1</SuccessorProjectObjectId><Type>${yS[k.type] || "Finish to Start"}</Type></Relationship>`,
        );
    }),
    t.assignments.forEach((k, j) => {
      const S = c.get(k.activityId),
        N = d.get(k.resourceId);
      S == null ||
        N == null ||
        f.push(
          `<ResourceAssignment><ActivityObjectId>${S}</ActivityObjectId><ActualCost>${k.actualCost || 0}</ActualCost><ActualUnits>${k.actualHours || 0}</ActualUnits><ObjectId>${5e4 + j}</ObjectId><PlannedCost>${k.plannedCost || 0}</PlannedCost><PlannedUnits>${k.plannedHours || 0}</PlannedUnits><PlannedUnitsPerTime>${k.units || 1}</PlannedUnitsPerTime><ProjectObjectId>1</ProjectObjectId><RemainingUnits>${k.remainingHours || 0}</RemainingUnits><ResourceObjectId>${N}</ResourceObjectId></ResourceAssignment>`,
        );
    }),
    f.push("</Project>", "</APIBusinessObjects>"),
    {
      xml: f.filter(Boolean).join(""),
      findings: n,
    }
  );
}
const xbP6d = (v) => (v ? toIsoDateTime(v).slice(0, 16).replace("T", " ") : "");
export { p6ConstraintName, writeP6Xml, xbP6d };
