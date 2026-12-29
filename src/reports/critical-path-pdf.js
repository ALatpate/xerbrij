import { Xf, k0 } from "../engine/graph.js";
import { PDF_COLOURS, PdfReport, Pf, formatDate } from "./pdf.js";
import { programmeName, revisionOf } from "../core/names.js";
import { chartToPdf } from "../ui/report-charts.jsx";
import { formatNumber } from "../core/format.js";
import { rankedBars } from "../views/DecisionsView.jsx";
function drawPdfGantt(t, e, n) {
  const i = n.labelW ?? 84,
    o = n.columns || [],
    r = o.reduce((T, I) => T + I.w, 0),
    c = t.m.l + i + r,
    d = t.innerW - i - r,
    u = e.filter((T) => !T.band && Number.isFinite(T.start) && Number.isFinite(T.finish)),
    f = (T, I) => (T != null && Number.isFinite(T) ? T : I),
    A =
      n.t0 ??
      (u.length ? Math.min(...u.map((T) => Math.min(T.start, f(T.baselineStart, T.start)))) - 7 * Pf : Date.now()),
    p =
      n.t1 ??
      (u.length
        ? Math.max(...u.map((T) => Math.max(T.finish, f(T.baselineFinish, T.finish)))) + 7 * Pf
        : Date.now() + 30 * Pf),
    g = Math.max(Pf, p - A),
    m = (T) => c + ((T - A) / g) * d,
    w = 5.8,
    v = 5.8,
    y = 2.6;
  t.font("normal", w, PDF_COLOURS.ink);
  const x = e.map((T) => {
      const I = (T.level || 0) * 2.2,
        M = i - 3 - I;
      if (T.band) {
        const re = t.doc.splitTextToSize(T.name, M);
        return {
          r: T,
          lines: re.slice(0, 2),
          indent: I,
          h: 4.6,
        };
      }
      const z = `${T.id}${T.tag ? "  " + T.tag : ""}`,
        U = t.doc.splitTextToSize(T.name, M).slice(0, 3),
        O = [z, ...U];
      return {
        r: T,
        lines: O,
        indent: I,
        h: Math.max(4.2, O.length * y + 1.2),
      };
    }),
    k = (T, I) => {
      const M = new Date(A);
      (M.setUTCDate(1), M.setUTCHours(0, 0, 0, 0));
      const z = Math.round(g / (30 * Pf)),
        U = z > 60 ? 6 : z > 30 ? 3 : z > 14 ? 2 : 1;
      let O = 0;
      for (; +M < p;) {
        const re = m(+M);
        (re >= c &&
          re <= c + d &&
          (t.doc.setDrawColor(...PDF_COLOURS.line),
          t.doc.setLineWidth(M.getUTCMonth() === 0 ? 0.35 : 0.2),
          t.doc.line(re, T - 2, re, T + I),
          O % U === 0 &&
            (t.font("normal", 5.4, PDF_COLOURS.muted),
            t.doc.text(
              M.toLocaleDateString("en-GB", {
                month: "short",
                year: "2-digit",
                timeZone: "UTC",
              }),
              re + 0.6,
              T - 3,
            ))),
          M.setUTCMonth(M.getUTCMonth() + 1),
          O++);
      }
      if (n.dataDate && Number.isFinite(n.dataDate)) {
        const re = m(n.dataDate);
        re >= c &&
          re <= c + d &&
          (t.doc.setDrawColor(15, 118, 110),
          t.doc.setLineWidth(0.4),
          t.doc.setLineDashPattern([1.2, 1], 0),
          t.doc.line(re, T - 2, re, T + I),
          t.doc.setLineDashPattern([], 0),
          t.font("bold", 5, [15, 118, 110]),
          t.doc.text("Data date", re + 0.8, T + I + 2.6));
      }
    },
    j = (T) => {
      (t.font("bold", 5.6, PDF_COLOURS.muted), t.doc.text("Activity", t.m.l + 1, T - 3));
      let I = t.m.l + i;
      for (const M of o)
        (t.doc.text(M.label, M.align === "right" ? I + M.w - 1 : I + 1, T - 3, {
          align: M.align === "right" ? "right" : "left",
        }),
          (I += M.w));
      (t.doc.setDrawColor(...PDF_COLOURS.line),
        t.doc.setLineWidth(0.3),
        t.doc.line(t.m.l, T - 1.6, t.W - t.m.r, T - 1.6));
    };
  let S = 0,
    N = 0;
  const D = n.legend?.length || n.note ? 7 : 0;
  for (; N < x.length;) {
    ((S > 0 || n.firstPageHeading !== false) && S > 0 && t.newPage(), S++);
    const T = t.bottom - 6 - D,
      I =
        S === 1 && n.firstPageHeading !== false
          ? (t.h2(n.title, n.subtitle, 10), t.y + 6)
          : (t.font("bold", 9, PDF_COLOURS.ink),
            t.doc.text(`${n.title} (continued)`, t.m.l, t.y + 3),
            (t.y += 8),
            t.y + 4);
    let M = I,
      z = N;
    for (; z < x.length && M + x[z].h <= T;) ((M += x[z].h), z++);
    z === N && (z = N + 1);
    const U = x.slice(N, z).reduce((oe, ie) => oe + ie.h, 0);
    (j(I), k(I, U));
    let O = I,
      re = 0;
    for (let oe = N; oe < z; oe++) {
      const ie = x[oe],
        J = ie.r,
        P = O,
        Y = O + ie.h / 2;
      if (J.band) {
        (t.doc.setFillColor(238, 242, 247),
          t.doc.rect(t.m.l, P + 0.3, t.innerW, ie.h - 0.6, "F"),
          t.font("bold", 6, PDF_COLOURS.ink),
          t.doc.text(ie.lines[0] || J.name, t.m.l + 1.2 + ie.indent, Y + 1.1),
          (O += ie.h));
        continue;
      }
      re++ % 2 === 1 && (t.doc.setFillColor(249, 250, 252), t.doc.rect(t.m.l, P + 0.2, t.innerW, ie.h - 0.4, "F"));
      const W = J.colour || (J.critical ? PDF_COLOURS.critical : PDF_COLOURS.navy2);
      (t.doc.setFillColor(...W), t.doc.rect(t.m.l + ie.indent, P + 0.8, 1, ie.h - 1.6, "F"));
      let L = P + 2.6;
      (t.font("bold", v, PDF_COLOURS.ink),
        t.doc.text(ie.lines[0], t.m.l + 2.2 + ie.indent, L),
        (L += y),
        t.font("normal", w, PDF_COLOURS.ink));
      for (const _ of ie.lines.slice(1)) (t.doc.text(_, t.m.l + 2.2 + ie.indent, L), (L += y));
      let V = t.m.l + i;
      if (
        (t.font("normal", 5.6, PDF_COLOURS.ink),
        o.forEach((_, q) => {
          const $ = J.cols?.[q] ?? "";
          (t.doc.text($, _.align === "right" ? V + _.w - 1 : V + 1, P + 2.6, {
            align: _.align === "right" ? "right" : "left",
          }),
            (V += _.w));
        }),
        Number.isFinite(J.start) && Number.isFinite(J.finish) && Number.isFinite(A) && Number.isFinite(g))
      ) {
        const _ = Math.max(c, m(J.start)),
          q = Math.min(c + d, Math.max(m(J.finish), m(J.start) + 0.8)),
          $ = Math.min(2.8, ie.h - 1.6),
          ee = P + 1 + (ie.h - 1.6 - $) / 2 + $ / 2;
        if (
          J.baselineStart != null &&
          J.baselineFinish != null &&
          Number.isFinite(J.baselineStart) &&
          Number.isFinite(J.baselineFinish)
        ) {
          const G = Math.max(c, m(J.baselineStart)),
            Z = Math.min(c + d, m(J.baselineFinish));
          (t.doc.setFillColor(203, 213, 225), t.doc.rect(G, ee + $ / 2 + 0.2, Math.max(0.6, Z - G), 0.9, "F"));
        }
        J.milestone
          ? (t.doc.setFillColor(...W),
            t.doc.triangle(_, ee - 1.8, _ + 1.8, ee, _, ee + 1.8, "F"),
            t.doc.triangle(_, ee - 1.8, _ - 1.8, ee, _, ee + 1.8, "F"))
          : (t.doc.setFillColor(...W),
            t.doc.rect(_, ee - $ / 2, q - _, $, "F"),
            J.pct &&
              J.pct > 0 &&
              (t.doc.setFillColor(10, 26, 47), t.doc.rect(_, ee - $ / 2, (q - _) * Math.min(1, J.pct / 100), $, "F")));
        const te =
          n.nameOnBar === false
            ? ""
            : n.datesOnBar
              ? `${J.name} · ${formatDate(J.start)} » ${formatDate(J.finish)}`
              : J.name;
        if (te) {
          t.font("normal", 5.2, PDF_COLOURS.ink);
          const G = t.doc.getTextWidth(te),
            Z = c + d - (J.milestone ? _ + 2.2 : q + 1.5),
            le = (J.milestone ? _ - 2.2 : _ - 1.5) - c;
          if (G <= Z) t.doc.text(te, J.milestone ? _ + 2.2 : q + 1.5, ee + 1);
          else if (G <= le)
            t.doc.text(te, J.milestone ? _ - 2.2 : _ - 1.5, ee + 1, {
              align: "right",
            });
          else {
            const ae = (t.doc.splitTextToSize(te, Math.max(Z, le) - 1)[0] || "").replace(/\s+\S*$/, "") + "…";
            Z >= le
              ? t.doc.text(ae, J.milestone ? _ + 2.2 : q + 1.5, ee + 1)
              : t.doc.text(ae, J.milestone ? _ - 2.2 : _ - 1.5, ee + 1, {
                  align: "right",
                });
          }
        }
      }
      O += ie.h;
    }
    if (
      (t.doc.setDrawColor(...PDF_COLOURS.line),
      t.doc.setLineWidth(0.2),
      t.doc.line(t.m.l, O + 0.5, t.W - t.m.r, O + 0.5),
      t.font("normal", 5.6, PDF_COLOURS.muted),
      t.doc.text(`Rows ${N + 1}–${z} of ${x.length}`, t.W - t.m.r, t.bottom - 3.5, {
        align: "right",
      }),
      n.legend?.length)
    ) {
      let oe = t.m.l;
      const ie = t.bottom - 3.5;
      for (const J of n.legend)
        (t.doc.setFillColor(...J.colour),
          J.kind === "milestone"
            ? (t.doc.triangle(oe + 1.6, ie - 2.6, oe + 3.2, ie - 1, oe + 1.6, ie + 0.6, "F"),
              t.doc.triangle(oe + 1.6, ie - 2.6, oe, ie - 1, oe + 1.6, ie + 0.6, "F"))
            : J.kind === "line"
              ? (t.doc.setDrawColor(...J.colour),
                t.doc.setLineDashPattern([1.2, 1], 0),
                t.doc.line(oe + 1.6, ie - 3, oe + 1.6, ie + 0.6),
                t.doc.setLineDashPattern([], 0))
              : J.kind === "baseline"
                ? t.doc.rect(oe, ie - 1.4, 4, 0.9, "F")
                : t.doc.rect(oe, ie - 2.4, 4, 2.6, "F"),
          t.font("normal", 5.6, PDF_COLOURS.muted),
          t.doc.text(J.label, oe + 5, ie),
          (oe += t.doc.getTextWidth(J.label) + 9));
      n.note && t.doc.text(n.note, oe + 2, ie);
    } else n.note && t.doc.text(n.note, t.m.l, t.bottom - 3.5);
    ((N = z), (t.y = O + 4));
  }
  return S;
}
const Iu = ["#6c3ff0", "#c27803", "#0a94a8", "#db2777", "#3f9b35", "#475569", "#2b87c8", "#a16207"],
  Xg = ["#8b5cff", "#d97706", "#0ea5b7", "#ec4899", "#4caf43", "#64748b", "#3b9be0", "#b7791f"],
  wN = (t) => [parseInt(t.slice(1, 3), 16), parseInt(t.slice(3, 5), 16), parseInt(t.slice(5, 7), 16)],
  Pl = (t) => (Number.isFinite(t) ? `${Math.round((t / 8) * 10) / 10} d` : "—"),
  aw = {
    driving: "Longest / driving path",
    total_float: "Multiple float paths — total float",
    free_float: "Multiple float paths — free float",
  };
function criticalPathPdf(t) {
  const { schedule: e, result: n } = t,
    i = n.paths.filter((u) => t.selected.includes(u.rank)),
    o = new Map(e.activities.map((u) => [u.id, u])),
    r = new PdfReport({
      title: "Critical path analysis",
      subtitle: `${e.projectName || e.projectId} · data date ${formatDate(n.dataDate)} · endpoint ${n.endpointName} · ${aw[t.method]} · ${t.basis === "recalculated" ? "recalculated by Xerbrij" : "imported dates"}`,
      project: e.projectName || e.projectId,
      fileName: t.sourceName,
      preparedBy: t.preparedBy,
      format: t.paper,
    }),
    c = (u) => wN(Iu[(u - 1) % 8]);
  const cvB = programmeName(String(t.sourceName).replace(/\.[^.]+$/, "")),
    cvR = revisionOf(String(t.sourceName).replace(/\.[^.]+$/, "")),
    cvM = n.metrics[n.endpointId],
    cvA = new Map(e.activities.map((a) => [a.id, a])),
    cvL = (i[0]?.ids || [])
      .map((q) => cvA.get(q))
      .filter((a) => a && !a.milestone && !(a.percentComplete >= 100))
      .sort((a, b) => b.durationHours - a.durationHours)
      .slice(0, 10),
    cvH = (a) => e.calendars.find((q) => q.id === a.calendarId)?.hoursPerDay || 8;
  (r.cover(
    cvB,
    `Critical path to ${n.endpointName}${cvR ? " · revision " + cvR : ""}`,
    [
      ["Data date", formatDate(n.dataDate)],
      ["Finish", cvM && Number.isFinite(cvM.ef) ? formatDate(cvM.ef) : "Not set"],
      ["Paths in this report", `${i.length} of ${n.paths.length}`],
      ["Report date", formatDate(Date.now())],
    ],
    {
      v: String(n.critical.length),
      l: "activities are critical to this date",
    },
  ),
    r.h2("Summary"),
    r.lines([
      {
        text: `The driving path has ${i[0].ids.length} activities`,
        sub: `It starts at ${cvA.get(i[0].ids[0])?.name || i[0].ids[0]} and ends at ${n.endpointName}.`,
        tone: "neutral",
      },
      {
        text: `${n.nearCritical.length} more activities are close behind`,
        sub: `They have ${Pl(t.threshold)} of float or less, so a short delay makes them critical.`,
        tone: n.nearCritical.length ? "warn" : "good",
      },
      ...(cvL[0]
        ? [
            {
              text: `The longest task on the path is ${cvL[0].name}`,
              sub: `${formatNumber(cvL[0].durationHours / cvH(cvL[0]))} working days. Shortening the longest tasks is usually the quickest way to recover time.`,
              tone: "neutral",
            },
          ]
        : []),
    ]),
    cvL.length > 2 &&
      (r.h2("Longest tasks on the driving path", "Working days.", 50),
      chartToPdf(r, rankedBars, {
        rows: cvL.map((a) => ({
          l: a.name,
          v: a.durationHours / cvH(a),
          t: `${formatNumber(a.durationHours / cvH(a))} days`,
        })),
      })),
    r.h2("Paths in this report", "", 24),
    r.table(
      ["Path", "Float", "Activities", "Starts from", "Joins", "First » last activity"],
      i.map((u) => [
        u.label,
        Pl(u.floatHours),
        String(u.ids.length),
        u.origin,
        u.joins || "—",
        `${u.ids[0]} » ${u.ids[u.ids.length - 1]}`,
      ]),
      {
        widths: {
          0: 26,
          1: 18,
          2: 20,
          3: 30,
          4: 32,
        },
        fontSize: 7.6,
      },
    ),
    r.p(
      "Method. Path 1 is the driving chain into the endpoint (every relationship on it has zero slack). Each later path starts from the most critical activity not yet on a path and is followed through its driving relationships until it joins an earlier path; its float is measured against the selected endpoint, not the project finish. Later paths are ranked by float and are not necessarily critical. The ranking follows the total-float idea Oracle describes for calculating multiple float paths but is Xerbrij's own calculation, not a reproduction of P6's internal algorithm.",
      {
        size: 7.4,
        color: PDF_COLOURS.muted,
      },
    ),
    r.p(
      `Basis. ${t.basis === "recalculated" ? "Dates and float come from Xerbrij's critical-path calculation at the data date using each activity's calendar, relationship lags, constraints and progress." : "Dates and float are the values stored in the source file; relationship slack is measured on those dates."} Float on a driving chain can differ between neighbouring activities on different calendars; that is a calendar effect, not a break in the chain. Open ends, out-of-sequence progress and constraints reduce how far any path can be trusted — see the logic-quality notes.`,
      {
        size: 7.4,
        color: PDF_COLOURS.muted,
      },
    ),
    n.notes.length &&
      r.p(n.notes.join(" "), {
        size: 7.2,
        color: PDF_COLOURS.muted,
      }));
  const d = (u, f) => {
    const A = [...new Set(u.flatMap((ie) => ie.ids))],
      p = A.map((ie) => ({
        id: ie,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        pinned: false,
        group: "",
        layer: 0,
        order: 0,
        r: 3,
        kind: o.get(ie)?.milestone ? "milestone" : "activity",
      })),
      g = new Map(A.map((ie, J) => [ie, J])),
      m = new Map(),
      w = [];
    for (const ie of u)
      for (const J of ie.rels) {
        const P = g.get(J.pred),
          Y = g.get(J.succ);
        if (P == null || Y == null) continue;
        const W = `${J.pred}>${J.succ}`;
        m.has(W) ||
          (m.set(W, c(ie.rank)),
          w.push({
            from: P,
            to: Y,
            kind: "logic",
            type: J.type,
            lag: J.lagHours,
          }));
      }
    Xf(p, w, {
      dx: 1,
      dy: 1,
    });
    const v = k0(p),
      y = v.maxX - v.minX + 1,
      x = v.maxY - v.minY + 1;
    (r.newPage(),
      r.h2(
        `${f} — logic diagram`,
        `${A.length} activities · ${w.length} relationships · left to right in logic order (spacing is not time)`,
        10,
      ));
    const k = r.m.l,
      j = r.y + 4,
      S = r.innerW,
      N = r.bottom - j - 14,
      D = Math.max(1, Math.floor(S / 26)),
      T = Math.min(16, Math.max(7, (N - 10) / Math.max(1, x))),
      I = x * T + 16,
      M = Math.max(1, Math.floor((N - 6) / I)),
      z = Math.max(1, Math.ceil(y / D)),
      U = Math.max(1, Math.ceil(z / M)),
      O = z === 1 ? Math.min(60, (S - 20) / Math.max(1, y - 1 || 1)) : 26;
    for (let ie = 0; ie < U; ie++) {
      ie > 0 && (r.newPage(), r.h2(`${f} — logic diagram (continued ${ie + 1}/${U})`, "", 10));
      const J = k + 8,
        P = (ee) => Math.floor((ee - v.minX) / D),
        Y = ie * M,
        W = Math.min(z, Y + M),
        L = (ee) => J + ((ee - v.minX) % D) * O,
        V = (ee, te) => r.y + 8 + (P(te) - Y) * I + (ee - v.minY) * T,
        _ = (ee) => P(ee.x) >= Y && P(ee.x) < W;
      r.doc.setLineWidth(0.5);
      for (const ee of w) {
        const te = p[ee.from],
          G = p[ee.to];
        if (!_(te) && !_(G)) continue;
        const Z = m.get(`${te.id}>${G.id}`) || PDF_COLOURS.muted;
        if ((r.doc.setDrawColor(...Z), P(te.x) === P(G.x) && _(te))) {
          const ye = L(te.x),
            ae = V(te.y, te.x),
            we = L(G.x),
            xe = V(G.y, G.x);
          r.doc.line(ye, ae, we, xe);
          const Je = we - ye,
            $e = xe - ae,
            X = Math.hypot(Je, $e) || 1,
            He = Je / X,
            tt = $e / X,
            je = we - He * 2.4,
            Ae = xe - tt * 2.4;
          (r.doc.setFillColor(...Z),
            r.doc.triangle(
              je,
              Ae,
              je - He * 2 - tt * 1,
              Ae - tt * 2 + He * 1,
              je - He * 2 + tt * 1,
              Ae - tt * 2 - He * 1,
              "F",
            ));
        } else {
          if (_(te)) {
            const ye = L(te.x),
              ae = V(te.y, te.x);
            (r.doc.line(ye, ae, ye + 7, ae),
              r.doc.setFillColor(...Z),
              r.doc.triangle(ye + 7, ae - 1, ye + 9.5, ae, ye + 7, ae + 1, "F"));
          }
          if (_(G)) {
            const ye = L(G.x),
              ae = V(G.y, G.x);
            (r.doc.line(ye - 7, ae, ye - 2.4, ae),
              r.doc.setFillColor(...Z),
              r.doc.triangle(ye - 2.4, ae - 1, ye, ae, ye - 2.4, ae + 1, "F"));
          }
        }
      }
      for (const ee of p) {
        if (!_(ee)) continue;
        const te = o.get(ee.id),
          G = u.find((ae) => ae.ids.includes(ee.id)),
          Z = G ? c(G.rank) : PDF_COLOURS.muted,
          le = L(ee.x),
          ye = V(ee.y, ee.x);
        if (
          (r.doc.setFillColor(...Z),
          r.doc.setDrawColor(255, 255, 255),
          r.doc.setLineWidth(0.3),
          ee.kind === "milestone"
            ? (r.doc.triangle(le, ye - 2.2, le + 2.2, ye, le, ye + 2.2, "F"),
              r.doc.triangle(le, ye - 2.2, le - 2.2, ye, le, ye + 2.2, "F"))
            : r.doc.circle(le, ye, 1.9, "FD"),
          n.shared[ee.id] &&
            (r.doc.setDrawColor(...PDF_COLOURS.ink), r.doc.setLineWidth(0.35), r.doc.circle(le, ye, 2.8, "D")),
          r.font("normal", 5.4, PDF_COLOURS.ink),
          r.doc.text(ee.id.length > 20 ? ee.id.slice(0, 19) + "…" : ee.id, le + 2.6, ye - 1.6),
          te)
        ) {
          r.font("normal", 4.6, PDF_COLOURS.muted);
          const ae = te.name.length > 26 ? te.name.slice(0, 25) + "…" : te.name;
          r.doc.text(O >= 26 ? ae : "", le + 2.6, ye + 2);
        }
      }
      let q = k;
      const $ = r.bottom - 6;
      r.font("normal", 6.4, PDF_COLOURS.ink);
      for (const ee of u) {
        (r.doc.setFillColor(...c(ee.rank)), r.doc.rect(q, $ - 2.2, 4, 2.6, "F"));
        const te = `${ee.label} · ${Pl(ee.floatHours)}`;
        (r.doc.text(te, q + 5, $), (q += r.doc.getTextWidth(te) + 10));
      }
      (r.doc.setDrawColor(...PDF_COLOURS.ink),
        r.doc.circle(q + 1.5, $ - 1, 1.6, "D"),
        r.doc.text("shared by several paths", q + 4.5, $),
        (q += 36),
        r.doc.text("◆ milestone", q, $));
    }
    const re = u.flatMap((ie) =>
      ie.ids.map((J, P) => ({
        p: ie,
        id: J,
        k: P,
      })),
    );
    (r.newPage(),
      drawPdfGantt(
        r,
        re.map((ie) => {
          const J = o.get(ie.id),
            P = n.metrics[ie.id];
          return {
            id: ie.id,
            name: J?.name || "",
            start: P?.es ?? NaN,
            finish: P?.ef ?? NaN,
            colour: c(ie.p.rank),
            milestone: !!(J?.milestone || (P && P.dur === 0)),
            pct: J?.percentComplete || 0,
            tag: `P${ie.p.rank}${n.shared[ie.id] ? "+" : ""} · ${Pl(P?.tfToEndpoint ?? NaN)}`,
            cols: [
              P && Number.isFinite(P.es) ? formatDate(P.es) : "",
              P && Number.isFinite(P.ef) ? formatDate(P.ef) : "",
              Pl(J?.durationHours ?? NaN),
            ],
          };
        }),
        {
          title: `${f} — Gantt`,
          subtitle: `${re.length} path activities · bars from ${t.basis === "recalculated" ? "recalculated" : "imported"} early dates · tag = path and float to the endpoint · dashed line = data date`,
          labelW: 70,
          columns: [
            {
              label: "Start",
              w: 17,
            },
            {
              label: "Finish",
              w: 17,
            },
            {
              label: "Dur",
              w: 11,
              align: "right",
            },
          ],
          dataDate: n.dataDate,
          legend: [
            ...u.map((ie) => ({
              label: `${ie.label} · ${Pl(ie.floatHours)}`,
              colour: c(ie.rank),
            })),
            {
              label: "milestone",
              colour: PDF_COLOURS.ink,
              kind: "milestone",
            },
            {
              label: "data date",
              colour: [15, 118, 110],
              kind: "line",
            },
          ],
        },
      ),
      r.newPage(),
      r.h2(
        `${f} — activities`,
        "In path order. Float is measured to the selected endpoint; 'Driven by' is the relationship that places the activity on this path.",
        10,
      ));
    const oe = [];
    for (const ie of u)
      ie.ids.forEach((J, P) => {
        const Y = o.get(J),
          W = n.metrics[J],
          L = P > 0 ? ie.rels[P - 1] : null;
        oe.push([
          `P${ie.rank}`,
          String(P + 1),
          J,
          Y?.name || "",
          W && Number.isFinite(W.es) ? formatDate(W.es) : "",
          W && Number.isFinite(W.ef) ? formatDate(W.ef) : "",
          Pl(Y?.durationHours ?? NaN),
          Pl(Y?.remainingHours ?? NaN),
          Pl(W?.tfToEndpoint ?? NaN),
          L
            ? `${L.pred} ${L.type}${L.lagHours ? (L.lagHours > 0 ? " +" : " ") + L.lagHours + "h" : ""}${L.driving ? "" : ` (slack ${Pl(L.slackHours)})`}`
            : ie.origin,
          n.shared[J] ? "●" : "",
        ]);
      });
    r.table(["Path", "#", "Activity ID", "Name", "Start", "Finish", "Dur", "Rem", "Float", "Driven by", "Shared"], oe, {
      widths: {
        0: 11,
        1: 7,
        2: 30,
        4: 20,
        5: 20,
        6: 12,
        7: 12,
        8: 14,
        9: 48,
        10: 12,
      },
      fontSize: 6.6,
      rag: (ie, J, P) => (J === 8 && P === "0 d" ? [254, 226, 226] : null),
    });
  };
  if (t.mode === "separate") for (const u of i) d([u], u.label);
  else d(i, i.length === 1 ? i[0].label : `Selected paths (${i.map((u) => "P" + u.rank).join(", ")})`);
  return (
    r.newPage(),
    r.h2("Limitations and settings", "", 10),
    r.bullets([
      `Programme: ${t.sourceName} · data date ${formatDate(n.dataDate)} · calendars: ${e.calendars.map((u) => `${u.name} (${u.hoursPerDay} h/day)`).join(", ")}.`,
      `Endpoint ${n.endpointId} "${n.endpointName}" · ${aw[t.method]} · ${n.paths.length} paths ranked, ${i.length} exported · near-critical threshold ${Pl(t.threshold)}.`,
      t.basis === "recalculated"
        ? "Recalculated basis: Xerbrij's own CPM (not P6's); where the source file was not rescheduled after its last change the imported dates may differ from these."
        : "Imported basis: the file's own dates and float; Xerbrij did not reschedule anything.",
      "Multiple float paths are ranked by endpoint float; ranks after the first are not necessarily critical. Connectivity alone is never labelled as criticality.",
      "Activities in circular logic, with open ends or with out-of-sequence progress make the affected paths less reliable; counts are listed in the Schedule Graph tab under Logic quality.",
      `Relationship slack is measured in working hours of the successor's calendar; durations and float are shown in 8-hour days. Engine: Xerbrij CPM. Prepared by ${t.preparedBy || "—"}.`,
    ]),
    r.guide({
      intro:
        "Critical-path analysis traces, from the chosen endpoint backwards, the chains of logic that place it where it is. Later paths are the next most constrained chains ranked by float to that endpoint.",
      sections: [
        {
          title: "Summary",
          text: "Endpoint, calculation method, the paths exported with their float, and the settings used.",
        },
        {
          title: "Logic diagram",
          text: "The exported paths as a layered network (left to right in logic order), wrapped into bands when a chain is long.",
        },
        {
          title: "Gantt",
          text: "One row per path activity, grouped by path, with the full activity name beside each bar and the data date as a dashed line.",
        },
        {
          title: "Activity table",
          text: "Dates, durations, float to the endpoint and the relationship that drives each activity onto its path.",
        },
        {
          title: "Limitations and settings",
          text: "Basis of the dates, calendars, method and what the analysis cannot claim.",
        },
      ],
      terms: [
        [
          "Endpoint",
          "The milestone or activity the paths lead to; float is measured against it, not the project finish.",
        ],
        ["Driving / longest path", "The chain of relationships with zero slack that sets the endpoint date."],
        [
          "Float path N",
          "The N-th most constrained chain: its float is the working time it could slip before it drives the endpoint.",
        ],
        [
          "Float to endpoint",
          "Working hours (shown in 8-hour days) an activity can slip without moving the endpoint; 0 d = critical to it.",
        ],
        ["Project float", "The same measure against the project finish, as stored in the file."],
        [
          "Driven by",
          "The predecessor relationship that places the activity on this path, with its type, lag and slack.",
        ],
        ["Slack (relationship)", "Spare time on one relationship; 0 means the link is driving."],
        ["Joins at", "The activity where a later path merges into an earlier one."],
        [
          "Origin",
          "Why the path starts where it does: an open start, a constraint, the data date, an actual start or progress.",
        ],
        ["Shared", "An activity that sits on more than one exported path."],
        [
          "Recalculated basis",
          "Dates from Xerbrij's own CPM at the data date; the imported basis uses the file's stored dates.",
        ],
        ["Near-critical", "Float at or below the threshold chosen on screen."],
      ],
      notes: [
        "Multiple float paths are ranked by float; ranks after the first are not necessarily critical.",
        "Open ends, circular logic and out-of-sequence progress reduce how far the paths can be trusted; counts are in the Schedule graph's Logic quality panel.",
        "Durations and float are shown in 8-hour days even where a calendar works other hours.",
      ],
    }),
    r.finish()
  );
}
export { drawPdfGantt, Iu, Xg, criticalPathPdf };
