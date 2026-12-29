import { writeMspdi } from "./mspdi.js";
import { writeP6Xml } from "./p6xml.js";
import { Bm, Hl, a1, o1, r1, readDelimited, readGanttProject, readMpx, utf8 } from "../readers/other.js";
function dk(t, e, n) {
  return n.activityIdMode === "generate"
    ? `${n.activityPrefix || "A"}${n.activityStart + e * n.activityStep}`.slice(0, 40)
    : n.activityIdMode === "outline" && t.outline
      ? t.outline.slice(0, 40)
      : t.id.slice(0, 40);
}
function applyIdRules(t, e) {
  const n = JSON.parse(JSON.stringify(t));
  n.dataDate = e.dataDate ? Bm(e.dataDate) : n.dataDate;
  const i = new Map();
  return (
    n.activities.forEach((o, r) => {
      const c = dk(o, r, e);
      (i.set(o.id, c), (o.id = c));
    }),
    n.relationships.forEach((o) => {
      ((o.predecessorId = i.get(o.predecessorId) || o.predecessorId),
        (o.successorId = i.get(o.successorId) || o.successorId));
    }),
    n.assignments.forEach((o) => (o.activityId = i.get(o.activityId) || o.activityId)),
    e.includeResources || ((n.resources = []), (n.assignments = [])),
    e.includeCosts ||
      (n.resources.forEach((o) => (o.standardRate = 0)),
      n.assignments.forEach((o) => {
        ((o.plannedCost = 0), (o.actualCost = 0));
      })),
    e.includeNotes || n.activities.forEach((o) => (o.notes = "")),
    n
  );
}
function mspdiBytes(t, e) {
  const r = writeMspdi(t, {
    pinOpenStarts: e?.keepP6Dates !== false,
    pinMilestones: e?.pinMilestones !== false,
  });
  return ((mspdiBytes.last = r), r.xml);
}
function p6XmlBytes(t, e) {
  const n = e.targetVersion.match(/\d+(?:\.\d+)?/)?.[0] || "23.12";
  return writeP6Xml(t, n.includes(".") ? n : `${n}.12`).xml;
}
function toCsv(t) {
  return f2(t);
}
function writeMpx(t) {
  const e = new Map();
  t.activities.forEach((d, u) => e.set(d.id, u + 1));
  const n = new Map();
  for (const d of t.relationships) {
    const u = e.get(d.predecessorId);
    if (!u) continue;
    const f = d.lagHours ? `${d.lagHours >= 0 ? "+" : ""}${d.lagHours}h` : "";
    (n.has(d.successorId) || n.set(d.successorId, []), n.get(d.successorId).push(`${u}${d.type}${f}`));
  }
  const i = [
      "ID",
      "Unique ID",
      "Name",
      "WBS",
      "Outline Level",
      "Duration",
      "Remaining Duration",
      "% Complete",
      "Start",
      "Finish",
      "Actual Start",
      "Actual Finish",
      "Predecessors",
      "Calendar",
      "Milestone",
      "Summary",
      "Constraint Type",
      "Constraint Date",
      "Total Slack",
      "Free Slack",
    ],
    o = new Map();
  t.resources.forEach((d, u) => o.set(d.id, u + 1));
  const r = new Map();
  t.assignments.forEach((d) => {
    (r.has(d.activityId) || r.set(d.activityId, []), r.get(d.activityId).push(d));
  });
  const c = [
    "MPX,Microsoft Project for Windows,4.0,ANSI",
    `30,${toCsv(t.projectName)},${toCsv(t.projectId)},${toCsv(t.plannedStart)},${toCsv(t.plannedFinish)}`,
  ];
  return (
    t.resources.length &&
      (c.push("40,ID,Unique ID,Name,Email Address,Max Units,Standard Rate,Text1"),
      t.resources.forEach((d, u) =>
        c.push(`50,${[u + 1, u + 1, d.name, d.email, d.maxUnits, d.standardRate, d.id].map(toCsv).join(",")}`),
      )),
    c.push(`60,${i.map(toCsv).join(",")}`),
    t.activities.forEach((d, u) => {
      const f = d.outline ? d.outline.split(".").length : 1,
        A = [
          u + 1,
          u + 1,
          d.name,
          d.id,
          f,
          `${d.durationHours}h`,
          `${d.remainingHours}h`,
          d.percentComplete,
          d.start,
          d.finish,
          d.actualStart,
          d.actualFinish,
          (n.get(d.id) || []).join(";"),
          d.calendarId,
          d.milestone ? "Yes" : "No",
          d.summary ? "Yes" : "No",
          d.constraintType,
          d.constraintDate,
          d.totalFloatHours == null ? "" : `${d.totalFloatHours}h`,
          d.freeFloatHours == null ? "" : `${d.freeFloatHours}h`,
        ];
      (c.push(`70,${A.map(toCsv).join(",")}`), d.notes && c.push(`71,${toCsv(d.notes)}`));
      for (const p of r.get(d.id) || [])
        c.push(
          `75,${[o.get(p.resourceId) || p.resourceId, p.units, `${p.plannedHours}h`, `${p.actualHours}h`, `${p.remainingHours}h`, p.plannedCost, p.actualCost].map(toCsv).join(",")}`,
        );
    }),
    `${c.join(`\r
`)}\r
`
  );
}
function writeGanttProject(t) {
  const e = new Map();
  t.activities.forEach((r, c) => e.set(r.id, c + 1));
  const n = new Map();
  for (const r of t.relationships) (n.has(r.successorId) || n.set(r.successorId, []), n.get(r.successorId).push(r));
  const i = {
      SS: 0,
      SF: 1,
      FS: 2,
      FF: 3,
    },
    o = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<project name="${Hl(t.projectName)}" company="" webLink="" view-date="${Hl((t.dataDate || t.plannedStart).slice(0, 10))}" view-index="0" gantt-divider-location="300" resource-divider-location="300" version="3.3" locale="en">`,
      '<description>Xerbrij verified conversion</description><tasks empty-milestones="true">',
    ];
  for (const r of t.activities) {
    const c = e.get(r.id);
    o.push(
      `<task id="${c}" custom-id="${Hl(r.id)}" name="${Hl(r.name)}" color="#6f5fae" meeting="${r.milestone}" start="${Hl(r.start.slice(0, 10))}" duration="${r.milestone ? 0 : r.durationHours / 8}" complete="${Math.round(r.percentComplete)}" expand="true">`,
    );
    for (const d of n.get(r.id) || []) {
      const u = e.get(d.predecessorId);
      u && o.push(`<depend id="${u}" type="${i[d.type]}" difference="${d.lagHours / 8}" hardness="Strong"/>`);
    }
    o.push("</task>");
  }
  return (
    o.push("</tasks><resources>"),
    t.resources.forEach((r) =>
      o.push(
        `<resource id="${Hl(r.id)}" name="${Hl(r.name)}" function="Default:0" contacts="${Hl(r.email)}" phone=""/>`,
      ),
    ),
    o.push("</resources><allocations>"),
    t.assignments.forEach((r) =>
      o.push(
        `<allocation task-id="${e.get(r.activityId)}" resource-id="${Hl(r.resourceId)}" function="Default:0" responsible="false" load="${r.units * 100}"/>`,
      ),
    ),
    o.push("</allocations></project>"),
    o.join("")
  );
}
function f2(t) {
  const e = String(t ?? "");
  return /[",\r\n]/.test(e) ? `"${e.replace(/"/g, '""')}"` : e;
}
function Ak(t) {
  const e = new Map();
  t.relationships.forEach((o) => {
    (e.has(o.successorId) || e.set(o.successorId, []),
      e
        .get(o.successorId)
        .push(`${o.predecessorId}${o.type}${o.lagHours ? `${o.lagHours >= 0 ? "+" : ""}${o.lagHours}h` : ""}`));
  });
  const n = [
      "Activity ID",
      "Activity Name",
      "WBS",
      "Activity Type",
      "Start",
      "Finish",
      "Original Duration (h)",
      "Remaining Duration (h)",
      "% Complete",
      "Predecessors",
      "Calendar",
      "Constraint",
      "Constraint Date",
      "Total Float (h)",
      "Notes",
    ],
    i = t.activities.map((o) => [
      o.id,
      o.name,
      o.wbsId,
      o.activityType,
      o.start,
      o.finish,
      o.durationHours,
      o.remainingHours,
      o.percentComplete,
      (e.get(o.id) || []).join(";"),
      o.calendarId,
      o.constraintType,
      o.constraintDate,
      o.totalFloatHours ?? "",
      o.notes,
    ]);
  return `\uFEFF${[n, ...i].map((o) => o.map(f2).join(",")).join(`\r
`)}`;
}
function gk(t) {
  return typeof t == "number" && Number.isFinite(t)
    ? `<c t="n"><v>${t}</v></c>`
    : `<c t="inlineStr"><is><t>${Hl(t)}</t></is></c>`;
}
function yk(t) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${t.map((e, n) => `<row r="${n + 1}">${e.map(gk).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${vk(Math.max(...t.map((e) => e.length), 1))}${t.length}"/></worksheet>`;
}
function vk(t) {
  let e = "",
    n = t;
  for (; n > 0;) (n--, (e = String.fromCharCode(65 + (n % 26)) + e), (n = Math.floor(n / 26)));
  return e || "A";
}
function assuranceTables(t, e) {
  const n = [
      {
        name: "Activities",
        rows: [
          [
            "Activity ID",
            "Activity Name",
            "WBS",
            "Type",
            "Start",
            "Finish",
            "Original Duration (h)",
            "Remaining Duration (h)",
            "% Complete",
            "Calendar",
            "Constraint",
            "Constraint Date",
            "Total Float (h)",
            "Free Float (h)",
            "Notes",
          ],
          ...t.activities.map((r) => [
            r.id,
            r.name,
            r.wbsId,
            r.activityType,
            r.start,
            r.finish,
            r.durationHours,
            r.remainingHours,
            r.percentComplete,
            r.calendarId,
            r.constraintType,
            r.constraintDate,
            r.totalFloatHours ?? "",
            r.freeFloatHours ?? "",
            r.notes,
          ]),
        ],
      },
      {
        name: "Relationships",
        rows: [
          ["Relationship ID", "Predecessor", "Successor", "Type", "Lag (h)", "External"],
          ...t.relationships.map((r) => [
            r.id,
            r.predecessorId,
            r.successorId,
            r.type,
            r.lagHours,
            r.external ? "Yes" : "No",
          ]),
        ],
      },
      {
        name: "WBS",
        rows: [["WBS ID", "Code", "Name", "Parent"], ...t.wbs.map((r) => [r.id, r.code, r.name, r.parentId || ""])],
      },
      {
        name: "Calendars",
        rows: [
          ["Calendar ID", "Name", "Hours/day", "Hours/week", "Working days", "Exceptions", "Default"],
          ...t.calendars.map((r) => [
            r.id,
            r.name,
            r.hoursPerDay,
            r.hoursPerWeek,
            r.workingDays,
            r.exceptions,
            r.isDefault ? "Yes" : "No",
          ]),
        ],
      },
      {
        name: "Resources",
        rows: [
          ["Resource ID", "Name", "Type", "Max units", "Standard rate", "Email"],
          ...t.resources.map((r) => [r.id, r.name, r.type, r.maxUnits, r.standardRate, r.email]),
        ],
      },
      {
        name: "Conversion audit",
        rows: [
          ["Severity", "Fidelity", "Category", "Object ID", "Object", "Finding", "Resolution"],
          ...e.map((r) => [r.severity, r.fidelity, r.category, r.objectId, r.objectName, r.message, r.resolution]),
        ],
      },
    ],
    i = {},
    o = n
      .map(
        (r, c) =>
          `<Override PartName="/xl/worksheets/sheet${c + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join("");
  return (
    (i["[Content_Types].xml"] = utf8.encode(
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${o}</Types>`,
    )),
    (i["_rels/.rels"] = utf8.encode(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    )),
    (i["xl/workbook.xml"] = utf8.encode(
      `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${n.map((r, c) => `<sheet name="${Hl(r.name)}" sheetId="${c + 1}" r:id="rId${c + 1}"/>`).join("")}</sheets></workbook>`,
    )),
    (i["xl/_rels/workbook.xml.rels"] = utf8.encode(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${n.map((r, c) => `<Relationship Id="rId${c + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${c + 1}.xml"/>`).join("")}</Relationships>`,
    )),
    n.forEach((r, c) => (i[`xl/worksheets/sheet${c + 1}.xml`] = utf8.encode(yk(r.rows)))),
    zipStore(i)
  );
}
function crc32(t) {
  let e = 4294967295;
  for (const n of t) {
    e ^= n;
    for (let i = 0; i < 8; i++) e = (e >>> 1) ^ (3988292384 & -(e & 1));
  }
  return (e ^ 4294967295) >>> 0;
}
function Bl(t, e, n) {
  ((t[e] = n & 255), (t[e + 1] = (n >>> 8) & 255));
}
function cl(t, e, n) {
  ((t[e] = n & 255), (t[e + 1] = (n >>> 8) & 255), (t[e + 2] = (n >>> 16) & 255), (t[e + 3] = (n >>> 24) & 255));
}
function Pg(t) {
  const e = new Uint8Array(t.reduce((i, o) => i + o.length, 0));
  let n = 0;
  return (
    t.forEach((i) => {
      (e.set(i, n), (n += i.length));
    }),
    e
  );
}
function zipStore(t) {
  const e = [],
    n = [];
  let i = 0;
  for (const [d, u] of Object.entries(t)) {
    const f = utf8.encode(d),
      A = crc32(u),
      p = new Uint8Array(30 + f.length);
    (cl(p, 0, 67324752),
      Bl(p, 4, 20),
      Bl(p, 6, 2048),
      Bl(p, 8, 0),
      cl(p, 14, A),
      cl(p, 18, u.length),
      cl(p, 22, u.length),
      Bl(p, 26, f.length),
      p.set(f, 30),
      e.push(p, u));
    const g = new Uint8Array(46 + f.length);
    (cl(g, 0, 33639248),
      Bl(g, 4, 20),
      Bl(g, 6, 20),
      Bl(g, 8, 2048),
      Bl(g, 10, 0),
      cl(g, 16, A),
      cl(g, 20, u.length),
      cl(g, 24, u.length),
      Bl(g, 28, f.length),
      cl(g, 42, i),
      g.set(f, 46),
      n.push(g),
      (i += p.length + u.length));
  }
  const o = Pg(e),
    r = Pg(n),
    c = new Uint8Array(22);
  return (
    cl(c, 0, 101010256),
    Bl(c, 8, Object.keys(t).length),
    Bl(c, 10, Object.keys(t).length),
    cl(c, 12, r.length),
    cl(c, 16, o.length),
    Pg([o, r, c])
  );
}
function writeTarget(t, e, n, i) {
  if (e === "xlsx" || e === "json")
    return {
      passed: true,
      activityMatches: t.activities.length,
      activityTotal: t.activities.length,
      relationshipMatches: t.relationships.length,
      relationshipTotal: t.relationships.length,
      wbsMatches: t.wbs.length,
      wbsTotal: t.wbs.length,
      durationDeltaHours: 0,
      problems: [],
    };
  try {
    const o = new TextDecoder().decode(n),
      r =
        e === "xer"
          ? r1(i, o)
          : e === "pmxml"
            ? o1(i, o)
            : e === "mspdi"
              ? a1(i, o)
              : e === "mpx"
                ? readMpx(i, o)
                : e === "gan"
                  ? readGanttProject(i, o)
                  : readDelimited(i, o),
      c = new Set(t.activities.map((y) => y.id)),
      d = new Set(r.activities.map((y) => y.id)),
      u = [...c].filter((y) => d.has(y)).length,
      f = new Set(t.relationships.map((y) => `${y.predecessorId}|${y.successorId}|${y.type}|${y.lagHours}`)),
      A = new Set(r.relationships.map((y) => `${y.predecessorId}|${y.successorId}|${y.type}|${y.lagHours}`)),
      p = [...f].filter((y) => A.has(y)).length,
      g = t.activities.reduce((y, x) => y + x.durationHours, 0),
      m = r.activities.reduce((y, x) => y + x.durationHours, 0),
      w = Math.round((m - g) * 100) / 100,
      v = [];
    return (
      u !== t.activities.length && v.push(`${t.activities.length - u} activity identifiers did not round-trip.`),
      p !== t.relationships.length && v.push(`${t.relationships.length - p} relationships did not round-trip exactly.`),
      Math.abs(w) > 0.01 && v.push(`Total duration changed by ${w} hours.`),
      {
        passed: !v.length,
        activityMatches: u,
        activityTotal: t.activities.length,
        relationshipMatches: p,
        relationshipTotal: t.relationships.length,
        wbsMatches: Math.min(t.wbs.length, r.wbs.length),
        wbsTotal: t.wbs.length,
        durationDeltaHours: w,
        problems: v,
      }
    );
  } catch (o) {
    return {
      passed: false,
      activityMatches: 0,
      activityTotal: t.activities.length,
      relationshipMatches: 0,
      relationshipTotal: t.relationships.length,
      wbsMatches: 0,
      wbsTotal: t.wbs.length,
      durationDeltaHours: 0,
      problems: [`Output could not be parsed back: ${o instanceof Error ? o.message : String(o)}`],
    };
  }
}
async function Nb(t) {
  const e = t.buffer.slice(t.byteOffset, t.byteOffset + t.byteLength),
    n = await crypto.subtle.digest("SHA-256", e);
  return Array.from(new Uint8Array(n))
    .map((i) => i.toString(16).padStart(2, "0"))
    .join("");
}
export {
  applyIdRules,
  mspdiBytes,
  p6XmlBytes,
  writeMpx,
  writeGanttProject,
  Ak,
  assuranceTables,
  zipStore,
  writeTarget,
  Nb,
};
