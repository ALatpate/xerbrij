import { escapeXml } from "../core/xml-and-dates.js";
import { preparedOr, sheetHeader } from "../app/brand.js";
const fl = new TextEncoder(),
  sx = new TextDecoder();
function MN(t) {
  let e = 4294967295;
  for (let n = 0; n < t.length; n++) {
    e ^= t[n];
    for (let i = 0; i < 8; i++) e = (e >>> 1) ^ (3988292384 & -(e & 1));
  }
  return (e ^ 4294967295) >>> 0;
}
const Rl = (t, e, n) => {
    ((t[e] = n & 255), (t[e + 1] = (n >>> 8) & 255));
  },
  ul = (t, e, n) => {
    ((t[e] = n & 255), (t[e + 1] = (n >>> 8) & 255), (t[e + 2] = (n >>> 16) & 255), (t[e + 3] = (n >>> 24) & 255));
  };
function IN(t) {
  const e = [],
    n = [];
  let i = 0;
  for (const [d, u] of Object.entries(t)) {
    const f = fl.encode(d),
      A = MN(u),
      p = new Uint8Array(30 + f.length);
    (ul(p, 0, 67324752),
      Rl(p, 4, 20),
      Rl(p, 6, 2048),
      Rl(p, 8, 0),
      ul(p, 14, A),
      ul(p, 18, u.length),
      ul(p, 22, u.length),
      Rl(p, 26, f.length),
      p.set(f, 30));
    const g = new Uint8Array(46 + f.length);
    (ul(g, 0, 33639248),
      Rl(g, 4, 20),
      Rl(g, 6, 20),
      Rl(g, 8, 2048),
      Rl(g, 10, 0),
      ul(g, 16, A),
      ul(g, 20, u.length),
      ul(g, 24, u.length),
      Rl(g, 28, f.length),
      ul(g, 42, i),
      g.set(f, 46),
      e.push(p, u),
      n.push(g),
      (i += p.length + u.length));
  }
  const o = (d) => d.reduce((u, f) => u + f.length, 0),
    r = new Uint8Array(o(e) + o(n) + 22);
  let c = 0;
  for (const d of [...e, ...n]) (r.set(d, c), (c += d.length));
  return (
    ul(r, c, 101010256),
    Rl(r, c + 8, n.length),
    Rl(r, c + 10, n.length),
    ul(r, c + 12, o(n)),
    ul(r, c + 16, o(e)),
    r
  );
}
async function DN(t) {
  const e = new DecompressionStream("deflate-raw"),
    n = new Blob([t]).stream().pipeThrough(e);
  return new Uint8Array(await new Response(n).arrayBuffer());
}
async function EN(t) {
  const e = new DataView(t.buffer, t.byteOffset, t.byteLength),
    n = new Map();
  let i = -1;
  for (let c = t.length - 22; c >= Math.max(0, t.length - 7e4); c--)
    if (e.getUint32(c, true) === 101010256) {
      i = c;
      break;
    }
  if (i < 0) throw new Error("Not a zip/xlsx file (no central directory).");
  const o = e.getUint16(i + 10, true);
  let r = e.getUint32(i + 16, true);
  for (let c = 0; c < o && e.getUint32(r, true) === 33639248; c++) {
    const d = e.getUint16(r + 10, true),
      u = e.getUint32(r + 20, true),
      f = e.getUint16(r + 28, true),
      A = e.getUint16(r + 30, true),
      p = e.getUint16(r + 32, true),
      g = e.getUint32(r + 42, true),
      m = sx.decode(t.subarray(r + 46, r + 46 + f)),
      w = e.getUint16(g + 26, true),
      v = e.getUint16(g + 28, true),
      y = g + 30 + w + v,
      x = t.subarray(y, y + u);
    if (d === 0) n.set(m, x);
    else if (d === 8) n.set(m, await DN(x));
    else throw new Error(`Unsupported zip compression method ${d} for ${m}`);
    r += 46 + f + A + p;
  }
  return n;
}
function FN(t) {
  let e = 0;
  for (const n of t)
    if (n >= "A" && n <= "Z") e = e * 26 + (n.charCodeAt(0) - 64);
    else break;
  return e - 1;
}
function H0(t) {
  return t
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (e, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, "&");
}
const lw = (t) => H0(t.replace(/<[^>]+>/g, ""));
async function readXlsx(t) {
  const e = await EN(t),
    n = (f) => {
      const A = e.get(f);
      return A ? sx.decode(A) : "";
    },
    i = [],
    o = n("xl/sharedStrings.xml");
  if (o) for (const f of o.matchAll(/<si>([\s\S]*?)<\/si>/g)) i.push(lw(f[1].replace(/<rPh>[\s\S]*?<\/rPh>/g, "")));
  const r = n("xl/workbook.xml"),
    c = n("xl/_rels/workbook.xml.rels"),
    d = new Map();
  for (const f of c.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const A = /Id="([^"]+)"/.exec(f[1])?.[1],
      p = /Target="([^"]+)"/.exec(f[1])?.[1];
    A && p && d.set(A, p.replace(/^\/?(xl\/)?/, ""));
  }
  const u = [];
  for (const f of r.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const A = H0(/name="([^"]*)"/.exec(f[1])?.[1] || ""),
      p = /r:id="([^"]+)"/.exec(f[1])?.[1] || "",
      g = d.get(p);
    if (!g) continue;
    const m = n(`xl/${g}`);
    if (!m) continue;
    const w = [];
    for (const v of m.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const y = [],
        x = +(/\br="(\d+)"/.exec(v[1])?.[1] || "0");
      for (; x > 0 && w.length < x - 1;) w.push([]);
      for (const k of (v[2] || "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const j = k[1],
          S = k[2] || "",
          N = /r="([A-Z]+)\d+"/.exec(j)?.[1] || "",
          D = /t="([^"]+)"/.exec(j)?.[1] || "",
          T = N ? FN(N) : y.length;
        let I = "";
        if (D === "s") {
          const M = +(/<v>([^<]*)<\/v>/.exec(S)?.[1] || "0");
          I = i[M] ?? "";
        } else
          D === "inlineStr"
            ? (I = lw(/<is>([\s\S]*?)<\/is>/.exec(S)?.[1] || ""))
            : D === "b"
              ? (I = /<v>1<\/v>/.test(S) ? "TRUE" : "FALSE")
              : (I = H0(/<v>([^<]*)<\/v>/.exec(S)?.[1] || ""));
        for (; y.length < T;) y.push("");
        y[T] = I;
      }
      w.push(y);
    }
    u.push({
      name: A,
      rows: w,
    });
  }
  return u;
}
function ix(t) {
  const e = [];
  let n = [],
    i = "",
    o = false;
  const r = t.replace(/^﻿/, ""),
    c =
      (
        r.split(`
`)[0] || ""
      ).split(";").length >
      (
        r.split(`
`)[0] || ""
      ).split(",").length
        ? ";"
        : ",";
  for (let d = 0; d < r.length; d++) {
    const u = r[d];
    if (o) {
      u === '"' ? (r[d + 1] === '"' ? ((i += '"'), d++) : (o = false)) : (i += u);
      continue;
    }
    u === '"'
      ? (o = true)
      : u === c
        ? (n.push(i), (i = ""))
        : u ===
            `
`
          ? (n.push(i.replace(/\r$/, "")), e.push(n), (n = []), (i = ""))
          : (i += u);
  }
  return (
    (i !== "" || n.length) && (n.push(i.replace(/\r$/, "")), e.push(n)),
    e.filter((d) => d.some((u) => u.trim() !== ""))
  );
}
const CELL_STYLE = {
    "": 0,
    title: 1,
    subtitle: 2,
    header: 3,
    headerAccent: 4,
    bold: 5,
    muted: 6,
    int: 7,
    num1: 8,
    num2: 9,
    pct: 10,
    pct1: 11,
    date: 12,
    datetime: 13,
    link: 14,
    good: 15,
    warn: 16,
    bad: 17,
    neutral: 18,
    wrap: 19,
    hours: 20,
    cell: 21,
    label: 22,
    kpi: 23,
  },
  e0 = "6236E0",
  wh = "140B2E",
  STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="6"><numFmt numFmtId="164" formatCode="0.0"/><numFmt numFmtId="165" formatCode="0.00"/><numFmt numFmtId="166" formatCode="0.0%"/><numFmt numFmtId="167" formatCode="dd-mmm-yyyy"/><numFmt numFmtId="168" formatCode="dd-mmm-yyyy hh:mm"/><numFmt numFmtId="169" formatCode="#,##0.0&quot; h&quot;"/></numFmts>
<fonts count="8">
<font><sz val="10"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="22"/><color rgb="FF${e0}"/><name val="Calibri"/><family val="2"/></font>
<font><sz val="9"/><color rgb="FF6D6689"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="10"/><name val="Calibri"/><family val="2"/></font>
<font><u/><sz val="10"/><color rgb="FF1F55E0"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF${e0}"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="12"/><color rgb="FF${wh}"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="8"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF${e0}"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF${wh}"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF4F3F8"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD8D6E2"/></left><right style="thin"><color rgb="FFD8D6E2"/></right><top style="thin"><color rgb="FFD8D6E2"/></top><bottom style="thin"><color rgb="FFD8D6E2"/></bottom><diagonal/></border><border><left style="medium"><color rgb="FF${wh}"/></left><right style="medium"><color rgb="FF${wh}"/></right><top style="medium"><color rgb="FF${wh}"/></top><bottom style="medium"><color rgb="FF${wh}"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="24">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="9" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="168" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="169" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="7" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
function Im(t) {
  let e = "",
    n = t;
  for (; n > 0;) (n--, (e = String.fromCharCode(65 + (n % 26)) + e), (n = Math.floor(n / 26)));
  return e || "A";
}
function rx(t) {
  if (t == null || t === "") return null;
  const e = typeof t == "number" ? t : +new Date(t);
  return Number.isFinite(e) ? e / 864e5 + 25569 : null;
}
function BN(t, e = "A1") {
  return `'${t.replace(/'/g, "''")}'!${e}`;
}
const cw = (t) =>
  t
    .replace(/[\[\]:*?/\\]/g, " ")
    .trim()
    .slice(0, 31) || "Sheet";
function _N(t, e, n = 0) {
  let i,
    o = "",
    r;
  e != null && typeof e == "object" ? ((i = e.v), (o = e.s || ""), (r = e.link)) : (i = e);
  const c = o ? CELL_STYLE[o] : n,
    d = c ? ` s="${c}"` : "";
  if (i == null || i === "")
    return {
      xml: c ? `<c r="${t}"${d}/>` : "",
      link: r,
    };
  if (typeof i == "number")
    return {
      xml: Number.isFinite(i)
        ? `<c r="${t}"${d}><v>${i}</v></c>`
        : `<c r="${t}"${d} t="inlineStr"><is><t>${escapeXml(String(i))}</t></is></c>`,
      link: r,
    };
  if (typeof i == "boolean")
    return {
      xml: `<c r="${t}"${d} t="b"><v>${i ? 1 : 0}</v></c>`,
      link: r,
    };
  const f = String(i).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
  return {
    xml: `<c r="${t}"${d} t="inlineStr"><is><t${/^\s|\s$|\n/.test(f) ? ' xml:space="preserve"' : ""}>${escapeXml(f)}</t></is></c>`,
    link: r,
  };
}
function $N(t, e) {
  const n = [],
    i = [];
  let o = 1;
  const r = t.bodyFrom ?? (t.freeze ? t.freeze + 1 : 0);
  t.rows.forEach((y, x) => {
    const k = [],
      j = r && x + 1 >= r && y.length ? CELL_STYLE.cell : 0;
    (y.forEach((N, D) => {
      const T = `${Im(D + 1)}${x + 1}`,
        { xml: I, link: M } = _N(T, N, j);
      if ((I && k.push(I), M)) {
        const z = N !== null && typeof N == "object" ? N.v : N;
        i.push({
          ref: T,
          loc: M,
          display: String(z ?? ""),
        });
      }
    }),
      (o = Math.max(o, y.length)));
    const S = t.rowHeights?.[x + 1];
    n.push(`<row r="${x + 1}"${S ? ` ht="${S}" customHeight="1"` : ""}>${k.join("")}</row>`);
  });
  const c = `A1:${Im(o)}${Math.max(1, t.rows.length)}`,
    d = t.widths?.length
      ? `<cols>${t.widths.map((y, x) => `<col min="${x + 1}" max="${x + 1}" width="${y}" customWidth="1"/>`).join("")}</cols>`
      : "",
    u = `workbookViewId="0"${t.zoom ? ` zoomScale="${t.zoom}" zoomScaleNormal="${t.zoom}"` : ""}${t.gridlines === false ? ' showGridLines="0"' : ""}`,
    f = t.freeze
      ? `<sheetViews><sheetView ${u}><pane ySplit="${t.freeze}" topLeftCell="A${t.freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${t.freeze + 1}" sqref="A${t.freeze + 1}"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView ${u}/></sheetViews>`,
    A = t.filterRow || t.freeze || 1,
    p = t.autoFilter && t.rows.length > A ? `<autoFilter ref="A${A}:${Im(o)}${t.rows.length}"/>` : "",
    g = t.merges?.length
      ? `<mergeCells count="${t.merges.length}">${t.merges.map((y) => `<mergeCell ref="${y}"/>`).join("")}</mergeCells>`
      : "",
    m = t.validations?.length
      ? `<dataValidations count="${t.validations.length}">${t.validations.map((y) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Not in list" error="Choose a value from the list." sqref="${y.range}"><formula1>"${escapeXml(y.list.join(","))}"</formula1></dataValidation>`).join("")}</dataValidations>`
      : "",
    w = i.length
      ? `<hyperlinks>${i.map((y) => `<hyperlink ref="${y.ref}" location="${escapeXml(y.loc)}" display="${escapeXml(y.display)}"/>`).join("")}</hyperlinks>`
      : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${t.tabColor ? `<sheetPr><tabColor rgb="FF${t.tabColor.replace("#", "")}"/></sheetPr>` : ""}<dimension ref="${c}"/>${f}<sheetFormatPr defaultRowHeight="15"/>${d}<sheetData>${n.join("")}</sheetData>${p}${g}${m}${w}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>${e ? `<drawing r:id="${e}"/>` : ""}</worksheet>`;
}
const Am = 9525;
function PN(t, e) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${t
    .map((i, o) => {
      const [r, c] = i.offsetPx || [4, 4],
        d = Math.round(i.widthPx * Am),
        u = Math.round(i.heightPx * Am);
      return `<xdr:oneCellAnchor><xdr:from><xdr:col>${i.col}</xdr:col><xdr:colOff>${r * Am}</xdr:colOff><xdr:row>${i.row}</xdr:row><xdr:rowOff>${c * Am}</xdr:rowOff></xdr:from><xdr:ext cx="${d}" cy="${u}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${o + 2}" name="Picture ${o + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${e[o]}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${d}" cy="${u}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    })
    .join("")}</xdr:wsDr>`;
}
function RN(t) {
  const e = /^data:image\/(png|jpeg|jpg|gif);base64,(.*)$/i.exec(t);
  if (!e) throw new Error("Sheet images must be base64 data URLs (png/jpeg)");
  const n = atob(e[2]),
    i = new Uint8Array(n.length);
  for (let o = 0; o < n.length; o++) i[o] = n.charCodeAt(o);
  return {
    bytes: i,
    ext: e[1].toLowerCase() === "jpg" ? "jpeg" : e[1].toLowerCase(),
  };
}
function writeXlsx(t, e = {}) {
  const n = new Set(),
    i = t
      .filter((p) => p.name !== "How to read")
      .map((p) => {
        let g = cw(p.name),
          m = 2;
        for (; n.has(g.toLowerCase());) g = `${cw(p.name).slice(0, 28)} ${m++}`;
        return (
          n.add(g.toLowerCase()),
          {
            ...p,
            name: g,
          }
        );
      }),
    o = {},
    r = i.some((p) => p.autoFilter),
    c = new Map(),
    d = [];
  i.forEach((p, g) => {
    if (!p.images?.length) return;
    const m = [],
      w = [];
    (p.images.forEach((v, y) => {
      let x = c.get(v.dataUrl);
      if (!x) {
        const { bytes: k, ext: j } = RN(v.dataUrl);
        ((x = {
          file: `image${c.size + 1}.${j}`,
          ext: j,
        }),
          c.set(v.dataUrl, x),
          (o[`xl/media/${x.file}`] = k));
      }
      (m.push(`rId${y + 1}`),
        w.push(
          `<Relationship Id="rId${y + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${x.file}"/>`,
        ));
    }),
      d.push({
        sheetIndex: g,
        xml: PN(p.images, m),
        rels: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${w.join("")}</Relationships>`,
      }));
  });
  const u = [...new Set([...c.values()].map((p) => p.ext))];
  ((o["[Content_Types].xml"] = fl.encode(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${u.map((p) => `<Default Extension="${p}" ContentType="image/${p}"/>`).join("")}${d.map((p, g) => `<Override PartName="/xl/drawings/drawing${g + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join("")}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${i.map((p, g) => `<Override PartName="/xl/worksheets/sheet${g + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
  )),
    (o["_rels/.rels"] = fl.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>',
    )));
  const f = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  ((o["docProps/core.xml"] = fl.encode(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(e.title || "Xerbrij")}</dc:title><dc:creator>${escapeXml(preparedOr())}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${f}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${f}</dcterms:modified></cp:coreProperties>`,
  )),
    (o["docProps/app.xml"] = fl.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Xerbrij</Application><Company>${za(brandNow().company)}</Company></Properties>',
    )));
  const A = r
    ? `<definedNames>${i.map((p, g) => (p.autoFilter && p.rows.length > (p.filterRow || p.freeze || 1) ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${g}" hidden="1">${escapeXml(`'${p.name.replace(/'/g, "''")}'`)}!$A$${p.filterRow || p.freeze || 1}:$${Im(Math.max(1, ...p.rows.map((m) => m.length)))}$${p.rows.length}</definedName>` : "")).join("")}</definedNames>`
    : "";
  return (
    (o["xl/workbook.xml"] = fl.encode(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="16000"/></bookViews><sheets>${i.map((p, g) => `<sheet name="${escapeXml(p.name)}" sheetId="${g + 1}" r:id="rId${g + 1}"/>`).join("")}</sheets>${A}</workbook>`,
    )),
    (o["xl/_rels/workbook.xml.rels"] = fl.encode(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${i.map((p, g) => `<Relationship Id="rId${g + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${g + 1}.xml"/>`).join("")}<Relationship Id="rId${i.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    )),
    (o["xl/styles.xml"] = fl.encode(STYLES_XML)),
    i.forEach((p, g) => {
      const m = d.findIndex((w) => w.sheetIndex === g);
      ((o[`xl/worksheets/sheet${g + 1}.xml`] = fl.encode($N(p, m >= 0 ? "rIdDr1" : undefined))),
        m >= 0 &&
          ((o[`xl/worksheets/_rels/sheet${g + 1}.xml.rels`] = fl.encode(
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdDr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${m + 1}.xml"/></Relationships>`,
          )),
          (o[`xl/drawings/drawing${m + 1}.xml`] = fl.encode(d[m].xml)),
          (o[`xl/drawings/_rels/drawing${m + 1}.xml.rels`] = fl.encode(d[m].rels))));
    }),
    IN(o)
  );
}
const headerCell = (t, e = false) => ({
    v: t,
    s: e ? "headerAccent" : "header",
  }),
  titleCell = (t) => ({
    v: t,
    s: "title",
  }),
  subtitleCell = (t) => ({
    v: t,
    s: "subtitle",
  }),
  boldCell = (t) => ({
    v: t,
    s: "bold",
  }),
  yn = (t) =>
    t == null || !Number.isFinite(t)
      ? ""
      : {
          v: Math.round(t * 10) / 10,
          s: "num1",
        },
  bs = (t) =>
    t == null || !Number.isFinite(t)
      ? ""
      : {
          v: Math.round(t * 100) / 100,
          s: "num2",
        },
  Ws = (t) =>
    t == null || !Number.isFinite(t)
      ? ""
      : {
          v: Math.round(t),
          s: "int",
        },
  Er = (t) =>
    t == null || !Number.isFinite(t)
      ? ""
      : {
          v: Math.round(t * 1e3) / 1e5,
          s: "pct1",
        },
  Yn = (t) => {
    const e = rx(t);
    return e == null
      ? ""
      : {
          v: e,
          s: "date",
        };
  },
  Om = (t) => {
    const e = rx(t);
    return e == null
      ? ""
      : {
          v: e,
          s: "datetime",
        };
  },
  y1 = (t, e, n = "A1") => ({
    v: t,
    s: "link",
    link: BN(e, n),
  }),
  Ks = (t, e) => ({
    v: t,
    s: e,
  });
const ir = (t) => ({
    v: t,
    s: "label",
  }),
  pl = (t) => ({
    v: t,
    s: "kpi",
  });
function guideSheet(t) {
  const e = sheetHeader(t.title || "HOW TO READ THIS WORKBOOK", t.intro),
    n = [...e.rows, []];
  if (t.sections?.length) {
    n.push([headerCell("Sheet"), headerCell("What it shows")]);
    for (const [i, o] of t.sections)
      n.push([
        boldCell(i),
        {
          v: o,
          s: "wrap",
        },
      ]);
    n.push([]);
  }
  n.push([headerCell("Term"), headerCell("Meaning")]);
  for (const [i, o] of t.terms)
    n.push([
      boldCell(i),
      {
        v: o,
        s: "wrap",
      },
    ]);
  if (t.notes?.length) {
    n.push([], [headerCell("Reading notes"), headerCell("")]);
    for (const i of t.notes)
      n.push([
        "",
        {
          v: i,
          s: "wrap",
        },
      ]);
  }
  return {
    name: "How to read",
    rows: n,
    widths: [34, 120],
    images: e.images,
    merges: e.merges,
    rowHeights: e.rowHeights,
    gridlines: false,
  };
}
export {
  readXlsx,
  ix,
  writeXlsx,
  headerCell,
  titleCell,
  subtitleCell,
  boldCell,
  yn,
  bs,
  Ws,
  Er,
  Yn,
  Om,
  y1,
  Ks,
  ir,
  pl,
  guideSheet,
};
