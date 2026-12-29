/*
 * Reader for Microsoft Project .mpp files.
 * Its knowledge of the file layout follows MPXJ (https://github.com/joniles/mpxj),
 * Copyright (c) Packwood Software and the MPXJ contributors.
 * JavaScript version Copyright (c) 2026 Aniket Latpate.
 *
 * SPDX-License-Identifier: LGPL-2.1-or-later
 * This one file is under the GNU Lesser General Public License, version 2.1 or later.
 * See LICENSE-LGPL-2.1.txt. The rest of the project is MIT.
 */
import CFB from "cfb";
import { xbCalFrom, xbDate } from "./mpp-schedule.js";
import { calendarToXer } from "../xer/dates-and-calendars.js";
const readInt32 = (t, e) => (e + 4 <= t.length ? t[e] | (t[e + 1] << 8) | (t[e + 2] << 16) | (t[e + 3] << 24) : 0),
  readUInt16 = (t, e) => (e + 2 <= t.length ? t[e] | (t[e + 1] << 8) : 0),
  readDouble = (t, e) => {
    const n = readUInt16(t, e);
    return n & 32768 ? n - 65536 : n;
  },
  mppDate = (t, e) => (e + 8 <= t.length ? new DataView(t.buffer, t.byteOffset + e, 8).getFloat64(0, true) : 0),
  MPP_EPOCH = Date.UTC(1983, 11, 31);
function readTimestamp(t, e) {
  if (e + 4 > t.length) return "";
  const n = readUInt16(t, e + 2);
  if (n <= 1 || n === 65535) return "";
  let i = readUInt16(t, e);
  i === 65535 && (i = 0);
  const o = MPP_EPOCH + n * 864e5 + i * 6e3;
  return new Date(o).toISOString().slice(0, 19);
}
function readDay(t, e) {
  const n = readUInt16(t, e);
  return n === 65535 ? "" : new Date(MPP_EPOCH + n * 864e5).toISOString().slice(0, 10);
}
function readUtf16(t, e) {
  let n = e;
  for (; n + 1 < t.length && !(t[n] === 0 && t[n + 1] === 0);) n += 2;
  if (n <= e) return "";
  let i = "";
  for (let o = e; o < n; o += 2) i += String.fromCharCode(t[o] | (t[o + 1] << 8));
  return i;
}
function readAscii(t, e) {
  let n = "";
  for (let i = e; i < t.length && t[i] !== 0; i++) n += String.fromCharCode(t[i]);
  return n;
}
class FixedMeta {
  items = [];
  itemCount = 0;
  constructor(e, n) {
    if (e.length < 16) return;
    this.itemCount = readInt32(e, 8);
    const i = Math.floor((e.length - 16) / n);
    for (let o = 0; o < i; o++) this.items.push(e.subarray(16 + o * n, 16 + (o + 1) * n));
  }
  get adjustedItemCount() {
    return this.items.length;
  }
  static chooseSize(e, n, i) {
    const o = e.length - 16;
    let r = i[0],
      c = -1 / 0;
    for (const d of i)
      if (o % d === 0) {
        if (o / d === n) return d;
        const u = n * d - o;
        u <= 0 && u > c && ((r = d), (c = u));
      }
    return r;
  }
}
class FixedData {
  items = [];
  offsets = [];
  constructor(e, n, i, o = 0) {
    const r = e.adjustedItemCount;
    for (let c = 0; c < r; c++) {
      const d = readInt32(e.items[c], 4);
      if (d < 0 || d > n.length) {
        (this.items.push(null), this.offsets.push(-1));
        continue;
      }
      let u = c + 1 === r ? n.length - d : readInt32(e.items[c + 1], 4) - d;
      u === 0 && (u = o);
      const f = n.length - d;
      ((u < 0 || u > f) && (u = i === 0 ? f : Math.min(i, f)),
        i !== 0 && u > i && (u = i),
        this.items.push(u > 0 ? n.subarray(d, d + u) : null),
        this.offsets.push(d));
    }
  }
  static fixedSize(e, n) {
    const i = Object.create(FixedData.prototype);
    ((i.items = []), (i.offsets = []));
    const o = Math.floor(n.length / e);
    for (let r = 0; r < o; r++) (i.items.push(n.subarray(r * e, (r + 1) * e)), i.offsets.push(r * e));
    return i;
  }
  indexFromOffset(e) {
    return this.offsets.indexOf(e);
  }
}
class VarMeta {
  table = new Map();
  offsets = [];
  constructor(e) {
    if (e.length < 24) return;
    const n = readInt32(e, 8);
    let i = 24;
    for (let o = 0; o < n && i + 12 <= e.length; o++, i += 12) {
      const r = readInt32(e, i),
        c = readInt32(e, i + 4),
        d = readUInt16(e, i + 8);
      ((this.table.get(r) || this.table.set(r, new Map()).get(r)).set(d, c), this.offsets.push(c));
    }
    this.offsets.sort((o, r) => o - r);
  }
  offset(e, n) {
    return this.table.get(e)?.get(n);
  }
  has(e) {
    return this.table.has(e);
  }
}
class Var2Data {
  constructor(e, n) {
    this.meta = e;
    for (const i of e.offsets) {
      if (i >= n.length || this.map.has(i)) continue;
      const o = readInt32(n, i);
      o < 0 || i + 4 + o > n.length || this.map.set(i, n.subarray(i + 4, i + 4 + o));
    }
  }
  meta;
  map = new Map();
  bytes(e, n) {
    const i = this.meta.offset(e, n);
    return i == null ? undefined : this.map.get(i);
  }
  str(e, n) {
    const i = this.bytes(e, n);
    return i ? readUtf16(i, 0) : "";
  }
  ascii(e, n) {
    const i = this.bytes(e, n);
    return i ? readAscii(i, 0) : "";
  }
  int(e, n) {
    const i = this.bytes(e, n);
    return i && i.length >= 4 ? readInt32(i, 0) : 0;
  }
  short(e, n) {
    const i = this.bytes(e, n);
    return i && i.length >= 2 ? readDouble(i, 0) : 0;
  }
  dbl(e, n) {
    const i = this.bytes(e, n);
    return i && i.length >= 8 ? mppDate(i, 0) : 0;
  }
  date(e, n) {
    const i = this.bytes(e, n);
    return i && i.length >= 4 ? readTimestamp(i, 0) : "";
  }
}
class PropsBlock {
  map = new Map();
  constructor(e) {
    if (e.length < 16) return;
    const n = readUInt16(e, 12);
    let i = 16,
      o = 0;
    for (; o < n && i + 12 <= e.length;) {
      const r = readInt32(e, i),
        c = readInt32(e, i + 4);
      if (((i += 12), r < 1 || i + r > e.length)) break;
      (this.map.set(c, e.subarray(i, i + r)), (i += r), r % 2 && (i += 1), o++);
    }
  }
  bytes(e) {
    return this.map.get(e);
  }
  int(e) {
    const n = this.map.get(e);
    return n ? readInt32(n, 0) : 0;
  }
  short(e) {
    const n = this.map.get(e);
    return n ? readDouble(n, 0) : 0;
  }
  byte(e) {
    const n = this.map.get(e);
    return n ? n[0] : 0;
  }
  str(e) {
    const n = this.map.get(e);
    return n ? readUtf16(n, 0) : "";
  }
  date(e) {
    const n = this.map.get(e);
    return n ? readTimestamp(n, 0) : "";
  }
}
const PROPS_KEY = {
  TASK_FIELD_MAP: 131092,
  TASK_FIELD_MAP2: 50331668,
  RESOURCE_FIELD_MAP: 131093,
  RESOURCE_FIELD_MAP2: 50331669,
  ASSIGNMENT_FIELD_MAP: 131095,
  ASSIGNMENT_FIELD_MAP2: 50331671,
  PROJECT_START_DATE: 37748738,
  PROJECT_FINISH_DATE: 37748739,
  STATUS_DATE: 37748805,
  MINUTES_PER_DAY: 37748765,
  MINUTES_PER_WEEK: 37748766,
  DAYS_PER_MONTH: 37753743,
  TITLE: 37748744,
  CURRENCY_CODE: 37753787,
  DEFAULT_CALENDAR_NAME: 37748750,
  DEFAULT_CALENDAR_HOURS: 37753736,
  PASSWORD_FLAG: 37753774,
  CURRENCY_SYMBOL: 37748752,
};
class FieldMap {
  map = new Map();
  maxFixed = [0, 0, 0];
  constructor(e) {
    if (!e) return;
    let n = 0,
      i = 0,
      o = 0;
    for (; n + 28 <= e.length;) {
      const r = readUInt16(e, n + 4),
        c = readInt32(e, n + 12),
        d = readUInt16(e, n + 20),
        u = c & 65535,
        f = c & 4294901760,
        A = c & 65535;
      let p = "unknown";
      if (d === 11 || d === 100) p = "meta";
      else if (r !== 65535) {
        ((p = "fixed"), r < i && o++, (i = r));
        const g = Gw[u] ?? 4;
        o < 3 && r + g > this.maxFixed[o] && (this.maxFixed[o] = r + g);
      } else A !== 0 && (p = "var");
      ((f === 188743680 || f === 205520896 || f === 222298112 || f === 255852544) &&
        this.map.set(u, {
          index: u,
          loc: p,
          block: o,
          offset: r,
          varKey: A,
        }),
        (n += 28));
    }
  }
  fixedOffset(e) {
    const n = this.map.get(e);
    return n && n.loc === "fixed" ? n : null;
  }
  varKey(e) {
    const n = this.map.get(e);
    return n && n.loc === "var" ? n.varKey : null;
  }
}
const Gw = {},
  TASK_FIELD = {
    WORK: 0,
    NAME: 14,
    WBS: 16,
    CONSTRAINT_TYPE: 17,
    CONSTRAINT_DATE: 18,
    CRITICAL: 19,
    FREE_SLACK: 21,
    TOTAL_SLACK: 22,
    ID: 23,
    PRIORITY: 25,
    ACTUAL_DURATION: 28,
    DURATION: 29,
    REMAINING_DURATION: 31,
    PERCENT_COMPLETE: 32,
    EARLY_START: 37,
    EARLY_FINISH: 38,
    LATE_START: 39,
    LATE_FINISH: 40,
    ACTUAL_START: 41,
    ACTUAL_FINISH: 42,
    UNIQUE_ID: 86,
    NOTES: 94,
    OUTLINE_NUMBER: 102,
    TYPE: 128,
    PARENT_TASK_UNIQUE_ID: 160,
    ACTUAL_DURATION_UNITS: 181,
    OUTLINE_LEVEL: 249,
    OUTLINE_LEVEL_OLD: 85,
    NOTES_OLD: 15,
    START_OLD: 35,
    FINISH_OLD: 36,
    BASELINE_START_OLD: 43,
    BASELINE_FINISH_OLD: 44,
    CALENDAR_UNIQUE_ID: 401,
    DEADLINE: 437,
    PHYSICAL_PERCENT_COMPLETE: 1119,
    START: 1283,
    FINISH: 1284,
    BASELINE_START: 1299,
    BASELINE_FINISH: 1300,
    SCHEDULED_START: 1338,
    SCHEDULED_FINISH: 1339,
    SCHEDULED_DURATION: 1340,
  };
for (const [t, e] of Object.entries({
  17: 2,
  19: 2,
  24: 2,
  25: 2,
  32: 2,
  33: 2,
  92: 2,
  128: 2,
  152: 2,
  181: 2,
  249: 2,
  0: 8,
  2: 8,
  4: 8,
  106: 8,
  1119: 2,
}))
  Gw[+t] = e;
const Mj = [
    ...Array.from(
      {
        length: 10,
      },
      (t, e) => 51 + e,
    ),
    ...Array.from(
      {
        length: 20,
      },
      (t, e) => 317 + e,
    ),
  ],
  Ij = [
    ...Array.from(
      {
        length: 5,
      },
      (t, e) => 87 + e,
    ),
    ...Array.from(
      {
        length: 15,
      },
      (t, e) => 302 + e,
    ),
  ],
  Dj = Array.from(
    {
      length: 10,
    },
    (t, e) => 265 + e,
  ),
  Ej = [52, 55, 58, 61, 64, 282, 284, 286, 288, 290],
  Fj = [53, 56, 59, 62, 65, 283, 285, 287, 289, 291],
  Tj = [106, 107, 108, 258, 259, 260, 261, 262, 263, 264],
  Bj = [103, 104, 105, 275, 276, 277, 278, 279, 280, 281],
  _j = [
    [24, 2],
    [24, 4],
    [24, 8],
    [24, 16],
    [24, 32],
    [24, 64],
    [24, 128],
    [24, 256],
    [24, 512],
    [24, 1024],
    [33, 2],
    [33, 4],
    [33, 8],
    [33, 16],
    [33, 32],
    [33, 64],
    [33, 128],
    [33, 256],
    [33, 512],
    [33, 1024],
  ];
function rtfToText(t) {
  if (!t) return "";
  if (!/^\s*\{\\rtf/.test(t)) return t.trim();
  let e = "",
    n = 0,
    i = 0,
    o = 0;
  const r = new Set(["fonttbl", "colortbl", "stylesheet", "info", "pict", "object", "header", "footer", "*"]);
  for (; o < t.length;) {
    const c = t[o];
    if (c === "{") {
      if ((n++, o++, t[o] === "\\" && t[o + 1] === "*")) i = n;
      else {
        const d = /^\\([a-z]+)/.exec(t.slice(o, o + 20));
        d && r.has(d[1]) && !i && (i = n);
      }
      continue;
    }
    if (c === "}") {
      (i && n === i && (i = 0), n--, o++);
      continue;
    }
    if (c === "\\") {
      const d = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(t.slice(o, o + 40));
      if (d) {
        if (((o += d[0].length), !i)) {
          const f = d[1];
          f === "par" || f === "line"
            ? (e += `
`)
            : f === "tab"
              ? (e += "	")
              : f === "u" && d[2] && ((e += String.fromCharCode((+d[2] + 65536) % 65536)), t[o] === "?" && o++);
        }
        continue;
      }
      const u = /^\\'([0-9a-fA-F]{2})/.exec(t.slice(o, o + 4));
      if (u) {
        (i || (e += String.fromCharCode(parseInt(u[1], 16))), (o += 4));
        continue;
      }
      if (t[o + 1] === "\\" || t[o + 1] === "{" || t[o + 1] === "}") {
        (i || (e += t[o + 1]), (o += 2));
        continue;
      }
      o++;
      continue;
    }
    if (
      c === "\r" ||
      c ===
        `
`
    ) {
      o++;
      continue;
    }
    (i || (e += c), o++);
  }
  return e
    .replace(
      /[ \t]+\n/g,
      `
`,
    )
    .trim();
}
function parseMpp(t) {
  const e = CFB.read(new Uint8Array(t), {
      type: "array",
    }),
    n = (de) => {
      const ze = e.FullPaths.find((ge) => ge.replace(/^Root Entry\//, "") === de);
      if (!ze) return null;
      const Pe = CFB.find(e, ze);
      return Pe && Pe.content ? new Uint8Array(Pe.content) : null;
    },
    i = [],
    o = n("CompObj");
  let r = 14,
    c = "";
  if (o) {
    const de = readInt32(o, 28),
      ze = readAscii(o.subarray(32, 32 + Math.max(0, de)), 0),
      Pe = /Microsoft.Project.(\d+)\.0/.exec(ze);
    Pe && (r = +Pe[1]);
    const ge = readInt32(o, 32 + de);
    ge > 0 && (c = readAscii(o.subarray(36 + de, 36 + de + ge), 0));
  }
  const d = e.FullPaths.map((de) => de.replace(/^Root Entry\//, ""))
    .find((de) => /^ {3}1\d{1,2}\/$/.test(de))
    ?.replace(/\/$/, "");
  if (!d) throw new Error(`This file is not a supported Microsoft Project MPP container (${c || "unknown format"}).`);
  if (!/^ {3}114$/.test(d))
    throw new Error(
      `MPP file type ${d.trim()} (${c}) is not supported by the in-browser reader; save it as Project XML or in Project 2010+ format.`,
    );
  if (new PropsBlock(n("Props14") || new Uint8Array()).byte(PROPS_KEY.PASSWORD_FLAG) & 1)
    throw new Error("This MPP file is password protected and cannot be read.");
  const f = new PropsBlock(n(`${d}/Props`) || new Uint8Array()),
    A = f.int(PROPS_KEY.MINUTES_PER_DAY) || 480,
    p = f.int(PROPS_KEY.MINUTES_PER_WEEK) || 2400,
    g = f.short(PROPS_KEY.DAYS_PER_MONTH) || 20,
    m = {
      applicationVersion: r,
      fileFormat: c,
      title: f.str(PROPS_KEY.TITLE),
      startDate: f.date(PROPS_KEY.PROJECT_START_DATE),
      finishDate: f.date(PROPS_KEY.PROJECT_FINISH_DATE),
      statusDate: f.date(PROPS_KEY.STATUS_DATE),
      minutesPerDay: A,
      minutesPerWeek: p,
      daysPerMonth: g,
      currency: f.str(PROPS_KEY.CURRENCY_CODE) || f.str(PROPS_KEY.CURRENCY_SYMBOL),
      defaultCalendarName: f.str(PROPS_KEY.DEFAULT_CALENDAR_NAME),
      tasks: [],
      calendars: [],
      resources: [],
      assignments: [],
      warnings: i,
    },
    w = r > 14,
    v = new FieldMap(f.bytes(PROPS_KEY.TASK_FIELD_MAP) || f.bytes(PROPS_KEY.TASK_FIELD_MAP2));
  if (!v.map.size)
    throw new Error("The MPP file does not carry a task field map; it may be an unsupported or corrupt file.");
  const y = new VarMeta(n(`${d}/TBkndTask/VarMeta`) || new Uint8Array()),
    x = new Var2Data(y, n(`${d}/TBkndTask/Var2Data`) || new Uint8Array()),
    k = new FixedMeta(n(`${d}/TBkndTask/FixedMeta`) || new Uint8Array(), 47),
    j = new FixedData(k, n(`${d}/TBkndTask/FixedData`) || new Uint8Array(), v.maxFixed[0]),
    S = n(`${d}/TBkndTask/Fixed2Meta`) || new Uint8Array(),
    N = new FixedMeta(S, FixedMeta.chooseSize(S, j.items.length, [92, 93, 94, 95, 96])),
    D = new FixedData(N, n(`${d}/TBkndTask/Fixed2Data`) || new Uint8Array(), 0),
    T = v.fixedOffset(TASK_FIELD.UNIQUE_ID)?.offset ?? 0,
    I = v.fixedOffset(TASK_FIELD.ID)?.offset ?? 4,
    M = new Map(),
    z = v.maxFixed[0];
  for (let de = k.adjustedItemCount - 1; de > 2; de--) {
    const ze = j.items[de],
      Pe = D.items[de];
    if (!ze || !Pe) continue;
    if (readInt32(k.items[de], 0) & 2) {
      const nt = readUInt16(ze, 0);
      M.has(nt) || M.set(nt, null);
      continue;
    }
    if (ze.length === 16) {
      const nt = readInt32(ze, 0);
      M.has(nt) || M.set(nt, de);
      continue;
    }
    if (z === 0 || (ze.length * 100) / z > 75) {
      const nt = readInt32(ze, T);
      (!M.has(nt) || y.has(nt)) && M.set(nt, de);
    }
  }
  const U = (de, ze) => {
      const Pe = v.fixedOffset(ze);
      if (!Pe) return null;
      const ge = de[Pe.block];
      return !ge || Pe.offset >= ge.length ? null : ge.subarray(Pe.offset);
    },
    O = (de, ze) => {
      const Pe = U(de, ze);
      return Pe ? readTimestamp(Pe, 0) : "";
    },
    re = (de, ze) => {
      const Pe = U(de, ze);
      return Pe ? readInt32(Pe, 0) : null;
    },
    oe = (de, ze) => {
      const Pe = U(de, ze);
      return Pe ? readDouble(Pe, 0) : null;
    },
    ie = (de, ze) => {
      const Pe = U(de, ze);
      return Pe ? mppDate(Pe, 0) : null;
    },
    J = (de) => de != null && [4, 6, 8, 10, 12].includes(de & 255),
    P = (de, ze) => {
      const Pe = v.varKey(ze);
      return Pe == null ? "" : x.date(de, Pe);
    },
    Y = (de, ze) => {
      const Pe = v.varKey(ze);
      return Pe == null ? null : x.bytes(de, Pe) ? x.int(de, Pe) : null;
    },
    W = (de, ze) => {
      const Pe = v.varKey(ze);
      return Pe == null ? null : x.bytes(de, Pe) ? x.dbl(de, Pe) : null;
    },
    L = (de, ze, Pe) => {
      const ge = v.map.get(Pe);
      if (!ge) return "";
      if (ge.loc === "var") return x.str(de, ge.varKey);
      const nt = U(ze, Pe);
      return nt ? readUtf16(nt, 0) : "";
    },
    V = (de, ze, Pe) => {
      const ge = v.map.get(Pe);
      return ge ? (ge.loc === "var" ? P(de, Pe) : O(ze, Pe)) : "";
    },
    _ = (de, ze, Pe) => {
      const ge = v.map.get(Pe);
      return ge ? (ge.loc === "var" ? Y(de, Pe) : re(ze, Pe)) : null;
    },
    q = (de, ze, Pe) => {
      const ge = v.map.get(Pe);
      if (!ge) return null;
      if (ge.loc === "var") {
        const nt = ge.varKey;
        return x.bytes(de, nt) ? x.short(de, nt) : null;
      }
      return oe(ze, Pe);
    },
    $ = (de, ze, Pe) => {
      const ge = _(de, ze, Pe);
      return ge == null || ge === -1 ? null : ge / 600;
    },
    ee = (de, ze, Pe) => {
      const ge = v.map.get(Pe);
      return ge ? (ge.loc === "var" ? W(de, Pe) : ie(ze, Pe)) : null;
    },
    te = (de, ze, Pe) => !!de && ze + 4 <= de.length && (readInt32(de, ze) & Pe) !== 0,
    G = (de, ze, Pe) => {
      for (const ge of Pe) {
        const nt = L(de, ze, ge);
        if (nt) return nt;
      }
      return "";
    },
    Z = (de, ze, Pe) => {
      for (const ge of Pe) {
        const nt = V(de, ze, ge);
        if (nt) return nt;
      }
      return "";
    },
    le = (de, ze, Pe) => {
      for (const ge of Pe) {
        const nt = q(de, ze, ge);
        if (nt != null) return nt;
      }
      return null;
    },
    ye = [...M.keys()].sort((de, ze) => de - ze);
  for (const de of ye) {
    const ze = M.get(de);
    if (ze == null) continue;
    let Pe = j.items[ze];
    const ge = D.items[ze],
      nt = k.items[ze],
      $t = N.items[ze] || null;
    if (!Pe || Pe.length === 16) continue;
    if (Pe.length < v.maxFixed[0]) {
      const pn = new Uint8Array(v.maxFixed[0] + 8);
      (pn.set(Pe), (Pe = pn));
    }
    const Et = [Pe, ge || null],
      Gt = readInt32(Pe, I),
      De = G(de, Et, [TASK_FIELD.NAME]),
      Ge = te($t, 8, w ? 128 : 8),
      Pt = te($t, 8, w ? 64 : 4),
      yt = w ? te(nt, 10, 2) : te(nt, 8, 32),
      Te = q(de, Et, TASK_FIELD.ACTUAL_DURATION_UNITS);
    let at = Z(de, Et, Ge ? [TASK_FIELD.START, TASK_FIELD.START_OLD] : [TASK_FIELD.START_OLD, TASK_FIELD.START]),
      qe = Z(de, Et, Ge ? [TASK_FIELD.FINISH, TASK_FIELD.FINISH_OLD] : [TASK_FIELD.FINISH_OLD, TASK_FIELD.FINISH]),
      St = $(de, Et, TASK_FIELD.DURATION);
    const vt = V(de, Et, TASK_FIELD.SCHEDULED_START),
      nn = V(de, Et, TASK_FIELD.SCHEDULED_FINISH),
      Qe = $(de, Et, TASK_FIELD.SCHEDULED_DURATION);
    ((!at || (vt && !Ge)) && (at = vt || at),
      (!qe || (nn && !Ge)) && (qe = nn || qe),
      (St == null || (Qe != null && !Ge)) && (St = Qe ?? St));
    const Nt = $(de, Et, TASK_FIELD.REMAINING_DURATION),
      Mt = $(de, Et, TASK_FIELD.ACTUAL_DURATION),
      xt = q(de, Et, TASK_FIELD.PERCENT_COMPLETE),
      ht = {};
    (Mj.forEach((pn, In) => {
      const Fe = L(de, Et, pn);
      Fe && (ht[`Text${In + 1}`] = Fe);
    }),
      Ij.forEach((pn, In) => {
        const Fe = ee(de, Et, pn);
        Fe != null && Fe !== 0 && (ht[`Number${In + 1}`] = String(Math.round(Fe * 1e4) / 1e4));
      }),
      Dj.forEach((pn, In) => {
        const Fe = V(de, Et, pn);
        Fe && (ht[`Date${In + 1}`] = Fe);
      }),
      Ej.forEach((pn, In) => {
        const Fe = V(de, Et, pn);
        Fe && (ht[`Start${In + 1}`] = Fe);
      }),
      Fj.forEach((pn, In) => {
        const Fe = V(de, Et, pn);
        Fe && (ht[`Finish${In + 1}`] = Fe);
      }),
      Tj.forEach((pn, In) => {
        const Fe = ee(de, Et, pn);
        Fe != null && Math.abs(Fe) >= 0.1 && (ht[`Cost${In + 1}`] = String(Math.round(Fe) / 100));
      }),
      Bj.forEach((pn, In) => {
        const Fe = $(de, Et, pn);
        Fe != null && Fe !== 0 && (ht[`Duration${In + 1}`] = `${Math.round(Fe * 100) / 100}h`);
      }),
      _j.forEach(([pn, In], Fe) => {
        te(nt, pn, In) && (ht[`Flag${Fe + 1}`] = "Yes");
      }));
    const Kt = (() => {
        for (const pn of [TASK_FIELD.NOTES, TASK_FIELD.NOTES_OLD]) {
          const In = v.varKey(pn);
          if (In == null) continue;
          const Fe = x.bytes(de, In);
          if (!Fe || !Fe.length) continue;
          const kt = readAscii(Fe, 0);
          return kt.startsWith("{\\rtf") ? kt : readUtf16(Fe, 0) || kt;
        }
        return "";
      })(),
      Dn = {
        uid: de,
        id: Gt,
        name: De,
        outlineLevel: le(de, Et, [TASK_FIELD.OUTLINE_LEVEL, TASK_FIELD.OUTLINE_LEVEL_OLD]) ?? 1,
        outlineNumber: L(de, Et, TASK_FIELD.OUTLINE_NUMBER),
        wbs: L(de, Et, TASK_FIELD.WBS),
        parentUid: _(de, Et, TASK_FIELD.PARENT_TASK_UNIQUE_ID),
        start: at,
        finish: qe,
        durationHours: St ?? 0,
        durationElapsed: J(Te),
        remainingHours: Nt ?? St ?? 0,
        actualDurationHours: Mt ?? 0,
        percentComplete: xt != null && xt >= 0 && xt <= 100 ? xt : 0,
        physicalPercent: q(de, Et, TASK_FIELD.PHYSICAL_PERCENT_COMPLETE) ?? 0,
        actualStart: V(de, Et, TASK_FIELD.ACTUAL_START),
        actualFinish: V(de, Et, TASK_FIELD.ACTUAL_FINISH),
        constraintType: q(de, Et, TASK_FIELD.CONSTRAINT_TYPE) ?? 0,
        constraintDate: V(de, Et, TASK_FIELD.CONSTRAINT_DATE),
        deadline: V(de, Et, TASK_FIELD.DEADLINE),
        milestone: yt,
        summary: false,
        active: Pt,
        manual: Ge,
        critical: (q(de, Et, TASK_FIELD.CRITICAL) ?? 0) !== 0,
        earlyStart: V(de, Et, TASK_FIELD.EARLY_START),
        earlyFinish: V(de, Et, TASK_FIELD.EARLY_FINISH),
        lateStart: V(de, Et, TASK_FIELD.LATE_START),
        lateFinish: V(de, Et, TASK_FIELD.LATE_FINISH),
        totalSlackHours: $(de, Et, TASK_FIELD.TOTAL_SLACK),
        freeSlackHours: $(de, Et, TASK_FIELD.FREE_SLACK),
        baselineStart: Z(de, Et, [TASK_FIELD.BASELINE_START, TASK_FIELD.BASELINE_START_OLD]),
        baselineFinish: Z(de, Et, [TASK_FIELD.BASELINE_FINISH, TASK_FIELD.BASELINE_FINISH_OLD]),
        calendarUid: _(de, Et, TASK_FIELD.CALENDAR_UNIQUE_ID) ?? -1,
        notes: rtfToText(Kt),
        priority: q(de, Et, TASK_FIELD.PRIORITY) ?? 500,
        type: q(de, Et, TASK_FIELD.TYPE) ?? 0,
        custom: ht,
        workHours: (() => {
          const pn = ee(de, Et, TASK_FIELD.WORK);
          return pn == null || Math.abs(pn) < 1e3 ? 0 : pn / 6e4;
        })(),
        isNull: false,
        predecessors: [],
      };
    m.tasks.push(Dn);
  }
  m.tasks.sort((de, ze) => de.id - ze.id);
  const ae = new Map();
  m.tasks.forEach((de) => {
    de.parentUid != null && de.parentUid !== 0 && ae.set(de.parentUid, (ae.get(de.parentUid) || 0) + 1);
  });
  for (let de = 0; de < m.tasks.length; de++) {
    const ze = m.tasks[de],
      Pe = m.tasks[de + 1],
      ge = !!Pe && Pe.outlineLevel > ze.outlineLevel,
      nt = (ae.get(ze.uid) || 0) > 0;
    ((ze.summary = ge || nt),
      ge !== nt &&
        ze.uid !== 0 &&
        i.push(
          `Task ${ze.id} '${ze.name}': outline structure and stored parent links disagree; treated as ${ze.summary ? "a summary" : "an activity"}.`,
        ));
  }
  const we = new FixedMeta(n(`${d}/TBkndCons/FixedMeta`) || new Uint8Array(), 10),
    xe = new FixedData(we, n(`${d}/TBkndCons/FixedData`) || new Uint8Array(), 20),
    Je = new Map(m.tasks.map((de) => [de.uid, de])),
    $e = w ? 14 : 16,
    X = w ? 18 : 14;
  let He = -1;
  const tt = ["FF", "FS", "SF", "SS"];
  for (let de = 0; de < we.adjustedItemCount; de++) {
    const ze = we.items[de];
    if (readUInt16(ze, 0) !== 0) continue;
    const Pe = xe.indexFromOffset(readInt32(ze, 4));
    if (Pe < 0) continue;
    const ge = xe.items[Pe];
    if (!ge || ge.length < 14) continue;
    const nt = readInt32(ge, 0);
    if (nt <= He) continue;
    He = nt;
    const $t = readInt32(ge, 4),
      Et = readInt32(ge, 8);
    if ($t === 0 || Et === 0 || $t === Et) continue;
    const Gt = Je.get($t),
      De = Je.get(Et);
    if (!Gt || !De) continue;
    const Ge = tt[readDouble(ge, 12)] || "FS",
      Pt = ge.length >= $e + 4 ? readInt32(ge, $e) : 0,
      yt = ge.length >= X + 2 ? readDouble(ge, X) : 5,
      Te = J(yt),
      pct = [19, 20, 51, 52].includes(yt & 255),
      at = pct ? 0 : Pt / 600;
    De.predecessors.push({
      uid: $t,
      type: Ge,
      lagHours: at,
      lagElapsed: Te,
      lagKind: pct ? "percent" : Te && Pt ? "elapsed" : "",
      lagRaw: pct ? Pt : at,
    });
  }
  try {
    const de = new VarMeta(n(`${d}/TBkndCal/VarMeta`) || new Uint8Array()),
      ze = new Var2Data(de, n(`${d}/TBkndCal/Var2Data`) || new Uint8Array()),
      Pe = new FixedMeta(n(`${d}/TBkndCal/FixedMeta`) || new Uint8Array(), 10),
      ge = new FixedData(Pe, n(`${d}/TBkndCal/FixedData`) || new Uint8Array(), 12),
      nt = w ? 8 : 0,
      $t = w ? 0 : 4,
      Et = w ? 4 : 8,
      Gt = f.bytes(PROPS_KEY.DEFAULT_CALENDAR_HOURS) || null,
      De = new Set(),
      Ge = (at, qe, St) => {
        const vt = {};
        for (let nn = 0; nn < 7; nn++) {
          const Qe = 60 * nn;
          if ((at ? readUInt16(at, Qe) : 1) === 1) {
            St
              ? qe
                ? (vt[nn + 1] = qe.days[nn + 1] ?? null)
                : (vt[nn + 1] =
                    nn >= 1 && nn <= 5
                      ? [
                          [480, 720],
                          [780, 1020],
                        ]
                      : [])
              : (vt[nn + 1] = null);
            continue;
          }
          const Mt = readUInt16(at, Qe + 2),
            xt = [];
          for (let ht = 0; ht < Mt; ht++) {
            const Kt = Math.floor(readUInt16(at, Qe + 8 + ht * 2) / 10),
              Dn = readUInt16(at, Qe + 20 + ht * 4) / 10;
            Dn > 0 && xt.push([Kt, Math.min(1440, Kt + Dn)]);
          }
          vt[nn + 1] = xt;
        }
        return vt;
      },
      Pt = {
        uid: 0,
        name: "",
        baseUid: 0,
        resourceUid: 0,
        days: Ge(Gt, null, true),
        nonWorking: [],
        working: [],
        recurringUnexpanded: 0,
      },
      yt = [];
    for (let at = 0; at < ge.items.length; at++) {
      const qe = ge.items[at];
      if (!(!qe || qe.length < 8))
        for (let St = 0; St + 12 <= qe.length; St += 12) {
          const vt = readInt32(qe, St + nt),
            nn = readInt32(qe, St + $t),
            Qe = readInt32(qe, St + Et);
          if (vt <= 0 || De.has(vt)) continue;
          De.add(vt);
          let Nt = ze.bytes(vt, 8) || null;
          const Mt = nn <= 0 || nn === vt;
          Mt && !Nt && (Nt = Gt);
          const xt = {
            uid: vt,
            name: ze.str(vt, 1),
            baseUid: Mt ? 0 : nn,
            resourceUid: Qe,
            days: {},
            nonWorking: [],
            working: [],
            recurringUnexpanded: 0,
            engExc: [],
            engWeeks: [],
          };
          if (
            ((xt.days = Nt
              ? Ge(Nt, Pt, Mt)
              : Mt
                ? Ge(null, null, true)
                : {
                    1: null,
                    2: null,
                    3: null,
                    4: null,
                    5: null,
                    6: null,
                    7: null,
                  }),
            Nt && Nt.length > 420)
          ) {
            let ht = 420;
            const Kt = readUInt16(Nt, ht);
            ht += 4;
            for (let Dn = 0; Dn < Kt && !(ht + 92 > Nt.length); Dn++) {
              const pn = readDay(Nt, ht),
                In = readDay(Nt, ht + 2) || pn,
                Fe = readUInt16(Nt, ht + 14),
                kt = readUInt16(Nt, ht + 72),
                on = [];
              for (let Sn = 0; Sn < Fe; Sn++) {
                const bn = Math.floor(readUInt16(Nt, ht + 20 + Sn * 2) / 10),
                  Gn = readUInt16(Nt, ht + 32 + Sn * 4) / 10;
                Gn > 0 && on.push([bn, Math.min(1440, bn + Gn)]);
              }
              pn &&
                xt.engExc.push({
                  from: xbDate(pn),
                  to: xbDate(In),
                  working: on.length > 0,
                  ranges: on,
                  recType: kt,
                  occurrences: readUInt16(Nt, ht + 4),
                  period:
                    kt === 7
                      ? readUInt16(Nt, ht + 76)
                      : kt === 6 || kt === 5
                        ? readUInt16(Nt, ht + 78)
                        : kt === 4
                          ? Nt[ht + 78]
                          : 1,
                  daysOfWeek: kt === 6 ? Nt[ht + 76] : 0,
                  monthDay: kt === 4 ? Nt[ht + 76] : kt === 2 ? Nt[ht + 77] : 0,
                  monthItem: kt === 5 ? Nt[ht + 77] : kt === 3 ? Nt[ht + 78] : 0,
                  monthPosition: kt === 5 ? Nt[ht + 76] : kt === 3 ? Nt[ht + 77] : 0,
                  month: kt === 2 || kt === 3 ? Nt[ht + 76] : null,
                });
              let os = readInt32(Nt, ht + 88);
              (os % 4 && (os = (Math.floor(os / 4) + 1) * 4), (ht += 92 + os));
            }
            for (ht += 4; Nt.length >= ht + 436;) {
              const wk = {
                days: {},
              };
              for (let dd = 1; dd <= 7; dd++, ht += 60) {
                if (readUInt16(Nt, ht) === 1) continue;
                const cnt = readUInt16(Nt, ht + 2),
                  rr = [];
                for (let q = 0; q < cnt && q < 5; q++) {
                  const st = Math.floor(readUInt16(Nt, ht + 8 + q * 2) / 10),
                    ln = readInt32(Nt, ht + 20 + q * 4);
                  ln >= 1 && ln <= 14400 && rr.push([st, Math.min(1440, st + ln / 10)]);
                }
                wk.days[dd] = rr.length ? rr : null;
              }
              const wa = readDay(Nt, ht),
                wb2 = readDay(Nt, ht + 2);
              ht += 12;
              let nl = readInt32(Nt, ht);
              if (nl < 0) break;
              (nl % 4 && (nl = (Math.floor(nl / 4) + 1) * 4), (ht += 4 + nl));
              wa &&
                wb2 &&
                xt.engWeeks.push({
                  from: xbDate(wa),
                  to: xbDate(wb2),
                  days: wk.days,
                });
            }
          }
          (Mt || yt.push([xt, nn]), m.calendars.push(xt));
        }
    }
    const engCals = new Map(
        m.calendars.map((at) => {
          const wd = {};
          for (let q = 1; q <= 7; q++) at.days[q] != null && (wd[q] = at.days[q]);
          return [
            at.uid,
            {
              uid: at.uid,
              name: at.name,
              baseUid: at.baseUid || null,
              weekdays: wd,
              exceptions: at.engExc || [],
              workWeeks: at.engWeeks || [],
            },
          ];
        }),
      ),
      calEng = new calendarToXer(
        {
          calendars: engCals,
        },
        5000,
      );
    for (const at of m.calendars) {
      const c = xbCalFrom(calEng.effective(at.uid));
      ((at.days = c.weekPattern), (at.nonWorking = c.exceptionDates), (at.working = c.workingExceptions));
    }
  } catch (de) {
    i.push(`Calendars could not be decoded: ${de instanceof Error ? de.message : String(de)}`);
  }
  const je = new Map(m.calendars.map((de) => [de.uid, de])),
    Ae =
      m.calendars.find((de) => de.name === m.defaultCalendarName) ||
      m.calendars.find((de) => de.baseUid === 0) ||
      m.calendars[0],
    Ie = (de, ze, Pe) => {
      if (!de || !ze || !Pe) return null;
      const ge = Date.parse(ze + "Z"),
        nt = Date.parse(Pe + "Z");
      if (isNaN(ge) || isNaN(nt)) return null;
      const $t = nt >= ge ? 1 : -1,
        [Et, Gt] = $t > 0 ? [ge, nt] : [nt, ge],
        De = new Set(de.nonWorking),
        Ge = new Map(de.working.map((Te) => [Te.date, Te.intervals]));
      let Pt = 0,
        yt = Date.UTC(new Date(Et).getUTCFullYear(), new Date(Et).getUTCMonth(), new Date(Et).getUTCDate());
      for (let Te = 0; yt <= Gt && Te < 2e4; yt += 864e5, Te++) {
        const at = new Date(yt).toISOString().slice(0, 10),
          qe = new Date(yt).getUTCDay() + 1,
          St = Ge.get(at) ?? (De.has(at) ? [] : (de.days[qe] ?? []));
        for (const [vt, nn] of St) {
          const Qe = Math.max(Et, yt + vt * 6e4),
            Nt = Math.min(Gt, yt + nn * 6e4);
          Nt > Qe && (Pt += (Nt - Qe) / 6e4);
        }
      }
      return ($t * Pt) / 60;
    };
  for (const de of m.tasks) {
    const ze = (de.calendarUid > 0 ? je.get(de.calendarUid) : undefined) || Ae;
    if (de.totalSlackHours == null && de.earlyStart && de.lateStart && de.earlyFinish && de.lateFinish) {
      const ge = Ie(ze, de.earlyStart, de.lateStart),
        nt = Ie(ze, de.earlyFinish, de.lateFinish);
      ge != null &&
        nt != null &&
        (de.totalSlackHours = Math.round((de.actualStart ? nt : Math.min(ge, nt)) * 100) / 100);
    }
    const Pe = de.percentComplete >= 100 || !!de.actualFinish;
    de.critical =
      !Pe &&
      de.totalSlackHours != null &&
      de.totalSlackHours <= 0 &&
      (de.durationHours > 0 || de.milestone || de.summary);
  }
  try {
    const de = new FieldMap(f.bytes(PROPS_KEY.RESOURCE_FIELD_MAP) || f.bytes(PROPS_KEY.RESOURCE_FIELD_MAP2)),
      ze = new VarMeta(n(`${d}/TBkndRsc/VarMeta`) || new Uint8Array()),
      Pe = new Var2Data(ze, n(`${d}/TBkndRsc/Var2Data`) || new Uint8Array()),
      ge = new FixedMeta(n(`${d}/TBkndRsc/FixedMeta`) || new Uint8Array(), 37),
      nt = new FixedData(ge, n(`${d}/TBkndRsc/FixedData`) || new Uint8Array(), de.maxFixed[0]),
      $t = {
        UNIQUE_ID: 27,
        ID: 0,
        NAME: 1,
        EMAIL: 35,
        MAX_UNITS: 4,
        STANDARD_RATE: 6,
        TYPE: 300,
      },
      Et = de.fixedOffset($t.UNIQUE_ID)?.offset ?? 0,
      Gt = (St, vt) => {
        const nn = de.fixedOffset(vt);
        if (!nn) return null;
        const Qe = St[nn.block];
        return Qe && nn.offset < Qe.length ? Qe.subarray(nn.offset) : null;
      };
    for (let St = 0; St < nt.items.length; St++) {
      const vt = nt.items[St];
      if (!vt || vt.length < 8) continue;
      const nn = readInt32(vt, Et);
      if (nn <= 0 || !ze.has(nn)) continue;
      const Qe = [vt, null],
        Nt = de.varKey($t.NAME),
        Mt = Nt == null ? "" : Pe.str(nn, Nt);
      if (!Mt) continue;
      const xt = Gt(Qe, $t.ID),
        ht = Gt(Qe, $t.MAX_UNITS),
        Kt = Gt(Qe, $t.STANDARD_RATE),
        Dn = Gt(Qe, $t.TYPE),
        pn = Dn ? readDouble(Dn, 0) : 1,
        In = de.varKey($t.EMAIL);
      m.resources.push({
        uid: nn,
        id: xt ? readInt32(xt, 0) : nn,
        name: Mt,
        type: pn === 0 ? "material" : "labor",
        maxUnits: ht ? Math.round(mppDate(ht, 0)) / 100 : 1,
        rate: Kt ? mppDate(Kt, 0) : 0,
        email: In == null ? "" : Pe.str(nn, In),
        calendarUid: -1,
      });
    }
    const De = new FieldMap(f.bytes(PROPS_KEY.ASSIGNMENT_FIELD_MAP) || f.bytes(PROPS_KEY.ASSIGNMENT_FIELD_MAP2)),
      Ge = new FixedMeta(n(`${d}/TBkndAssn/FixedMeta`) || new Uint8Array(), 34),
      Pt = new FixedData(Ge, n(`${d}/TBkndAssn/FixedData`) || new Uint8Array(), De.maxFixed[0]),
      yt = {
        UNIQUE_ID: 0,
        TASK_UNIQUE_ID: 1,
        RESOURCE_UNIQUE_ID: 2,
        UNITS: 7,
        WORK: 8,
        ACTUAL_WORK: 10,
        REMAINING_WORK: 12,
        COST: 26,
        ACTUAL_COST: 28,
      },
      Te = (St, vt) => {
        const nn = De.fixedOffset(vt);
        if (!nn) return null;
        const Qe = St[nn.block];
        return Qe && nn.offset < Qe.length ? Qe.subarray(nn.offset) : null;
      },
      at = new Set(m.resources.map((St) => St.uid)),
      qe = new Set(m.tasks.map((St) => St.uid));
    for (let St = 0; St < Pt.items.length; St++) {
      const vt = Pt.items[St];
      if (!vt || vt.length < 12 || (Ge.items[St] && Ge.items[St][0] !== 0)) continue;
      const nn = [vt, null],
        Qe = Te(nn, yt.UNIQUE_ID),
        Nt = Te(nn, yt.TASK_UNIQUE_ID),
        Mt = Te(nn, yt.RESOURCE_UNIQUE_ID);
      if (!Qe || !Nt || !Mt) continue;
      const xt = readInt32(Nt, 0),
        ht = readInt32(Mt, 0);
      if (!qe.has(xt) || !at.has(ht)) continue;
      if (m.assignments.some((In) => In.taskUid === xt && In.resourceUid === ht)) continue;
      const Kt = (In) => {
          const Fe = Te(nn, In),
            kt = Fe ? mppDate(Fe, 0) : 0;
          return Math.abs(kt) < 1e3 ? 0 : kt / 6e4;
        },
        Dn = (In) => {
          const Fe = Te(nn, In),
            kt = Fe ? mppDate(Fe, 0) : 0;
          return Math.abs(kt) < 0.1 ? 0 : kt / 100;
        },
        pn = Te(nn, yt.UNITS);
      m.assignments.push({
        uid: readInt32(Qe, 0),
        taskUid: xt,
        resourceUid: ht,
        units: pn ? Math.round(mppDate(pn, 0)) / 100 : 1,
        workHours: Kt(yt.WORK),
        actualWorkHours: Kt(yt.ACTUAL_WORK),
        remainingWorkHours: Kt(yt.REMAINING_WORK),
        cost: Dn(yt.COST),
        actualCost: Dn(yt.ACTUAL_COST),
      });
    }
  } catch (de) {
    i.push(`Resources could not be decoded: ${de instanceof Error ? de.message : String(de)}`);
  }
  return m;
}
export { parseMpp };
