import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { constraintCode } from "../core/verify.js";
import { calculateSchedule } from "../engine/cpm.js";
import { withFloat } from "../quality/dcma.js";
import { constraintLabel } from "../engine/paths.js";
import { PDF_COLOURS, PdfReport } from "../reports/pdf.js";
import { boldCell, headerCell, writeXlsx } from "../reports/xlsx.js";
import { downloadFile } from "../ui/shell.jsx";
import { programmeName, revisionOf } from "../core/names.js";
import { formatDay, formatNumber } from "../core/format.js";
import { checkOrders } from "../decide/engine.js";
import { ActivityLink, FilePicker } from "./DecisionsView.jsx";
import { sheetHeader } from "../app/brand.js";
/* ===== issue check: is this programme ready to leave the desk? ===== */
const IC_PO =
    /purchase order|\bPOs?\b|place (?:the )?order|order placed|(?:release|place|issue)\w* (?:of )?(?:the )?(?:\w+ ){0,2}order|reservation agreement/i,
  IC_GEN = /generator|genset/i;
const IC_FILE = /\.(?:mpp|xer|mpx|xlsx?|docx?|pdf|pptx?)\b/i,
  IC_VER =
    /\b(?:schedule|programme)\b[^.;]{0,30}\b(?:v|rev\.?\s?)\d+\b|\b(?:v|rev\.?\s?)\d+\b[^.;]{0,30}\b(?:schedule|programme)\b|\b(?:another|other|previous) (?:project|schedule|programme)/i,
  IC_COM =
    /\b(?:[DPCRV]|rev\.?\s?|draft\s?)\d+ comments?\b|\b(?:review|reviewer|manager)(?:'s)? comments?:|\bdraft \d+\b/i,
  IC_HOLD = /\b(?:TBC|TBD|TODO|XXX+)\b|\?\?\?/i;
const IC_SAID =
    /\b([A-Z][a-z]{2,})(?: [A-Z][a-z]+)? (?:said|says|confirmed|advised|asked|requested|commented|agreed|wants|wanted|mentioned|suggested|to confirm|to review|to advise|to check)\b/g,
  IC_FROM = /\b(?:per|by|from|with|via|cc|ask|see) ([A-Z][a-z]{2,}(?: [A-Z][a-z]+)?)\b/g;
const IC_PEOPLE = new Set(
  "Contractor Client Customer Engineer Employer Supplier Vendor Manufacturer Designer Architect Consultant Authority Council Utility Operator Building Project Programme Schedule Level Stage Section Data Hall Zone Crane January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday The This That These All Each Both First Second Third Design Construction Commissioning Procurement Planning Site North South East West Assumption Lead Teams Primavera Microsoft".split(
    " ",
  ),
);
const IC_SEC = [
  ["Milestones", /milestone/i],
  ["Pre-construction", /pre[- ]?con|design|permit|procure/i],
  ["Construction", /(?<!pre[- ]?)construction|civil|install/i],
  ["Commissioning", /commission|\bCx\b/i],
  ["Handover", /hand[- ]?over|taking[- ]?over/i],
];
const IC_MS = {
  gc: [
    ["Contract award or execution", /contract (?:award|execution|sign)|notice to proceed|\bNTP\b|award/i],
    ["Planning or building permit", /permit|planning (?:approval|permission|consent)|consent/i],
    ["Start on site", /start on site|site (?:possession|access|start)|construction (?:start|commence)|mobilis/i],
    ["Power available", /energis|energiz|power[- ]?on|permanent power/i],
    [
      "Integrated systems test or commissioning complete",
      /\bIST\b|integrated systems|\bL5\b|level 5|commissioning complete/i,
    ],
    ["Ready for use", /ready for (?:service|use|occupation)|\bRFS\b/i],
    [
      "Handover or completion",
      /hand[- ]?over|practical completion|project complete|building complete|substantial completion/i,
    ],
  ],
  epc: [
    ["Contract award or execution", /contract (?:award|execution|sign)|notice to proceed|\bNTP\b|award/i],
    ["Design complete", /design (?:complete|approved|freeze)|\bIFC\b|issued for construction/i],
    [
      "Main equipment delivered",
      /(?:transformer|turbine|switchgear|main equipment).*(?:deliver|arriv|on site)|deliver.*(?:transformer|turbine|switchgear|main equipment)/i,
    ],
    ["Start on site", /start on site|site (?:possession|access|start)|construction (?:start|commence)|mobilis/i],
    ["Installation or mechanical completion", /mechanical complet|installation complet|erection complet/i],
    ["Energisation", /energis|energiz|back[- ]?feed/i],
    ["Taking over or handover", /taking[- ]?over|hand[- ]?over|completion certificate|project complete/i],
  ],
};
const icText = (s) =>
    String(s || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  icDay = (v) => Math.floor(v / 864e5),
  icMs = (v) => {
    const d = parseDateTime(v || "");
    return Number.isFinite(d) ? d : null;
  };
const icKind = (t) => {
  const s =
      t.wbs.map((w) => w.name).join("|") +
      "|" +
      t.activities
        .slice(0, 4000)
        .map((a) => a.name)
        .join("|"),
    gc = /level \d|floor|roof|facade|fit[- ]?out|ready for (?:use|occupation)/i.test(s),
    epc = /substation|switchyard|\bGIS\b/i.test(s);
  return gc && epc ? "both" : epc ? "epc" : "gc";
};
function runIssueCheck(t, o) {
  const A = t.activities.filter((a) => !a.summary && a.activityType !== "WBS Summary" && !a.inactive),
    today = icDay(o.today),
    dd = icMs(t.dataDate),
    ddD = dd == null ? null : icDay(dd),
    G = [],
    D = formatDay,
    isDone = (a) => !!a.actualFinish || a.percentComplete >= 100,
    put = (tone, title, say, rows, sec) =>
      G.push({
        tone: rows.length ? tone : "good",
        title,
        say,
        rows,
        sec,
        was: tone,
      }),
    R = (a, what, top) => ({
      id: a.id,
      name: a.name,
      what,
      top: !!top,
    }),
    order = (a) => IC_PO.test(a.name) || (IC_GEN.test(a.name) && /order|procure|purchase/i.test(a.name)),
    sort = (l) => l.sort((x, y) => y.top - x.top);
  /* dates */
  const past = [],
    on = [],
    late = [],
    fut = [],
    nos = [];
  for (const a of A) {
    const s = icMs(a.start),
      f = icMs(a.finish),
      as = icMs(a.actualStart),
      af = icMs(a.actualFinish),
      po = order(a);
    if (dd != null && ((as != null && icDay(as) > ddD) || (af != null && icDay(af) > ddD)))
      fut.push(
        R(a, `Actual ${af != null && icDay(af) > ddD ? "finish " + D(af) : "start " + D(as)} is after the data date`),
      );
    if (isDone(a) || a.activityType === "Level of Effort") continue;
    if (as == null) {
      if (a.percentComplete > 0) nos.push(R(a, `${formatNumber(a.percentComplete)}% complete with no actual start`));
      else {
        const v = a.milestone ? (f ?? s) : s;
        if (v != null && icDay(v) < today)
          past.push(R(a, `${a.milestone ? "Planned for" : "Planned to start"} ${D(v)}${po ? ". Order" : ""}`, po));
        else if (v != null && ddD != null && icDay(v) === ddD)
          on.push(
            R(a, `${a.milestone ? "Planned for" : "Planned to start"} on the data date${po ? ". Order" : ""}`, po),
          );
      }
    } else if (f != null && icDay(f) < today)
      late.push(R(a, `Started ${D(as)}, planned to finish ${D(f)}, no actual finish`));
  }
  const S1 = "Dates";
  put(
    "bad",
    "Open work planned in the past",
    "Not started, but planned before the issue date. Orders come first.",
    sort(past),
    S1,
  );
  put(
    on.some((r) => r.top) ? "bad" : "warn",
    "Open work sitting on the data date",
    "Check that each one can really start that day.",
    sort(on),
    S1,
  );
  put("bad", "Work that should have finished", "Started, past its planned finish and with no actual finish.", late, S1);
  put("bad", "Actual dates after the data date", "An actual date cannot be in the future.", fut, S1);
  put("bad", "Progress with no actual start", "", nos, S1);
  /* notes and wording */
  const S2 = "Notes and wording",
    known = new Set();
  for (const x of [
    ...A.map((a) => a.name),
    ...t.wbs.map((w) => w.name),
    ...A.flatMap((a) =>
      Object.entries(a.codes || {})
        .filter(([k]) => !/note|comment/i.test(k))
        .map((e) => e[1]),
    ),
  ])
    for (const w of String(x).match(/[A-Z][a-z]{2,}/g) || []) known.add(w);
  const low = new Set();
  for (const a of A) for (const w of `${a.name} ${icText(a.notes)}`.match(/(?<![\p{L}])[a-z]{3,}/gu) || []) low.add(w);
  [
    "duration",
    "date",
    "lead",
    "price",
    "quote",
    "order",
    "delivery",
    "design",
    "team",
    "seller",
    "buyer",
    "landlord",
    "owner",
    "tenant",
  ].forEach((w) => low.add(w));
  const note = (a) =>
      [
        ...new Set(
          [
            icText(a.notes),
            ...Object.entries(a.codes || {})
              .filter(([k]) => /note|comment/i.test(k))
              .map((e) => icText(e[1])),
          ].filter(Boolean),
        ),
      ].join(" "),
    ppl = [],
    ref = [],
    com = [],
    plc = [],
    word = [],
    words = (o.words || "")
      .split(/[,;\n]+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 1),
    wre = words.map((w) => [
      w,
      new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu"),
    ]),
    cut = (s, re) => {
      const i = re ? Math.max(0, (re.exec(s)?.index ?? 0) - 30) : 0,
        q = (i > 0 ? "…" : "") + s.slice(i);
      return q.length > 120 ? q.slice(0, 118).trimEnd() + "…" : q;
    },
    doc = new Map();
  for (const a of A) {
    const n = note(a);
    if (n) {
      const hit = new Set();
      for (const re of [IC_SAID, IC_FROM])
        for (const m of n.matchAll(re))
          m[1].split(" ").every((w) => !IC_PEOPLE.has(w) && !known.has(w) && !low.has(w.toLowerCase())) &&
            hit.add(m[1]);
      for (const m of n.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)) hit.add(m[0]);
      hit.size && ppl.push(R(a, `"${[...hit].join('", "')}" in: ${cut(n)}`));
      const q = IC_FILE.test(n) ? IC_FILE : IC_VER.test(n) ? IC_VER : null;
      q && ref.push(R(a, cut(n, q)));
      IC_COM.test(n) && com.push(R(a, cut(n, IC_COM)));
    }
    const h = IC_HOLD.exec(`${a.id} | ${a.name} | ${n}`);
    h && plc.push(R(a, `"${h[0]}"${/XXX/i.test(a.id) ? " in the activity ID" : ""}`));
    for (const [w, re] of wre) {
      const f = re.test(a.name)
        ? "name"
        : re.test(n)
          ? "note"
          : Object.entries(a.codes || {}).find((e) => re.test(String(e[1])))?.[0];
      f && word.push(R(a, `"${w}" in the ${f === "name" || f === "note" ? f : "code " + f}`));
    }
    for (const [k, v] of Object.entries(a.codes || {}))
      if (!/note|comment/i.test(k) && IC_FILE.test(String(v))) {
        const e = doc.get(k) || {
          n: 0,
          v: new Set(),
        };
        e.n++;
        String(v)
          .split(";")
          .forEach((q) => IC_FILE.test(q) && e.v.add(q.trim()));
        doc.set(k, e);
      }
  }
  for (const w of t.wbs)
    for (const [q, re] of wre)
      re.test(w.name) &&
        word.push({
          id: "WBS",
          name: w.name,
          what: `"${q}" in the WBS name`,
        });
  put("bad", "People named in the notes", "Found by the way the sentence is written, so read each one.", ppl, S2);
  put("bad", "Notes that mention other files or programmes", "", ref, S2);
  put(
    "warn",
    "Review comments left in the notes",
    "Fine on a draft going back to the reviewer. Take them out before it goes to anyone else.",
    com,
    S2,
  );
  words.length && put("bad", "Words you asked to look for", words.join(", "), word, S2);
  put(
    "warn",
    "Activity codes that name other files",
    "These travel inside the file and anyone who opens it can read them.",
    [...doc].map(([k, e]) => ({
      id: k,
      name: `${e.n.toLocaleString("en-GB")} activities`,
      what: cut([...e.v].slice(0, 4).join("; ") + (e.v.size > 4 ? ` and ${e.v.size - 4} more` : "")),
    })),
    S2,
  );
  put("bad", "Placeholders left in", "TBC, TBD, XXX or ???", plc, S2);
  /* structure */
  const S3 = "Structure",
    W = t.wbs.map((w) => w.name).join(" | "),
    M = A.filter((a) => a.milestone).map((a) => a.name),
    k = o.kind === "auto" ? icKind(t) : o.kind,
    miss = [];
  for (const [n, re] of IC_SEC)
    re.test(W) ||
      miss.push({
        id: "WBS",
        name: n,
        what: "No section with this name",
      });
  for (const q of k === "both" ? ["gc", "epc"] : [k])
    for (const [n, re] of IC_MS[q])
      M.some((m) => re.test(m)) ||
        miss.some((x) => x.name === n) ||
        miss.push({
          id: q === "gc" ? "Building" : "Energy",
          name: n,
          what: "No milestone found by name",
        });
  put(
    "warn",
    "Main sections and milestones",
    "A quick look by name. The specification is still the reference.",
    miss,
    S3,
  );
  const kids = new Set(t.wbs.map((w) => w.parentId)),
    used = new Set(t.activities.map((a) => a.wbsId));
  put(
    "warn",
    "Empty WBS sections",
    "",
    t.wbs
      .filter((w) => w.parentId && !kids.has(w.id) && !used.has(w.id))
      .map((w) => ({
        id: w.code || "",
        name: w.name,
        what: "No activities",
      })),
    S3,
  );
  const ids = new Map(),
    bid = [];
  for (const a of A) {
    const q = a.id.trim().toUpperCase();
    ids.has(q) ? bid.push(R(a, "The same ID is used twice")) : ids.set(q, 1);
    if (/[\s_]/.test(a.id.trim())) bid.push(R(a, /_/.test(a.id) ? "Underscore in the ID" : "Space in the ID"));
  }
  put("warn", "Activity IDs", "Repeated IDs, underscores or spaces.", bid, S3);
  const nm = new Map();
  for (const a of A) {
    const q = icText(a.name).toLowerCase();
    nm.has(q) ? nm.get(q).push(a) : nm.set(q, [a]);
  }
  put(
    "warn",
    "Repeated activity names",
    "A reader cannot tell these apart on a filtered print. Milestones repeated on the same date are left out.",
    [...nm.values()]
      .filter(
        (l) =>
          l.length > 1 &&
          !(l.every((a) => a.milestone) && new Set(l.map((a) => icDay(icMs(a.finish) ?? 0))).size === 1),
      )
      .sort((x, y) => y.length - x.length)
      .map((l) => R(l[0], `Used ${l.length} times`)),
    S3,
  );
  /* logic */
  const S4 = "Logic",
    P = new Set(t.relationships.map((r) => r.successorId)),
    Q = new Set(t.relationships.map((r) => r.predecessorId)),
    op = A.filter((a) => !isDone(a) && a.activityType !== "Level of Effort"),
    first = op.reduce((x, a) => (!x || icMs(a.start) < icMs(x.start) ? a : x), null),
    last = op.reduce((x, a) => (!x || icMs(a.finish) > icMs(x.finish) ? a : x), null),
    end = [];
  for (const a of op) {
    const p = !P.has(a.id) && a !== first && !a.actualStart,
      q = !Q.has(a.id) && a !== last;
    (p || q) &&
      end.push(R(a, p && q ? "No predecessor and no successor" : p ? "No predecessor" : "No successor", p && q));
  }
  put("warn", "Open ends", "The first and last activities are left out.", sort(end), S4);
  const F = withFloat(t),
    hp = new Map(t.calendars.map((c) => [c.id, c.hoursPerDay || 8]));
  put(
    "bad",
    "Negative float",
    "",
    F.activities
      .filter((a) => !a.summary && !isDone(a) && a.totalFloatHours < -0.01)
      .sort((x, y) => x.totalFloatHours - y.totalFloatHours)
      .map((a) => R(a, `${formatNumber(a.totalFloatHours / (hp.get(a.calendarId) || 8))} days`)),
    S4,
  );
  put(
    "warn",
    "Fixed dates",
    "Must start or must finish constraints stop the logic from moving the date.",
    op
      .filter((a) => [2, 3].includes(constraintCode(a.constraintType)))
      .map((a) => R(a, `${constraintLabel(a.constraintType)} ${D(icMs(a.constraintDate))}`)),
    S4,
  );
  try {
    const { model: m, solution: q } = calculateSchedule(t),
      mv = [];
    m.cyclic.length &&
      put(
        "bad",
        "Activities in a loop",
        "",
        m.cyclic.map((id) => ({
          id,
          name: t.activities.find((a) => a.id === id)?.name || "",
          what: "Part of a loop of links",
        })),
        S4,
      );
    if (m.p6) {
      for (const x of m.nodes) {
        if (x.status === 2 || x.loe || !Number.isFinite(x.finish) || !Number.isFinite(q.ef[x.i])) continue;
        const v = x.finish === q.ef[x.i] ? 0 : x.cal.hoursBetween(x.finish, q.ef[x.i]);
        Math.abs(v) > 0.02 &&
          mv.push({
            id: x.id,
            name: x.name,
            what: `${D(x.finish)} becomes ${D(q.ef[x.i])}`,
            v: Math.abs(v),
            top: false,
          });
      }
      put(
        "bad",
        "Dates that change when you press F9",
        "The file was not scheduled after its last change.",
        mv.sort((a, b) => b.v - a.v),
        S4,
      );
    }
  } catch {}
  try {
    put(
      "warn",
      "Orders out of sequence",
      "Manufacture, factory test, delivery and installation, by name.",
      checkOrders(t)
        .bad.filter((b) => b.kind === "order")
        .map((b) => ({
          id: b.b.id,
          name: b.p,
          what: `${b.sb} starts ${b.days} calendar days before ${b.sa.toLowerCase()} finishes`,
        })),
      S4,
    );
  } catch {}
  const bad = G.filter((g) => g.tone === "bad"),
    warn = G.filter((g) => g.tone === "warn");
  return {
    G,
    bad,
    warn,
    kind: k,
    dd,
    n: A.length,
    today: o.today,
    words,
  };
}
const icHead = (r) =>
    r.bad.length
      ? `Fix ${r.bad.length === 1 ? "one thing" : r.bad.length + " things"} before you issue it`
      : r.warn.length
        ? "Ready to issue, with a few points to check"
        : "Ready to issue",
  icSub = (r) =>
    `${r.G.length} checks on ${r.n.toLocaleString("en-GB")} activities. ${r.bad.length} to fix, ${r.warn.length} to look at, ${r.G.length - r.bad.length - r.warn.length} clear.`,
  icName = (F, x) => {
    const s = F.name.replace(/\.[^.]+$/, ""),
      v = revisionOf(s);
    return `${programmeName(s)}${v ? " - " + v : ""} - Issue Check.${x}`;
  },
  IC_L = {
    bad: "Fix",
    warn: "Check",
    good: "Clear",
  };
function issuePdf(F, r) {
  const s = F.name.replace(/\.[^.]+$/, ""),
    b = programmeName(s),
    v = revisionOf(s),
    f = new PdfReport({
      title: "Issue Check",
      project: b + (v ? " " + v : ""),
      preparedBy: preparedByText(),
    });
  f.cover(
    b,
    `Issue check${v ? " · revision " + v : ""}`,
    [
      ["Issue date", formatDay(r.today)],
      ["Data date", r.dd == null ? "Not set" : formatDay(r.dd)],
      ["Activities", r.n.toLocaleString("en-GB")],
    ],
    {
      v: String(r.bad.length),
      l: r.bad.length === 1 ? "thing to fix first" : "things to fix first",
    },
  );
  f.h2("Summary");
  f.lines([
    {
      text: icHead(r),
      sub: icSub(r),
      tone: r.bad.length ? "bad" : r.warn.length ? "warn" : "good",
    },
  ]);
  f.table(
    ["Check", "Result", "Found"],
    r.G.map((g) => [g.title, IC_L[g.tone], g.rows.length ? g.rows.length.toLocaleString("en-GB") : ""]),
    {
      widths: {
        1: 24,
        2: 22,
      },
      align: {
        2: "right",
      },
      fontSize: 7.1,
    },
  );
  for (const g of [...r.bad, ...r.warn]) {
    f.h2(`${g.title}: ${g.rows.length.toLocaleString("en-GB")}`, g.say, 30);
    f.table(
      ["Activity ID", "Activity", "Finding"],
      g.rows.slice(0, 25).map((q) => [q.id, q.name, q.what]),
      {
        widths: {
          0: 40,
          2: 76,
        },
        fontSize: 7.2,
      },
    );
    g.rows.length > 25 &&
      f.p(`${(g.rows.length - 25).toLocaleString("en-GB")} more are in the Excel file.`, {
        size: 7.4,
        color: PDF_COLOURS.muted,
      });
  }
  return f.finish();
}
function issueXlsx(F, r) {
  const sh = (name, title, rows, widths, fr) => {
    const h = sheetHeader(title, F.name);
    return {
      name,
      rows: [...h.rows, [], ...rows],
      widths,
      images: h.images,
      merges: h.merges,
      rowHeights: h.rowHeights,
      freeze: fr,
    };
  };
  return writeXlsx(
    [
      sh(
        "Summary",
        "ISSUE CHECK",
        [
          [boldCell("Result"), icHead(r)],
          [boldCell("Detail"), icSub(r)],
          [boldCell("Issue date"), formatDay(r.today)],
          [],
          [headerCell("Group"), headerCell("Check"), headerCell("Result"), headerCell("Found")],
          ...r.G.map((g) => [g.sec, g.title, IC_L[g.tone], g.rows.length]),
        ],
        [26, 48, 14, 12],
      ),
      sh(
        "Findings",
        "FINDINGS",
        [
          [
            headerCell("Result"),
            headerCell("Check"),
            headerCell("Activity ID"),
            headerCell("Activity"),
            headerCell("Finding"),
          ],
          ...[...r.bad, ...r.warn].flatMap((g) =>
            g.rows.slice(0, 5000).map((q) => [IC_L[g.tone], g.title, q.id, q.name, q.what]),
          ),
        ],
        [10, 38, 28, 62, 70],
        4,
      ),
    ],
    {
      title: "Issue Check",
    },
  );
}
function IssueView() {
  const [F, setF] = React.useState(null),
    [day, setDay] = React.useState(() => new Date().toLocaleDateString("en-CA")),
    [kind, setKind] = React.useState("auto"),
    [words, setWords] = React.useState(""),
    [look, setLook] = React.useState(""),
    [open, setOpen] = React.useState(""),
    [err, setErr] = React.useState(""),
    today = Date.parse(day + "T00:00:00Z");
  React.useEffect(() => {
    const t = setTimeout(() => setLook(words), 400);
    return () => clearTimeout(t);
  }, [words]);
  const r = React.useMemo(() => {
    if (!F || !Number.isFinite(today)) return null;
    try {
      return runIssueCheck(F.sch, {
        today,
        kind,
        words: look,
      });
    } catch (e) {
      return {
        err: e.message,
      };
    }
  }, [F, today, kind, look]);
  React.useEffect(() => setOpen(""), [F]);
  const dl = (x) => {
      try {
        x === "pdf"
          ? downloadFile(issuePdf(F, r), icName(F, "pdf"), "application/pdf")
          : downloadFile(
              issueXlsx(F, r),
              icName(F, "xlsx"),
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            );
      } catch (e) {
        setErr("Export failed: " + e.message);
      }
    },
    ok = r && !r.err;
  return (
    <div className="view-shell xt">
      <FilePicker
        f={F}
        set={setF}
        title="Issue check"
        text="Run this before a programme leaves your desk. It looks for dates in the past, names in the notes, missing sections and broken logic."
      >
        {ok && (
          <>
            <button className="button primary small" onClick={() => dl("pdf")}>
              PDF report
            </button>
            <button className="button secondary small" onClick={() => dl("xlsx")}>
              Excel
            </button>
          </>
        )}
      </FilePicker>
      {(err || r?.err) && <p className="xt-m bad">{err || "The check could not be run: " + r.err}</p>}
      {F && (
        <section className="workspace-card">
          <div className="ic-o">
            <label>
              Issue date
              <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
            <label>
              Type of programme
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="auto">
                  Work it out
                  {ok
                    ? `: ${
                        {
                          gc: "building",
                          epc: "energy or infrastructure",
                          both: "building and energy",
                        }[r.kind]
                      }`
                    : ""}
                </option>
                <option value="gc">Building</option>
                <option value="epc">Energy or infrastructure</option>
                <option value="both">Both</option>
              </select>
            </label>
            <label className="ic-w">
              Words that must not appear
              <input
                value={words}
                placeholder="Names, customers or other projects, with commas between them"
                onChange={(e) => setWords(e.target.value)}
              />
            </label>
          </div>
        </section>
      )}
      {ok && (
        <>
          <section className={"workspace-card xt-win" + (r.bad.length ? " close" : "")}>
            <div>
              <span>{F.name}</span>
              <h2>{icHead(r)}</h2>
              <p>{icSub(r)}</p>
            </div>
            <strong>
              {r.bad.length}
              <small>to fix</small>
            </strong>
          </section>
          {["Dates", "Notes and wording", "Structure", "Logic"].map((sec) => (
            <section key={sec} className="workspace-card ic-s">
              <div className="xt-h">
                <h3>{sec}</h3>
              </div>
              {r.G.filter((g) => g.sec === sec).map((g) => (
                <div key={g.title} className={"ic-r " + g.tone}>
                  <button
                    disabled={!g.rows.length}
                    aria-expanded={open === g.title}
                    onClick={() => setOpen(open === g.title ? "" : g.title)}
                  >
                    <i>{IC_L[g.tone]}</i>
                    <b>{g.title}</b>
                    <span>{g.rows.length ? g.rows.length.toLocaleString("en-GB") : ""}</span>
                  </button>
                  {open === g.title && g.rows.length > 0 && (
                    <div className="ic-d">
                      {g.say && <p className="xt-n">{g.say}</p>}
                      <div className="xt-sc">
                        <table className="xt-c">
                          <thead>
                            <tr>
                              <th>Activity ID</th>
                              <th>Activity</th>
                              <th>Finding</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.rows.slice(0, 200).map((q, i) => (
                              <tr key={i}>
                                <td>
                                  <ActivityLink id={q.id} f={F} />
                                </td>
                                <td>{q.name}</td>
                                <td>{q.what}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {g.rows.length > 200 && (
                        <p className="xt-n">
                          {(g.rows.length - 200).toLocaleString("en-GB")} more are in the Excel file.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
export { IssueView };
