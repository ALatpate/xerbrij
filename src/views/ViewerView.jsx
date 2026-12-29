import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { setActiveSchedule, useActiveSchedule } from "../app/session.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { constraintCode } from "../core/verify.js";
import { calculateSchedule } from "../engine/cpm.js";
import { readScheduleFile } from "../readers/index.js";
import { constraintLabel } from "../engine/paths.js";
import { programmePdf } from "../reports/programme-pdf.js";
import { FileDrop, downloadFile } from "../ui/shell.jsx";
/* ===== Schedule viewer: one aligned table + Gantt, WBS bands, details pane, logic trace ===== */
const XV_COLS = [
  {
    k: "id",
    l: "Activity ID",
    w: 118,
    on: 1,
  },
  {
    k: "name",
    l: "Activity name",
    w: 262,
    on: 1,
  },
  {
    k: "od",
    l: "Orig dur",
    w: 66,
    on: 1,
    r: 1,
  },
  {
    k: "rd",
    l: "Rem dur",
    w: 66,
    on: 0,
    r: 1,
  },
  {
    k: "start",
    l: "Start",
    w: 92,
    on: 1,
  },
  {
    k: "finish",
    l: "Finish",
    w: 92,
    on: 1,
  },
  {
    k: "tf",
    l: "Total float",
    w: 72,
    on: 1,
    r: 1,
  },
  {
    k: "ff",
    l: "Free float",
    w: 72,
    on: 0,
    r: 1,
  },
  {
    k: "pct",
    l: "% done",
    w: 58,
    on: 1,
    r: 1,
  },
  {
    k: "bs",
    l: "Baseline start",
    w: 96,
    on: 0,
  },
  {
    k: "bf",
    l: "Baseline finish",
    w: 98,
    on: 0,
  },
  {
    k: "var",
    l: "Finish variance",
    w: 98,
    on: 0,
    r: 1,
  },
  {
    k: "type",
    l: "Type",
    w: 118,
    on: 0,
  },
  {
    k: "cstr",
    l: "Constraint",
    w: 170,
    on: 0,
  },
  {
    k: "cal",
    l: "Calendar",
    w: 130,
    on: 0,
  },
  {
    k: "ps",
    l: "Preds / succs",
    w: 86,
    on: 0,
    r: 1,
  },
];
const XV_RH = 26,
  XV_HH = 46,
  XV_DAY = 864e5;
const XV_ZOOM = [0.35, 0.7, 1.4, 2.6, 5, 10, 20, 34];
const viewerDate = (v) =>
  Number.isFinite(v)
    ? new Date(v).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      })
    : "";
const xvSt = (a) =>
  a.actualFinish || ((a.percentComplete || 0) >= 100 && !(a.remainingHours > 0))
    ? 2
    : a.actualStart || (a.percentComplete || 0) > 0
      ? 1
      : 0;
const xvLag = (r, h) =>
  r.lagHours ? ` ${r.lagHours > 0 ? "+" : "−"}${Math.abs(Math.round((r.lagHours / h) * 10) / 10)}d` : "";

/* everything the viewer needs, computed once per programme */
function viewerModel(sch, base) {
  const { model, solution } = calculateSchedule(sch),
    nodeOf = model.byId;
  const cal = new Map(sch.calendars.map((c) => [c.id, c])),
    dfl = sch.calendars.find((c) => c.isDefault) || sch.calendars[0];
  const stored = sch.activities.some((a) => a.totalFloatHours != null);
  const wbs = new Map(sch.wbs.map((w) => [w.id, w])),
    path = new Map();
  const pathOf = (id) => {
    if (path.has(id)) return path.get(id);
    const out = [];
    let w = wbs.get(id),
      g = 0;
    for (; w && g++ < 60; w = w.parentId ? wbs.get(w.parentId) : null) out.unshift(w);
    if (out.length > 1 && !out[0].parentId) out.shift();
    path.set(id, out);
    return out;
  };
  const bl = base ? new Map(base.activities.map((a) => [a.id, a])) : null;
  const list = sch.activities
    .filter((a) => !a.summary && a.activityType !== "WBS Summary")
    .map((a, i) => {
      const c = cal.get(a.calendarId) || dfl,
        h = c?.hoursPerDay || 8,
        n = nodeOf.get(a.id),
        st = xvSt(a);
      const s = parseDateTime(a.actualStart || a.start),
        f = parseDateTime(a.actualFinish || a.finish || a.start);
      const tfh = st === 2 ? null : stored ? a.totalFloatHours : n != null ? solution.tf[n] : null,
        ffh = st === 2 ? null : a.freeFloatHours != null ? a.freeFloatHours : n != null ? solution.ff[n] : null;
      const b = bl ? bl.get(a.id) : null,
        bs = parseDateTime((b ? b.start : a.baselineStart) || ""),
        bf = parseDateTime((b ? b.finish : a.baselineFinish) || "");
      return {
        a,
        i,
        id: a.id,
        name: a.name,
        s,
        f,
        h,
        st,
        ms: a.milestone || (a.durationHours === 0 && s === f),
        od: a.durationHours / h,
        rd: (a.remainingHours ?? 0) / h,
        tf: tfh == null || !Number.isFinite(tfh) ? null : tfh / h,
        ff: ffh == null || !Number.isFinite(ffh) ? null : ffh / h,
        pct: a.percentComplete || 0,
        bs,
        bf,
        var: Number.isFinite(bf) && Number.isFinite(f) ? Math.round((f - bf) / XV_DAY) : null,
        cal: c?.name || "",
        cstr:
          a.constraintType && constraintCode(a.constraintType)
            ? `${constraintLabel(a.constraintType)}${a.constraintDate ? " " + viewerDate(parseDateTime(a.constraintDate)) : ""}`
            : "",
        type: a.activityType,
        preds: [],
        succs: [],
        inact: a.inactive,
      };
    });
  const by = new Map(list.map((r) => [r.id, r]));
  for (const r of sch.relationships) {
    const p = by.get(r.predecessorId),
      q = by.get(r.successorId);
    if (!p || !q) continue;
    const pi = nodeOf.get(p.id),
      qi = nodeOf.get(q.id);
    let sl = NaN;
    try {
      if (pi != null && qi != null)
        sl = model.relationshipSlack(
          solution,
          pi,
          qi,
          {
            FS: 0,
            SS: 1,
            FF: 2,
            SF: 3,
          }[r.type] ?? 0,
          r.lagHours || 0,
        );
    } catch {}
    const e = {
      p,
      q,
      type: r.type,
      lagHours: r.lagHours,
      drv: q.st === 0 && Number.isFinite(sl) && Math.abs(sl) < 0.02,
    };
    q.preds.push(e);
    p.succs.push(e);
  }
  const S = list.map((r) => r.s).filter(Number.isFinite),
    F = list.map((r) => r.f).filter(Number.isFinite);
  const codes = new Set();
  for (const a of sch.activities) for (const k in a.codes || {}) /^(MPX\.|MSP )/.test(k) || codes.add(k);
  return {
    list,
    by,
    pathOf,
    stored,
    hasBase: list.some((r) => Number.isFinite(r.bf)),
    min: S.length ? Math.min(...S) : Date.now(),
    max: F.length ? Math.max(...F) : Date.now() + 30 * XV_DAY,
    dd: parseDateTime(sch.dataDate || ""),
    codes: [...codes].sort().slice(0, 60),
  };
}
function viewerRows(m, o) {
  const q = o.q.trim().toLowerCase(),
    keep = [];
  for (const r of m.list) {
    if (r.inact && !o.inactive) continue;
    if (
      q &&
      !r.id.toLowerCase().includes(q) &&
      !r.name.toLowerCase().includes(q) &&
      !m.pathOf(r.a.wbsId).some((w) => w.name.toLowerCase().includes(q))
    )
      continue;
    if (o.show === "crit" && !(r.st !== 2 && r.tf != null && r.tf <= o.crit + 1e-6)) continue;
    if (o.show === "ms" && !r.ms) continue;
    if (o.show === "open" && r.st === 2) continue;
    if (o.show === "prog" && r.st !== 1) continue;
    if (o.show === "noend" && !(r.st !== 2 && (!r.succs.length || (!r.preds.length && r.st === 0)))) continue;
    if (o.show === "cstr" && !r.cstr) continue;
    if (/^la/.test(o.show)) {
      const d0 = Number.isFinite(m.dd) ? m.dd : m.min,
        d1 = d0 + +o.show.slice(2) * 7 * XV_DAY;
      if (r.st === 2 || r.s > d1 || r.f < d0) continue;
    }
    if (o.only && !o.only.has(r.id)) continue;
    keep.push(r);
  }
  const val = (r) =>
    o.sort === "id"
      ? r.id
      : o.sort === "name"
        ? r.name
        : o.sort === "file"
          ? r.i
          : ({
              start: r.s,
              finish: r.f,
              od: r.od,
              rd: r.rd,
              tf: r.tf ?? 1e9,
              ff: r.ff ?? 1e9,
              pct: r.pct,
              var: r.var ?? -1e9,
              bs: r.bs,
              bf: r.bf,
            }[o.sort] ??
            r[o.sort] ??
            r.i);
  const cmp = (x, y) => {
    const a = val(x),
      b = val(y);
    return (a < b ? -1 : a > b ? 1 : x.i - y.i) * o.dir;
  };
  if (o.group === "none")
    return {
      rows: keep.sort(cmp).map((r) => ({
        r,
        lv: 0,
      })),
      n: keep.length,
      bands: [],
    };
  const root = {
    key: "",
    kids: new Map(),
    acts: [],
    lv: -1,
    seq: 0,
  };
  let bandN = 0;
  for (const r of keep) {
    let g = root,
      ks;
    if (o.group === "wbs")
      ks = m.pathOf(r.a.wbsId).map((w) => ({
        k: w.id,
        l: w.name,
        c: w.code,
        q: w.sequence ?? 0,
      }));
    else {
      const v =
        o.group === "status"
          ? ["Not started", "In progress", "Complete"][r.st]
          : o.group === "cal"
            ? r.cal
            : String((r.a.codes || {})[o.group.slice(5)] ?? "(no value)");
      ks = [
        {
          k: v,
          l: v,
          c: "",
          q: o.group === "status" ? [1, 0, 2][r.st] : 0,
        },
      ];
    }
    for (const k of ks) {
      let n = g.kids.get(k.k);
      if (!n) {
        n = {
          key: g.key + "/" + k.k,
          label: k.l,
          code: k.c,
          q: k.q,
          kids: new Map(),
          acts: [],
          lv: g.lv + 1,
        };
        g.kids.set(k.k, n);
        bandN++;
      }
      g = n;
    }
    g.acts.push(r);
  }
  const roll = (g) => {
    g.s = Infinity;
    g.f = -Infinity;
    g.tf = Infinity;
    g.n = 0;
    g.w = 0;
    g.d = 0;
    g.bf = -Infinity;
    for (const r of g.acts) {
      r.s < g.s && (g.s = r.s);
      r.f > g.f && (g.f = r.f);
      r.tf != null && r.tf < g.tf && (g.tf = r.tf);
      r.bf > g.bf && (g.bf = r.bf);
      g.n++;
      g.w += r.od;
      g.d += (r.od * r.pct) / 100;
    }
    for (const k of g.kids.values()) {
      roll(k);
      k.s < g.s && (g.s = k.s);
      k.f > g.f && (g.f = k.f);
      k.tf < g.tf && (g.tf = k.tf);
      k.bf > g.bf && (g.bf = k.bf);
      g.n += k.n;
      g.w += k.w;
      g.d += k.d;
    }
  };
  roll(root);
  const rows = [],
    bands = [];
  const walk = (g) => {
    const kids = [...g.kids.values()];
    kids.sort((a, b) => a.q - b.q || (o.group === "wbs" ? 0 : a.label < b.label ? -1 : 1));
    for (const r of g.acts.sort(cmp))
      rows.push({
        r,
        lv: g.lv + 1,
      });
    for (const k of kids) {
      bands.push(k);
      rows.push({
        g: k,
        lv: k.lv,
        shut: o.shut.has(k.key),
      });
      o.shut.has(k.key) || walk(k);
    }
  };
  walk(root);
  return {
    rows,
    n: keep.length,
    bands,
  };
}
function ViewerGantt({ m, rows, top, h, w, x, ppd, t0, opt, sel, onPick }) {
  const ref = React.useRef(null),
    hits = React.useRef([]);
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv || w < 10) return;
    const dp = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dp;
    cv.height = h * dp;
    const c = cv.getContext("2d");
    c.setTransform(dp, 0, 0, dp, 0, 0);
    c.clearRect(0, 0, w, h);
    const X = (t) => ((t - t0) / XV_DAY) * ppd - x,
      F = "Manrope, 'Segoe UI', sans-serif";
    hits.current = [];
    const i0 = Math.max(0, Math.floor(top / XV_RH) - 1),
      i1 = Math.min(rows.length, Math.ceil((top + h) / XV_RH) + 1),
      Y = (i) => XV_HH + i * XV_RH - top;
    const d0 = new Date(t0 + (x / ppd) * XV_DAY),
      d1 = t0 + ((x + w) / ppd) * XV_DAY;
    /* row shading */
    for (let i = i0; i < i1; i++) {
      const R = rows[i],
        y = Y(i);
      if (R.g) {
        c.fillStyle = ["#eceaf5", "#f2f0f9", "#f7f6fb", "#fbfafd"][Math.min(3, R.lv)];
        c.fillRect(0, y, w, XV_RH);
      } else if (sel && R.r.id === sel) {
        c.fillStyle = "#eee9fc";
        c.fillRect(0, y, w, XV_RH);
      }
      c.fillStyle = "#efedf5";
      c.fillRect(0, y + XV_RH - 1, w, 1);
    }
    /* time scale */
    const ticks = [];
    const yr = ppd < 0.6,
      mo = ppd < 4.2,
      wk = ppd < 16;
    {
      let d = new Date(Date.UTC(d0.getUTCFullYear(), yr ? 0 : d0.getUTCMonth(), 1));
      if (yr)
        for (; +d < d1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 3, 1)))
          ticks.push([+d, "Q" + (d.getUTCMonth() / 3 + 1)]);
      else if (mo)
        for (; +d < d1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))
          ticks.push([
            +d,
            d.toLocaleDateString("en-GB", {
              month: ppd < 1.1 ? "narrow" : "short",
              timeZone: "UTC",
            }),
          ]);
      else {
        const st = wk ? 7 : 1;
        let t = Math.floor(+d0 / XV_DAY) * XV_DAY;
        if (wk) t -= ((new Date(t).getUTCDay() + 6) % 7) * XV_DAY;
        for (; t < d1; t += st * XV_DAY) ticks.push([t, String(new Date(t).getUTCDate()).padStart(2, "0")]);
      }
    }
    if (!mo)
      for (let t = Math.floor(+d0 / XV_DAY) * XV_DAY; t < d1; t += XV_DAY) {
        const g = new Date(t).getUTCDay();
        if (g === 0 || g === 6) {
          c.fillStyle = "rgba(20,11,46,.035)";
          c.fillRect(X(t), XV_HH, ppd, h);
        }
      }
    c.strokeStyle = "#e9e7f0";
    c.lineWidth = 1;
    c.beginPath();
    for (const [t] of ticks) {
      const u = Math.round(X(t)) + 0.5;
      c.moveTo(u, XV_HH);
      c.lineTo(u, h);
    }
    c.stroke();
    /* links */
    const at = new Map();
    rows.forEach((R, i) => R.r && at.set(R.r.id, i));
    const link = (e, hot) => {
      const a = at.get(e.p.id),
        b = at.get(e.q.id);
      if (
        a == null ||
        b == null ||
        (a < i0 - 400 && b < i0 - 400) ||
        (a > i1 + 400 && b > i1 + 400) ||
        Math.max(a, b) < i0 ||
        Math.min(a, b) > i1
      )
        return;
      const ps = e.type === "SS" || e.type === "SF",
        qf = e.type === "FF" || e.type === "SF",
        mid = XV_RH / 2;
      const x1 = X(ps ? e.p.s : e.p.f),
        x2 = X(qf ? e.q.f : e.q.s),
        y1 = Y(a) + mid,
        y2 = Y(b) + mid,
        dir = y2 > y1 ? 1 : -1,
        crit = e.drv && e.q.tf != null && e.q.tf <= opt.crit && e.p.tf != null && e.p.tf <= opt.crit;
      if ((x1 < -50 && x2 < -50) || (x1 > w + 50 && x2 > w + 50)) return;
      c.strokeStyle = c.fillStyle = hot
        ? "#6c3ff0"
        : crit
          ? "rgba(207,61,61,.75)"
          : e.drv
            ? "rgba(61,49,112,.6)"
            : "rgba(131,125,154,.45)";
      c.lineWidth = hot ? 1.8 : 1;
      c.setLineDash(e.drv || hot ? [] : [3, 3]);
      const k = ps ? -7 : 7,
        xe = qf ? x2 + 8 : x2 - 8,
        bx = x1 + k;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(bx, y1);
      if ((!qf && bx <= x2 - 6) || (qf && bx >= x2 + 6)) {
        c.lineTo(bx, y2);
        c.lineTo(x2, y2);
      } else {
        const ym = y2 - dir * mid;
        c.lineTo(bx, ym);
        c.lineTo(xe, ym);
        c.lineTo(xe, y2);
        c.lineTo(x2, y2);
      }
      c.stroke();
      c.setLineDash([]);
      const s = qf ? 1 : -1;
      c.beginPath();
      c.moveTo(x2, y2);
      c.lineTo(x2 + s * 5, y2 - 3);
      c.lineTo(x2 + s * 5, y2 + 3);
      c.fill();
    };
    if (opt.links === "all" || opt.links === "drv")
      for (let i = i0; i < i1; i++) {
        const r = rows[i].r;
        if (r) {
          for (const e of r.preds) (opt.links === "all" || e.drv) && link(e);
          for (const e of r.succs) {
            const b = at.get(e.q.id);
            (b == null || b < i0 || b >= i1) && (opt.links === "all" || e.drv) && link(e);
          }
        }
      }
    /* bars */
    c.textBaseline = "middle";
    for (let i = i0; i < i1; i++) {
      const R = rows[i],
        y = Y(i);
      if (R.g) {
        const g = R.g;
        if (!Number.isFinite(g.s)) continue;
        const a = X(g.s),
          b = Math.max(a + 3, X(g.f));
        if (b < 0 || a > w) continue;
        c.fillStyle = "#140b2e";
        c.fillRect(a, y + 9, b - a, 5);
        c.beginPath();
        c.moveTo(a, y + 9);
        c.lineTo(a + 6, y + 9);
        c.lineTo(a, y + 19);
        c.moveTo(b, y + 9);
        c.lineTo(b - 6, y + 9);
        c.lineTo(b, y + 19);
        c.fill();
        if (opt.labels) {
          c.font = `600 10.5px ${F}`;
          c.fillStyle = "#534c6e";
          c.fillText(`${viewerDate(g.f)}`, b + 8, y + 13);
        }
        continue;
      }
      const r = R.r;
      if (!Number.isFinite(r.s)) continue;
      const a = X(r.s),
        b = Math.max(a + 2, X(r.f)),
        cr = r.st !== 2 && r.tf != null && r.tf <= opt.crit;
      if (opt.base && Number.isFinite(r.bf)) {
        const u = X(r.bs),
          v = X(r.bf);
        c.fillStyle = "#b0abc3";
        if (r.ms) {
          c.beginPath();
          c.moveTo(v, y + 14);
          c.lineTo(v + 4, y + 18);
          c.lineTo(v, y + 22);
          c.lineTo(v - 4, y + 18);
          c.fill();
        } else c.fillRect(u, y + 19, Math.max(2, v - u), 3);
      }
      if (b + 400 < 0 || a > w) continue;
      const col = r.inact ? "#cfccdb" : r.st === 2 ? "#0fb5a0" : cr ? "#cf3d3d" : "#2b87c8",
        bh = opt.base && m.hasBase ? 11 : 13,
        by = y + (opt.base && m.hasBase ? 5 : 6);
      if (r.ms) {
        const v = X(r.f);
        c.fillStyle = r.st === 2 ? "#0fb5a0" : cr ? "#cf3d3d" : "#140b2e";
        c.beginPath();
        c.moveTo(v, y + 5);
        c.lineTo(v + 7, y + 12);
        c.lineTo(v, y + 19);
        c.lineTo(v - 7, y + 12);
        c.fill();
      } else {
        c.fillStyle = col;
        c.globalAlpha = r.st === 1 ? 0.35 : 1;
        c.beginPath();
        c.roundRect(a, by, b - a, bh, 2.5);
        c.fill();
        c.globalAlpha = 1;
        if (r.st === 1) {
          const dn = Math.max(a, Math.min(b, Number.isFinite(m.dd) ? X(m.dd) : a + ((b - a) * r.pct) / 100));
          c.fillStyle = "#0fb5a0";
          c.beginPath();
          c.roundRect(a, by, Math.max(2, dn - a), bh, 2.5);
          c.fill();
          c.strokeStyle = col;
          c.lineWidth = 1;
          c.strokeRect(a + 0.5, by + 0.5, b - a - 1, bh - 1);
        }
        if (opt.float && r.tf > 0 && r.st !== 2) {
          const e = X(r.f + r.tf * 1.4 * XV_DAY);
          c.fillStyle = "rgba(15,181,160,.45)";
          c.fillRect(b, by + bh / 2 - 1, Math.min(w, e) - b, 2);
        }
      }
      hits.current.push([a - 7, y, Math.max(b, a + 10), y + XV_RH, r]);
      if (opt.labels) {
        c.font = `10.5px ${F}`;
        c.fillStyle = "#534c6e";
        c.fillText(r.name.length > 58 ? r.name.slice(0, 57) + "…" : r.name, r.ms ? X(r.f) + 11 : b + 6, y + 13);
      }
    }
    if (sel) {
      const r = m.by.get(sel);
      if (r) {
        r.preds.forEach((e) => link(e, 1));
        r.succs.forEach((e) => link(e, 1));
      }
    }
    if (Number.isFinite(m.dd)) {
      const u = X(m.dd);
      c.strokeStyle = "#6c3ff0";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(u, XV_HH);
      c.lineTo(u, h);
      c.stroke();
    }
    /* header */
    c.fillStyle = "#140b2e";
    c.fillRect(0, 0, w, XV_HH);
    c.fillStyle = "rgba(255,255,255,.14)";
    c.fillRect(0, 23, w, 1);
    c.font = `600 10.5px ${F}`;
    let last = -99;
    for (const [t, l] of ticks) {
      const u = X(t);
      c.fillStyle = "rgba(255,255,255,.14)";
      c.fillRect(Math.round(u), 24, 1, 22);
      if (u - last > 16) {
        c.fillStyle = "#ccc7dd";
        c.fillText(l, u + 4, 35);
        last = u;
      }
    }
    {
      let d = new Date(Date.UTC(d0.getUTCFullYear(), mo ? 0 : d0.getUTCMonth(), 1));
      c.font = `700 11px ${F}`;
      for (
        ;
        +d < d1;
        d = mo
          ? new Date(Date.UTC(d.getUTCFullYear() + 1, 0, 1))
          : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
      ) {
        const u = X(+d),
          nx = mo ? X(Date.UTC(d.getUTCFullYear() + 1, 0, 1)) : X(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)),
          s = mo
            ? String(d.getUTCFullYear())
            : d.toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              }),
          tw = c.measureText(s).width;
        c.fillStyle = "rgba(255,255,255,.22)";
        c.fillRect(Math.round(u), 0, 1, 24);
        const px = Math.max(u + 6, 6);
        if (px + tw < nx) {
          c.fillStyle = "#fff";
          c.fillText(s, px, 12);
        }
      }
    }
    if (Number.isFinite(m.dd)) {
      const u = X(m.dd);
      if (u > -40 && u < w) {
        c.font = `700 9.5px ${F}`;
        const s = "Data date " + viewerDate(m.dd),
          tw = c.measureText(s).width + 10,
          px = Math.min(Math.max(0, u - tw / 2), w - tw);
        c.fillStyle = "#6c3ff0";
        c.fillRect(px, 27, tw, 16);
        c.fillStyle = "#fff";
        c.fillText(s, px + 5, 35.5);
      }
    }
  });
  const hit = (e) => {
    const b = ref.current.getBoundingClientRect(),
      px = e.clientX - b.left,
      py = e.clientY - b.top;
    if (py < XV_HH) return null;
    const i = Math.floor((py - XV_HH + top) / XV_RH);
    return rows[i] || null;
  };
  return (
    <canvas
      ref={ref}
      style={{
        width: w,
        height: h,
        position: "sticky",
        top: 0,
        left: 0,
        display: "block",
      }}
      onClick={(e) => {
        const R = hit(e);
        R && R.r && onPick(R.r.id);
      }}
      role="img"
      aria-label="Gantt chart of the programme"
    />
  );
}
function LogicTrace({ m, id, onGo, crit }) {
  const [dep, setDep] = React.useState(2),
    r = m.by.get(id);
  const cols = React.useMemo(() => {
    const seen = new Set([id]),
      out = [[r]],
      up = [],
      dn = [];
    let cur = [r];
    for (let k = 0; k < dep; k++) {
      const n = [];
      for (const q of cur)
        for (const e of [...q.preds].sort((a, b) => b.drv - a.drv))
          if (!seen.has(e.p.id) && n.length < 9) {
            seen.add(e.p.id);
            n.push(e.p);
          }
      if (!n.length) break;
      up.unshift(n);
      cur = n;
    }
    cur = [r];
    for (let k = 0; k < dep; k++) {
      const n = [];
      for (const q of cur)
        for (const e of [...q.succs].sort((a, b) => b.drv - a.drv))
          if (!seen.has(e.q.id) && n.length < 9) {
            seen.add(e.q.id);
            n.push(e.q);
          }
      if (!n.length) break;
      dn.push(n);
      cur = n;
    }
    return [...up, ...out, ...dn];
  }, [id, dep, m]);
  const W = 196,
    H = 46,
    GX = 54,
    GY = 10,
    mx = Math.max(...cols.map((c) => c.length)),
    hh = Math.max(150, mx * (H + GY) + 16),
    pos = new Map();
  cols.forEach((c, i) =>
    c.forEach((q, j) => pos.set(q.id, [10 + i * (W + GX), (hh - (c.length * (H + GY) - GY)) / 2 + j * (H + GY)])),
  );
  const es = [];
  for (const c of cols) for (const q of c) for (const e of q.succs) pos.has(e.q.id) && es.push(e);
  return (
    <div className="xv-trace">
      <div className="xv-trace-bar">
        <span>Steps each way</span>
        {[1, 2, 3, 4].map((n) => (
          <button key={n} className={dep === n ? "on" : ""} onClick={() => setDep(n)}>
            {n}
          </button>
        ))}
        <em>Solid = driving · dashed = not driving · red = critical</em>
      </div>
      <div className="xv-trace-sc">
        <svg width={cols.length * (W + GX) + 20} height={hh}>
          {es.map((e, i) => {
            const [x1, y1] = pos.get(e.p.id),
              [x2, y2] = pos.get(e.q.id),
              hot = e.drv && e.p.tf != null && e.p.tf <= crit && e.q.tf != null && e.q.tf <= crit,
              a = x1 + W,
              b = x2;
            return (
              <g key={i}>
                <path
                  d={`M${a} ${y1 + H / 2} C ${a + 26} ${y1 + H / 2}, ${b - 26} ${y2 + H / 2}, ${b} ${y2 + H / 2}`}
                  fill="none"
                  stroke={hot ? "#cf3d3d" : e.drv ? "#3d3170" : "#b0abc3"}
                  strokeWidth={e.drv ? 1.7 : 1.1}
                  strokeDasharray={e.drv ? "" : "4 3"}
                />
                <text x={(a + b) / 2} y={(y1 + y2) / 2 + H / 2 - 5} textAnchor="middle" className="xv-tl">
                  {e.type}
                  {xvLag(e, e.q.h)}
                </text>
              </g>
            );
          })}
          {[...pos].map(([k, [x, y]]) => {
            const q = m.by.get(k),
              cr = q.st !== 2 && q.tf != null && q.tf <= crit;
            return (
              <g
                key={k}
                transform={`translate(${x},${y})`}
                style={{
                  cursor: "pointer",
                }}
                onClick={() => onGo(k)}
              >
                <rect
                  width={W}
                  height={H}
                  rx="6"
                  fill={k === id ? "#eee9fc" : "#fff"}
                  stroke={k === id ? "#6c3ff0" : cr ? "#cf3d3d" : "#cecadc"}
                  strokeWidth={k === id ? 2 : 1.2}
                />
                <title>{q.name}</title>
                <text x="8" y="15" className="xv-ti">
                  {q.id}
                </text>
                <text x={W - 8} y="15" textAnchor="end" className="xv-tf">
                  {q.st === 2 ? "done" : q.tf == null ? "" : `TF ${Math.round(q.tf * 10) / 10}d`}
                </text>
                <text x="8" y="29" className="xv-tn">
                  {q.name.length > 34 ? q.name.slice(0, 33) + "…" : q.name}
                </text>
                <text x="8" y="41" className="xv-td">
                  {viewerDate(q.s)} → {viewerDate(q.f)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
function XvRel({ list, side, onGo }) {
  return (
    <div className="xv-rel">
      <h4>
        {side === "p" ? "Predecessors" : "Successors"} <b>{list.length}</b>
      </h4>
      <table>
        <thead>
          <tr>
            <th></th>
            <th>Activity ID</th>
            <th>Name</th>
            <th>Link</th>
            <th>{side === "p" ? "Finish" : "Start"}</th>
            <th>Float</th>
          </tr>
        </thead>
        <tbody>
          {list.map((e, i) => {
            const q = side === "p" ? e.p : e.q;
            return (
              <tr key={i} onClick={() => onGo(q.id)} title="Go to this activity">
                <td>{e.drv ? <i className="xv-drv">driving</i> : ""}</td>
                <td>{q.id}</td>
                <td>{q.name}</td>
                <td>
                  {e.type}
                  {xvLag(e, side === "p" ? e.q.h : q.h)}
                </td>
                <td>
                  {viewerDate(side === "p" ? q.f : q.s)}
                  {(side === "p" ? q.st === 2 : q.st > 0) ? " A" : ""}
                </td>
                <td>{q.st === 2 ? "—" : q.tf == null ? "" : Math.round(q.tf * 10) / 10 + "d"}</td>
              </tr>
            );
          })}
          {!list.length && (
            <tr className="none">
              <td colSpan="6">
                {side === "p"
                  ? "No predecessor: starts at the data date unless constrained"
                  : "No successor: nothing depends on this activity"}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function ViewerDetails({ m, sch, id, tab, setTab, onGo, onClose, crit }) {
  const r = m.by.get(id);
  if (!r) return null;
  const a = r.a;
  const asg = (sch.assignments || []).filter((q) => q.activityId === id),
    codes = Object.entries(a.codes || {}).filter(([k]) => !/^(MPX\.|MSP )/.test(k));
  const T = [
    ["gen", "General"],
    ["rel", `Relationships ${r.preds.length} / ${r.succs.length}`],
    ["trace", "Trace logic"],
    ["codes", `Codes ${codes.length}`],
    ["res", `Resources ${asg.length}`],
    ["notes", "Notes"],
  ];
  const KV = ({ l, children }) => (
    <div className="xv-kv">
      <span>{l}</span>
      <b>{children}</b>
    </div>
  );
  return (
    <section className="xv-detail">
      <div className="xv-dh">
        <strong>{r.id}</strong>
        <span title={r.name}>{r.name}</span>
        <nav>
          {T.map(([k, l]) => (
            <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </nav>
        <button className="xv-x" onClick={onClose} aria-label="Close details">
          ×
        </button>
      </div>
      <div className="xv-db">
        {tab === "gen" && (
          <div className="xv-kvs">
            <KV l="Status">
              {["Not started", "In progress", "Complete"][r.st]} · {Math.round(r.pct * 10) / 10}%
            </KV>
            <KV l="Type">{r.type}</KV>
            <KV l="Start">
              {viewerDate(r.s)}
              {r.st ? " A" : ""}
            </KV>
            <KV l="Finish">
              {viewerDate(r.f)}
              {r.st === 2 ? " A" : ""}
            </KV>
            <KV l="Original duration">{Math.round(r.od * 10) / 10} d</KV>
            <KV l="Remaining duration">{Math.round(r.rd * 10) / 10} d</KV>
            <KV l="Total float">
              {r.tf == null ? "—" : `${Math.round(r.tf * 10) / 10} d`}
              {r.tf != null && r.tf <= crit && r.st !== 2 ? " · critical" : ""}
            </KV>
            <KV l="Free float">{r.ff == null ? "—" : `${Math.round(r.ff * 10) / 10} d`}</KV>
            <KV l="Early dates">
              {viewerDate(parseDateTime(a.earlyStart || ""))} → {viewerDate(parseDateTime(a.earlyFinish || ""))}
            </KV>
            <KV l="Late dates">
              {viewerDate(parseDateTime(a.lateStart || ""))} → {viewerDate(parseDateTime(a.lateFinish || ""))}
            </KV>
            <KV l="Constraint">
              {r.cstr || "None"}
              {a.secondaryConstraintType && constraintCode(a.secondaryConstraintType)
                ? ` · ${constraintLabel(a.secondaryConstraintType)} ${viewerDate(parseDateTime(a.secondaryConstraintDate || ""))}`
                : ""}
            </KV>
            <KV l="Calendar">
              {r.cal} · {r.h} h/day
            </KV>
            {Number.isFinite(r.bf) && (
              <KV l="Baseline">
                {viewerDate(r.bs)} → {viewerDate(r.bf)} · {r.var > 0 ? "+" : ""}
                {r.var} d
              </KV>
            )}
            <KV l="WBS">
              {m
                .pathOf(a.wbsId)
                .map((w) => w.name)
                .join(" › ") || "—"}
            </KV>
          </div>
        )}
        {tab === "rel" && (
          <div className="xv-rels">
            <XvRel list={r.preds} side="p" onGo={onGo} />
            <XvRel list={r.succs} side="s" onGo={onGo} />
          </div>
        )}
        {tab === "trace" && <LogicTrace m={m} id={id} onGo={onGo} crit={crit} />}
        {tab === "codes" &&
          (codes.length ? (
            <div className="xv-kvs">
              {codes.map(([k, v]) => (
                <KV key={k} l={k}>
                  {String(v)}
                </KV>
              ))}
            </div>
          ) : (
            <p className="xv-none">No codes or user fields on this activity.</p>
          ))}
        {tab === "res" &&
          (asg.length ? (
            <div className="xv-rel">
              <table>
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>Type</th>
                    <th>Planned</th>
                    <th>Actual</th>
                    <th>Remaining</th>
                    <th>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {asg.map((q, i) => {
                    const R = sch.resources.find((z) => z.id === q.resourceId);
                    return (
                      <tr key={i} className="none">
                        <td>{R?.name || q.resourceId}</td>
                        <td>{R?.type}</td>
                        <td>{Math.round(q.plannedHours || 0).toLocaleString("en-GB")}</td>
                        <td>{Math.round(q.actualHours || 0).toLocaleString("en-GB")}</td>
                        <td>{Math.round(q.remainingHours || 0).toLocaleString("en-GB")}</td>
                        <td>{Math.round(q.plannedCost || 0).toLocaleString("en-GB")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="xv-none">No resources assigned.</p>
          ))}
        {tab === "notes" && (a.notes ? <p className="xv-note">{a.notes}</p> : <p className="xv-none">No notes.</p>)}
      </div>
    </section>
  );
}
function ViewerMain({ sch, file, onOpen }) {
  const [base, setBase] = React.useState(null),
    [err, setErr] = React.useState(""),
    [busy, setBusy] = React.useState("");
  const m = React.useMemo(() => viewerModel(sch, base?.sch), [sch, base]);
  const [q, setQ] = React.useState(""),
    [show, setShow] = React.useState("all"),
    [group, setGroup] = React.useState("wbs"),
    [crit, setCrit] = React.useState(0),
    [sort, setSort] = React.useState(["file", 1]);
  const [shut, setShut] = React.useState(() => new Set()),
    [cols, setCols] = React.useState(() =>
      XV_COLS.map((c) => ({
        ...c,
      })),
    ),
    [sel, setSel] = React.useState(null),
    [tab, setTab] = React.useState("rel"),
    [only, setOnly] = React.useState(null);
  const [opt, setOpt] = React.useState({
      links: "sel",
      labels: true,
      base: true,
      float: false,
    }),
    [zi, setZi] = React.useState(3),
    [split, setSplit] = React.useState(0.58),
    [paper, setPaper] = React.useState("a3"),
    [mode, setMode] = React.useState("both");
  const dq = React.useDeferredValue(q);
  const { rows, n, bands } = React.useMemo(
    () =>
      viewerRows(m, {
        q: dq,
        show,
        group,
        crit,
        sort: sort[0],
        dir: sort[1],
        shut,
        only,
      }),
    [m, dq, show, group, crit, sort, shut, only],
  );
  const box = React.useRef(null),
    L = React.useRef(null),
    R = React.useRef(null),
    [sz, setSz] = React.useState({
      w: 1100,
      h: 560,
    }),
    [top, setTop] = React.useState(0),
    [x, setX] = React.useState(0);
  React.useEffect(() => {
    const e = box.current;
    if (!e) return;
    const f = () =>
      setSz({
        w: e.clientWidth,
        h: e.clientHeight,
      });
    const o = new ResizeObserver(f);
    o.observe(e);
    f();
    return () => o.disconnect();
  }, []);
  const ppd = XV_ZOOM[zi],
    t0 = m.min - 12 * XV_DAY,
    span = Math.max(1, (m.max - t0) / XV_DAY + 40) * ppd + (opt.labels ? 320 : 40);
  const lw =
      mode === "gantt" ? 0 : mode === "table" ? sz.w : Math.round(Math.max(220, Math.min(sz.w - 220, sz.w * split))),
    gw2 = sz.w - lw,
    vis = cols.filter((c) => c.on),
    tw = vis.reduce((a, c) => a + c.w, 0),
    vh = rows.length * XV_RH + XV_HH + 14;
  const sync = (from) => (e) => {
    const v = e.currentTarget.scrollTop;
    const o = from === "l" ? R.current : L.current;
    if (o && Math.abs(o.scrollTop - v) > 0.5) o.scrollTop = v;
    setTop(v);
    if (from === "r") setX(e.currentTarget.scrollLeft);
  };
  const scrollTo = (id, rs) => {
    const i = (rs || rows).findIndex((r) => r.r && r.r.id === id);
    if (i < 0) return false;
    const e = R.current || L.current,
      y = i * XV_RH;
    if (e && (y < e.scrollTop + 10 || y > e.scrollTop + sz.h - XV_HH - 60))
      e.scrollTop = Math.max(0, y - (sz.h - XV_HH) / 2);
    const r = m.by.get(id);
    if (R.current && Number.isFinite(r.s)) {
      const u = ((r.s - t0) / XV_DAY) * ppd;
      if (u < R.current.scrollLeft + 10 || u > R.current.scrollLeft + gw2 - 90)
        R.current.scrollLeft = Math.max(0, u - gw2 / 4);
    }
    return true;
  };
  const pend = React.useRef(null);
  const go = (id) => {
    setSel(id);
    if (!scrollTo(id)) {
      setQ("");
      setShow("all");
      setOnly(null);
      setShut(new Set());
      pend.current = id;
    }
  };
  React.useEffect(() => {
    if (pend.current && scrollTo(pend.current)) pend.current = null;
  }, [rows]);
  const fit = () => {
    const w = Math.max(200, gw2 - (opt.labels ? 240 : 40)),
      d = (m.max - m.min) / XV_DAY + 20;
    let i = 0;
    XV_ZOOM.forEach((z, k) => {
      if (d * z <= w) i = k;
    });
    setZi(i);
    requestAnimationFrame(() => R.current && (R.current.scrollLeft = 0));
  };
  const toDD = () => {
    const e = R.current;
    e && Number.isFinite(m.dd) && (e.scrollLeft = Math.max(0, ((m.dd - t0) / XV_DAY) * ppd - gw2 / 5));
  };
  React.useEffect(() => {
    const k = setTimeout(fit, 60);
    return () => clearTimeout(k);
  }, [m]);
  const zoom = (d) => {
    const e = R.current,
      c = e ? (e.scrollLeft + gw2 / 2) / ppd : 0,
      k = Math.max(0, Math.min(XV_ZOOM.length - 1, zi + d));
    setZi(k);
    requestAnimationFrame(() => e && (e.scrollLeft = c * XV_ZOOM[k] - gw2 / 2));
  };
  const drag = (fn) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const s = e.clientX,
      mv = (z) => fn(z.clientX - s),
      up = () => {
        window.removeEventListener("pointermove", mv);
        window.removeEventListener("pointerup", up);
      };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  const key = (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    let i = rows.findIndex((r) => r.r && r.r.id === sel);
    const d = e.key === "ArrowDown" ? 1 : -1;
    for (i += d; i >= 0 && i < rows.length && !rows[i].r;) i += d;
    rows[i] && rows[i].r && go(rows[i].r.id);
  };
  const lvl = (k) =>
    setShut(
      new Set(
        viewerRows(m, {
          q: dq,
          show,
          group,
          crit,
          sort: "file",
          dir: 1,
          shut: new Set(),
          only,
        })
          .bands.filter((b) => b.lv >= k)
          .map((b) => b.key),
      ),
    );
  const loadBase = async (f) => {
    if (!f) return;
    setBusy("Reading baseline…");
    setErr("");
    try {
      const r = await readScheduleFile(f);
      if (!r.schedule) throw new Error(r.issues[0]?.message || "could not be read");
      const ids = new Set(sch.activities.map((a) => a.id)),
        hit = r.schedule.activities.filter((a) => ids.has(a.id)).length;
      if (!hit) throw new Error("no activity IDs match this programme");
      setBase({
        sch: r.schedule,
        name: f.name,
        hit,
        all: r.schedule.activities.length,
      });
      setOpt((o) => ({
        ...o,
        base: true,
      }));
      setCols((c) =>
        c.map((z) =>
          z.k === "bf" || z.k === "var"
            ? {
                ...z,
                on: 1,
              }
            : z,
        ),
      );
    } catch (z) {
      setErr(`Baseline ${f.name}: ${z.message}`);
    } finally {
      setBusy("");
    }
  };
  const shown = () => {
    const o = viewerRows(m, {
      q: dq,
      show,
      group: "none",
      crit,
      sort: "file",
      dir: 1,
      shut: new Set(),
      only,
    });
    return o.n === m.list.length ? null : new Set(o.rows.map((r) => r.r.id));
  };
  const nm = () => (file?.name || "programme").replace(/\.[^.]+$/, "");
  const pdf = async () => {
    setBusy("Building PDF…");
    await new Promise((z) => setTimeout(z, 30));
    try {
      const sc =
        m.stored && !base
          ? sch
          : {
              ...sch,
              activities: sch.activities.map((a) => {
                const r = m.by.get(a.id);
                return r
                  ? {
                      ...a,
                      totalFloatHours: r.tf == null ? a.totalFloatHours : r.tf * r.h,
                      ...(base && Number.isFinite(r.bf)
                        ? {
                            baselineStart: new Date(r.bs).toISOString().slice(0, 19),
                            baselineFinish: new Date(r.bf).toISOString().slice(0, 19),
                          }
                        : {}),
                    }
                  : a;
              }),
            };
      downloadFile(
        programmePdf(sc, {
          sourceName: file?.name || "",
          preparedBy: preparedByText(),
          paper,
          ids: shown(),
          showBaseline: opt.base,
          includeTable: false,
          floatThresholdHours: crit * 8,
          sortBy: group === "wbs" ? "wbs" : "start",
        }),
        `${nm()}-programme-report.pdf`,
        "application/pdf",
      );
    } catch (z) {
      setErr("PDF export failed: " + z.message);
    } finally {
      setBusy("");
    }
  };
  const txt = (c, r) =>
    ({
      id: r.id,
      name: r.name,
      od: Math.round(r.od * 10) / 10 + "d",
      rd: Math.round(r.rd * 10) / 10 + "d",
      start: viewerDate(r.s) + (r.st ? " A" : ""),
      finish: viewerDate(r.f) + (r.st === 2 ? " A" : ""),
      tf: r.tf == null ? "" : Math.round(r.tf * 10) / 10 + "d",
      ff: r.ff == null ? "" : Math.round(r.ff * 10) / 10 + "d",
      pct: Math.round(r.pct) + "%",
      bs: viewerDate(r.bs),
      bf: viewerDate(r.bf),
      var: r.var == null ? "" : (r.var > 0 ? "+" : "") + r.var + "d",
      type: r.type,
      cstr: r.cstr,
      cal: r.cal,
      ps: `${r.preds.length} / ${r.succs.length}`,
    })[c.k];
  const csv = () => {
    const e = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`,
      o = viewerRows(m, {
        q: dq,
        show,
        group: "none",
        crit,
        sort: sort[0],
        dir: sort[1],
        shut: new Set(),
        only,
      }),
      iso = (v) => (Number.isFinite(v) ? new Date(v).toISOString().slice(0, 16).replace("T", " ") : "");
    const out = [
      [
        "Activity ID",
        "Activity name",
        "WBS path",
        "Type",
        "Status",
        "Start",
        "Finish",
        "Original duration (d)",
        "Remaining duration (d)",
        "Total float (d)",
        "Free float (d)",
        "% complete",
        "Baseline start",
        "Baseline finish",
        "Finish variance (d)",
        "Constraint",
        "Calendar",
        "Predecessors",
        "Successors",
      ],
      ...o.rows.map(({ r }) => [
        r.id,
        r.name,
        m
          .pathOf(r.a.wbsId)
          .map((w) => w.name)
          .join(" > "),
        r.type,
        ["Not started", "In progress", "Complete"][r.st],
        iso(r.s),
        iso(r.f),
        r.od,
        r.rd,
        r.tf,
        r.ff,
        r.pct,
        iso(r.bs),
        iso(r.bf),
        r.var,
        r.cstr,
        r.cal,
        r.preds.map((z) => z.p.id + " " + z.type + xvLag(z, z.q.h)).join("; "),
        r.succs.map((z) => z.q.id + " " + z.type + xvLag(z, z.q.h)).join("; "),
      ]),
    ];
    downloadFile(
      new TextEncoder().encode("\ufeff" + out.map((l) => l.map(e).join(",")).join("\r\n")),
      nm() + "-activities.csv",
      "text/csv",
    );
  };
  const i0 = Math.max(0, Math.floor(top / XV_RH) - 4),
    i1 = Math.min(rows.length, Math.ceil((top + sz.h) / XV_RH) + 4);
  const K = React.useMemo(() => {
    const o = m.list.filter((r) => r.st !== 2),
      z = o.filter((r) => r.tf != null && r.tf <= crit);
    return {
      done: m.list.length - o.length,
      prog: o.filter((r) => r.st === 1).length,
      crit: z.length,
      neg: o.filter((r) => r.tf != null && r.tf < 0).length,
      open: o.filter((r) => !r.succs.length || (!r.preds.length && r.st === 0)).length,
      ms: m.list.filter((r) => r.ms).length,
    };
  }, [m, crit]);
  const Chip = ({ v, l, k, bad }) => (
    <button
      className={`xv-chip ${show === k ? "on" : ""} ${bad && v ? "bad" : ""}`}
      onClick={() => setShow(show === k ? "all" : k)}
    >
      <b>{v.toLocaleString("en-GB")}</b> {l}
    </button>
  );
  return (
    <div className="view-shell xv" onKeyDown={key} tabIndex={-1}>
      <section className="workspace-card xv-card">
        <div className="xv-head">
          <div>
            <h2>{sch.projectName || sch.projectId}</h2>
            <p>
              {file?.name} · data date {viewerDate(m.dd) || "not set"} · {viewerDate(m.min)} to {viewerDate(m.max)} ·
              float {m.stored ? "as stored in the file" : "calculated here (none stored in the file)"}
              {base
                ? ` · baseline ${base.name} (${base.hit.toLocaleString("en-GB")} of ${base.all.toLocaleString("en-GB")} IDs matched)`
                : ""}
            </p>
          </div>
          <div className="xv-act">
            <label className="button secondary small">
              {base ? "Change baseline" : "Compare with baseline"}
              <input
                type="file"
                hidden
                onChange={(e) => {
                  loadBase(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button className="button secondary small" onClick={csv}>
              CSV
            </button>
            <select
              className="small-select"
              value={paper}
              onChange={(e) => setPaper(e.target.value)}
              aria-label="Paper size"
            >
              <option value="a4">A4</option>
              <option value="a3">A3</option>
            </select>
            <button className="button primary small" onClick={pdf} disabled={!!busy}>
              {busy || "Export PDF"}
            </button>
            <button className="button secondary small" onClick={onOpen}>
              Open another
            </button>
          </div>
        </div>
        <div className="xv-chips">
          <span className="xv-n">
            <b>{n.toLocaleString("en-GB")}</b>
            {n !== m.list.length ? ` of ${m.list.length.toLocaleString("en-GB")}` : ""} activities
          </span>
          <Chip v={K.crit} l="critical" k="crit" bad />
          <Chip v={K.prog} l="in progress" k="prog" />
          <Chip v={K.ms} l="milestones" k="ms" />
          <Chip v={K.open} l="open ends" k="noend" bad />
          {K.neg > 0 && (
            <span className="xv-neg">
              <b>{K.neg}</b> with negative float
            </span>
          )}
          {only && (
            <button className="xv-chip on" onClick={() => setOnly(null)}>
              Traced path only ×
            </button>
          )}
        </div>
        <div className="xv-bar">
          <input
            className="xv-q"
            placeholder="Search ID, name or WBS"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <label>
            Show
            <select value={show} onChange={(e) => setShow(e.target.value)}>
              <option value="all">All activities</option>
              <option value="open">Not complete</option>
              <option value="crit">Critical</option>
              <option value="prog">In progress</option>
              <option value="la3">3-week look-ahead</option>
              <option value="la6">6-week look-ahead</option>
              <option value="la13">3-month look-ahead</option>
              <option value="ms">Milestones</option>
              <option value="noend">Open ends</option>
              <option value="cstr">Constrained</option>
            </select>
          </label>
          <label>
            Group
            <select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                setShut(new Set());
              }}
            >
              <option value="wbs">WBS</option>
              <option value="status">Status</option>
              <option value="cal">Calendar</option>
              {m.codes.length > 0 && (
                <optgroup label="Codes and user fields">
                  {m.codes.map((c) => (
                    <option key={c} value={"code:" + c}>
                      {c}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="none">No grouping</option>
            </select>
          </label>
          {group === "wbs" && (
            <span className="xv-lv">
              Level
              {[1, 2, 3, 4].map((k) => (
                <button key={k} onClick={() => lvl(k - 1)}>
                  {k}
                </button>
              ))}
              <button onClick={() => setShut(new Set())}>All</button>
            </span>
          )}
          <label>
            Critical at float ≤<input type="number" value={crit} onChange={(e) => setCrit(+e.target.value || 0)} />d
          </label>
          <label>
            Links
            <select
              value={opt.links}
              onChange={(e) =>
                setOpt({
                  ...opt,
                  links: e.target.value,
                })
              }
            >
              <option value="sel">Selected activity</option>
              <option value="drv">Driving</option>
              <option value="all">All</option>
            </select>
          </label>
          <details className="xv-cols">
            <summary>Columns and bars</summary>
            <div>
              {cols.map((c, i) => (
                <label key={c.k}>
                  <input
                    type="checkbox"
                    checked={!!c.on}
                    disabled={i < 2}
                    onChange={() =>
                      setCols(
                        cols.map((z) =>
                          z.k === c.k
                            ? {
                                ...z,
                                on: z.on ? 0 : 1,
                              }
                            : z,
                        ),
                      )
                    }
                  />
                  {c.l}
                </label>
              ))}
              <hr />
              <label>
                <input
                  type="checkbox"
                  checked={opt.labels}
                  onChange={() =>
                    setOpt({
                      ...opt,
                      labels: !opt.labels,
                    })
                  }
                />
                Bar labels
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={opt.float}
                  onChange={() =>
                    setOpt({
                      ...opt,
                      float: !opt.float,
                    })
                  }
                />
                Float bars
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={opt.base}
                  onChange={() =>
                    setOpt({
                      ...opt,
                      base: !opt.base,
                    })
                  }
                />
                Baseline bars
              </label>
            </div>
          </details>
          <span className="xv-sp" />
          <span className="xv-z">
            <button onClick={() => zoom(-1)} aria-label="Zoom out">
              −
            </button>
            <button onClick={() => zoom(1)} aria-label="Zoom in">
              +
            </button>
            <button onClick={fit}>Fit</button>
            <button onClick={toDD} disabled={!Number.isFinite(m.dd)}>
              Data date
            </button>
          </span>
          <span className="xv-z">
            {[
              ["both", "Both"],
              ["table", "Table"],
              ["gantt", "Gantt"],
            ].map(([k, l]) => (
              <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>
                {l}
              </button>
            ))}
          </span>
        </div>
        {err && (
          <p className="xv-err">
            {err} <button onClick={() => setErr("")}>Dismiss</button>
          </p>
        )}
        <div className="xv-body" ref={box}>
          {lw > 0 && (
            <div
              className="xv-l"
              ref={L}
              style={{
                width: lw,
              }}
              onScroll={sync("l")}
            >
              <div
                style={{
                  width: tw,
                  height: vh,
                  position: "relative",
                }}
              >
                <div
                  className="xv-hr"
                  style={{
                    height: XV_HH,
                  }}
                >
                  {vis.map((c) => (
                    <div
                      key={c.k}
                      style={{
                        width: c.w,
                      }}
                      className={c.r ? "r" : ""}
                      onClick={() => setSort((z) => (z[0] === c.k ? (z[1] === 1 ? [c.k, -1] : ["file", 1]) : [c.k, 1]))}
                    >
                      {c.l}
                      {sort[0] === c.k ? (sort[1] === 1 ? " ▲" : " ▼") : ""}
                      <i
                        onPointerDown={(e) => {
                          const w0 = c.w;
                          drag((d) =>
                            setCols((o) =>
                              o.map((z) =>
                                z.k === c.k
                                  ? {
                                      ...z,
                                      w: Math.max(44, w0 + d),
                                    }
                                  : z,
                              ),
                            ),
                          )(e);
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  ))}
                </div>
                {rows.slice(i0, i1).map((o, k) => {
                  const y = XV_HH + (i0 + k) * XV_RH;
                  if (o.g) {
                    const g = o.g;
                    return (
                      <div
                        key={"g" + g.key}
                        className={`xv-g l${Math.min(3, o.lv)}`}
                        style={{
                          top: y,
                          width: tw,
                        }}
                        onClick={() =>
                          setShut((z) => {
                            const s2 = new Set(z);
                            s2.has(g.key) ? s2.delete(g.key) : s2.add(g.key);
                            return s2;
                          })
                        }
                      >
                        {vis.map((c, ci) => (
                          <div
                            key={c.k}
                            style={{
                              width: c.w,
                              ...(ci === 0
                                ? {
                                    paddingLeft: 6 + o.lv * 12,
                                  }
                                : {}),
                            }}
                            className={c.r ? "r" : ci === 0 ? "gx" : ""}
                          >
                            {ci === 0 ? (
                              <span className="xv-gn">
                                <u>{o.shut ? "+" : "−"}</u>
                                {g.label} <em>{g.n}</em>
                              </span>
                            ) : c.k === "start" ? (
                              viewerDate(g.s)
                            ) : c.k === "finish" ? (
                              viewerDate(g.f)
                            ) : c.k === "tf" && Number.isFinite(g.tf) ? (
                              Math.round(g.tf * 10) / 10 + "d"
                            ) : c.k === "pct" && g.w ? (
                              Math.round((100 * g.d) / g.w) + "%"
                            ) : c.k === "bf" && Number.isFinite(g.bf) ? (
                              viewerDate(g.bf)
                            ) : c.k === "var" && Number.isFinite(g.bf) ? (
                              Math.round((g.f - g.bf) / XV_DAY) + "d"
                            ) : (
                              ""
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  }
                  const r = o.r,
                    cr = r.st !== 2 && r.tf != null && r.tf <= crit;
                  return (
                    <div
                      key={r.id}
                      className={`xv-r ${sel === r.id ? "sel" : ""} ${r.inact ? "in" : ""}`}
                      style={{
                        top: y,
                        width: tw,
                      }}
                      onClick={() => setSel(r.id)}
                      onDoubleClick={() => go(r.id)}
                    >
                      {vis.map((c, ci) => (
                        <div
                          key={c.k}
                          title={c.k === "name" || c.k === "cstr" ? txt(c, r) : undefined}
                          style={{
                            width: c.w,
                            ...(ci === 0
                              ? {
                                  paddingLeft: 10 + o.lv * 12,
                                }
                              : {}),
                          }}
                          className={`${c.r ? "r" : ""} ${(c.k === "tf" && cr) || (c.k === "var" && r.var > 0) ? "cr" : ""}`}
                        >
                          {c.k === "name" && r.ms ? "◆ " : ""}
                          {txt(c, r)}
                        </div>
                      ))}
                    </div>
                  );
                })}
                {!rows.length && (
                  <p
                    className="xv-none"
                    style={{
                      position: "absolute",
                      top: 60,
                      left: 12,
                    }}
                  >
                    Nothing matches these filters.
                  </p>
                )}
              </div>
            </div>
          )}
          {mode === "both" && (
            <div
              className="xv-sb"
              style={{
                left: lw - 3,
              }}
              onPointerDown={(e) => {
                const s0 = lw;
                drag((d) => setSplit(Math.max(0.15, Math.min(0.85, (s0 + d) / sz.w))))(e);
              }}
            />
          )}
          {gw2 > 0 && (
            <div
              className="xv-rr"
              ref={R}
              style={{
                width: gw2,
              }}
              onScroll={sync("r")}
              onWheel={(e) => {
                if (e.ctrlKey) {
                  e.preventDefault();
                  zoom(e.deltaY < 0 ? 1 : -1);
                }
              }}
            >
              <div
                style={{
                  width: Math.max(span, gw2 - 16),
                  height: vh,
                  position: "relative",
                }}
              >
                <ViewerGantt
                  m={m}
                  rows={rows}
                  top={top}
                  h={sz.h - 12}
                  w={gw2 - 12}
                  x={x}
                  ppd={ppd}
                  t0={t0}
                  opt={{
                    ...opt,
                    crit,
                  }}
                  sel={sel}
                  onPick={setSel}
                />
              </div>
            </div>
          )}
        </div>
        <div className="xv-leg">
          <i className="a" />
          Remaining
          <i className="b" />
          Critical
          <i className="c" />
          Done
          <i className="d" />
          Baseline
          <i className="e" />
          Data date
          <span>Click a row for its logic · double-click to jump to its bar · Ctrl + wheel to zoom · ↑ ↓ to move</span>
        </div>
        {sel && (
          <ViewerDetails
            m={m}
            sch={sch}
            id={sel}
            tab={tab}
            setTab={setTab}
            onGo={go}
            onClose={() => setSel(null)}
            crit={crit}
          />
        )}
      </section>
    </div>
  );
}
function ViewerView() {
  const act = useActiveSchedule(),
    [cur, setCur] = React.useState(null),
    [err, setErr] = React.useState(""),
    [busy, setBusy] = React.useState(false);
  const open = async (l) => {
    const f = l[0];
    if (!f) return;
    setBusy(true);
    setErr("");
    try {
      const r = await readScheduleFile(f);
      if (!r.schedule) throw new Error(r.issues[0]?.message || "Schedule could not be read");
      setCur({
        file: f,
        sch: r.schedule,
      });
      setActiveSchedule(f, r);
    } catch (z) {
      setErr(z.message || String(z));
    } finally {
      setBusy(false);
    }
  };
  if (cur)
    return (
      <ViewerMain
        key={cur.file.name + cur.file.lastModified}
        sch={cur.sch}
        file={cur.file}
        onOpen={() => setCur(null)}
      />
    );
  return (
    <div className="view-shell">
      <div className="view-intro">
        <p>
          Read any programme as one aligned table and Gantt, grouped by WBS or any activity code. Click an activity to
          see and follow its logic. Compare with a baseline file, then export what you see.
        </p>
      </div>
      <section className="workspace-card landing-card">
        <div className="card-heading">
          <div>
            <span className="step-kicker">SCHEDULE VIEWER</span>
            <h2>Open a programme</h2>
          </div>
          {act && (
            <button
              className="button secondary small"
              onClick={() =>
                setCur({
                  file: act.file,
                  sch: act.analysis.schedule,
                })
              }
            >
              Use {act.file.name}
            </button>
          )}
        </div>
        {React.createElement(FileDrop, {
          onFiles: open,
        })}
        {busy && <p className="engine-line">Reading…</p>}
        {err && <p className="xv-err">{err}</p>}
      </section>
    </div>
  );
}
export { viewerDate, ViewerView };
