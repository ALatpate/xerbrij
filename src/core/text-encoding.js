const CODE_PAGES = [
    {
      value: "cp1252",
      label: "Western European (Windows-1252)",
      hint: "P6 on English, Irish, Spanish, Italian, French or German Windows",
    },
    {
      value: "cp1250",
      label: "Central European (Windows-1250)",
      hint: "P6 on Polish, Czech, Hungarian or Croatian Windows",
    },
    {
      value: "utf8",
      label: "UTF-8",
      hint: "Only for tools that read XER as UTF-8 — P6 itself does not",
    },
  ],
  Jj = [
    8364, -1, 8218, 402, 8222, 8230, 8224, 8225, 710, 8240, 352, 8249, 338, -1, 381, -1, -1, 8216, 8217, 8220, 8221,
    8226, 8211, 8212, 732, 8482, 353, 8250, 339, -1, 382, 376,
  ],
  Gj = [
    8364, -1, 8218, -1, 8222, 8230, 8224, 8225, -1, 8240, 352, 8249, 346, 356, 381, 377, -1, 8216, 8217, 8220, 8221,
    8226, 8211, 8212, -1, 8482, 353, 8250, 347, 357, 382, 378, 160, 711, 728, 321, 164, 260, 166, 167, 168, 169, 350,
    171, 172, 173, 174, 379, 176, 177, 731, 322, 180, 181, 182, 183, 184, 261, 351, 187, 317, 733, 318, 380, 340, 193,
    194, 258, 196, 313, 262, 199, 268, 201, 280, 203, 282, 205, 206, 270, 272, 323, 327, 211, 212, 336, 214, 215, 344,
    366, 218, 368, 220, 221, 354, 223, 341, 225, 226, 259, 228, 314, 263, 231, 269, 233, 281, 235, 283, 237, 238, 271,
    273, 324, 328, 243, 244, 337, 246, 247, 345, 367, 250, 369, 252, 253, 355, 729,
  ],
  cb = new Map();
function codePageDecoder(t) {
  let e = cb.get(t);
  if (e) return e;
  const n = [];
  for (let o = 0; o < 128; o++) n.push(o);
  for (let o = 128; o < 256; o++) {
    const r = t === "cp1252" ? (o < 160 ? Jj[o - 128] : o) : Gj[o - 128];
    n.push(r < 0 ? 65533 : r);
  }
  const i = new Map();
  for (let o = 0; o < 256; o++) n[o] !== 65533 && i.set(n[o], o);
  return (
    (e = {
      decode: n,
      encode: i,
    }),
    cb.set(t, e),
    e
  );
}
function Th(t) {
  const e = String(t || "cp1252")
    .toLowerCase()
    .replace(/[-_\s]/g, "");
  return e === "utf8" ? "utf8" : e === "cp1250" || e === "windows1250" || e === "1250" ? "cp1250" : "cp1252";
}
function Kj(t) {
  try {
    return (
      new TextDecoder("utf-8", {
        fatal: true,
      }).decode(t),
      true
    );
  } catch {
    return false;
  }
}
function decodeText(t, e) {
  if (e === "utf8") return new TextDecoder("utf-8").decode(t);
  const i = codePageDecoder(e).decode;
  let o = "";
  const r = 8192;
  for (let c = 0; c < t.length; c += r) {
    const d = [],
      u = Math.min(t.length, c + r);
    for (let f = c; f < u; f++) d.push(i[t[f]]);
    o += String.fromCharCode(...d);
  }
  return o;
}
const Xj = {
    8594: "->",
    8592: "<-",
    8658: "=>",
    8596: "<->",
    8805: ">=",
    8804: "<=",
    8800: "!=",
    8776: "~",
    8722: "-",
    8208: "-",
    8209: "-",
    8210: "-",
    8213: "-",
    8201: " ",
    8202: " ",
    8194: " ",
    8195: " ",
    8196: " ",
    8197: " ",
    8198: " ",
    8199: " ",
    8200: " ",
    8239: " ",
    8287: " ",
    12288: " ",
    8203: "",
    8204: "",
    8205: "",
    65279: "",
    10003: "v",
    10004: "v",
    10007: "x",
    10008: "x",
    8230: "...",
    8482: "TM",
    8364: "EUR",
    8242: "'",
    8243: '"',
    321: "L",
    322: "l",
    216: "O",
    248: "o",
    272: "D",
    273: "d",
    208: "D",
    240: "d",
    222: "Th",
    254: "th",
    294: "H",
    295: "h",
    305: "i",
    312: "k",
    358: "T",
    359: "t",
    330: "N",
    331: "n",
    338: "OE",
    339: "oe",
    198: "AE",
    230: "ae",
    223: "ss",
    306: "IJ",
    307: "ij",
  },
  db = new Map();
function n1(t, e, n) {
  const i = n.get(t);
  if (i != null) return i;
  let o;
  const r = Xj[t];
  if ((r != null && [...r].every((c) => e.encode.has(c.codePointAt(0))) && (o = r), o == null)) {
    const c = String.fromCodePoint(t)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    c && c !== String.fromCodePoint(t) && [...c].every((d) => e.encode.has(d.codePointAt(0))) && (o = c);
  }
  return (o == null && (o = "?"), n.set(t, o), o);
}
function s1(t) {
  let e = db.get(t);
  return (e || ((e = new Map()), db.set(t, e)), e);
}
function encodeXer(t, e) {
  const n = new Map(),
    i = new Map();
  if (e === "utf8")
    return {
      bytes: new TextEncoder().encode(t),
      lost: n,
      substituted: i,
    };
  const o = codePageDecoder(e),
    r = s1(e);
  let c = new Uint8Array(t.length + 16),
    d = 0;
  const u = (f) => {
    if (d >= c.length) {
      const A = new Uint8Array(c.length * 2);
      (A.set(c), (c = A));
    }
    c[d++] = f;
  };
  for (let f = 0; f < t.length; f++) {
    const A = t.codePointAt(f);
    A > 65535 && f++;
    const p = o.encode.get(A);
    if (p != null) {
      u(p);
      continue;
    }
    const g = String.fromCodePoint(A),
      m = n1(A, o, r);
    if (m === "?") (u(63), n.set(g, (n.get(g) || 0) + 1));
    else {
      i.set(g, m);
      for (const w of m) u(o.encode.get(w.codePointAt(0)));
    }
  }
  return {
    bytes: c.slice(0, d),
    lost: n,
    substituted: i,
  };
}
function eS(t, e) {
  if (e === "utf8" || !/[^\x00-\x7f]/.test(t)) return t;
  const n = codePageDecoder(e),
    i = s1(e);
  let o = "";
  for (let r = 0; r < t.length; r++) {
    const c = t.codePointAt(r);
    (c > 65535 && r++, (o += n.encode.has(c) ? String.fromCodePoint(c) : n1(c, n, i)));
  }
  return o;
}
function tS(t, e) {
  if (e === "utf8") return [];
  const n = codePageDecoder(e),
    i = s1(e),
    o = new Map();
  for (const r of t) {
    const c = r.codePointAt(0);
    c > 127 && !n.encode.has(c) && !o.has(r) && o.set(r, n1(c, n, i));
  }
  return [...o.entries()].map(([r, c]) => `${r}→${c}`);
}
function nS(t, e) {
  if (e === "utf8") return [];
  const n = codePageDecoder(e),
    i = new Set();
  for (const o of t) {
    const r = o.codePointAt(0);
    r > 127 && !n.encode.has(r) && i.add(o);
  }
  return [...i];
}
function detectCodePage(t, e = "cp1252") {
  let n = false;
  for (let o = 0; o < t.length; o++)
    if (t[o] > 127) {
      n = true;
      break;
    }
  if (!n)
    return {
      text: decodeText(t, "cp1252"),
      encoding: "utf8",
      nonAscii: n,
    };
  if (Kj(t))
    return {
      text: new TextDecoder("utf-8").decode(t),
      encoding: "utf8",
      nonAscii: n,
    };
  const i = e === "utf8" ? "cp1252" : e;
  return {
    text: decodeText(t, i),
    encoding: i,
    nonAscii: n,
  };
}
export { CODE_PAGES, Th, decodeText, encodeXer, eS, tS, nS, detectCodePage };
