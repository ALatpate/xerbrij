import { parseDateTime } from "../core/xml-and-dates.js";
import { boldCell, headerCell, ix, readXlsx, writeXlsx } from "../reports/xlsx.js";
import { APP_NAME, sheetHeader } from "../app/brand.js";
const ox = [
    "Design complete",
    "Materials on site",
    "Equipment delivered",
    "Installed",
    "Tested",
    "Commissioned",
    "Handed over",
  ],
  LN = [
    {
      key: "schedule",
      label: "Schedule % complete",
    },
    {
      key: "quantity",
      label: "Quantity (accepted ÷ planned)",
    },
    {
      key: "physical",
      label: "Physical % (assessed)",
    },
    {
      key: "0/100",
      label: "0/100 on completion",
    },
    {
      key: "50/50",
      label: "50/50 start–finish",
    },
    {
      key: "20/80",
      label: "20/80 start–finish",
    },
    {
      key: "milestones",
      label: "Weighted milestones",
    },
    {
      key: "loe",
      label: "Level of effort",
    },
    {
      key: "planning",
      label: "Planning package",
    },
  ],
  UN = LN.map((t) => t.label),
  ON = [
    "Activity ID",
    "Activity name",
    "WBS",
    "Budget hours",
    "Budget cost",
    "Earning rule",
    "Planned quantity",
    "Unit",
    "Accepted quantity to date",
    "Physical % complete",
    "Actual hours to date",
    "Actual cost to date",
    "Trade / discipline",
    "Contractor",
    "System",
    "Area",
    "Equipment tag",
  ],
  HN = [
    "Activity ID",
    "Date",
    "Planned hours",
    "Earned hours",
    "Actual hours",
    "Actual cost",
    "Accepted quantity",
    "Unit",
    "Trade / discipline",
    "Crew",
    "Contractor",
    "Shift",
    "Overtime hours",
    "Evidence reference",
  ],
  zN = ["Week starting", "Trade / resource", "Planned headcount", "Actual headcount", "Planned hours", "Actual hours"],
  dw = [
    "System ID",
    "System name",
    "Area",
    "Activities (IDs, WBS name or part of a name)",
    "Owner",
    ...ox.flatMap((t) => [t, `${t}: evidence`]),
    "Notes",
  ],
  QN = [
    "Change ID",
    "Title",
    "Date raised",
    "Status",
    "Activities affected",
    "Hours impact",
    "Cost impact",
    "Days impact",
    "Owner",
    "Notes",
  ];
function evmTemplate(t) {
  const e = (t?.activities || []).filter((S) => !S.summary && S.activityType !== "WBS Summary"),
    n = new Map((t?.wbs || []).map((S) => [S.id, `${S.code ? S.code + " " : ""}${S.name}`])),
    i = new Map();
  for (const S of t?.assignments || []) {
    const N =
      i.get(S.activityId) ||
      i
        .set(S.activityId, {
          h: 0,
          c: 0,
          ah: 0,
          ac: 0,
        })
        .get(S.activityId);
    ((N.h += S.plannedHours || 0),
      (N.c += S.plannedCost || 0),
      (N.ah += S.actualHours || 0),
      (N.ac += S.actualCost || 0));
  }
  const o = (S, N) => sheetHeader(S, N),
    r = e.slice(0, 2).map((S) => S.id),
    c = o(
      "BUDGETS & PROGRESS",
      "One row per activity, prefilled from the programme. Fill Budget hours and/or Budget cost; the rest is optional. Save and upload in Xerbrij › EVM & Labour › Data & Assurance.",
    ),
    d = [...c.rows, ON.map((S, N) => headerCell(S, N >= 6))];
  for (const S of e) {
    const N = i.get(S.id);
    d.push([
      S.id,
      S.name,
      n.get(S.wbsId) || S.wbsId,
      N && N.h > 0 ? N.h : "",
      N && N.c > 0 ? N.c : "",
      "Schedule % complete",
      "",
      "",
      "",
      "",
      N && N.ah > 0 ? N.ah : "",
      N && N.ac > 0 ? N.ac : "",
      S.codes?.Trade || S.codes?.Discipline || "",
      S.codes?.Contractor || S.codes?.Subcontractor || "",
      S.codes?.System || "",
      S.codes?.Area || S.codes?.Location || "",
      "",
    ]);
  }
  e.length ||
    d.push([
      "A1000",
      "(activities appear here when the template is downloaded with a programme loaded)",
      "",
      "",
      "",
      "Schedule % complete",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
  const u = o(
      "PERIOD LEDGER (OPTIONAL)",
      "One row per activity per period (day or week). Values are for that period, NOT cumulative. Needed for recorded accomplishment and labour productivity by period.",
    ),
    f = [
      ...u.rows,
      HN.map((S) => headerCell(S)),
      [
        r[0] || "A1000",
        "2026-01-12",
        40,
        36,
        44,
        "",
        18,
        "m",
        "Electrical",
        "Crew A",
        "",
        "Day",
        4,
        "Timesheet TS-0112",
      ],
      [
        r[0] || "A1000",
        "2026-01-19",
        40,
        40,
        38,
        "",
        20,
        "m",
        "Electrical",
        "Crew A",
        "",
        "Day",
        0,
        "Timesheet TS-0119",
      ],
    ],
    A = o(
      "RESOURCE PLAN (OPTIONAL)",
      "Planned and actual headcount or hours per week by trade. Used for manpower histograms and the demonstrated-vs-required rate.",
    ),
    p = [
      ...A.rows,
      zN.map((S) => headerCell(S)),
      ["2026-01-12", "Electrical", 12, 10, 480, 410],
      ["2026-01-12", "Mechanical", 8, 8, 320, 335],
    ],
    g = o(
      "SYSTEMS & EQUIPMENT READINESS (OPTIONAL)",
      "One row per system. For each gate write Yes / Done / a date when accepted, 'In progress' when partly done, 'N/A' when it does not apply, or leave blank. Evidence = document or inspection reference.",
    ),
    m = [
      ...g.rows,
      dw.map((S, N) => headerCell(S, N > 4 && N < dw.length - 1)),
      [
        "SYS-01",
        "EXAMPLE – 11 kV switchgear (delete me)",
        "Substation",
        r[0] || "A1000",
        "Electrical lead",
        "Yes",
        "DR-114",
        "Yes",
        "GRN-2031",
        "In progress",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "Transformer delivery slipped to March",
      ],
    ],
    w = o(
      "CHANGES (OPTIONAL)",
      "Approved or pending changes and their impact. Hours/cost impacts adjust the budget at completion when the status is Approved.",
    ),
    v = [
      ...w.rows,
      QN.map((S) => headerCell(S)),
      [
        "CR-001",
        "EXAMPLE – Additional cable route (delete me)",
        "2026-01-10",
        "Approved",
        r[1] || "A1010",
        120,
        9500,
        3,
        "Project manager",
        "",
      ],
    ],
    y = o("HOW TO FILL", "What the tool does with each sheet"),
    x = [
      ...y.rows,
      [],
      [
        boldCell("Budgets"),
        "Budget hours/cost become BAC per activity. Activities without a budget are excluded from that basis and counted, never treated as zero. Earning rule decides how progress earns value (default: the programme's % complete).",
      ],
      [
        boldCell("Quantities"),
        "With rule 'Quantity', EV = accepted ÷ planned quantity. Accepted quantity above the planned quantity is flagged, not capped silently.",
      ],
      [
        boldCell("Actuals"),
        "Actual hours/cost to date are cumulative at the reporting date. Keep them separate from commitments and payments — only booked actuals belong here.",
      ],
      [
        boldCell("Period ledger"),
        "Period increments per activity/date. Duplicate activity/date/trade/crew keys are flagged. Records after the reporting date are excluded. With a ledger, EV and AC curves are recorded; without it they are reconstructed from actual dates and said so.",
      ],
      [
        boldCell("Systems & equipment"),
        "Gates are read in order; a system is ready when every applicable gate is accepted with evidence. Activities listed on a system row link it to the programme for expected dates.",
      ],
      [
        boldCell("Changes"),
        "Approved hours/cost impacts are shown against BAC as 'approved changes' — they are never mixed into the original budget.",
      ],
      [
        boldCell("Matching"),
        "Activity IDs must match the programme exactly (case-insensitive). Unmatched rows are listed on screen and left out — nothing is dropped silently.",
      ],
    ],
    k = (S, N = 16) => [
      N,
      ...Array.from(
        {
          length: S - 1,
        },
        () => 16,
      ),
    ],
    j = [
      {
        name: "Budgets",
        rows: d,
        widths: [16, 44, 28, 14, 14, 24, 14, 8, 16, 14, 14, 14, 18, 18, 16, 16, 16],
        freeze: 3,
        autoFilter: true,
        filterRow: 3,
        images: c.images,
        merges: c.merges,
        rowHeights: c.rowHeights,
        validations: e.length
          ? [
              {
                range: `F4:F${3 + e.length}`,
                list: UN,
              },
            ]
          : [],
        tabColor: "6236E0",
      },
      {
        name: "Period ledger",
        rows: f,
        widths: [16, 12, ...k(12, 12).slice(1)],
        freeze: 3,
        autoFilter: true,
        filterRow: 3,
        images: u.images,
        merges: u.merges,
        rowHeights: u.rowHeights,
      },
      {
        name: "Resource plan",
        rows: p,
        widths: [14, 24, 16, 16, 14, 14],
        freeze: 3,
        images: A.images,
        merges: A.merges,
        rowHeights: A.rowHeights,
      },
      {
        name: "Systems & equipment",
        rows: m,
        widths: [12, 36, 16, 36, 18, ...ox.flatMap(() => [16, 16]), 30],
        freeze: 3,
        autoFilter: true,
        filterRow: 3,
        images: g.images,
        merges: g.merges,
        rowHeights: g.rowHeights,
      },
      {
        name: "Changes",
        rows: v,
        widths: [12, 40, 12, 12, 30, 12, 12, 12, 18, 30],
        freeze: 3,
        images: w.images,
        merges: w.merges,
        rowHeights: w.rowHeights,
      },
      {
        name: "How to fill",
        rows: x,
        widths: [16, 150],
        images: y.images,
        merges: y.merges,
        rowHeights: y.rowHeights,
        gridlines: false,
      },
    ];
  return writeXlsx(j, {
    title: "EVM data pack",
    creator: APP_NAME,
  });
}
const Qh = (t) =>
    (t || "")
      .toLowerCase()
      .replace(/[^a-z0-9%/]+/g, " ")
      .trim(),
  Pa = (t) => {
    if (t == null) return null;
    const e = String(t)
      .replace(/[,\s]/g, "")
      .replace(/%$/, "")
      .replace(/^[€£$]/, "")
      .trim();
    if (e === "" || e === "-") return null;
    const n = Number(e);
    return Number.isFinite(n) ? n : null;
  };
function Qn(t, ...e) {
  const n = t.map(Qh);
  for (const i of e) {
    const o = i.join(" "),
      r = n.findIndex((c) => c === o);
    if (r >= 0) return r;
  }
  for (const i of e) {
    const o = n.findIndex((r) => i.every((c) => r.includes(c)));
    if (o >= 0) return o;
  }
  return -1;
}
function gm(t, e) {
  const n = (i) => i.filter((o) => (o ?? "").toString().trim() !== "").length >= 2;
  return t.findIndex((i) => n(i) && e.every((o) => Qn(i, o) >= 0));
}
function Al(t) {
  if (t == null) return "";
  const e = String(t).trim();
  if (!e) return "";
  if (/^\d{4,6}(\.\d+)?$/.test(e)) {
    const o = Number(e);
    if (o > 2e4 && o < 8e4) {
      const r = Math.round((o - 25569) * 864e5);
      return new Date(r).toISOString().slice(0, 10);
    }
  }
  let n = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(e);
  if (n) return `${n[1]}-${n[2].padStart(2, "0")}-${n[3].padStart(2, "0")}`;
  if (((n = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(e)), n))
    return `${n[3].length === 2 ? `20${n[3]}` : n[3]}-${n[2].padStart(2, "0")}-${n[1].padStart(2, "0")}`;
  const i = new Date(e);
  return !Number.isNaN(i.getTime()) && /[a-z]/i.test(e)
    ? `${i.getFullYear()}-${String(i.getMonth() + 1).padStart(2, "0")}-${String(i.getDate()).padStart(2, "0")}`
    : "";
}
const WN = (t) => {
    const e = Qh(t);
    return e
      ? e.includes("quantity")
        ? "quantity"
        : e.includes("physical")
          ? "physical"
          : e.includes("0/100") || e.includes("0 100")
            ? "0/100"
            : e.includes("50/50") || e.includes("50 50")
              ? "50/50"
              : e.includes("20/80") || e.includes("20 80")
                ? "20/80"
                : e.includes("milestone")
                  ? "milestones"
                  : e.includes("effort") || e === "loe"
                    ? "loe"
                    : e.includes("planning")
                      ? "planning"
                      : e.includes("imported")
                        ? "imported"
                        : "schedule"
      : "schedule";
  },
  qN = (t) => {
    const e = Qh(t);
    if (!e)
      return {
        status: "open",
        date: "",
      };
    if (e === "n/a" || e === "na" || e.includes("not applicable"))
      return {
        status: "na",
        date: "",
      };
    if (/^(yes|y|done|complete|completed|accepted|ok|true|1)$/.test(e))
      return {
        status: "accepted",
        date: "",
      };
    const n = Al(t);
    return n
      ? {
          status: "accepted",
          date: n,
        }
      : e.includes("progress") ||
          e.includes("partial") ||
          e.includes("wip") ||
          e.includes("started") ||
          /^\d+ ?%$/.test(e)
        ? {
            status: "partial",
            date: "",
          }
        : /^(no|n|open|pending|not|false|0|outstanding)/.test(e)
          ? {
              status: "open",
              date: "",
            }
          : {
              status: "partial",
              date: "",
            };
  },
  uw = (t) =>
    (t || "")
      .split(/[;,|\n]+/)
      .map((e) => e.trim())
      .filter(Boolean),
  Rf = (t) =>
    t.findIndex((e) => {
      const n = Qh(e);
      return n === "date" || (/^(date|week|period|day)\b/.test(n) && !/to date/.test(n));
    }),
  On = (t, e) => (e >= 0 ? (t[e] ?? "").toString().trim() : "");
async function readEvmPack(t) {
  const e = new Uint8Array(await t.arrayBuffer()),
    n = {
      fileName: t.name,
      budgets: [],
      ledger: [],
      resourcePlan: [],
      systems: [],
      changes: [],
      classification: new Map(),
      warnings: [],
      errors: [],
      sheetsRead: [],
    };
  let i;
  if (/\.csv$|\.txt$/i.test(t.name))
    i = [
      {
        name: t.name.replace(/\.[^.]+$/, ""),
        rows: ix(new TextDecoder().decode(e)),
      },
    ];
  else
    try {
      i = await readXlsx(e);
    } catch (g) {
      return (n.errors.push(`Could not read the workbook: ${g.message}`), n);
    }
  const o = (g, m, w = false) => g.rows.slice(0, 8).some((v) => m.every((y) => Qn(v, y) >= 0) && (!w || Rf(v) >= 0)),
    r = new Set(),
    c = (g, m, w = false) => {
      const v =
        i.find((y) => !r.has(y.name) && g.test(y.name)) ||
        i.find((y) => !r.has(y.name) && !/how to|instruction/i.test(y.name) && o(y, m, w));
      return (v && r.add(v.name), v);
    },
    d = c(/ledger|timesheet|period/i, [["activity", "id"], ["hours"]], true),
    u = c(/resource|manpower|histogram/i, [["week"], ["headcount"]]),
    f = c(/system|equipment|readiness/i, [["system"], ["installed"]]),
    A = c(/change|variation/i, [["change", "id"], ["status"]]),
    p =
      c(/budget|progress|activities/i, [["activity", "id"], ["budget"]]) ||
      i.find((g) => !r.has(g.name) && o(g, [["activity", "id"], ["hours"]]));
  if (p) {
    const g = gm(p.rows, [["activity", "id"]]);
    if (g < 0) n.warnings.push(`Sheet '${p.name}': no header row with 'Activity ID'.`);
    else {
      const m = p.rows[g];
      n.sheetsRead.push(p.name);
      const w = {
        id: Qn(m, ["activity", "id"], ["task", "id"], ["id"]),
        bh: Qn(m, ["budget", "hours"], ["budget", "hrs"], ["planned", "hours"], ["bac", "hours"], ["hours"]),
        bc: Qn(m, ["budget", "cost"], ["bac"], ["budget", "value"], ["budget"]),
        rule: Qn(m, ["earning", "rule"], ["rule"], ["method"]),
        qty: Qn(m, ["planned", "quantity"], ["quantity"], ["qty"]),
        unit: Qn(m, ["unit"]),
        acc: Qn(m, ["accepted", "quantity"], ["accepted"], ["installed", "quantity"]),
        phys: Qn(m, ["physical", "%"], ["physical"]),
        ah: Qn(m, ["actual", "hours"], ["actual", "hrs"]),
        ac: Qn(m, ["actual", "cost"], ["actual", "spend"]),
        trade: Qn(m, ["trade"], ["discipline"]),
        contractor: Qn(m, ["contractor"], ["subcontractor"], ["vendor"]),
        system: Qn(m, ["system"]),
        area: Qn(m, ["area"], ["location"], ["zone"]),
        equip: Qn(m, ["equipment"], ["tag"]),
        ms: Qn(m, ["milestone", "weights"]),
        msd: Qn(m, ["milestone", "done"]),
      };
      (w.bh >= 0 && /actual|earned|remaining/i.test(m[w.bh]) && (w.bh = -1),
        (w.bc === w.bh || (w.bc >= 0 && /actual|hours/i.test(m[w.bc]))) && (w.bc = -1));
      for (let v = g + 1; v < p.rows.length; v++) {
        const y = p.rows[v],
          x = On(y, w.id);
        if (!x) continue;
        const k = {
          activityId: x,
          budgetHours: Pa(On(y, w.bh)),
          budgetCost: Pa(On(y, w.bc)),
          rule: WN(On(y, w.rule)),
          quantity: Pa(On(y, w.qty)),
          unit: On(y, w.unit),
          accepted: Pa(On(y, w.acc)),
          physicalPercent: Pa(On(y, w.phys)),
          actualHours: Pa(On(y, w.ah)),
          actualCost: Pa(On(y, w.ac)),
          source: `${p.name}!${v + 1}`,
        };
        if (w.ms >= 0) {
          const M = On(y, w.ms)
            .split(/[;,/ ]+/)
            .map(Number)
            .filter((z) => Number.isFinite(z));
          M.length &&
            ((k.milestoneWeights = M.map((z) => (M.reduce((U, O) => U + O, 0) > 1.5 ? z / 100 : z))),
            (k.milestoneDone = On(y, w.msd)
              .split(/[;,/ ]+/)
              .map((z) => /^(y|yes|1|true|done)$/i.test(z.trim()))));
        }
        (k.rule === "quantity" &&
          (k.quantity == null || k.accepted == null) &&
          n.warnings.push(`${x}: quantity rule needs planned and accepted quantities (row ${v + 1}).`),
          k.physicalPercent != null &&
            (k.physicalPercent < 0 || k.physicalPercent > 100) &&
            (n.warnings.push(`${x}: physical % outside 0–100 ignored (row ${v + 1}).`), (k.physicalPercent = null)));
        for (const M of ["budgetHours", "budgetCost", "actualHours", "actualCost", "quantity", "accepted"])
          k[M] != null && k[M] < 0 && (n.warnings.push(`${x}: negative ${M} ignored (row ${v + 1}).`), (k[M] = null));
        n.budgets.push(k);
        const j = {},
          S = On(y, w.trade),
          N = On(y, w.contractor),
          D = On(y, w.system),
          T = On(y, w.area),
          I = On(y, w.equip);
        (S && (j.trade = S),
          N && (j.contractor = N),
          D && (j.system = D),
          T && (j.area = T),
          I && (j.equipment = I),
          Object.keys(j).length && n.classification.set(x.toLowerCase(), j));
      }
    }
  }
  if (d) {
    const g = d.rows.findIndex((m, w) => w < 12 && Qn(m, ["activity", "id"]) >= 0 && Rf(m) >= 0);
    if (g < 0) n.warnings.push(`Sheet '${d.name}': no header row with 'Activity ID' and 'Date'.`);
    else {
      const m = d.rows[g];
      n.sheetsRead.push(d.name);
      const w = {
        id: Qn(m, ["activity", "id"], ["id"]),
        date: Rf(m),
        ph: Qn(m, ["planned", "hours"]),
        eh: Qn(m, ["earned", "hours"], ["earned"]),
        ah: Qn(m, ["actual", "hours"], ["hours", "worked"], ["actual"]),
        ac: Qn(m, ["actual", "cost"], ["cost"]),
        aq: Qn(m, ["accepted", "quantity"], ["quantity"], ["qty"]),
        unit: Qn(m, ["unit"]),
        trade: Qn(m, ["trade"], ["discipline"]),
        crew: Qn(m, ["crew"], ["gang"]),
        contractor: Qn(m, ["contractor"], ["subcontractor"]),
        shift: Qn(m, ["shift"]),
        ot: Qn(m, ["overtime"]),
        ev: Qn(m, ["evidence"], ["reference"], ["timesheet"]),
      };
      for (let v = g + 1; v < d.rows.length; v++) {
        const y = d.rows[v],
          x = On(y, w.id);
        if (!x) continue;
        const k = Al(On(y, w.date));
        if (!k) {
          n.warnings.push(`${x}: unreadable date '${On(y, w.date)}' (row ${v + 1}) — record skipped.`);
          continue;
        }
        const j = {
          activityId: x,
          date: k,
          plannedHours: Pa(On(y, w.ph)),
          earnedHours: Pa(On(y, w.eh)),
          actualHours: Pa(On(y, w.ah)),
          actualCost: Pa(On(y, w.ac)),
          acceptedQuantity: Pa(On(y, w.aq)),
          unit: On(y, w.unit),
          trade: On(y, w.trade),
          crew: On(y, w.crew),
          contractor: On(y, w.contractor),
          shift: On(y, w.shift),
          overtimeHours: Pa(On(y, w.ot)),
          evidence: On(y, w.ev),
          source: `${d.name}!${v + 1}`,
        };
        for (const S of ["plannedHours", "earnedHours", "actualHours", "actualCost", "acceptedQuantity"])
          j[S] != null &&
            j[S] < 0 &&
            (n.warnings.push(`${x} ${k}: negative ${S} ignored (row ${v + 1}) — reconcile corrections upstream.`),
            (j[S] = null));
        n.ledger.push(j);
      }
    }
  }
  if (u) {
    const g = gm(u.rows, [["week"]]);
    if (g >= 0) {
      const m = u.rows[g];
      n.sheetsRead.push(u.name);
      const w = {
        date: Rf(m) >= 0 ? Rf(m) : Qn(m, ["week"], ["date"]),
        res: Qn(m, ["trade"], ["resource"], ["discipline"]),
        ph: Qn(m, ["planned", "head"]),
        ahd: Qn(m, ["actual", "head"]),
        phr: Qn(m, ["planned", "hours"]),
        ahr: Qn(m, ["actual", "hours"]),
      };
      for (let v = g + 1; v < u.rows.length; v++) {
        const y = u.rows[v],
          x = Al(On(y, w.date)),
          k = On(y, w.res);
        !x ||
          !k ||
          n.resourcePlan.push({
            date: x,
            resource: k,
            plannedHeads: Pa(On(y, w.ph)),
            actualHeads: Pa(On(y, w.ahd)),
            plannedHours: Pa(On(y, w.phr)),
            actualHours: Pa(On(y, w.ahr)),
            row: v + 1,
          });
      }
    }
  }
  if (f) {
    const g = gm(f.rows, [["system"]]);
    if (g >= 0) {
      const m = f.rows[g];
      n.sheetsRead.push(f.name);
      const w = {
          id: Qn(m, ["system", "id"], ["id"]),
          name: Qn(m, ["system", "name"], ["system"]),
          area: Qn(m, ["area"]),
          acts: Qn(m, ["activities"], ["activity"]),
          owner: Qn(m, ["owner"]),
          notes: Qn(m, ["notes"], ["comment"]),
        },
        v = new Set([w.id, w.name, w.area, w.acts, w.owner, w.notes]),
        y = [];
      m.forEach((x, k) => {
        if (v.has(k) || !x || /evidence|reference/i.test(x)) return;
        const j = Qh(x.replace(/\(.*?\)/g, "")),
          S = /evidence|reference/i.test(m[k + 1] || "")
            ? k + 1
            : m.findIndex(
                (N, D) => D !== k && /evidence|reference/i.test(N) && Qh(N.replace(/\(.*?\)/g, "")).startsWith(j),
              );
        y.push({
          name: x.replace(/\s*\(.*?\)/g, "").trim(),
          col: k,
          ev: S,
        });
      });
      for (let x = g + 1; x < f.rows.length; x++) {
        const k = f.rows[x],
          j = On(k, w.id) || On(k, w.name);
        j &&
          n.systems.push({
            id: j,
            name: On(k, w.name) || j,
            area: On(k, w.area),
            activityRefs: uw(On(k, w.acts)),
            owner: On(k, w.owner),
            notes: On(k, w.notes),
            row: x + 1,
            gates: y.map((S) => {
              const N = qN(On(k, S.col));
              return {
                name: S.name,
                status: N.status,
                date: N.date,
                evidence: On(k, S.ev),
              };
            }),
          });
      }
    }
  }
  if (A) {
    const g = gm(A.rows, [["change", "id"]]);
    if (g >= 0) {
      const m = A.rows[g];
      n.sheetsRead.push(A.name);
      const w = {
        id: Qn(m, ["change", "id"], ["id"]),
        title: Qn(m, ["title"], ["description"], ["change"]),
        raised: Qn(m, ["raised"], ["date"]),
        status: Qn(m, ["status"]),
        acts: Qn(m, ["activities"], ["activity"]),
        hours: Qn(m, ["hours"]),
        cost: Qn(m, ["cost"], ["value"]),
        days: Qn(m, ["days"], ["time", "impact"], ["delay"]),
        owner: Qn(m, ["owner"]),
        notes: Qn(m, ["notes"], ["comment"]),
      };
      for (let v = g + 1; v < A.rows.length; v++) {
        const y = A.rows[v],
          x = On(y, w.id);
        x &&
          n.changes.push({
            id: x,
            title: On(y, w.title),
            raised: Al(On(y, w.raised)),
            status: On(y, w.status) || "Pending",
            activityRefs: uw(On(y, w.acts)),
            hours: Pa(On(y, w.hours)),
            cost: Pa(On(y, w.cost)),
            days: Pa(On(y, w.days)),
            owner: On(y, w.owner),
            notes: On(y, w.notes),
            row: v + 1,
          });
      }
    }
  }
  return (
    n.sheetsRead.length ||
      n.errors.push(
        "No recognisable sheet: expected 'Budgets' (Activity ID + Budget hours/cost), 'Period ledger' (Activity ID + Date + hours), 'Resource plan', 'Systems & equipment' or 'Changes'. Download the template for the layout.",
      ),
    n
  );
}
function Hm(t, e) {
  const n = e.activities.filter((u) => !u.summary && u.activityType !== "WBS Summary"),
    i = new Map(n.map((u) => [u.id.toLowerCase(), u.id])),
    o = new Map();
  for (const u of e.wbs) (o.get(u.parentId || "") || o.set(u.parentId || "", []).get(u.parentId || "")).push(u.id);
  const r = (u) => {
      const f = new Set(),
        A = [u];
      for (; A.length;) {
        const p = A.pop();
        f.add(p);
        for (const g of o.get(p) || []) A.push(g);
      }
      return f;
    },
    c = new Set(),
    d = [];
  for (const u of t) {
    const f = u.toLowerCase();
    if (i.has(f)) {
      c.add(i.get(f));
      continue;
    }
    const A =
      e.wbs.find((g) => g.code.toLowerCase() === f || g.name.toLowerCase() === f) ||
      e.wbs.find((g) => g.name.toLowerCase().includes(f) && f.length >= 3);
    if (A) {
      const g = r(A.id);
      let m = 0;
      for (const w of n) g.has(w.wbsId) && (c.add(w.id), m++);
      if (m) continue;
    }
    let p = 0;
    if (f.length >= 3) for (const g of n) g.name.toLowerCase().includes(f) && (c.add(g.id), p++);
    p || d.push(u);
  }
  return {
    ids: [...c],
    unmatched: d,
  };
}
function resourceHistogram(t, e) {
  const n = e.activities.filter((g) => !g.summary && g.activityType !== "WBS Summary"),
    i = new Map(n.map((g) => [g.id.toLowerCase(), g.id])),
    o = [],
    r = new Set(),
    c = {
      rows: t.budgets.length,
      matched: 0,
      unmatched: [],
      duplicates: [],
      withHours: 0,
      withCost: 0,
      hoursTotal: 0,
      costTotal: 0,
      actualHoursTotal: 0,
      actualCostTotal: 0,
    };
  for (const g of t.budgets) {
    const m = g.activityId.toLowerCase();
    if (!i.has(m)) {
      c.unmatched.push(g.activityId);
      continue;
    }
    if (r.has(m)) {
      c.duplicates.push(g.activityId);
      continue;
    }
    (r.add(m),
      c.matched++,
      g.budgetHours != null && (c.withHours++, (c.hoursTotal += g.budgetHours)),
      g.budgetCost != null && (c.withCost++, (c.costTotal += g.budgetCost)),
      (c.actualHoursTotal += g.actualHours || 0),
      (c.actualCostTotal += g.actualCost || 0));
  }
  const d = new Set(),
    u = {
      rows: t.ledger.length,
      matched: 0,
      unmatched: [],
      duplicates: 0,
      firstDate: "",
      lastDate: "",
      earnedTotal: 0,
      actualTotal: 0,
      actualCostTotal: 0,
      negatives: 0,
    },
    f = new Set();
  for (const g of t.ledger) {
    const m = g.activityId.toLowerCase();
    if (!i.has(m)) {
      f.add(g.activityId);
      continue;
    }
    u.matched++;
    const w = `${m}|${g.date}|${g.trade || ""}|${g.crew || ""}|${g.contractor || ""}|${g.shift || ""}`;
    (d.has(w) && u.duplicates++,
      d.add(w),
      (!u.firstDate || g.date < u.firstDate) && (u.firstDate = g.date),
      (!u.lastDate || g.date > u.lastDate) && (u.lastDate = g.date),
      (u.earnedTotal += g.earnedHours || 0),
      (u.actualTotal += g.actualHours || 0),
      (u.actualCostTotal += g.actualCost || 0));
  }
  u.unmatched = [...f];
  const A = {
    rows: t.systems.length,
    matched: 0,
    unmatchedRefs: [],
  };
  for (const g of t.systems) {
    const m = Hm(g.activityRefs, e);
    ((m.ids.length || !g.activityRefs.length) && A.matched++,
      A.unmatchedRefs.push(...m.unmatched.map((w) => `${g.id}: ${w}`)));
  }
  const p = {
    rows: t.changes.length,
    matched: 0,
    unmatchedRefs: [],
  };
  for (const g of t.changes) {
    const m = Hm(g.activityRefs, e);
    ((m.ids.length || !g.activityRefs.length) && p.matched++,
      p.unmatchedRefs.push(...m.unmatched.map((w) => `${g.id}: ${w}`)));
  }
  return (
    c.unmatched.length &&
      o.push(`${c.unmatched.length} budget rows do not match an activity ID in the programme and are left out.`),
    c.duplicates.length && o.push(`${c.duplicates.length} duplicate budget rows (first row kept).`),
    u.unmatched.length && o.push(`${u.unmatched.length} ledger activity IDs are not in the programme.`),
    u.duplicates &&
      o.push(
        `${u.duplicates} duplicate ledger keys (activity/date/trade/crew/contractor/shift) — both are counted; reconcile upstream.`,
      ),
    c.actualHoursTotal > 0 &&
      u.actualTotal > 0 &&
      Math.abs(c.actualHoursTotal - u.actualTotal) / Math.max(c.actualHoursTotal, u.actualTotal) > 0.02 &&
      o.push(
        `Actual hours differ between the Budgets sheet (${Math.round(c.actualHoursTotal)} h) and the period ledger (${Math.round(u.actualTotal)} h); the ledger is used where it exists.`,
      ),
    {
      budgets: c,
      ledger: u,
      systems: A,
      changes: p,
      warnings: o,
    }
  );
}
function lx(t, e) {
  const n = new Map(e.activities.map((d) => [d.id.toLowerCase(), d.id])),
    i = new Set(),
    o = t.budgets.flatMap((d) => {
      const u = n.get(d.activityId.toLowerCase());
      return !u || i.has(u)
        ? []
        : (i.add(u),
          [
            {
              ...d,
              activityId: u,
            },
          ]);
    }),
    r = t.ledger.flatMap((d) => {
      const u = n.get(d.activityId.toLowerCase());
      return u
        ? [
            {
              ...d,
              activityId: u,
            },
          ]
        : [];
    }),
    c = new Map();
  for (const [d, u] of t.classification) {
    const f = n.get(d);
    f && c.set(f, u);
  }
  return {
    ...t,
    budgets: o,
    ledger: r,
    classification: c,
  };
}
const GN = [
  [/design/i, /design|drawing|ifc|engineer/i],
  [/material/i, /material|procure|deliver|supply/i],
  [/equipment|owner.?supplied|free.?issue/i, /equipment|owner.?supplied|free.?issue|deliver/i],
  [/install/i, /install|erect|fit|mount|lay|pull|terminat/i],
  [/test/i, /test|inspect|loop|pressure|megger|ir /i],
  [/commission/i, /commission|energi|start.?up|pre.?comm/i],
  [/hand|handover|takeover/i, /hand.?over|take.?over|completion|certificate|close.?out/i],
];
function readinessGates(t, e, n) {
  const i = [],
    o = [];
  for (const u of t) for (const f of u.gates) o.includes(f.name) || o.push(f.name);
  const r = t.map((u) => {
    const f = e
        ? Hm(u.activityRefs, e)
        : {
            ids: [],
            unmatched: u.activityRefs,
          },
      A = e ? e.activities.filter((j) => f.ids.includes(j.id)) : [],
      p = u.gates.map((j) => {
        const S = GN.find(([O]) => O.test(j.name))?.[1],
          N = S ? A.filter((O) => S.test(O.name)) : [],
          D = N.map((O) => parseDateTime(O.actualFinish || O.finish)).filter((O) => Number.isFinite(O)),
          T = D.length ? Math.max(...D) : null,
          I = N.reduce((O, re) => O + (re.durationHours || 0), 0),
          M = N.reduce((O, re) => O + ((re.durationHours || 0) * (re.percentComplete || 0)) / 100, 0),
          z = N.length ? (I > 0 ? (100 * M) / I : N.every((O) => O.actualFinish) ? 100 : 0) : null,
          U = N.length
            ? N.every((O) => O.actualFinish || (O.percentComplete || 0) >= 100)
              ? "complete"
              : N.some((O) => O.actualStart || (O.percentComplete || 0) > 0)
                ? "in progress"
                : "not started"
            : "n/a";
        return {
          name: j.name,
          status: j.status,
          date: j.date,
          evidence: j.evidence,
          expected: T,
          scheduleStatus: U,
          schedulePct: z,
          activityIds: N.map((O) => O.id),
          late: j.status !== "accepted" && j.status !== "na" && T != null && T < n,
          acceptedWithoutEvidence: j.status === "accepted" && !j.evidence,
        };
      }),
      g = p.filter((j) => j.status !== "na"),
      m = g.filter((j) => j.status === "accepted"),
      w = g.find((j) => j.status !== "accepted") || null,
      v = p.filter((j) => j.acceptedWithoutEvidence).map((j) => j.name),
      y = p
        .filter(
          (j) =>
            (j.status === "accepted" && j.scheduleStatus === "not started") ||
            (j.status === "open" && j.scheduleStatus === "complete"),
        )
        .map(
          (j) =>
            `${j.name}: register says ${j.status === "accepted" ? "accepted" : "open"}, programme says ${j.scheduleStatus}`,
        ),
      x = A.map((j) => parseDateTime(j.actualFinish || j.finish)).filter((j) => Number.isFinite(j)),
      k = g.length > 0 && m.length === g.length && v.length === 0;
    return {
      id: u.id,
      name: u.name,
      area: u.area,
      owner: u.owner,
      notes: u.notes,
      row: u.row,
      gates: p,
      activityIds: f.ids,
      unmatched: f.unmatched,
      accepted: m.length,
      applicable: g.length,
      ready: k,
      blocking: w ? w.name : null,
      nextGate: w ? w.name : null,
      expectedFinish: x.length ? Math.max(...x) : null,
      readinessPct: g.length ? (100 * m.length) / g.length : 0,
      unsupported: v,
      conflicts: y,
    };
  });
  (e || i.push("No programme loaded: gate expectations and conflicts cannot be derived."),
    r.some((u) => u.unmatched.length) &&
      i.push("Some system rows reference activities that are not in the programme; they are listed per system."));
  const c = r.filter((u) => u.unsupported.length).length,
    d = r.filter((u) => u.conflicts.length).length;
  return (
    c &&
      i.push(
        `${c} system${c === 1 ? " has" : "s have"} accepted gates without an evidence reference — shown as unsupported, not ready.`,
      ),
    {
      systems: r,
      gateNames: o,
      counts: {
        systems: r.length,
        ready: r.filter((u) => u.ready).length,
        blocked: r.filter((u) => !u.ready).length,
        unsupported: c,
        conflicts: d,
      },
      notes: i,
    }
  );
}
export { evmTemplate, readEvmPack, Hm, resourceHistogram, lx, readinessGates };
