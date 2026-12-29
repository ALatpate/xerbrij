import { detectCodePage } from "../core/text-encoding.js";
import {
  a1,
  finding,
  i1,
  lk,
  o1,
  ok,
  r1,
  readCanonicalJson,
  readDelimited,
  readGanttProject,
  readMpx,
} from "./other.js";
import { xbRemember } from "../core/names.js";
import { addOpenFile } from "../views/DecisionsView.jsx";
function l1(t) {
  return t.filter(Boolean).sort()[0] || "";
}
function c1(t) {
  return t.filter(Boolean).sort().at(-1) || "";
}
function routeFindings(t, e) {
  const n = [...(t.readerFindings || [])];
  (e &&
    i1(e) &&
    n.push(
      finding(
        `bridge-target-${e}`,
        "error",
        "blocked",
        "Processing route",
        `${e.toUpperCase()} output cannot be written in a browser; it needs the licensed desktop application.`,
        "Choose an open interchange target in the hosted edition, or complete the native conversion on the Windows companion.",
      ),
    ),
    t.sourceKind === "mpp" &&
      n.push(
        finding(
          "mpp-reader-scope",
          "info",
          "preserved",
          "MPP reader",
          `Binary MPP decoded with the MPP14 reader (${t.sourceVersion}): outline, dates, durations, progress, constraints, deadlines, calendars with exceptions, relationships with lags, notes, custom fields, baselines, resources and assignments.`,
          "Recurring holidays and named work weeks are expanded into dated exceptions.",
        ),
      ));
  const i = new Set();
  for (const o of t.activities)
    (i.has(o.id) &&
      n.push(
        finding(
          `duplicate-${o.uid}`,
          "error",
          "blocked",
          "Identity",
          `Duplicate activity ID “${o.id}”.`,
          "Select generated IDs or resolve the duplicate before conversion.",
          o.id,
          o.name,
        ),
      ),
      i.add(o.id),
      (!o.start || !o.finish) &&
        n.push(
          finding(
            `dates-${o.uid}`,
            "warning",
            "preserved",
            "Dates",
            "Activity has an incomplete planned date pair.",
            "The stored values will be preserved; the target application may reschedule it.",
            o.id,
            o.name,
          ),
        ),
      o.manual &&
        (e === "xer" || e === "pmxml") &&
        n.push(
          finding(
            `manual-${o.uid}`,
            "warning",
            "transformed",
            "Scheduling",
            "Microsoft Project manual scheduling has no direct P6 equivalent.",
            "The activity dates are retained and the audit records the manual state.",
            o.id,
            o.name,
          ),
        ),
      o.summary &&
        t.relationships.some((r) => r.predecessorId === o.id || r.successorId === o.id) &&
        n.push(
          finding(
            `summary-logic-${o.uid}`,
            "warning",
            "transformed",
            "Logic",
            "Summary task carries relationship logic.",
            e === "xer"
              ? "Represented as a P6 WBS Summary activity."
              : "Relationship is retained against the summary task.",
            o.id,
            o.name,
          ),
        ),
      o.name.length > (e === "xer" || e === "pmxml" ? 120 : 255) &&
        n.push(
          finding(
            `name-${o.uid}`,
            "warning",
            "preserved",
            "Field limits",
            "Activity name exceeds the target-native field length.",
            "A target-safe display name is written and the full value remains in the evidence package.",
            o.id,
            o.name,
          ),
        ));
  for (const o of t.relationships)
    ((!i.has(o.predecessorId) || !i.has(o.successorId)) &&
      n.push(
        finding(
          `rel-${o.id}`,
          "error",
          "blocked",
          "Logic",
          "Relationship references a missing activity.",
          "Correct the source reference before conversion.",
          o.id,
          `${o.predecessorId} → ${o.successorId}`,
        ),
      ),
      o.predecessorId === o.successorId &&
        n.push(
          finding(
            `self-${o.id}`,
            "error",
            "blocked",
            "Logic",
            "Relationship links an activity to itself.",
            "Remove the invalid relationship.",
            o.id,
            o.predecessorId,
          ),
        ),
      o.external &&
        n.push(
          finding(
            `external-${o.id}`,
            "warning",
            "preserved",
            "External logic",
            "Cross-project relationship cannot be guaranteed in a single-project target file.",
            "The relationship and external flag remain in the evidence package.",
            o.id,
            `${o.predecessorId} → ${o.successorId}`,
          ),
        ),
      o.lagHours < 0 &&
        n.push(
          finding(
            `lead-${o.id}`,
            "info",
            "exact",
            "Logic",
            `Negative lag of ${Math.abs(o.lagHours)} hours is retained.`,
            "No action required; review against your scheduling standard.",
            o.id,
            `${o.predecessorId} → ${o.successorId}`,
          ),
        ));
  return (
    t.dataDate ||
      n.push(
        finding(
          "data-date",
          "warning",
          "preserved",
          "Progress",
          "The source does not define a reliable data/status date.",
          "Set a data date in conversion settings before generating a progressed P6 schedule.",
        ),
      ),
    e === "xlsx" &&
      n.push(
        finding(
          "xlsx-scope",
          "info",
          "preserved",
          "Target format",
          "Excel is an assurance workbook, not a native scheduling engine.",
          "All schedule tables are included, but scheduling behaviour requires P6, Microsoft Project or Powerproject.",
        ),
      ),
    t.activities.length ||
      n.push(
        finding(
          "no-activities",
          "error",
          "blocked",
          "Structure",
          "No activities were found in the source file.",
          "Check that the correct project was exported.",
        ),
      ),
    n
  );
}
async function readScheduleFile(t, e) {
  const r = await readScheduleFileRaw(t, e);
  r && r.schedule && (xbRemember(t.name, r.schedule), addOpenFile(t, r));
  return r;
}
async function readScheduleFileRaw(t, e) {
  const n = t.name.toLowerCase().split(".").pop() || "",
    i = {
      mpd: {
        detected: "mpp",
        label: "Microsoft Project database",
        guidance: "Open with the legacy Microsoft Project/MPXJ bridge and export MSP XML.",
      },
      mpw: {
        detected: "mpp",
        label: "Microsoft Project workspace",
        guidance: "Resolve the linked projects through the Microsoft Project bridge.",
      },
      pp: {
        detected: "pp",
        label: "Asta Powerproject PP",
        guidance: "Open with the licensed Powerproject bridge, or export Primavera XER/XML or Microsoft Project XML.",
      },
      ppb: {
        detected: "pp",
        label: "Asta Powerproject baseline",
        guidance: "Open the baseline with the licensed Powerproject bridge and export an interchange schedule.",
      },
      mdb: {
        detected: "pp",
        label: "Asta/legacy project database",
        guidance: "Resolve the database through the matching licensed desktop bridge.",
      },
      spx: {
        detected: "spx",
        label: "Safran Project SPX",
        guidance: "Process through Safran Project/Planner or the Safran bridge, then export XER or MSP XML.",
      },
      sp: {
        detected: "spx",
        label: "Safran/SYNCHRO project",
        guidance: "The .sp extension is vendor-specific; select the matching Safran or SYNCHRO desktop bridge.",
      },
      spp: {
        detected: "spx",
        label: "Safran Planner legacy SPP",
        guidance: "Open in a compatible Safran release and export SPX, XER or MSP XML.",
      },
      bk3: {
        detected: "bk3",
        label: "Deltek Open Plan BK3",
        guidance: "Process through Deltek Open Plan/Acumen and export MSP XML or XER.",
      },
      pod: {
        detected: "pod",
        label: "ProjectLibre/OpenProj POD",
        guidance: "Open in ProjectLibre and export Microsoft Project XML.",
      },
      hsp: {
        detected: "tilos",
        label: "TILOS project",
        guidance: "Use the licensed TILOS exchange module to export Primavera or Microsoft Project XML.",
      },
      dir: {
        detected: "suretrak",
        label: "Primavera SureTrak DIR",
        guidance: "Use Powerproject/P6 or the legacy bridge to convert the SureTrak project.",
      },
      stx: {
        detected: "suretrak",
        label: "Primavera SureTrak STX",
        guidance: "Use Powerproject/P6 or the legacy bridge to convert the SureTrak project.",
      },
      sdef: {
        detected: "sdef",
        label: "USACE SDEF",
        guidance:
          "Use the controlled SDEF bridge because its fixed-width contract codes require project-specific validation.",
      },
    };
  if (i[n]) {
    const p = i[n];
    return {
      detected: p.detected,
      label: p.label,
      version: "Desktop / controlled exchange",
      supported: false,
      needsDesktopBridge: true,
      schedule: null,
      issues: [
        finding(
          "desktop-bridge",
          "error",
          "blocked",
          "Processing route",
          `${t.name} cannot be read in a browser.`,
          p.guidance,
        ),
      ],
    };
  }
  if (n === "mpp" || n === "mpt")
    try {
      const p = await lk(t.name, await t.arrayBuffer());
      return {
        detected: "mpp",
        label: n === "mpt" ? "Microsoft Project template" : "Microsoft Project MPP",
        version: p.sourceVersion,
        supported: true,
        needsDesktopBridge: false,
        schedule: p,
        issues: routeFindings(p, e),
      };
    } catch (p) {
      return {
        detected: "mpp",
        label: n === "mpt" ? "Microsoft Project template" : "Microsoft Project MPP",
        version: "Unsupported MPP generation",
        supported: false,
        needsDesktopBridge: false,
        schedule: null,
        issues: [
          finding(
            "mpp-parse",
            "error",
            "blocked",
            "MPP parsing",
            `This MPP file could not be decoded locally: ${p instanceof Error ? p.message : String(p)}`,
            "Use a modern Microsoft Project MPP file, or save the project as Microsoft Project XML and retry.",
          ),
        ],
      };
    }
  const o = new Uint8Array(await t.arrayBuffer()),
    c =
      /\.(xer|mpx)$/i.test(t.name) || (o.length > 6 && o[0] === 69 && o[1] === 82 && o[2] === 77 && o[3] === 72)
        ? detectCodePage(o, "cp1252")
        : null,
    d = c ? c.text : new TextDecoder().decode(o),
    u = ok(t.name, d);
  let f;
  const A =
    c && c.nonAscii && c.encoding !== "utf8" && (u === "xer" || u === "mpx")
      ? [
          finding(
            "source-encoding",
            "info",
            "exact",
            "Source text encoding",
            "Accented and special characters were decoded as Windows-1252 (Western European), the code page P6 and MS Project use on English, Irish, Spanish or Italian Windows.",
            "If the file came from a Polish/Central European P6 and names look wrong, export P6 XML instead - it is UTF-8 and unambiguous.",
          ),
        ]
      : [];
  if (u === "mspdi") f = a1(t.name, d);
  else if (u === "mpx") f = readMpx(t.name, d);
  else if (u === "xer") f = r1(t.name, d);
  else if (u === "pmxml") f = o1(t.name, d);
  else if (u === "gan") f = readGanttProject(t.name, d);
  else if (u === "csv") f = readDelimited(t.name, d);
  else if (u === "json") f = readCanonicalJson(t.name, d);
  else
    return {
      detected: "unknown",
      label: "Unknown schedule",
      version: "",
      supported: false,
      needsDesktopBridge: false,
      schedule: null,
      issues: [
        finding(
          "unknown-format",
          "error",
          "blocked",
          "Format",
          "The schedule format could not be identified.",
          "Use XER, P6 XML, Microsoft Project XML/MPX, GanttProject, CSV, canonical JSON, or the a desktop app for proprietary formats.",
        ),
      ],
    };
  return {
    detected: u,
    label:
      u === "mspdi"
        ? "Microsoft Project XML"
        : u === "mpx"
          ? "Microsoft Project MPX"
          : u === "xer"
            ? "Primavera P6 XER"
            : u === "pmxml"
              ? "Primavera P6 XML"
              : u === "gan"
                ? "GanttProject GAN"
                : u === "json"
                  ? "Canonical schedule JSON"
                  : "Schedule CSV",
    version: f.sourceVersion,
    supported: true,
    needsDesktopBridge: false,
    schedule: f,
    issues: [...A, ...routeFindings(f, e)],
  };
}
export { l1, c1, routeFindings, readScheduleFile, readScheduleFileRaw };
