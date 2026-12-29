import { normaliseSchedule, readMpp, toWbsNodes } from "./mpp-schedule.js";
import { readXer } from "./xer.js";
import { readMspdi } from "./mspdi.js";
import { readP6Xml } from "./p6xml.js";
import { c1, l1 } from "./index.js";
const utf8 = new TextEncoder(),
  ik = new Set(["pp", "spx", "bk3", "sdef"]);
function i1(t) {
  return ik.has(t);
}
function Bf(t, e) {
  return Array.from(t.getElementsByTagNameNS("*", e));
}
function Cb(t, e) {
  return Array.from(t.children).filter((n) => n.localName === e);
}
function Yi(t, e = 0) {
  const n = Number(t);
  return Number.isFinite(n) ? n : e;
}
function Kf(t) {
  return /^(1|true|yes|y)$/i.test(t.trim());
}
function ak(t) {
  if (!t) return 0;
  const e =
    /^(-)?P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(
      t.trim(),
    );
  if (!e) return Yi(t);
  const n = (o) => Yi(e[o]),
    i = n(2) * 8760 + n(3) * 720 + n(4) * 168 + n(5) * 24 + n(6) + n(7) / 60 + n(8) / 3600;
  return e[1] ? -i : i;
}
function Bm(t) {
  if (!t) return "";
  const e = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(t.trim());
  return e ? `${e[1]}-${e[2]}-${e[3]}T${e[4] || "00"}:${e[5] || "00"}:${e[6] || "00"}` : t.trim();
}
function Hl(t) {
  return String(t ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
function finding(t, e, n, i, o, r, c = "", d = "") {
  return {
    id: t,
    severity: e,
    fidelity: n,
    category: i,
    message: o,
    resolution: r,
    objectId: c,
    objectName: d,
  };
}
function rk(t) {
  const e = new DOMParser().parseFromString(t, "application/xml");
  if (e.querySelector("parsererror")) throw new Error("The XML file is malformed and could not be parsed.");
  return e;
}
function ok(t, e) {
  const n = t.toLowerCase().split(".").pop() || "";
  return ["mpp", "mpt", "mpd", "mpw"].includes(n)
    ? "mpp"
    : ["pp", "ppb", "mdb"].includes(n)
      ? "pp"
      : ["spx", "sp", "spp"].includes(n)
        ? "spx"
        : n === "bk3"
          ? "bk3"
          : n === "pod"
            ? "pod"
            : n === "hsp"
              ? "tilos"
              : n === "dir" || n === "stx"
                ? "suretrak"
                : n === "sdef"
                  ? "sdef"
                  : n === "mpx" || /^MPX[,;]/i.test(e.trimStart())
                    ? "mpx"
                    : n === "gan" || (/<project\b[^>]*\bversion=["'][^"']+["']/i.test(e) && /<tasks\b/i.test(e))
                      ? "gan"
                      : n === "pmxml"
                        ? "pmxml"
                        : n === "xer" || /^ERMHDR\t/m.test(e) || /^%T\tPROJECT/m.test(e)
                          ? "xer"
                          : n === "csv" || n === "tsv"
                            ? "csv"
                            : n === "json" || /^\s*\{[\s\S]*"activities"\s*:/i.test(e)
                              ? "json"
                              : /schemas\.microsoft\.com\/project\//i.test(e) ||
                                  (/<Project(?:\s|>)/i.test(e) && /<Tasks(?:\s|>)/i.test(e))
                                ? "mspdi"
                                : /<(?:\w+:)?APIBusinessObjects/i.test(e) ||
                                    (/<(?:\w+:)?Activity(?:\s|>)/i.test(e) && /<(?:\w+:)?WBS(?:\s|>)/i.test(e))
                                  ? "pmxml"
                                  : "unknown";
}
function tA(t, e, n) {
  return {
    sourceKind: t,
    sourceName: e,
    sourceVersion: "",
    projectId: e.replace(/\.[^.]+$/, "").slice(0, 20) || "PROJECT",
    projectName: e.replace(/\.[^.]+$/, "") || "Project",
    dataDate: "",
    plannedStart: "",
    plannedFinish: "",
    currency: "EUR",
    wbs: [],
    activities: [],
    relationships: [],
    calendars: [],
    resources: [],
    assignments: [],
    originalText: n,
  };
}
async function lk(t, e) {
  const { schedule: n, findings: i } = readMpp(t, e);
  return ((n.readerFindings = toWbsNodes(i)), n);
}
function a1(t, e) {
  const { schedule: n, findings: i } = readMspdi(t, e);
  return ((n.readerFindings = toWbsNodes(i)), n);
}
function r1(t, e) {
  const { schedule: n, findings: i } = readXer(t, e);
  return ((n.readerFindings = toWbsNodes(i)), n);
}
function o1(t, e) {
  const { schedule: n, findings: i } = readP6Xml(t, e);
  return ((n.readerFindings = toWbsNodes(i)), n);
}
function j0(t, e) {
  const n = [];
  let i = "",
    o = false;
  for (let r = 0; r < t.length; r++) {
    const c = t[r];
    c === '"'
      ? o && t[r + 1] === '"'
        ? ((i += '"'), r++)
        : (o = !o)
      : c === e && !o
        ? (n.push(i.trim()), (i = ""))
        : (i += c);
  }
  return (n.push(i.trim()), n);
}
function readDelimited(t, e) {
  const n = tA("csv", t, e);
  n.sourceVersion = "Delimited schedule";
  const i = [];
  {
    let cur = "",
      quoted = false;
    for (const ln of e.replace(/^\uFEFF/, "").split(/\r?\n/)) {
      cur = quoted ? cur + "\n" + ln : ln;
      (ln.split('"').length - 1) % 2 && (quoted = !quoted);
      quoted || (cur.trim() && i.push(cur), (cur = ""));
    }
    cur.trim() && i.push(cur);
  }
  if (i.length < 2) throw new Error("The CSV must contain a header and at least one activity row.");
  const o = i[0].includes("	") ? "	" : i[0].split(";").length > i[0].split(",").length ? ";" : ",",
    r = j0(i[0], o).map((y) => y.toLowerCase().replace(/[^a-z0-9]/g, "")),
    c = (...y) => r.findIndex((x) => y.includes(x)),
    d = c("activityid", "taskid", "id", "code"),
    u = c("activityname", "taskname", "name", "description");
  if (d < 0 || u < 0) throw new Error("CSV requires Activity ID and Activity Name columns.");
  const f = c("start", "plannedstart", "startdate"),
    A = c("finish", "plannedfinish", "finishdate"),
    p = c("originaldurationh", "originalduration", "duration", "durationhours", "durationh"),
    pr = c("remainingdurationh", "remainingduration", "remaining"),
    ptf = c("totalfloath", "totalfloat"),
    pnt = c("notes", "note"),
    g = c("wbs", "wbscode", "outline"),
    m = c("predecessors", "predecessor", "logic"),
    w = c("percentcomplete", "complete", "progress"),
    v = new Set();
  for (let y = 1; y < i.length; y++) {
    const x = j0(i[y], o),
      k = x[d]?.trim();
    if (!k) continue;
    const j = g >= 0 && x[g] ? x[g] : "ROOT";
    if (
      (v.add(j),
      n.activities.push({
        id: k,
        uid: String(y),
        sourceId: String(y),
        name: x[u] || k,
        wbsId: j,
        outline: k,
        summary: false,
        milestone: p >= 0 ? Hd(x[p]) === 0 : false,
        activityType: "Task Dependent",
        calendarId: "1",
        durationHours: p >= 0 ? Hd(x[p]) : 0,
        remainingHours: pr >= 0 && x[pr] !== "" ? Hd(x[pr]) : p >= 0 ? Hd(x[p]) : 0,
        percentComplete: w >= 0 ? Yi(x[w]) : 0,
        start: f >= 0 ? Bm(x[f]) : "",
        finish: A >= 0 ? Bm(x[A]) : "",
        actualStart: "",
        actualFinish: "",
        constraintType: "",
        constraintDate: "",
        deadline: "",
        totalFloatHours: ptf >= 0 && x[ptf] !== "" && x[ptf] != null ? Hd(x[ptf]) : null,
        freeFloatHours: null,
        notes: pnt >= 0 ? x[pnt] || "" : "",
        manual: false,
        inactive: false,
        codes: {},
      }),
      m >= 0 && x[m])
    )
      for (const S of x[m]
        .split(/[;,]/)
        .map((N) => N.trim())
        .filter(Boolean)) {
        const N = /^(.+?)(FS|SS|FF|SF)?(?:([+-]\d+(?:\.\d+)?)h?)?$/i.exec(S);
        N &&
          n.relationships.push({
            id: `R-${y}-${n.relationships.length + 1}`,
            predecessorId: N[1].trim(),
            successorId: k,
            type: N[2]?.toUpperCase() || "FS",
            lagHours: Yi(N[3]),
            external: false,
          });
      }
  }
  n.wbs.push({
    id: "ROOT",
    code: n.projectId,
    name: n.projectName,
    parentId: null,
    sourceId: "0",
  });
  for (const y of v)
    y !== "ROOT" &&
      n.wbs.push({
        id: y,
        code: y,
        name: y,
        parentId: "ROOT",
        sourceId: y,
      });
  return (
    n.calendars.push({
      id: "1",
      name: "Standard",
      hoursPerDay: 8,
      hoursPerWeek: 40,
      isDefault: true,
      workingDays: 5,
      exceptions: 0,
    }),
    (n.plannedStart = l1(n.activities.map((y) => y.start))),
    (n.plannedFinish = c1(n.activities.map((y) => y.finish))),
    n
  );
}
const xbMpx = {
  order: "DMY",
  time: {
    s: 480,
    f: 1020,
  },
  which: "s",
};
const xbMpxCt = {
  "as soon as possible": 0,
  "as late as possible": 1,
  "must start on": 2,
  "must finish on": 3,
  "start no earlier than": 4,
  "start no later than": 5,
  "finish no earlier than": 6,
  "finish no later than": 7,
  asap: 0,
  alap: 1,
  mso: 2,
  mfo: 3,
  snet: 4,
  snlt: 5,
  fnet: 6,
  fnlt: 7,
};
function CuF(t) {
  xbMpx.which = "f";
  try {
    return parseMpxDate(t);
  } finally {
    xbMpx.which = "s";
  }
}
function parseMpxDate(t) {
  const e = (t || "").trim();
  if (!e) return "";
  const n = Bm(e);
  if (n !== e || /^\d{4}-\d{2}-\d{2}/.test(e)) return n;
  if (/^(na|n\/a|nv)$/i.test(e)) return "";
  const m = /(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})(?:\s+(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*(am|pm)?)?/i.exec(e);
  if (m) {
    const o = xbMpx.order;
    let y = +m[o === "YMD" ? 1 : 3],
      a = +m[o === "YMD" ? 3 : o === "MDY" ? 2 : 1],
      b = +m[o === "MDY" ? 1 : 2];
    if (m[1].length === 4) ((y = +m[1]), (b = +m[2]), (a = +m[3]));
    y < 100 && (y += y < 50 ? 2e3 : 1900);
    let hh = m[4] ? +m[4] : (xbMpx.time[xbMpx.which] / 60) | 0,
      mm = m[4] ? +m[5] : xbMpx.time[xbMpx.which] % 60;
    m[6] && ((hh %= 12), /p/i.test(m[6]) && (hh += 12));
    const p = (v) => String(v).padStart(2, "0");
    if (b >= 1 && b <= 12 && a >= 1 && a <= 31) return `${y}-${p(b)}-${p(a)}T${p(hh)}:${p(mm)}:00`;
  }
  const i = new Date(e + (/\d:\d/.test(e) ? "" : " 00:00") + " UTC");
  return Number.isNaN(i.getTime()) ? "" : i.toISOString().slice(0, 19);
}
function Hd(t, e = 8) {
  const n = (t || "").trim();
  if (!n) return 0;
  if (/^P/i.test(n)) return ak(n);
  const i = /(-?\d+(?:\.\d+)?)\s*(m|h|d|w)?/i.exec(n);
  if (!i) return Yi(n);
  const o = Yi(i[1]),
    r = (i[2] || "h").toLowerCase();
  return r === "m" ? o / 60 : r === "d" ? o * e : r === "w" ? o * e * 5 : o;
}
function readMpx(t, e) {
  const n = tA("mpx", t, e);
  n.sourceVersion = "Microsoft Project Exchange 4.0";
  const i = e
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((m) => m.trim());
  xbMpx.order = "DMY";
  xbMpx.time.s = 480;
  xbMpx.cal = "";
  if (!/^MPX[,;\t]/i.test(i[0] || "")) throw new Error("This is not a Microsoft Project Exchange file.");
  const o = i[0].startsWith("MPX;") ? ";" : i[0].startsWith("MPX	") ? "	" : ",",
    r = {
      1: "name",
      2: "wbs",
      3: "outlinelevel",
      20: "work",
      30: "cost",
      40: "duration",
      43: "remainingduration",
      44: "percentcomplete",
      50: "start",
      51: "finish",
      58: "actualstart",
      59: "actualfinish",
      68: "constraintdate",
      70: "predecessors",
      80: "fixed",
      81: "milestone",
      90: "id",
      91: "constrainttype",
      93: "freeslack",
      94: "totalslack",
      98: "uniqueid",
      120: "summary",
    },
    c = (m) => m.toLowerCase().replace(/[^a-z0-9]/g, "");
  let d = [],
    u = [],
    f = "";
  const A = new Map(),
    p = [],
    g = new Map();
  for (const m of i.slice(1)) {
    const w = j0(m, o),
      v = Yi(w[0], -1);
    if (v === 12) {
      xbMpx.order = ["MDY", "DMY", "YMD"][Yi(w[1])] || "DMY";
      xbMpx.time.s = Yi(w[3], 480) || 480;
    } else if (v === 20) {
      const y = {};
      for (let x = 1; x <= 7; x++)
        y[x] =
          w[x + 1] === "1"
            ? [
                [480, 720],
                [780, 1020],
              ]
            : [];
      n.calendars.push({
        id: w[1],
        name: w[1],
        hoursPerDay: 8,
        hoursPerWeek: 40,
        isDefault: false,
        workingDays: 5,
        exceptions: 0,
        exceptionDates: [],
        workingExceptions: [],
        weekPattern: y,
      });
    } else if (v === 25 && n.calendars.length) {
      const y = [];
      for (let x = 2; x + 1 < w.length; x += 2) {
        const k = /^(\d+):(\d+)/.exec(w[x]),
          j = /^(\d+):(\d+)/.exec(w[x + 1]);
        k && j && y.push([+k[1] * 60 + +k[2], +j[1] * 60 + +j[2] || 1440]);
      }
      const x = n.calendars[n.calendars.length - 1];
      x.weekPattern[Yi(w[1])] = y;
    } else if (v === 26 && n.calendars.length) {
      const y = n.calendars[n.calendars.length - 1],
        x = parseMpxDate(w[1]).slice(0, 10),
        k = parseMpxDate(w[2]).slice(0, 10) || x,
        j = [];
      for (let S = 4; S + 1 < w.length; S += 2) {
        const N = /^(\d+):(\d+)/.exec(w[S]),
          D = /^(\d+):(\d+)/.exec(w[S + 1]);
        N && D && j.push([+N[1] * 60 + +N[2], +D[1] * 60 + +D[2] || 1440]);
      }
      if (x)
        for (
          let S = Date.parse(x + "T00:00:00Z"), N = 0;
          S <= Date.parse(k + "T00:00:00Z") && N < 5e3;
          S += 864e5, N++
        ) {
          const D = new Date(S).toISOString().slice(0, 10);
          w[3] === "1" && j.length
            ? y.workingExceptions.push({
                date: D,
                intervals: j,
              })
            : y.exceptionDates.push(D);
        }
    } else if (v === 30) {
      xbMpx.cal = w[4] || "";
      (w[1] && (n.projectName = w[1]), w[8] && (n.dataDate = ""));
    } else if (v === 60) d = w.slice(1).map(c);
    else if (v === 61) d = w.slice(1).map((y) => r[Yi(y)] || `field${y}`);
    else if (v === 40) u = w.slice(1).map(c);
    else if (v === 41)
      u = w.slice(1).map(
        (y) =>
          ({
            1: "name",
            40: "id",
            49: "uniqueid",
          })[Yi(y)] || `field${y}`,
      );
    else if (v === 50 && u.length) {
      const y = Object.fromEntries(u.map((j, S) => [j, w[S + 1] || ""])),
        x = y.id || y.uniqueid || String(n.resources.length + 1),
        k = y.text1 || x;
      (g.set(x, k),
        n.resources.push({
          id: k,
          name: y.name || `Resource ${k}`,
          type: "labor",
          email: y.emailaddress || "",
          maxUnits: Yi(y.maxunits, 1),
          standardRate: Yi(y.standardrate),
        }));
    } else if (v === 70 && d.length) {
      const y = Object.fromEntries(d.map((I, M) => [I, w[M + 1] || ""])),
        x = y.id || y.uniqueid || String(n.activities.length + 1),
        zero = y.outlinelevel === "0" || x === "0",
        k = (y.wbs || x).slice(0, 30),
        j = Math.max(1, Yi(y.outlinelevel, 1)),
        S = y.wbs || x,
        N = S.includes(".") ? S.slice(0, S.lastIndexOf(".")) : "ROOT",
        D = Hd(y.duration),
        T = {
          id: k,
          uid: y.uniqueid || x,
          sourceId: x,
          name: y.name || `Task ${x}`,
          wbsId: N,
          outline: S,
          summary: Kf(y.summary),
          milestone: Kf(y.milestone) || D === 0,
          activityType: Kf(y.summary) ? "WBS Summary" : Kf(y.milestone) || D === 0 ? "Milestone" : "Task Dependent",
          calendarId: y.calendar || y.taskcalendar || "",
          durationHours: D,
          remainingHours: y.remainingduration ? Hd(y.remainingduration) : D * (1 - Yi(y.percentcomplete) / 100),
          percentComplete: Yi(y.percentcomplete),
          start: parseMpxDate(y.start),
          finish: CuF(y.finish),
          actualStart: parseMpxDate(y.actualstart),
          actualFinish: CuF(y.actualfinish),
          constraintType: String(xbMpxCt[(y.constrainttype || "").trim().toLowerCase()] ?? y.constrainttype ?? ""),
          constraintDate: parseMpxDate(y.constraintdate),
          deadline: "",
          totalFloatHours: y.totalslack ? Hd(y.totalslack) : null,
          freeFloatHours: y.freeslack ? Hd(y.freeslack) : null,
          notes: "",
          manual: false,
          inactive: false,
          codes: {
            "MPX.OutlineLevel": String(j),
          },
        };
      if (zero) {
        ((n.projectName = T.name || n.projectName), (f = ""));
        continue;
      }
      if (T.summary) {
        if (
          (n.wbs.some((I) => I.id === k) ||
            n.wbs.push({
              id: k,
              code: S,
              name: T.name,
              parentId: N === "ROOT" ? "ROOT" : N,
              sourceId: x,
            }),
          !y.predecessors)
        ) {
          f = "";
          continue;
        }
        ((T.summary = false), (T.activityType = "WBS Summary"), (T.id = `S${k}`), (T.wbsId = k));
      }
      (n.activities.push(T),
        (f = T.id),
        A.set(x, T.id),
        y.uniqueid && A.set(y.uniqueid, T.id),
        y.predecessors &&
          p.push({
            successor: T.id,
            raw: y.predecessors,
          }));
    } else if (v === 71 && f) {
      const y = n.activities.find((x) => x.id === f);
      y &&
        (y.notes = [y.notes, w.slice(1).join(o)].filter(Boolean).join(`
`));
    } else if (v === 75 && f) {
      const y = g.get(w[1]) || w[1];
      y &&
        n.resources.some((x) => x.id === y) &&
        n.assignments.push({
          id: `ASG-${n.assignments.length + 1}`,
          activityId: f,
          resourceId: y,
          units: Yi(w[2], 1),
          plannedHours: Hd(w[3] || ""),
          actualHours: Hd(w[4] || ""),
          remainingHours: Hd(w[5] || ""),
          plannedCost: Yi(w[6]),
          actualCost: Yi(w[7]),
        });
    }
  }
  for (const m of p)
    for (const w of m.raw
      .split(/[;]+/)
      .map((v) => v.trim())
      .filter(Boolean)) {
      const v = /^(\d+)(FS|SS|FF|SF)?(?:([+-]\d+(?:\.\d+)?)([mhdw])?)?$/i.exec(w);
      if (!v) continue;
      const y = A.get(v[1]) || v[1],
        x = v[3] ? Hd(`${v[3]}${v[4] || "d"}`) : 0;
      n.relationships.push({
        id: `R-${n.relationships.length + 1}`,
        predecessorId: y,
        successorId: m.successor,
        type: v[2]?.toUpperCase() || "FS",
        lagHours: x,
        external: false,
      });
    }
  return (
    n.wbs.some((m) => m.id === "ROOT") ||
      n.wbs.unshift({
        id: "ROOT",
        code: n.projectId,
        name: n.projectName,
        parentId: null,
        sourceId: "0",
      }),
    n.calendars.length ||
      n.calendars.push({
        id: "1",
        name: "Standard",
        hoursPerDay: 8,
        hoursPerWeek: 40,
        isDefault: true,
        workingDays: 5,
        exceptions: 0,
      }),
    ((n.calendars.find((m) => m.name === xbMpx.cal) || n.calendars[0]).isDefault = true),
    n.calendars.forEach(
      (m) => m.weekPattern && (m.workingDays = Object.values(m.weekPattern).filter((w) => w.length).length),
    ),
    (n.plannedStart = l1(n.activities.map((m) => m.start))),
    (n.plannedFinish = c1(n.activities.map((m) => m.finish))),
    (n.readerFindings = toWbsNodes(normaliseSchedule(n))),
    n
  );
}
function readGanttProject(t, e) {
  const n = rk(e),
    i = n.documentElement;
  if (i.localName.toLowerCase() !== "project") throw new Error("This is not a GanttProject file.");
  const o = tA("gan", t, e);
  ((o.projectName = i.getAttribute("name") || o.projectName),
    (o.projectId =
      o.projectName
        .replace(/[^A-Za-z0-9_.-]+/g, "-")
        .slice(0, 20)
        .toUpperCase() || o.projectId),
    (o.sourceVersion = `GanttProject ${i.getAttribute("version") || "XML"}`));
  const r = new Map();
  for (const c of Bf(n, "task")) {
    const d = c.getAttribute("id") || String(o.activities.length + 1),
      u = (c.getAttribute("custom-id") || d).slice(0, 30);
    r.set(d, u);
  }
  for (const c of Bf(n, "task")) {
    const d = c.getAttribute("id") || String(o.activities.length + 1),
      u = r.get(d) || d,
      f = c.parentElement?.localName.toLowerCase() === "task" ? c.parentElement : null,
      A = (f && r.get(f.getAttribute("id") || "")) || "ROOT",
      p = Cb(c, "task").length > 0,
      g = Yi(c.getAttribute("duration")) * 8,
      m = parseMpxDate(c.getAttribute("start") || ""),
      w = m ? new Date(`${m.slice(0, 10)}T08:00:00Z`) : null;
    w && !Number.isNaN(w.getTime()) && w.setUTCDate(w.getUTCDate() + Math.max(0, Math.ceil(g / 8) - 1));
    const v = c.getAttribute("name") || `Task ${d}`;
    (o.activities.push({
      id: u,
      uid: d,
      sourceId: d,
      name: v,
      wbsId: A,
      outline: u,
      summary: p,
      milestone: Kf(c.getAttribute("meeting") || "") || g === 0,
      activityType: p ? "WBS Summary" : g === 0 ? "Milestone" : "Task Dependent",
      calendarId: "1",
      durationHours: g,
      remainingHours: g * (1 - Yi(c.getAttribute("complete")) / 100),
      percentComplete: Yi(c.getAttribute("complete")),
      start: m,
      finish: w ? w.toISOString().slice(0, 19) : "",
      actualStart: "",
      actualFinish: "",
      constraintType: "",
      constraintDate: "",
      deadline: parseMpxDate(c.getAttribute("thirdDate") || ""),
      totalFloatHours: null,
      freeFloatHours: null,
      notes: c.getAttribute("notes") || "",
      manual: false,
      inactive: false,
      codes: {},
    }),
      p &&
        o.wbs.push({
          id: u,
          code: u,
          name: v,
          parentId: A,
          sourceId: d,
        }));
  }
  for (const c of Bf(n, "task")) {
    const d = r.get(c.getAttribute("id") || "");
    if (d)
      for (const u of Cb(c, "depend")) {
        const f = r.get(u.getAttribute("id") || "");
        if (!f) continue;
        const A =
          {
            0: "SS",
            1: "SF",
            2: "FS",
            3: "FF",
          }[u.getAttribute("type") || "2"] || "FS";
        o.relationships.push({
          id: `R-${o.relationships.length + 1}`,
          predecessorId: f,
          successorId: d,
          type: A,
          lagHours: Yi(u.getAttribute("difference")) * 8,
          external: false,
        });
      }
  }
  for (const c of Bf(n, "resource")) {
    const d = c.getAttribute("id") || String(o.resources.length + 1);
    o.resources.push({
      id: d,
      name: c.getAttribute("name") || `Resource ${d}`,
      type: "labor",
      email: c.getAttribute("contacts") || "",
      maxUnits: 1,
      standardRate: 0,
    });
  }
  for (const c of Bf(n, "allocation")) {
    const d = r.get(c.getAttribute("task-id") || ""),
      u = c.getAttribute("resource-id") || "";
    d &&
      o.resources.some((f) => f.id === u) &&
      o.assignments.push({
        id: `ASG-${o.assignments.length + 1}`,
        activityId: d,
        resourceId: u,
        units: Yi(c.getAttribute("load"), 100) / 100,
        plannedHours: 0,
        actualHours: 0,
        remainingHours: 0,
        plannedCost: 0,
        actualCost: 0,
      });
  }
  return (
    o.wbs.unshift({
      id: "ROOT",
      code: o.projectId,
      name: o.projectName,
      parentId: null,
      sourceId: "0",
    }),
    o.calendars.push({
      id: "1",
      name: "Standard",
      hoursPerDay: 8,
      hoursPerWeek: 40,
      isDefault: true,
      workingDays: 5,
      exceptions: 0,
    }),
    (o.plannedStart = l1(o.activities.map((c) => c.start))),
    (o.plannedFinish = c1(o.activities.map((c) => c.finish))),
    o
  );
}
function readCanonicalJson(t, e) {
  let n;
  try {
    n = JSON.parse(e);
  } catch {
    throw new Error("The canonical schedule JSON is malformed.");
  }
  if (!Array.isArray(n.activities) || !Array.isArray(n.relationships))
    throw new Error("Canonical JSON requires activities and relationships arrays.");
  const i = {
    ...tA("json", t, e),
    ...n,
    sourceKind: "json",
    sourceName: t,
    sourceVersion: "Xerbrij Canonical v1",
    originalText: e,
  };
  return (
    (i.wbs = Array.isArray(n.wbs) ? n.wbs : []),
    (i.calendars = Array.isArray(n.calendars) ? n.calendars : []),
    (i.resources = Array.isArray(n.resources) ? n.resources : []),
    (i.assignments = Array.isArray(n.assignments) ? n.assignments : []),
    i.wbs.length ||
      i.wbs.push({
        id: "ROOT",
        code: i.projectId,
        name: i.projectName,
        parentId: null,
        sourceId: "0",
      }),
    i.calendars.length ||
      i.calendars.push({
        id: "1",
        name: "Standard",
        hoursPerDay: 8,
        hoursPerWeek: 40,
        isDefault: true,
        workingDays: 5,
        exceptions: 0,
      }),
    i
  );
}
export { utf8, i1, Bm, Hl, finding, ok, lk, a1, r1, o1, readDelimited, readMpx, readGanttProject, readCanonicalJson };
