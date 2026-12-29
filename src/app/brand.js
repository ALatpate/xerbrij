import { preparedByText } from "./identity.js";
import { PDF_COLOURS } from "../reports/pdf.js";
import { boldCell, subtitleCell, titleCell } from "../reports/xlsx.js";
/* ===== who the reports are from: company name, logo and colour, kept in this browser only ===== */
const APP_NAME = "Xerbrij",
  CREDIT = "Made with Xerbrij, free and open source",
  REPO_URL = "https://github.com/ALatpate/xerbrij";
const HTML_COLOURS = {
    ink: "#140b2e",
    accent: "#6c3ff0",
    signal: "#0fb5a0",
    muted: "#6d6689",
    line: "#e6e3ef",
  },
  APP_VERSION = "v1.0",
  IDENTITY_KEY = "xerbrij.identity.v1",
  IDENTITY_EVENT = "xerbrij:identity";
const BRAND_ACCENT = "#6c3ff0",
  hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  isHex = (h) => /^#[0-9a-f]{6}$/i.test(h || "");
/* the logo is only ever a data URL that this page drew itself, so nothing else can get into a report */
function brandNow() {
  const i = readIdentity();
  return {
    company: (i?.company || "").trim(),
    logo: /^data:image\/png;base64,/.test(i?.logo || "") ? i.logo : "",
    logoW: i?.logoW || 0,
    logoH: i?.logoH || 0,
    accent: isHex(i?.accent) ? i.accent : BRAND_ACCENT,
  };
}
const reportCredit = () => {
  const b = brandNow();
  return b.company ? `${b.company} · ${CREDIT}` : CREDIT;
};
const fitInto = (w, h, W, H) => {
  const k = Math.min(W / w, H / h);
  return [w * k, h * k];
};
function applyBrand() {
  const b = brandNow();
  PDF_COLOURS.accent = hexRgb(b.accent);
  HTML_COLOURS.accent = b.accent;
  return b;
}
/* top left of every PDF page: the logo, or the company name, or nothing. Returns where the title starts */
function drawBrand(f) {
  const b = brandNow(),
    x = f.m.l;
  if (b.logo) {
    const [w, h] = fitInto(b.logoW, b.logoH, 34, 8.4);
    f.doc.addImage(b.logo, "PNG", x, 5.2 + (8.4 - h) / 2, w, h);
    return x + w + 5;
  }
  if (b.company) {
    f.font("bold", 10.5, PDF_COLOURS.accent);
    const t = f.doc.splitTextToSize(b.company, 70)[0];
    f.doc.text(t, x, 11.3);
    return x + f.doc.getTextWidth(t) + 5;
  }
  return x;
}
/* the same for HTML reports */
const brandHtml = () => {
  const b = brandNow(),
    esc = (v) =>
      String(v ?? "").replace(
        /[&<>"]/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
          })[c],
      );
  return `${b.logo ? `<img src="${b.logo}" alt="${esc(b.company || "Company logo")}">` : ""}${b.company ? `<b>${esc(b.company)}</b>` : ""}${CREDIT}`;
};
/* the first two rows of every Excel sheet */
function sheetHeader(t, e) {
  const b = brandNow(),
    im = b.logo
      ? (() => {
          const [w, h] = fitInto(b.logoW, b.logoH, 112, 34);
          return [
            {
              dataUrl: b.logo,
              col: 0,
              row: 0,
              widthPx: Math.round(w),
              heightPx: Math.round(h),
              offsetPx: [6, Math.max(4, Math.round((55 * 1.33 - h) / 2))],
            },
          ];
        })()
      : [];
  return {
    rows: [
      [b.logo ? "" : boldCell(b.company), titleCell(t)],
      ["", subtitleCell(e)],
    ],
    images: im,
    merges: ["A1:A2"],
    rowHeights: {
      1: 33,
      2: 22,
    },
  };
}
function readIdentity() {
  try {
    const t = localStorage.getItem(IDENTITY_KEY),
      e = t && JSON.parse(t);
    if (e && typeof e.firstName === "string")
      return {
        firstName: e.firstName,
        lastName: e.lastName || "",
        role: e.role || "",
        company: e.company || "",
        logo: e.logo || "",
        logoW: +e.logoW || 0,
        logoH: +e.logoH || 0,
        accent: e.accent || "",
        since: e.since || new Date().toISOString(),
      };
  } catch {}
  return null;
}
function saveIdentity(t) {
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(t));
  } catch {}
  applyBrand();
  window.dispatchEvent(new Event(IDENTITY_EVENT));
}
function clearIdentity() {
  try {
    localStorage.removeItem(IDENTITY_KEY);
  } catch {}
  applyBrand();
  window.dispatchEvent(new Event(IDENTITY_EVENT));
}
const fullName = (t) => (t ? `${t.firstName.trim()} ${t.lastName.trim()}`.trim() : ""),
  nameAndRole = (t) => (t && fullName(t) ? `${fullName(t)}${t.role.trim() ? `, ${t.role.trim()}` : ""}` : "");
/* redraw an uploaded picture as a small PNG. This drops scripts in SVG files and any hidden data such as a photo's location */
async function readLogo(file) {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) throw new Error("Use a PNG, JPG, WebP or SVG picture.");
  if (file.size > 8e6) throw new Error("That picture is over 8 MB. Use a smaller one.");
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, no) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => no(new Error("That picture could not be read."));
        i.src = url;
      }),
      w0 = im.naturalWidth || 600,
      h0 = im.naturalHeight || 200,
      k = Math.min(1, 720 / w0, 360 / h0),
      up = file.type === "image/svg+xml" ? Math.min(720 / w0, 360 / h0) : k,
      cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w0 * up));
    cv.height = Math.max(1, Math.round(h0 * up));
    const c = cv.getContext("2d", {
      willReadFrequently: true,
    });
    c.drawImage(im, 0, 0, cv.width, cv.height);
    /* trim empty edges so the logo fills its space */
    const d = c.getImageData(0, 0, cv.width, cv.height).data,
      W = cv.width,
      H = cv.height,
      bg = [d[0], d[1], d[2], d[3]],
      same = (i) =>
        (d[i + 3] < 10 && bg[3] < 10) ||
        Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) + Math.abs(d[i + 3] - bg[3]) <
          24;
    let x0 = W,
      x1 = -1,
      y0 = H,
      y1 = -1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (!same((y * W + x) * 4)) {
          x < x0 && (x0 = x);
          x > x1 && (x1 = x);
          y < y0 && (y0 = y);
          y > y1 && (y1 = y);
        }
    if (x1 < x0) {
      x0 = 0;
      y0 = 0;
      x1 = W - 1;
      y1 = H - 1;
    }
    const o = document.createElement("canvas");
    o.width = x1 - x0 + 1;
    o.height = y1 - y0 + 1;
    o.getContext("2d").drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return {
      logo: o.toDataURL("image/png"),
      logoW: o.width,
      logoH: o.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
const preparedOr = () => preparedByText() || brandNow().company || APP_NAME;
export {
  APP_NAME,
  CREDIT,
  REPO_URL,
  HTML_COLOURS,
  APP_VERSION,
  IDENTITY_EVENT,
  BRAND_ACCENT,
  brandNow,
  reportCredit,
  drawBrand,
  brandHtml,
  sheetHeader,
  readIdentity,
  saveIdentity,
  clearIdentity,
  fullName,
  nameAndRole,
  readLogo,
  preparedOr,
};
