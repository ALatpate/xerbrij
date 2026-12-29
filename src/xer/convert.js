import { toIsoDateTime } from "../core/xml-and-dates.js";
import { qj } from "../readers/mspdi.js";
import { Th, nS } from "../core/text-encoding.js";
import { w0 } from "../core/links.js";
import { writeMspdi } from "../writers/mspdi.js";
import { parseLocalDate, parseProjectXml } from "./project-xml.js";
import { XerBuilder, mapConstraint } from "./builder.js";
import { xerBytes, zS } from "./output.js";
import { checkXer, conversionReportHtml, previewOnLogic, previewP6Dates, reproduceProjectDates } from "./checks.js";
function projectXmlToXer(t, e, n) {
  const i = (v) => {
      n && n(v);
    },
    o = Object.assign(mapConstraint(), e || {});
  i("Reading Microsoft Project XML ...");
  const r = parseProjectXml(t);
  (i(
    `  ${r.tasks.length} tasks, ${r.calendars.size} calendars, ${r.resources.size} resources, ${r.assignments.length} assignments`,
  ),
    i("Translating to P6 ..."));
  const c = new XerBuilder(r, o),
    d = c.run(),
    u = c.A;
  if (
    (i(
      `  ${u.stats.activities} activities, ${u.stats.wbs_nodes} WBS nodes, ${u.stats.relationships} relationships, ${u.stats.calendars} calendars`,
    ),
    i("Running quality checks ..."),
    previewP6Dates(r, d, u),
    o.datePreview)
  ) {
    i("Previewing P6 dates ...");
    try {
      ((u.preview = reproduceProjectDates(d, o.previewToleranceHours)),
        i(
          `  ${u.preview.matched} of ${u.preview.compared} comparable activities reproduce MS Project's dates; ${u.preview.mismatches.length} would move`,
        ));
    } catch (v) {
      u.warn("preview", "Date preview failed: " + v.message);
    }
  }
  if (o.datePreview) {
    i("Reproducing MS Project's scheduler (independent CPM oracle) ...");
    try {
      ((u.cpm = previewOnLogic(d, 0.1)),
        i(
          `  dates ${u.cpm.dateMatched}/${u.cpm.dateCompared}, total float ${u.cpm.matched}/${u.cpm.compared}, critical flags ${u.cpm.criticalMatched}/${u.cpm.criticalCompared} reproduced`,
        ),
        (u.stats.cpm_dates = `${u.cpm.dateMatched}/${u.cpm.dateCompared}`),
        (u.stats.cpm_float = u.cpm.floatOracleApplicable ? `${u.cpm.matched}/${u.cpm.compared}` : "n/a"),
        (u.stats.cpm_critical = u.cpm.floatOracleApplicable
          ? `${u.cpm.criticalMatched}/${u.cpm.criticalCompared}`
          : "n/a"),
        u.cpm.note && (i("  " + u.cpm.note), (u.stats.cpm_note = u.cpm.note), u.info("cpm", u.cpm.note)));
    } catch (v) {
      u.warn("cpm", "CPM oracle failed: " + v.message);
    }
  }
  i("Writing XER ...");
  const f = zS(d, o);
  (o.verify &&
    (i("Verifying the XER ..."),
    (u.verification = checkXer(f, r, d)),
    i(
      "  " +
        (u.verification.ok ? "self-check passed" : "self-check found problems: " + u.verification.problems.join("; ")),
    )),
    (u.stats.warnings = u.count("warning")),
    (u.stats.errors = u.count("error")));
  const A = conversionReportHtml(u, o, "Xerbrij"),
    p = xerBytes(f, o.encoding),
    g = p.bytes,
    m = [...p.lost.entries()].map(([v, y]) => ({
      char: v,
      code: "U+" + v.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
      count: y,
    })),
    w = [...p.substituted.entries()].map(([v, y]) => ({
      char: v,
      code: "U+" + v.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
      standIn: y,
    }));
  return (
    w.length &&
      i(
        `  ${w.length} character kinds outside the ${o.encoding || "cp1252"} code page written with stand-ins (${w.map((v) => v.char + "->" + v.standIn).join(" ")})`,
      ),
    m.length &&
      i(
        `  ${m.reduce((v, y) => v + y.count, 0)} characters outside the ${o.encoding || "cp1252"} code page written as "?" (${m.map((v) => v.char).join(" ")})`,
      ),
    {
      project: r,
      bundle: d,
      audit: u,
      xerText: f,
      xerBytes: g,
      lostChars: m,
      substitutedChars: w,
      reports: A,
      stats: u.stats,
      warnings: u.stats.warnings,
      errors: u.stats.errors,
      ok: u.stats.errors === 0 && (!u.verification || u.verification.ok),
    }
  );
}
function nk(t, e, n) {
  return {
    activityIdMode: n
      ? "field:Activity ID"
      : t.activityIdMode === "generate"
        ? "p6"
        : t.activityIdMode === "outline"
          ? "outline"
          : "msp_id",
    activityIdPrefix: t.activityPrefix || "A",
    activityIdBase: t.activityStart || 1e3,
    activityIdStep: t.activityStep || 10,
    projectShortName: (e.projectId || "").slice(0, 20),
    projectName: e.projectName,
    currency: (e.currency || "").slice(0, 3),
    dataDate: t.dataDate ? t.dataDate.slice(0, 16).replace("T", " ") : "",
    resources: !!t.includeResources,
    rates: !!t.includeCosts,
    expenses: !!t.includeCosts,
    notes: !!t.includeNotes,
    traceUdfs: true,
    datePreview: true,
    verify: true,
    encoding: Th(t.xerEncoding),
    summaryLinks: w0(e) ? "distribute" : "wbs_summary",
  };
}
function scheduleToXer(t, e, n) {
  const i = [];
  let o = n,
    r = null;
  if (!o) {
    const f = writeMspdi(t, {
      pinOpenStarts: false,
      progress: "raw",
      allFields: true,
    });
    ((o = f.xml), (r = f.uidByActivityId));
  }
  const eo = nk(e, t, !n);
  if (n && eo.activityIdMode === "msp_id") {
    const al = [...n.matchAll(/<(?:Alias|FieldName)>([^<]+)<\/(?:Alias|FieldName)>/g)]
      .map((q) => q[1].trim())
      .find((q) => qj.includes(q.toLowerCase()));
    al && (eo.activityIdMode = "field:" + al);
  }
  if (t.sourceKind === "xer" || t.sourceKind === "pmxml") {
    eo.p6Source = true;
    eo.p6Sched = t.p6Sched || null;
    eo.p6Proj =
      !e.dataDate && t.p6Proj
        ? Object.fromEntries(
            Object.entries(t.p6Proj).map(([f, A]) => [
              f,
              /_date$/.test(f) ? parseLocalDate(toIsoDateTime(A)) : /_cnt$/.test(f) ? +A : A,
            ]),
          )
        : null;
    eo.codeValues = t.codeValues || null;
    eo.customFields = t.codeKinds || {};
    eo.pinOpenStarts = false;
    eo.p6Rsrc = new Map(
      t.resources.map((f, A) => [
        A + 1,
        f.p6Type || (f.type === "material" ? "RT_Mat" : f.type === "nonlabor" ? "RT_Equip" : "RT_Labor"),
      ]),
    );
    eo.p6Asg = new Map(t.assignments.map((f, A) => [A + 1, f.p6]).filter((f) => f[1]));
    eo.p6Overrides = new Map(
      t.activities
        .filter((f) => f.p6 && r.has(f.id))
        .map((f) => [
          String(r.get(f.id)),
          Object.fromEntries(
            Object.entries(f.p6).map(([k, v]) => [
              k,
              /_date2?$/.test(k)
                ? v
                  ? parseLocalDate(toIsoDateTime(v))
                  : null
                : /_(cnt|qty|pct|wt|path|order)$/.test(k)
                  ? v === ""
                    ? ""
                    : +v
                  : v,
            ]),
          ),
        ]),
    );
  }
  const c = projectXmlToXer(o, eo, (f) => i.push(f)),
    d = Th(e.xerEncoding),
    u = [];
  if (c.lostChars.length || c.substitutedChars.length) {
    const f = new Set(),
      A = (p, g) => {
        nS(g || "", d).length && !f.has(p + g) && (f.add(p + g), u.push(`${p} ${g}`));
      };
    (t.wbs.forEach((p) => A("WBS", p.name)),
      t.activities.forEach((p) => A(p.id, p.name)),
      t.calendars.forEach((p) => A("calendar", p.name)),
      (t.resources || []).forEach((p) => A("resource", p.name)));
  }
  return {
    bytes: c.xerBytes,
    text: c.xerText,
    log: i,
    stats: c.stats,
    warnings: c.warnings,
    errors: c.errors,
    ok: c.ok,
    reportHtml: c.reports.html,
    reportJson: c.reports.json,
    audit: c.audit,
    uidByActivityId: r,
    selfCheck: c.audit.verification
      ? {
          ok: c.audit.verification.ok,
          problems: c.audit.verification.problems,
        }
      : null,
    lostChars: c.lostChars,
    substitutedChars: c.substitutedChars,
    lostNames: u,
  };
}
const DEFAULT_OPTIONS = {
  targetVersion: "P6 23.x / 24.x",
  activityIdMode: "preserve",
  activityPrefix: "A",
  activityStart: 1e3,
  activityStep: 10,
  dataDate: "",
  includeResources: true,
  includeCosts: true,
  includeNotes: true,
  strictMode: true,
  preserveUnsupported: true,
  xerEncoding: "cp1252",
};
class StrictBlockError extends Error {
  details;
  constructor(e, n) {
    (super(e), (this.name = "StrictBlockError"), (this.details = n));
  }
}
export { scheduleToXer, DEFAULT_OPTIONS, StrictBlockError };
