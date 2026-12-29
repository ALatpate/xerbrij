import { boldCell, headerCell, ix, readXlsx, writeXlsx } from "../reports/xlsx.js";
import { sheetHeader } from "../app/brand.js";
const lI = [
    "Risk ID",
    "Risk",
    "Threat or Opportunity",
    "Chance it happens (%)",
    "Minimum delay if it happens (days)",
    "Most likely delay (days)",
    "Maximum delay (days)",
    "Activities affected (activity IDs, WBS name or part of an activity name)",
  ],
  cI = ["Owner (optional)", "Mitigation / notes (optional)"],
  dI = ["Activity ID", "Activity name", "Minimum %", "Most likely %", "Maximum %"],
  uI = [
    "Risk ID",
    "Status",
    "Impact distribution",
    "How the delay applies",
    "After mitigation: chance (%)",
    "After mitigation: Minimum (days)",
    "After mitigation: Most likely (days)",
    "After mitigation: Maximum (days)",
    "Mitigation action",
    "Cost impact Minimum",
    "Cost impact Most likely",
    "Cost impact Maximum",
    "Correlation group",
    "Category",
  ],
  hI = ["Threat", "Opportunity"],
  fI = ["Open", "Mitigated", "Realised", "Closed"],
  pI = ["PERT", "Triangular", "Uniform", "Lognormal"],
  Pw = ["Add to each affected activity", "Split across affected activities", "Percent of duration"];
function riskRegisterTemplate(t, e) {
  const n = (t?.activities || []).filter((y) => !y.summary && y.activityType !== "WBS Summary"),
    i = new Map((t?.wbs || []).map((y) => [y.id, `${y.code ? y.code + " " : ""}${y.name}`])),
    o = n.slice(0, 2).map((y) => y.id),
    r = (y, x) => sheetHeader(y, x),
    c = r(
      "RISK REGISTER",
      "One row per risk. Fill the purple columns; the grey ones are optional. Save and upload in Xerbrij › Risk / QSRA › Risk register.",
    ),
    d = [...lI.map((y) => headerCell(y)), ...cI.map((y) => headerCell(y, true))],
    u = [
      ...c.rows,
      d,
      [
        "R-001",
        "EXAMPLE – Planning permission appeal (delete me)",
        "Threat",
        30,
        20,
        40,
        90,
        o[0] || "A1000",
        "Planning lead",
        "Appeal response pack prepared in advance",
      ],
      [
        "R-002",
        "EXAMPLE – Switchgear delivered early (delete me)",
        "Opportunity",
        25,
        5,
        10,
        15,
        o[1] || "A1010",
        "Procurement lead",
        "",
      ],
    ],
    f = r(
      "ACTIVITY DURATION RANGES (OPTIONAL)",
      `Only for activities whose duration uncertainty differs from the on-screen default (${e.optimisticPct} / 100 / ${e.pessimisticPct} %). 100 = the planned duration. Leave rows blank to keep the default.`,
    ),
    A = [...f.rows, dI.map((y) => headerCell(y))];
  for (const y of n) A.push([y.id, `${y.name}${y.wbsId && i.get(y.wbsId) ? `  [${i.get(y.wbsId)}]` : ""}`, "", "", ""]);
  n.length ||
    A.push(["A1000", "(activity IDs appear here when the template is downloaded with a schedule loaded)", "", "", ""]);
  const p = r(
      "ADVANCED (OPTIONAL)",
      "Extra detail per risk, matched by Risk ID. Leave this sheet untouched unless you need mitigation, cost or distribution modelling.",
    ),
    g = [
      ...p.rows,
      uI.map((y) => headerCell(y, true)),
      [
        "R-001",
        "Open",
        "PERT",
        Pw[0],
        15,
        10,
        20,
        45,
        "Pre-application engagement with objectors",
        5e4,
        12e4,
        3e5,
        "Consents",
        "Permits",
      ],
    ],
    m = r("HOW TO FILL", "Five things to know"),
    w = [
      ...m.rows,
      [],
      [
        boldCell("1"),
        "Risk ID and Risk: any short code and a plain description. Threat adds time, Opportunity removes time.",
      ],
      [boldCell("2"), "Chance it happens (%): 0–100. Each simulation run draws whether the risk occurs."],
      [
        boldCell("3"),
        "Delay if it happens: minimum, most likely and maximum in WORKING DAYS, added to every affected activity (always positive numbers).",
      ],
      [
        boldCell("4"),
        "Activities affected: activity IDs exactly as shown in the tool, separated by ; or , — or a WBS name/code to hit a whole branch (e.g. Permits, 1.3), or part of an activity name.",
      ],
      [
        boldCell("5"),
        "Upload the file. Rows that match no activity are listed on screen and left out, nothing is silently dropped. Pre/post-mitigation, cost and distributions live on the Advanced sheet.",
      ],
      [],
      [
        boldCell("Modelling"),
        "Impacts apply to the remaining duration of in-progress activities and the full duration of unstarted ones; complete activities never change. Every iteration re-runs the schedule's own critical-path logic, calendars, lags, constraints and data date.",
      ],
    ],
    v = [
      {
        name: "Risk register",
        rows: u,
        widths: [18, 46, 16, 15, 17, 17, 17, 46, 18, 44],
        freeze: 3,
        autoFilter: true,
        tabColor: "6236E0",
        validations: [
          {
            range: "C4:C2000",
            list: hI,
          },
        ],
        images: c.images,
        merges: c.merges,
        rowHeights: {
          ...c.rowHeights,
          3: 44,
        },
        zoom: 110,
      },
      {
        name: "Activity ranges (optional)",
        rows: A,
        widths: [26, 70, 14, 15, 14],
        freeze: 3,
        autoFilter: true,
        tabColor: "140B2E",
        images: f.images,
        merges: f.merges,
        rowHeights: {
          ...f.rowHeights,
          3: 30,
        },
      },
      {
        name: "Advanced (optional)",
        rows: g,
        widths: [18, 12, 16, 28, 15, 15, 16, 15, 40, 14, 16, 14, 16, 14],
        freeze: 3,
        autoFilter: true,
        tabColor: "6D6689",
        validations: [
          {
            range: "B4:B2000",
            list: fI,
          },
          {
            range: "C4:C2000",
            list: pI,
          },
          {
            range: "D4:D2000",
            list: Pw,
          },
        ],
        images: p.images,
        merges: p.merges,
        rowHeights: {
          ...p.rowHeights,
          3: 40,
        },
      },
      {
        name: "How to fill",
        rows: w,
        widths: [18, 150],
        images: m.images,
        merges: m.merges,
        rowHeights: m.rowHeights,
      },
    ];
  return writeXlsx(v, {
    title: "Risk register template",
  });
}
const gp = (t) =>
    (t || "")
      .toLowerCase()
      .replace(/[^a-z0-9%*]+/g, " ")
      .trim(),
  No = (t) => {
    if (t == null) return null;
    const e = String(t)
      .replace(/[%,]/g, "")
      .replace(/\s*(d|days|day)\s*$/i, "")
      .trim();
    if (e === "") return null;
    const n = Number(e);
    return Number.isFinite(n) ? n : null;
  };
function ss(t, ...e) {
  const n = t.map(gp);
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
function xu(t, e, n) {
  const i = (r) => r.filter((c) => (c ?? "").toString().trim() !== "").length >= 3;
  let o = t.findIndex((r) => i(r) && r.some((c) => e.includes(gp(c))));
  return (o < 0 && (o = t.findIndex((r) => i(r) && n.every((c) => ss(r, c) >= 0))), o);
}
function Rw(t, e) {
  const n = gp(t || "");
  return n
    ? n.startsWith("pert") || n.includes("beta")
      ? "pert"
      : n.startsWith("tri")
        ? "triangular"
        : n.startsWith("uni")
          ? "uniform"
          : n.startsWith("log")
            ? "lognormal"
            : e
    : e;
}
function AI(t) {
  const e = gp(t || "");
  return e.includes("split")
    ? "split"
    : e.includes("%") || e.includes("percent") || e.includes("multipl")
      ? "percent"
      : "each";
}
const gI = (t) =>
  (t || "")
    .split(/[;,|\n]+/)
    .map((e) => e.trim())
    .filter(Boolean);
async function readRiskRegister(t) {
  const e = new Uint8Array(await t.arrayBuffer()),
    n = {
      fileName: t.name,
      risks: [],
      uncertainties: [],
      warnings: [],
      errors: [],
    };
  let i;
  if (/\.csv$|\.txt$/i.test(t.name))
    i = [
      {
        name: "Risks",
        rows: ix(new TextDecoder().decode(e)),
      },
    ];
  else
    try {
      i = await readXlsx(e);
    } catch (A) {
      return (n.errors.push(`Could not read the workbook: ${A.message}`), n);
    }
  const o = (A, p) => A.rows.slice(0, 8).some((g) => p.every((m) => ss(g, m) >= 0)),
    r =
      i.find((A) => /^risk register$|^risks$/i.test(A.name.trim())) ||
      i.find(
        (A) => !/advanced|range|uncertain|how to|instruction|list/i.test(A.name) && o(A, [["risk", "id"], ["chance"]]),
      ) ||
      i.find(
        (A) => !/advanced|range|uncertain|how to|instruction|list/i.test(A.name) && o(A, [["risk", "id"], ["prob"]]),
      ) ||
      i.find((A) => /risk/i.test(A.name) && !/advanced/i.test(A.name)),
    c =
      i.find((A) => /uncertain|range|duration/i.test(A.name)) ||
      i.find((A) => o(A, [["optimistic"]]) || o(A, [["minimum", "%"]])),
    d = i.find((A) => /advanced/i.test(A.name)),
    u = new Map();
  let f = {};
  if (d && d.rows.length > 1) {
    const A = xu(d.rows, ["risk id"], [["risk", "id"], ["status"]]);
    if (A >= 0) {
      const p = d.rows[A];
      f = {
        id: ss(p, ["risk", "id"]),
        status: ss(p, ["status"]),
        dist: ss(p, ["distribution"]),
        mode: ss(p, ["applies"], ["how"]),
        pprob: ss(p, ["after", "chance"], ["post", "prob"], ["after", "prob"]),
        pmin: ss(p, ["after", "min"], ["post", "min"]),
        plikely: ss(p, ["after", "likely"], ["post", "likely"]),
        pmax: ss(p, ["after", "max"], ["post", "max"]),
        mit: ss(p, ["mitigation", "action"], ["mitigation"]),
        cmin: ss(p, ["cost", "min"]),
        clikely: ss(p, ["cost", "likely"]),
        cmax: ss(p, ["cost", "max"]),
        group: ss(p, ["correlation"], ["group"]),
        cat: ss(p, ["category"]),
      };
      for (const g of d.rows.slice(A + 1)) {
        const m = (g[f.id] ?? "").toString().trim();
        m && u.set(m.toLowerCase(), g);
      }
    }
  }
  if (r && r.rows.length > 1) {
    const A =
      xu(r.rows, ["risk id"], [["id"], ["chance"]]) >= 0
        ? xu(r.rows, ["risk id"], [["id"], ["chance"]])
        : xu(r.rows, ["risk id"], [["id"], ["prob"]]);
    if (A < 0) n.errors.push(`Sheet '${r.name}' has no header row with 'Risk ID' and 'Chance it happens (%)'.`);
    else {
      const p = r.rows[A],
        g = {
          id: ss(p, ["risk", "id"], ["id"]),
          title: ss(p, ["risk"], ["title"], ["risk", "title"], ["risk", "name"], ["name"]),
          desc: ss(p, ["description"]),
          type: ss(p, ["threat", "or", "opportunity"], ["type"]),
          cat: ss(p, ["category"]),
          owner: ss(p, ["owner"], ["owner", "optional"]),
          status: ss(p, ["status"]),
          prob: ss(p, ["chance"], ["probability", "pre"], ["probability"], ["prob"]),
          min: ss(p, ["delay", "min"], ["impact", "min"], ["min", "days"], ["minimum"]),
          likely: ss(p, ["delay", "likely"], ["impact", "likely"], ["likely"], ["most"]),
          max: ss(p, ["delay", "max"], ["impact", "max"], ["max", "days"], ["maximum"]),
          dist: ss(p, ["distribution"]),
          mode: ss(p, ["applies"], ["mode"]),
          ids: ss(p, ["activities", "affected"], ["affected", "activit"], ["activity", "id"], ["activities"]),
          wbs: -1,
          nameC: ss(p, ["name", "contains"]),
          pprob: ss(p, ["post", "prob"], ["after", "chance"]),
          pmin: ss(p, ["post", "min"], ["after", "min"]),
          plikely: ss(p, ["post", "likely"], ["after", "likely"]),
          pmax: ss(p, ["post", "max"], ["after", "max"]),
          mit: ss(p, ["mitigation", "action"], ["mitigation"], ["mitigation", "notes"]),
          cmin: ss(p, ["cost", "min"]),
          clikely: ss(p, ["cost", "likely"]),
          cmax: ss(p, ["cost", "max"]),
          group: ss(p, ["correlation"], ["group"]),
          notes: ss(p, ["notes"], ["comment"]),
        };
      {
        const x = ss(p, ["affected", "wbs"], ["wbs"]);
        x >= 0 && x !== g.ids && (g.wbs = x);
      }
      const m = (x, k) => (k >= 0 ? (x[k] ?? "").toString().trim() : "");
      let w;
      const v = (x, k, j) => {
          const S = m(x, k);
          if (S || !j || !w) return S;
          const N = f[j];
          return N != null && N >= 0 ? (w[N] ?? "").toString().trim() : "";
        },
        y = new Set();
      r.rows.slice(A + 1).forEach((x, k) => {
        const j = A + k + 2,
          S = m(x, g.id),
          N = m(x, g.title);
        if (!S && !N) return;
        if (!S) {
          n.warnings.push(`Row ${j}: no Risk ID - row skipped.`);
          return;
        }
        if (
          (y.has(S) && n.warnings.push(`Row ${j}: duplicate Risk ID ${S}.`),
          y.add(S),
          (w = u.get(S.toLowerCase())),
          /^example/i.test(N) && /delete me/i.test(N))
        ) {
          n.warnings.push(`Row ${j} (${S}): template example row skipped.`);
          return;
        }
        const D = v(x, g.status, "status") || "Open",
          T = No(v(x, g.prob)),
          I = No(v(x, g.min)),
          M = No(v(x, g.likely)),
          z = No(v(x, g.max)),
          U = gp(v(x, g.type)).startsWith("opp") ? "opportunity" : "threat",
          O = AI(v(x, g.mode, "mode"));
        if (T == null) {
          n.warnings.push(`Row ${j} (${S}): no probability - row excluded.`);
          return;
        }
        const re = [I, M, z].filter((te) => te != null).sort((te, G) => te - G);
        if (!re.length) {
          n.warnings.push(`Row ${j} (${S}): no schedule impact values - row excluded.`);
          return;
        }
        const oe = re[0],
          ie = re[re.length - 1],
          J = M ?? re[Math.floor(re.length / 2)];
        O !== "percent" &&
          oe < 0 &&
          n.warnings.push(
            `Row ${j} (${S}): negative impact value; the Type column decides the direction - using absolute values.`,
          );
        const P = No(v(x, g.pprob, "pprob")),
          Y = No(v(x, g.pmin, "pmin")),
          W = No(v(x, g.plikely, "plikely")),
          L = No(v(x, g.pmax, "pmax")),
          V = P != null || Y != null || W != null || L != null,
          _ = [Y ?? oe, W ?? J, L ?? ie].sort((te, G) => te - G),
          q = No(v(x, g.cmin, "cmin")),
          $ = No(v(x, g.clikely, "clikely")),
          ee = No(v(x, g.cmax, "cmax"));
        n.risks.push({
          id: S,
          title: N || S,
          description: v(x, g.desc),
          type: U,
          category: v(x, g.cat, "cat"),
          owner: v(x, g.owner),
          status: D,
          probability: Math.max(0, Math.min(100, /realised|realized|occurred/i.test(D) ? 100 : T)),
          impact: {
            min: Math.abs(oe),
            likely: Math.abs(Math.min(ie, Math.max(oe, J))),
            max: Math.abs(ie),
          },
          distribution: Rw(v(x, g.dist, "dist"), "pert") || "pert",
          mode: O,
          activityIds: gI(v(x, g.ids)),
          wbs: v(x, g.wbs),
          nameContains: v(x, g.nameC),
          post: V
            ? {
                probability: Math.max(0, Math.min(100, P ?? T)),
                min: Math.abs(_[0]),
                likely: Math.abs(_[1]),
                max: Math.abs(_[2]),
              }
            : null,
          mitigation: v(x, g.mit, "mit"),
          cost:
            q != null || $ != null || ee != null
              ? {
                  min: q ?? $ ?? ee ?? 0,
                  likely: $ ?? q ?? ee ?? 0,
                  max: ee ?? $ ?? q ?? 0,
                }
              : null,
          group: v(x, g.group, "group"),
          notes: v(x, g.notes),
          row: j,
        });
      });
    }
  } else c || n.errors.push("No 'Risks' sheet (or CSV rows) found.");
  if (c && c.rows.length > 1) {
    const A =
      xu(c.rows, ["activity id", "activity id or * wbs code name text"], [["optimistic"]]) >= 0
        ? xu(c.rows, ["activity id", "activity id or * wbs code name text"], [["optimistic"]])
        : xu(c.rows, ["activity id"], [["minimum", "%"], ["likely"]]);
    if (A >= 0) {
      const p = c.rows[A],
        g = {
          id: ss(p, ["activity", "id"], ["activity"], ["id"]),
          name: ss(p, ["name"]),
          opt: ss(p, ["optimistic"], ["minimum", "%"], ["min"]),
          ml: ss(p, ["likely"]),
          pess: ss(p, ["pessimistic"], ["maximum", "%"], ["max"]),
          dist: ss(p, ["distribution"]),
          group: ss(p, ["correlation"], ["group"]),
        },
        m = (w, v) => (v >= 0 ? (w[v] ?? "").toString().trim() : "");
      c.rows.slice(A + 1).forEach((w, v) => {
        const y = A + v + 2,
          x = m(w, g.id);
        if (!x) return;
        const k = No(m(w, g.opt)),
          j = No(m(w, g.ml)),
          S = No(m(w, g.pess)),
          N = Rw(m(w, g.dist), ""),
          D = m(w, g.group);
        if (k == null && j == null && S == null && !N && !D) return;
        const T =
            x === "*"
              ? {
                  kind: "all",
                  value: "*",
                }
              : /^wbs\s*:/i.test(x)
                ? {
                    kind: "wbs",
                    value: x.replace(/^wbs\s*:/i, "").trim(),
                  }
                : /^name\s*:/i.test(x)
                  ? {
                      kind: "name",
                      value: x.replace(/^name\s*:/i, "").trim(),
                    }
                  : {
                      kind: "id",
                      value: x,
                    },
          I = k ?? 100,
          M = j ?? 100,
          z = S ?? Math.max(100, I);
        (I > M || M > z) &&
          n.warnings.push(
            `Uncertainty row ${y} (${x}): values are not in order optimistic <= most likely <= pessimistic - sorted.`,
          );
        const U = [I, M, z].sort((O, re) => O - re);
        n.uncertainties.push({
          scope: T,
          name: m(w, g.name),
          optimistic: U[0],
          likely: U[1],
          pessimistic: U[2],
          distribution: N,
          group: D,
          row: y,
        });
      });
    }
  }
  return (
    !n.risks.length &&
      !n.uncertainties.length &&
      !n.errors.length &&
      n.errors.push("The file contains no usable risk or uncertainty rows."),
    n
  );
}
function suggestTargets(t, e) {
  const n = e.activities.filter((v) => !v.summary && v.activityType !== "WBS Summary" && !v.inactive),
    i = new Map(),
    o = new Map();
  for (const v of n)
    (i.set(v.id, v.id),
      o.set(v.id.toLowerCase(), v.id),
      v.sourceId && o.set(String(v.sourceId).toLowerCase(), v.id),
      v.codes?.["Activity ID"] && o.set(String(v.codes["Activity ID"]).toLowerCase(), v.id));
  const r = new Map(e.wbs.map((v) => [v.id, v])),
    c = (v) => {
      const y = [];
      let x = r.get(v),
        k = 0;
      for (; x && k++ < 60;)
        (y.unshift(`${x.code || ""}|${x.name || ""}`), (x = x.parentId ? r.get(x.parentId) : undefined));
      return y;
    },
    d = new Map(),
    u = (v, y) => {
      const x = y.toLowerCase();
      if (!x) return false;
      let k = d.get(v.wbsId);
      k || ((k = c(v.wbsId)), d.set(v.wbsId, k));
      const j = x.length >= 3 && !/^[\d.\-]+$/.test(x);
      return k.some((S) => {
        const [N, D] = S.split("|");
        return (
          (N && N.toLowerCase() === x) ||
          (N && N.toLowerCase().startsWith(x + ".")) ||
          (j && D && D.toLowerCase() === x) ||
          (j && D && D.toLowerCase().includes(x))
        );
      });
    },
    f = [],
    A = t.risks.map((v) => {
      const y = new Set(),
        x = [],
        k = [];
      let j = 0,
        S = 0,
        N = 0;
      for (const D of v.activityIds) {
        const T = i.get(D) || o.get(D.toLowerCase());
        if (T) {
          (y.add(T), j++);
          continue;
        }
        let I = 0;
        for (const z of n) u(z, D) && (y.add(z.id), I++);
        if (I) {
          S += I;
          continue;
        }
        const M = D.toLowerCase();
        for (const z of n) M.length >= 3 && z.name.toLowerCase().includes(M) && (y.add(z.id), I++);
        I ? (N += I) : x.push(D);
      }
      if ((j && k.push(`${j} by ID`), S && k.push(`${S} under WBS`), N && k.push(`${N} by name`), v.wbs)) {
        let D = 0;
        for (const T of n) u(T, v.wbs) && (y.add(T.id), D++);
        k.push(`${D} under WBS '${v.wbs}'`);
      }
      if (v.nameContains) {
        let D = 0;
        const T = v.nameContains.toLowerCase();
        for (const I of n) I.name.toLowerCase().includes(T) && (y.add(I.id), D++);
        k.push(`${D} by name '${v.nameContains}'`);
      }
      return (
        x.length && f.push(`${v.id}: no activity, WBS or name matches ${x.map((D) => `'${D}'`).join(", ")}`),
        !y.size &&
          !/closed/i.test(v.status) &&
          f.push(`${v.id} (${v.title}) is not mapped to any activity and is excluded from the simulation.`),
        {
          ...v,
          targets: [...y],
          unmatched: x,
          matchedBy: k.join("; ") || "no mapping",
        }
      );
    }),
    p = new Map(),
    g = (v, y, x) =>
      p.set(v.id, {
        optimistic: y.optimistic,
        likely: y.likely,
        pessimistic: y.pessimistic,
        distribution: y.distribution,
        group: y.group,
        source: x,
      });
  for (const v of t.uncertainties.filter((y) => y.scope.kind === "all")) for (const y of n) g(y, v, "*");
  for (const v of t.uncertainties.filter((y) => y.scope.kind === "wbs")) {
    let y = 0;
    for (const x of n) u(x, v.scope.value) && (g(x, v, `WBS:${v.scope.value}`), y++);
    y || f.push(`Uncertainty row ${v.row}: no activities under WBS '${v.scope.value}'.`);
  }
  for (const v of t.uncertainties.filter((y) => y.scope.kind === "name")) {
    let y = 0;
    const x = v.scope.value.toLowerCase();
    for (const k of n) k.name.toLowerCase().includes(x) && (g(k, v, `NAME:${v.scope.value}`), y++);
    y || f.push(`Uncertainty row ${v.row}: no activity name contains '${v.scope.value}'.`);
  }
  for (const v of t.uncertainties.filter((y) => y.scope.kind === "id")) {
    const y = i.get(v.scope.value) || o.get(v.scope.value.toLowerCase());
    if (!y) {
      f.push(`Uncertainty row ${v.row}: activity ID '${v.scope.value}' not found.`);
      continue;
    }
    const x = n.find((k) => k.id === y);
    g(x, v, v.scope.value);
  }
  const m = A.filter((v) => v.targets.length && !/closed/i.test(v.status)),
    w = new Set();
  return (
    m.forEach((v) => v.targets.forEach((y) => w.add(y))),
    {
      risks: A,
      uncertainty: p,
      summary: {
        risksTotal: A.length,
        risksModelled: m.length,
        risksUnmapped: A.filter((v) => !v.targets.length && !/closed/i.test(v.status)).length,
        risksExcluded: A.filter((v) => /closed/i.test(v.status)).length,
        activitiesWithRisk: w.size,
        uncertaintyRows: t.uncertainties.length,
        uncertaintyActivities: p.size,
        warnings: [...t.warnings, ...f],
      },
    }
  );
}
export { riskRegisterTemplate, readRiskRegister, suggestTargets };
