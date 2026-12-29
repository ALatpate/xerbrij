import PoppinsRegular from "../assets/fonts/Poppins-Regular.ttf";
import PoppinsMedium from "../assets/fonts/Poppins-Medium.ttf";
import PoppinsBold from "../assets/fonts/Poppins-Bold.ttf";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { APP_NAME, CREDIT, brandNow, drawBrand, preparedOr } from "../app/brand.js";
const PDF_FONTS = [
    {
      file: "Poppins-Regular.ttf",
      family: "Poppins",
      style: "normal",
      base64: PoppinsRegular,
    },
    {
      file: "Poppins-Medium.ttf",
      family: "Poppins",
      style: "medium",
      base64: PoppinsMedium,
    },
    {
      file: "Poppins-Bold.ttf",
      family: "Poppins",
      style: "bold",
      base64: PoppinsBold,
    },
  ],
  PDF_COLOURS = {
    ink: [20, 11, 46],
    accent: [98, 54, 224],
    critical: [219, 39, 119],
    signal: [15, 181, 160],
    muted: [109, 102, 137],
    line: [229, 227, 237],
    paper: [249, 248, 252],
    amber: [201, 138, 18],
    red: [185, 28, 28],
    navy2: [61, 49, 112],
  },
  pdfSafe = (t) =>
    String(t ?? "")
      .replace(/→/g, "»")
      .replace(/←/g, "«")
      .replace(/†/g, "*")
      .replace(/✓/g, "yes")
      .replace(/✗/g, "no");
let iw = new WeakSet();
function loadPdfFonts(t) {
  if (!iw.has(t)) {
    for (const e of PDF_FONTS)
      (t.addFileToVFS(e.file, e.base64), t.addFont(e.file, e.family, e.style === "medium" ? "italic" : e.style));
    iw.add(t);
  }
}
class PdfReport {
  doc;
  W;
  H;
  m = {
    l: 14,
    r: 14,
    t: 22,
    b: 15,
  };
  y;
  opts;
  sectionNo = 0;
  constructor(e) {
    ((this.opts = e),
      (this.doc = new jsPDF({
        orientation: e.orientation || "landscape",
        unit: "mm",
        format: e.format || "a4",
        compress: true,
      })),
      loadPdfFonts(this.doc),
      (this.W = this.doc.internal.pageSize.getWidth()),
      (this.H = this.doc.internal.pageSize.getHeight()),
      (this.y = this.m.t),
      this.doc.setProperties({
        title: e.title,
        subject: e.subtitle || "",
        author: preparedOr(),
        creator: APP_NAME,
      }));
  }
  get innerW() {
    return this.W - this.m.l - this.m.r;
  }
  get bottom() {
    return this.H - this.m.b;
  }
  font(e = "normal", n = 9, i = [29, 21, 53]) {
    (this.doc.setFont("Poppins", e === "medium" ? "italic" : e), this.doc.setFontSize(n), this.doc.setTextColor(...i));
  }
  ensure(e) {
    this.y + e > this.bottom && this.newPage();
  }
  newPage() {
    (this.doc.addPage(), (this.y = this.m.t));
  }
  h2(e, n, i = 16) {
    (this.ensure((n ? 18 : 12) + Math.min(i, this.bottom - this.m.t - 20)),
      this.sectionNo++,
      this.font("bold", 12.5, PDF_COLOURS.ink),
      this.doc.text(e, this.m.l, this.y + 4),
      this.doc.setDrawColor(...PDF_COLOURS.accent),
      this.doc.setLineWidth(0.5),
      this.doc.line(this.m.l, this.y + 6.2, this.W - this.m.r, this.y + 6.2),
      (this.y += 9.5),
      n &&
        this.p(n, {
          size: 7.8,
          color: PDF_COLOURS.muted,
        }));
  }
  p(e, n = {}) {
    const i = n.size ?? 8.6;
    this.font(n.style || "normal", i, n.color || [29, 21, 53]);
    const o = this.innerW - (n.indent || 0),
      r = this.doc.splitTextToSize(pdfSafe(e), o),
      c = i * 0.42;
    for (const d of r)
      (this.ensure(c + 1), this.doc.text(d, this.m.l + (n.indent || 0), this.y + c * 0.8), (this.y += c));
    this.y += n.gap ?? 2;
  }
  bullets(e, n = 8.6) {
    for (const i of e) {
      this.font("normal", n, [29, 21, 53]);
      const o = this.doc.splitTextToSize(pdfSafe(i), this.innerW - 6),
        r = n * 0.42;
      (this.ensure(r * o.length + 1),
        this.doc.setFillColor(...PDF_COLOURS.accent),
        this.doc.circle(this.m.l + 1.6, this.y + r * 0.55, 0.7, "F"),
        o.forEach((c) => {
          (this.doc.text(c, this.m.l + 5, this.y + r * 0.8), (this.y += r));
        }),
        (this.y += 1.2));
    }
    this.y += 1.5;
  }
  kpis(e) {
    const i = (this.innerW - 3 * (e.length - 1)) / e.length;
    this.font("normal", 6.4, PDF_COLOURS.muted);
    const o = e.map((c) => (c.note ? this.doc.splitTextToSize(pdfSafe(c.note), i - 6).slice(0, 2) : [])),
      r = 15 + Math.max(0, ...o.map((c) => c.length)) * 3 + 2;
    (this.ensure(r + 4),
      e.forEach((c, d) => {
        const u = this.m.l + d * (i + 3);
        (this.doc.setFillColor(...(c.accent ? [244, 240, 255] : PDF_COLOURS.paper)),
          this.doc.setDrawColor(...(c.accent ? PDF_COLOURS.accent : PDF_COLOURS.line)),
          this.doc.setLineWidth(0.3),
          this.doc.roundedRect(u, this.y, i, r, 1.5, 1.5, "FD"),
          this.font("bold", 6.2, PDF_COLOURS.muted),
          this.doc.text(this.doc.splitTextToSize(pdfSafe(c.label).toUpperCase(), i - 6)[0] || "", u + 3, this.y + 5),
          this.font("bold", 11.5, PDF_COLOURS.ink),
          this.doc.text(this.doc.splitTextToSize(pdfSafe(c.value), i - 6)[0] || "", u + 3, this.y + 11.5),
          this.font("normal", 6.4, PDF_COLOURS.muted),
          o[d].forEach((f, A) => this.doc.text(f, u + 3, this.y + 15.5 + A * 3)));
      }),
      (this.y += r + 5));
  }
  table(e, n, i = {}) {
    const o = {};
    (Object.entries(i.widths || {}).forEach(([c, d]) => {
      o[c] = {
        ...(o[c] || {}),
        cellWidth: d,
      };
    }),
      Object.entries(i.align || {}).forEach(([c, d]) => {
        o[c] = {
          ...(o[c] || {}),
          halign: d,
        };
      }));
    const r = (c) =>
      Array.isArray(c)
        ? c.map((d) =>
            d != null && typeof d == "object" && "content" in d
              ? {
                  ...d,
                  content: pdfSafe(d.content),
                }
              : pdfSafe(d),
          )
        : c;
    return (
      autoTable(this.doc, {
        startY: this.y,
        head: [e.map(pdfSafe)],
        body: n.map(r),
        margin: {
          top: this.m.t,
          bottom: this.m.b,
          left: this.m.l,
          right: this.m.r,
        },
        styles: {
          font: "Poppins",
          fontSize: i.fontSize ?? 7.3,
          cellPadding: {
            top: 1.2,
            bottom: 1.2,
            left: 1.6,
            right: 1.6,
          },
          textColor: [29, 21, 53],
          lineColor: PDF_COLOURS.line,
          lineWidth: {
            bottom: 0.15,
          },
          overflow: "linebreak",
          valign: "middle",
        },
        headStyles: {
          fillColor: PDF_COLOURS.ink,
          textColor: 255,
          fontStyle: "bold",
          fontSize: (i.fontSize ?? 7.3) - 0.2,
          halign: "left",
          lineWidth: 0,
        },
        alternateRowStyles:
          i.zebra === false
            ? {}
            : {
                fillColor: [251, 250, 253],
              },
        columnStyles: o,
        theme: "plain",
        rowPageBreak: "avoid",
        didParseCell: (c) => {
          c.section === "head" && i.align?.[c.column.index] && (c.cell.styles.halign = i.align[c.column.index]);
          if (c.section === "body" && i.rag) {
            const d = String(c.cell.raw ?? ""),
              u = i.rag(c.row.index, c.column.index, d);
            u && ((c.cell.styles.fillColor = u), (c.cell.styles.fontStyle = "bold"), (c.cell.styles.halign = "center"));
          }
        },
      }),
      (this.y = (this.doc.lastAutoTable?.finalY ?? this.y) + 5),
      this.y
    );
  }
  cover(e, n, i, o) {
    const r = this.doc,
      c = this.innerW - (o ? 62 : 0);
    this.font("bold", 21, PDF_COLOURS.ink);
    const d = r.splitTextToSize(pdfSafe(e), c).slice(0, 2);
    let u = this.y + 8;
    for (const f of d) (r.text(f, this.m.l, u), (u += 8.6));
    (this.font("normal", 10, PDF_COLOURS.muted), r.text(pdfSafe(n), this.m.l, u - 1.4), (u += 6));
    const f = c / i.length;
    i.forEach(
      ([A, p], g) => (
        this.font("normal", 6.8, PDF_COLOURS.muted),
        r.text(pdfSafe(A), this.m.l + g * f, u + 2),
        this.font("bold", 8.6, PDF_COLOURS.ink),
        r.text(r.splitTextToSize(pdfSafe(p), f - 3)[0] || "", this.m.l + g * f, u + 6.6)
      ),
    );
    u += 11;
    if (o) {
      const A = this.W - this.m.r - 54;
      (r.setFillColor(...PDF_COLOURS.ink),
        r.roundedRect(A, this.y, 54, Math.max(26, u - this.y - 2), 2, 2, "F"),
        (() => {
          let z = 25;
          do this.font("bold", z--, [255, 255, 255]);
          while (z > 10 && r.getTextWidth(pdfSafe(o.v)) > 43);
        })(),
        r.text(pdfSafe(o.v), A + 6, this.y + 14),
        this.font("normal", 7.6, [204, 199, 221]),
        r.text(r.splitTextToSize(pdfSafe(o.l), 44), A + 6, this.y + 20));
      u = Math.max(u, this.y + 28);
    }
    this.y = u + 5;
  }
  kv(e) {
    this.table(["Setting", "Value"], e, {
      widths: {
        0: 55,
      },
      zebra: false,
    });
  }
  callout(e) {
    const n = e.accent || PDF_COLOURS.accent,
      i = e.fill || [246, 243, 255],
      o = e.side ? 50 : 0,
      r = this.innerW - 10 - o;
    this.font("bold", 13, PDF_COLOURS.ink);
    const c = this.doc.splitTextToSize(pdfSafe(e.title), r);
    this.font("normal", 8.4, [29, 21, 53]);
    const d = this.doc.splitTextToSize(pdfSafe(e.text), r);
    this.font("normal", 6.6, PDF_COLOURS.muted);
    const u = e.side?.note ? this.doc.splitTextToSize(pdfSafe(e.side.note), o - 2).slice(0, 5) : [],
      f = Math.max(9 + c.length * 5.6 + d.length * 3.6 + 4, e.side ? 20 + u.length * 3 + 3 : 0);
    (this.ensure(f + 4),
      this.doc.setFillColor(...i),
      this.doc.setDrawColor(...n),
      this.doc.setLineWidth(0.4),
      this.doc.roundedRect(this.m.l, this.y, this.innerW, f, 2, 2, "FD"),
      this.doc.setFillColor(...n),
      this.doc.rect(this.m.l, this.y, 1.6, f, "F"));
    let A = this.y + 5.5;
    (this.font("bold", 6.4, n),
      this.doc.text(e.kicker.toUpperCase(), this.m.l + 6, A),
      (A += 5),
      this.font("bold", 13, PDF_COLOURS.ink));
    for (const p of c) (this.doc.text(p, this.m.l + 6, A), (A += 5.6));
    ((A += 0.4), this.font("normal", 8.4, [29, 21, 53]));
    for (const p of d) (this.doc.text(p, this.m.l + 6, A), (A += 3.6));
    if (e.side) {
      const p = this.W - this.m.r - o - 4;
      (this.font("bold", 6.2, PDF_COLOURS.muted),
        this.doc.text(pdfSafe(e.side.label).toUpperCase(), p, this.y + 6),
        this.font("bold", 15, n),
        this.doc.text(pdfSafe(e.side.value), p, this.y + 13.5),
        this.font("normal", 6.6, PDF_COLOURS.muted));
      let g = this.y + 18.5;
      for (const m of u) (this.doc.text(m, p, g), (g += 3));
    }
    this.y += f + 5;
  }
  lines(e, n = 8.2) {
    const i = {
      good: PDF_COLOURS.signal,
      best: PDF_COLOURS.signal,
      warn: PDF_COLOURS.amber,
      bad: PDF_COLOURS.red,
      neutral: [156, 150, 182],
    };
    for (const o of e) {
      this.font("bold", n, [29, 21, 53]);
      const r = this.doc.splitTextToSize(pdfSafe(o.text), this.innerW - 7);
      this.font("normal", n - 1, PDF_COLOURS.muted);
      const c = o.sub ? this.doc.splitTextToSize(pdfSafe(o.sub), this.innerW - 7) : [],
        d = n * 0.42;
      (this.ensure(d * (r.length + c.length) + 2),
        this.doc.setFillColor(...(i[o.tone || "neutral"] || i.neutral)),
        this.doc.circle(this.m.l + 1.6, this.y + d * 0.55, 0.9, "F"),
        this.font("bold", n, [29, 21, 53]));
      for (const u of r) (this.doc.text(u, this.m.l + 5.5, this.y + d * 0.8), (this.y += d));
      this.font("normal", n - 1, PDF_COLOURS.muted);
      for (const u of c) (this.doc.text(u, this.m.l + 5.5, this.y + d * 0.8), (this.y += d * 0.95));
      this.y += 1.4;
    }
    this.y += 1.5;
  }
  guide(e) {
    e.notes?.length && (this.h2("Limits", "", 20), this.bullets(e.notes, 7.4));
  }
  finish() {
    const e = this.doc.getNumberOfPages();
    for (let n = 1; n <= e; n++) {
      this.doc.setPage(n);
      const bx = drawBrand(this);
      (this.font("bold", 9.5, PDF_COLOURS.ink),
        this.doc.text(this.opts.title, bx, 11.3),
        this.opts.project &&
          (this.font("normal", 7, PDF_COLOURS.muted),
          this.doc.text(
            ((q) => (q[1] ? q[0].replace(/[\s(\-–]+\S*$/, "") + "…" : q[0] || ""))(
              this.doc.splitTextToSize(this.opts.project, this.innerW - 110),
            ),
            this.W - this.m.r,
            11.3,
            {
              align: "right",
            },
          )),
        this.doc.setDrawColor(...PDF_COLOURS.ink),
        this.doc.setLineWidth(0.4),
        this.doc.line(this.m.l, 15.5, this.W - this.m.r, 15.5));
      let i = 0;
      if (this.opts.preparedBy) {
        this.font("medium", 6.8, PDF_COLOURS.ink);
        const o = `Prepared by ${this.opts.preparedBy}`;
        ((i = this.doc.getTextWidth(o) + 6),
          this.doc.text(o, this.W - this.m.r, 19.2, {
            align: "right",
          }));
      }
      if (this.opts.subtitle) {
        this.font("normal", 6.8, PDF_COLOURS.muted);
        const o = this.doc.splitTextToSize(this.opts.subtitle, this.innerW - i)[0] || "";
        this.doc.text(o.length < this.opts.subtitle.length ? o.replace(/\s*\S*$/, "") + " …" : o, this.m.l, 19.2);
      }
      (this.doc.setDrawColor(...PDF_COLOURS.line),
        this.doc.setLineWidth(0.25),
        this.doc.line(this.m.l, this.H - 11, this.W - this.m.r, this.H - 11),
        this.font("bold", 6.8, PDF_COLOURS.ink),
        this.doc.text(brandNow().company || APP_NAME, this.m.l, this.H - 7));
      {
        const cw = this.doc.getTextWidth(brandNow().company || APP_NAME);
        (this.font("normal", 6.8, PDF_COLOURS.muted),
          this.doc.text(
            ` · ${CREDIT}${this.opts.fileName ? ` · ${this.opts.fileName}` : ""}`,
            this.m.l + cw + 0.5,
            this.H - 7,
          ));
      }
      this.doc.text(`Page ${n} of ${e}`, this.W - this.m.r, this.H - 7, {
        align: "right",
      });
    }
    return new Uint8Array(this.doc.output("arraybuffer"));
  }
  distributionChart(e) {
    const n = e.h ?? 56;
    this.ensure(n + 14);
    const i = this.m.l + 10,
      o = this.W - this.m.r - 4,
      r = this.y + 4,
      c = this.y + n - 10,
      d = Math.max(1, e.maxMs - e.minMs),
      u = (v) => i + ((v - e.minMs) / d) * (o - i),
      f = (v) => c - (v / 100) * (c - r);
    (this.doc.setDrawColor(...PDF_COLOURS.line), this.doc.setLineWidth(0.2));
    for (const v of [25, 50, 75, 100])
      (this.doc.line(i, f(v), o, f(v)),
        this.font("normal", 6, PDF_COLOURS.muted),
        this.doc.text(`${v}%`, i - 1.5, f(v) + 0.8, {
          align: "right",
        }));
    const A = Math.max(...e.histogram.map((v) => v.count), 1),
      p = e.histogram.length > 1 ? (u(e.histogram[1].dateMs) - u(e.histogram[0].dateMs)) * 0.9 : 2;
    this.doc.setFillColor(217, 223, 232);
    for (const v of e.histogram) {
      const y = ((c - r) * v.count) / A;
      y > 0.05 && this.doc.rect(u(v.dateMs) - p / 2, c - y, Math.max(0.3, p), y, "F");
    }
    for (const v of e.curves) {
      (this.doc.setDrawColor(...v.color),
        this.doc.setLineWidth(v.dashed ? 0.45 : 0.7),
        v.dashed && this.doc.setLineDashPattern([1.6, 1], 0));
      const y = v.points.map((x) => [u(x.dateMs), f(x.p)]);
      for (let x = 1; x < y.length; x++) this.doc.line(y[x - 1][0], y[x - 1][1], y[x][0], y[x][1]);
      this.doc.setLineDashPattern([], 0);
    }
    (e.markers.forEach((v, y) => {
      const x = u(v.ms);
      (this.doc.setDrawColor(...v.color),
        this.doc.setLineWidth(0.35),
        this.doc.setLineDashPattern([1, 1], 0),
        this.doc.line(x, r, x, c),
        this.doc.setLineDashPattern([], 0),
        this.font("bold", 6, v.color),
        this.doc.text(v.label, x + 1, r + 2.5 + y * 3.4));
    }),
      this.doc.setDrawColor(...PDF_COLOURS.muted),
      this.doc.setLineWidth(0.3),
      this.doc.line(i, c, o, c));
    const g = 6;
    this.font("normal", 6, PDF_COLOURS.muted);
    for (let v = 0; v <= g; v++) {
      const y = e.minMs + (d * v) / g;
      this.doc.text(formatDate(y), u(y), c + 3.5, {
        align: v === 0 ? "left" : v === g ? "right" : "center",
      });
    }
    let m = i;
    const w = c + 7.5;
    for (const v of e.curves)
      (this.doc.setDrawColor(...v.color),
        this.doc.setLineWidth(0.8),
        this.doc.line(m, w - 0.8, m + 5, w - 0.8),
        this.font("normal", 6.4, PDF_COLOURS.muted),
        this.doc.text(v.label, m + 6.5, w),
        (m += 6.5 + this.doc.getTextWidth(v.label) + 6));
    this.y += n + 4;
  }
  bars(e, n = {}) {
    const i = n.rowH ?? 5.2,
      o = n.labelW ?? 78,
      r = n.maxAbs ?? Math.max(...e.map((u) => Math.abs(u.value)), 1e-9),
      c = this.m.l + o,
      d = this.W - this.m.r - 34;
    this.ensure(Math.min(e.length * i + 2, this.bottom - this.m.t));
    for (const u of e) {
      (this.ensure(i + 1),
        this.font("normal", 6.8, [29, 21, 53]),
        this.doc.text(this.doc.splitTextToSize(u.label, o - 3)[0] || "", c - 2, this.y + i * 0.68, {
          align: "right",
        }));
      const f = (Math.abs(u.value) / r) * (d - c);
      (this.doc.setFillColor(...u.color),
        this.doc.roundedRect(c, this.y + 0.8, Math.max(0.4, f), i - 1.6, 0.6, 0.6, "F"),
        this.font("normal", 6.6, PDF_COLOURS.muted),
        this.doc.text(u.display, c + f + 1.5, this.y + i * 0.68),
        (this.y += i));
    }
    this.y += 4;
  }
  multiLine(e) {
    const n = e.h ?? 62;
    this.ensure(n + 14);
    const i = e.series.flatMap((S) => S.points).concat(e.envelope ? [...e.envelope.upper, ...e.envelope.lower] : []);
    if (!i.length) {
      this.p("No data for this chart.", {
        size: 7.5,
        color: PDF_COLOURS.muted,
      });
      return;
    }
    const o = e.xMin ?? Math.min(...i.map((S) => S.x)),
      r = e.xMax ?? Math.max(...i.map((S) => S.x)),
      c = e.yMin ?? Math.min(0, ...i.map((S) => S.y)),
      d = e.yMax ?? Math.max(...i.map((S) => S.y)),
      u = d > c ? d : c + 1,
      f = this.m.l + 18,
      A = this.W - this.m.r - 4,
      p = this.y + 4,
      g = this.y + n - 10,
      m = (S) => f + ((S - o) / Math.max(1e-9, r - o)) * (A - f),
      w = (S) => g - ((S - c) / (u - c)) * (g - p),
      v =
        e.yLabel ||
        ((S) =>
          Math.abs(S) >= 1e6
            ? `${(S / 1e6).toFixed(1)}M`
            : Math.abs(S) >= 1e3
              ? `${(S / 1e3).toFixed(0)}k`
              : `${Math.round(S)}`);
    (this.doc.setDrawColor(...PDF_COLOURS.line), this.doc.setLineWidth(0.2));
    for (let S = 0; S <= 4; S++) {
      const N = c + ((u - c) * S) / 4;
      (this.doc.line(f, w(N), A, w(N)),
        this.font("normal", 6, PDF_COLOURS.muted),
        this.doc.text(v(N), f - 1.5, w(N) + 0.8, {
          align: "right",
        }));
    }
    if (e.envelope && e.envelope.upper.length > 1 && e.envelope.lower.length > 1) {
      const S = [
        ...e.envelope.upper.map((D) => [m(D.x), w(D.y)]),
        ...[...e.envelope.lower].reverse().map((D) => [m(D.x), w(D.y)]),
      ];
      (this.doc.setFillColor(e.envelope.color[0], e.envelope.color[1], e.envelope.color[2]),
        this.doc.setGState(
          this.doc.GState({
            opacity: 0.16,
          }),
        ));
      const N = S.slice(1).map((D, T) => [D[0] - S[T][0], D[1] - S[T][1]]);
      (this.doc.lines(N, S[0][0], S[0][1], [1, 1], "F", true),
        this.doc.setGState(
          this.doc.GState({
            opacity: 1,
          }),
        ));
    }
    for (const S of e.series)
      if (!(S.points.length < 2)) {
        (this.doc.setDrawColor(...S.color),
          this.doc.setLineWidth(S.width ?? 0.6),
          S.dashed && this.doc.setLineDashPattern([1.6, 1], 0));
        for (let N = 1; N < S.points.length; N++)
          this.doc.line(m(S.points[N - 1].x), w(S.points[N - 1].y), m(S.points[N].x), w(S.points[N].y));
        this.doc.setLineDashPattern([], 0);
      }
    if (
      ((e.markers || []).forEach((S, N) => {
        const D = m(S.x);
        (this.doc.setDrawColor(...S.color),
          this.doc.setLineWidth(0.35),
          this.doc.setLineDashPattern([1, 1], 0),
          this.doc.line(D, p, D, g),
          this.doc.setLineDashPattern([], 0),
          this.font("bold", 6, S.color),
          this.doc.text(S.label, D + 1, p + 2.5 + N * 3.4));
      }),
      e.labelEnds !== false)
    ) {
      const S = [],
        N = (D, T, I, M, z) => {
          let U = Math.max(p + 2, Math.min(g - 1, T + 1));
          const O = U > (p + g) / 2 ? -3.2 : 3.2;
          for (let oe = 0; oe < 12 && S.some((ie) => Math.abs(ie - U) < 3.2); oe++) U += O;
          ((U = Math.max(p + 2, Math.min(g - 1, U))),
            S.push(U),
            this.font("bold", 5.6, M),
            this.doc.setFillColor(255, 255, 255));
          const re = this.doc.getTextWidth(I) + 1.2;
          (this.doc.rect(z === "left" ? D + 0.8 : D - 0.8 - re, U - 2.2, re, 2.9, "F"),
            this.doc.text(I, z === "left" ? D + 1.4 : D - 1.4, U, {
              align: z,
            }));
        };
      for (const D of e.series) {
        const T = D.points[D.points.length - 1];
        if (!T) continue;
        const I = `${D.short || D.label.split(" ")[0]} ${v(T.y)}`,
          M = m(T.x);
        N(M, w(T.y), I, D.color, M > f + (A - f) * 0.8 ? "right" : "left");
      }
      if (e.labelAt != null) {
        const D = e.labelAt;
        for (const T of e.series) {
          if (T.dashed && /EAC|forecast/i.test(T.label)) continue;
          let I = null;
          for (const M of T.points) M.x <= D && (!I || M.x > I.x) && (I = M);
          !I ||
            I.x === T.points[T.points.length - 1]?.x ||
            N(m(I.x), w(I.y), `${T.short || T.label.split(" ")[0]} ${v(I.y)}`, T.color, "right");
        }
      }
    }
    (this.doc.setDrawColor(...PDF_COLOURS.muted), this.doc.setLineWidth(0.3), this.doc.line(f, g, A, g));
    const y = 6;
    this.font("normal", 6, PDF_COLOURS.muted);
    for (let S = 0; S <= y; S++) {
      const N = o + ((r - o) * S) / y;
      this.doc.text(formatDate(N), m(N), g + 3.5, {
        align: S === 0 ? "left" : S === y ? "right" : "center",
      });
    }
    let x = f;
    const k = g + 7.5,
      j = [
        ...e.series.map((S) => ({
          label: S.label,
          color: S.color,
          dashed: S.dashed,
        })),
        ...(e.envelope
          ? [
              {
                label: e.envelope.label,
                color: e.envelope.color,
                dashed: false,
                fill: true,
              },
            ]
          : []),
      ];
    for (const S of j)
      (this.doc.setDrawColor(...S.color),
        this.doc.setLineWidth(0.8),
        S.fill
          ? (this.doc.setFillColor(S.color[0], S.color[1], S.color[2]),
            this.doc.setGState(
              this.doc.GState({
                opacity: 0.25,
              }),
            ),
            this.doc.rect(x, k - 2.4, 5, 2.6, "F"),
            this.doc.setGState(
              this.doc.GState({
                opacity: 1,
              }),
            ))
          : (S.dashed && this.doc.setLineDashPattern([1.6, 1], 0),
            this.doc.line(x, k - 0.8, x + 5, k - 0.8),
            this.doc.setLineDashPattern([], 0)),
        this.font("normal", 6.4, PDF_COLOURS.muted),
        this.doc.text(S.label, x + 6.5, k),
        (x += 6.5 + this.doc.getTextWidth(S.label) + 6));
    this.y += n + 4;
  }
  columns(e) {
    const n = e.h ?? 52;
    this.ensure(n + 14);
    const i = e.categories.length;
    if (!i) {
      this.p("No data for this chart.", {
        size: 7.5,
        color: PDF_COLOURS.muted,
      });
      return;
    }
    const o = this.m.l + 18,
      r = this.W - this.m.r - 4,
      c = this.y + 4,
      d = this.y + n - 10,
      u = e.categories.map((y, x) =>
        e.stacked
          ? e.series.reduce((k, j) => k + Math.max(0, j.values[x] || 0), 0)
          : Math.max(...e.series.map((k) => k.values[x] || 0)),
      ),
      f = Math.max(1e-9, ...u, ...(e.line ? e.line.values : [])),
      A = (y) => d - (y / f) * (d - c),
      p = (r - o) / i,
      g = e.yLabel || ((y) => (Math.abs(y) >= 1e3 ? `${(y / 1e3).toFixed(1)}k` : `${Math.round(y)}`));
    (this.doc.setDrawColor(...PDF_COLOURS.line), this.doc.setLineWidth(0.2));
    for (let y = 0; y <= 4; y++) {
      const x = (f * y) / 4;
      (this.doc.line(o, A(x), r, A(x)),
        this.font("normal", 6, PDF_COLOURS.muted),
        this.doc.text(g(x), o - 1.5, A(x) + 0.8, {
          align: "right",
        }));
    }
    for (let y = 0; y < i; y++)
      if (e.stacked) {
        let x = 0;
        for (const k of e.series) {
          const j = Math.max(0, k.values[y] || 0);
          j <= 0 ||
            (this.doc.setFillColor(...k.color),
            this.doc.rect(o + y * p + p * 0.15, A(x + j), p * 0.7, A(x) - A(x + j), "F"),
            (x += j));
        }
      } else {
        const x = e.series.length,
          k = (p * 0.7) / x;
        e.series.forEach((j, S) => {
          const N = Math.max(0, j.values[y] || 0);
          N <= 0 ||
            (this.doc.setFillColor(...j.color),
            this.doc.rect(o + y * p + p * 0.15 + S * k, A(N), k * 0.92, d - A(N), "F"));
        });
      }
    if (e.line) {
      (this.doc.setDrawColor(...e.line.color), this.doc.setLineWidth(0.6));
      for (let y = 1; y < i; y++)
        this.doc.line(o + (y - 0.5) * p, A(e.line.values[y - 1] || 0), o + (y + 0.5) * p, A(e.line.values[y] || 0));
    }
    (this.doc.setDrawColor(...PDF_COLOURS.muted),
      this.doc.setLineWidth(0.3),
      this.doc.line(o, d, r, d),
      this.font("normal", 5.8, PDF_COLOURS.muted));
    const m = Math.max(1, Math.ceil(i / 12));
    for (let y = 0; y < i; y += m)
      this.doc.text(e.categories[y], o + (y + 0.5) * p, d + 3.5, {
        align: "center",
      });
    let w = o;
    const v = d + 7.5;
    for (const y of [...e.series, ...(e.line ? [e.line] : [])])
      (this.doc.setFillColor(...y.color),
        this.doc.rect(w, v - 2.4, 4, 2.6, "F"),
        this.font("normal", 6.4, PDF_COLOURS.muted),
        this.doc.text(y.label, w + 5.5, v),
        (w += 5.5 + this.doc.getTextWidth(y.label) + 6));
    this.y += n + 4;
  }
  lineChart(e, n) {
    const i = n.h ?? 40;
    this.ensure(i + 8);
    const o = this.m.l + 16,
      r = this.W - this.m.r - 4,
      c = this.y + 3,
      d = this.y + i - 6,
      u = e.map((y) => y.x),
      f = e.map((y) => y.y),
      A = Math.min(...u),
      p = Math.max(...u),
      g = Math.min(...f),
      m = Math.max(...f),
      w = (y) => o + ((y - A) / Math.max(1e-9, p - A)) * (r - o),
      v = (y) => d - ((y - g) / Math.max(1e-9, m - g)) * (d - c);
    (this.doc.setDrawColor(...PDF_COLOURS.line),
      this.doc.setLineWidth(0.2),
      this.doc.line(o, c, o, d),
      this.doc.line(o, d, r, d),
      this.doc.setDrawColor(...(n.color || PDF_COLOURS.accent)),
      this.doc.setLineWidth(0.6));
    for (let y = 1; y < e.length; y++) this.doc.line(w(e[y - 1].x), v(e[y - 1].y), w(e[y].x), v(e[y].y));
    (this.font("normal", 6, PDF_COLOURS.muted),
      this.doc.text(n.yLabel ? n.yLabel(m) : String(Math.round(m)), o - 1.5, c + 1.5, {
        align: "right",
      }),
      this.doc.text(n.yLabel ? n.yLabel(g) : String(Math.round(g)), o - 1.5, d, {
        align: "right",
      }),
      this.doc.text(n.xLabel ? n.xLabel(A) : String(A), o, d + 3.5),
      this.doc.text(n.xLabel ? n.xLabel(p) : String(p), r, d + 3.5, {
        align: "right",
      }),
      (this.y += i + 4));
  }
}
const formatDate = (t) => {
    const e = new Date(t);
    return isNaN(+e)
      ? "—"
      : e.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        });
  },
  dl = (t) => (t > 0 ? `+${t}` : `${t}`),
  vN = (t) => (t >= 80 ? [220, 252, 231] : t >= 50 ? [254, 243, 199] : [254, 226, 226]),
  bN = (t) => (t === "PASS" ? [220, 252, 231] : t === "FAIL" ? [254, 226, 226] : t === "N/A" ? [243, 241, 249] : null),
  Pf = 864e5;
export { PDF_COLOURS, pdfSafe, PdfReport, formatDate, dl, vN, bN, Pf };
