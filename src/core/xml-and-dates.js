function toNumber(t, e = 0) {
  const n = Number(t);
  return Number.isFinite(n) ? n : e;
}
function toIsoDateTime(t) {
  if (!t) return "";
  const e = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(t).trim());
  return e ? `${e[1]}-${e[2]}-${e[3]}T${e[4] || "00"}:${e[5] || "00"}:${e[6] || "00"}` : String(t).trim();
}
function parseDateTime(t) {
  if (!t) return NaN;
  const e = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(t);
  return e ? Date.UTC(+e[1], +e[2] - 1, +e[3], +(e[4] || 0), +(e[5] || 0), +(e[6] || 0)) : NaN;
}
function formatDateTime(t) {
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 19) : "";
}
function parseIsoDuration(t) {
  if (!t) return 0;
  const e =
    /^(-)?P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(
      t.trim(),
    );
  if (!e) return toNumber(t);
  const n = (o) => toNumber(e[o]),
    i = n(2) * 8760 + n(3) * 720 + n(4) * 168 + n(5) * 24 + n(6) + n(7) / 60 + n(8) / 3600;
  return e[1] ? -i : i;
}
function formatIsoDuration(t) {
  const e = Math.max(0, t || 0),
    n = Math.round(e * 3600),
    i = Math.floor(n / 3600),
    o = Math.floor((n % 3600) / 60),
    r = n % 60;
  return `PT${i}H${o}M${r}S`;
}
function escapeXml(t) {
  return String(t ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}
function htmlToText(t) {
  return (t || "")
    .replace(
      /\x7f/g,
      `
`,
    )
    .replace(
      /<br\s*\/?>/gi,
      `
`,
    )
    .replace(
      /<\/p>/gi,
      `
`,
    )
    .replace(
      /<\/div>/gi,
      `
`,
    )
    .replace(
      /<\/li>/gi,
      `
`,
    )
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(
      /[ \t]+\n/g,
      `
`,
    )
    .replace(
      /\n{3,}/g,
      `

`,
    )
    .trim();
}
function parseXml(t) {
  const e = new DOMParser().parseFromString(t, "application/xml"),
    n = e.getElementsByTagName("parsererror");
  if (n && n.length) throw new Error("The XML file is malformed and could not be parsed.");
  return e;
}
function xmlChild(t, e) {
  if (!t) return null;
  const n = t.childNodes;
  for (let i = 0; i < n.length; i++) {
    const o = n[i];
    if (o.nodeType === 1 && (o.localName === e || o.nodeName === e)) return o;
  }
  return null;
}
function xmlChildren(t, e) {
  const n = [];
  if (!t) return n;
  const i = t.childNodes;
  for (let o = 0; o < i.length; o++) {
    const r = i[o];
    r.nodeType === 1 && (r.localName === e || r.nodeName === e) && n.push(r);
  }
  return n;
}
function xmlText(t, e, n = "") {
  const i = xmlChild(t, e);
  return i && i.textContent != null ? i.textContent : n;
}
function xmlFlag(t) {
  return t === "1" || t === "true" || t === "True";
}
export {
  toNumber,
  toIsoDateTime,
  parseDateTime,
  formatDateTime,
  parseIsoDuration,
  formatIsoDuration,
  escapeXml,
  htmlToText,
  parseXml,
  xmlChild,
  xmlChildren,
  xmlText,
  xmlFlag,
};
