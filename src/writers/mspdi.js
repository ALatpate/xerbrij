import { weekPatternOf } from "../core/calendars.js";
import { escapeXml, formatDateTime, formatIsoDuration, parseDateTime } from "../core/xml-and-dates.js";
import { Hj } from "../readers/xer.js";
import { Jf } from "../readers/mspdi.js";
import { constraintCode } from "../core/verify.js";
import { WorkCalendar } from "../engine/cpm.js";
const mS = {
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
function AS(t) {
  if (!t) return 0;
  const e = Number(t);
  return Number.isFinite(e) && e >= 0 && e <= 7 ? e : (mS[t] ?? 0);
}
const As = (t, e) => {
    const n = e == null ? "" : String(e).trim();
    return n ? `<${t}>${escapeXml(n)}</${t}>` : "";
  },
  cm = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}:00`,
  fa = (t) => (t ? t.slice(0, 19) : "");
function writeMspdi(t, e = {}) {
  const n = [];
  let i = 0;
  const o = e.pinOpenStarts !== false,
    r = (e.progress || "msproject") === "msproject",
    xbLag = (q) =>
      r && q.lagKind === "percent"
        ? [q.lagRaw, 19]
        : r && q.lagKind === "elapsed"
          ? [Math.round(q.lagRaw * 600), 8]
          : [Math.round((q.lagHours || 0) * 600), 7],
    c = t.sourceKind === "xer" || t.sourceKind === "pmxml",
    d = Math.round((t.calendars.find((X) => X.isDefault)?.hoursPerDay || 8) * 60),
    u = Math.round((t.calendars.find((X) => X.isDefault)?.hoursPerWeek || (d * 5) / 60) * 60),
    f = new Map();
  t.calendars.forEach((X, He) => f.set(X.id, He + 1));
  const A = t.calendars.find((X) => X.isDefault) || t.calendars[0],
    p = A ? f.get(A.id) : 1,
    g = (() => {
      const X = A?.weekPattern,
        He = (tt) => `${String(Math.floor(tt / 60)).padStart(2, "0")}:${String(tt % 60).padStart(2, "0")}:00`;
      if (X) {
        const tt = Object.values(X).filter((je) => je.length);
        if (tt.length) {
          const je = tt[0];
          return {
            start: He(je[0][0]),
            finish: He(je[je.length - 1][1]),
          };
        }
      }
      return {
        start: "08:00:00",
        finish: "17:00:00",
      };
    })(),
    m = (() => {
      const X = t.activities.map((He) => parseDateTime(He.start)).filter((He) => Number.isFinite(He));
      return X.length ? Math.min(...X) : Date.now();
    })(),
    w = new Map(),
    v = (X) => {
      const He = t.calendars.find((Ae) => Ae.id === X) || A,
        tt = He?.id || "default";
      let je = w.get(tt);
      return (je || ((je = new WorkCalendar(He, m)), w.set(tt, je)), je);
    },
    y = new Set(t.relationships.map((X) => X.successorId));
  let x = 0,
    k = 0,
    j = 0;
  const S = Jf.Duration1,
    N = new Map();
  t.resources.forEach((X, He) => N.set(X.id, He + 1));
  const D = new Set(["Activity ID", "P6 Activity Type"]),
    T = new Set();
  t.activities.forEach((X) =>
    Object.keys(X.codes || {}).forEach((He) => {
      D.has(He) || T.add(He);
    }),
  );
  const I = Array.from(
      {
        length: 30,
      },
      (X, He) => `Text${He + 1}`,
    ),
    M = new Map(),
    z = [],
    U = new Set();
  for (const X of T) /^Text\d+$/.test(X) && Jf[X] && (M.set(X, Jf[X]), U.add(X));
  let O = 0;
  const re = (X) => {
      for (; O < I.length && U.has(I[O]);) O++;
      if (O >= I.length) {
        if (!e.allFields) return null;
        const n9 = 3e8 + O++,
          nm = `Text${O}`;
        return (
          M.set(X, n9),
          z.push({
            id: n9,
            name: nm,
            alias: X,
          }),
          n9
        );
      }
      const He = I[O++],
        tt = Jf[He];
      return (
        M.set(X, tt),
        z.push({
          id: tt,
          name: He,
          alias: X,
        }),
        tt
      );
    },
    oe = re("Activity ID");
  re("P6 Activity Type");
  const ie = [];
  for (const X of [...T].sort()) U.has(X) || (!M.has(X) && re(X) == null && ie.push(X));
  ie.length &&
    n.push({
      code: "mspdi-custom-field-limit",
      severity: "warning",
      message: `${ie.length} codes/UDFs could not be carried (Project has 30 text fields): ${ie.slice(0, 6).join(", ")}${ie.length > 6 ? "…" : ""}.`,
      hint: "They remain in the evidence package.",
    });
  const J = new Map(),
    P = new Map(),
    Y = t.wbs.find((X) => !X.parentId) || t.wbs[0];
  (t.wbs.forEach((X) => {
    X.parentId && X !== Y && (J.get(X.parentId) || J.set(X.parentId, []).get(X.parentId)).push(X);
  }),
    J.forEach((X) => X.sort((He, tt) => (He.sequence ?? 0) - (tt.sequence ?? 0))));
  const W = new Map();
  if (!c)
    for (const X of t.activities)
      X.activityType === "WBS Summary" && t.wbs.some((He) => He.id === X.wbsId) && !W.has(X.wbsId) && W.set(X.wbsId, X);
  const L = new Set([...W.values()].map((X) => X.id));
  t.activities.forEach((X) => {
    L.has(X.id) || (P.get(X.wbsId) || P.set(X.wbsId, []).get(X.wbsId)).push(X);
  });
  const V = [];
  let _ = 0,
    q = 0;
  const $ = new Map(),
    ee = new Set(),
    te = (X, He, tt, je) => {
      if (ee.has(X.id) || He > 60) return;
      ee.add(X.id);
      const Ae = tt ? `${tt}.${je}` : String(je),
        Ie = W.get(X.id);
      (V.push({
        uid: ++_,
        id: ++q,
        level: He,
        outline: Ae,
        wbsCode: X.code || Ae,
        node: X,
        carrier: Ie,
      }),
        Ie && $.set(Ie.id, _));
      let de = 0;
      for (const ze of J.get(X.id) || []) te(ze, He + 1, Ae, ++de);
      for (const ze of P.get(X.id) || []) {
        const Pe = ++_;
        ($.set(ze.id, Pe),
          V.push({
            uid: Pe,
            id: ++q,
            level: He + 1,
            outline: `${Ae}.${++de}`,
            wbsCode: `${X.code || Ae}.${de}`,
            activity: ze,
          }));
      }
    };
  let G = 0;
  for (const X of J.get(Y.id) || []) te(X, 1, "", ++G);
  for (const X of P.get(Y.id) || []) {
    const He = ++_;
    ($.set(X.id, He),
      V.push({
        uid: He,
        id: ++q,
        level: 1,
        outline: String(++G),
        wbsCode: String(G),
        activity: X,
      }));
  }
  for (const X of t.wbs) !ee.has(X.id) && X !== Y && te(X, 1, "", ++G);
  const Z = new Map();
  for (let X = 0; X < V.length; X++) {
    const He = V[X];
    if (!He.node) continue;
    let tt = 1 / 0,
      je = -1 / 0;
    for (let Ae = X + 1; Ae < V.length && V[Ae].level > He.level; Ae++) {
      const Ie = V[Ae].activity;
      if (!Ie) continue;
      const de = parseDateTime(Ie.start),
        ze = parseDateTime(Ie.finish);
      (de < tt && (tt = de), ze > je && (je = ze));
    }
    tt !== 1 / 0 &&
      Z.set(He.uid, {
        s: tt,
        f: je,
      });
  }
  const le = (() => {
      let X = 1 / 0,
        He = -1 / 0;
      return (
        t.activities.forEach((tt) => {
          const je = parseDateTime(tt.start),
            Ae = parseDateTime(tt.finish);
          (je < X && (X = je), Ae > He && (He = Ae));
        }),
        X === 1 / 0
          ? null
          : {
              s: X,
              f: He,
            }
      );
    })(),
    ye = t.plannedStart || (le ? formatDateTime(le.s) : ""),
    ae = t.plannedFinish || (le ? formatDateTime(le.f) : ""),
    we = new Map();
  t.relationships.forEach((X) => (we.get(X.successorId) || we.set(X.successorId, []).get(X.successorId)).push(X));
  const xe = {
      FF: 0,
      FS: 1,
      SF: 2,
      SS: 3,
    },
    Je = new Date().toISOString().slice(0, 19),
    $e = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Project xmlns="http://schemas.microsoft.com/project">',
    ];
  ($e.push(
    `<SaveVersion>14</SaveVersion>${As("Name", `${t.projectName}.xml`)}${As("Title", t.projectName)}${As("CreationDate", Je)}${As("LastSaved", Je)}<ScheduleFromStart>1</ScheduleFromStart>${As("StartDate", fa(ye))}${As("FinishDate", fa(ae))}`,
  ),
    $e.push(
      `<CurrencyDigits>2</CurrencyDigits>${As("CurrencyCode", (t.currency || "EUR").slice(0, 3))}<CalendarUID>${p}</CalendarUID><DefaultStartTime>${g.start}</DefaultStartTime><DefaultFinishTime>${g.finish}</DefaultFinishTime><MinutesPerDay>${d}</MinutesPerDay><MinutesPerWeek>${u}</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth><DefaultTaskType>1</DefaultTaskType><DefaultFixedCostAccrual>3</DefaultFixedCostAccrual><DurationFormat>7</DurationFormat><WorkFormat>2</WorkFormat><HonorConstraints>1</HonorConstraints><NewTasksEffortDriven>0</NewTasksEffortDriven><SplitsInProgressTasks>1</SplitsInProgressTasks><TaskUpdatesResource>1</TaskUpdatesResource><WeekStartDay>1</WeekStartDay>`,
    ),
    $e.push(
      `${As("StatusDate", fa(t.dataDate))}${As("CurrentDate", fa(t.dataDate))}<Autolink>0</Autolink><NewTaskStartDate>0</NewTaskStartDate><NewTasksAreManual>0</NewTasksAreManual>`,
    ),
    $e.push("<ExtendedAttributes>"));
  for (const X of z)
    $e.push(
      `<ExtendedAttribute><FieldID>${X.id}</FieldID><FieldName>${X.name}</FieldName>${As("Alias", X.alias)}</ExtendedAttribute>`,
    );
  ($e.push(
    `<ExtendedAttribute><FieldID>${S}</FieldID><FieldName>Duration1</FieldName><Alias>P6 Original Duration</Alias></ExtendedAttribute>`,
  ),
    $e.push("</ExtendedAttributes>"),
    $e.push("<Calendars>"));
  for (const X of t.calendars) {
    const He = f.get(X.id),
      tt = X.baseCalendarId && f.has(X.baseCalendarId) ? f.get(X.baseCalendarId) : -1;
    $e.push(
      `<Calendar><UID>${He}</UID>${As("Name", X.name || `Calendar ${He}`)}<IsBaseCalendar>${tt === -1 ? 1 : 0}</IsBaseCalendar><BaseCalendarUID>${tt}</BaseCalendarUID><WeekDays>`,
    );
    const je = weekPatternOf(X).pattern;
    for (let de = 1; de <= 7; de++) {
      const ze = je[de] || [];
      ze.length
        ? $e.push(
            `<WeekDay><DayType>${de}</DayType><DayWorking>1</DayWorking><WorkingTimes>${ze.map(([Pe, ge]) => `<WorkingTime><FromTime>${cm(Pe)}</FromTime><ToTime>${cm(ge % 1440)}</ToTime></WorkingTime>`).join("")}</WorkingTimes></WeekDay>`,
          )
        : $e.push(`<WeekDay><DayType>${de}</DayType><DayWorking>0</DayWorking></WeekDay>`);
    }
    $e.push("</WeekDays>");
    const Ae = Hj(X.exceptionDates || []),
      Ie = X.workingExceptions || [];
    ((Ae.length || Ie.length) &&
      ($e.push("<Exceptions>"),
      Ae.forEach(([de, ze], Pe) =>
        $e.push(
          `<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>${de}T00:00:00</FromDate><ToDate>${ze}T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>Non-working ${Pe + 1}</Name><Type>1</Type><Period>1</Period><DayWorking>0</DayWorking></Exception>`,
        ),
      ),
      Ie.forEach((de, ze) =>
        $e.push(
          `<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>${de.date}T00:00:00</FromDate><ToDate>${de.date}T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>Working ${ze + 1}</Name><Type>1</Type><Period>1</Period><DayWorking>1</DayWorking><WorkingTimes>${de.intervals.map(([Pe, ge]) => `<WorkingTime><FromTime>${cm(Pe)}</FromTime><ToTime>${cm(ge % 1440)}</ToTime></WorkingTime>`).join("")}</WorkingTimes></Exception>`,
        ),
      ),
      $e.push("</Exceptions>")),
      $e.push("</Calendar>"));
  }
  ($e.push("</Calendars>"),
    $e.push("<Tasks>"),
    $e.push(
      `<Task><UID>0</UID><ID>0</ID>${As("Name", t.projectName)}<Type>1</Type><IsNull>0</IsNull>${As("CreateDate", Je)}${As("WBS", Y.code || "0")}<OutlineNumber>0</OutlineNumber><OutlineLevel>0</OutlineLevel><Priority>500</Priority>${As("Start", fa(ye))}${As("Finish", fa(ae))}<Duration>PT0H0M0S</Duration><DurationFormat>7</DurationFormat><Work>PT0H0M0S</Work><ResumeValid>0</ResumeValid><EffortDriven>0</EffortDriven><Recurring>0</Recurring><OverAllocated>0</OverAllocated><Estimated>0</Estimated><Milestone>0</Milestone><Summary>1</Summary><Critical>0</Critical><IsSubproject>0</IsSubproject><IsSubprojectReadOnly>0</IsSubprojectReadOnly><ExternalTask>0</ExternalTask><PercentComplete>0</PercentComplete><PercentWorkComplete>0</PercentWorkComplete><ConstraintType>0</ConstraintType><CalendarUID>-1</CalendarUID><IgnoreResourceCalendar>0</IgnoreResourceCalendar><HideBar>0</HideBar><Rollup>0</Rollup><Active>1</Active><Manual>0</Manual></Task>`,
    ));
  for (const X of V) {
    if (X.node) {
      const at = Z.get(X.uid),
        qe = [
          `<Task><UID>${X.uid}</UID><ID>${X.id}</ID>`,
          As("Name", X.node.name || X.node.code || `WBS ${X.id}`),
          "<Type>1</Type><IsNull>0</IsNull>",
          As("CreateDate", Je),
          As("WBS", X.wbsCode),
          `<OutlineNumber>${X.outline}</OutlineNumber><OutlineLevel>${X.level}</OutlineLevel><Priority>500</Priority>`,
        ],
        St = X.carrier;
      St && St.start && St.finish
        ? qe.push(As("Start", fa(St.start)), As("Finish", fa(St.finish)))
        : at && qe.push(As("Start", formatDateTime(at.s)), As("Finish", formatDateTime(at.f)));
      const vt = St ? Math.max(0, St.durationHours || 0) : 0,
        nn = St ? Math.max(0, Math.min(vt, St.remainingHours ?? vt)) : 0,
        Qe = St ? Math.max(0, Math.min(100, Math.round(St.percentComplete || 0))) : 0;
      if (
        (qe.push(
          `<Duration>${formatIsoDuration(vt)}</Duration><DurationFormat>7</DurationFormat><Work>PT0H0M0S</Work><ResumeValid>0</ResumeValid><EffortDriven>0</EffortDriven><Recurring>0</Recurring><OverAllocated>0</OverAllocated><Estimated>0</Estimated><Milestone>0</Milestone><Summary>1</Summary><Critical>0</Critical><IsSubproject>0</IsSubproject><IsSubprojectReadOnly>0</IsSubprojectReadOnly><ExternalTask>0</ExternalTask><PercentComplete>${Qe}</PercentComplete><PercentWorkComplete>${Qe}</PercentWorkComplete>`,
        ),
        St &&
          qe.push(
            As("ActualStart", fa(St.actualStart)),
            As("ActualFinish", fa(St.actualFinish)),
            `<ActualDuration>${formatIsoDuration(vt - nn)}</ActualDuration><RemainingDuration>${formatIsoDuration(nn)}</RemainingDuration>`,
          ),
        qe.push(
          `<ConstraintType>${St && St.constraintDate && [4, 7].includes(constraintCode(St.constraintType)) ? constraintCode(St.constraintType) : 0}</ConstraintType><CalendarUID>-1</CalendarUID>`,
          St && St.constraintDate && [4, 7].includes(constraintCode(St.constraintType))
            ? As("ConstraintDate", fa(St.constraintDate))
            : "",
          St && St.deadline ? As("Deadline", fa(St.deadline)) : "",
          "<IgnoreResourceCalendar>0</IgnoreResourceCalendar>",
          St && St.notes ? As("Notes", St.notes) : "",
          "<HideBar>0</HideBar><Rollup>0</Rollup>",
        ),
        St)
      ) {
        for (const Nt of we.get(St.id) || []) {
          const Mt = $.get(Nt.predecessorId);
          Mt != null &&
            qe.push(
              `<PredecessorLink><PredecessorUID>${Mt}</PredecessorUID><Type>${xe[Nt.type] ?? 1}</Type><CrossProject>${Nt.external ? 1 : 0}</CrossProject><LinkLag>${xbLag(Nt)[0]}</LinkLag><LagFormat>${xbLag(Nt)[1]}</LagFormat></PredecessorLink>`,
            );
        }
        (qe.push(`<ExtendedAttribute><FieldID>${oe}</FieldID><Value>${escapeXml(St.id)}</Value></ExtendedAttribute>`),
          qe.push(
            `<ExtendedAttribute><FieldID>${M.get("P6 Activity Type")}</FieldID><Value>WBS Summary</Value></ExtendedAttribute>`,
          ),
          i++);
      }
      (qe.push("<Active>1</Active><Manual>0</Manual></Task>"), $e.push(qe.join("")));
      continue;
    }
    const He = X.activity,
      tt = f.get(He.calendarId),
      je = Math.max(0, He.durationHours || 0),
      Ae = Math.max(0, Math.min(100, Math.round(He.percentComplete || 0))),
      Ie = He.actualStart ? parseDateTime(He.actualStart) : NaN,
      de = He.actualFinish ? parseDateTime(He.actualFinish) : NaN,
      ze = parseDateTime(He.finish || He.start),
      Pe = Number.isFinite(de) || (Ae >= 100 && !(c && (He.remainingHours || 0) > 0)),
      ge = !Pe && (Number.isFinite(Ie) || Ae > 0),
      nt = v(He.calendarId);
    let $t = 0,
      Et = je,
      Gt = je,
      De = 0;
    r
      ? Pe
        ? (($t = Number.isFinite(Ie) && Number.isFinite(de) && de >= Ie ? nt.hoursBetween(Ie, de) : je),
          (Gt = $t),
          (Et = 0),
          (De = 100))
        : ge &&
          ((Et = Math.max(0, He.remainingHours != null ? He.remainingHours : je * (1 - Ae / 100))),
          ($t =
            Number.isFinite(Ie) && Number.isFinite(ze) && ze >= Ie
              ? Math.max(0, nt.hoursBetween(Ie, ze) - Et)
              : Math.max(0, je - Et)),
          (Gt = $t + Et),
          (De = Gt > 0 ? Math.max(1, Math.min(99, Math.round((100 * $t) / Gt))) : Ae),
          j++)
      : ((Et = Math.max(0, He.remainingHours ?? je)), ($t = Math.max(0, je - Et)), (De = Ae));
    const Ge = He.critical ?? (He.totalFloatHours != null && He.totalFloatHours <= 0);
    let Pt = AS(He.constraintType),
      xbHeld = false,
      yt = He.constraintDate;
    if (o && !Pe && !ge && Pt === 0 && He.start && !He.manual) {
      const at = !y.has(He.id),
        qe = He.milestone && He.activityType !== "Finish Milestone" && He.activityType !== "WBS Summary";
      at
        ? ((Pt = 4), (yt = He.start), x++, (xbHeld = true))
        : qe && e.pinMilestones !== false && ((Pt = 4), (yt = He.start), k++, (xbHeld = true));
    }
    const Te = [
      `<Task><UID>${X.uid}</UID><ID>${X.id}</ID>`,
      As("Name", He.name),
      "<Type>1</Type><IsNull>0</IsNull>",
      As("CreateDate", Je),
      As("WBS", He.wbsCode || X.wbsCode),
      `<OutlineNumber>${X.outline}</OutlineNumber><OutlineLevel>${X.level}</OutlineLevel><Priority>${He.priority ?? 500}</Priority>`,
      As("Start", fa(He.start)),
      As("Finish", fa(He.finish || He.start)),
      `<Duration>${formatIsoDuration(Gt)}</Duration><DurationFormat>${r && He.elapsed ? 8 : 7}</DurationFormat><Work>PT0H0M0S</Work><ResumeValid>0</ResumeValid><EffortDriven>0</EffortDriven><Recurring>0</Recurring><OverAllocated>0</OverAllocated><Estimated>0</Estimated>`,
      `<Milestone>${He.milestone ? 1 : 0}</Milestone><Summary>0</Summary><Critical>${Ge ? 1 : 0}</Critical><IsSubproject>0</IsSubproject><IsSubprojectReadOnly>0</IsSubprojectReadOnly><ExternalTask>0</ExternalTask>`,
      As("EarlyStart", fa(He.earlyStart || "")),
      As("EarlyFinish", fa(He.earlyFinish || "")),
      As("LateStart", fa(He.lateStart || "")),
      As("LateFinish", fa(He.lateFinish || "")),
      He.freeFloatHours != null ? `<FreeSlack>${Math.round(He.freeFloatHours * 600)}</FreeSlack>` : "",
      He.totalFloatHours != null ? `<TotalSlack>${Math.round(He.totalFloatHours * 600)}</TotalSlack>` : "",
      `<PercentComplete>${De}</PercentComplete><PercentWorkComplete>${De}</PercentWorkComplete>`,
      As("ActualStart", fa(He.actualStart)),
      As("ActualFinish", fa(He.actualFinish)),
      `<ActualDuration>${formatIsoDuration($t)}</ActualDuration><RemainingDuration>${formatIsoDuration(Et)}</RemainingDuration>`,
      `<ConstraintType>${Pt}</ConstraintType><CalendarUID>${tt ?? -1}</CalendarUID>`,
      Pt >= 2 ? As("ConstraintDate", fa(yt)) : "",
      As("Deadline", fa(He.deadline)),
      "<IgnoreResourceCalendar>0</IgnoreResourceCalendar>",
      As("Notes", He.notes),
      "<HideBar>0</HideBar><Rollup>0</Rollup>",
    ];
    for (const at of we.get(He.id) || []) {
      const qe = $.get(at.predecessorId);
      qe != null &&
        Te.push(
          `<PredecessorLink><PredecessorUID>${qe}</PredecessorUID><Type>${xe[at.type] ?? 1}</Type><CrossProject>${at.external ? 1 : 0}</CrossProject><LinkLag>${xbLag(at)[0]}</LinkLag><LagFormat>${xbLag(at)[1]}</LagFormat></PredecessorLink>`,
        );
    }
    (Te.push(`<ExtendedAttribute><FieldID>${oe}</FieldID><Value>${escapeXml(He.id)}</Value></ExtendedAttribute>`),
      (c || He.activityType === "WBS Summary") &&
        Te.push(
          `<ExtendedAttribute><FieldID>${M.get("P6 Activity Type")}</FieldID><Value>${escapeXml((He.activityType || "Task Dependent") + (xbHeld ? " (date held)" : ""))}</Value></ExtendedAttribute>`,
        ),
      r &&
        Math.abs(Gt - je) > 0.01 &&
        Te.push(
          `<ExtendedAttribute><FieldID>${S}</FieldID><Value>${formatIsoDuration(je)}</Value><DurationFormat>7</DurationFormat></ExtendedAttribute>`,
        ));
    for (const [at, qe] of Object.entries(He.codes || {})) {
      if (D.has(at)) continue;
      const St = M.get(at);
      St &&
        qe !== "" &&
        Te.push(
          `<ExtendedAttribute><FieldID>${St}</FieldID><Value>${escapeXml(String(qe).slice(0, 255))}</Value></ExtendedAttribute>`,
        );
    }
    ((He.baselineStart || He.baselineFinish) &&
      Te.push(
        `<Baseline><Number>0</Number>${As("Start", fa(He.baselineStart || ""))}${As("Finish", fa(He.baselineFinish || ""))}</Baseline>`,
      ),
      Te.push(`<Active>${He.inactive ? 0 : 1}</Active><Manual>${He.manual ? 1 : 0}</Manual></Task>`),
      $e.push(Te.join("")));
  }
  ($e.push("</Tasks>"),
    j &&
      n.push({
        code: "mspdi-progress",
        severity: "info",
        message: `${j} in-progress activities: Duration written as actual-to-date + remaining so MS Project's recalculated finish equals the P6 expected finish; the P6 Original Duration is kept in custom field Duration1.`,
        hint: "",
      }),
    i &&
      n.push({
        code: "mspdi-summary-links",
        severity: "info",
        message: `${i} summary task${i === 1 ? "" : "s"} with relationships written as MS Project summary tasks carrying those links (as in the source).`,
        hint: "",
      }),
    x &&
      n.push({
        code: "mspdi-pinned-open",
        severity: "info",
        message: `${x} unlinked activities carry a Start No Earlier Than at their P6 date (MS Project would otherwise move them to the Project Start Date).`,
        hint: "",
      }),
    k &&
      n.push({
        code: "mspdi-pinned-milestones",
        severity: "info",
        message: `${k} P6 start milestones carry a Start No Earlier Than at their P6 date (MS Project would otherwise show them at the predecessor's finish, the previous working day).`,
        hint: "",
      }),
    $e.push("<Resources>"));
  for (const X of t.resources) {
    const He = N.get(X.id),
      tt = X.type === "material" ? 0 : X.type === "cost" ? 2 : 1;
    $e.push(
      `<Resource><UID>${He}</UID><ID>${He}</ID>${As("Name", X.name)}<Type>${tt}</Type><IsNull>0</IsNull>${As("Initials", e.allFields ? X.id : X.id.slice(0, 8))}${As("EmailAddress", X.email)}<MaxUnits>${X.maxUnits || 1}</MaxUnits><OverAllocated>0</OverAllocated><CanLevel>1</CanLevel><AccrueAt>3</AccrueAt><StandardRate>${X.standardRate || 0}</StandardRate><StandardRateFormat>2</StandardRateFormat><OvertimeRate>0</OvertimeRate><OvertimeRateFormat>2</OvertimeRateFormat><CostPerUse>0</CostPerUse><CalendarUID>${p}</CalendarUID><IsGeneric>0</IsGeneric><IsInactive>0</IsInactive><IsEnterprise>0</IsEnterprise><IsCostResource>${tt === 2 ? 1 : 0}</IsCostResource></Resource>`,
    );
  }
  return (
    $e.push("</Resources><Assignments>"),
    t.assignments.forEach((X, He) => {
      const tt = $.get(X.activityId),
        je = N.get(X.resourceId);
      tt == null ||
        je == null ||
        $e.push(
          `<Assignment><UID>${He + 1}</UID><TaskUID>${tt}</TaskUID><ResourceUID>${je}</ResourceUID><ActualCost>${X.actualCost || 0}</ActualCost><ActualWork>${formatIsoDuration(X.actualHours || 0)}</ActualWork><Cost>${X.plannedCost || 0}</Cost><RemainingCost>${Math.max(0, (X.plannedCost || 0) - (X.actualCost || 0))}</RemainingCost><RemainingWork>${formatIsoDuration(X.remainingHours || 0)}</RemainingWork><Units>${X.units || 1}</Units><Work>${formatIsoDuration(X.plannedHours || 0)}</Work></Assignment>`,
        );
    }),
    $e.push("</Assignments></Project>"),
    {
      xml: $e.join(""),
      findings: n,
      activityIdFieldId: oe,
      uidByActivityId: $,
    }
  );
}
export { writeMspdi };
