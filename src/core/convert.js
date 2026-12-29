import { xbOneLinkPerPair } from "../readers/mpp-schedule.js";
import { CODE_PAGES, Th, decodeText } from "./text-encoding.js";
import { expandSummaryLinks, w0 } from "./links.js";
import { verifyRoundTrip } from "./verify.js";
import { StrictBlockError, scheduleToXer } from "../xer/convert.js";
import { a1, finding, i1, o1, r1, utf8 } from "../readers/other.js";
import { readScheduleFile, routeFindings } from "../readers/index.js";
import {
  Ak,
  Nb,
  applyIdRules,
  assuranceTables,
  mspdiBytes,
  p6XmlBytes,
  writeGanttProject,
  writeMpx,
  writeTarget,
  zipStore,
} from "../writers/other.js";
import { cleanName } from "./names.js";
import { previewReschedule } from "../quality/tests.js";
function conversionAudit(t, e, n, i, o, r, c) {
  return JSON.stringify(
    {
      product: "Xerbrij",
      generated_at: new Date().toISOString(),
      source: {
        file: t.sourceName,
        format: t.sourceKind,
        version: t.sourceVersion,
        sha256: o,
      },
      target: {
        format: e,
        sha256: r,
      },
      project: {
        id: t.projectId,
        name: t.projectName,
        data_date: t.dataDate,
        planned_start: t.plannedStart,
        planned_finish: t.plannedFinish,
      },
      counts: {
        wbs: t.wbs.length,
        activities: t.activities.length,
        relationships: t.relationships.length,
        calendars: t.calendars.length,
        resources: t.resources.length,
        assignments: t.assignments.length,
      },
      fidelity: c,
      verification: i,
      issues: n,
    },
    null,
    2,
  );
}
function Rg(t) {
  return cleanName(t.replace(/\.[^.]+$/, ""));
}
function xbMilestones(t, e) {
  if (e !== "xer" && e !== "pmxml") return [];
  const out = [],
    off = new Set(t.activities.filter((a) => a.inactive).map((a) => a.id));
  if (off.size) {
    const n = t.relationships.length,
      names = t.activities.filter((a) => off.has(a.id));
    ((t.activities = t.activities.filter((a) => !off.has(a.id))),
      (t.relationships = t.relationships.filter((r) => !off.has(r.predecessorId) && !off.has(r.successorId))),
      (t.assignments = t.assignments.filter((r) => !off.has(r.activityId))),
      out.push(
        finding(
          "inactive-tasks",
          "warning",
          "transformed",
          "Inactive tasks",
          `${off.size} inactive tasks and ${n - t.relationships.length} links to them were left out, because P6 has no inactive state and would schedule them as live work: ${names
            .slice(0, 6)
            .map((a) => `${a.id} ${a.name}`)
            .join("; ")}${off.size > 6 ? "; …" : ""}.`,
          "Reactivate them in MS Project first if they belong in the P6 programme.",
        ),
      ));
  }
  if (t.sourceKind === "pmxml") {
    const has = new Set(t.assignments.map((a) => a.activityId));
    t.activities.forEach(
      (a) =>
        a.percentType === "Units" &&
        !has.has(a.id) &&
        a.p6 &&
        ((a.p6.complete_pct_type = "CP_Phys"), (a.p6.phys_complete_pct = a.percentComplete)),
    );
  }
  const l = t.activities.filter((a) => a.milestone && a.durationHours > 0 && a.activityType !== "WBS Summary");
  l.forEach((a) => ((a.milestone = false), (a.activityType = "Task Dependent")));
  return l.length
    ? [
        ...out,
        finding(
          "milestone-duration",
          "warning",
          "transformed",
          "Milestones",
          `${l.length} tasks are flagged as milestones but have a duration (${l
            .slice(0, 5)
            .map((a) => a.id)
            .join(
              ", ",
            )}${l.length > 5 ? ", …" : ""}). P6 milestones have no duration, so they are written as normal activities with their duration kept.`,
          "Set the duration to zero in MS Project if they are true milestones.",
        ),
      ]
    : out;
}
async function convertSchedule(t, e, n) {
  const i = await readScheduleFile(t, e);
  if (!i.supported || !i.schedule) throw new Error(i.issues[0]?.message || "This format cannot be read in a browser.");
  if (i1(e))
    throw new Error(
      `${e.toUpperCase()} output cannot be written in a browser; it needs the licensed desktop application.`,
    );
  const o = applyIdRules(i.schedule, n),
    r = [...xbMilestones(o, e), ...routeFindings(o, e)],
    c = r.filter((re) => re.fidelity === "blocked");
  if (n.strictMode && c.length) throw new Error(`Strict fidelity mode blocked conversion: ${c[0].message}`);
  let d,
    u,
    f,
    A = "Converted target schedule",
    p = "The target was parsed back and reconciled against the canonical schedule field by field.",
    g = null;
  if (e === "xer") {
    const re =
      i.detected === "mspdi" &&
      !!i.schedule.originalText &&
      !i.schedule.originalText.includes("<Alias>P6 Original Duration</Alias>");
    ((g = scheduleToXer(o, n, re ? i.schedule.originalText : null)),
      (d = g.bytes),
      (u = "xer"),
      (f = "text/plain"),
      (A = "P6 XER written by the verified engine (CPM oracle + self-check)"));
    for (const oe of g.audit.items || [])
      (oe.severity === "info" &&
        !/oracle|reproduce|calendar|data date|holiday|summary|late dates|F9/i.test(oe.message)) ||
        r.push(
          finding(
            `engine-${oe.category}`,
            oe.severity,
            oe.severity === "error" ? "blocked" : oe.severity === "warning" ? "transformed" : "exact",
            `Engine · ${oe.category}`,
            oe.message,
            "",
            oe.activity_id || "",
            oe.task_name || "",
          ),
        );
    if (g.stats.cpm_dates) {
      const oe = (J, P) => {
        const Y = P == null ? "" : String(P);
        return !Y || Y === "n/a"
          ? null
          : Y.endsWith("/0")
            ? `${J}: none stored in the source to compare`
            : `${J} ${Y} reproduced`;
      };
      p =
        `Independent CPM oracle (MS Project's scheduler reproduced on the translated calendars, lags and constraints): ${[oe("dates", g.stats.cpm_dates), oe("total float", g.stats.cpm_float), oe("critical flags", g.stats.cpm_critical)].filter(Boolean).join("; ")}. ` +
        p;
    }
    if (g.lostChars.length || g.substitutedChars.length) {
      const oe = CODE_PAGES.find((W) => W.value === Th(n.xerEncoding)) || CODE_PAGES[0],
        ie = g.lostChars.reduce((W, L) => W + L.count, 0),
        J =
          g.lostNames
            .slice(0, 6)
            .map((W) => `"${W}"`)
            .join(", ") + (g.lostNames.length > 6 ? ` and ${g.lostNames.length - 6} more` : ""),
        P = g.substitutedChars.map((W) => `${W.char}→${W.standIn}`).join(", "),
        Y = g.lostChars.map((W) => `${W.char} (${W.code})`).join(", ");
      r.push(
        finding(
          "xer-encoding",
          ie ? "warning" : "info",
          "transformed",
          "XER text encoding",
          `${oe.label} cannot carry every character in this schedule. ${P ? `Written with stand-ins: ${P}. ` : ""}${ie ? `Written as "?" (${ie}): ${Y}. ` : ""}Affected: ${J}.`,
          "An XER file has no encoding declaration — P6 reads it in the Windows code page of the importing PC. Choose that code page under Conversion policy (Central European for a Polish P6), or export P6 XML, which is UTF-8 and keeps every character.",
        ),
      );
    }
  } else if (e === "pmxml") {
    let re = o;
    if (w0(o)) {
      const oe = expandSummaryLinks(o);
      if (oe.changed) {
        re = {
          ...o,
          relationships: oe.relationships,
        };
        for (const ie of oe.notes)
          r.push(
            finding(
              "summary-links",
              ie.approx ? "warning" : "info",
              "transformed",
              "Summary task links",
              ie.text,
              "MS Project summary-task links constrain every subtask; P6 ignores relationships on WBS Summary activities when scheduling, so the same constraint is placed on the activities themselves.",
              ie.summary,
              o.activities.find((J) => J.id === ie.summary)?.name || "",
            ),
          );
        for (const ie of oe.dropped)
          r.push(
            finding(
              "summary-links",
              "warning",
              "blocked",
              "Summary task links",
              `Link ${ie.link.type} from ${ie.link.pred} to ${ie.link.succ} dropped: ${ie.reason}`,
              "",
              ie.link.succ,
              "",
            ),
          );
      }
    }
    ((d = utf8.encode(p6XmlBytes(re, n))), (u = "xml"), (f = "application/xml"));
  } else
    e === "mspdi"
      ? (((re) => {
          re.dropped.length &&
            ((o.relationships = re.kept),
            r.push(
              finding(
                "mspdi-one-link",
                "warning",
                "transformed",
                "Logic",
                `${re.dropped.length} pairs of activities are joined by two relationships (for example SS and FF). MS Project allows one per pair: the controlling link was kept and these were left out: ${re.dropped
                  .slice(0, 8)
                  .map(
                    (ie) =>
                      `${ie.predecessorId} ${ie.type}${ie.lagHours ? (ie.lagHours > 0 ? "+" : "") + ie.lagHours + "h" : ""} ${ie.successorId}`,
                  )
                  .join("; ")}${re.dropped.length > 8 ? "; …" : ""}.`,
                "Keep the P6 file as the record of this logic, or convert to P6 XML instead.",
              ),
            ));
        })(xbOneLinkPerPair(o)),
        (d = utf8.encode(mspdiBytes(o, n))),
        mspdiBytes.last.findings.forEach(
          (re) =>
            /limit/.test(re.code) &&
            r.push(finding(re.code, re.severity, "preserved", "Custom fields", re.message, re.hint)),
        ),
        (u = "xml"),
        (f = "application/xml"))
      : e === "mpx"
        ? ((d = utf8.encode(writeMpx(o))), (u = "mpx"), (f = "text/plain"))
        : e === "gan"
          ? ((d = utf8.encode(writeGanttProject(o))), (u = "gan"), (f = "application/xml"))
          : e === "csv"
            ? ((d = utf8.encode(Ak(o))), (u = "csv"), (f = "text/csv"))
            : e === "xlsx"
              ? ((d = assuranceTables(o, r)),
                (u = "xlsx"),
                (f = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
              : ((d = utf8.encode(JSON.stringify(o, null, 2))), (u = "json"), (f = "application/json"));
  const m = `${Rg(t.name)}.${u}`;
  r.push(...(await previewReschedule(e, d, m)));
  let w, v;
  if (e === "xer" || e === "mspdi" || e === "pmxml") {
    const re = e === "xer" ? decodeText(d, Th(n.xerEncoding)) : new TextDecoder().decode(d);
    try {
      const oe = e === "xer" ? r1(m, re) : e === "mspdi" ? a1(m, re) : o1(m, re),
        ie = (L) => (L == null || L === "" ? undefined : String(Number.isFinite(Number(L)) ? Number(L) : L));
      let J = (L) => L.id,
        P = (L) => L.id;
      if (e === "mspdi") {
        const L = mspdiBytes.last.uidByActivityId;
        ((J = (V) => String(V.uid)), (P = (V) => String(L.get(V.id) ?? V.id)));
      }
      if (e === "xer")
        if (((J = (L) => ie(L.codes["MSP Unique ID"]) ?? L.id), g?.uidByActivityId)) {
          const L = g.uidByActivityId;
          P = (V) => String(L.get(V.id) ?? V.id);
        } else P = (L) => ie(L.uid) ?? L.id;
      v = verifyRoundTrip(
        o,
        oe,
        J,
        P,
        e === "xer" || e === "pmxml"
          ? {
              encoding: e === "xer" ? Th(n.xerEncoding) : "utf8",
              nameLimit: 120,
              wbsNameLimit: 100,
              distributeSummaryLinks: w0(o),
            }
          : undefined,
      );
      const W = v.checks.find((L) => L.field === "duration");
      w = {
        passed: v.passed,
        activityMatches: v.activityMatched,
        activityTotal: v.activityTotal,
        relationshipMatches: v.relationshipMatched,
        relationshipTotal: v.relationshipTotal,
        wbsMatches: v.wbsMatched,
        wbsTotal: v.wbsTotal,
        durationDeltaHours: W ? W.compared - W.matched : 0,
        problems: v.problems,
      };
    } catch (oe) {
      w = {
        passed: false,
        activityMatches: 0,
        activityTotal: o.activities.length,
        relationshipMatches: 0,
        relationshipTotal: o.relationships.length,
        wbsMatches: 0,
        wbsTotal: o.wbs.length,
        durationDeltaHours: 0,
        problems: [`Output could not be parsed back: ${oe instanceof Error ? oe.message : String(oe)}`],
      };
    }
  } else w = writeTarget(o, e, d, m);
  if (
    (w.passed ||
      r.push(
        finding(
          "verification",
          "error",
          "blocked",
          "Verification",
          w.problems.join(" "),
          "Review the detailed audit before importing the target file.",
        ),
      ),
    n.strictMode && !w.passed)
  )
    throw new StrictBlockError(
      `Strict fidelity mode blocked unverified output: ${w.problems.join(" ")}`,
      v?.checks.filter((re) => re.matched !== re.compared) || [],
    );
  const y = Math.max(1, r.length + o.activities.length + o.relationships.length),
    x = r.filter((re) => re.fidelity === "preserved").length,
    k = r.filter((re) => re.fidelity === "transformed").length,
    j = r.filter((re) => re.fidelity === "blocked").length,
    S = v
      ? v.checks.reduce(
          (re, oe) => ({
            m: re.m + oe.matched,
            n: re.n + oe.compared,
          }),
          {
            m: 0,
            n: 0,
          },
        )
      : null,
    N = {
      captured: S && S.n ? Math.round((1e3 * S.m) / S.n) / 10 : 100,
      native: Math.max(0, Math.round((1 - (x + k + j) / y) * 1e3) / 10),
      preserved: Math.round((x / y) * 1e3) / 10,
      blocked: Math.round((j / y) * 1e3) / 10,
    },
    D = new Uint8Array(await t.arrayBuffer()),
    [T, I] = await Promise.all([Nb(D), Nb(d)]),
    M = conversionAudit(o, e, r, w, T, I, N),
    z = utf8.encode(M),
    U = {
      [`source/${t.name}`]: D,
      [`target/${m}`]: d,
      "evidence/canonical-schedule.json": utf8.encode(JSON.stringify(o, null, 2)),
      "evidence/conversion-audit.json": z,
      "evidence/field-verification.json": utf8.encode(JSON.stringify(v || w, null, 2)),
      "evidence/README.txt": utf8.encode(`Xerbrij evidence package

Contains the untouched source, converted target, canonical schedule model, the field-level round-trip verification and the conversion audit.
`),
    };
  g &&
    ((U["evidence/engine-audit.html"] = utf8.encode(g.reportHtml)),
    (U["evidence/engine-audit.json"] = utf8.encode(g.reportJson)),
    (U["evidence/engine-log.txt"] = utf8.encode(
      g.log.join(`
`),
    )));
  const O = zipStore(U);
  return {
    filename: m,
    mime: f,
    bytes: d,
    bundleFilename: `${Rg(t.name)} - Evidence Pack.zip`,
    bundleBytes: O,
    auditFilename: `${Rg(t.name)} - Conversion Audit.json`,
    auditBytes: z,
    schedule: o,
    issues: r,
    verification: w,
    sha256: I,
    sourceSha256: T,
    fidelity: N,
    deliveryNote: A,
    verificationNote: p,
    fieldVerification: v,
    engine: g
      ? {
          stats: g.stats,
          log: g.log,
          reportHtml: g.reportHtml,
          warnings: g.warnings,
          errors: g.errors,
          selfCheck: g.selfCheck,
        }
      : undefined,
  };
}
export { convertSchedule };
