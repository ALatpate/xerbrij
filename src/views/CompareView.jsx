import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { useActiveSchedule } from "../app/session.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { constraintCode } from "../core/verify.js";
import { WorkCalendar, calculateSchedule } from "../engine/cpm.js";
import { readScheduleFile } from "../readers/index.js";
import { withFloat } from "../quality/dcma.js";
import { constraintLabel } from "../engine/paths.js";
import { PDF_COLOURS, PdfReport } from "../reports/pdf.js";
import { boldCell, headerCell, writeXlsx } from "../reports/xlsx.js";
import { FileDrop, downloadFile } from "../ui/shell.jsx";
import { viewerDate } from "./ViewerView.jsx";
import { revisionOf, shortName } from "../core/names.js";
import { Chart, chartToPdf, dumbbellChart, waterfallChart, xgMsData } from "../ui/report-charts.jsx";
import { formatDay, formatNumber } from "../core/format.js";
import { RecoveryCard, xrPdf } from "./RecoveryCard.jsx";
import { KEY_MILESTONE } from "../decide/engine.js";
import { UpdateEmailCard } from "./UpdateEmail.jsx";
import { sheetHeader } from "../app/brand.js";
/* ===== Compare: two revisions, or the same programme in two formats ===== */
const XC_T = [
  ["ms", "Milestones"],
  ["date", "Dates moved"],
  ["add", "Added"],
  ["del", "Deleted"],
  ["dur", "Durations"],
  ["link", "Links"],
  ["cstr", "Constraints"],
  ["act", "Actuals"],
  ["float", "Float"],
  ["other", "Other"],
];
const xcM = (v, a) => {
    const d = parseDateTime(v || "");
    return Number.isFinite(d) ? d : null;
  },
  xcW = (cal, u, v) => (u === v ? 0 : cal.hoursBetween(u, v)),
  xcS = (v) => (v > 0 ? "+" : "") + formatNumber(v) + " d",
  xcTx = (s) =>
    String(s || "")
      .replace(/\s+/g, " ")
      .trim();
function solveQuiet(s) {
  try {
    const r = calculateSchedule(s);
    let e = -Infinity,
      n = null;
    for (const x of r.model.nodes) {
      const f = r.solution.ef[x.i];
      if (Number.isFinite(f) && f > e) {
        e = f;
        n = x;
      }
    }
    return {
      ...r,
      end: e,
      node: n,
    };
  } catch {
    return null;
  }
}
/* stepwise reschedule from A to B: progress, durations, logic and scope, then constraints and calendars */
function explainMove(A, B, SA, SB) {
  try {
    const b = new Map(B.activities.map((a) => [a.id.trim(), a])),
      a0 = new Map(A.activities.map((a) => [a.id.trim(), a])),
      fin = (s) => solveQuiet(s).end,
      stored = (s) =>
        Math.max(
          ...s.activities
            .filter((a) => !a.summary)
            .map((a) => parseDateTime(a.finish))
            .filter(Number.isFinite),
        );
    if (Math.abs(SA.end - stored(A)) > 26 * 36e5 || Math.abs(SB.end - stored(B)) > 26 * 36e5)
      return {
        no: "The breakdown is not shown because recalculating one of the files does not reproduce its own finish date.",
      };
    const prog = (a, z) => ({
      ...a,
      actualStart: z.actualStart,
      actualFinish: z.actualFinish,
      percentComplete: z.percentComplete,
      remainingHours: z.remainingHours,
      start: z.start,
      finish: z.finish,
      percentType: z.percentType,
      p6: z.p6,
    });
    const s1 = {
      ...A,
      dataDate: B.dataDate,
      activities: A.activities.map((a) => {
        const z = b.get(a.id.trim());
        return z && !a.summary && (z.actualStart || z.actualFinish || z.percentComplete > 0) ? prog(a, z) : a;
      }),
    };
    const s2 = {
      ...s1,
      activities: s1.activities.map((a) => {
        const z = b.get(a.id.trim());
        return z && !a.summary && !z.actualStart && !(z.percentComplete > 0)
          ? {
              ...a,
              durationHours: z.durationHours,
              remainingHours: z.remainingHours,
            }
          : a;
      }),
    };
    const s3 = {
      ...B,
      calendars: [
        ...B.calendars,
        ...A.calendars.map((c) => ({
          ...c,
          id: "A~" + c.id,
          isDefault: false,
        })),
      ],
      activities: B.activities.map((z) => {
        const a = a0.get(z.id.trim());
        return a && !z.summary
          ? {
              ...z,
              calendarId: "A~" + a.calendarId,
              constraintType: a.constraintType,
              constraintDate: a.constraintDate,
              secondaryConstraintType: a.secondaryConstraintType,
              secondaryConstraintDate: a.secondaryConstraintDate,
            }
          : z;
      }),
    };
    const f = [SA.end, fin(s1), fin(s2), fin(s3), SB.end],
      c = SB.node.cal,
      h = c.hoursPerDay || 8,
      d = (i) => Math.round((xcW(c, f[i], f[i + 1]) / h) * 10) / 10;
    if (!f.every(Number.isFinite)) return null;
    return {
      h,
      rows: [
        ["Progress and data date", d(0), f[1]],
        ["Durations of work not started", d(1), f[2]],
        ["Links, added and deleted activities", d(2), f[3]],
        ["Constraints and calendars", d(3), f[4]],
      ],
      total: Math.round((xcW(c, f[0], f[4]) / h) * 10) / 10,
    };
  } catch {
    return null;
  }
}
function compareSchedules(a, b) {
  const A = a.sch,
    B = b.sch,
    SA = solveQuiet(A),
    SB = solveQuiet(B),
    CA = new Map(A.calendars.map((c) => [c.id, c])),
    CB = new Map(B.calendars.map((c) => [c.id, c])),
    fa = withFloat(A),
    fb = withFloat(B),
    ok = (x) => !x.summary && x.activityType !== "WBS Summary";
  const MA = new Map(fa.activities.filter(ok).map((x) => [x.id.trim(), x])),
    MB = new Map(fb.activities.filter(ok).map((x) => [x.id.trim(), x])),
    cals = new Map(),
    calOf = (s, id) => {
      const k = (s === B ? "b" : "a") + id;
      if (!cals.has(k))
        cals.set(
          k,
          new WorkCalendar(
            (s === B ? CB : CA).get(id) || s.calendars[0],
            parseDateTime(s.plannedStart || s.dataDate || "") || Date.now(),
          ),
        );
      return cals.get(k);
    };
  const wb = (s) => {
      const W = new Map(s.wbs.map((w) => [w.id, w])),
        P = new Map();
      return (id) => {
        if (P.has(id)) return P.get(id);
        const o = [];
        let w = W.get(id),
          g = 0;
        for (; w && g++ < 60; w = W.get(w.parentId)) w.parentId && W.has(w.parentId) && o.unshift(xcTx(w.name));
        const r = o.join(" › ");
        P.set(id, r);
        return r;
      };
    },
    wa = wb(A),
    wz = wb(B);
  const out = Object.fromEntries(XC_T.map(([k]) => [k, []])),
    F = new Map(),
    cnt = (k, same) => {
      const c = F.get(k) || [0, 0];
      c[same ? 0 : 1]++;
      F.set(k, c);
    },
    D = (v) => (v == null ? "—" : viewerDate(v)),
    T = (v) => (v == null ? "—" : new Date(v).toISOString().slice(0, 16).replace("T", " ")),
    sk = (s) => {
      const c = new Set();
      for (const x of s.activities) for (const k in x.codes || {}) c.add(k);
      return c;
    },
    ck = [...sk(A)].filter((k) => sk(B).has(k) && !/^(MPX\.|MSP )/.test(k));
  let n = 0;
  const changed = new Set(),
    put = (k, r) => {
      out[k].push(r);
      r.id && changed.add(r.id);
    };
  for (const [id, y] of MB) {
    const x = MA.get(id);
    if (!x) {
      put("add", {
        id,
        name: y.name,
        from: "",
        to: `${D(xcM(y.actualStart || y.start))} to ${D(xcM(y.finish))}`,
        d: null,
        note: wz(y.wbsId),
      });
      continue;
    }
    n++;
    const cal = calOf(B, y.calendarId),
      h = CB.get(y.calendarId)?.hoursPerDay || 8,
      hA = CA.get(x.calendarId)?.hoursPerDay || 8,
      s0 = xcM(x.actualStart || x.start),
      s1 = xcM(y.actualStart || y.start),
      f0 = xcM(x.actualFinish || x.finish),
      f1 = xcM(y.actualFinish || y.finish),
      dd = (u, v) => (u == null || v == null ? (u === v ? 0 : NaN) : Math.round((xcW(cal, u, v) / h) * 100) / 100),
      ds = dd(s0, s1),
      df = dd(f0, f1),
      ms = y.milestone || x.milestone;
    cnt("Start", ds === 0);
    cnt("Finish", df === 0);
    if (ds !== 0 || df !== 0) {
      const r = {
        id,
        name: y.name,
        from: ms ? D(f0) : `${D(s0)} to ${D(f0)}`,
        to: ms ? D(f1) : `${D(s1)} to ${D(f1)}`,
        d: Number.isNaN(df) ? null : df || (Number.isNaN(ds) ? null : ds),
        a: f0,
        b: f1,
        note: df === 0 ? "start only" : ds === 0 && !ms ? "finish only" : "",
      };
      put(ms ? "ms" : "date", r);
    }
    const du =
      Math.abs(x.durationHours / hA - y.durationHours / h) < 0.02 || Math.abs(x.durationHours - y.durationHours) < 0.02;
    cnt("Original duration", du);
    du ||
      put("dur", {
        id,
        name: y.name,
        from: formatNumber(x.durationHours / hA) + " d",
        to: formatNumber(y.durationHours / h) + " d",
        d: y.durationHours / h - x.durationHours / hA,
        note: y.actualFinish ? "complete" : y.actualStart ? "in progress" : "",
      });
    const rm = Math.abs((x.remainingHours || 0) - (y.remainingHours || 0)) < 0.02;
    cnt("Remaining duration", rm);
    const pc = Math.abs((x.percentComplete || 0) - (y.percentComplete || 0)) < 0.6;
    cnt("% complete", pc);
    rm ||
      put("other", {
        id,
        name: y.name,
        from: formatNumber((x.remainingHours || 0) / hA) + " d",
        to: formatNumber((y.remainingHours || 0) / h) + " d",
        d: null,
        note: "Remaining duration",
      });
    pc ||
      put("other", {
        id,
        name: y.name,
        from: formatNumber(x.percentComplete || 0) + "%",
        to: formatNumber(y.percentComplete || 0) + "%",
        d: null,
        note: "% complete",
      });
    const cs = (z) =>
        [
          constraintCode(z.constraintType)
            ? `${constraintLabel(z.constraintType)}${z.constraintDate ? " " + D(xcM(z.constraintDate)) : ""}`
            : "",
          constraintCode(z.secondaryConstraintType)
            ? `${constraintLabel(z.secondaryConstraintType)} ${D(xcM(z.secondaryConstraintDate))}`
            : "",
        ]
          .filter(Boolean)
          .sort()
          .join(" + "),
      c0 = cs(x),
      c1 = cs(y);
    cnt("Constraints", c0 === c1);
    c0 === c1 ||
      put("cstr", {
        id,
        name: y.name,
        from: c0 || "None",
        to: c1 || "None",
        d: null,
        note: !c0 ? "added" : !c1 ? "removed" : "changed",
      });
    for (const [k, l] of [
      ["actualStart", "Actual start"],
      ["actualFinish", "Actual finish"],
    ]) {
      const u = xcM(x[k]),
        v = xcM(y[k]),
        same = u === v || (u != null && v != null && xcW(cal, u, v) === 0);
      cnt(l, same);
      if (!same)
        put("act", {
          id,
          name: y.name,
          from: D(u),
          to: D(v),
          d: u != null && v != null ? xcW(cal, u, v) / h : null,
          note:
            u == null
              ? `${l.toLowerCase()} recorded`
              : v == null
                ? `${l.toLowerCase()} removed`
                : `${l.toLowerCase()} rewritten`,
          flag: u != null,
        });
    }
    if (x.totalFloatHours != null && y.totalFloatHours != null && !(y.percentComplete >= 100)) {
      const u = x.totalFloatHours / hA,
        v = y.totalFloatHours / h,
        same = Math.abs(u - v) < 0.05;
      cnt("Total float", same);
      same ||
        put("float", {
          id,
          name: y.name,
          from: formatNumber(u) + " d",
          to: formatNumber(v) + " d",
          d: v - u,
          note: u > 0.01 && v <= 0.01 ? "now critical" : u <= 0.01 && v > 0.01 ? "no longer critical" : "",
          flag: u > 0.01 && v <= 0.01,
        });
    }
    const ot = (l, u, v) => {
      const same = u === v;
      cnt(l, same);
      same ||
        put("other", {
          id,
          name: y.name,
          from: u || "—",
          to: v || "—",
          d: null,
          note: l,
        });
    };
    ot("Name", xcTx(x.name), xcTx(y.name));
    ot("Calendar", CA.get(x.calendarId)?.name || "", CB.get(y.calendarId)?.name || "");
    ot("WBS", wa(x.wbsId), wz(y.wbsId));
    ot("Milestone", x.milestone ? "Yes" : "No", y.milestone ? "Yes" : "No");
    let cd0 = null;
    for (const k of ck) {
      const u = xcTx(x.codes?.[k]),
        v = xcTx(y.codes?.[k]);
      if (u !== v) {
        cd0 = 1;
        put("other", {
          id,
          name: y.name,
          from: u || "—",
          to: v || "—",
          d: null,
          note: "Code: " + k,
        });
      }
    }
    ck.length && cnt("Activity codes", !cd0);
  }
  for (const [id, x] of MA)
    MB.has(id) ||
      put("del", {
        id,
        name: x.name,
        from: `${D(xcM(x.actualStart || x.start))} to ${D(xcM(x.finish))}`,
        to: "",
        d: null,
        note: x.actualStart ? "had started" : wa(x.wbsId),
        flag: !!x.actualStart,
      });
  const lk = (s, M) => {
      const m = new Map();
      for (const r of s.relationships) {
        const p = r.predecessorId.trim(),
          q = r.successorId.trim();
        if (M.has(p) && M.has(q)) {
          const k = p + "\u0001" + q;
          m.has(k) || m.set(k, []);
          m.get(k).push(r);
        }
      }
      return m;
    },
    la = lk(A, MA),
    lb = lk(B, MB),
    lt = (l) =>
      (l || [])
        .map((r) => r.type + (r.lagHours ? ` ${r.lagHours > 0 ? "+" : "−"}${formatNumber(Math.abs(r.lagHours))}h` : ""))
        .sort()
        .join(", ");
  let ls = 0,
    ld = 0;
  for (const k of new Set([...la.keys(), ...lb.keys()])) {
    const [p, q] = k.split("\u0001"),
      u = lt(la.get(k)),
      v = lt(lb.get(k));
    if (u === v) {
      ls++;
      continue;
    }
    ld++;
    const y = MB.get(q) || MA.get(q);
    put("link", {
      id: q,
      name: y?.name || "",
      from: u ? `${p} ${u}` : "—",
      to: v ? `${p} ${v}` : "—",
      d: null,
      note: !u
        ? MA.has(p) && MA.has(q)
          ? "link added"
          : "with a new activity"
        : !v
          ? MB.has(p) && MB.has(q)
            ? "link removed"
            : "with a deleted activity"
          : "link changed",
    });
  }
  F.set("Links", [ls, ld]);
  const mag = (p, q) => Math.abs(q.d ?? 1e9) - Math.abs(p.d ?? 1e9);
  for (const k of ["ms", "date", "dur", "float"]) out[k].sort(mag);
  out.act.sort((p, q) => !!q.flag - !!p.flag);
  const fin = (M) => {
      let e = -Infinity;
      for (const x of M.values()) {
        const f = xcM(x.finish);
        f != null && f > e && (e = f);
      }
      return e;
    },
    e0 = fin(MA),
    e1 = fin(MB),
    cE = SB?.node?.cal || calOf(B, B.calendars[0].id),
    hE = cE.hoursPerDay || B.calendars.find((c) => c.isDefault)?.hoursPerDay || 8,
    same = a.kind !== b.kind && (A.dataDate || "").slice(0, 10) === (B.dataDate || "").slice(0, 10),
    tot = XC_T.reduce((q, [k]) => q + out[k].length, 0);
  return {
    a,
    b,
    out,
    F: [...F],
    n,
    na: MA.size,
    nb: MB.size,
    la: A.relationships.length,
    lb: B.relationships.length,
    e0,
    e1,
    move: Math.round((xcW(cE, e0, e1) / hE) * 10) / 10,
    same,
    tot,
    changed: changed.size,
    why: !same && SA && SB ? explainMove(A, B, SA, SB) : null,
    dd0: xcM(A.dataDate),
    dd1: xcM(B.dataDate),
    crit: [
      out.float.filter((r) => r.note === "now critical").length,
      out.float.filter((r) => r.note === "no longer critical").length,
    ],
    rew: out.act.filter((r) => r.flag).length,
  };
}
const xcTitle = (d) => {
  const p = shortName(d.a.stem),
    q = shortName(d.b.stem),
    r = revisionOf(d.a.stem),
    s = revisionOf(d.b.stem);
  return {
    base: p === q ? p : q,
    rev: p === q && r && s && r !== s ? `${r} to ${s}` : "",
  };
};
const xcName = (d, l, x) => {
  const t = xcTitle(d);
  return `${t.base}${t.rev ? " - " + t.rev : ""} - ${l}.${x}`;
};
const xcHead = (d) =>
  d.same
    ? d.tot
      ? `${d.tot.toLocaleString("en-GB")} difference${d.tot === 1 ? "" : "s"} between the two files`
      : "The two files match"
    : d.move === 0
      ? `The finish has not moved: ${formatDay(d.e1)}`
      : `The finish has moved ${d.move > 0 ? "out" : "in"} by ${formatNumber(Math.abs(d.move))} working days`;
const xcSub = (d) =>
  d.same
    ? `${d.n.toLocaleString("en-GB")} activities were matched by ID and compared field by field.`
    : `${formatDay(d.e0)} to ${formatDay(d.e1)}. ${d.changed.toLocaleString("en-GB")} activities changed, ${d.out.add.length.toLocaleString("en-GB")} added, ${d.out.del.length.toLocaleString("en-GB")} deleted.`;
const xcNotes = (d) =>
  [
    d.rew && ["bad", `${d.rew} actual date${d.rew === 1 ? " was" : "s were"} rewritten or removed`],
    d.out.del.some((r) => r.flag) && [
      "bad",
      `${d.out.del.filter((r) => r.flag).length} deleted activities had already started`,
    ],
    !d.same && d.crit[0] && ["warn", `${d.crit[0]} activities have become critical, ${d.crit[1]} no longer are`],
    d.out.link.some((r) => r.note === "link removed") && [
      "warn",
      `${d.out.link.filter((r) => r.note === "link removed").length} links removed between activities that are still there`,
    ],
    d.out.cstr.length && [
      "warn",
      `${d.out.cstr.length} constraint${d.out.cstr.length === 1 ? "" : "s"} added, removed or changed`,
    ],
    !d.same &&
      d.dd0 != null &&
      d.dd1 != null &&
      d.dd1 < d.dd0 && ["bad", "The second file has the earlier data date; swap them if that is not intended"],
    ...(d.same
      ? []
      : (() => {
          const k = d.out.ms.filter((r) => r.d > 0.5 && KEY_MILESTONE.test(r.name));
          return k.length
            ? [
                [
                  "warn",
                  `${k.length} key milestone${k.length === 1 ? " has" : "s have"} slipped, the most by ${formatNumber(k[0].d)} days (${k[0].name}). Ask why now, before the date itself is missed`,
                ],
              ]
            : [];
        })()),
    d.n < Math.max(d.na, d.nb) * 0.5 && [
      "bad",
      "Fewer than half of the activity IDs match, so this may not be the same programme",
    ],
  ].filter(Boolean);
function comparePdf(d, rec) {
  const t = xcTitle(d),
    f = new PdfReport({
      title: "Compare Report",
      project: t.base + (t.rev ? " " + t.rev : ""),
      preparedBy: preparedByText(),
    });
  f.cover(
    t.base,
    d.same ? "Same programme in two formats" : `What changed${t.rev ? " from " + t.rev : ""}`,
    [
      ["First file", d.a.name],
      ["Second file", d.b.name],
      ["Data dates", `${formatDay(d.dd0)} / ${formatDay(d.dd1)}`],
      ["Activities", `${d.na.toLocaleString("en-GB")} / ${d.nb.toLocaleString("en-GB")}`],
    ],
    d.same
      ? {
          v: d.tot.toLocaleString("en-GB"),
          l: "differences",
        }
      : {
          v: xcS(d.move).replace(" d", ""),
          l: "working days on the finish",
        },
  );
  f.lines([
    {
      text: xcHead(d),
      sub: xcSub(d),
      tone: d.same ? (d.tot ? "warn" : "good") : d.move > 0 ? "bad" : "good",
    },
    ...xcNotes(d).map(([k, x]) => ({
      text: x,
      tone: k,
    })),
  ]);
  if (d.why?.rows) {
    f.h2(
      "Why the finish moved",
      "The first file is changed into the second one step at a time and recalculated after each. The order of the steps affects the split.",
    );
    chartToPdf(f, waterfallChart, {
      steps: d.why.rows,
    });
  } else
    d.why?.no &&
      f.p(d.why.no, {
        size: 7.8,
        color: PDF_COLOURS.muted,
      });
  {
    const q = !d.same && xgMsData(d);
    if (q) {
      f.h2("Milestones that moved most", "Working days from the first file to the second.", 60);
      chartToPdf(f, dumbbellChart, q);
    }
  }
  xrPdf(f, rec);
  f.h2("Fields compared");
  f.table(
    ["Field", "Same", "Different"],
    d.F.map(([k, [x, y]]) => [k, x.toLocaleString("en-GB"), y.toLocaleString("en-GB")]),
    {
      widths: {
        1: 34,
        2: 34,
      },
      align: {
        1: "right",
        2: "right",
      },
      fontSize: 7.8,
    },
  );
  for (const [k, l] of XC_T) {
    const r = d.out[k];
    if (!r.length) continue;
    const top = k === "ms" ? 60 : 30;
    f.h2(`${l}: ${r.length.toLocaleString("en-GB")}`);
    f.table(
      [
        "Activity ID",
        "Activity",
        revisionOf(d.a.stem) || "First file",
        revisionOf(d.b.stem) || "Second file",
        "Days",
        "Note",
      ],
      r
        .slice(0, top)
        .map((x) => [x.id, x.name, x.from, x.to, x.d == null ? "" : (x.d > 0 ? "+" : "") + formatNumber(x.d), x.note]),
      {
        widths: {
          0: 38,
          2: 46,
          3: 46,
          4: 16,
          5: 40,
        },
        align: {
          4: "right",
        },
        fontSize: 7,
      },
    );
    r.length > top &&
      f.p(`${(r.length - top).toLocaleString("en-GB")} more are in the Excel file.`, {
        size: 7.4,
        color: PDF_COLOURS.muted,
      });
  }
  return f.finish();
}
function compareXlsx(d) {
  const t = xcTitle(d),
    sh = (name, title, rows, widths, fr) => {
      const h = sheetHeader(title, `${d.a.name} compared with ${d.b.name}`);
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
        "COMPARE REPORT",
        [
          [boldCell("Result"), xcHead(d)],
          [boldCell("Detail"), xcSub(d)],
          ...xcNotes(d).map((x) => ["", x[1]]),
          [],
          ...(d.why?.rows
            ? [
                [headerCell("Why the finish moved"), headerCell("Working days"), headerCell("Finish after this step")],
                ...d.why.rows.map((r) => [r[0], r[1], formatDay(r[2])]),
                [],
              ]
            : []),
          [headerCell("Field"), headerCell("Same"), headerCell("Different")],
          ...d.F.map(([k, v]) => [k, v[0], v[1]]),
        ],
        [36, 60, 26],
      ),
      ...XC_T.filter(([k]) => d.out[k].length).map(([k, l]) =>
        sh(
          l,
          l.toUpperCase(),
          [
            [
              headerCell("Activity ID"),
              headerCell("Activity"),
              headerCell("First file"),
              headerCell("Second file"),
              headerCell("Days"),
              headerCell("Note"),
            ],
            ...d.out[k].map((r) => [r.id, r.name, r.from, r.to, r.d == null ? "" : Math.round(r.d * 10) / 10, r.note]),
          ],
          [26, 60, 34, 34, 10, 40],
          4,
        ),
      ),
    ],
    {
      title: t.base + " Compare Report",
    },
  );
}
function CompareView() {
  const [L, setL] = React.useState([]),
    [busy, setBusy] = React.useState(""),
    [err, setErr] = React.useState(""),
    [d, setD] = React.useState(null),
    [tab, setTab] = React.useState("ms"),
    [q, setQ] = React.useState(""),
    [all, setAll] = React.useState(false),
    act = useActiveSchedule(),
    recR = React.useRef(null);
  const load = async (fl) => {
    setErr("");
    let l = [...L];
    if (l.length === 2) l = fl.length > 1 ? [] : [l[1]];
    for (const f of fl.slice(0, 2)) {
      setBusy(`Reading ${f.name}…`);
      await new Promise((r) => setTimeout(r, 15));
      try {
        const r = await readScheduleFile(f);
        if (!r.schedule) throw new Error(r.issues?.[0]?.message || "could not be read");
        l.push({
          name: f.name,
          stem: f.name.replace(/\.[^.]+$/, ""),
          kind: r.detected,
          label: r.label,
          sch: r.schedule,
        });
      } catch (e) {
        setErr(`${f.name}: ${e.message}`);
      }
    }
    l = l.slice(-2);
    if (l.length === 2 && fl.length > 1 && (l[0].sch.dataDate || "") > (l[1].sch.dataDate || "")) l.reverse();
    setL(l);
    setBusy("");
  };
  React.useEffect(() => {
    if (L.length < 2) {
      setD(null);
      return;
    }
    setBusy("Comparing…");
    const t = setTimeout(() => {
      try {
        const r = compareSchedules(L[0], L[1]);
        setD(r);
        setTab(XC_T.find(([k]) => r.out[k].length)?.[0] || "ms");
        setQ("");
        setAll(false);
      } catch (e) {
        setD(null);
        setErr("The files could not be compared: " + e.message);
      }
      setBusy("");
    }, 30);
    return () => clearTimeout(t);
  }, [L]);
  const rows = d
      ? d.out[tab].filter(
          (r) =>
            !q ||
            (r.id + " " + r.name + " " + r.note + " " + r.from + " " + r.to).toLowerCase().includes(q.toLowerCase()),
        )
      : [],
    lim = all ? 5000 : 200,
    dl = (fn) => {
      try {
        fn();
      } catch (e) {
        setErr("Export failed: " + e.message);
      }
    };
  return (
    <div className="view-shell xt">
      <section className="workspace-card">
        <div className="xt-lh">
          <div>
            <h2>Compare two programmes</h2>
            <p>
              Add two revisions to see what changed and why the finish moved. Or add the same programme in two formats,
              such as the .mpp and its XML export, to check that both say the same.
            </p>
          </div>
          {d && (
            <div className="xt-ex">
              <button
                className="button primary small"
                onClick={() =>
                  dl(() =>
                    downloadFile(comparePdf(d, recR.current), xcName(d, "Compare Report", "pdf"), "application/pdf"),
                  )
                }
              >
                PDF report
              </button>
              <button
                className="button secondary small"
                onClick={() =>
                  dl(() =>
                    downloadFile(
                      compareXlsx(d),
                      xcName(d, "Compare Report", "xlsx"),
                      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    ),
                  )
                }
              >
                Excel
              </button>
              <button
                className="button secondary small"
                onClick={() => {
                  setL([]);
                  setErr("");
                }}
              >
                Clear
              </button>
            </div>
          )}
        </div>
        {React.createElement(FileDrop, {
          onFiles: load,
          multiple: true,
          compact: L.length > 0,
          title:
            L.length === 1
              ? "Now add the second file"
              : L.length
                ? "Drop two new files, or one to replace the second"
                : "Drop two programme files here",
          hint: "The earlier data date is taken as the first file",
        })}
        {act && L.length === 0 && (
          <button className="link-button" onClick={() => load([act.file])}>
            Use {act.file.name} as the first file
          </button>
        )}
        {L.length > 0 && (
          <div className="xc-f">
            {L.map((f, i) => (
              <span key={i}>
                <small>{i ? "Second" : "First"}</small>
                <b>{f.name}</b>
                <em>data date {formatDay(xcM(f.sch.dataDate))}</em>
              </span>
            ))}
            {L.length === 2 && (
              <button className="button secondary small" onClick={() => setL([L[1], L[0]])}>
                Swap
              </button>
            )}
          </div>
        )}
        {busy && <p className="engine-line">{busy}</p>}
        {err && <p className="xt-m bad">{err}</p>}
      </section>
      {d && (
        <>
          <section
            className={"workspace-card xt-win" + (d.same ? (d.tot ? " close" : "") : d.move > 0 ? " close" : "")}
          >
            <div>
              <span>{d.same ? "Same programme, two formats" : "What changed"}</span>
              <h2>{xcHead(d)}</h2>
              <p>{xcSub(d)}</p>
              {xcNotes(d).map((n, i) => (
                <p key={i} className="xt-n">
                  {n[1]}
                </p>
              ))}
            </div>
            {!d.same && (
              <strong>
                {xcS(d.move).replace(" d", "")}
                <small>days</small>
              </strong>
            )}
          </section>
          <div className={d.why?.rows ? "xt-two" : ""}>
            {d.why?.rows && (
              <section className="workspace-card">
                <div className="xt-h">
                  <h3>Why the finish moved</h3>
                </div>
                <Chart
                  draw={waterfallChart}
                  data={{
                    steps: d.why.rows,
                  }}
                  w={640}
                  label="Effect of each step on the finish"
                />
                <p className="xt-n">
                  The first file is changed into the second one step at a time and recalculated after each. The order
                  affects the split.
                </p>
              </section>
            )}
            <section className="workspace-card">
              <div className="xt-h">
                <h3>Fields compared</h3>
              </div>
              <table className="xt-c xc-t">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Same</th>
                    <th>Different</th>
                  </tr>
                </thead>
                <tbody>
                  {d.F.map(([k, v]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{v[0].toLocaleString("en-GB")}</td>
                      <td className={v[1] ? "xt-badt" : ""}>{v[1].toLocaleString("en-GB")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {d.why?.no && <p className="xt-n">{d.why.no}</p>}
            </section>
          </div>
          {!d.same && <UpdateEmailCard d={d} />}
          {!d.same && (
            <RecoveryCard
              d={d}
              onRes={(r) => {
                recR.current = r;
              }}
            />
          )}
          {!d.same && xgMsData(d) && (
            <section className="workspace-card">
              <div className="xt-h">
                <h3>Milestones that moved most</h3>
              </div>
              <Chart draw={dumbbellChart} data={xgMsData(d)} label="Milestone dates in both files" />
            </section>
          )}
          <section className="workspace-card">
            <div className="xc-tabs">
              {XC_T.map(([k, l]) => (
                <button
                  key={k}
                  className={tab === k ? "on" : ""}
                  disabled={!d.out[k].length}
                  onClick={() => {
                    setTab(k);
                    setAll(false);
                  }}
                >
                  {l} <b>{d.out[k].length.toLocaleString("en-GB")}</b>
                </button>
              ))}
              <input
                placeholder="Search"
                aria-label="Search differences"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="xt-sc">
              <table className="xt-c">
                <thead>
                  <tr>
                    <th>Activity ID</th>
                    <th>Activity</th>
                    <th>First file</th>
                    <th>Second file</th>
                    <th>Days</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, lim).map((r, i) => (
                    <tr key={i}>
                      <td>{r.id}</td>
                      <td>{r.name}</td>
                      <td>{r.from}</td>
                      <td>{r.to}</td>
                      <td>{r.d == null ? "" : (r.d > 0 ? "+" : "") + formatNumber(r.d)}</td>
                      <td className={r.flag ? "xt-badt" : ""}>{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!rows.length && <p className="xt-n">No differences here.</p>}
            {rows.length > lim && (
              <p className="xt-n">
                {(rows.length - lim).toLocaleString("en-GB")} more.{" "}
                {!all && (
                  <button className="link-button" onClick={() => setAll(true)}>
                    Show all
                  </button>
                )}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
export { xcM, xcTx, xcTitle, CompareView };
