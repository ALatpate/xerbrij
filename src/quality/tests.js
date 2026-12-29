import { parseDateTime } from "../core/xml-and-dates.js";
import { calculateSchedule } from "../engine/cpm.js";
import { finding } from "../readers/other.js";
import { readScheduleFileRaw } from "../readers/index.js";
import { DCMA_DEFAULTS, runDcma, withFloat } from "./dcma.js";
import { PDF_COLOURS, PdfReport, formatDate } from "../reports/pdf.js";
import { viewerDate } from "../views/ViewerView.jsx";
import { programmeName, revisionOf } from "../core/names.js";
import { chartToPdf, columnChart, xgProg } from "../ui/report-charts.jsx";
/* ===== the real DCMA critical path test: add 600 days to a critical activity and see the finish move ===== */
const xbCptC = new WeakMap();
function criticalPathTest(t) {
  if (xbCptC.has(t)) return xbCptC.get(t);
  let r = null;
  try {
    const { model: m, solution: q } = calculateSchedule(t),
      open = m.nodes.filter((x) => x.status !== 2 && Number.isFinite(q.ef[x.i]));
    let end = null;
    for (const x of open) if (!end || q.ef[x.i] > q.ef[end.i]) end = x;
    const seen = new Set();
    let cur = end,
      pick = null,
      n = 0;
    while (cur && !seen.has(cur.i)) {
      seen.add(cur.i);
      n++;
      if (cur.dur > 0 && !cur.loe) pick = cur;
      const me = cur;
      let nx = null;
      for (const p of me.preds) {
        const z = m.nodes[p.i];
        if (z.status === 2 || seen.has(z.i)) continue;
        const sl = m.relationshipSlack(q, p.i, me.i, p.type, p.lag);
        if (Number.isFinite(sl) && Math.abs(sl) < 0.02) {
          nx = z;
          break;
        }
      }
      cur = nx;
    }
    if (pick) {
      const a = t.activities.find((z) => z.id === pick.id),
        h = t.calendars.find((c) => c.id === a.calendarId)?.hoursPerDay || 8,
        add = 600 * h;
      const t2 = {
          ...t,
          activities: t.activities.map((z) =>
            z === a
              ? {
                  ...z,
                  durationHours: z.durationHours + add,
                  remainingHours: (z.remainingHours ?? z.durationHours) + add,
                }
              : z,
          ),
        },
        { model: m2x, solution: q2 } = calculateSchedule(t2);
      let e2 = -Infinity;
      for (const x of m2x.nodes) if (x.status !== 2 && q2.ef[x.i] > e2) e2 = q2.ef[x.i];
      const old = q.ef[end.i];
      r = {
        id: pick.id,
        name: pick.name,
        end: end.name,
        endId: end.id,
        shift: e2 > old ? Math.round(m2x.nodes[pick.i].cal.hoursBetween(old, e2) / h) : 0,
        path: n,
      };
    }
  } catch {}
  xbCptC.set(t, r);
  return r;
}

/* ===== what P6 will do to the converted file on F9 ===== */
async function previewReschedule(fmt, bytes, name) {
  if (fmt !== "xer" && fmt !== "pmxml") return [];
  try {
    const s2 = (await readScheduleFileRaw(new File([bytes], name))).schedule,
      { model: m, solution: q } = calculateSchedule(s2),
      by = new Map(s2.activities.map((a) => [a.id, a])),
      mv = [];
    let n = 0,
      e0 = -Infinity,
      e1 = -Infinity;
    for (const x of m.nodes) {
      if (x.status === 2 || x.loe) continue;
      const a = by.get(x.id),
        f0 = parseDateTime(a.finish),
        s0 = parseDateTime(a.actualStart || a.start),
        f1 = q.ef[x.i],
        s1 = q.es[x.i];
      if (!Number.isFinite(f0) || !Number.isFinite(f1)) continue;
      n++;
      f0 > e0 && (e0 = f0);
      f1 > e1 && (e1 = f1);
      const w = (u, v) => (u === v ? 0 : x.cal.hoursBetween(Math.min(u, v), Math.max(u, v)) * (v > u ? 1 : -1)),
        df = w(f0, f1),
        ds = x.status === 1 ? 0 : w(s0, s1);
      if (Math.abs(df) > 0.02 || Math.abs(ds) > 0.02)
        mv.push({
          id: a.id,
          name: a.name,
          f0,
          f1,
          df,
          ds,
        });
    }
    if (!n) return [];
    const D = (v) =>
      new Date(v).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
    if (!mv.length)
      return [
        finding(
          "f9",
          "info",
          "exact",
          "Rescheduling in P6 (F9)",
          `Recalculated here with P6 rules: all ${n.toLocaleString("en-GB")} open activities keep their dates when you press F9.`,
          "",
        ),
      ];
    mv.sort((a, b) => Math.max(Math.abs(b.df), Math.abs(b.ds)) - Math.max(Math.abs(a.df), Math.abs(a.ds)));
    return [
      finding(
        "f9",
        "warning",
        "transformed",
        "Rescheduling in P6 (F9)",
        `${mv.length.toLocaleString("en-GB")} of ${n.toLocaleString("en-GB")} open activities will change date when you press F9${D(e0) === D(e1) ? "; the overall finish stays " + D(e0) : `; the overall finish goes from ${D(e0)} to ${D(e1)}`}. The file itself holds the source dates.`,
        `Largest: ${mv
          .slice(0, 8)
          .map((x) => `${x.id} (finish ${D(x.f0)} to ${D(x.f1)})`)
          .join(
            "; ",
          )}. The usual causes are work planned before the data date, manually scheduled tasks and resource levelling.`,
      ),
    ];
  } catch {
    return [];
  }
}

/* ===== DCMA report ===== */
function xbFloatStart(t, days) {
  const f = withFloat(t);
  let m = null,
    q = null;
  try {
    ({ model: m, solution: q } = calculateSchedule(t));
  } catch {}
  const H = new Map(t.calendars.map((c) => [c.id, c.hoursPerDay || 8])),
    act = new Map(t.activities.map((a) => [a.id, a])),
    S = new Map();
  for (const r of t.relationships)
    S.has(r.predecessorId) ? S.get(r.predecessorId).push(r.successorId) : S.set(r.predecessorId, [r.successorId]);
  const hi = [];
  for (const a of f.activities) {
    if (a.summary || a.percentComplete >= 100 || a.totalFloatHours == null) continue;
    const h = H.get(a.calendarId) || 8,
      tf = a.totalFloatHours / h;
    if (tf <= days) continue;
    const n = m?.byId.get(a.id),
      ff = (a.freeFloatHours ?? (n != null && q ? q.ff[n] : NaN)) / h,
      su = S.get(a.id) || [];
    hi.push({
      a,
      tf,
      ff,
      su,
      next: su.length === 1 ? act.get(su[0])?.name || "" : "",
    });
  }
  return {
    hi,
    start: hi.filter((x) => x.ff > days).sort((x, y) => y.ff - x.ff),
  };
}
function groupActivities(t) {
  const W = new Map(t.wbs.map((w) => [w.id, w])),
    P = new Map(),
    path = (id) => {
      if (P.has(id)) return P.get(id);
      const o = [];
      let w = W.get(id),
        g = 0;
      for (; w && g++ < 60; w = W.get(w.parentId)) w.parentId && W.has(w.parentId) && o.unshift(w.name);
      P.set(id, o);
      return o;
    };
  const A = t.activities.filter((a) => !a.summary && a.percentComplete < 100);
  let L = 1;
  for (let k = 1; k <= 6; k++) {
    const c = new Map();
    for (const a of A) {
      const g = path(a.wbsId)[k - 1] || path(a.wbsId).at(-1) || "Project";
      c.set(g, (c.get(g) || 0) + 1);
    }
    L = k;
    if (c.size >= 5 && Math.max(...c.values()) < A.length * 0.6) break;
    if (c.size > 14) break;
  }
  return (a) => path(a.wbsId)[L - 1] || path(a.wbsId).at(-1) || "Project";
}
const XB_ACT = {
  1: "Link each open end to the work that drives it or needs it.",
  2: "Replace each lead with a real link or a split activity.",
  3: "Replace long lags with activities.",
  4: "Convert to finish-to-start where the work allows.",
  5: "Swap hard constraints for start-no-earlier-than, or remove them.",
  6: "Start with the activities where the float begins, not the full list.",
  7: "Recover the path or agree a new date.",
  8: "Split into measurable steps, or record why it stays long.",
  9: "Correct actuals after the data date and re-plan work left in the past.",
  10: "Assign resources to the remaining tasks.",
  11: "Review the late activities and agree recovery.",
  12: "Find where the critical path breaks and link it.",
  13: "The finish needs float to recover.",
  14: "Work is finishing slower than the baseline.",
};
function dcmaPdf(t, src, set, chk, who, prof) {
  const c = {
      ...DCMA_DEFAULTS,
      ...(set || {}),
      enabled: {
        ...DCMA_DEFAULTS.enabled,
        ...(set?.enabled || {}),
      },
    },
    d = chk || runDcma(t, c),
    stem = String(src).replace(/\.[^.]+$/, ""),
    base = programmeName(stem),
    rev = revisionOf(stem),
    acts = t.activities.filter((a) => !a.summary),
    open = acts.filter((a) => a.percentComplete < 100),
    by = new Map(acts.map((a) => [a.id, a])),
    H = new Map(t.calendars.map((k) => [k.id, k.hoursPerDay || 8])),
    hd = (a) => H.get(a.calendarId) || 8,
    N = (v) => (Math.round(v * 10) / 10).toLocaleString("en-GB"),
    dt = (v) => viewerDate(parseDateTime(v || ""));
  const fail = d.checks.filter((x) => x.passed === false),
    na = d.checks.filter((x) => x.passed === null),
    FS = xbFloatStart(t, c.highFloatDays),
    grp = groupActivities(t);
  const f = new PdfReport({
      title: "DCMA Report",
      project: base + (rev ? " " + rev : ""),
      subtitle: "",
      fileName: "",
      preparedBy: who,
    }),
    A = f.doc;
  f.cover(
    base,
    `DCMA 14-point schedule check${rev ? " · revision " + rev : ""}`,
    [
      ["Data date", t.dataDate ? formatDate(t.dataDate) : "Not set"],
      ["Activities", `${acts.length.toLocaleString("en-GB")} (${open.length.toLocaleString("en-GB")} open)`],
      ["Links", t.relationships.length.toLocaleString("en-GB")],
      ["Limits", !prof || /^DCMA defaults/.test(prof) ? "DCMA defaults" : prof],
      ["Report date", formatDate(Date.now())],
    ],
    {
      v: `${d.score}%`,
      l: `${d.passedCount} of ${d.applicable} checks passed`,
    },
  );
  const say = (x) => {
    if (x.no === 6 && FS.hi.length)
      return `${FS.hi.length.toLocaleString("en-GB")} of ${x.total.toLocaleString("en-GB")} open activities have more than ${c.highFloatDays} days of float. It begins at ${FS.start.length.toLocaleString("en-GB")} of them; the rest inherit it. ${XB_ACT[6]}`;
    if (x.no === 8) {
      const e = x.failing.filter(
        (q) =>
          /procure|purchas|order|manufactur|fabricat|deliver/i.test(q.name) ||
          /permit|appeal|contingency|tender|hold/i.test(q.name),
      ).length;
      return `${x.count} tasks are longer than ${c.highDurationDays} days. ${e ? `${e} look like procurement, permits, tenders or contingency, which are often accepted. Review the other ${x.count - e} first.` : XB_ACT[8]}`;
    }
    return `${x.value}. ${XB_ACT[x.no]}`;
  };
  f.h2(fail.length ? "What to fix" : "Result");
  f.lines(
    fail.length
      ? fail.map((x) => ({
          text: x.name,
          sub: say(x),
          tone: "bad",
        }))
      : [
          {
            text: "Every check that could be run has passed.",
            tone: "good",
          },
        ],
  );
  {
    const g = xgProg(t, c.highFloatDays);
    f.h2("The 14 checks");
    f.tail = () => {
      if (g.work) {
        f.h2("Tasks under way", `Open tasks active in each period. The peak is ${g.peak}.`, 60);
        chartToPdf(f, columnChart, g.work);
      }
      if (g.float) {
        f.h2(
          "Total float, working days",
          `Number of open activities in each band. Pink is above the ${c.highFloatDays}-day limit.`,
          60,
        );
        chartToPdf(f, columnChart, g.float);
      }
    };
  }
  f.table(
    ["", "Check", "Result", "Measured", "Limit"],
    d.checks.map((x) => [
      String(x.no),
      x.name,
      x.passed === null ? "N/A" : x.passed ? "Pass" : "Fail",
      x.value,
      String(x.threshold).replace("<=", "≤").replace(">=", "≥"),
    ]),
    {
      widths: {
        0: 9,
        1: 52,
        2: 18,
      },
      fontSize: 7.8,
      rag: (i, j, v) =>
        j === 2 ? (v === "Pass" ? [214, 243, 232] : v === "Fail" ? [251, 220, 220] : [239, 237, 245]) : null,
    },
  );
  na.length &&
    f.p(`Not run: ${na.map((x) => `${x.name} (${x.value})`).join("; ")}.`, {
      size: 7.6,
      color: PDF_COLOURS.muted,
    });
  f.newPage();
  f.tail();
  const chart = (list, unit) => {
    const g = new Map(),
      all = new Map();
    for (const a of open) all.set(grp(a), (all.get(grp(a)) || 0) + 1);
    for (const a of list) a && g.set(grp(a), (g.get(grp(a)) || 0) + 1);
    const r = [...g].sort((x, y) => y[1] - x[1]).slice(0, 10);
    if (r.length > 1) {
      f.p("Where they are", {
        size: 8.6,
        style: "bold",
        gap: 1,
      });
      f.bars(
        r.map(([k, v]) => ({
          label: k,
          value: v,
          color: PDF_COLOURS.accent,
          display: `${v} of ${all.get(k) || v} ${unit}`,
        })),
        {
          labelW: 84,
        },
      );
    }
  };
  for (const x of fail) {
    if (x.no === 12) {
      f.h2("Critical path test", x.detail);
      continue;
    }
    if (!x.failing.length) continue;
    f.newPage();
    f.h2(`${x.name}: ${x.value}`);
    const top = 30;
    if (x.no === 6 && FS.hi.length) {
      f.p(say(x));
      chart(
        FS.hi.map((q) => q.a),
        "open activities",
      );
      const ms = FS.start.filter((q) => q.a.milestone),
        tk = FS.start.filter((q) => !q.a.milestone);
      f.h2(
        `Where the float begins: ${tk.length} tasks and ${ms.length} milestones`,
        "Each has a gap of its own before the next activity needs it. Linking these to the work they drive removes the float from everything before them.",
      );
      const tb = (l, n) => {
        f.table(
          ["Activity ID", "Activity", "Finish", "Gap, days", "Only successor"],
          l
            .slice(0, n)
            .map((q) => [
              q.a.id,
              q.a.name,
              dt(q.a.finish),
              N(q.ff),
              q.su.length === 1 ? q.next : q.su.length ? `${q.su.length} successors` : "None",
            ]),
          {
            widths: {
              0: 38,
              2: 20,
              3: 18,
              4: 74,
            },
            align: {
              3: "right",
            },
          },
        );
        l.length > n &&
          f.p(`${l.length - n} more are in the DCMA Findings workbook.`, {
            size: 7.4,
            color: PDF_COLOURS.muted,
          });
      };
      tk.length &&
        (f.p("Tasks", {
          size: 8.6,
          style: "bold",
          gap: 1,
        }),
        tb(tk, top));
      ms.length &&
        (f.p("Milestones (float is often acceptable here)", {
          size: 8.6,
          style: "bold",
          gap: 1,
        }),
        tb(ms, 12));
      continue;
    }
    f.p(say(x));
    const F = x.failing
      .map((q) => ({
        q,
        a: by.get(q.id),
        v: Math.abs(parseFloat(/-?\d+(\.\d+)?/.exec(q.note)?.[0] ?? "0")),
      }))
      .sort((u, v) => v.v - u.v);
    chart(
      F.map((q) => q.a),
      "open activities",
    );
    f.table(
      ["Activity ID", "Activity", "Start", "Finish", "Finding"],
      F.slice(0, top).map(({ q, a }) => [
        q.id,
        q.name,
        a ? dt(a.actualStart || a.start) : "",
        a ? dt(a.finish) : "",
        q.note,
      ]),
      {
        widths: {
          0: 38,
          2: 20,
          3: 20,
          4: 48,
        },
      },
    );
    F.length > top &&
      f.p(`Longest first. ${F.length - top} more are in the DCMA Findings workbook.`, {
        size: 7.4,
        color: PDF_COLOURS.muted,
      });
  }
  f.newPage();
  f.h2("Limits and method");
  f.table(
    ["Check", "What it tests", "Limit used"],
    d.checks.map((x) => [x.name, x.detail, String(x.threshold).replace("<=", "≤").replace(">=", "≥")]),
    {
      widths: {
        0: 40,
        2: 42,
      },
    },
  );
  f.p(
    "The checks say whether the programme can be trusted to forecast. They do not say whether the project is on time.",
    {
      size: 7.8,
      color: PDF_COLOURS.muted,
    },
  );
  return f.finish();
}
export { criticalPathTest, previewReschedule, groupActivities, dcmaPdf };
