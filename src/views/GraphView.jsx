import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { setActiveSchedule, useActiveSchedule, useEvmSession } from "../app/session.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { ScheduleModel } from "../engine/cpm.js";
import { readScheduleFile } from "../readers/index.js";
import { Dk, Ik, Mb, Mk, analysePaths } from "../engine/paths.js";
import { Ek, GraphLayout, Ib, Xf, buildGraph, k0 } from "../engine/graph.js";
import { GanttCanvas } from "../ui/gantt-canvas.jsx";
import { Iu, Xg, criticalPathPdf } from "../reports/critical-path-pdf.js";
import { applyWhatIf, describeChange, suggestFixes } from "../evm/what-if.js";
import { computeEvm } from "../evm/metrics.js";
import { lx, readinessGates } from "../evm/data-pack.js";
import { Kd } from "../evm/compare.js";
import { FileDrop, Icon, downloadFile, formatShortDate } from "../ui/shell.jsx";
const ZN = [
    ["4", "Start no earlier than"],
    ["5", "Start no later than"],
    ["6", "Finish no earlier than"],
    ["7", "Finish no later than"],
    ["2", "Must start on"],
    ["3", "Must finish on"],
  ],
  xa = (t) => (Number.isFinite(t) ? `${Math.round((t / 8) * 10) / 10} d` : "—"),
  Lf = "xerbrij.graph.layouts.v1";
function eM(t, e, n, i) {
  const o = t.activities.filter((k) => !k.summary && k.activityType !== "WBS Summary" && !k.inactive),
    r = new Map(o.map((k) => [k.id, k])),
    c = new Map(t.wbs.map((k) => [k.id, k])),
    d = new Map();
  for (const k of t.wbs) {
    const j = [];
    let S = k,
      N = 0;
    for (; S && N++ < 60;) (j.unshift(S.id), (S = S.parentId ? c.get(S.parentId) : undefined));
    d.set(k.id, j);
  }
  const u = [...new Set(o.flatMap((k) => Object.keys(k.codes || {})))]
      .filter((k) => !/^(MSP |Activity ID|P6 Activity Type|Text\d+$|Notes)/i.test(k))
      .sort(),
    f = (k, j) => {
      const S = d.get(k.wbsId) || [],
        N = S[Math.min(j, S.length - 1)];
      return N ? c.get(N)?.name || N : "Unassigned";
    },
    A = (k) => (e.startsWith("code:") ? k.codes?.[e.slice(5)] || "Unassigned" : f(k, 1)),
    p = (k) => {
      const j = d.get(k.wbsId) || [];
      for (const S of j) if (n.has(S)) return S;
      return null;
    },
    g = [],
    m = new Map(),
    w = (k, j, S, N) => {
      (m.set(k, g.length),
        g.push({
          id: k,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          pinned: false,
          group: S,
          layer: 0,
          order: 0,
          r: N,
          kind: j,
        }));
    };
  for (const k of o) {
    const j = p(k);
    if (j) {
      m.has(`cluster:${j}`) || w(`cluster:${j}`, "context", f(k, 1), 16);
      continue;
    }
    w(k.id, k.milestone ? "milestone" : "activity", A(k), 6);
  }
  const v = [],
    y = new Set(),
    x = (k) => {
      const j = p(k);
      return m.get(j ? `cluster:${j}` : k.id);
    };
  for (const k of t.relationships) {
    const j = r.get(k.predecessorId),
      S = r.get(k.successorId);
    if (!j || !S) continue;
    const N = x(j),
      D = x(S);
    if (N == null || D == null || N === D) continue;
    const T = `${N}>${D}`;
    y.has(T) ||
      (y.add(T),
      v.push({
        from: N,
        to: D,
        kind: "logic",
        type: k.type,
        lag: k.lagHours || 0,
      }));
  }
  if (i) {
    const k = new Map();
    for (const j of o) {
      if (p(j)) continue;
      const S = A(j);
      (k.has(S) || (w(`ctx:${S}`, "context", S, 11), k.set(S, m.get(`ctx:${S}`))),
        v.push({
          from: k.get(S),
          to: m.get(j.id),
          kind: "context",
          type: "belongs to",
          lag: 0,
        }));
    }
  }
  return {
    nodes: g,
    edges: v,
    index: m,
    acts: o,
    byId: r,
    wbsPath: d,
    groupOf: A,
    codeTypes: u,
  };
}
function GraphView() {
  const t = useActiveSchedule(),
    e = useEvmSession(),
    [n, i] = React.useState(null),
    [o, r] = React.useState(null),
    [c, d] = React.useState(""),
    [u, f] = React.useState(false),
    [A, p] = React.useState(""),
    [g, m] = React.useState(null),
    [w, v] = React.useState([]),
    [y, x] = React.useState(-1),
    [k, j] = React.useState(false),
    S = o?.schedule || null,
    N = React.useMemo(() => (S && w.length ? applyWhatIf(S, w) : S), [S, w]),
    D = React.useMemo(
      () =>
        [...e.programmes].sort(
          (ne, Ne) => (parseDateTime(ne.schedule.dataDate) || 0) - (parseDateTime(Ne.schedule.dataDate) || 0),
        ),
      [e.programmes],
    ),
    T = React.useMemo(() => {
      if (w.length) return S;
      if (A === "file") return g?.analysis.schedule || null;
      const ne = e.programmes.find((Ne) => Ne.key === A);
      return ne && ne.schedule !== S ? ne.schedule : null;
    }, [w, S, A, g, e.programmes]),
    I = w.length
      ? "original programme"
      : A === "file"
        ? g?.file.name || ""
        : e.programmes.find((ne) => ne.key === A)?.name || "",
    [M, z] = React.useState(""),
    [U, O] = React.useState("total_float"),
    [re, oe] = React.useState("recalculated"),
    [ie, J] = React.useState(5),
    [P, Y] = React.useState(40),
    [W, L] = React.useState(new Set([1])),
    [V, _] = React.useState("path"),
    [q, $] = React.useState("duration"),
    [ee, te] = React.useState("network"),
    [G, Z] = React.useState(true),
    [le, ye] = React.useState(false);
  React.useEffect(() => {
    if (!G || !S) return;
    const ne = S.activities.filter((Ne) => !Ne.summary && Ne.activityType !== "WBS Summary" && !Ne.inactive).length;
    te(ne <= 60 ? "logic" : "network");
  }, [S, G]);
  const [ae, we] = React.useState(false),
    [xe, Je] = React.useState(false),
    [$e, X] = React.useState(false),
    [He, tt] = React.useState(true),
    [je, Ae] = React.useState("none"),
    [Ie, de] = React.useState(null),
    [ze, Pe] = React.useState(2),
    [ge, nt] = React.useState("off"),
    [$t, Et] = React.useState(""),
    [Gt, De] = React.useState([]),
    [Ge, Pt] = React.useState(new Set()),
    [yt, Te] = React.useState(0.55),
    [at, qe] = React.useState("none"),
    [St, vt] = React.useState(0),
    [nn, Qe] = React.useState("paths"),
    [Nt, Mt] = React.useState(""),
    [xt, ht] = React.useState(""),
    [Kt, Dn] = React.useState(""),
    [pn, In] = React.useState("FS"),
    [Fe, kt] = React.useState("0"),
    [on, ln] = React.useState("4"),
    [os, Sn] = React.useState(""),
    [bn, Gn] = React.useState("");
  async function Oe(ne) {
    if (ne[0]) {
      (i(ne[0]), f(true), d(""), r(null), de(null), De([]), Pt(new Set()), L(new Set([1])), v([]), x(-1));
      try {
        const Ne = await readScheduleFile(ne[0]);
        if (!Ne.schedule) throw new Error(Ne.issues[0]?.message || "Schedule could not be read");
        (r(Ne), setActiveSchedule(ne[0], Ne), z(""));
      } catch (Ne) {
        d(Ne instanceof Error ? Ne.message : String(Ne));
      } finally {
        f(false);
      }
    }
  }
  const rs = () => {
    t && (i(t.file), r(t.analysis), d(""), de(null), De([]), Pt(new Set()), L(new Set([1])), z(""), v([]), x(-1));
  };
  async function Kn(ne) {
    if (ne[0]) {
      (f(true), d(""));
      try {
        const Ne = await readScheduleFile(ne[0]);
        if (!Ne.schedule) throw new Error(Ne.issues[0]?.message || "Comparison schedule could not be read");
        (m({
          file: ne[0],
          analysis: Ne,
        }),
          p("file"));
      } catch (Ne) {
        d(Ne instanceof Error ? Ne.message : String(Ne));
      } finally {
        f(false);
      }
    }
  }
  const Ss = (ne) => {
    const Ne = D[ne];
    if (!Ne) return;
    (x(ne), i(Ne.file), r(Ne.analysis), v([]), de(null), De([]));
    const Ye = D[ne - 1];
    p(Ye ? Ye.key : "");
  };
  React.useEffect(() => {
    if (!k) return;
    const ne = setInterval(() => {
      x((Ne) => {
        const Ye = Ne + 1 < D.length ? Ne + 1 : 0,
          ut = D[Ye];
        if (ut) {
          (i(ut.file), r(ut.analysis), v([]), de(null));
          const Ut = D[Ye - 1];
          p(Ut ? Ut.key : "");
        }
        return Ye;
      });
    }, 2500);
    return () => clearInterval(ne);
  }, [k, D]);
  const Wn = React.useMemo(() => {
      if (!N) return null;
      const ne = new ScheduleModel(N);
      return {
        model: ne,
        solution: ne.solve("data_date"),
      };
    }, [N]),
    ia = React.useMemo(() => (N ? Mk(N) : []), [N]),
    rn = React.useMemo(
      () =>
        !N || !Wn
          ? null
          : analysePaths(
              N,
              {
                endpointId: M || undefined,
                method: U,
                basis: re,
                maxPaths: ie,
                thresholdHours: P,
              },
              Wn,
            ),
      [N, Wn, M, U, re, ie, P],
    );
  (React.useEffect(() => {
    rn && !M && rn.endpointId && z(rn.endpointId);
  }, [rn, M]),
    React.useEffect(() => {
      L(new Set([1]));
    }, [M, U, re]));
  const ls = React.useMemo(() => (N ? buildGraph(N, Wn?.model) : null), [N, Wn]),
    $n = React.useMemo(() => (N && rn ? Dk(N, rn, 12) : []), [N, rn]),
    sn = React.useMemo(() => {
      if (!N || !T || !Wn) return null;
      try {
        return suggestFixes(
          T,
          N,
          {
            endpointId: M || undefined,
            method: U,
            basis: re,
            maxPaths: ie,
            thresholdHours: P,
          },
          {
            b: Wn,
          },
        );
      } catch {
        return null;
      }
    }, [N, T, Wn, M, U, re, ie, P]),
    Si = React.useMemo(() => (N && e.pack ? lx(e.pack, N) : null), [N, e.pack]),
    Bs = React.useMemo(() => {
      if (!N) return null;
      const ne =
          (Si?.budgets || []).some((ut) => ut.budgetHours != null) ||
          (N.assignments || []).some((ut) => ut.plannedHours > 0),
        Ne = computeEvm(N, {
          basis: ne ? "hours" : "duration",
          period: "month",
          budgets: Si?.budgets || [],
          ledger: Si?.ledger || [],
        }),
        Ye = new Map();
      for (const ut of Ne.activities)
        Ye.set(ut.id, {
          sv: ut.ev - ut.pv,
          pct: ut.earnedPct,
          bac: ut.bac,
          ratio: ut.bac ? (ut.ev - ut.pv) / ut.bac : null,
        });
      return {
        basis: Ne.options.basis,
        rows: Ye,
        reportingDate: Ne.metrics.reportingDate,
      };
    }, [N, Si]),
    Ti = React.useMemo(() => {
      if (!N || !e.qsra || e.qsraProject !== N.projectId) return null;
      const ne = new Map();
      for (const Ne of e.qsra.activityStats)
        ne.set(Ne.id, {
          criticality: Ne.criticality,
          cruciality: Ne.cruciality,
          slipP80: Ne.slipP80Days,
        });
      return ne;
    }, [N, e.qsra, e.qsraProject]),
    Bi = React.useMemo(() => {
      if (!N || !e.pack || !e.pack.systems.length) return null;
      const ne = readinessGates(e.pack.systems, N, rn?.dataDate || Date.now()),
        Ne = new Map();
      for (const Ye of ne.systems)
        for (const ut of Ye.activityIds)
          Ne.has(ut) ||
            Ne.set(ut, {
              system: Ye.id,
              ready: Ye.ready,
              blocking: Ye.blocking,
              unsupported: Ye.unsupported.length > 0,
              late: Ye.gates.some((Ut) => Ut.late),
            });
      return Ne;
    }, [N, e.pack, rn]);
  (React.useEffect(() => {
    (!sn && V === "change" && _("path"), !Ti && V === "risk" && _("path"), !Bi && V === "readiness" && _("path"));
  }, [sn, Ti, Bi, V]),
    React.useEffect(() => {
      if (!N) return;
      if (N.activities.filter((ut) => !ut.summary && ut.activityType !== "WBS Summary" && !ut.inactive).length <= 600) {
        Pt(new Set());
        return;
      }
      const Ne = new Map(N.wbs.map((ut) => [ut.id, ut])),
        Ye = N.wbs
          .filter((ut) => ut.parentId && Ne.get(ut.parentId) && !Ne.get(ut.parentId).parentId)
          .map((ut) => ut.id);
      Pt(new Set(Ye));
    }, [N]));
  const aa = V.startsWith("code:") ? V : "wbs",
    cn = React.useMemo(() => (N ? eM(N, aa, Ge, ae) : null), [N, aa, Ge, ae]),
    ki = (ne) => (xe ? Iu : Xg)[(ne - 1) % 8],
    Ps = React.useMemo(() => {
      const ne = new Set();
      if (rn) for (const Ne of rn.paths) W.has(Ne.rank) && Ne.ids.forEach((Ye) => ne.add(Ye));
      return (N && Ie && ge !== "off" && Mb(N, Ie, ge, ze).forEach((Ne, Ye) => ne.add(Ye)), ne);
    }, [rn, W, N, Ie, ge, ze]),
    ya = React.useCallback(
      (ne) => {
        const Ne = $t.trim().toLowerCase();
        return Ne && !(ne.id.toLowerCase().includes(Ne) || ne.name.toLowerCase().includes(Ne))
          ? false
          : Gt.every((Ye) => Ye.test(ne));
      },
      [$t, Gt],
    ),
    us = React.useMemo(() => {
      if (!cn) return new Set();
      const ne = new Set();
      for (const Ne of cn.acts) ya(Ne) && (($e && Ps.size && !Ps.has(Ne.id)) || ne.add(Ne.id));
      return ne;
    }, [cn, ya, $e, Ps]),
    xr = React.useMemo(() => {
      if (!N || !cn) return 0;
      let ne = 0;
      for (const Ne of N.relationships) {
        const Ye = us.has(Ne.predecessorId) || cn.index.has(`cluster:${Ne.predecessorId}`),
          ut = us.has(Ne.successorId);
        Ye !== ut && cn.byId.has(Ne.predecessorId) && cn.byId.has(Ne.successorId) && ne++;
      }
      return ne;
    }, [N, cn, us]),
    Qa = React.useMemo(() => {
      if (!cn || !rn) return [];
      const ne = xe ? Iu : Xg;
      if (V === "path")
        return [
          ...rn.paths
            .filter((Ye) => W.has(Ye.rank))
            .map((Ye) => ({
              label: `${Ye.label} · ${xa(Ye.floatHours)}`,
              colour: ki(Ye.rank),
            })),
          {
            label: "Other activities",
            colour: xe ? "#9c96b6" : "#484164",
          },
        ];
      if (V === "criticality")
        return [
          {
            label: "Critical to endpoint (float ≤ 0)",
            colour: xe ? "#6236e0" : "#6c3ff0",
          },
          {
            label: `Near-critical (≤ ${xa(P)})`,
            colour: "#d97706",
          },
          {
            label: "Has float",
            colour: xe ? "#6d6689" : "#665d88",
          },
          {
            label: "Complete",
            colour: xe ? "#d0cce0" : "#393256",
          },
        ];
      if (V === "status")
        return [
          {
            label: "Not started",
            colour: xe ? "#6d6689" : "#665d88",
          },
          {
            label: "In progress",
            colour: "#d97706",
          },
          {
            label: "Complete",
            colour: ne[2],
          },
        ];
      if (V === "float")
        return [
          {
            label: "0 d",
            colour: ne[0],
          },
          {
            label: "≤ 5 d",
            colour: "#d97706",
          },
          {
            label: "≤ 20 d",
            colour: xe ? "#2563eb" : "#3b82f6",
          },
          {
            label: "> 20 d",
            colour: xe ? "#9c96b6" : "#484164",
          },
        ];
      if (V === "progress")
        return [
          {
            label: "0 %",
            colour: xe ? "#d0cce0" : "#484164",
          },
          {
            label: "50 %",
            colour: xe ? "#7a9ac9" : "#5f8fd6",
          },
          {
            label: "100 %",
            colour: xe ? "#372385" : "#93c5fd",
          },
        ];
      if (V === "change")
        return [
          {
            label: "Joined the critical set",
            colour: ne[0],
          },
          {
            label: "Left the critical set",
            colour: ne[6],
          },
          {
            label: "Float eroded (> ½ d)",
            colour: "#d97706",
          },
          {
            label: "Float gained",
            colour: ne[2],
          },
          {
            label: "New in this version",
            colour: ne[4],
          },
          {
            label: "Unchanged",
            colour: xe ? "#9c96b6" : "#484164",
          },
        ];
      if (V === "evm")
        return [
          {
            label: "Behind plan (SV < −10 % of BAC)",
            colour: ne[0],
          },
          {
            label: "Slightly behind (−10 … −2 %)",
            colour: "#d97706",
          },
          {
            label: "On or ahead of plan",
            colour: ne[2],
          },
          {
            label: "Not yet due / no budget",
            colour: xe ? "#9c96b6" : "#484164",
          },
        ];
      if (V === "risk")
        return [
          {
            label: "Criticality index 0 %",
            colour: xe ? "#d0cce0" : "#484164",
          },
          {
            label: "50 %",
            colour: xe ? "#b7a1ff" : "#9f85fa",
          },
          {
            label: "100 %",
            colour: ne[0],
          },
        ];
      if (V === "readiness")
        return [
          {
            label: "System ready (all gates accepted with evidence)",
            colour: ne[2],
          },
          {
            label: "Blocked, gate past its expected date",
            colour: ne[0],
          },
          {
            label: "Blocked at a gate",
            colour: "#d97706",
          },
          {
            label: "Accepted without evidence",
            colour: ne[4],
          },
          {
            label: "No system mapped",
            colour: xe ? "#9c96b6" : "#484164",
          },
        ];
      const Ne = [...new Set(cn.acts.map((Ye) => cn.groupOf(Ye)))].sort();
      return Ne.slice(0, 8)
        .map((Ye, ut) => ({
          label: Ye,
          colour: ne[ut % 8],
        }))
        .concat(
          Ne.length > 8
            ? [
                {
                  label: `Other (${Ne.length - 8})`,
                  colour: xe ? "#9c96b6" : "#484164",
                },
              ]
            : [],
        );
    }, [cn, rn, V, W, xe, P]),
    oo = React.useCallback(
      (ne) => {
        if (!rn) return "#6d6689";
        const Ne = xe ? Iu : Xg,
          Ye = rn.metrics[ne.id],
          ut = xe ? "#9c96b6" : "#484164";
        if (V === "path") {
          const Tt = rn.paths.find((_n) => W.has(_n.rank) && _n.ids.includes(ne.id));
          return Tt ? ki(Tt.rank) : ut;
        }
        if (V === "criticality") {
          if (Ye?.status === 2) return xe ? "#d0cce0" : "#393256";
          const Tt = Ye?.tfToEndpoint;
          return Number.isFinite(Tt) && Tt <= 0.05
            ? Ne[0]
            : Number.isFinite(Tt) && Tt <= P
              ? "#d97706"
              : xe
                ? "#6d6689"
                : "#665d88";
        }
        if (V === "status") return Ye?.status === 2 ? Ne[2] : Ye?.status === 1 ? "#d97706" : xe ? "#6d6689" : "#665d88";
        if (V === "float") {
          const Tt = Ye?.tfToEndpoint ?? Ye?.tf;
          return Number.isFinite(Tt)
            ? Tt <= 0.05
              ? Ne[0]
              : Tt <= 40
                ? "#d97706"
                : Tt <= 160
                  ? xe
                    ? "#2563eb"
                    : "#3b82f6"
                  : ut
            : ut;
        }
        if (V === "change") {
          const Tt = sn?.deltas.get(ne.id);
          return Tt
            ? Tt.kind === "joined"
              ? Ne[0]
              : Tt.kind === "left"
                ? Ne[6]
                : Tt.kind === "eroded"
                  ? "#d97706"
                  : Tt.kind === "gained"
                    ? Ne[2]
                    : Tt.kind === "added"
                      ? Ne[4]
                      : ut
            : ut;
        }
        if (V === "evm") {
          const Tt = Bs?.rows.get(ne.id);
          return !Tt || Tt.bac == null || Tt.ratio == null
            ? ut
            : Tt.ratio < -0.1
              ? Ne[0]
              : Tt.ratio < -0.02
                ? "#d97706"
                : Tt.pct != null || (Bs && parseDateTime(ne.start) <= Bs.reportingDate)
                  ? Ne[2]
                  : ut;
        }
        if (V === "risk") {
          const Tt = Ti?.get(ne.id);
          if (!Tt) return ut;
          const _n = Math.max(0, Math.min(100, Tt.criticality)) / 100,
            Rn = xe ? [208, 204, 224] : [72, 65, 100],
            Ns = xe ? [98, 54, 224] : [108, 63, 240];
          return `rgb(${Math.round(Rn[0] + (Ns[0] - Rn[0]) * _n)},${Math.round(Rn[1] + (Ns[1] - Rn[1]) * _n)},${Math.round(Rn[2] + (Ns[2] - Rn[2]) * _n)})`;
        }
        if (V === "readiness") {
          const Tt = Bi?.get(ne.id);
          return Tt ? (Tt.ready ? Ne[2] : Tt.late ? Ne[0] : Tt.unsupported && !Tt.blocking ? Ne[4] : "#d97706") : ut;
        }
        if (V === "progress") {
          const Tt = Math.max(0, Math.min(100, ne.percentComplete || 0)) / 100,
            _n = xe ? [208, 204, 224] : [72, 65, 100],
            Rn = xe ? [30, 58, 138] : [147, 197, 253];
          return `rgb(${Math.round(_n[0] + (Rn[0] - _n[0]) * Tt)},${Math.round(_n[1] + (Rn[1] - _n[1]) * Tt)},${Math.round(_n[2] + (Rn[2] - _n[2]) * Tt)})`;
        }
        const Ut = Qa.map((Tt) => Tt.label),
          rt = cn ? cn.groupOf(ne) : "",
          Ct = Ut.indexOf(rt);
        return Ct >= 0 && Ct < 8 ? Ne[Ct] : ut;
      },
      [rn, V, W, xe, P, Qa, cn, sn, Bs, Ti, Bi],
    ),
    Jr = React.useMemo(() => {
      const ne = new Map();
      if (!N) return ne;
      for (const Ne of N.relationships)
        (ne.set(Ne.predecessorId, (ne.get(Ne.predecessorId) || 0) + 1),
          ne.set(Ne.successorId, (ne.get(Ne.successorId) || 0) + 1));
      return ne;
    }, [N]),
    Br = React.useCallback(
      (ne) => {
        if (q === "uniform") return 6;
        let Ne = 0;
        if (q === "duration") Ne = ne.durationHours / 8;
        else if (q === "remaining") Ne = Math.max(0, ne.remainingHours || 0) / 8;
        else if (q === "connections") Ne = (Jr.get(ne.id) || 0) * 3;
        else if (q === "float") {
          const Ye = rn?.metrics[ne.id]?.tfToEndpoint;
          Ne = Number.isFinite(Ye) ? Math.max(0, 60 - Ye / 8) : 0;
        }
        return Math.max(4, Math.min(15, 4 + Math.sqrt(Ne) * 1.1));
      },
      [q, Jr, rn],
    ),
    gs = React.useRef(null),
    Xn = React.useRef([]),
    Xs = React.useRef([]),
    ys = React.useRef(new Map()),
    oi = React.useRef({
      scale: 1,
      tx: 0,
      ty: 0,
    }),
    jr = React.useRef(null),
    Zs = React.useRef(null),
    he = React.useRef(0),
    Be = React.useRef(null),
    ke = React.useRef(null),
    [Ce, Re] = React.useState(null),
    [, Le] = React.useState(0),
    ft = N ? `${N.projectId}|${N.projectName}` : "",
    Ft = React.useCallback(() => {
      const ne = Zs.current;
      if (!ne || !Xn.current.length) return;
      const Ne = Xn.current.filter((Ct) => Ct.kind === "context" || us.has(Ct.id)),
        Ye = k0(Ne.length ? Ne : Xn.current),
        ut = Math.max(1, Ye.maxX - Ye.minX + 80),
        Ut = Math.max(1, Ye.maxY - Ye.minY + 80),
        rt = Math.min(1.6, Math.max(0.08, Math.min(ne.clientWidth / ut, ne.clientHeight / Ut)));
      oi.current = {
        scale: rt,
        tx: ne.clientWidth / 2 - ((Ye.minX + Ye.maxX) / 2) * rt,
        ty: ne.clientHeight / 2 - ((Ye.minY + Ye.maxY) / 2) * rt,
      };
    }, [us]);
  (React.useEffect(() => {
    if (!cn || !N) {
      ((Xn.current = []), (Xs.current = []));
      return;
    }
    const ne = new Map(Xn.current.map((Ct) => [Ct.id, Ct])),
      Ne = cn.nodes.map((Ct) => {
        const Tt = cn.byId.get(Ct.id),
          _n = Tt ? Br(Tt) : Ct.r,
          Rn = ne.get(Ct.id);
        return Rn
          ? {
              ...Ct,
              x: Rn.x,
              y: Rn.y,
              pinned: Rn.pinned,
              r: _n,
            }
          : {
              ...Ct,
              r: _n,
            };
      }),
      Ye = cn.edges;
    let ut = null;
    try {
      ut = JSON.parse(localStorage.getItem(Lf) || "{}")[`${ft}|${ee}`] || null;
    } catch {
      ut = null;
    }
    if (
      (ee === "logic"
        ? Xf(Ne, Ye, {
            dx: Ne.length <= 40 ? 230 : 150,
            dy: Ne.length <= 40 ? 56 : 34,
          })
        : ee === "time"
          ? Ib(
              Ne,
              Ye,
              (Ct) => {
                const Tt = cn.byId.get(Ct),
                  _n = rn?.metrics[Ct];
                return _n && Number.isFinite(_n.es) ? _n.es : Tt ? parseDateTime(Tt.start) : NaN;
              },
              {
                pxPerDay: 5,
                dy: 32,
              },
            )
          : (Xf(Ne, Ye, {
              dx: 110,
              dy: 30,
            }),
            Ne.forEach((Ct, Tt) => {
              ne.has(Ct.id) || ((Ct.x += ((Tt * 37) % 23) - 11), (Ct.y += ((Tt * 53) % 19) - 9));
            })),
      ut)
    )
      for (const Ct of Ne) {
        const Tt = ut[Ct.id];
        Tt && ((Ct.x = Tt.x), (Ct.y = Tt.y), (Ct.pinned = !!Tt.pinned));
      }
    ((Xn.current = Ne), (Xs.current = Ye), (ys.current = new Map(Ne.map((Ct, Tt) => [Ct.id, Tt]))));
    const Ut = Ne.length,
      rt = Ut > 400 ? 52 : Ut > 150 ? 64 : Ut > 40 ? 84 : 150;
    if (
      ((gs.current =
        ee === "network"
          ? new GraphLayout(Ne, Ye, {
              linkDistance: rt,
              charge: Ut > 400 ? 2200 : Ut > 40 ? 3200 : 9e3,
              groupStrength: ae ? 0.03 : 0.045,
              centreStrength: Ut > 40 ? 0.01 : 0.004,
            })
          : null),
      gs.current && !ut)
    ) {
      for (let Ct = 0; Ct < 160; Ct++) gs.current.step();
      gs.current.alpha = 0.25;
    }
    (Ft(), Le((Ct) => Ct + 1));
  }, [cn, ee, ft]),
    React.useEffect(() => {
      for (const ne of Xn.current) {
        const Ne = cn?.byId.get(ne.id);
        Ne && (ne.r = Br(Ne));
      }
      Le((ne) => ne + 1);
    }, [Br, cn]));
  const Ke = React.useCallback(() => {
    const ne = jr.current,
      Ne = Zs.current;
    if (!ne || !Ne || !cn || !rn) return;
    const Ye = Math.min(2, window.devicePixelRatio || 1),
      ut = Ne.clientWidth,
      Ut = Ne.clientHeight;
    (ne.width !== ut * Ye || ne.height !== Ut * Ye) && ((ne.width = ut * Ye), (ne.height = Ut * Ye));
    const rt = ne.getContext("2d");
    if (!rt) return;
    (rt.setTransform(Ye, 0, 0, Ye, 0, 0),
      (rt.fillStyle = xe ? "#ffffff" : "#140b2e"),
      rt.fillRect(0, 0, ut, Ut),
      xe ||
        ((rt.fillStyle = "rgba(108,63,240,0.06)"),
        rt.beginPath(),
        rt.arc(ut * 0.85, Ut * 0.15, Math.min(ut, Ut) * 0.5, 0, Math.PI * 2),
        rt.fill()));
    const { scale: Ct, tx: Tt, ty: _n } = oi.current,
      Rn = Xn.current,
      Ns = Xs.current,
      An = (xn) => xn * Ct + Tt,
      Ms = (xn) => xn * Ct + _n,
      Ci = (xn) => xn.kind === "context" || us.has(xn.id),
      va = (xn) => !Ps.size || Ps.has(xn),
      _o = new Map();
    for (const xn of rn.paths)
      if (W.has(xn.rank)) for (const cs of xn.rels) _o.set(`${cs.pred}>${cs.succ}`, ki(xn.rank));
    const $o = xe
      ? {
          FS: "#9c96b6",
          SS: "#0e7490",
          FF: "#7c3aed",
          SF: "#b45309",
        }
      : {
          FS: "#564d78",
          SS: "#22b8cf",
          FF: "#a78bfa",
          SF: "#f59e0b",
        };
    rt.lineWidth = 1;
    for (const xn of Ns) {
      const cs = Rn[xn.from],
        fs = Rn[xn.to];
      if (!Ci(cs) || !Ci(fs)) continue;
      const ni = An(cs.x),
        Cs = Ms(cs.y),
        Wa = An(fs.x),
        R = Ms(fs.y);
      if (
        (ni < -50 && Wa < -50) ||
        (ni > ut + 50 && Wa > ut + 50) ||
        (Cs < -50 && R < -50) ||
        (Cs > Ut + 50 && R > Ut + 50)
      )
        continue;
      const ce = `${cs.id}>${fs.id}`,
        Ue = _o.get(ce),
        We = Ie && (cs.id === Ie || fs.id === Ie),
        ct = !Ue && !We && Ps.size > 0 && !(va(cs.id) && va(fs.id));
      if (
        (rt.beginPath(),
        rt.moveTo(ni, Cs),
        rt.lineTo(Wa, R),
        xn.kind === "context"
          ? (rt.setLineDash([3, 4]),
            (rt.strokeStyle = xe ? "rgba(109,102,137,0.35)" : "rgba(156,150,182,0.25)"),
            (rt.lineWidth = 1))
          : (rt.setLineDash([]),
            (rt.strokeStyle = Ue || (We ? (xe ? "#140b2e" : "#ffffff") : $o[xn.type] || $o.FS)),
            (rt.lineWidth = Ue ? 2.6 : We ? 1.8 : 1),
            ct && (rt.globalAlpha = 0.18)),
        rt.stroke(),
        (rt.globalAlpha = 1),
        rt.setLineDash([]),
        xn.kind === "logic" && Ct > 0.5)
      ) {
        const It = Wa - ni,
          Wt = R - Cs,
          fn = Math.sqrt(It * It + Wt * Wt) || 1,
          wn = It / fn,
          En = Wt / fn,
          Un = Wa - wn * (fs.r * Ct + 2),
          Es = R - En * (fs.r * Ct + 2);
        (rt.beginPath(),
          rt.moveTo(Un, Es),
          rt.lineTo(Un - wn * 6 - En * 3, Es - En * 6 + wn * 3),
          rt.lineTo(Un - wn * 6 + En * 3, Es - En * 6 - wn * 3),
          rt.closePath(),
          (rt.fillStyle = rt.strokeStyle),
          ct && (rt.globalAlpha = 0.18),
          rt.fill(),
          (rt.globalAlpha = 1));
      }
    }
    const $r =
        je === "logic" && ls
          ? {
              open: new Set([...ls.openStarts, ...ls.openEnds]),
              neg: new Set(ls.negativeLags.map((xn) => xn.succ)),
              oos: new Set(ls.outOfSequence.map((xn) => xn.id)),
              cst: new Set(ls.constraints.map((xn) => xn.id)),
            }
          : null,
      Mc = je === "bottlenecks" ? new Set($n.map((xn) => xn.id)) : null;
    ((rt.textBaseline = "middle"), (rt.textAlign = "center"));
    let Po = 0;
    for (const xn of Rn) Ci(xn) && Po++;
    const Vl = [],
      Ic = (xn, cs, fs, ni) =>
        !Vl.some(([Cs, Wa, R, ce]) => xn < Cs + R && xn + fs > Cs && cs < Wa + ce && cs + ni > Wa),
      Dc = Po <= 40;
    for (const xn of Rn) {
      if (!Ci(xn)) continue;
      const cs = An(xn.x),
        fs = Ms(xn.y);
      if (cs < -40 || cs > ut + 40 || fs < -40 || fs > Ut + 40) continue;
      const ni = cn.byId.get(xn.id),
        Cs = Math.max(2.5, xn.r * Math.max(0.55, Math.min(1.15, Ct))),
        Wa = Ps.size > 0 && !va(xn.id) && xn.kind !== "context";
      if (((rt.globalAlpha = Wa ? 0.22 : 1), xn.kind === "context")) {
        const We = xn.id.startsWith("cluster:")
            ? N?.wbs.find((fn) => fn.id === xn.id.slice(8))?.name || xn.id.slice(8)
            : xn.id.slice(4),
          ct = xn.id.startsWith("cluster:")
            ? cn.acts.filter((fn) => (cn.wbsPath.get(fn.wbsId) || []).includes(xn.id.slice(8))).length
            : 0;
        ((rt.fillStyle = xe ? "#f0eef7" : "#1b123e"),
          (rt.strokeStyle = xe ? "#9c96b6" : "#4b4270"),
          (rt.lineWidth = 1.2));
        const It = Math.max(60, Math.min(170, We.length * 6.2 + 20)) * Math.max(0.6, Math.min(1.3, Ct)),
          Wt = 26 * Math.max(0.6, Math.min(1.3, Ct));
        (rt.beginPath(),
          rt.roundRect?.(cs - It / 2, fs - Wt / 2, It, Wt, 6),
          rt.fill(),
          rt.stroke(),
          (rt.fillStyle = xe ? "#140b2e" : "#e5e3ef"),
          (rt.font = `600 ${Math.round(11 * Math.max(0.7, Math.min(1.3, Ct)))}px 'Segoe UI', system-ui, sans-serif`),
          rt.fillText((We.length > 26 ? We.slice(0, 25) + "…" : We) + (ct ? ` (${ct})` : ""), cs, fs),
          (rt.globalAlpha = 1));
        continue;
      }
      const R = ni ? oo(ni) : "#6d6689";
      if (
        ((rt.fillStyle = R),
        (rt.strokeStyle = xe ? "#ffffff" : "#140b2e"),
        (rt.lineWidth = 1.2),
        xn.kind === "milestone"
          ? (rt.beginPath(),
            rt.moveTo(cs, fs - Cs - 1),
            rt.lineTo(cs + Cs + 1, fs),
            rt.lineTo(cs, fs + Cs + 1),
            rt.lineTo(cs - Cs - 1, fs),
            rt.closePath(),
            rt.fill(),
            rt.stroke())
          : (rt.beginPath(), rt.arc(cs, fs, Cs, 0, Math.PI * 2), rt.fill(), rt.stroke()),
        ni &&
          ni.percentComplete > 0 &&
          ni.percentComplete < 100 &&
          Cs > 4 &&
          (rt.beginPath(),
          rt.moveTo(cs, fs),
          rt.arc(cs, fs, Cs - 1.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * ni.percentComplete) / 100),
          rt.closePath(),
          (rt.fillStyle = xe ? "rgba(20,11,46,0.45)" : "rgba(255,255,255,0.55)"),
          rt.fill()),
        xn.pinned &&
          ((rt.strokeStyle = xe ? "#140b2e" : "#ffffff"),
          rt.setLineDash([2, 2]),
          rt.beginPath(),
          rt.arc(cs, fs, Cs + 3, 0, Math.PI * 2),
          rt.stroke(),
          rt.setLineDash([])),
        Ie === xn.id &&
          ((rt.strokeStyle = xe ? "#6236e0" : "#ffffff"),
          (rt.lineWidth = 2.2),
          rt.beginPath(),
          rt.arc(cs, fs, Cs + 5, 0, Math.PI * 2),
          rt.stroke()),
        rn.shared[xn.id] &&
          V === "path" &&
          ((rt.strokeStyle = xe ? "#140b2e" : "#fde68a"),
          (rt.lineWidth = 1.6),
          rt.beginPath(),
          rt.arc(cs, fs, Cs + 2.5, 0, Math.PI * 2),
          rt.stroke()),
        $r)
      ) {
        let We = "";
        ($r.oos.has(xn.id)
          ? (We = "!")
          : $r.neg.has(xn.id)
            ? (We = "−")
            : $r.open.has(xn.id)
              ? (We = "○")
              : $r.cst.has(xn.id) && (We = "▲"),
          We &&
            ((rt.fillStyle = "#f59e0b"),
            rt.beginPath(),
            rt.arc(cs + Cs * 0.8, fs - Cs * 0.8, 6, 0, Math.PI * 2),
            rt.fill(),
            (rt.fillStyle = "#140b2e"),
            (rt.font = "bold 9px 'Segoe UI', system-ui, sans-serif"),
            rt.fillText(We, cs + Cs * 0.8, fs - Cs * 0.8 + 0.5)));
      }
      Mc &&
        Mc.has(xn.id) &&
        ((rt.strokeStyle = "#f59e0b"),
        (rt.lineWidth = 2),
        rt.beginPath(),
        rt.arc(cs, fs, Cs + 4, 0, Math.PI * 2),
        rt.stroke());
      const ce = Ps.size > 0 && Ps.has(xn.id);
      if (
        He &&
        ni &&
        (xn.id === Ie || Dc || (ce && Ct >= 0.45) || (Ps.size === 0 && Ct >= 0.9) || (Ps.size > 0 && Ct >= 1.6))
      ) {
        const We = Ct >= 2 || xn.id === Ie || Dc || (ce && Po <= 24 && Ct >= 1.1);
        ((rt.font = `${We ? 11 : 10}px 'Segoe UI', system-ui, sans-serif`), (rt.textAlign = "left"));
        const ct = We ? `${ni.id} · ${ni.name.length > 34 ? ni.name.slice(0, 33) + "…" : ni.name}` : ni.id,
          It = rt.measureText(ct).width,
          Wt = We ? 13 : 12,
          fn = [
            [cs + Cs + 4, fs, "left"],
            [cs, fs + Cs + Wt * 0.8, "center"],
            [cs, fs - Cs - Wt * 0.4, "center"],
            [cs - Cs - 4, fs, "right"],
          ];
        let wn = null;
        for (const En of fn) {
          const Un = En[2] === "left" ? En[0] : En[2] === "right" ? En[0] - It : En[0] - It / 2;
          if (xn.id === Ie || Ic(Un, En[1] - Wt / 2, It, Wt)) {
            ((wn = En), Vl.push([Un, En[1] - Wt / 2, It, Wt]));
            break;
          }
        }
        (wn &&
          ((rt.textAlign = wn[2]),
          (rt.lineWidth = 3),
          (rt.strokeStyle = xe ? "rgba(255,255,255,0.9)" : "rgba(20,11,46,0.85)"),
          rt.strokeText(ct, wn[0], wn[1]),
          (rt.fillStyle = xe ? "#140b2e" : "#e5e3ef"),
          rt.fillText(ct, wn[0], wn[1])),
          (rt.textAlign = "center"),
          (rt.lineWidth = 1));
      }
      rt.globalAlpha = 1;
    }
    if (ee === "time" && rn && Number.isFinite(rn.dataDate) && cn.acts.length) {
      const xn = cn.acts
          .map((ni) => {
            const Cs = rn.metrics[ni.id];
            return Cs && Number.isFinite(Cs.es) ? Cs.es : parseDateTime(ni.start);
          })
          .filter((ni) => Number.isFinite(ni)),
        cs = xn.length ? Math.min(...xn) : 0,
        fs = An(((rn.dataDate - cs) / 864e5) * 5);
      ((rt.strokeStyle = "#0f766e"),
        rt.setLineDash([4, 3]),
        rt.beginPath(),
        rt.moveTo(fs, 0),
        rt.lineTo(fs, Ut),
        rt.stroke(),
        rt.setLineDash([]),
        (rt.fillStyle = "#0f766e"),
        (rt.textAlign = "left"),
        (rt.font = "11px 'Segoe UI', system-ui, sans-serif"),
        rt.fillText("Data date", fs + 4, 12));
    }
  }, [cn, rn, xe, us, Ps, W, Ie, oo, je, ls, $n, He, ee, N, V]);
  (React.useEffect(() => {
    let ne = true;
    const Ne = () => {
      if (!ne) return;
      const Ye = gs.current;
      (Ye && Ye.alpha > 0.004 && Ye.step(), Ke(), (he.current = requestAnimationFrame(Ne)));
    };
    return (
      (he.current = requestAnimationFrame(Ne)),
      () => {
        ((ne = false), cancelAnimationFrame(he.current));
      }
    );
  }, [Ke]),
    React.useEffect(() => {
      const ne = Zs.current;
      if (!ne) return;
      const Ne = new ResizeObserver(() => Ke());
      return (Ne.observe(ne), () => Ne.disconnect());
    }, [Ke]));
  const pt = (ne, Ne) => {
      const { scale: Ye, tx: ut, ty: Ut } = oi.current;
      let rt = null,
        Ct = 1 / 0;
      return (
        Xn.current.forEach((Tt, _n) => {
          if (!(Tt.kind === "context" || us.has(Tt.id))) return;
          const Rn = Tt.x * Ye + ut,
            Ns = Tt.y * Ye + Ut,
            An = Tt.kind === "context" ? 40 : Math.max(6, Tt.r * Math.max(0.55, Math.min(1.6, Ye)) + 3),
            Ms = Math.hypot(ne - Rn, Ne - Ns);
          Ms <= An && Ms < Ct && ((Ct = Ms), (rt = _n));
        }),
        rt
      );
    },
    gt = (ne, Ne) => {
      const { scale: Ye, tx: ut, ty: Ut } = oi.current,
        rt = Xn.current;
      let Ct = null,
        Tt = 6;
      for (const _n of Xs.current) {
        const Rn = rt[_n.from],
          Ns = rt[_n.to];
        if (!(us.has(Rn.id) || Rn.kind === "context") || !(us.has(Ns.id) || Ns.kind === "context")) continue;
        const An = Rn.x * Ye + ut,
          Ms = Rn.y * Ye + Ut,
          Ci = Ns.x * Ye + ut,
          va = Ns.y * Ye + Ut,
          _o = Math.hypot(Ci - An, va - Ms) || 1,
          $o = Math.max(0, Math.min(1, ((ne - An) * (Ci - An) + (Ne - Ms) * (va - Ms)) / (_o * _o))),
          $r = Math.hypot(ne - (An + $o * (Ci - An)), Ne - (Ms + $o * (va - Ms)));
        $r < Tt && ((Tt = $r), (Ct = _n));
      }
      return Ct;
    },
    Zt = (ne) => {
      const Ne = ne.currentTarget.getBoundingClientRect(),
        Ye = ne.clientX - Ne.left,
        ut = ne.clientY - Ne.top,
        Ut = pt(Ye, ut);
      ((Be.current = {
        node: Ut,
        x: Ye,
        y: ut,
        moved: false,
        panning: Ut == null,
      }),
        ne.currentTarget.setPointerCapture(ne.pointerId));
    },
    an = (ne) => {
      const Ne = ne.currentTarget.getBoundingClientRect(),
        Ye = ne.clientX - Ne.left,
        ut = ne.clientY - Ne.top,
        Ut = Be.current;
      if (Ut) {
        const Tt = Ye - Ut.x,
          _n = ut - Ut.y;
        if ((Math.abs(Tt) + Math.abs(_n) > 2 && (Ut.moved = true), Ut.node != null && Ut.moved)) {
          const Rn = Xn.current[Ut.node],
            { scale: Ns } = oi.current;
          ((Rn.x += Tt / Ns),
            (Rn.y += _n / Ns),
            (Rn.pinned = true),
            (Rn.vx = 0),
            (Rn.vy = 0),
            gs.current?.reheat(0.08));
        } else Ut.panning && Ut.moved && ((oi.current.tx += Tt), (oi.current.ty += _n));
        ((Ut.x = Ye), (Ut.y = ut));
        return;
      }
      const rt = pt(Ye, ut);
      if (rt != null) {
        const Tt = Xn.current[rt];
        (!ke.current || ke.current.id !== Tt.id) &&
          ((ke.current = {
            id: Tt.id,
            x: Ye,
            y: ut,
          }),
          Re({
            id: Tt.id,
            x: Ye,
            y: ut,
          }));
        return;
      }
      const Ct = gt(Ye, ut);
      if (Ct) {
        const Tt = `edge:${Ct.from}>${Ct.to}`;
        (!ke.current || ke.current.id !== Tt) &&
          ((ke.current = {
            id: Tt,
            x: Ye,
            y: ut,
          }),
          Re({
            id: Tt,
            x: Ye,
            y: ut,
            edge: Ct,
          }));
        return;
      }
      ke.current && ((ke.current = null), Re(null));
    },
    dn = (ne) => {
      const Ne = Be.current;
      if (((Be.current = null), !!Ne && !Ne.moved))
        if (Ne.node != null) {
          const Ye = Xn.current[Ne.node];
          if (Ye.id.startsWith("cluster:")) {
            const ut = Ye.id.slice(8);
            Pt((Ut) => {
              const rt = new Set(Ut);
              return (rt.delete(ut), rt);
            });
            return;
          }
          if (Ye.kind === "context") {
            const ut = Ye.id.slice(4);
            De((Ut) =>
              Ut.some((rt) => rt.key === `g:${ut}`)
                ? Ut
                : [
                    ...Ut,
                    {
                      key: `g:${ut}`,
                      label: ut,
                      test: (rt) => (cn ? cn.groupOf(rt) === ut : true),
                    },
                  ],
            );
            return;
          }
          (de((ut) => (ut === Ye.id ? null : Ye.id)), vt((ut) => ut + 1), Qe("details"));
        } else de(null);
    },
    tn = (ne) => {
      const Ne = ne.currentTarget.getBoundingClientRect(),
        Ye = pt(ne.clientX - Ne.left, ne.clientY - Ne.top);
      Ye != null && ((Xn.current[Ye].pinned = false), gs.current?.reheat(0.2));
    },
    un = (ne) => {
      const Ne = ne.currentTarget.getBoundingClientRect(),
        Ye = ne.clientX - Ne.left,
        ut = ne.clientY - Ne.top,
        Ut = oi.current,
        rt = Math.exp(-ne.deltaY * 0.0012),
        Ct = Math.max(0.06, Math.min(4, Ut.scale * rt));
      ((Ut.tx = Ye - ((Ye - Ut.tx) * Ct) / Ut.scale), (Ut.ty = ut - ((ut - Ut.ty) * Ct) / Ut.scale), (Ut.scale = Ct));
    },
    Tn = () => {
      try {
        const ne = JSON.parse(localStorage.getItem(Lf) || "{}"),
          Ne = {};
        for (const Ye of Xn.current)
          Ne[Ye.id] = {
            x: Math.round(Ye.x),
            y: Math.round(Ye.y),
            pinned: Ye.pinned,
          };
        ((ne[`${ft}|${ee}`] = Ne),
          localStorage.setItem(Lf, JSON.stringify(ne)),
          Gn("saved"),
          setTimeout(() => Gn(""), 1200));
      } catch {}
    },
    Pn = () => {
      try {
        const ne = JSON.parse(localStorage.getItem(Lf) || "{}");
        (delete ne[`${ft}|${ee}`], localStorage.setItem(Lf, JSON.stringify(ne)));
      } catch {}
      for (const ne of Xn.current) ne.pinned = false;
      (ee === "logic" &&
        Xf(Xn.current, Xs.current, {
          dx: 150,
          dy: 34,
        }),
        gs.current?.reheat(0.9),
        Ft());
    },
    ks = (ne) => {
      for (const Ne of Xn.current) Ne.pinned = ne;
      (ne || gs.current?.reheat(0.3), Le((Ne) => Ne + 1));
    },
    ti = React.useMemo(() => {
      const ne = new Map(),
        Ne = new Map();
      if (rn) {
        for (const Ye of rn.paths)
          if (W.has(Ye.rank))
            for (const ut of Ye.ids)
              (ne.has(ut) || ne.set(ut, ki(Ye.rank)),
                Ne.set(ut, `P${Ye.rank}${rn.shared[ut] ? "+" : ""} · ${xa(rn.metrics[ut]?.tfToEndpoint ?? NaN)}`));
      }
      return (
        N &&
          Ie &&
          ge !== "off" &&
          Mb(N, Ie, ge, ze).forEach((Ye, ut) => {
            ne.has(ut) || ne.set(ut, Ye === 0 ? "#140b2e" : Ye < 0 ? "#0e7490" : "#7c3aed");
          }),
        {
          highlight: ne.size ? ne : undefined,
          dim: ne.size > 0,
          selectedId: Ie,
          onSelect: (Ye) => {
            (de(Ye), Qe("details"));
          },
          only: $e && Ps.size ? Ps : Gt.length || $t ? us : null,
          scrollKey: St,
          tag: Ne,
        }
      );
    }, [rn, W, Ie, $e, Ps, Gt, $t, us, St, xe, N, ge, ze]),
    qt = Ie && N ? N.activities.find((ne) => ne.id === Ie) : null,
    fi = React.useMemo(() => (qt && rn && N ? Ik(N, rn, qt.id, Wn?.model) : null), [qt, rn, N, Wn]),
    Ya = React.useMemo(() => {
      if (!qt || !N || !rn)
        return {
          preds: [],
          succs: [],
        };
      const ne = new Map(N.activities.map((Ct) => [Ct.id, Ct])),
        Ne = Wn?.model,
        Ye = Wn?.solution,
        ut = (Ct, Tt, _n, Rn) => {
          if (!Ne || !Ye) return NaN;
          const Ns = Ne.byId.get(Ct),
            An = Ne.byId.get(Tt);
          return Ns == null || An == null
            ? NaN
            : Ne.relationshipSlack(Ye, Ns, An, ["FS", "SS", "FF", "SF"].indexOf(_n), Rn);
        },
        Ut = N.relationships
          .filter((Ct) => Ct.successorId === qt.id)
          .map((Ct) => ({
            id: Ct.predecessorId,
            name: ne.get(Ct.predecessorId)?.name || "",
            type: Ct.type,
            lag: Ct.lagHours || 0,
            slack: ut(Ct.predecessorId, Ct.successorId, Ct.type, Ct.lagHours || 0),
          })),
        rt = N.relationships
          .filter((Ct) => Ct.predecessorId === qt.id)
          .map((Ct) => ({
            id: Ct.successorId,
            name: ne.get(Ct.successorId)?.name || "",
            type: Ct.type,
            lag: Ct.lagHours || 0,
            slack: ut(Ct.predecessorId, Ct.successorId, Ct.type, Ct.lagHours || 0),
          }));
      return {
        preds: Ut.sort((Ct, Tt) => Ct.slack - Tt.slack),
        succs: rt.sort((Ct, Tt) => Ct.slack - Tt.slack),
      };
    }, [qt, N, rn, Wn]),
    li = React.useMemo(
      () =>
        cn
          ? [
              {
                key: "wbs1",
                label: "WBS (level 1)",
              },
              {
                key: "wbs2",
                label: "WBS (level 2)",
              },
              {
                key: "calendar",
                label: "Calendar",
              },
              ...cn.codeTypes.map((Ne) => ({
                key: `code:${Ne}`,
                label: Ne,
              })),
            ]
          : [],
      [cn],
    ),
    [Ca, Ji] = React.useState("wbs1"),
    Na = React.useMemo(() => {
      if (!N || !cn) return [];
      const ne = new Map(N.wbs.map((Ye) => [Ye.id, Ye]));
      return Ek(N, (Ye) => {
        if (Ca.startsWith("code:")) return Ye.codes?.[Ca.slice(5)] || "Unassigned";
        if (Ca === "calendar") return N.calendars.find((rt) => rt.id === Ye.calendarId)?.name || "default";
        const ut = cn.wbsPath.get(Ye.wbsId) || [],
          Ut = ut[Math.min(Ca === "wbs2" ? 2 : 1, ut.length - 1)];
        return Ut ? ne.get(Ut)?.name || Ut : "Unassigned";
      }).slice(0, 40);
    }, [N, cn, Ca]),
    _r = () => (N?.projectId || "schedule").toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
    Bo = () => {
      if (!rn || !N) return;
      const ne = new Map(N.activities.map((Ye) => [Ye.id, Ye])),
        Ne = [
          [
            "Path",
            "Order",
            "Activity ID",
            "Name",
            "Start",
            "Finish",
            "Duration (h)",
            "Remaining (h)",
            "Float to endpoint (h)",
            "Project float (h)",
            "Driven by",
            "Relationship",
            "Lag (h)",
            "Slack (h)",
            "Shared",
          ],
        ];
      for (const Ye of rn.paths)
        W.has(Ye.rank) &&
          Ye.ids.forEach((ut, Ut) => {
            const rt = ne.get(ut),
              Ct = rn.metrics[ut],
              Tt = Ut > 0 ? Ye.rels[Ut - 1] : null;
            Ne.push([
              String(Ye.rank),
              String(Ut + 1),
              ut,
              rt?.name || "",
              Ct && Number.isFinite(Ct.es) ? new Date(Ct.es).toISOString().slice(0, 16) : "",
              Ct && Number.isFinite(Ct.ef) ? new Date(Ct.ef).toISOString().slice(0, 16) : "",
              String(rt?.durationHours ?? ""),
              String(rt?.remainingHours ?? ""),
              String(Ct?.tfToEndpoint ?? ""),
              String(Ct?.tf ?? ""),
              Tt ? Tt.pred : "",
              Tt ? Tt.type : "",
              Tt ? String(Tt.lagHours) : "",
              Tt ? String(Tt.slackHours) : "",
              rn.shared[ut] ? "yes" : "",
            ]);
          });
      downloadFile(
        new TextEncoder().encode(
          Ne.map((Ye) => Ye.map((ut) => `"${String(ut).replace(/"/g, '""')}"`).join(",")).join(`
`),
        ),
        `${_r()}-paths.csv`,
        "text/csv",
      );
    },
    Q = () => {
      if (!cn || !rn) return;
      const ne = Xn.current.filter((An) => An.kind === "context" || us.has(An.id)),
        Ne = k0(ne),
        Ye = 40,
        ut = Math.max(400, Ne.maxX - Ne.minX + Ye * 2),
        Ut = Math.max(300, Ne.maxY - Ne.minY + Ye * 2),
        rt = (An) => An - Ne.minX + Ye,
        Ct = (An) => An - Ne.minY + Ye,
        Tt = new Map();
      for (const An of rn.paths)
        if (W.has(An.rank)) for (const Ms of An.rels) Tt.set(`${Ms.pred}>${Ms.succ}`, Iu[(An.rank - 1) % 8]);
      const _n = new Map(Xn.current.map((An, Ms) => [Ms, An])),
        Rn = new Set(ne.map((An) => An.id)),
        Ns = [
          `<svg xmlns="http://www.w3.org/2000/svg" width="${ut}" height="${Ut}" viewBox="0 0 ${ut} ${Ut}" font-family="Segoe UI, system-ui, sans-serif"><rect width="100%" height="100%" fill="#ffffff"/>`,
        ];
      for (const An of Xs.current) {
        const Ms = _n.get(An.from),
          Ci = _n.get(An.to);
        if (!Rn.has(Ms.id) || !Rn.has(Ci.id)) continue;
        const va = Tt.get(`${Ms.id}>${Ci.id}`);
        Ns.push(
          `<line x1="${rt(Ms.x).toFixed(1)}" y1="${Ct(Ms.y).toFixed(1)}" x2="${rt(Ci.x).toFixed(1)}" y2="${Ct(Ci.y).toFixed(1)}" stroke="${va || (An.kind === "context" ? "#d0cce0" : "#9c96b6")}" stroke-width="${va ? 2.4 : 1}"${An.kind === "context" ? ' stroke-dasharray="3 4"' : ""}/>`,
        );
      }
      for (const An of ne) {
        const Ms = cn.byId.get(An.id),
          Ci = Ms ? oo(Ms) : "#6d6689",
          va = Ms ? Ms.id : An.id.replace(/^(cluster:|ctx:)/, "");
        (Ns.push(
          An.kind === "milestone"
            ? `<polygon points="${rt(An.x)},${Ct(An.y) - An.r - 1} ${rt(An.x) + An.r + 1},${Ct(An.y)} ${rt(An.x)},${Ct(An.y) + An.r + 1} ${rt(An.x) - An.r - 1},${Ct(An.y)}" fill="${Ci}" stroke="#fff"/>`
            : `<circle cx="${rt(An.x).toFixed(1)}" cy="${Ct(An.y).toFixed(1)}" r="${An.r}" fill="${Ci}" stroke="#fff"/>`,
        ),
          Ns.push(
            `<text x="${(rt(An.x) + An.r + 3).toFixed(1)}" y="${(Ct(An.y) + 3.5).toFixed(1)}" font-size="10" fill="#140b2e">${va.replace(
              /[<&>]/g,
              (_o) =>
                ({
                  "<": "&lt;",
                  "&": "&amp;",
                  ">": "&gt;",
                })[_o],
            )}</text>`,
          ));
      }
      (Ns.push("</svg>"), downloadFile(new TextEncoder().encode(Ns.join("")), `${_r()}-graph.svg`, "image/svg+xml"));
    },
    Ee = () => {
      const ne = jr.current;
      ne &&
        ne.toBlob((Ne) => {
          Ne && Ne.arrayBuffer().then((Ye) => downloadFile(new Uint8Array(Ye), `${_r()}-graph.png`, "image/png"));
        });
    },
    Xe = async (ne, Ne) => {
      if (!(!rn || !N || !cn)) {
        (Gn("pdf"), await new Promise((Ye) => setTimeout(Ye, 20)));
        try {
          const Ye = new Map(
              Xn.current.map((Ut) => [
                Ut.id,
                {
                  x: Ut.x,
                  y: Ut.y,
                },
              ]),
            ),
            ut = criticalPathPdf({
              schedule: N,
              result: rn,
              selected: [...W].sort((Ut, rt) => Ut - rt),
              positions: Ye,
              edges: Xs.current
                .filter((Ut) => Ut.kind === "logic")
                .map((Ut) => ({
                  from: Xn.current[Ut.from].id,
                  to: Xn.current[Ut.to].id,
                  type: Ut.type,
                })),
              sourceName: n?.name || "schedule",
              preparedBy: preparedByText(),
              mode: ne,
              paper: Ne,
              method: U,
              basis: re,
              threshold: P,
              light: true,
            });
          downloadFile(ut, `${_r()}-critical-paths.pdf`, "application/pdf");
        } catch (Ye) {
          d(`PDF export failed: ${Ye.message}`);
        } finally {
          Gn("");
        }
      }
    },
    Lt = !N,
    Nn = (ne) =>
      L((Ne) => {
        const Ye = new Set(Ne);
        return (Ye.has(ne) ? Ye.delete(ne) : Ye.add(ne), Ye);
      });
  React.useEffect(() => {
    const ne = Xn.current;
    if (!ne.length) return;
    const Ne = new Uint8Array(ne.length);
    ne.forEach((Ut, rt) => {
      Ne[rt] = Ut.kind === "context" || us.has(Ut.id) ? 1 : 0;
    });
    const Ye = Ne.some((Ut) => !Ut);
    if (
      (gs.current && ((gs.current.active = Ye ? Ne : null), gs.current.reheat(Ye ? 0.5 : 0.2)), ee !== "network" && Ye)
    ) {
      const Ut = ne.filter((Tt, _n) => Ne[_n]),
        rt = new Map(Ut.map((Tt, _n) => [Tt, _n])),
        Ct = Xs.current
          .filter((Tt) => Ne[Tt.from] && Ne[Tt.to])
          .map((Tt) => ({
            ...Tt,
            from: rt.get(ne[Tt.from]),
            to: rt.get(ne[Tt.to]),
          }));
      ee === "logic"
        ? Xf(Ut, Ct, {
            dx: 150,
            dy: 34,
          })
        : cn &&
          Ib(
            Ut,
            Ct,
            (Tt) => {
              const _n = cn.byId.get(Tt),
                Rn = rn?.metrics[Tt];
              return Rn && Number.isFinite(Rn.es) ? Rn.es : _n ? parseDateTime(_n.start) : NaN;
            },
            {
              pxPerDay: 5,
              dy: 32,
            },
          );
    }
    const ut = setTimeout(() => Ft(), Ye ? 450 : 50);
    return () => clearTimeout(ut);
  }, [$e, us, ee, Ft]);
  const hs = (ne, Ne, Ye) =>
      De((ut) =>
        ut.some((Ut) => Ut.key === ne)
          ? ut
          : [
              ...ut,
              {
                key: ne,
                label: Ne,
                test: Ye,
              },
            ],
      ),
    ei = React.useMemo(() => {
      if (!N) return [];
      const ne = new Map(N.wbs.map((Ne) => [Ne.id, Ne]));
      return N.wbs.filter((Ne) => Ne.parentId && ne.get(Ne.parentId) && !ne.get(Ne.parentId).parentId);
    }, [N]);
  return (
    <div className="view-shell graph-shell">
      <p className="view-intro">
        Dynamic knowledge graph of the programme's logic with a synchronised Gantt: pick an endpoint, calculate ranked
        driving paths, tick the ones you want, inspect why each activity sits where it does, and export the selected
        paths. Runs on this device.
      </p>
      {Lt ? (
        <section className="workspace-card landing-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">SCHEDULE GRAPH</span>
              <h2>Load a programme</h2>
            </div>
            {t && (
              <button className="button secondary small" onClick={rs}>
                <Icon name="file" size={15} />
                {"Use "}
                {t.file.name}
              </button>
            )}
          </div>
          <FileDrop onFiles={Oe} />
          {u && <p className="engine-line">Reading…</p>}
          {c && (
            <div className="error-banner">
              <Icon name="warning" />
              <div>
                <strong>Problem</strong>
                <p>{c}</p>
              </div>
            </div>
          )}
        </section>
      ) : (
        rn &&
        cn && (
          <>
            <section className="workspace-card graph-controls">
              <div className="card-heading">
                <div>
                  <span className="step-kicker">PATH ANALYSIS</span>
                  <h2>{N.projectName || N.projectId}</h2>
                </div>
                <div className="btn-row">
                  <span className="engine-line">
                    {cn.acts.length}
                    {" activities · "}
                    {N.relationships.length}
                    {" relationships · data date "}
                    {formatShortDate(new Date(rn.dataDate).toISOString())}
                  </span>
                  <button
                    className="button secondary small"
                    onClick={() => {
                      (r(null), i(null));
                    }}
                  >
                    Use another schedule
                  </button>
                </div>
              </div>
              <div className="qsra-inputs graph-primary">
                <label>
                  Ending milestone / activity
                  <select value={M} onChange={(ne) => z(ne.target.value)}>
                    {ia.slice(0, 400).map((ne) => (
                      <option key={ne.id} value={ne.id}>
                        {ne.milestone ? "◆ " : ""}
                        {ne.id}
                        {" · "}
                        {ne.name.length > 48 ? ne.name.slice(0, 47) + "…" : ne.name}
                        {ne.finish ? ` (${formatShortDate(ne.finish)})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Calculation
                  <select value={U} onChange={(ne) => O(ne.target.value)}>
                    <option value="driving">Longest / driving path only</option>
                    <option value="total_float">Multiple float paths — total float</option>
                    <option value="free_float">Multiple float paths — free float</option>
                  </select>
                </label>
                <label>
                  Paths
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={ie}
                    disabled={U === "driving"}
                    onChange={(ne) => J(Math.max(1, Math.min(20, Number(ne.target.value) || 1)))}
                  />
                </label>
                <label>
                  Colour by
                  <select value={V} onChange={(ne) => _(ne.target.value)}>
                    <option value="path">Path</option>
                    <option value="criticality">Criticality</option>
                    <option value="float">Float to endpoint</option>
                    <option value="status">Status</option>
                    <option value="progress">Progress</option>
                    <option value="wbs">WBS branch</option>
                    {sn && (
                      <option value="change">
                        {"Change vs "}
                        {I.length > 24 ? I.slice(0, 23) + "…" : I}
                      </option>
                    )}
                    <option value="evm">EVM overlay (schedule variance)</option>
                    {Ti && <option value="risk">Risk criticality (QSRA)</option>}
                    {Bi && <option value="readiness">Work-front readiness (systems)</option>}
                    {cn.codeTypes.map((ne) => (
                      <option key={ne} value={`code:${ne}`}>
                        {ne}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Layout
                  <select
                    value={ee}
                    onChange={(ne) => {
                      (Z(false), te(ne.target.value));
                    }}
                  >
                    <option value="network">Network (force, clustered)</option>
                    <option value="logic">Logic (layered 2-D)</option>
                    <option value="time">Time-scaled</option>
                  </select>
                </label>
              </div>
              <div className="graph-quick">
                <input
                  className="gantt-search"
                  placeholder="Find activity ID or name…"
                  value={$t}
                  onChange={(ne) => Et(ne.target.value)}
                />
                <select
                  value=""
                  onChange={(ne) => {
                    const Ne = ne.target.value;
                    if (!Ne) return;
                    const Ye = N.wbs.find((ut) => ut.id === Ne);
                    Ye && hs(`wbs:${Ne}`, Ye.name, (ut) => (cn.wbsPath.get(ut.wbsId) || []).includes(Ne));
                  }}
                >
                  <option value="">Filter by WBS…</option>
                  {ei.map((ne) => (
                    <option key={ne.id} value={ne.id}>
                      {ne.name}
                    </option>
                  ))}
                </select>
                {Ge.size > 0 ? (
                  <button className="button secondary small" onClick={() => Pt(new Set())}>
                    Expand all clusters
                  </button>
                ) : cn.acts.length > 300 && ei.length > 1 ? (
                  <button className="button secondary small" onClick={() => Pt(new Set(ei.map((ne) => ne.id)))}>
                    Collapse to WBS clusters
                  </button>
                ) : null}
              </div>
              <details className="graph-advanced" open={le} onToggle={(ne) => ye(ne.target.open)}>
                <summary>
                  {"More settings "}
                  <small>
                    near-critical threshold · dates basis · node size · context entities · overlays · trace · filters
                  </small>
                </summary>
                <div className="qsra-inputs">
                  <label>
                    Near-critical ≤ (h)
                    <input
                      type="number"
                      min={0}
                      step={8}
                      value={P}
                      onChange={(ne) => Y(Math.max(0, Number(ne.target.value) || 0))}
                    />
                  </label>
                  <label>
                    Dates
                    <select value={re} onChange={(ne) => oe(ne.target.value)}>
                      <option value="recalculated">Recalculated by Xerbrij (CPM)</option>
                      <option value="imported">Imported from the file</option>
                    </select>
                  </label>
                  <label>
                    Size by
                    <select value={q} onChange={(ne) => $(ne.target.value)}>
                      <option value="duration">Duration</option>
                      <option value="remaining">Remaining duration</option>
                      <option value="connections">Connections</option>
                      <option value="float">Criticality (less float = bigger)</option>
                      <option value="uniform">Uniform</option>
                    </select>
                  </label>
                </div>
                <div className="graph-toggles">
                  <label>
                    <input type="checkbox" checked={ae} onChange={(ne) => we(ne.target.checked)} />
                    {" Context entities (WBS / code groups)"}
                  </label>
                  <label>
                    <input type="checkbox" checked={$e} onChange={(ne) => X(ne.target.checked)} />
                    {" Isolate selected paths"}
                  </label>
                  <label>
                    <input type="checkbox" checked={He} onChange={(ne) => tt(ne.target.checked)} />
                    {" Labels"}
                  </label>
                  <label>
                    <input type="checkbox" checked={xe} onChange={(ne) => Je(ne.target.checked)} />
                    {" Light theme (print)"}
                  </label>
                  <label>
                    {"Overlay "}
                    <select value={je} onChange={(ne) => Ae(ne.target.value)}>
                      <option value="none">none</option>
                      <option value="logic">Logic quality</option>
                      <option value="bottlenecks">Bottlenecks</option>
                    </select>
                  </label>
                  <label>
                    {"Trace from selection "}
                    <select value={ge} onChange={(ne) => nt(ne.target.value)}>
                      <option value="off">off</option>
                      <option value="up">upstream</option>
                      <option value="down">downstream</option>
                      <option value="both">both</option>
                    </select>{" "}
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={ze}
                      onChange={(ne) => Pe(Math.max(1, Math.min(30, Number(ne.target.value) || 1)))}
                      style={{
                        width: 54,
                      }}
                    />
                    {" levels"}
                  </label>
                </div>
              </details>
              {(Gt.length > 0 || $t) && (
                <div className="chip-row">
                  <span className="crumb">Filters:</span>
                  {Gt.map((ne) => (
                    <button
                      key={ne.key}
                      className="chip"
                      onClick={() => De((Ne) => Ne.filter((Ye) => Ye.key !== ne.key))}
                    >
                      {ne.label}
                      {" ✕"}
                    </button>
                  ))}
                  {$t && (
                    <button className="chip" onClick={() => Et("")}>
                      “{$t}” ✕
                    </button>
                  )}
                  <button
                    className="link-button"
                    onClick={() => {
                      (De([]), Et(""));
                    }}
                  >
                    clear all
                  </button>
                  {xr > 0 && (
                    <span className="engine-line">
                      {"· "}
                      {xr}
                      {" relationships touch hidden activities"}
                    </span>
                  )}
                </div>
              )}
              <div className="graph-compare-bar">
                <label className="inline-label">
                  Compare with
                  <select
                    className="small-select"
                    value={w.length ? "whatif" : A}
                    disabled={w.length > 0}
                    onChange={(ne) => {
                      const Ne = ne.target.value;
                      Ne === "upload" ? (p(""), document.getElementById("graph-compare-file")?.click()) : p(Ne);
                    }}
                  >
                    <option value="">— none —</option>
                    {w.length > 0 && <option value="whatif">What-if vs original</option>}
                    {e.programmes
                      .filter((ne) => ne.schedule !== S)
                      .map((ne) => (
                        <option key={ne.key} value={ne.key}>
                          {Kd[ne.role]}
                          {" · "}
                          {ne.name}
                        </option>
                      ))}
                    {g && <option value="file">{g.file.name}</option>}
                    <option value="upload">Upload another version…</option>
                  </select>
                </label>
                <input
                  id="graph-compare-file"
                  type="file"
                  hidden
                  onChange={(ne) => {
                    (Kn(Array.from(ne.target.files || [])), (ne.target.value = ""));
                  }}
                />
                {sn && (
                  <span className="engine-line">
                    {"vs "}
                    {I}
                    {": endpoint finish "}
                    {sn.finish.slipDays == null ? "—" : `${sn.finish.slipDays > 0 ? "+" : ""}${sn.finish.slipDays} d`}
                    {" · critical "}
                    {sn.critical.before}
                    {" → "}
                    {sn.critical.after}
                    {" ("}
                    {sn.critical.joined.length}
                    {" joined, "}
                    {sn.critical.left.length}
                    {" left) · "}
                    {sn.erosion.length}
                    {" activities lost float "}
                    <button
                      className="link-button"
                      onClick={() => {
                        (_("change"), Qe("changes"));
                      }}
                    >
                      show changes
                    </button>
                  </span>
                )}
                {!sn && e.programmes.length < 2 && !g && (
                  <span className="engine-line">
                    {
                      "Load a second version here or add programmes in EVM & Labour to compare paths, play revisions and overlay EVM, risk and readiness."
                    }
                  </span>
                )}
                {D.length >= 2 && (
                  <span className="revision-bar">
                    <span className="crumb">Revisions</span>
                    {D.map((ne, Ne) => (
                      <button
                        key={ne.key}
                        type="button"
                        className={`chip ${y === Ne ? "on" : ""}`}
                        onClick={() => Ss(Ne)}
                        title={`${Kd[ne.role]} · ${ne.name}`}
                      >
                        {Ne + 1}
                        {". "}
                        {Kd[ne.role]}
                        {" · "}
                        {formatShortDate(ne.schedule.dataDate) || ne.name}
                      </button>
                    ))}
                    <button type="button" className="button secondary small" onClick={() => j((ne) => !ne)}>
                      {k ? "⏸ Pause" : "▶ Play"}
                    </button>
                  </span>
                )}
              </div>
              {rn.notes.length > 0 && (
                <p className="engine-line">
                  <Icon name="info" size={13} /> {rn.notes.join(" ")}
                </p>
              )}
              {w.length > 0 && (
                <p className="engine-line whatif-line">
                  <Icon name="spark" size={13} />
                  {" What-if: "}
                  {w.map(describeChange).join("; ")}
                  {" — "}
                  <button className="link-button" onClick={() => v([])}>
                    reset to the file
                  </button>
                </p>
              )}
            </section>
            <div
              className={`graph-split ${at}`}
              style={{
                gridTemplateColumns: at === "none" ? `${Math.round(yt * 100)}% 6px auto` : undefined,
              }}
            >
              <div
                className={`graph-box ${xe ? "light" : ""}`}
                ref={Zs}
                style={
                  at === "gantt"
                    ? {
                        display: "none",
                      }
                    : undefined
                }
              >
                <canvas
                  ref={jr}
                  onPointerDown={Zt}
                  onPointerMove={an}
                  onPointerUp={dn}
                  onPointerLeave={() => {
                    ((Be.current = null), (ke.current = null), Re(null));
                  }}
                  onDoubleClick={tn}
                  onWheel={un}
                />
                <div className="graph-tools">
                  <button
                    onClick={() => {
                      Ft();
                    }}
                    title="Fit to view"
                  >
                    ⤢ Fit
                  </button>
                  <button
                    onClick={() => {
                      oi.current.scale *= 1.25;
                    }}
                    title="Zoom in"
                  >
                    +
                  </button>
                  <button
                    onClick={() => {
                      oi.current.scale /= 1.25;
                    }}
                    title="Zoom out"
                  >
                    −
                  </button>
                  <button onClick={() => gs.current?.reheat(0.9)} title="Re-run the layout" disabled={ee !== "network"}>
                    ↻ Relax
                  </button>
                  <button onClick={() => ks(true)} title="Pin every node where it is">
                    Pin all
                  </button>
                  <button onClick={() => ks(false)} title="Release pins">
                    Unpin
                  </button>
                  <button onClick={Tn} title="Remember these positions for this programme">
                    {bn === "saved" ? "Saved ✓" : "Save layout"}
                  </button>
                  <button onClick={Pn} title="Forget the saved layout and reset">
                    Reset
                  </button>
                  <button onClick={() => qe(at === "graph" ? "none" : "graph")} title="Full screen graph">
                    {at === "graph" ? "⤡ Split" : "⤢ Full"}
                  </button>
                </div>
                <div className="graph-legend">
                  {Qa.map((ne) => (
                    <span key={ne.label}>
                      <i
                        style={{
                          background: ne.colour,
                        }}
                      />
                      {ne.label}
                    </span>
                  ))}
                  {rn.shared && Object.keys(rn.shared).length > 0 && V === "path" && (
                    <span>
                      <i className="ring" />
                      Shared by several paths
                    </span>
                  )}
                  <span className="legend-rel">
                    <i
                      style={{
                        background: xe ? "#9c96b6" : "#564d78",
                      }}
                    />
                    {"FS "}
                    <i
                      style={{
                        background: xe ? "#0e7490" : "#22b8cf",
                      }}
                    />
                    {"SS "}
                    <i
                      style={{
                        background: xe ? "#7c3aed" : "#a78bfa",
                      }}
                    />
                    {"FF "}
                    <i
                      style={{
                        background: xe ? "#b45309" : "#f59e0b",
                      }}
                    />
                    SF
                  </span>
                </div>
                {Ce &&
                  (() => {
                    if (Ce.edge) {
                      const Ct = Xn.current[Ce.edge.from],
                        Tt = Xn.current[Ce.edge.to],
                        _n =
                          Wn && cn.byId.has(Ct.id) && cn.byId.has(Tt.id)
                            ? Wn.model.relationshipSlack(
                                Wn.solution,
                                Wn.model.byId.get(Ct.id),
                                Wn.model.byId.get(Tt.id),
                                ["FS", "SS", "FF", "SF"].indexOf(Ce.edge.type),
                                Ce.edge.lag,
                              )
                            : NaN;
                      return (
                        <div
                          className="graph-tip"
                          style={{
                            left: Ce.x + 12,
                            top: Ce.y + 12,
                          }}
                        >
                          <b>
                            {Ct.id.replace(/^(cluster:|ctx:)/, "")}
                            {" → "}
                            {Tt.id.replace(/^(cluster:|ctx:)/, "")}
                          </b>
                          <span>
                            {Ce.edge.kind === "context"
                              ? Ce.edge.type
                              : `${Ce.edge.type}${Ce.edge.lag ? (Ce.edge.lag > 0 ? " +" : " ") + Ce.edge.lag + " h" : ""}${Number.isFinite(_n) ? ` · slack ${xa(_n)}${_n <= 0.05 ? " (driving)" : ""}` : ""}`}
                          </span>
                        </div>
                      );
                    }
                    const ne = cn.byId.get(Ce.id),
                      Ne = rn.metrics[Ce.id];
                    if (!ne) {
                      const Ct = Ce.id.startsWith("cluster:")
                        ? `${N.wbs.find((Tt) => Tt.id === Ce.id.slice(8))?.name || Ce.id} · click to expand`
                        : `${Ce.id.slice(4)} · click to filter`;
                      return (
                        <div
                          className="graph-tip"
                          style={{
                            left: Ce.x + 12,
                            top: Ce.y + 12,
                          }}
                        >
                          <b>{Ct}</b>
                        </div>
                      );
                    }
                    const Ye = sn?.deltas.get(ne.id),
                      ut = V === "evm" ? Bs?.rows.get(ne.id) : null,
                      Ut = V === "risk" ? Ti?.get(ne.id) : null,
                      rt = V === "readiness" ? Bi?.get(ne.id) : null;
                    return (
                      <div
                        className="graph-tip"
                        style={{
                          left: Ce.x + 12,
                          top: Ce.y + 12,
                        }}
                      >
                        <b>
                          {ne.id}
                          {" · "}
                          {ne.name}
                        </b>
                        <span>
                          {Ne && Number.isFinite(Ne.es)
                            ? `${formatShortDate(new Date(Ne.es).toISOString())} → ${formatShortDate(new Date(Ne.ef).toISOString())}`
                            : `${formatShortDate(ne.start)} → ${formatShortDate(ne.finish)}`}
                          {" · "}
                          {xa(ne.durationHours)}
                          {ne.percentComplete ? ` · ${Math.round(ne.percentComplete)} %` : ""}
                        </span>
                        <span>
                          {"Float to endpoint "}
                          {xa(Ne?.tfToEndpoint ?? NaN)}
                          {" · project float "}
                          {xa(Ne?.tf ?? NaN)}
                          {rn.shared[ne.id] ? " · on several paths" : ""}
                        </span>
                        {Ye && Ye.kind !== "same" && (
                          <span>
                            {"vs "}
                            {I}
                            {": "}
                            {Ye.kind}
                            {Ye.dTfHours != null ? ` · float ${Ye.dTfHours > 0 ? "+" : ""}${xa(Ye.dTfHours)}` : ""}
                            {Ye.dFinishDays != null && Math.abs(Ye.dFinishDays) >= 0.5
                              ? ` · finish ${Ye.dFinishDays > 0 ? "+" : ""}${Ye.dFinishDays.toFixed(1)} d`
                              : ""}
                          </span>
                        )}
                        {ut && ut.bac != null && (
                          <span>
                            {"EVM: SV "}
                            {ut.sv > 0 ? "+" : ""}
                            {Math.round(ut.sv)}
                            {" of BAC "}
                            {Math.round(ut.bac)}
                            {ut.pct != null ? ` · earned ${Math.round(ut.pct)} %` : ""}
                          </span>
                        )}
                        {Ut && (
                          <span>
                            {"QSRA: criticality "}
                            {Math.round(Ut.criticality)}
                            {" % · cruciality "}
                            {Ut.cruciality.toFixed(2)}
                            {" · P80 slip "}
                            {Ut.slipP80.toFixed(1)}
                            {" d"}
                          </span>
                        )}
                        {rt && (
                          <span>
                            {"System "}
                            {rt.system}
                            {": "}
                            {rt.ready ? "ready" : rt.blocking ? `blocked at ${rt.blocking}` : "not ready"}
                            {rt.unsupported ? " · accepted without evidence" : ""}
                          </span>
                        )}
                      </div>
                    );
                  })()}
              </div>
              {at === "none" && (
                <div
                  className="graph-gutter"
                  onPointerDown={(ne) => {
                    const Ne = ne.clientX,
                      Ye = yt,
                      Ut = ne.currentTarget.parentElement.clientWidth,
                      rt = (Tt) => Te(Math.max(0.25, Math.min(0.8, Ye + (Tt.clientX - Ne) / Ut))),
                      Ct = () => {
                        (window.removeEventListener("pointermove", rt), window.removeEventListener("pointerup", Ct));
                      };
                    (window.addEventListener("pointermove", rt), window.addEventListener("pointerup", Ct));
                  }}
                />
              )}
              <div
                className="graph-gantt"
                style={
                  at === "graph"
                    ? {
                        display: "none",
                      }
                    : undefined
                }
              >
                <div className="graph-gantt-head">
                  <span>
                    {"Linked Gantt — "}
                    {ti.only ? `${ti.only.size} activities shown` : "all activities"}
                    {Ie ? ` · selected ${Ie}` : ""}
                  </span>
                  <button className="link-button" onClick={() => qe(at === "gantt" ? "none" : "gantt")}>
                    {at === "gantt" ? "Back to split view" : "Full screen"}
                  </button>
                </div>
                <GanttCanvas schedule={N} sync={ti} height={at === "gantt" ? 760 : 640} />
              </div>
            </div>
            <section className="workspace-card graph-panels">
              <div className="graph-tabs">
                {["paths", "details", "quality", "interfaces", "changes", "whatif"]
                  .filter((ne) => ne !== "changes" || sn)
                  .map((ne) => (
                    <button key={ne} className={nn === ne ? "on" : ""} onClick={() => Qe(ne)}>
                      {ne === "paths"
                        ? `Paths (${rn.paths.length})`
                        : ne === "details"
                          ? qt
                            ? `Why is ${qt.id} here?`
                            : "Activity details"
                          : ne === "quality"
                            ? "Logic quality & bottlenecks"
                            : ne === "interfaces"
                              ? "Interfaces"
                              : ne === "changes"
                                ? `Changes vs ${I.length > 18 ? I.slice(0, 17) + "…" : I}`
                                : `What-if${w.length ? ` (${w.length})` : ""}`}
                    </button>
                  ))}
                <span className="spacer" />
                <div className="btn-row">
                  <button className="button primary small" onClick={() => Xe("combined", "a4")} disabled={bn === "pdf"}>
                    <Icon name="download" size={14} />
                    {bn === "pdf" ? "Building PDF…" : "Export selected paths to PDF"}
                  </button>
                  <select
                    className="small-select"
                    onChange={(ne) => {
                      const Ne = ne.target.value;
                      ((ne.target.value = ""),
                        Ne === "a3"
                          ? Xe("combined", "a3")
                          : Ne === "separate"
                            ? Xe("separate", "a4")
                            : Ne === "csv"
                              ? Bo()
                              : Ne === "svg"
                                ? Q()
                                : Ne === "png" && Ee());
                    }}
                    defaultValue=""
                  >
                    <option value="" disabled>
                      More exports…
                    </option>
                    <option value="a3">PDF · A3 landscape</option>
                    <option value="separate">PDF · each path on its own pages</option>
                    <option value="csv">CSV · selected path activities</option>
                    <option value="svg">SVG · graph (vector)</option>
                    <option value="png">PNG · graph as shown</option>
                  </select>
                </div>
              </div>
              {nn === "paths" && (
                <div className="path-list">
                  {rn.paths.map((ne) => (
                    <label key={ne.rank} className={`path-row ${W.has(ne.rank) ? "on" : ""}`}>
                      <input type="checkbox" checked={W.has(ne.rank)} onChange={() => Nn(ne.rank)} />
                      <i
                        style={{
                          background: ki(ne.rank),
                        }}
                      />
                      <b>{ne.label}</b>
                      <span>
                        {"float "}
                        {xa(ne.floatHours)}
                        {" · "}
                        {ne.ids.length}
                        {" activities · starts from "}
                        {ne.origin}
                        {ne.joins ? ` · joins at ${ne.joins}` : ""}
                      </span>
                      <small>
                        {ne.ids.slice(0, 7).join(" → ")}
                        {ne.ids.length > 7 ? ` … → ${ne.ids[ne.ids.length - 1]}` : ""}
                      </small>
                      <button
                        className="link-button"
                        onClick={(Ne) => {
                          (Ne.preventDefault(),
                            L(new Set([ne.rank])),
                            de(ne.ids[ne.ids.length - 1]),
                            vt((Ye) => Ye + 1));
                        }}
                      >
                        only this
                      </button>
                    </label>
                  ))}
                  <div className="path-foot">
                    <button
                      className="button secondary small"
                      onClick={() => L(new Set(rn.paths.map((ne) => ne.rank)))}
                    >
                      Select all
                    </button>
                    <button className="button secondary small" onClick={() => L(new Set())}>
                      Clear
                    </button>
                    <span className="engine-line">
                      {rn.critical.length}
                      {" activities are critical to the endpoint (float ≤ 0) · "}
                      {rn.nearCritical.length}
                      {" near-critical (≤ "}
                      {xa(P)}
                      {") · "}
                      {Object.keys(rn.shared).length}
                      {" appear on more than one selected-or-ranked path."}
                      {U !== "driving" ? " Later paths are ranked by float and are not necessarily critical." : ""}
                    </span>
                  </div>
                  {rn.importedPaths.length > 0 && (
                    <details className="imported-paths">
                      <summary>
                        Imported P6 float paths ({rn.importedPaths.length}) — as stored in the file, not recalculated
                      </summary>
                      <ul>
                        {rn.importedPaths.slice(0, 30).map((ne) => (
                          <li key={ne.path}>
                            <b>
                              {"P6 path "}
                              {ne.path}
                            </b>
                            {" · "}
                            {ne.ids.length}
                            {" activities · "}
                            {ne.ids.slice(0, 8).join(" → ")}
                            {ne.ids.length > 8 ? " …" : ""}{" "}
                            <button
                              className="link-button"
                              onClick={() => {
                                (De([
                                  {
                                    key: `p6path:${ne.path}`,
                                    label: `P6 float path ${ne.path}`,
                                    test: (Ne) => ne.ids.includes(Ne.id),
                                  },
                                ]),
                                  X(false));
                              }}
                            >
                              show
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
              {nn === "details" &&
                (qt && fi ? (
                  <div className="detail-grid">
                    <div>
                      <h3>
                        {qt.id}
                        {" · "}
                        {qt.name}
                      </h3>
                      <dl className="kv">
                        <dt>Status</dt>
                        <dd>
                          {fi.status}
                          {qt.percentComplete ? ` (${Math.round(qt.percentComplete)} %)` : ""}
                        </dd>
                        <dt>Dates</dt>
                        <dd>
                          {(() => {
                            const ne = rn.metrics[qt.id];
                            return ne && Number.isFinite(ne.es)
                              ? `${formatShortDate(new Date(ne.es).toISOString())} → ${formatShortDate(new Date(ne.ef).toISOString())}`
                              : `${formatShortDate(qt.start)} → ${formatShortDate(qt.finish)}`;
                          })()}
                        </dd>
                        <dt>Duration</dt>
                        <dd>
                          {xa(qt.durationHours)}
                          {" · remaining "}
                          {xa(qt.remainingHours)}
                        </dd>
                        <dt>Float</dt>
                        <dd>{fi.float}</dd>
                        <dt>Constraint</dt>
                        <dd>{fi.constraint}</dd>
                        <dt>Calendar</dt>
                        <dd>{fi.calendar}</dd>
                        <dt>On paths</dt>
                        <dd>
                          {fi.onPaths.length ? fi.onPaths.map((ne) => `P${ne}`).join(", ") : "none of the ranked paths"}
                        </dd>
                        {qt.deadline && (
                          <>
                            <dt>Deadline</dt>
                            <dd>{formatShortDate(qt.deadline)}</dd>
                          </>
                        )}
                      </dl>
                      <div className="btn-row">
                        <button
                          className="button secondary small"
                          onClick={() => {
                            nt("up");
                          }}
                        >
                          Trace upstream
                        </button>
                        <button
                          className="button secondary small"
                          onClick={() => {
                            nt("down");
                          }}
                        >
                          Trace downstream
                        </button>
                        <button
                          className="button secondary small"
                          onClick={() => {
                            nt("off");
                          }}
                        >
                          Clear trace
                        </button>
                        <button
                          className="button secondary small"
                          onClick={() => {
                            z(qt.id);
                          }}
                        >
                          Use as endpoint
                        </button>
                        <button
                          className="button secondary small"
                          onClick={() => {
                            const ne = ys.current.get(qt.id);
                            if (ne != null) {
                              const Ne = Xn.current[ne],
                                Ye = Zs.current;
                              ((oi.current.tx = Ye.clientWidth / 2 - Ne.x * oi.current.scale),
                                (oi.current.ty = Ye.clientHeight / 2 - Ne.y * oi.current.scale));
                            }
                          }}
                        >
                          Centre in graph
                        </button>
                      </div>
                    </div>
                    <div>
                      <h4>Why is it here?</h4>
                      {fi.drivers.length ? (
                        <ul className="driver-list">
                          {fi.drivers.map((ne) => (
                            <li key={ne.pred}>
                              <b>{ne.pred}</b> {N.activities.find((Ne) => Ne.id === ne.pred)?.name}
                              {" — "}
                              {ne.type}
                              {ne.lagHours ? ` ${ne.lagHours > 0 ? "+" : ""}${ne.lagHours} h` : ""}
                              {Number.isFinite(ne.slackHours) ? ` · slack ${xa(ne.slackHours)}` : ""}
                              {ne.driving ? " · driving" : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="engine-line">
                          {"Not placed by a predecessor: "}
                          {fi.constraint !== "none"
                            ? `held by its constraint (${fi.constraint})`
                            : rn.metrics[qt.id]?.status === 1
                              ? "in progress — remaining work runs from the data date"
                              : "starts at the data date / open start"}
                          .
                        </p>
                      )}
                      <h4>Predecessors ({Ya.preds.length})</h4>
                      <table className="qsra-table compact-table">
                        <tbody>
                          {Ya.preds.slice(0, 20).map((ne) => (
                            <tr key={ne.id} className={ne.slack <= 0.05 ? "crit" : ""}>
                              <td>
                                <button
                                  className="link-button"
                                  onClick={() => {
                                    (de(ne.id), vt((Ne) => Ne + 1));
                                  }}
                                >
                                  {ne.id}
                                </button>
                              </td>
                              <td>{ne.name}</td>
                              <td>
                                {ne.type}
                                {ne.lag ? ` ${ne.lag > 0 ? "+" : ""}${ne.lag} h` : ""}
                              </td>
                              <td className="num">
                                {Number.isFinite(ne.slack)
                                  ? ne.slack <= 0.05
                                    ? "driving"
                                    : `slack ${xa(ne.slack)}`
                                  : ""}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <h4>Successors ({Ya.succs.length})</h4>
                      <table className="qsra-table compact-table">
                        <tbody>
                          {Ya.succs.slice(0, 20).map((ne) => (
                            <tr key={ne.id} className={ne.slack <= 0.05 ? "crit" : ""}>
                              <td>
                                <button
                                  className="link-button"
                                  onClick={() => {
                                    (de(ne.id), vt((Ne) => Ne + 1));
                                  }}
                                >
                                  {ne.id}
                                </button>
                              </td>
                              <td>{ne.name}</td>
                              <td>
                                {ne.type}
                                {ne.lag ? ` ${ne.lag > 0 ? "+" : ""}${ne.lag} h` : ""}
                              </td>
                              <td className="num">
                                {Number.isFinite(ne.slack)
                                  ? ne.slack <= 0.05
                                    ? "driving"
                                    : `slack ${xa(ne.slack)}`
                                  : ""}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <p className="engine-line">
                    Click an activity in the graph or the Gantt to see its dates, float to the endpoint, driving
                    relationships, constraint and calendar.
                  </p>
                ))}
              {nn === "quality" && ls && (
                <div className="quality-grid">
                  <div>
                    <h4>
                      Logic quality (
                      {re === "recalculated" ? "affects how far the recalculated paths can be trusted" : "as imported"})
                    </h4>
                    <ul className="flag-list">
                      <li>
                        <b>{ls.openStarts.length}</b>
                        {" open starts (no predecessor, not started) "}
                        {ls.openStarts.length > 0 && (
                          <button
                            className="link-button"
                            onClick={() => hs("q:openstart", "Open starts", (ne) => ls.openStarts.includes(ne.id))}
                          >
                            filter
                          </button>
                        )}
                      </li>
                      <li>
                        <b>{ls.openEnds.length}</b>
                        {" open ends (no successor, not complete) "}
                        {ls.openEnds.length > 0 && (
                          <button
                            className="link-button"
                            onClick={() => hs("q:openend", "Open ends", (ne) => ls.openEnds.includes(ne.id))}
                          >
                            filter
                          </button>
                        )}
                      </li>
                      <li>
                        <b>{ls.negativeLags.length}</b>
                        {" negative lags · "}
                        <b>{ls.longLags.length}</b>
                        {" lags over 10 days"}
                      </li>
                      <li>
                        <b>{ls.outOfSequence.length}</b>
                        {" out-of-sequence progress (started before a predecessor finished) "}
                        {ls.outOfSequence.length > 0 && (
                          <button
                            className="link-button"
                            onClick={() =>
                              hs("q:oos", "Out of sequence", (ne) => ls.outOfSequence.some((Ne) => Ne.id === ne.id))
                            }
                          >
                            filter
                          </button>
                        )}
                      </li>
                      <li>
                        <b>{ls.constraints.length}</b>
                        {" constrained activities "}
                        {ls.constraints.length > 0 && (
                          <button
                            className="link-button"
                            onClick={() =>
                              hs("q:cstr", "Constrained", (ne) => ls.constraints.some((Ne) => Ne.id === ne.id))
                            }
                          >
                            filter
                          </button>
                        )}
                      </li>
                      <li>
                        <b>{ls.danglingSS.length}</b>
                        {" SS-only / "}
                        <b>{ls.danglingFF.length}</b>
                        {" FF-only danglers · "}
                        <b>{ls.cyclic.length}</b>
                        {" in circular logic"}
                      </li>
                    </ul>
                    <p className="engine-line">
                      Use the "Logic quality" overlay to badge these on the graph: ! out of sequence, − negative lag, ○
                      open end, ▲ constraint.
                    </p>
                  </div>
                  <div>
                    <h4>Bottlenecks (convergence points upstream of the endpoint)</h4>
                    <table className="qsra-table compact-table">
                      <thead>
                        <tr>
                          <th>Activity</th>
                          <th>Name</th>
                          <th>In</th>
                          <th>Out</th>
                          <th>Upstream</th>
                          <th>Float to endpoint</th>
                        </tr>
                      </thead>
                      <tbody>
                        {$n.map((ne) => (
                          <tr key={ne.id}>
                            <td>
                              <button
                                className="link-button"
                                onClick={() => {
                                  (de(ne.id), vt((Ne) => Ne + 1), Qe("details"));
                                }}
                              >
                                {ne.id}
                              </button>
                            </td>
                            <td>{ne.name}</td>
                            <td className="num">{ne.inDegree}</td>
                            <td className="num">{ne.outDegree}</td>
                            <td className="num">{ne.upstreamCount}</td>
                            <td className="num">{xa(ne.tfToEndpoint)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="engine-line">
                      Many connections mark a convergence point, not criticality — the float column says whether a delay
                      there reaches the endpoint.
                    </p>
                  </div>
                </div>
              )}
              {nn === "changes" && sn && (
                <div className="changes-grid">
                  <div className="evm-kpis">
                    <div className="evm-kpi">
                      <span>Endpoint finish</span>
                      <strong>
                        {sn.finish.slipDays == null
                          ? "—"
                          : `${sn.finish.slipDays > 0 ? "+" : ""}${sn.finish.slipDays} d`}
                      </strong>
                      <small>
                        {formatShortDate(new Date(sn.finish.before).toISOString())}
                        {" → "}
                        {formatShortDate(new Date(sn.finish.after).toISOString())}
                      </small>
                    </div>
                    <div className="evm-kpi">
                      <span>Critical set</span>
                      <strong>
                        {sn.critical.before}
                        {" → "}
                        {sn.critical.after}
                      </strong>
                      <small>
                        {sn.critical.joined.length}
                        {" joined · "}
                        {sn.critical.left.length}
                        {" left · "}
                        {sn.critical.stayed}
                        {" stayed"}
                      </small>
                    </div>
                    <div className="evm-kpi">
                      <span>Path 1</span>
                      <strong>
                        {sn.path1.common.length}
                        {" shared"}
                      </strong>
                      <small>
                        {sn.path1.onlyAfter.length}
                        {" new on the path · "}
                        {sn.path1.onlyBefore.length}
                        {" dropped"}
                      </small>
                    </div>
                    <div className="evm-kpi">
                      <span>Float erosion</span>
                      <strong>{sn.erosion.length}</strong>
                      <small>open activities that lost more than ½ day</small>
                    </div>
                    <div className="evm-kpi">
                      <span>Activities</span>
                      <strong>
                        +{sn.added.length}
                        {" / −"}
                        {sn.removed.length}
                      </strong>
                      <small>added / removed</small>
                    </div>
                  </div>
                  {sn.notes.length > 0 && <p className="engine-line">{sn.notes.join(" ")}</p>}
                  <div className="quality-grid">
                    <div>
                      <h4>Joined the critical set ({sn.critical.joined.length})</h4>
                      <table className="qsra-table compact-table">
                        <tbody>
                          {sn.critical.joined.slice(0, 25).map((ne) => {
                            const Ne = sn.deltas.get(ne);
                            return (
                              <tr key={ne}>
                                <td>
                                  <button
                                    className="link-button"
                                    onClick={() => {
                                      (de(ne), vt((Ye) => Ye + 1));
                                    }}
                                  >
                                    {ne}
                                  </button>
                                </td>
                                <td>{Ne.name}</td>
                                <td className="num">
                                  {Ne.dTfHours == null ? "" : `${Ne.dTfHours > 0 ? "+" : ""}${xa(Ne.dTfHours)}`}
                                </td>
                                <td className="num">
                                  {Ne.dFinishDays == null
                                    ? ""
                                    : `${Ne.dFinishDays > 0 ? "+" : ""}${Ne.dFinishDays.toFixed(1)} d`}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <h4>Left the critical set ({sn.critical.left.length})</h4>
                      <table className="qsra-table compact-table">
                        <tbody>
                          {sn.critical.left.slice(0, 25).map((ne) => {
                            const Ne = sn.deltas.get(ne);
                            return (
                              <tr key={ne}>
                                <td>
                                  <button
                                    className="link-button"
                                    onClick={() => {
                                      (de(ne), vt((Ye) => Ye + 1));
                                    }}
                                  >
                                    {ne}
                                  </button>
                                </td>
                                <td>{Ne.name}</td>
                                <td className="num">
                                  {Ne.dTfHours == null ? "" : `${Ne.dTfHours > 0 ? "+" : ""}${xa(Ne.dTfHours)}`}
                                </td>
                                <td className="num">{Ne.after ? "" : "removed"}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="btn-row">
                        <button
                          className="button secondary small"
                          onClick={() =>
                            hs("cmp:changed", "Changed vs comparison", (ne) => {
                              const Ne = sn.deltas.get(ne.id);
                              return !!Ne && Ne.kind !== "same";
                            })
                          }
                        >
                          Filter graph to changed activities
                        </button>
                        <button className="button secondary small" onClick={() => _("change")}>
                          Colour by change
                        </button>
                      </div>
                    </div>
                    <div>
                      <h4>Float erosion (largest first)</h4>
                      <table className="qsra-table compact-table">
                        <thead>
                          <tr>
                            <th>Activity</th>
                            <th>Name</th>
                            <th>Float before</th>
                            <th>Float after</th>
                            <th>Δ</th>
                            <th>Finish Δ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sn.erosion.slice(0, 25).map((ne) => (
                            <tr key={ne.id} className={ne.after && ne.after.tfToEndpoint <= 0.05 ? "crit" : ""}>
                              <td>
                                <button
                                  className="link-button"
                                  onClick={() => {
                                    (de(ne.id), vt((Ne) => Ne + 1));
                                  }}
                                >
                                  {ne.id}
                                </button>
                              </td>
                              <td>{ne.name}</td>
                              <td className="num">{xa(ne.before?.tfToEndpoint ?? NaN)}</td>
                              <td className="num">{xa(ne.after?.tfToEndpoint ?? NaN)}</td>
                              <td className="num">{ne.dTfHours == null ? "" : xa(ne.dTfHours)}</td>
                              <td className="num">
                                {ne.dFinishDays == null
                                  ? ""
                                  : `${ne.dFinishDays > 0 ? "+" : ""}${ne.dFinishDays.toFixed(1)} d`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <h4>Path 1 before → after</h4>
                      <p className="engine-line">
                        <b>Before:</b> {sn.path1.before.slice(0, 14).join(" → ")}
                        {sn.path1.before.length > 14 ? " …" : ""}
                      </p>
                      <p className="engine-line">
                        <b>After:</b> {sn.path1.after.slice(0, 14).join(" → ")}
                        {sn.path1.after.length > 14 ? " …" : ""}
                      </p>
                      {sn.drivers.length > 0 && (
                        <>
                          <h4>Driver changes on path 1</h4>
                          <ul className="flag-list">
                            {sn.drivers.slice(0, 12).map((ne) => (
                              <li key={ne.id}>
                                <b>{ne.id}</b>
                                {" was driven by "}
                                {ne.before || "(path start)"}
                                {", now by "}
                                {ne.after || "(path start)"}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {nn === "whatif" && (
                <div className="whatif-grid">
                  <div>
                    <h4>What-if sandbox</h4>
                    <p className="engine-line">
                      {
                        'Edits apply to a copy of the programme on this device; the graph, Gantt and paths recalculate at once and "Compare with" switches to '
                      }
                      <b>What-if vs original</b>
                      {" so joined/left/eroded activities light up. Nothing is written back to the file."}
                    </p>
                    <h4>
                      {"Duration "}
                      {qt ? `of ${qt.id}` : "(select an activity in the graph)"}
                    </h4>
                    <div className="btn-row">
                      <input
                        className="small-select"
                        type="number"
                        min={0}
                        step={0.5}
                        placeholder={qt ? `${Math.round((qt.durationHours / 8) * 10) / 10} d now` : "days"}
                        value={Nt}
                        onChange={(ne) => Mt(ne.target.value)}
                        disabled={!qt}
                        style={{
                          width: 110,
                        }}
                      />
                      <span className="engine-line">days</span>
                      <button
                        className="button secondary small"
                        disabled={!qt || Nt === ""}
                        onClick={() => {
                          qt &&
                            (v((ne) => [
                              ...ne.filter((Ne) => !(Ne.kind === "duration" && Ne.id === qt.id)),
                              {
                                kind: "duration",
                                id: qt.id,
                                hours: Number(Nt) * 8,
                              },
                            ]),
                            Mt(""));
                        }}
                      >
                        Apply
                      </button>
                    </div>
                    <h4>
                      {"Constraint "}
                      {qt ? `on ${qt.id}` : ""}
                    </h4>
                    <div className="btn-row">
                      <select className="small-select" value={on} onChange={(ne) => ln(ne.target.value)} disabled={!qt}>
                        {ZN.map(([ne, Ne]) => (
                          <option key={ne} value={ne}>
                            {Ne}
                          </option>
                        ))}
                      </select>
                      <input
                        className="small-select"
                        type="date"
                        value={os}
                        onChange={(ne) => Sn(ne.target.value)}
                        disabled={!qt}
                      />
                      <button
                        className="button secondary small"
                        disabled={!qt || !os}
                        onClick={() => {
                          qt &&
                            v((ne) => [
                              ...ne.filter(
                                (Ne) =>
                                  !((Ne.kind === "constraint" || Ne.kind === "clear-constraint") && Ne.id === qt.id),
                              ),
                              {
                                kind: "constraint",
                                id: qt.id,
                                type: on,
                                date: `${os}T08:00:00`,
                              },
                            ]);
                        }}
                      >
                        Set
                      </button>
                      <button
                        className="button secondary small"
                        disabled={!qt}
                        onClick={() => {
                          qt &&
                            v((ne) => [
                              ...ne.filter(
                                (Ne) =>
                                  !((Ne.kind === "constraint" || Ne.kind === "clear-constraint") && Ne.id === qt.id),
                              ),
                              {
                                kind: "clear-constraint",
                                id: qt.id,
                              },
                            ]);
                        }}
                      >
                        Clear constraint
                      </button>
                    </div>
                    <h4>Relationship</h4>
                    <div className="btn-row">
                      <input
                        className="small-select"
                        placeholder="predecessor ID"
                        value={xt}
                        onChange={(ne) => ht(ne.target.value)}
                        style={{
                          width: 150,
                        }}
                      />
                      <select className="small-select" value={pn} onChange={(ne) => In(ne.target.value)}>
                        {["FS", "SS", "FF", "SF"].map((ne) => (
                          <option key={ne} value={ne}>
                            {ne}
                          </option>
                        ))}
                      </select>
                      <input
                        className="small-select"
                        placeholder="successor ID"
                        value={Kt}
                        onChange={(ne) => Dn(ne.target.value)}
                        style={{
                          width: 150,
                        }}
                      />
                      <input
                        className="small-select"
                        type="number"
                        step={8}
                        value={Fe}
                        onChange={(ne) => kt(ne.target.value)}
                        style={{
                          width: 80,
                        }}
                        title="lag in hours"
                      />
                      <span className="engine-line">h lag</span>
                      <button
                        className="button secondary small"
                        disabled={!xt || !Kt}
                        onClick={() =>
                          v((ne) => [
                            ...ne,
                            {
                              kind: "add-rel",
                              pred: xt.trim(),
                              succ: Kt.trim(),
                              type: pn,
                              lagHours: Number(Fe) || 0,
                            },
                          ])
                        }
                      >
                        Add link
                      </button>
                      <button
                        className="button secondary small"
                        disabled={!xt || !Kt}
                        onClick={() =>
                          v((ne) => [
                            ...ne,
                            {
                              kind: "remove-rel",
                              pred: xt.trim(),
                              succ: Kt.trim(),
                            },
                          ])
                        }
                      >
                        Remove link
                      </button>
                      <button
                        className="button secondary small"
                        disabled={!xt || !Kt}
                        onClick={() =>
                          v((ne) => [
                            ...ne,
                            {
                              kind: "lag",
                              pred: xt.trim(),
                              succ: Kt.trim(),
                              lagHours: Number(Fe) || 0,
                            },
                          ])
                        }
                      >
                        Set lag
                      </button>
                      {qt && (
                        <button
                          className="link-button"
                          onClick={() => {
                            ht(qt.id);
                          }}
                        >
                          {"use "}
                          {qt.id}
                          {" as predecessor"}
                        </button>
                      )}
                      {qt && (
                        <button
                          className="link-button"
                          onClick={() => {
                            Dn(qt.id);
                          }}
                        >
                          as successor
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <h4>Edits ({w.length})</h4>
                    {w.length ? (
                      <ul className="flag-list">
                        {w.map((ne, Ne) => (
                          <li key={Ne}>
                            {describeChange(ne)}{" "}
                            <button className="link-button" onClick={() => v((Ye) => Ye.filter((ut, Ut) => Ut !== Ne))}>
                              undo
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="engine-line">No edits yet.</p>
                    )}
                    {w.length > 0 && (
                      <div className="btn-row">
                        <button className="button secondary small" onClick={() => v([])}>
                          Reset all
                        </button>
                        <button
                          className="button secondary small"
                          onClick={() => {
                            (_("change"), Qe("changes"));
                          }}
                        >
                          See the effect
                        </button>
                      </div>
                    )}
                    {sn && w.length > 0 && (
                      <div
                        className="evm-kpis"
                        style={{
                          marginTop: 10,
                        }}
                      >
                        <div className="evm-kpi">
                          <span>Endpoint finish</span>
                          <strong>
                            {sn.finish.slipDays == null
                              ? "—"
                              : `${sn.finish.slipDays > 0 ? "+" : ""}${sn.finish.slipDays} d`}
                          </strong>
                          <small>{formatShortDate(new Date(sn.finish.after).toISOString())}</small>
                        </div>
                        <div className="evm-kpi">
                          <span>Critical set</span>
                          <strong>
                            {sn.critical.before}
                            {" → "}
                            {sn.critical.after}
                          </strong>
                        </div>
                        <div className="evm-kpi">
                          <span>Lost float</span>
                          <strong>{sn.erosion.length}</strong>
                        </div>
                      </div>
                    )}
                    {qt &&
                      (() => {
                        const ne = N.relationships.filter(
                          (Ne) => Ne.predecessorId === qt.id || Ne.successorId === qt.id,
                        );
                        return ne.length ? (
                          <>
                            <h4>
                              {"Links of "}
                              {qt.id}
                            </h4>
                            <table className="qsra-table compact-table">
                              <tbody>
                                {ne.slice(0, 20).map((Ne) => (
                                  <tr key={Ne.id}>
                                    <td>{Ne.predecessorId}</td>
                                    <td>→</td>
                                    <td>{Ne.successorId}</td>
                                    <td>
                                      {Ne.type}
                                      {Ne.lagHours ? ` ${Ne.lagHours > 0 ? "+" : ""}${Ne.lagHours} h` : ""}
                                    </td>
                                    <td>
                                      <button
                                        className="link-button"
                                        onClick={() =>
                                          v((Ye) => [
                                            ...Ye,
                                            {
                                              kind: "remove-rel",
                                              pred: Ne.predecessorId,
                                              succ: Ne.successorId,
                                            },
                                          ])
                                        }
                                      >
                                        remove
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </>
                        ) : null;
                      })()}
                  </div>
                </div>
              )}
              {nn === "interfaces" && (
                <div>
                  <div className="btn-row">
                    <label className="inline-label">
                      {"Interfaces between "}
                      <select value={Ca} onChange={(ne) => Ji(ne.target.value)}>
                        {li.map((ne) => (
                          <option key={ne.key} value={ne.key}>
                            {ne.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="engine-line">
                      relationships whose two ends sit in different groups — the hand-offs between parties, systems or
                      areas
                    </span>
                  </div>
                  <table className="qsra-table compact-table">
                    <thead>
                      <tr>
                        <th>From</th>
                        <th>To</th>
                        <th>Links</th>
                        <th>Examples</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Na.map((ne) => (
                        <tr key={`${ne.from}|${ne.to}`}>
                          <td>{ne.from}</td>
                          <td>{ne.to}</td>
                          <td className="num">{ne.count}</td>
                          <td>
                            {ne.rels
                              .slice(0, 4)
                              .map(
                                (Ne) =>
                                  `${Ne.pred} → ${Ne.succ} (${Ne.type}${Ne.lagHours ? (Ne.lagHours > 0 ? " +" : " ") + Ne.lagHours + "h" : ""})`,
                              )
                              .join("; ")}
                            {ne.rels.length > 4 ? " …" : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {c && (
              <div className="error-banner">
                <Icon name="warning" />
                <div>
                  <strong>Problem</strong>
                  <p>{c}</p>
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
export { GraphView };
