import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { setActiveSchedule, updateEvmSession, useActiveSchedule, useEvmSession } from "../app/session.js";
import { parseDateTime } from "../core/xml-and-dates.js";
import { WorkCalendar } from "../engine/cpm.js";
import { readScheduleFile } from "../readers/index.js";
import { NN, computeEvm, mm } from "../evm/metrics.js";
import { Hm, evmTemplate, lx, readEvmPack, readinessGates, resourceHistogram } from "../evm/data-pack.js";
import { Kd, XN, compareRevisions } from "../evm/compare.js";
import { BarChart, EVM_COLOURS, Heatmap, LineChart, Sparkline, Ts, UiIM, dx, kn } from "../ui/charts.jsx";
import { SCurveChart, bu, evmPdf, vu } from "../reports/evm-reports.js";
import { Sh } from "../reports/programme-pdf.js";
import { FileDrop, Icon, downloadFile } from "../ui/shell.jsx";
const pw = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  s0 = "xerbrij.evm.snapshots.v1",
  mw = "xerbrij.evm.actions.v1",
  i0 = "xerbrij.evm.thresholds.v1",
  a0 = {
    spi: 0.9,
    cpi: 0.9,
    spiT: 0.9,
    vacPct: 5,
    tcpi: 1.1,
    finishSlipDays: 10,
    rateRatio: 1.25,
    divergenceDays: 14,
  },
  cM = [
    {
      id: "overview",
      label: "Overview",
    },
    {
      id: "compare",
      label: "Compare programmes",
    },
    {
      id: "progress",
      label: "Progress explorer",
    },
    {
      id: "labour",
      label: "Labour & productivity",
    },
    {
      id: "curves",
      label: "Curves & resources",
    },
    {
      id: "systems",
      label: "Systems & equipment",
    },
    {
      id: "forecast",
      label: "Forecast & recovery",
    },
    {
      id: "changes",
      label: "Changes & history",
    },
    {
      id: "assurance",
      label: "Data & assurance",
    },
    {
      id: "reports",
      label: "Reports",
    },
  ],
  er = (t, e = 2) => (t == null || !Number.isFinite(t) ? "—" : t.toFixed(e)),
  Ir = (t, e = 1) => (t == null || !Number.isFinite(t) ? "—" : `${t.toFixed(e)} %`),
  Ra = (t, e = 0) => (t == null || !Number.isFinite(t) ? "—" : `${t > 0 ? "+" : ""}${Ts(t, e)}`),
  Ul = (t, e = 1, n = 0.9) => (t == null ? "neutral" : t >= e ? "good" : t >= n ? "warn" : "bad"),
  r0 = (t) => !t.summary && t.activityType !== "WBS Summary" && !t.inactive,
  o0 = (t, e) => {
    try {
      const n = localStorage.getItem(t);
      return n ? JSON.parse(n) : e;
    } catch {
      return e;
    }
  },
  Of = (t, e) => {
    try {
      localStorage.setItem(t, JSON.stringify(e));
    } catch {}
  };
function HelpTip({ label: t, children: e }) {
  const [n, i] = React.useState(null),
    o = React.useRef(null),
    r = () => {
      const d = o.current?.getBoundingClientRect();
      if (!d) return;
      const u = Math.min(380, window.innerWidth - 16),
        f = d.left + d.width / 2,
        A = Math.max(8, Math.min(f - u / 2, window.innerWidth - u - 8));
      i({
        top: d.bottom + 8,
        left: A,
        arrow: f - A,
      });
    },
    c = () => i(null);
  return (
    <span className={`info-tip ${n ? "open" : ""}`} onMouseLeave={c}>
      <button
        ref={o}
        type="button"
        className="info-button"
        aria-label={t}
        onClick={() => (n ? c() : r())}
        onMouseEnter={r}
        onFocus={r}
        onBlur={c}
      >
        <Icon name="info" size={13} />
      </button>
      {n &&
        dx.createPortal(
          <span
            className="info-pop"
            role="tooltip"
            style={{
              top: n.top,
              left: n.left,
              width: Math.min(380, window.innerWidth - 16),
            }}
          >
            <i
              className="info-arrow"
              style={{
                left: n.arrow,
              }}
            />
            {e}
          </span>,
          document.body,
        )}
    </span>
  );
}
function KpiTile({ label: t, value: e, note: n, tone: i, onClick: o, title: r }) {
  return (
    <div className={`evm-kpi ${i || ""} ${o ? "pick" : ""}`} onClick={o} title={r}>
      <span>{t}</span>
      <strong>{e}</strong>
      {n && <small>{n}</small>}
    </div>
  );
}
function Aw(t, e) {
  return {
    ...t,
    activities: t.activities.filter((n) => e.has(n.id)),
    relationships: t.relationships.filter((n) => e.has(n.predecessorId) && e.has(n.successorId)),
    assignments: (t.assignments || []).filter((n) => e.has(n.activityId)),
  };
}
function EvmView() {
  const t = useActiveSchedule(),
    e = useEvmSession(),
    n = e.programmes,
    i = e.pack,
    o = e.packFile,
    r = (Q) =>
      updateEvmSession((Ee) => ({
        programmes: Q(Ee.programmes),
      })),
    c = (Q) =>
      updateEvmSession({
        pack: Q,
      }),
    d = (Q) =>
      updateEvmSession({
        packFile: Q,
      }),
    [u, f] = React.useState(""),
    [A, p] = React.useState(""),
    [g, m] = React.useState("overview"),
    [w, v] = React.useState("auto"),
    [y, x] = React.useState("week"),
    [k, j] = React.useState("remaining"),
    [S, N] = React.useState(""),
    [D, T] = React.useState({}),
    [I, M] = React.useState(null),
    [z, U] = React.useState("wbs1"),
    [O, re] = React.useState(() => o0(s0, [])),
    [oe, ie] = React.useState(() => o0(mw, {})),
    [J, P] = React.useState(""),
    [Y, W] = React.useState(4),
    [L, V] = React.useState(""),
    [_, q] = React.useState(""),
    [$, ee] = React.useState({
      overview: true,
      curves: true,
      labour: true,
      progress: true,
      systems: true,
      forecast: true,
      compare: true,
      changes: true,
      assurance: true,
    }),
    [te, G] = React.useState({
      key: "sv",
      dir: 1,
    }),
    [Z, le] = React.useState(() => ({
      ...a0,
      ...o0(i0, {}),
    })),
    ye = (Q, Ee) => {
      const Xe = {
        ...Z,
        [Q]: Ee,
      };
      (le(Xe), Of(i0, Xe));
    },
    [ae, we] = React.useState(null),
    xe = React.useRef(null),
    Je = React.useMemo(
      () => n.find((Q) => Q.role === "current") || n.find((Q) => Q.role === "previous") || n[n.length - 1] || null,
      [n],
    ),
    $e = React.useMemo(() => n.find((Q) => Q.role === "baseline") || null, [n]),
    X = Je?.schedule || null,
    He = React.useMemo(() => (i && X ? lx(i, X) : null), [i, X]),
    tt = React.useMemo(() => (i && X ? resourceHistogram(i, X) : null), [i, X]),
    je = React.useMemo(() => {
      if (S) {
        const Q = Date.parse(S + "T17:00:00Z");
        if (Number.isFinite(Q)) return Q;
      }
    }, [S]),
    Ae = React.useMemo(() => {
      if (w !== "auto") return w;
      if (!X) return "duration";
      const Q =
          (He?.budgets || []).some((Xe) => Xe.budgetHours != null) ||
          (X.assignments || []).some((Xe) => Xe.plannedHours > 0),
        Ee =
          (He?.budgets || []).some((Xe) => Xe.budgetCost != null) ||
          (X.assignments || []).some((Xe) => Xe.plannedCost > 0);
      return Q ? "hours" : Ee ? "cost" : "duration";
    }, [w, X, He]),
    Ie = React.useMemo(
      () =>
        X
          ? computeEvm(X, {
              basis: Ae,
              period: y,
              etcMethod: k,
              reportingDate: je,
              baseline: $e?.schedule || null,
              budgets: He?.budgets || [],
              ledger: He?.ledger || [],
            })
          : null,
      [X, Ae, y, k, je, $e, He],
    ),
    de = React.useMemo(() => (X ? X.activities.filter(r0) : []), [X]),
    ze = React.useMemo(() => new Map((X?.wbs || []).map((Q) => [Q.id, Q.name])), [X]),
    Pe = React.useMemo(() => new Map((X?.wbs || []).map((Q) => [Q.id, Q.parentId])), [X]),
    ge = React.useMemo(() => {
      const Q = (X?.wbs || []).filter((Ee) => !Ee.parentId || !Pe.has(Ee.parentId));
      return Q.length === 1 ? Q[0].id : null;
    }, [X, Pe]),
    nt = (Q, Ee) => {
      const Xe = [];
      let Lt = Q;
      for (; Lt;) (Xe.unshift(Lt), (Lt = Pe.get(Lt) || null));
      const Nn = Xe.filter((hs) => hs !== ge && !X?.wbs.find((ei) => ei.id === hs)?.isProjectNode);
      return Nn[Math.min(Ee - 1, Nn.length - 1)] || Xe[Xe.length - 1] || "";
    },
    $t = (Q, Ee) => {
      if (Ee === "wbs1") return ze.get(nt(Q.wbsId, 1)) || "Unassigned";
      if (Ee === "wbs2") return ze.get(nt(Q.wbsId, 2)) || "Unassigned";
      if (Ee === "status") {
        const Xe = Ie?.activities.find((Lt) => Lt.id === Q.id);
        return Xe ? ["Not started", "In progress", "Complete"][Xe.status] : "—";
      }
      if (Ee === "calendar") return X?.calendars.find((Xe) => Xe.id === Q.calendarId)?.name || Q.calendarId;
      if (Ee === "resource") {
        const Xe = (X?.assignments || [])
          .filter((Lt) => Lt.activityId === Q.id)
          .map((Lt) => X?.resources.find((Nn) => Nn.id === Lt.resourceId)?.name || Lt.resourceId);
        return Xe.length ? (Xe.length > 1 ? `${Xe[0]} +${Xe.length - 1}` : Xe[0]) : "Unassigned";
      }
      return Ee.startsWith("pack:")
        ? He?.classification.get(Q.id)?.[Ee.slice(5)] || "Unassigned"
        : Ee.startsWith("code:")
          ? Q.codes?.[Ee.slice(5)] || "Unassigned"
          : "—";
    },
    Et = React.useMemo(() => {
      const Q = [
        {
          id: "wbs1",
          label: "WBS level 1",
        },
        {
          id: "wbs2",
          label: "WBS level 2",
        },
        {
          id: "status",
          label: "Status",
        },
        {
          id: "calendar",
          label: "Calendar",
        },
      ];
      (X?.assignments || []).length &&
        Q.push({
          id: "resource",
          label: "Resource",
        });
      const Ee = new Set();
      for (const Lt of He?.classification.values() || []) for (const Nn of Object.keys(Lt)) Ee.add(Nn);
      for (const Lt of Ee)
        Q.push({
          id: `pack:${Lt}`,
          label: `${Lt[0].toUpperCase()}${Lt.slice(1)} (data pack)`,
        });
      const Xe = new Set();
      for (const Lt of de) for (const Nn of Object.keys(Lt.codes || {})) /^MPX\./.test(Nn) || Xe.add(Nn);
      for (const Lt of [...Xe].slice(0, 12))
        Q.push({
          id: `code:${Lt}`,
          label: `${Lt} (code)`,
        });
      return Q;
    }, [X, He, de]),
    Gt = React.useMemo(() => {
      if (!X) return new Set();
      let Q = de;
      if (D.ids) {
        const Ee = new Set(D.ids);
        Q = Q.filter((Xe) => Ee.has(Xe.id));
      }
      if (D.wbsId) {
        const Ee = new Set(),
          Xe = [D.wbsId];
        for (; Xe.length;) {
          const Lt = Xe.pop();
          Ee.add(Lt);
          for (const Nn of X.wbs) Nn.parentId === Lt && Xe.push(Nn.id);
        }
        Q = Q.filter((Lt) => Ee.has(Lt.wbsId));
      }
      if ((D.dim && D.value != null && (Q = Q.filter((Ee) => $t(Ee, D.dim) === D.value)), D.status != null)) {
        const Ee = new Map((Ie?.activities || []).map((Xe) => [Xe.id, Xe.status]));
        Q = Q.filter((Xe) => Ee.get(Xe.id) === D.status);
      }
      if (D.search) {
        const Ee = D.search.toLowerCase();
        Q = Q.filter((Xe) => Xe.id.toLowerCase().includes(Ee) || Xe.name.toLowerCase().includes(Ee));
      }
      return new Set(Q.map((Ee) => Ee.id));
    }, [X, de, D, Ie]),
    De = !!(D.ids || D.wbsId || D.dim || D.status != null || D.search),
    Ge = React.useMemo(
      () =>
        !X || !Ie
          ? null
          : De
            ? computeEvm(Aw(X, Gt), {
                basis: Ae,
                period: y,
                etcMethod: k,
                reportingDate: Ie.metrics.reportingDate,
                baseline: $e?.schedule || null,
                budgets: He?.budgets || [],
                ledger: He?.ledger || [],
              })
            : Ie,
      [X, Ie, De, Gt, Ae, y, k, $e, He],
    ),
    Pt = Ge?.activities || [];
  React.useEffect(() => {
    if (!X) return;
    new Set(de.map((Ee) => $t(Ee, "wbs1"))).size <= 1 && z === "wbs1" && U("wbs2");
  }, [X]);
  const yt = React.useMemo(
      () =>
        Ge && X
          ? NN(Pt, (Q) => {
              const Ee = X.activities.find((Xe) => Xe.id === Q.id);
              return Ee ? $t(Ee, z) : "—";
            })
          : [],
      [Ge, Pt, z, X],
    ),
    Te = React.useMemo(
      () => (i && i.systems.length ? readinessGates(i.systems, X, Ie?.metrics.reportingDate || Date.now()) : null),
      [i, X, Ie],
    ),
    at = React.useMemo(() => {
      const Q = new Map();
      return (Ee, Xe) => {
        const Lt =
            Ee.calendars.find((ei) => ei.id === Xe) || Ee.calendars.find((ei) => ei.isDefault) || Ee.calendars[0],
          Nn = Lt?.id || "d";
        let hs = Q.get(Nn);
        return (
          hs ||
            ((hs = new WorkCalendar(Lt, parseDateTime(Ee.plannedStart || Ee.activities[0]?.start || "") || Date.now())),
            Q.set(Nn, hs)),
          hs
        );
      };
    }, []);
  React.useEffect(() => {
    if (!n.length) return;
    const Q = (Lt) => n.some((Nn) => Nn.key === Lt);
    if (Q(L) && Q(_) && L !== _) return;
    const Ee = n.find((Lt) => Lt.role === "baseline" || Lt.role === "previous") || n[0],
      Xe = n.find((Lt) => Lt.key !== Ee.key && Lt.role === "current") || n.find((Lt) => Lt.key !== Ee.key) || Ee;
    (V(Ee.key), q(Xe.key));
  }, [n, L, _]);
  const qe = React.useMemo(() => {
      const Q = n.find((Xe) => Xe.key === L),
        Ee = n.find((Xe) => Xe.key === _);
      return Q && Ee && Q.key !== Ee.key ? compareRevisions(Q, Ee) : null;
    }, [n, L, _]),
    St = React.useMemo(() => (n.length >= 2 ? XN(n) : []), [n]),
    vt = async (Q, Ee) => {
      p("");
      for (const Xe of Q) {
        if (n.length >= 4) {
          p("A programme set holds up to four programmes. Remove one to add another.");
          break;
        }
        if (/\.(xlsx|xlsm)$/i.test(Xe.name)) {
          await Qe(Xe);
          continue;
        }
        f(`Reading ${Xe.name}…`);
        try {
          const Lt = await readScheduleFile(Xe);
          if (!Lt.schedule) {
            p(Lt.label || `Could not read ${Xe.name}`);
            continue;
          }
          setActiveSchedule(Xe, Lt);
          const Nn = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          r((hs) => {
            const ei =
              Ee ||
              (hs.length === 0
                ? "current"
                : hs.some((Ne) => Ne.role === "current")
                  ? hs.some((Ne) => Ne.role === "baseline")
                    ? "previous"
                    : "baseline"
                  : "current");
            return [
              ...hs.map((Ne) =>
                Ne.role === ei && ei === "current"
                  ? {
                      ...Ne,
                      role: "previous",
                    }
                  : Ne,
              ),
              {
                key: Nn,
                role: ei,
                name: Xe.name,
                schedule: Lt.schedule,
                file: Xe,
                analysis: Lt,
              },
            ];
          });
        } catch (Lt) {
          p(`${Xe.name}: ${Lt.message}`);
        } finally {
          f("");
        }
      }
    },
    nn = () => {
      if (!t) return;
      const Q = `${Date.now()}-s`;
      r((Ee) => [
        ...Ee,
        {
          key: Q,
          role: Ee.length ? "previous" : "current",
          name: t.file.name,
          schedule: t.analysis.schedule,
          file: t.file,
          analysis: t.analysis,
        },
      ]);
    },
    Qe = async (Q) => {
      (f(`Reading ${Q.name}…`), d(Q));
      try {
        const Ee = await readEvmPack(Q);
        (c(Ee), Ee.errors.length && p(Ee.errors.join(" ")));
      } catch (Ee) {
        p(`${Q.name}: ${Ee.message}`);
      } finally {
        f("");
      }
    },
    Nt = (Q, Ee) =>
      r((Xe) =>
        Xe.map((Lt) =>
          Lt.key === Q
            ? {
                ...Lt,
                role: Ee,
              }
            : Lt.role === Ee && (Ee === "current" || Ee === "baseline")
              ? {
                  ...Lt,
                  role: "previous",
                }
              : Lt,
        ),
      ),
    Mt = (Q) => r((Ee) => Ee.filter((Xe) => Xe.key !== Q)),
    xt = () => downloadFile(evmTemplate(X), `evm-data-pack${X ? `-${X.projectId || "project"}` : ""}.xlsx`, pw),
    ht = () => (Je?.file.name || "programme").replace(/\.[^.]+$/, ""),
    Kt = () => {
      const Q = [];
      return (
        D.wbsId &&
          Q.push({
            label: `WBS: ${ze.get(D.wbsId) || D.wbsId}`,
            clear: () =>
              T((Ee) => ({
                ...Ee,
                wbsId: undefined,
              })),
          }),
        D.dim &&
          Q.push({
            label: `${Et.find((Ee) => Ee.id === D.dim)?.label || D.dim}: ${D.value}`,
            clear: () =>
              T((Ee) => ({
                ...Ee,
                dim: undefined,
                value: undefined,
              })),
          }),
        D.status != null &&
          Q.push({
            label: ["Not started", "In progress", "Complete"][D.status],
            clear: () =>
              T((Ee) => ({
                ...Ee,
                status: undefined,
              })),
          }),
        D.search &&
          Q.push({
            label: `"${D.search}"`,
            clear: () =>
              T((Ee) => ({
                ...Ee,
                search: undefined,
              })),
          }),
        D.ids &&
          Q.push({
            label: D.label || `${D.ids.length} activities`,
            clear: () =>
              T((Ee) => ({
                ...Ee,
                ids: undefined,
                label: undefined,
              })),
          }),
        Q
      );
    },
    Dn = (Q, Ee) => {
      (T((Xe) => ({
        ...Xe,
        dim: Q,
        value: Ee,
      })),
        m("progress"));
    },
    pn = () => {
      if (!Ie || !X) return;
      const Q = Ie.metrics,
        Ee = {
          id: `${Date.now()}`,
          at: Date.now(),
          projectId: X.projectId,
          name: `${kn(Q.reportingDate)} · ${Ae}`,
          basis: Ae,
          reportingDate: Q.reportingDate,
          bac: Q.bac,
          pv: Q.pv,
          ev: Q.ev,
          ac: Q.ac,
          spi: Q.spi,
          cpi: Q.cpi,
          pctEarned: Q.pctEarned,
          eac: Q.eac,
          spiT: Q.spiT,
          forecastFinish: Q.forecastFinish,
          sourceName: Je?.file.name || "",
        },
        Xe = [...O, Ee].slice(-60);
      (re(Xe), Of(s0, Xe));
    },
    In = (Q) => {
      const Ee = O.filter((Xe) => Xe.id !== Q);
      (re(Ee), Of(s0, Ee));
    },
    Fe = (Q, Ee) => {
      const Xe = {
        ...oe,
        [Q]: {
          owner: "",
          action: "",
          due: "",
          status: "open",
          ...(oe[Q] || {}),
          ...Ee,
        },
      };
      (ie(Xe), Of(mw, Xe));
    },
    kt = Ge?.metrics.unit || "h",
    on = Ae === "cost" ? kt : Ae === "hours" ? "h" : "dh",
    ln = (Q, Ee = 0) =>
      Q == null || !Number.isFinite(Q) ? "—" : Ae === "cost" ? `${Ts(Q, Ee)}${" " + kt}` : `${Ts(Q, Ee)} ${on}`,
    os = () => {
      !Ie ||
        !X ||
        downloadFile(
          SCurveChart({
            schedule: X,
            evm: Ie,
            filtered: De ? Ge : null,
            rollups: yt,
            dimLabel: Et.find((Q) => Q.id === z)?.label || z,
            pack: He,
            recon: tt,
            readiness: Te,
            compare: qe,
            trend: St,
            snapshots: O.filter((Q) => Q.projectId === X.projectId),
            sourceName: Je?.file.name || "",
            preparedBy: preparedByText(),
            basis: Ae,
          }),
          `${ht()}-evm-workbook.xlsx`,
          pw,
        );
    },
    Sn = () => {
      if (!(!Ie || !X))
        try {
          downloadFile(
            evmPdf({
              schedule: X,
              evm: Ie,
              filtered: De ? Ge : null,
              filterLabel: Kt()
                .map((Q) => Q.label)
                .join(" · "),
              rollups: yt,
              dimLabel: Et.find((Q) => Q.id === z)?.label || z,
              pack: He,
              recon: tt,
              readiness: Te,
              compare: qe,
              trend: St,
              snapshots: O.filter((Q) => Q.projectId === X.projectId),
              sourceName: Je?.file.name || "",
              preparedBy: preparedByText(),
              basis: Ae,
              sections: $,
              required: J ? mm(Ie, Date.parse(J + "T17:00:00Z"), Y) : null,
            }),
            `${ht()}-evm-report.pdf`,
            "application/pdf",
          );
        } catch (Q) {
          p(`PDF export failed: ${Q.message}`);
        }
    },
    bn = () => {
      if (!Ge) return;
      const Q = [
        "period,pv_cum,ev_cum,ac_cum,eac_cum,early_cum,late_cum,pv_period,ev_period,ac_period",
        ...Ge.series.map((Ee) =>
          [Ee.label, Ee.pv, Ee.ev, Ee.ac, Ee.eac, Ee.early, Ee.late, Ee.pvP, Ee.evP, Ee.acP]
            .map((Xe) => (typeof Xe == "number" ? Math.round(Xe * 100) / 100 : Xe))
            .join(","),
        ),
      ];
      downloadFile(
        new TextEncoder().encode(
          Q.join(`
`),
        ),
        `${ht()}-evm-series.csv`,
        "text/csv",
      );
    },
    Gn = () => {
      if (!Ge) return;
      const Q = [
        "activity_id,name,wbs,status,rule,bac,pv,ev,ac,earned_pct,planned_start,planned_finish,start,finish,actual_start,actual_finish,pv_spread,ev_spread,ac_spread,notes",
        ...Pt.map((Ee) =>
          [
            Ee.id,
            `"${Ee.name.replace(/"/g, '""')}"`,
            `"${(ze.get(Ee.wbsId) || "").replace(/"/g, '""')}"`,
            ["not started", "in progress", "complete"][Ee.status],
            Ee.rule,
            Ee.bac ?? "",
            Math.round(Ee.pv * 100) / 100,
            Math.round(Ee.ev * 100) / 100,
            Ee.ac ?? "",
            Ee.earnedPct == null ? "" : Math.round(Ee.earnedPct * 10) / 10,
            Sh(Ee.plannedStart),
            Sh(Ee.plannedFinish),
            Sh(Ee.start),
            Sh(Ee.finish),
            Sh(Ee.actualStart),
            Sh(Ee.actualFinish),
            Ee.pvSpread,
            Ee.evSpread,
            Ee.acSpread,
            `"${Ee.notes.join("; ")}"`,
          ].join(","),
        ),
      ];
      downloadFile(
        new TextEncoder().encode(
          Q.join(`
`),
        ),
        `${ht()}-evm-activities.csv`,
        "text/csv",
      );
    };
  if (!X || !Ie)
    return (
      <div className="view-shell">
        <p className="view-intro">
          Earned value, labour productivity, S-curves, systems readiness and forecasts from the programme itself — plus
          an optional Excel data pack for budgets, timesheets, quantities and gates. Everything stays on this device.
        </p>
        <section className="workspace-card landing-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">{"EVM & LABOUR"}</span>
              <h2>Load a programme</h2>
            </div>
            <button className="button secondary small" onClick={xt}>
              <Icon name="download" size={15} />
              EVM data pack template (Excel)
            </button>
          </div>
          {t && (
            <div className="use-loaded">
              <Icon name="file" size={16} />
              <div>
                <b>{t.file.name}</b>
                <small>
                  {t.analysis.schedule?.activities.filter(r0).length}
                  {" activities · loaded in another tab"}
                </small>
              </div>
              <button className="button small" onClick={nn}>
                Use this programme
              </button>
            </div>
          )}
          <FileDrop
            onFiles={(Q) => vt(Q)}
            multiple
            title="Drop the programme (and optionally a baseline, a previous update, or the filled data pack)"
            hint="MPP, XER, P6 XML, MSP XML/MPX, GAN, JSON or CSV — up to four programmes; Excel/CSV data packs are recognised automatically"
          />
          <p className="landing-note">
            {
              "Without a data pack the analysis is duration-weighted (every activity weighted by its original duration). Add budgets to switch to labour hours or cost. "
            }
            {u && <em>{u}</em>}
          </p>
          {A && (
            <div className="error-banner">
              <Icon name="warning" />
              <div>
                <strong>Problem</strong>
                <p>{A}</p>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  const Oe = Ge.metrics,
    rs = Ie.metrics,
    Kn = Oe.evRecordedShare < 0.5 && Oe.ev > 0,
    Ss = Oe.acRecordedShare < 0.5 && (Oe.ac || 0) > 0,
    Wn = [
      {
        key: "pv",
        label: "Planned value (PV)",
        color: EVM_COLOURS.pv,
        points: Ge.series.map((Q) => ({
          x: Q.t,
          y: Q.pv,
        })),
      },
      {
        key: "ev",
        label: `Earned value (EV)${Kn ? " — reconstructed history" : Oe.evRecordedShare < 1 && Oe.ev > 0 ? " — partly reconstructed" : ""}`,
        color: EVM_COLOURS.ev,
        dashed: Kn,
        points: Ge.series
          .filter((Q) => Q.hasEv)
          .map((Q) => ({
            x: Q.t,
            y: Q.ev,
          })),
      },
      ...(Ge.series.some((Q) => Q.hasAc)
        ? [
            {
              key: "ac",
              label: `${Ae === "duration" ? "Elapsed (duration basis)" : "Actual (AC)"}${Ss ? " — reconstructed history" : ""}`,
              color: EVM_COLOURS.ac,
              dashed: Ss,
              points: Ge.series
                .filter((Q) => Q.hasAc)
                .map((Q) => ({
                  x: Q.t,
                  y: Q.ac,
                })),
            },
          ]
        : []),
      ...(Oe.eac != null
        ? [
            {
              key: "eac",
              label: "Forecast (EAC)",
              color: EVM_COLOURS.eac,
              dashed: true,
              points: Ge.series
                .filter((Q) => Q.t >= Oe.reportingDate - 7 * 864e5)
                .map((Q) => ({
                  x: Q.t,
                  y: Q.eac,
                })),
            },
          ]
        : []),
    ],
    ia = {
      upper: Ge.series.map((Q) => ({
        x: Q.t,
        y: Q.early,
      })),
      lower: Ge.series.map((Q) => ({
        x: Q.t,
        y: Q.late,
      })),
      color: EVM_COLOURS.early,
      label: "Early–late envelope (current dates)",
    },
    rn = [
      {
        x: Oe.reportingDate,
        label: "Reporting date",
      },
      ...(Oe.es != null
        ? [
            {
              x: Oe.es,
              label: "Earned schedule",
              color: EVM_COLOURS.ev,
            },
          ]
        : []),
    ],
    ls =
      Ge.series.length > 40 ||
      (Ge.series.length > 1 && Ge.series[Ge.series.length - 1].t - Ge.series[0].t > 300 * 864e5),
    $n = Ge.series.map((Q) => vu(Q.label, y, ls)),
    sn = i
      ? `${i.fileName}: ${[i.budgets.length ? `${i.budgets.length} budgets` : "", i.ledger.length ? `${i.ledger.length} ledger records` : "", i.systems.length ? `${i.systems.length} systems` : "", i.changes.length ? `${i.changes.length} changes` : "", i.resourcePlan.length ? `${i.resourcePlan.length} resource rows` : ""].filter(Boolean).join(" · ") || "no data recognised"}`
      : "",
    Si = (Q) => {
      const Ee = te.key,
        Xe = (Lt) =>
          Ee === "id"
            ? Lt.id
            : Ee === "name"
              ? Lt.name
              : Ee === "bac"
                ? (Lt.bac ?? -1)
                : Ee === "pv"
                  ? Lt.pv
                  : Ee === "ev"
                    ? Lt.ev
                    : Ee === "ac"
                      ? (Lt.ac ?? -1)
                      : Ee === "sv"
                        ? Lt.ev - Lt.pv
                        : Ee === "pct"
                          ? (Lt.earnedPct ?? -1)
                          : Ee === "sched"
                            ? Ti(Lt.id)?.percentComplete || 0
                            : Ee === "finish"
                              ? Lt.finish
                              : Ee === "status"
                                ? Lt.status
                                : Lt.id;
      return [...Q].sort((Lt, Nn) => {
        const hs = Xe(Lt),
          ei = Xe(Nn);
        return (hs < ei ? -1 : hs > ei ? 1 : 0) * te.dir;
      });
    },
    Bs = (Q, Ee, Xe) => (
      <th
        onClick={() =>
          G((Lt) => ({
            key: Q,
            dir: Lt.key === Q && Lt.dir === 1 ? -1 : 1,
          }))
        }
        className={te.key === Q ? "sorted" : ""}
        title={Xe}
      >
        {Ee}
        {te.key === Q ? (te.dir === 1 ? " ▲" : " ▼") : ""}
      </th>
    ),
    Ti = (Q) => X.activities.find((Ee) => Ee.id === Q),
    Bi = Ge.exceptions,
    aa = Pt.filter((Q) => Q.status !== 2 && Number.isFinite(Q.plannedFinish) && Q.plannedFinish < Oe.reportingDate),
    cn = Pt.filter((Q) => Q.status === 1 && Q.ac != null && Q.ac > 0 && (Q.earnedPct || 0) < 5),
    ki = Oe.ieacT != null ? Oe.plannedFinish - Oe.plannedDuration * 864e5 + Oe.ieacT * 864e5 : null,
    Ps = ki != null && Oe.forecastFinish != null ? Math.round((ki - Oe.forecastFinish) / 864e5) : null,
    ya = mm(Ge, J ? Date.parse(J + "T17:00:00Z") : Oe.plannedFinish, Y),
    us = [];
  (Oe.spi != null &&
    Oe.spi < Z.spi &&
    us.push({
      key: "spi",
      level: Oe.spi < Z.spi - 0.1 ? "bad" : "warn",
      text: `Schedule performance SPI ${Oe.spi.toFixed(2)} is below ${Z.spi.toFixed(2)} (SV ${Ra(Oe.sv)} ${on})`,
      rule: `SPI < ${Z.spi.toFixed(2)}`,
      go: "progress",
    }),
    Oe.cpi != null &&
      Oe.cpi < Z.cpi &&
      us.push({
        key: "cpi",
        level: Oe.cpi < Z.cpi - 0.1 ? "bad" : "warn",
        text: `${Ae === "duration" ? "Duration performance DPI" : "Cost performance CPI"} ${Oe.cpi.toFixed(2)} is below ${Z.cpi.toFixed(2)}`,
        rule: `${Ae === "duration" ? "DPI" : "CPI"} < ${Z.cpi.toFixed(2)}`,
        go: "labour",
      }),
    Oe.spiT != null &&
      Oe.spiT < Z.spiT &&
      us.push({
        key: "spit",
        level: "warn",
        text: `Earned schedule SPI(t) ${Oe.spiT.toFixed(2)} — ${Math.abs(Oe.svT || 0).toFixed(0)} days behind the planned value curve`,
        rule: `SPI(t) < ${Z.spiT.toFixed(2)}`,
        go: "forecast",
      }),
    Oe.vac != null &&
      Oe.bac > 0 &&
      -Oe.vac > (Z.vacPct / 100) * Oe.bac &&
      us.push({
        key: "vac",
        level: "bad",
        text: `Forecast overrun VAC ${Ra(Oe.vac)} ${on} (${((-100 * Oe.vac) / Oe.bac).toFixed(1)} % of BAC)`,
        rule: `−VAC > ${Z.vacPct} % of BAC`,
        go: "forecast",
      }),
    Oe.tcpiBac != null &&
      Oe.tcpiBac > Z.tcpi &&
      us.push({
        key: "tcpi",
        level: "warn",
        text: `TCPI ${Oe.tcpiBac.toFixed(2)}: the remaining work needs ${((Oe.tcpiBac - 1) * 100).toFixed(0)} % better performance than budget to finish on BAC`,
        rule: `TCPI > ${Z.tcpi.toFixed(2)}`,
        go: "forecast",
      }),
    Oe.forecastFinish != null &&
      Oe.plannedFinish &&
      (Oe.forecastFinish - Oe.plannedFinish) / 864e5 > Z.finishSlipDays &&
      us.push({
        key: "finish",
        level: "bad",
        text: `Programme finish ${kn(Oe.forecastFinish)} is ${Math.round((Oe.forecastFinish - Oe.plannedFinish) / 864e5)} d after the planned ${kn(Oe.plannedFinish)}`,
        rule: `finish slip > ${Z.finishSlipDays} d`,
        go: "forecast",
      }),
    Ps != null &&
      Math.abs(Ps) > Z.divergenceDays &&
      us.push({
        key: "div",
        level: "warn",
        text: `Earned-schedule forecast ${kn(ki)} and the programme's CPM finish ${kn(Oe.forecastFinish)} differ by ${Math.abs(Ps)} d — different methods, both shown in Forecast`,
        rule: `|ES forecast − CPM finish| > ${Z.divergenceDays} d`,
        go: "forecast",
      }),
    ya.ratio != null &&
      ya.ratio > Z.rateRatio &&
      us.push({
        key: "rate",
        level: ya.ratio > 2 ? "bad" : "warn",
        text: `Required rate is ${ya.ratio.toFixed(2)}× the ${Kn ? "estimated" : "demonstrated"} rate of the last ${Y} weeks`,
        rule: `required ÷ demonstrated > ${Z.rateRatio.toFixed(2)}`,
        go: "labour",
      }));
  const xr = Bi,
    Qa = {
      bac: {
        title: "Budget at completion",
        formula: `Σ budget per activity in the ${Ae} basis`,
        inputs: [
          `${Oe.covered} of ${Oe.total} activities carry a budget (${Ir(100 * Oe.coverage, 0)})`,
          Ae === "duration"
            ? "budget = original duration in hours (duration-weighted, not labour or cost)"
            : Ae === "hours"
              ? "budget hours from the data pack, else resource assignment hours"
              : "budget cost from the data pack, else assignment cost",
          `${Oe.total - Oe.covered} activities without a budget are excluded, never counted as zero`,
        ],
        notes: ["Change the basis in the header to see cost, hours or duration weighting."],
      },
      pv: {
        title: "Planned value",
        formula:
          "Σ BAC × working hours from planned start to min(reporting date, planned finish) ÷ planned working hours, per activity calendar",
        inputs: [
          `planned dates: ${Oe.pvSource}`,
          `reporting date ${kn(Oe.reportingDate)}${S ? " (overridden on screen)" : ""}`,
          `${Ie.coverage.baselineDated} activities have baseline dates`,
        ],
        notes: [
          Oe.pvSource.includes("current")
            ? "No baseline: PV follows current dates, so schedule variance only measures slippage inside this update."
            : "PV is measured against the baseline programme.",
        ],
      },
      ev: {
        title: "Earned value",
        formula: "Σ BAC × earned % (earning rule per activity; default the programme's % complete)",
        inputs: [
          `earning rules: ${[...new Set(Pt.map((Q) => Q.rule))].join(", ")}`,
          `history: ${Oe.evSource}`,
          `${Math.round(100 * Oe.evRecordedShare)} % of EV to date comes from recorded period data`,
        ],
        notes: Kn
          ? [
              "Most of the EV history is reconstructed from actual dates (uniform over working time); import a period ledger for recorded accomplishment.",
            ]
          : [],
      },
      ac: {
        title: Ae === "duration" ? "Elapsed duration" : "Actual",
        formula:
          Ae === "duration"
            ? "Σ working hours elapsed since actual start (to actual finish or the reporting date)"
            : `Σ recorded actual ${Ae === "cost" ? "cost" : "hours"} — period ledger first, then data-pack actuals, then assignment actuals`,
        inputs: [`source: ${Oe.acSource}`, `${Math.round(100 * Oe.acRecordedShare)} % from recorded period data`],
        notes: Oe.ac == null ? ["No actuals recorded: AC, CPI, EAC and TCPI are unavailable, not zero."] : [],
      },
      spi: {
        title: "Schedule performance index",
        formula: "SPI = EV ÷ PV (from totals, never averaged)",
        inputs: [`EV ${ln(Oe.ev)} ÷ PV ${ln(Oe.pv)}`, `alert when SPI < ${Z.spi.toFixed(2)}`],
        notes: ["SPI tends to 1.0 as the programme completes; SPI(t) is the time-based view."],
      },
      cpi: {
        title: Ae === "duration" ? "Duration performance index" : "Cost performance index",
        formula: Ae === "duration" ? "DPI = earned duration ÷ elapsed duration" : "CPI = EV ÷ AC",
        inputs: [
          `EV ${ln(Oe.ev)} ÷ ${Ae === "duration" ? "elapsed" : "AC"} ${ln(Oe.ac)}`,
          `alert when < ${Z.cpi.toFixed(2)}`,
        ],
        notes: [],
      },
      spit: {
        title: "Earned schedule",
        formula: "ES = instant at which the PV curve reaches today's EV; SPI(t) = ES ÷ AT",
        inputs: [
          `ES ${Oe.es != null ? kn(Oe.es - 1) : "—"} · AT ${Oe.at.toFixed(1)} d from ${kn(Oe.plannedFinish - Oe.plannedDuration * 864e5)}`,
          `SV(t) ${Oe.svT == null ? "—" : Oe.svT.toFixed(1) + " d"}`,
        ],
        notes: ["Computed on the exact calendar PV curve by bisection."],
      },
      eac: {
        title: "Estimate at completion",
        formula: `EAC = AC + ETC · ETC = ${k === "remaining" ? "BAC − EV" : k === "cpi" ? "(BAC − EV) ÷ CPI" : "(BAC − EV) ÷ (CPI × SPI)"}`,
        inputs: [`AC ${ln(Oe.ac)} + ETC ${ln(Oe.etc)}`, `VAC = BAC − EAC = ${Ra(Oe.vac)}`],
        notes: ["Other methods are tabled in Forecast & recovery."],
      },
      tcpi: {
        title: "To-complete performance index",
        formula: "TCPI = (BAC − EV) ÷ (BAC − AC)",
        inputs: [`(${ln(Oe.bac)} − ${ln(Oe.ev)}) ÷ (${ln(Oe.bac)} − ${ln(Oe.ac)})`],
        notes: Oe.tcpiBac == null ? ["Unavailable when AC exceeds BAC or no actuals are recorded."] : [],
      },
      finish: {
        title: "Forecast finish",
        formula:
          "latest current finish of the open activities, as stored in the programme (CPM dates in the file, not recalculated here)",
        inputs: [
          `CPM finish ${kn(Oe.forecastFinish)} · planned ${kn(Oe.plannedFinish)}`,
          ki ? `earned-schedule forecast ${kn(ki)} (IEAC(t) = PD ÷ SPI(t))` : "earned-schedule forecast needs EV > 0",
        ],
        notes:
          Ps != null && Math.abs(Ps) > Z.divergenceDays
            ? [
                `The two methods differ by ${Math.abs(Ps)} d: CPM follows the remaining logic as planned, ES assumes performance continues as measured.`,
              ]
            : [],
      },
      complete: {
        title: "Progress",
        formula: "duration-weighted % complete = Σ duration × % complete ÷ Σ duration",
        inputs: [
          `${Oe.countComplete} complete · ${Oe.countInProgress} in progress · ${Oe.countNotStarted} not started`,
        ],
        notes: ["Independent of budgets: every activity counts by its original duration."],
      },
    };
  Ge.series.filter((Ee) => Ee.t <= Oe.reportingDate).slice(-40);
  const oo = (
      <nav className="evm-nav" aria-label="EVM sections">
        {cM.map((Q) => (
          <button key={Q.id} type="button" className={g === Q.id ? "active" : ""} onClick={() => m(Q.id)}>
            {Q.label}
            {Q.id === "assurance" && (Bi.length || tt?.warnings.length) ? (
              <em>{Bi.length + (tt?.warnings.length || 0)}</em>
            ) : null}
          </button>
        ))}
      </nav>
    ),
    Jr = (
      <div className="evm-head">
        <div className="evm-head-main">
          <div>
            <span className="step-kicker">PROGRAMME SET</span>
            <h2>{X.projectName || X.projectId}</h2>
            <small>
              {Je?.file.name}
              {" · "}
              {de.length}
              {" activities · reporting date "}
              {kn(rs.reportingDate)}
              {$e ? ` · baseline ${$e.file.name}` : ""}
              {i ? ` · ${sn}` : " · no data pack"}
            </small>
          </div>
          <div className="evm-head-controls">
            <label className="inline-label">
              Basis
              <select className="small-select" value={w} onChange={(Q) => v(Q.target.value)}>
                <option value="auto">Auto ({Ae})</option>
                <option value="hours">Labour hours</option>
                <option value="cost">Cost</option>
                <option value="duration">Duration-weighted</option>
              </select>
            </label>
            <label className="inline-label">
              Period
              <select className="small-select" value={y} onChange={(Q) => x(Q.target.value)}>
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
            <label className="inline-label">
              Reporting date
              <input
                type="date"
                className="small-select"
                value={S || new Date(rs.reportingDate).toISOString().slice(0, 10)}
                onChange={(Q) => N(Q.target.value)}
              />
            </label>
            <HelpTip label="What the basis means">
              <b>Labour hours</b>BAC per activity = budget hours (data pack) or assignment hours. The usual basis for
              site productivity.<b>Cost</b>BAC = budget cost or assignment cost.<b>Duration-weighted</b>No budgets
              needed: each activity is weighted by its original duration and "actual" is the working time elapsed since
              its actual start. It measures schedule accomplishment and duration overrun, never money or labour.
              <b>Missing is not zero</b>Activities without a budget in the chosen basis are excluded and counted in
              coverage.
            </HelpTip>
          </div>
        </div>
        {Kt().length > 0 && (
          <div className="chip-row">
            <span className="crumb">Filter</span>
            {Kt().map((Q, Ee) => (
              <button key={Ee} type="button" className="chip" onClick={Q.clear}>
                {Q.label}
                {" ✕"}
              </button>
            ))}
            <button type="button" className="link-button" onClick={() => T({})}>
              Clear all
            </button>
            <span className="crumb">
              {Pt.length}
              {" of "}
              {de.length}
              {" activities"}
            </span>
          </div>
        )}
        {u && <p className="engine-line">{u}</p>}
        {A && (
          <div className="error-banner">
            <Icon name="warning" />
            <div>
              <strong>Problem</strong>
              <p>{A}</p>
            </div>
            <button className="link-button" onClick={() => p("")}>
              dismiss
            </button>
          </div>
        )}
      </div>
    ),
    Br = (
      <p className="coverage-line">
        <b>
          {Ae === "cost" ? "Cost" : Ae === "hours" ? "Hours" : "Duration"}
          {" basis"}
        </b>
        {" · "}
        {Oe.covered}
        {" of "}
        {Oe.total}
        {" activities carry a budget ("}
        {Ir(100 * Oe.coverage, 0)}
        {") · PV from "}
        {Oe.pvSource}
        {" · EV "}
        {Oe.evSource}
        {" · "}
        {Ae === "duration" ? "elapsed" : "AC"} {Oe.acSource}
        {De ? " · filtered view" : ""}
      </p>
    ),
    gs = (
      <>
        <div className="evm-kpis">
          <KpiTile
            label={Ae === "duration" ? "BAC (duration)" : "BAC"}
            value={ln(Oe.bac)}
            note={`${Oe.covered}/${Oe.total} budgeted`}
            onClick={() => we(ae === "bac" ? null : "bac")}
            title="click for the evidence"
          />
          <KpiTile
            label="Planned (PV)"
            value={ln(Oe.pv)}
            note={Ir(Oe.pctPlanned)}
            onClick={() => we(ae === "pv" ? null : "pv")}
          />
          <KpiTile
            label="Earned (EV)"
            value={ln(Oe.ev)}
            note={`${Ir(Oe.pctEarned)}${Kn ? " · reconstructed" : ""}`}
            onClick={() => we(ae === "ev" ? null : "ev")}
          />
          <KpiTile
            label="Complete"
            value={Ir(Oe.pctCompleteDuration, 1)}
            note={`${Oe.countComplete} done · ${Oe.countInProgress} in progress`}
            onClick={() => we(ae === "complete" ? null : "complete")}
          />
          <KpiTile
            label={Ae === "duration" ? "Elapsed" : "Actual (AC)"}
            value={Oe.ac == null ? "n/a" : ln(Oe.ac)}
            note={Oe.ac == null ? "no actuals recorded" : `${Ir(Oe.pctSpent)}${Ss ? " · reconstructed" : ""}`}
            tone={Oe.ac == null ? "neutral" : undefined}
            onClick={() => we(ae === "ac" ? null : "ac")}
          />
          <KpiTile
            label="SPI"
            value={er(Oe.spi)}
            note={`SV ${Ra(Oe.sv)} ${on}`}
            tone={Ul(Oe.spi)}
            title="EV ÷ PV"
            onClick={() => we(ae === "spi" ? null : "spi")}
          />
          <KpiTile
            label={Ae === "duration" ? "DPI" : "CPI"}
            value={er(Oe.cpi)}
            note={Oe.cv == null ? "needs actuals" : `${Ae === "duration" ? "DV" : "CV"} ${Ra(Oe.cv)} ${on}`}
            tone={Oe.cpi == null ? "neutral" : Ul(Oe.cpi)}
            title={Ae === "duration" ? "Earned duration ÷ elapsed duration" : "EV ÷ AC"}
            onClick={() => we(ae === "cpi" ? null : "cpi")}
          />
          <KpiTile
            label="SPI(t)"
            value={er(Oe.spiT)}
            note={Oe.es != null ? `ES ${kn(Oe.es - 1)} · ${Ra(Oe.svT, 1)} d` : "needs EV > 0"}
            tone={Oe.spiT == null ? "neutral" : Ul(Oe.spiT)}
            title="Earned schedule ÷ actual time"
            onClick={() => we(ae === "spit" ? null : "spit")}
          />
          <KpiTile
            label="EAC"
            value={Oe.eac == null ? "n/a" : ln(Oe.eac)}
            note={Oe.vac == null ? `ETC ${ln(Oe.etc)}` : `VAC ${Ra(Oe.vac)}`}
            tone={Oe.vac == null ? "neutral" : Oe.vac >= 0 ? "good" : "bad"}
            onClick={() => we(ae === "eac" ? null : "eac")}
          />
          <KpiTile
            label="TCPI"
            value={er(Oe.tcpiBac)}
            note="to finish on BAC"
            tone={Oe.tcpiBac == null ? "neutral" : Oe.tcpiBac <= 1 ? "good" : Oe.tcpiBac <= Z.tcpi ? "warn" : "bad"}
            onClick={() => we(ae === "tcpi" ? null : "tcpi")}
          />
          <KpiTile
            label="Forecast finish (CPM)"
            value={kn(Oe.forecastFinish)}
            note={`${Oe.plannedFinish ? `plan ${kn(Oe.plannedFinish)}` : ""}${ki && Ps != null && Math.abs(Ps) > Z.divergenceDays ? ` · ES ${kn(ki)}` : ""}`}
            tone={
              Oe.forecastFinish && Oe.plannedFinish
                ? Oe.forecastFinish <= Oe.plannedFinish
                  ? "good"
                  : "bad"
                : "neutral"
            }
            onClick={() => we(ae === "finish" ? null : "finish")}
          />
        </div>
        {ae && Qa[ae] && (
          <div className="evidence-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">EVIDENCE</span>
                <h2>{Qa[ae].title}</h2>
              </div>
              <button className="link-button" onClick={() => we(null)}>
                close
              </button>
            </div>
            <div className="kv-grid">
              <div className="kv">
                <span>Formula</span>
                <b>{Qa[ae].formula}</b>
              </div>
              <div className="kv">
                <span>Scope</span>
                <b>
                  {Pt.length}
                  {" activities"}
                  {De
                    ? ` (filtered: ${Kt()
                        .map((Q) => Q.label)
                        .join(" · ")})`
                    : " (whole programme)"}
                </b>
                <small>
                  {Je?.file.name}
                  {" · reporting date "}
                  {kn(Oe.reportingDate)}
                  {" · "}
                  {Ae}
                  {" basis · period "}
                  {y}
                </small>
              </div>
              {Qa[ae].inputs.map((Q, Ee) => (
                <div key={Ee} className="kv">
                  <span>Input</span>
                  <b>{Q}</b>
                </div>
              ))}
              {Qa[ae].notes.map((Q, Ee) => (
                <div key={"n" + Ee} className="kv warn">
                  <span>Note</span>
                  <b>{Q}</b>
                </div>
              ))}
            </div>
            <div className="btn-row">
              <button className="button secondary small" onClick={() => m("progress")}>
                Show the activities behind this
              </button>
              <button className="button secondary small" onClick={() => m("assurance")}>
                {"Data & assurance"}
              </button>
              <button className="button secondary small" onClick={Gn}>
                Export rows (CSV)
              </button>
            </div>
          </div>
        )}
        {Ae === "duration" && (
          <div className="note-banner">
            <Icon name="info" size={15} />
            <div>
              <b>Duration-weighted analysis.</b>
              {
                ' No budgets are loaded, so every activity is weighted by its original duration: the "dh" figures are activity duration-hours, not labour hours or money. Load the data pack (budgets) or a resource-loaded programme for labour-hour or cost EVM.'
              }
            </div>
          </div>
        )}
        {Br}
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">S-CURVE</span>
                <h2>
                  {"Cumulative PV / EV / "}
                  {Ae === "duration" ? "elapsed" : "AC"}
                </h2>
              </div>
              <button className="link-button" onClick={() => m("curves")}>
                All curves →
              </button>
            </div>
            <LineChart series={Wn} markers={rn} yLabel={(Q) => Ts(Q)} note={Ge.notes[0]} />
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">BREAKDOWN</span>
                <h2>
                  {"By "}
                  {Et.find((Q) => Q.id === z)?.label}
                </h2>
              </div>
              <select className="small-select" value={z} onChange={(Q) => U(Q.target.value)}>
                {Et.map((Q) => (
                  <option key={Q.id} value={Q.id}>
                    {Q.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="table-scroll">
              <table className="compact-table evm-table">
                <thead>
                  <tr>
                    <th>Group</th>
                    <th>Acts</th>
                    <th>Done</th>
                    <th>BAC</th>
                    <th>PV %</th>
                    <th>EV %</th>
                    <th>SPI</th>
                    <th>{Ae === "duration" ? "DPI" : "CPI"}</th>
                  </tr>
                </thead>
                <tbody>
                  {yt.slice(0, 14).map((Q) => (
                    <tr key={Q.key} className="pick" onClick={() => Dn(z, Q.key)}>
                      <td title={Q.label}>{Q.label}</td>
                      <td>
                        {Q.n}
                        {Q.covered < Q.n ? (
                          <small className="muted">
                            {" ("}
                            {Q.covered})
                          </small>
                        ) : null}
                      </td>
                      <td>
                        {Q.complete}
                        {Q.inProgress ? (
                          <small className="muted">
                            {" +"}
                            {Q.inProgress}
                            {" wip"}
                          </small>
                        ) : null}
                      </td>
                      <td>{Ts(Q.bac)}</td>
                      <td>{Ir(Q.pctPlanned, 0)}</td>
                      <td>{Ir(Q.pctEarned, 0)}</td>
                      <td className={`rag-${Ul(Q.spi)}`}>{er(Q.spi)}</td>
                      <td className={`rag-${Q.cpi == null ? "neutral" : Ul(Q.cpi)}`}>{er(Q.cpi)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">
              Acts = activities (budgeted) · Done = complete (+ in progress). Click a row to drill into it.
            </p>
            {yt.length > 14 && (
              <p className="muted small">
                {yt.length - 14}
                {" more groups in the Excel workbook."}
              </p>
            )}
          </section>
        </div>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">WHAT NEEDS ATTENTION</span>
                <h2>
                  {us.length}
                  {" performance alert"}
                  {us.length === 1 ? "" : "s"}
                  {" · "}
                  {xr.length + (aa.length ? 1 : 0) + (cn.length ? 1 : 0)}
                  {" data issue"}
                  {xr.length + (aa.length ? 1 : 0) + (cn.length ? 1 : 0) === 1 ? "" : "s"}
                </h2>
              </div>
              <details className="thr-picker">
                <summary>Thresholds</summary>
                <div>
                  {[
                    ["spi", "SPI below"],
                    ["cpi", Ae === "duration" ? "DPI below" : "CPI below"],
                    ["spiT", "SPI(t) below"],
                    ["vacPct", "VAC worse than % of BAC"],
                    ["tcpi", "TCPI above"],
                    ["finishSlipDays", "Finish slip over (days)"],
                    ["rateRatio", "Required ÷ demonstrated above"],
                    ["divergenceDays", "Forecast methods differ by (days)"],
                  ].map(([Q, Ee]) => (
                    <label key={Q}>
                      {Ee}
                      <input
                        type="number"
                        step={Q === "vacPct" || Q.endsWith("Days") ? 1 : 0.05}
                        value={Z[Q]}
                        onChange={(Xe) => ye(Q, Number(Xe.target.value) || 0)}
                      />
                    </label>
                  ))}
                  <button
                    className="link-button"
                    onClick={() => {
                      (le(a0), Of(i0, a0));
                    }}
                  >
                    reset defaults
                  </button>
                </div>
              </details>
            </div>
            <h4 className="list-head">
              {"Performance alerts "}
              <small>against the thresholds</small>
            </h4>
            <ul className="flag-list">
              {us.map((Q) => (
                <li key={Q.key} className={`${Q.level} pick`} onClick={() => Q.go && m(Q.go)}>
                  {Q.text}{" "}
                  <small className="muted">
                    {"· rule: "}
                    {Q.rule}
                  </small>
                </li>
              ))}
              {!us.length && (
                <li className="good">
                  Performance is within the thresholds
                  {Oe.ac == null ? " (cost measures unavailable without actuals)" : ""}.
                </li>
              )}
            </ul>
            <h4 className="list-head">
              {"Data issues "}
              <small>validation of inputs, not performance</small>
            </h4>
            <ul className="flag-list">
              {aa.length > 0 && (
                <li
                  className="warn pick"
                  onClick={() => {
                    (T((Q) => ({
                      ...Q,
                      ids: aa.map((Ee) => Ee.id),
                      label: "Past planned finish",
                    })),
                      m("progress"));
                  }}
                >
                  <b>{aa.length}</b>
                  {" activities past their planned finish and not complete"}
                </li>
              )}
              {cn.length > 0 && (
                <li
                  className="warn pick"
                  onClick={() => {
                    (T((Q) => ({
                      ...Q,
                      ids: cn.map((Ee) => Ee.id),
                      label: "Hours without progress",
                    })),
                      m("progress"));
                  }}
                >
                  <b>{cn.length}</b>
                  {" in-progress activities with hours booked but under 5 % earned"}
                </li>
              )}
              {xr.slice(0, 5).map((Q, Ee) => (
                <li key={Ee} className={Q.severity === "error" ? "bad" : Q.severity === "warning" ? "warn" : ""}>
                  {Q.message}
                </li>
              ))}
              {xr.length > 5 && (
                <li>
                  <button className="link-button" onClick={() => m("assurance")}>
                    {xr.length - 5}
                    {" more in Data & assurance →"}
                  </button>
                </li>
              )}
              {!xr.length && !aa.length && !cn.length && <li className="good">No data issues in this view.</li>}
            </ul>
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">PERIOD</span>
                <h2>
                  {"Planned vs earned per "}
                  {y}
                </h2>
              </div>
            </div>
            <BarChart
              categories={$n}
              series={[
                {
                  key: "pv",
                  label: "Planned",
                  color: EVM_COLOURS.pv,
                  values: Ge.series.map((Q) => Q.pvP),
                },
                {
                  key: "ev",
                  label: "Earned",
                  color: EVM_COLOURS.ev,
                  values: Ge.series.map((Q) => (Q.hasEv ? Q.evP : 0)),
                },
              ]}
              height={200}
              onPick={(Q) => {
                (T((Ee) => ({
                  ...Ee,
                  period: Ge.series[Q].label,
                })),
                  m("progress"));
              }}
              highlight={D.period ? Ge.series.findIndex((Q) => Q.label === D.period) : null}
            />
          </section>
        </div>
      </>
    ),
    Xn = D.period
      ? (() => {
          const Q = bu(D.period),
            Ee =
              y === "day"
                ? Q + 864e5
                : y === "week"
                  ? Q + 7 * 864e5
                  : new Date(Date.UTC(new Date(Q).getUTCFullYear(), new Date(Q).getUTCMonth() + 1, 1)).getTime();
          return [Q, Ee];
        })()
      : null,
    Xs = Si(
      Xn
        ? Pt.filter(
            (Q) => (Q.plannedStart < Xn[1] && Q.plannedFinish >= Xn[0]) || (Q.start < Xn[1] && Q.finish >= Xn[0]),
          )
        : Pt,
    ),
    ys = (I && Pt.find((Q) => Q.id === I)) || null,
    oi = I ? Ti(I) : undefined,
    jr = I ? (He?.ledger || []).filter((Q) => Q.activityId === I).sort((Q, Ee) => (Q.date < Ee.date ? -1 : 1)) : [],
    Zs = I ? (He?.budgets || []).find((Q) => Q.activityId === I) : undefined,
    he = (() => {
      const Q = yt.slice(0, 18),
        Ee = Ge.series.filter((Nn) => Nn.t >= Oe.reportingDate - 112 * 864e5 && Nn.t <= Oe.reportingDate + 56 * 864e5);
      if (!Q.length || !Ee.length) return null;
      const Xe = new Map();
      for (const Nn of Q) for (const hs of Nn.ids) Xe.set(hs, Nn.key);
      return {
        key: `${z}|${Ee[0]?.label}|${Ee.length}|${Pt.length}`,
        groups: Q,
        cats: Ee,
        gOf: Xe,
      };
    })();
  if (he && xe.current?.key !== he.key) {
    const Q = new Map(he.groups.map((Lt, Nn) => [Lt.key, Nn])),
      Ee = he.groups.map(() => he.cats.map(() => 0)),
      Xe = he.groups.map(() => he.cats.map(() => 0));
    for (const Lt of he.groups) {
      const Nn = new Set(Lt.ids),
        hs = computeEvm(Aw(X, Nn), {
          basis: Ae,
          period: y,
          reportingDate: Oe.reportingDate,
          baseline: $e?.schedule || null,
          budgets: He?.budgets || [],
          ledger: He?.ledger || [],
        }),
        ei = Q.get(Lt.key);
      he.cats.forEach((ne, Ne) => {
        const Ye = hs.series.find((ut) => ut.label === ne.label);
        Ye && ((Ee[ei][Ne] = Ye.pvP), (Xe[ei][Ne] = Ye.hasEv ? Ye.evP : 0));
      });
    }
    xe.current = {
      key: he.key,
      pv: Ee,
      ev: Xe,
    };
  }
  const Be = (
      <>
        <div className={`evm-grid ${ys && oi ? "explorer" : ""}`}>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">ACTIVITIES</span>
                <h2>
                  {Xs.length}
                  {" activities"}
                  {D.period ? ` in ${vu(D.period, y)}` : ""}
                </h2>
              </div>
              <div className="btn-row">
                <input
                  className="small-select"
                  placeholder="Search ID or name"
                  value={D.search || ""}
                  onChange={(Q) =>
                    T((Ee) => ({
                      ...Ee,
                      search: Q.target.value || undefined,
                    }))
                  }
                />
                <select
                  className="small-select"
                  value={D.status == null ? "" : String(D.status)}
                  onChange={(Q) =>
                    T((Ee) => ({
                      ...Ee,
                      status: Q.target.value === "" ? undefined : Number(Q.target.value),
                    }))
                  }
                >
                  <option value="">All statuses</option>
                  <option value="0">Not started</option>
                  <option value="1">In progress</option>
                  <option value="2">Complete</option>
                </select>
                {D.period && (
                  <button
                    className="chip"
                    onClick={() =>
                      T((Q) => ({
                        ...Q,
                        period: undefined,
                      }))
                    }
                  >
                    {vu(D.period, y)}
                    {" ✕"}
                  </button>
                )}
                <button className="button secondary small" onClick={Gn}>
                  <Icon name="download" size={14} />
                  CSV
                </button>
              </div>
            </div>
            <div className="table-scroll tall">
              <table className="compact-table evm-table sortable">
                <thead>
                  <tr>
                    {Bs("id", "ID")}
                    {Bs("name", "Activity")}
                    {Bs("status", "Status")}
                    {Bs("bac", "BAC")}
                    {Bs("pv", "PV")}
                    {Bs("ev", "EV")}
                    {Bs("sv", "SV")}
                    {Bs("ac", Ae === "duration" ? "Elapsed" : "AC")}
                    {Bs("pct", "Earned %")}
                    {Bs("sched", "% compl.")}
                    {Bs("finish", "Finish")}
                    <th>Rule</th>
                  </tr>
                </thead>
                <tbody>
                  {Xs.slice(0, 400).map((Q) => (
                    <tr
                      key={Q.id}
                      className={`pick ${I === Q.id ? "selected" : ""} ${Q.bac == null ? "dim" : ""}`}
                      onClick={() => M(Q.id)}
                    >
                      <td>{Q.id}</td>
                      <td title={Q.name}>{Q.name}</td>
                      <td>
                        <span className={`state-label ${Q.status === 2 ? "done" : Q.status === 1 ? "working" : ""}`}>
                          {["Not started", "In progress", "Complete"][Q.status]}
                        </span>
                      </td>
                      <td>{Q.bac == null ? <span className="muted">none</span> : Ts(Q.bac)}</td>
                      <td>{Ts(Q.pv)}</td>
                      <td>{Ts(Q.ev)}</td>
                      <td className={Q.ev - Q.pv < -0.5 ? "rag-bad" : ""}>{Ra(Q.ev - Q.pv)}</td>
                      <td>{Q.ac == null ? "—" : Ts(Q.ac)}</td>
                      <td>{Q.earnedPct == null ? "—" : Ir(Q.earnedPct, 0)}</td>
                      <td>{Ir(Ti(Q.id)?.percentComplete || 0, 0)}</td>
                      <td>{kn(Q.finish, false)}</td>
                      <td className="muted">{Q.rule}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {Xs.length > 400 && (
                <p className="muted small">
                  {"Showing 400 of "}
                  {Xs.length}; refine the filter or use the CSV.
                </p>
              )}
            </div>
          </section>
          {ys && oi && (
            <section className="workspace-card evm-detail">
              <>
                <div className="card-heading">
                  <div>
                    <span className="step-kicker">{ys.id}</span>
                    <h2>{ys.name}</h2>
                  </div>
                  <button className="link-button" onClick={() => M(null)}>
                    close
                  </button>
                </div>
                <div className="kv-grid">
                  <div className="kv">
                    <span>Status</span>
                    <b>
                      {["Not started", "In progress", "Complete"][ys.status]}
                      {" · "}
                      {Ir(oi.percentComplete, 0)}
                      {" complete"}
                    </b>
                  </div>
                  <div className="kv">
                    <span>Budget (BAC)</span>
                    <b>{ys.bac == null ? `none in ${Ae} basis` : ln(ys.bac)}</b>
                  </div>
                  <div className="kv">
                    <span>Earning rule</span>
                    <b>
                      {ys.rule}
                      {ys.bac == null
                        ? " — no budget, nothing to earn"
                        : ys.earnedPct == null
                          ? " — inputs missing"
                          : ` → ${Ir(ys.earnedPct, 1)}`}
                    </b>
                  </div>
                  <div className="kv">
                    <span>PV at reporting date</span>
                    <b>{ln(ys.pv)}</b>
                    <small>
                      {"spread over "}
                      {ys.pvSpread === "baseline" ? "baseline" : "current"}
                      {" dates "}
                      {kn(ys.plannedStart)}
                      {" – "}
                      {kn(ys.plannedFinish)}
                      {" by its calendar"}
                    </small>
                  </div>
                  <div className="kv">
                    <span>EV</span>
                    <b>{ln(ys.ev)}</b>
                    <small>
                      {ys.evSpread === "ledger"
                        ? "history from the period ledger"
                        : ys.evSpread === "actuals"
                          ? "history reconstructed from actual dates"
                          : "no history"}
                    </small>
                  </div>
                  <div className="kv">
                    <span>{Ae === "duration" ? "Elapsed" : "AC"}</span>
                    <b>{ys.ac == null ? "not recorded" : ln(ys.ac)}</b>
                    <small>
                      {ys.acSpread === "ledger"
                        ? "from the period ledger"
                        : ys.acSpread === "actuals"
                          ? Ae === "duration"
                            ? "working time since actual start"
                            : "cumulative actual, reconstructed over actual dates"
                          : ""}
                    </small>
                  </div>
                  <div className="kv">
                    <span>Dates</span>
                    <b>
                      {kn(ys.start)}
                      {" → "}
                      {kn(ys.finish)}
                    </b>
                    <small>
                      {"actual "}
                      {kn(ys.actualStart)}
                      {" → "}
                      {kn(ys.actualFinish)}
                      {" · total float "}
                      {oi.totalFloatHours == null ? "—" : `${Math.round(oi.totalFloatHours / 8)} d`}
                    </small>
                  </div>
                  {Zs && (
                    <div className="kv">
                      <span>Data pack</span>
                      <b>{Zs.source}</b>
                      <small>
                        {[
                          Zs.quantity != null ? `qty ${Zs.accepted ?? "?"}/${Zs.quantity} ${Zs.unit || ""}` : "",
                          Zs.physicalPercent != null ? `physical ${Zs.physicalPercent} %` : "",
                          Zs.actualHours != null ? `actual ${Zs.actualHours} h` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                  )}
                  {ys.notes.length > 0 && (
                    <div className="kv warn">
                      <span>Notes</span>
                      <b>{ys.notes.join("; ")}</b>
                    </div>
                  )}
                </div>
                {jr.length > 0 && (
                  <>
                    <h4>Ledger records ({jr.length})</h4>
                    <div className="table-scroll">
                      <table className="compact-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Planned</th>
                            <th>Earned</th>
                            <th>Actual</th>
                            <th>Qty</th>
                            <th>Trade / crew</th>
                            <th>Evidence</th>
                          </tr>
                        </thead>
                        <tbody>
                          {jr.slice(0, 60).map((Q, Ee) => (
                            <tr key={Ee}>
                              <td>{Q.date}</td>
                              <td>{Q.plannedHours ?? ""}</td>
                              <td>{Q.earnedHours ?? ""}</td>
                              <td>{Q.actualHours ?? ""}</td>
                              <td>{Q.acceptedQuantity ?? ""}</td>
                              <td>{[Q.trade, Q.crew].filter(Boolean).join(" / ")}</td>
                              <td>{Q.evidence}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                <div className="btn-row">
                  <button
                    className="button secondary small"
                    onClick={() => {
                      T((Q) => ({
                        ...Q,
                        wbsId: oi.wbsId,
                      }));
                    }}
                  >
                    Filter to this WBS
                  </button>
                </div>
              </>
            </section>
          )}
        </div>
        {!ys && <p className="muted small explorer-hint">Click an activity to see how its values were derived.</p>}
        {he && xe.current && (
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">PROGRESS HEAT-MAP</span>
                <h2>
                  {"Earned per "}
                  {y}
                  {" by "}
                  {Et.find((Q) => Q.id === z)?.label}
                  {" (hover for planned)"}
                </h2>
              </div>
              <select className="small-select" value={z} onChange={(Q) => U(Q.target.value)}>
                {Et.map((Q) => (
                  <option key={Q.id} value={Q.id}>
                    {Q.label}
                  </option>
                ))}
              </select>
            </div>
            <Heatmap
              rows={he.groups.map((Q) => ({
                key: Q.key,
                label: Q.label,
              }))}
              cols={he.cats.map((Q) => vu(Q.label, y))}
              value={(Q, Ee) => {
                const Xe = xe.current.ev[Q][Ee],
                  Lt = xe.current.pv[Q][Ee];
                return Xe > 0 || Lt > 0 ? Xe : null;
              }}
              format={(Q) => Ts(Q)}
              onPick={(Q, Ee) => {
                T((Xe) => ({
                  ...Xe,
                  dim: z,
                  value: he.groups[Q].key,
                  period: he.cats[Ee].label,
                }));
              }}
              legend="Cells show earned value in the period (darker = more); click a cell to filter the table. Periods after the reporting date show 0 earned."
            />
          </section>
        )}
      </>
    ),
    ke = He?.ledger || [],
    Ce = (() => {
      const Q = new Map(),
        Ee = (Xe) => {
          const Lt = bu(Xe),
            Nn = new Date(Lt);
          if (y === "day") return Xe;
          if (y === "month") return Xe.slice(0, 7);
          const hs = Nn.getUTCDay();
          return new Date(Lt - ((hs + 6) % 7) * 864e5).toISOString().slice(0, 10);
        };
      for (const Xe of ke) {
        if (!Gt.has(Xe.activityId) || bu(Xe.date) > Oe.reportingDate) continue;
        const Nn = Ee(Xe.date),
          hs =
            Q.get(Nn) ||
            Q.set(Nn, {
              planned: 0,
              earned: 0,
              actual: 0,
              ot: 0,
              n: 0,
            }).get(Nn);
        ((hs.planned += Xe.plannedHours || 0),
          (hs.earned += Xe.earnedHours || 0),
          (hs.actual += Xe.actualHours || 0),
          (hs.ot += Xe.overtimeHours || 0),
          hs.n++);
      }
      return [...Q.entries()]
        .sort((Xe, Lt) => (Xe[0] < Lt[0] ? -1 : 1))
        .map(([Xe, Lt]) => ({
          key: Xe,
          ...Lt,
          productivity: Lt.actual > 0 ? Lt.earned / Lt.actual : null,
        }));
    })(),
    Re = (() => {
      const Q = new Map();
      for (const Ee of ke) {
        if (!Gt.has(Ee.activityId) || bu(Ee.date) > Oe.reportingDate) continue;
        const Xe = Ee.trade || He?.classification.get(Ee.activityId)?.trade || "Unassigned",
          Lt =
            Q.get(Xe) ||
            Q.set(Xe, {
              earned: 0,
              actual: 0,
              n: 0,
              acts: new Set(),
            }).get(Xe);
        ((Lt.earned += Ee.earnedHours || 0), (Lt.actual += Ee.actualHours || 0), Lt.n++, Lt.acts.add(Ee.activityId));
      }
      return [...Q.entries()]
        .map(([Ee, Xe]) => ({
          key: Ee,
          ...Xe,
          productivity: Xe.actual > 0 ? Xe.earned / Xe.actual : null,
        }))
        .sort((Ee, Xe) => Xe.actual - Ee.actual);
    })(),
    Le = (() => {
      const Q = Ge.series.length;
      return {
        cats: $n,
        planned: Ge.series.map((Ee) => Ee.pvP),
        actual: Ge.series.map((Ee) => (Ee.hasAc ? Ee.acP : 0)),
        earned: Ge.series.map((Ee) => (Ee.hasEv ? Ee.evP : 0)),
        n: Q,
      };
    })(),
    ft = i?.resourcePlan || [],
    Ft = (() => {
      const Q = new Map();
      for (const Ee of ft) {
        const Xe =
          Q.get(Ee.date) ||
          Q.set(Ee.date, {
            ph: 0,
            ah: 0,
            phr: 0,
            ahr: 0,
          }).get(Ee.date);
        ((Xe.ph += Ee.plannedHeads || 0),
          (Xe.ah += Ee.actualHeads || 0),
          (Xe.phr += Ee.plannedHours || 0),
          (Xe.ahr += Ee.actualHours || 0));
      }
      return [...Q.entries()].sort((Ee, Xe) => (Ee[0] < Xe[0] ? -1 : 1));
    })(),
    Ke = J ? mm(Ge, Date.parse(J + "T17:00:00Z"), Y) : mm(Ge, Oe.plannedFinish, Y),
    pt = (
      <>
        {Ae !== "hours" && (
          <div className="note-banner">
            <Icon name="info" size={15} />
            <div>
              {"Labour metrics are shown in the "}
              <b>{Ae}</b>
              {
                " basis. For true labour productivity load budget hours (data pack or resource assignments) and a period ledger with earned and actual hours, then set the basis to Labour hours."
              }
            </div>
          </div>
        )}
        <div className="evm-kpis">
          <KpiTile label="Earned to date" value={ln(Oe.ev)} note={Ir(Oe.pctEarned)} />
          <KpiTile
            label={Ae === "duration" ? "Elapsed to date" : "Actual to date"}
            value={Oe.ac == null ? "n/a" : ln(Oe.ac)}
            note={Oe.acSource}
          />
          <KpiTile
            label="Productivity"
            value={er(Oe.cpi)}
            note={Ae === "duration" ? "earned ÷ elapsed duration" : "earned ÷ actual (=CPI)"}
            tone={Oe.cpi == null ? "neutral" : Ul(Oe.cpi)}
          />
          <KpiTile
            label={`${Kn ? "Estimated" : "Demonstrated"} rate (${Y} wk)`}
            value={Ke.demonstratedPerWeek == null ? "n/a" : `${Ts(Ke.demonstratedPerWeek)} ${on}/wk`}
            note={
              Kn ? "from reconstructed history — an estimate, not recorded performance" : "earned per week, recorded"
            }
          />
          <KpiTile
            label="Required rate"
            value={Ke.requiredPerWeek == null ? "n/a" : `${Ts(Ke.requiredPerWeek)} ${on}/wk`}
            note={`to finish ${kn(J ? Date.parse(J + "T17:00:00Z") : Oe.plannedFinish)}`}
            tone={Ke.ratio == null ? "neutral" : Ke.ratio <= 1 ? "good" : Ke.ratio <= 1.25 ? "warn" : "bad"}
          />
          <KpiTile
            label="Required ÷ demonstrated"
            value={er(Ke.ratio)}
            note={
              Ke.ratio == null ? "" : Ke.ratio > 1 ? `needs ${Ir((Ke.ratio - 1) * 100, 0)} more per week` : "on pace"
            }
            tone={Ke.ratio == null ? "neutral" : Ke.ratio <= 1 ? "good" : Ke.ratio <= 1.25 ? "warn" : "bad"}
          />
        </div>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">
                  {"HOURS PER "}
                  {y.toUpperCase()}
                </span>
                <h2>
                  {"Planned vs earned vs "}
                  {Ae === "duration" ? "elapsed" : "actual"}
                </h2>
              </div>
            </div>
            <BarChart
              categories={Le.cats}
              series={[
                {
                  key: "p",
                  label: "Planned",
                  color: EVM_COLOURS.pv,
                  values: Le.planned,
                },
                {
                  key: "e",
                  label: "Earned",
                  color: EVM_COLOURS.ev,
                  values: Le.earned,
                },
                {
                  key: "a",
                  label: Ae === "duration" ? "Elapsed" : "Actual",
                  color: EVM_COLOURS.ac,
                  values: Le.actual,
                },
              ]}
              height={230}
              note={
                Oe.acSource.includes("reconstructed") || Oe.evSource.includes("reconstructed")
                  ? "Earned/actual history before the reporting date is reconstructed from actual dates where no ledger exists (uniform over working time)."
                  : undefined
              }
            />
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">PRODUCTIVITY TREND</span>
                <h2>
                  {"Earned ÷ actual per "}
                  {y}
                  {" (ledger)"}
                </h2>
              </div>
            </div>
            {Ce.length ? (
              <>
                <LineChart
                  series={[
                    {
                      key: "prod",
                      label: "Productivity (earned ÷ actual)",
                      color: EVM_COLOURS.ev,
                      points: Ce.filter((Q) => Q.productivity != null).map((Q) => ({
                        x: bu(Q.key),
                        y: Q.productivity,
                      })),
                    },
                    {
                      key: "one",
                      label: "1.0 = on budget",
                      color: EVM_COLOURS.plan,
                      dashed: true,
                      width: 1,
                      points:
                        Ce.length > 1
                          ? [
                              {
                                x: bu(Ce[0].key),
                                y: 1,
                              },
                              {
                                x: bu(Ce[Ce.length - 1].key),
                                y: 1,
                              },
                            ]
                          : [],
                    },
                  ]}
                  height={170}
                  yLabel={(Q) => Q.toFixed(2)}
                  yMax={Math.max(1.5, ...Ce.map((Q) => Q.productivity || 0))}
                />
                <BarChart
                  categories={Ce.map((Q) => vu(Q.key, y, ls))}
                  series={[
                    {
                      key: "a",
                      label: "Actual hours",
                      color: EVM_COLOURS.ac,
                      values: Ce.map((Q) => Q.actual),
                    },
                    {
                      key: "e",
                      label: "Earned hours",
                      color: EVM_COLOURS.ev,
                      values: Ce.map((Q) => Q.earned),
                    },
                  ]}
                  height={170}
                  note="From the period ledger only (records up to the reporting date)."
                />
              </>
            ) : (
              <div className="chart-empty">
                {
                  "No period ledger loaded — import timesheet-level hours (Data & assurance) to see productivity by period, trade and crew."
                }
              </div>
            )}
          </section>
        </div>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">BY TRADE</span>
                <h2>Productivity by trade (ledger)</h2>
              </div>
            </div>
            {Re.length ? (
              <table className="compact-table evm-table">
                <thead>
                  <tr>
                    <th>Trade</th>
                    <th>Activities</th>
                    <th>Records</th>
                    <th>Earned h</th>
                    <th>Actual h</th>
                    <th>Productivity</th>
                  </tr>
                </thead>
                <tbody>
                  {Re.map((Q) => (
                    <tr
                      key={Q.key}
                      className="pick"
                      onClick={() => {
                        const Ee = [...Q.acts];
                        (T((Xe) => ({
                          ...Xe,
                          ids: Ee,
                          label: `Trade ${Q.key}`,
                        })),
                          m("progress"));
                      }}
                    >
                      <td>{Q.key}</td>
                      <td>{Q.acts.size}</td>
                      <td>{Q.n}</td>
                      <td>{Ts(Q.earned)}</td>
                      <td>{Ts(Q.actual)}</td>
                      <td className={`rag-${Q.productivity == null ? "neutral" : Ul(Q.productivity)}`}>
                        {er(Q.productivity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">Needs a period ledger with a Trade column.</p>
            )}
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">MANPOWER</span>
                <h2>Resource plan: planned vs actual headcount</h2>
              </div>
            </div>
            {Ft.length ? (
              <BarChart
                categories={Ft.map(([Q]) => vu(Q, "week", true))}
                series={[
                  {
                    key: "p",
                    label: "Planned heads",
                    color: EVM_COLOURS.plan,
                    values: Ft.map(([, Q]) => Q.ph),
                  },
                  {
                    key: "a",
                    label: "Actual heads",
                    color: EVM_COLOURS.actual,
                    values: Ft.map(([, Q]) => Q.ah),
                  },
                ]}
                height={220}
              />
            ) : (
              <p className="muted">
                No resource plan rows in the data pack. Add weekly planned/actual headcount by trade on the Resource
                plan sheet.
              </p>
            )}
          </section>
        </div>
        <section className="workspace-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">RATE</span>
              <h2>Demonstrated vs required</h2>
            </div>
            <div className="btn-row">
              <label className="inline-label">
                Target finish
                <input
                  type="date"
                  className="small-select"
                  value={J || new Date(Oe.plannedFinish).toISOString().slice(0, 10)}
                  onChange={(Q) => P(Q.target.value)}
                />
              </label>
              <label className="inline-label">
                Window
                <select className="small-select" value={Y} onChange={(Q) => W(Number(Q.target.value))}>
                  {[2, 4, 6, 8, 12].map((Q) => (
                    <option key={Q} value={Q}>
                      {Q}
                      {" weeks"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <p className="muted">
            {"Remaining "}
            {ln(Ke.remaining)}
            {" over "}
            {Ke.weeksLeft.toFixed(1)}
            {" weeks → "}
            {Ke.requiredPerWeek == null ? "no time left" : `${Ts(Ke.requiredPerWeek)} per week`}
            {"; the last "}
            {Y}
            {" weeks earned "}
            {Ke.demonstratedPerWeek == null ? "nothing measurable" : `${Ts(Ke.demonstratedPerWeek)} per week`}
            {". "}
            {Ke.ratio != null && Ke.ratio > 1
              ? `The required rate is ${Ke.ratio.toFixed(2)}× the demonstrated rate.`
              : Ke.ratio != null
                ? "The demonstrated rate is sufficient if sustained."
                : ""}
          </p>
        </section>
      </>
    ),
    gt = (() => {
      const Q = (X.assignments || []).filter((Ye) => Gt.has(Ye.activityId));
      if (!Q.length) return null;
      const Ee = new Map(X.resources.map((Ye) => [Ye.id, Ye.name])),
        Xe = new Map(),
        Lt = Ge.series.map((Ye) => Ye.label),
        Nn = new Map(Lt.map((Ye, ut) => [Ye, ut])),
        hs = (Ye) => {
          const ut = new Date(Ye);
          if (y === "day") return ut.toISOString().slice(0, 10);
          if (y === "month") return ut.toISOString().slice(0, 7);
          const Ut = ut.getUTCDay();
          return new Date(Ye - ((Ut + 6) % 7) * 864e5).toISOString().slice(0, 10);
        };
      for (const Ye of Q) {
        const ut = X.activities.find((An) => An.id === Ye.activityId);
        if (!ut) continue;
        const Ut = at(X, ut.calendarId),
          rt = parseDateTime(ut.start),
          Ct = parseDateTime(ut.finish);
        if (!Number.isFinite(rt) || !Number.isFinite(Ct)) continue;
        const Tt = Ye.plannedHours || 0;
        if (!Tt) continue;
        const _n = Ut.hoursBetween(rt, Ct),
          Rn = Ee.get(Ye.resourceId) || Ye.resourceId,
          Ns = Xe.get(Rn) || Xe.set(Rn, new Float64Array(Lt.length)).get(Rn);
        if (_n <= 0) {
          const An = Nn.get(hs(Ct));
          An != null && (Ns[An] += Tt);
          continue;
        }
        for (let An = Math.floor(rt / 864e5) * 864e5; An <= Ct; An += 864e5) {
          const Ms = Ut.hoursBetween(Math.max(rt, An), Math.min(Ct, An + 864e5));
          if (Ms > 0) {
            const Ci = Nn.get(hs(An));
            Ci != null && (Ns[Ci] += (Tt * Ms) / _n);
          }
        }
      }
      const ei = [...Xe.entries()]
          .map(([Ye, ut]) => ({
            key: Ye,
            total: ut.reduce((Ut, rt) => Ut + rt, 0),
            values: Array.from(ut),
          }))
          .sort((Ye, ut) => ut.total - Ye.total),
        ne = ei.slice(0, 7),
        Ne = ei.slice(7);
      return (
        Ne.length &&
          ne.push({
            key: "Other",
            total: Ne.reduce((Ye, ut) => Ye + ut.total, 0),
            values: Lt.map((Ye, ut) => Ne.reduce((Ut, rt) => Ut + rt.values[ut], 0)),
          }),
        {
          cats: $n,
          series: ne,
        }
      );
    })(),
    Zt = (
      <>
        <section className="workspace-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">S-CURVES</span>
              <h2>
                {"Cumulative PV / EV / "}
                {Ae === "duration" ? "elapsed" : "AC"}
                {" / EAC with the early–late envelope"}
              </h2>
            </div>
            <button className="button secondary small" onClick={bn}>
              <Icon name="download" size={14} />
              Series CSV
            </button>
          </div>
          <LineChart
            series={Wn}
            envelope={ia}
            markers={rn}
            height={320}
            note="PV is time-phased over each activity's own calendar between its planned dates; the envelope is the same budget spread over current early dates (upper) and late dates (lower) — the 'banana'."
          />
        </section>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">PERIOD VALUES</span>
                <h2>
                  {"Per "}
                  {y}
                  {": planned, earned, "}
                  {Ae === "duration" ? "elapsed" : "actual"}
                </h2>
              </div>
            </div>
            <BarChart
              categories={$n}
              series={[
                {
                  key: "p",
                  label: "Planned",
                  color: EVM_COLOURS.pv,
                  values: Ge.series.map((Q) => Q.pvP),
                },
                {
                  key: "e",
                  label: "Earned",
                  color: EVM_COLOURS.ev,
                  values: Ge.series.map((Q) => (Q.hasEv ? Q.evP : 0)),
                },
                {
                  key: "a",
                  label: Ae === "duration" ? "Elapsed" : "Actual",
                  color: EVM_COLOURS.ac,
                  values: Ge.series.map((Q) => (Q.hasAc ? Q.acP : 0)),
                },
              ]}
              height={240}
            />
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">RESOURCE HISTOGRAM</span>
                <h2>
                  {"Planned hours per "}
                  {y}
                  {" by resource"}
                </h2>
              </div>
            </div>
            {gt ? (
              <BarChart
                categories={gt.cats}
                series={gt.series.map((Q, Ee) => ({
                  key: Q.key,
                  label: Q.key,
                  color: EVM_COLOURS.extra[Ee % EVM_COLOURS.extra.length],
                  values: Q.values,
                }))}
                stacked
                height={240}
                note="From resource assignments spread over current activity dates by calendar (top 7 resources, others grouped)."
              />
            ) : (
              <p className="muted">
                No resource assignments in this programme. Resource-loaded XER/MPP/XML files or a Resource plan sheet
                feed this chart.
              </p>
            )}
          </section>
        </div>
        <section className="workspace-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">PERIOD TABLE</span>
              <h2>Cumulative and period values</h2>
            </div>
          </div>
          <div className="table-scroll">
            <table className="compact-table evm-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>PV</th>
                  <th>EV</th>
                  <th>{Ae === "duration" ? "Elapsed" : "AC"}</th>
                  <th>EAC</th>
                  <th>PV period</th>
                  <th>EV period</th>
                  <th>
                    {Ae === "duration" ? "Elapsed" : "AC"}
                    {" period"}
                  </th>
                  <th>SPI (cum)</th>
                  <th>
                    {Ae === "duration" ? "DPI" : "CPI"}
                    {" (cum)"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {Ge.series.map((Q, Ee) => (
                  <tr
                    key={Q.label}
                    className={`pick ${Q.t <= Oe.reportingDate && (Ee === Ge.series.length - 1 || Ge.series[Ee + 1].t > Oe.reportingDate) ? "crit" : ""}`}
                    onClick={() => {
                      (T((Xe) => ({
                        ...Xe,
                        period: Q.label,
                      })),
                        m("progress"));
                    }}
                  >
                    <td>{vu(Q.label, y)}</td>
                    <td>{Ts(Q.pv)}</td>
                    <td>{Q.hasEv ? Ts(Q.ev) : "—"}</td>
                    <td>{Q.hasAc ? Ts(Q.ac) : "—"}</td>
                    <td>{Oe.eac == null ? "—" : Ts(Q.eac)}</td>
                    <td>{Ts(Q.pvP)}</td>
                    <td>{Q.hasEv ? Ts(Q.evP) : "—"}</td>
                    <td>{Q.hasAc ? Ts(Q.acP) : "—"}</td>
                    <td>{Q.hasEv && Q.pv > 0 ? er(Q.ev / Q.pv) : "—"}</td>
                    <td>{Q.hasAc && Q.ac > 0 ? er(Q.ev / Q.ac) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    ),
    an = (
      <>
        {Te ? (
          <>
            <div className="evm-kpis">
              <KpiTile label="Systems" value={String(Te.counts.systems)} />
              <KpiTile
                label="Ready"
                value={String(Te.counts.ready)}
                tone={Te.counts.ready === Te.counts.systems ? "good" : "neutral"}
                note="every applicable gate accepted with evidence"
              />
              <KpiTile label="Blocked" value={String(Te.counts.blocked)} tone={Te.counts.blocked ? "warn" : "good"} />
              <KpiTile
                label="Unsupported"
                value={String(Te.counts.unsupported)}
                note="accepted without evidence"
                tone={Te.counts.unsupported ? "warn" : "good"}
              />
              <KpiTile
                label="Conflicts"
                value={String(Te.counts.conflicts)}
                note="register vs programme"
                tone={Te.counts.conflicts ? "bad" : "good"}
              />
            </div>
            <section className="workspace-card">
              <div className="card-heading">
                <div>
                  <span className="step-kicker">READINESS MATRIX</span>
                  <h2>Gates by system (click a cell for the activities behind it)</h2>
                </div>
              </div>
              <div className="table-scroll">
                <table className="compact-table matrix">
                  <thead>
                    <tr>
                      <th>System</th>
                      <th>Area</th>
                      {Te.gateNames.map((Q) => (
                        <th key={Q}>{Q}</th>
                      ))}
                      <th>Readiness</th>
                      <th>Blocking gate</th>
                      <th>Expected finish</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Te.systems.map((Q) => (
                      <tr key={Q.id}>
                        <td title={Q.notes}>
                          <b>{Q.id}</b> {Q.name}
                          {Q.unmatched.length ? (
                            <small className="rag-bad">
                              {" · unmatched: "}
                              {Q.unmatched.join(", ")}
                            </small>
                          ) : null}
                        </td>
                        <td>{Q.area}</td>
                        {Te.gateNames.map((Ee) => {
                          const Xe = Q.gates.find((Lt) => Lt.name === Ee);
                          return Xe ? (
                            <td
                              key={Ee}
                              className={`gate ${Xe.status} ${Xe.late ? "late" : ""} ${Xe.acceptedWithoutEvidence ? "noev" : ""} ${Xe.activityIds.length ? "pick" : ""}`}
                              title={`${Xe.status}${Xe.date ? " " + Xe.date : ""}${Xe.evidence ? " · " + Xe.evidence : Xe.status === "accepted" ? " · NO EVIDENCE" : ""}${Xe.expected ? " · programme expects " + kn(Xe.expected) : ""}${Xe.schedulePct != null ? " · programme " + Math.round(Xe.schedulePct) + " %" : ""}`}
                              onClick={() => {
                                Xe.activityIds.length &&
                                  (T((Lt) => ({
                                    ...Lt,
                                    ids: Xe.activityIds,
                                    label: `${Q.id} · ${Ee}`,
                                  })),
                                  m("progress"));
                              }}
                            >
                              {Xe.status === "accepted" ? (
                                "✓"
                              ) : Xe.status === "partial" ? (
                                <em>WIP</em>
                              ) : Xe.status === "na" ? (
                                "n/a"
                              ) : (
                                "○"
                              )}
                              {Xe.expected && Xe.status !== "accepted" && Xe.status !== "na" ? (
                                <small>{kn(Xe.expected, false)}</small>
                              ) : null}
                              {Xe.evidence ? <small className="ev">{Xe.evidence}</small> : null}
                            </td>
                          ) : (
                            <td key={Ee} className="gate na">
                              ·
                            </td>
                          );
                        })}
                        <td>
                          <span
                            className={`state-label ${Q.ready ? "done" : Q.unsupported.length || Q.conflicts.length ? "blocked" : "working"}`}
                          >
                            {Q.ready ? "Ready" : `${Q.accepted}/${Q.applicable}`}
                          </span>
                        </td>
                        <td>{Q.blocking || "—"}</td>
                        <td>{kn(Q.expectedFinish)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted small">
                {
                  "✓ accepted · WIP in progress · ○ open · red border = past the programme's expected date · amber = accepted without evidence. "
                }
                {Te.notes.join(" ")}
              </p>
            </section>
            {Te.systems.some((Q) => Q.conflicts.length) && (
              <section className="workspace-card">
                <div className="card-heading">
                  <div>
                    <span className="step-kicker">CONFLICTS</span>
                    <h2>Register and programme disagree</h2>
                  </div>
                </div>
                <ul className="flag-list">
                  {Te.systems.flatMap((Q) =>
                    Q.conflicts.map((Ee, Xe) => (
                      <li key={Q.id + Xe} className="bad">
                        <b>{Q.id}</b> {Ee}
                      </li>
                    )),
                  )}
                </ul>
              </section>
            )}
          </>
        ) : (
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">{"SYSTEMS & EQUIPMENT"}</span>
                <h2>No systems register loaded</h2>
              </div>
              <button className="button secondary small" onClick={xt}>
                <Icon name="download" size={14} />
                Data pack template
              </button>
            </div>
            <p className="muted">
              {"Fill the "}
              <b>{"Systems & equipment"}</b>
              {
                " sheet of the data pack: one row per system, its activities (IDs, WBS or name fragments) and a status per gate (Yes / date / In progress / N/A) with an evidence reference. The matrix then shows readiness, the blocking gate, expected dates from the programme and conflicts between the register and the programme."
              }
            </p>
            <FileDrop
              onFiles={(Q) => Q[0] && Qe(Q[0])}
              compact
              title="Drop the filled data pack"
              hint="Excel (.xlsx) or CSV"
              accept=".xlsx,.xlsm,.csv,.txt"
            />
          </section>
        )}
      </>
    ),
    dn = (() => {
      const Q = Math.max(0, Oe.bac - Oe.ev),
        Ee = [],
        Xe = Oe.ac;
      return (
        Ee.push([
          "Remaining at plan (ETC = BAC − EV)",
          ln(Q),
          Xe == null ? "n/a" : ln(Xe + Q),
          Xe == null ? "needs actuals" : Ra(Oe.bac - (Xe + Q)),
        ]),
        Oe.cpi &&
          Ee.push([
            `At current ${Ae === "duration" ? "DPI" : "CPI"} (ETC = (BAC − EV) ÷ ${Ae === "duration" ? "DPI" : "CPI"})`,
            ln(Q / Oe.cpi),
            Xe == null ? "n/a" : ln(Xe + Q / Oe.cpi),
            Xe == null ? "" : Ra(Oe.bac - (Xe + Q / Oe.cpi)),
          ]),
        Oe.cpi &&
          Oe.spi &&
          Ee.push([
            `At ${Ae === "duration" ? "DPI" : "CPI"} × SPI`,
            ln(Q / (Oe.cpi * Oe.spi)),
            Xe == null ? "n/a" : ln(Xe + Q / (Oe.cpi * Oe.spi)),
            Xe == null ? "" : Ra(Oe.bac - (Xe + Q / (Oe.cpi * Oe.spi))),
          ]),
        Ee
      );
    })(),
    tn = (() => {
      const Q = [],
        Ee = Oe.plannedFinish - Oe.plannedDuration * 864e5;
      return (
        Q.push(["Planned duration (PD)", `${Oe.plannedDuration.toFixed(0)} d`, kn(Oe.plannedFinish)]),
        Oe.spiT && Oe.ieacT && Q.push(["IEAC(t) = PD ÷ SPI(t)", `${Oe.ieacT.toFixed(0)} d`, kn(Ee + Oe.ieacT * 864e5)]),
        Oe.spiT &&
          Q.push([
            "ES-based: AT + (PD − ES) ÷ SPI(t)",
            `${(Oe.at + (Oe.plannedDuration - (Oe.es - Ee) / 864e5) / Oe.spiT).toFixed(0)} d`,
            kn(Ee + (Oe.at + (Oe.plannedDuration - (Oe.es - Ee) / 864e5) / Oe.spiT) * 864e5),
          ]),
        Q.push([
          "CPM finish stored in the programme (not recalculated here)",
          Oe.forecastFinish ? `${((Oe.forecastFinish - Ee) / 864e5).toFixed(0)} d` : "—",
          kn(Oe.forecastFinish),
        ]),
        Q
      );
    })(),
    un = (
      <>
        <div className="evm-kpis">
          <KpiTile
            label="ETC"
            value={ln(Oe.etc)}
            note={`method: ${k === "remaining" ? "remaining at plan" : k === "cpi" ? "at CPI" : "at CPI×SPI"}`}
          />
          <KpiTile
            label="EAC"
            value={Oe.eac == null ? "n/a" : ln(Oe.eac)}
            note={Oe.vac == null ? "needs actuals" : `VAC ${Ra(Oe.vac)}`}
            tone={Oe.vac == null ? "neutral" : Oe.vac >= 0 ? "good" : "bad"}
          />
          <KpiTile
            label="TCPI (BAC)"
            value={er(Oe.tcpiBac)}
            note="performance needed on the rest"
            tone={Oe.tcpiBac == null ? "neutral" : Oe.tcpiBac <= 1 ? "good" : Oe.tcpiBac <= 1.1 ? "warn" : "bad"}
          />
          <KpiTile label="TCPI (EAC)" value={er(Oe.tcpiEac)} note="to land on the EAC" />
          <KpiTile
            label="IEAC(t)"
            value={Oe.ieacT == null ? "n/a" : `${Oe.ieacT.toFixed(0)} d`}
            note={Oe.ieacT != null ? kn(Oe.plannedFinish - Oe.plannedDuration * 864e5 + Oe.ieacT * 864e5) : "needs ES"}
            tone={Oe.ieacT == null ? "neutral" : Oe.ieacT <= Oe.plannedDuration ? "good" : "bad"}
          />
          <KpiTile
            label="Forecast finish (CPM)"
            value={kn(Oe.forecastFinish)}
            note={
              Oe.forecastFinish && Oe.plannedFinish
                ? `${Ra(Math.round((Oe.forecastFinish - Oe.plannedFinish) / 864e5))} d vs plan`
                : ""
            }
            tone={
              Oe.forecastFinish && Oe.plannedFinish
                ? Oe.forecastFinish <= Oe.plannedFinish
                  ? "good"
                  : "bad"
                : "neutral"
            }
          />
        </div>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">COST / EFFORT</span>
                <h2>Estimate at completion by method</h2>
              </div>
              <label className="inline-label">
                Headline method
                <select className="small-select" value={k} onChange={(Q) => j(Q.target.value)}>
                  <option value="remaining">Remaining at plan</option>
                  <option value="cpi">At CPI</option>
                  <option value="cpi_spi">At CPI × SPI</option>
                </select>
              </label>
            </div>
            <table className="compact-table evm-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>ETC</th>
                  <th>EAC</th>
                  <th>VAC</th>
                </tr>
              </thead>
              <tbody>
                {dn.map((Q, Ee) => (
                  <tr key={Ee}>
                    <td>{Q[0]}</td>
                    <td>{Q[1]}</td>
                    <td>{Q[2]}</td>
                    <td
                      className={Q[3].startsWith("-") ? "rag-bad" : Q[3] && Q[3] !== "needs actuals" ? "rag-good" : ""}
                    >
                      {Q[3]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">TIME</span>
                <h2>Finish forecasts</h2>
              </div>
            </div>
            <table className="compact-table evm-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Duration</th>
                  <th>Finish</th>
                </tr>
              </thead>
              <tbody>
                {tn.map((Q, Ee) => (
                  <tr key={Ee}>
                    <td>{Q[0]}</td>
                    <td>{Q[1]}</td>
                    <td>{Q[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {Ps != null && Math.abs(Ps) > Z.divergenceDays ? (
              <div className="note-banner warn">
                <Icon name="warning" size={15} />
                <div>
                  <b>
                    {"The methods diverge by "}
                    {Math.abs(Ps)}
                    {" days."}
                  </b>
                  {" The CPM finish ("}
                  {kn(Oe.forecastFinish)}) is the programme's own remaining logic and durations as stored in the file;
                  the earned-schedule forecast ({kn(ki)}
                  {") assumes the rate measured so far (SPI(t) "}
                  {er(Oe.spiT)}) continues. Neither is a calculation error — they answer different questions. Reconcile
                  by checking whether the remaining durations in the programme reflect the rate actually being achieved.
                </div>
              </div>
            ) : (
              <p className="muted small">
                Earned-schedule forecasts assume performance continues as measured; the CPM finish is the programme's
                own remaining logic as stored. They answer different questions — both are shown.
              </p>
            )}
          </section>
        </div>
        <section className="workspace-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">RECOVERY</span>
              <h2>What it takes to hit a target</h2>
            </div>
            <div className="btn-row">
              <label className="inline-label">
                Target finish
                <input
                  type="date"
                  className="small-select"
                  value={J || new Date(Oe.plannedFinish).toISOString().slice(0, 10)}
                  onChange={(Q) => P(Q.target.value)}
                />
              </label>
              <label className="inline-label">
                Demonstrated window
                <select className="small-select" value={Y} onChange={(Q) => W(Number(Q.target.value))}>
                  {[2, 4, 6, 8, 12].map((Q) => (
                    <option key={Q} value={Q}>
                      {Q}
                      {" weeks"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="evm-kpis">
            <KpiTile label="Remaining" value={ln(Ke.remaining)} />
            <KpiTile label="Weeks left" value={Ke.weeksLeft.toFixed(1)} />
            <KpiTile label="Required per week" value={Ke.requiredPerWeek == null ? "n/a" : ln(Ke.requiredPerWeek)} />
            <KpiTile
              label={Kn ? "Estimated per week" : "Demonstrated per week"}
              value={Ke.demonstratedPerWeek == null ? "n/a" : ln(Ke.demonstratedPerWeek)}
              note={Kn ? "reconstructed history" : "recorded"}
            />
            <KpiTile
              label="Ratio"
              value={er(Ke.ratio)}
              tone={Ke.ratio == null ? "neutral" : Ke.ratio <= 1 ? "good" : Ke.ratio <= 1.25 ? "warn" : "bad"}
              note={Ke.ratio == null ? "" : Ke.ratio > 1 ? "acceleration needed" : "achievable at current pace"}
            />
          </div>
          <UiIM
            rows={[
              {
                key: "d",
                label: `${Kn ? "Estimated" : "Demonstrated"} (${Y} wk)`,
                value: Ke.demonstratedPerWeek || 0,
                color: EVM_COLOURS.ev,
              },
              {
                key: "r",
                label: "Required",
                value: Ke.requiredPerWeek || 0,
                color: Ke.ratio != null && Ke.ratio > 1 ? EVM_COLOURS.ac : EVM_COLOURS.pv,
              },
            ]}
            format={(Q) => `${Ts(Q)} ${on}/wk`}
          />
          <p className="muted small">
            {
              "Recovery levers to test in the Schedule graph tab's path analysis: which near-critical chains absorb a rate increase, which gates (Systems & equipment) block work fronts, and which activities past their planned finish carry the largest unearned budget (Progress explorer, sort by SV)."
            }
          </p>
        </section>
      </>
    ),
    Tn = He?.changes || i?.changes || [],
    Pn = Tn.filter((Q) => /approved|agreed|instructed/i.test(Q.status)),
    ks = Tn.filter((Q) => !/approved|agreed|instructed|rejected|withdrawn|closed/i.test(Q.status)),
    ti = Pn.reduce((Q, Ee) => Q + (Ee.hours || 0), 0),
    qt = Pn.reduce((Q, Ee) => Q + (Ee.cost || 0), 0),
    fi = ks.reduce((Q, Ee) => Q + (Ee.hours || 0), 0),
    Ya = ks.reduce((Q, Ee) => Q + (Ee.cost || 0), 0),
    li = O.filter((Q) => Q.projectId === X.projectId).sort((Q, Ee) => Q.reportingDate - Ee.reportingDate),
    Ca = (
      <>
        <div className="evm-kpis">
          <KpiTile label="Original BAC" value={ln(rs.bac)} />
          <KpiTile
            label="Approved changes"
            value={Ae === "cost" ? ln(qt) : `${Ts(ti)} h`}
            note={`${Pn.length} change${Pn.length === 1 ? "" : "s"}`}
          />
          <KpiTile
            label="BAC + approved"
            value={Ae === "cost" ? ln(rs.bac + qt) : `${Ts(rs.bac + ti)} h`}
            note="never mixed into the original budget"
          />
          <KpiTile
            label="Pending changes"
            value={Ae === "cost" ? ln(Ya) : `${Ts(fi)} h`}
            note={`${ks.length} pending`}
            tone={ks.length ? "warn" : "neutral"}
          />
          <KpiTile label="Snapshots" value={String(li.length)} note="saved on this device" />
        </div>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">CHANGE LOG</span>
                <h2>Changes from the data pack</h2>
              </div>
            </div>
            {Tn.length ? (
              <div className="table-scroll">
                <table className="compact-table evm-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Title</th>
                      <th>Raised</th>
                      <th>Status</th>
                      <th>Hours</th>
                      <th>Cost</th>
                      <th>Days</th>
                      <th>Activities</th>
                      <th>Owner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Tn.map((Q) => {
                      const Ee = Hm(Q.activityRefs, X);
                      return (
                        <tr
                          key={Q.id}
                          className={Ee.ids.length ? "pick" : ""}
                          onClick={() => {
                            Ee.ids.length &&
                              (T((Xe) => ({
                                ...Xe,
                                ids: Ee.ids,
                                label: `Change ${Q.id}`,
                              })),
                              m("progress"));
                          }}
                        >
                          <td>{Q.id}</td>
                          <td title={Q.notes}>{Q.title}</td>
                          <td>{Q.raised}</td>
                          <td>
                            <span
                              className={`state-label ${/approved|agreed/i.test(Q.status) ? "done" : /reject|withdraw/i.test(Q.status) ? "blocked" : "working"}`}
                            >
                              {Q.status}
                            </span>
                          </td>
                          <td>{Q.hours ?? ""}</td>
                          <td>{Q.cost ?? ""}</td>
                          <td>{Q.days ?? ""}</td>
                          <td>
                            {Ee.ids.length}{" "}
                            {Ee.unmatched.length ? (
                              <small className="rag-bad">
                                ({Ee.unmatched.length}
                                {" unmatched)"}
                              </small>
                            ) : null}
                          </td>
                          <td>{Q.owner}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">
                No changes loaded. Use the Changes sheet of the data pack (ID, title, date, status, activities,
                hours/cost/days impact).
              </p>
            )}
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">HISTORY</span>
                <h2>Snapshots of this project</h2>
              </div>
              <button className="button small" onClick={pn}>
                <Icon name="plus" size={14} />
                Save snapshot
              </button>
            </div>
            {li.length ? (
              <>
                <div className="snap-trend">
                  <div>
                    <span>SPI</span>
                    <Sparkline values={li.map((Q) => Q.spi ?? 0)} color={EVM_COLOURS.ev} />
                  </div>
                  <div>
                    <span>{Ae === "duration" ? "DPI" : "CPI"}</span>
                    <Sparkline values={li.map((Q) => Q.cpi ?? 0)} color={EVM_COLOURS.ac} />
                  </div>
                  <div>
                    <span>EV %</span>
                    <Sparkline values={li.map((Q) => Q.pctEarned)} color={EVM_COLOURS.pv} />
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="compact-table evm-table">
                    <thead>
                      <tr>
                        <th>Saved</th>
                        <th>Reporting date</th>
                        <th>Basis</th>
                        <th>EV %</th>
                        <th>SPI</th>
                        <th>CPI</th>
                        <th>SPI(t)</th>
                        <th>EAC</th>
                        <th>Forecast finish</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {li.map((Q) => (
                        <tr key={Q.id}>
                          <td>{kn(Q.at)}</td>
                          <td>{kn(Q.reportingDate)}</td>
                          <td>{Q.basis}</td>
                          <td>{Ir(Q.pctEarned, 1)}</td>
                          <td className={`rag-${Ul(Q.spi)}`}>{er(Q.spi)}</td>
                          <td className={`rag-${Q.cpi == null ? "neutral" : Ul(Q.cpi)}`}>{er(Q.cpi)}</td>
                          <td>{er(Q.spiT)}</td>
                          <td>{Q.eac == null ? "—" : Ts(Q.eac)}</td>
                          <td>{kn(Q.forecastFinish)}</td>
                          <td>
                            <button className="link-button" onClick={() => In(Q.id)}>
                              remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="muted">
                Save a snapshot after each update to build an SPI/CPI trend. Snapshots are kept in this browser only and
                tagged with the project ID.
              </p>
            )}
          </section>
        </div>
        {qe && (
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">BETWEEN PROGRAMMES</span>
                <h2>
                  {qe.from.name}
                  {" → "}
                  {qe.to.name}
                </h2>
              </div>
              <button className="link-button" onClick={() => m("compare")}>
                Full comparison →
              </button>
            </div>
            <div className="evm-kpis">
              <KpiTile
                label="Finish movement"
                value={qe.finish.slipDays == null ? "—" : `${Ra(qe.finish.slipDays)} d`}
                tone={qe.finish.slipDays == null ? "neutral" : qe.finish.slipDays <= 0 ? "good" : "bad"}
              />
              <KpiTile
                label="Progress moved"
                value={`${Ts(qe.progress.movedHours)} h`}
                note={`planned ${Ts(qe.progress.plannedMoveHours)} h${qe.progress.ratio != null ? ` · ${er(qe.progress.ratio)}×` : ""}`}
                tone={qe.progress.ratio == null ? "neutral" : Ul(qe.progress.ratio)}
              />
              <KpiTile
                label="Logic changes"
                value={String(qe.counts.logicAdded + qe.counts.logicRemoved + qe.counts.logicChanged)}
              />
              <KpiTile label="Date changes" value={String(qe.counts.dateChanges)} />
              <KpiTile
                label="Critical set"
                value={`${qe.critical.before} → ${qe.critical.after}`}
                note={`${qe.critical.joined.length} joined · ${qe.critical.left.length} left`}
              />
            </div>
          </section>
        )}
      </>
    ),
    Ji = (
      <>
        <section className="workspace-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">PROGRAMME SET</span>
              <h2>
                {n.length}
                {" of 4 programmes"}
              </h2>
            </div>
            <div className="btn-row">
              {t && !n.some((Q) => Q.file === t.file) && (
                <button className="button secondary small" onClick={nn}>
                  {"Add "}
                  {t.file.name}
                </button>
              )}
            </div>
          </div>
          <div className="prog-set">
            {n.map((Q) => (
              <div key={Q.key} className={`prog-card ${Q.role}`}>
                <div>
                  <b title={Q.file.name}>{Q.file.name}</b>
                  <small>
                    {Q.schedule.activities.filter(r0).length}
                    {" activities · data date "}
                    {kn(parseDateTime(Q.schedule.dataDate))}
                  </small>
                </div>
                <select className="small-select" value={Q.role} onChange={(Ee) => Nt(Q.key, Ee.target.value)}>
                  {Object.keys(Kd).map((Ee) => (
                    <option key={Ee} value={Ee}>
                      {Kd[Ee]}
                    </option>
                  ))}
                </select>
                <button className="link-button" onClick={() => Mt(Q.key)}>
                  remove
                </button>
              </div>
            ))}
            {n.length < 4 && (
              <FileDrop
                onFiles={(Q) => vt(Q)}
                multiple
                compact
                title="Add a programme"
                hint="baseline, previous update, target or what-if"
              />
            )}
          </div>
          <p className="muted small">
            {"Roles drive the analysis: "}
            <b>Current</b>
            {" is measured; "}
            <b>Baseline</b>
            {" supplies PV dates; "}
            <b>Previous</b>
            {" gives progress movement; "}
            <b>Target</b>/<b>What-if</b>
            {" are compared. Change a role at any time."}
          </p>
        </section>
        {n.length < 2 ? (
          <section className="workspace-card">
            <p className="muted">
              Add a second programme to compare — the Schedule graph tab's path-change comparison, revision playback and
              what-if sandbox also use this set.
            </p>
          </section>
        ) : (
          <>
            <div className="btn-row cmp-pick">
              <label className="inline-label">
                From
                <select className="small-select" value={L} onChange={(Q) => V(Q.target.value)}>
                  {n.map((Q) => (
                    <option key={Q.key} value={Q.key}>
                      {Kd[Q.role]}
                      {" · "}
                      {Q.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="inline-label">
                To
                <select className="small-select" value={_} onChange={(Q) => q(Q.target.value)}>
                  {n.map((Q) => (
                    <option key={Q.key} value={Q.key}>
                      {Kd[Q.role]}
                      {" · "}
                      {Q.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {qe && (
              <>
                <div className="evm-kpis">
                  <KpiTile
                    label="Activities"
                    value={`${qe.counts.activities[0]} → ${qe.counts.activities[1]}`}
                    note={`+${qe.counts.added} added · −${qe.counts.removed} removed`}
                  />
                  <KpiTile
                    label="Changed"
                    value={String(qe.counts.changed)}
                    note={`${qe.counts.dateChanges} dates · ${qe.counts.durationChanges} durations`}
                  />
                  <KpiTile
                    label="Logic"
                    value={String(qe.counts.logicAdded + qe.counts.logicRemoved + qe.counts.logicChanged)}
                    note={`+${qe.counts.logicAdded} · −${qe.counts.logicRemoved} · ~${qe.counts.logicChanged}`}
                  />
                  <KpiTile
                    label="Constraints / calendars"
                    value={`${qe.counts.constraintChanges} / ${qe.counts.calendarChanges}`}
                  />
                  <KpiTile
                    label="Finish"
                    value={qe.finish.slipDays == null ? "—" : `${Ra(qe.finish.slipDays)} d`}
                    note={`${kn(qe.finish.before)} → ${kn(qe.finish.after)}`}
                    tone={qe.finish.slipDays == null ? "neutral" : qe.finish.slipDays <= 0 ? "good" : "bad"}
                  />
                  <KpiTile
                    label="Progress"
                    value={`${Ir(qe.progress.before, 1)} → ${Ir(qe.progress.after, 1)}`}
                    note={`moved ${Ts(qe.progress.movedHours)} h · planned ${Ts(qe.progress.plannedMoveHours)} h`}
                    tone={qe.progress.ratio == null ? "neutral" : Ul(qe.progress.ratio)}
                  />
                </div>
                {qe.notes.length > 0 && <p className="muted small">{qe.notes.join(" ")}</p>}
                <div className="evm-grid two">
                  <section className="workspace-card">
                    <div className="card-heading">
                      <div>
                        <span className="step-kicker">MILESTONE TREND</span>
                        <h2>Finish dates across the set</h2>
                      </div>
                    </div>
                    <div className="table-scroll">
                      <table className="compact-table evm-table">
                        <thead>
                          <tr>
                            <th>Milestone</th>
                            {n.map((Q) => (
                              <th key={Q.key}>{Kd[Q.role]}</th>
                            ))}
                            <th>Movement</th>
                          </tr>
                        </thead>
                        <tbody>
                          {St.slice(0, 40).map((Q) => (
                            <tr
                              key={Q.id}
                              className="pick"
                              onClick={() => {
                                (T((Ee) => ({
                                  ...Ee,
                                  ids: [Q.id],
                                  label: Q.name,
                                })),
                                  m("progress"));
                              }}
                            >
                              <td title={Q.id}>{Q.name}</td>
                              {Q.dates.map((Ee) => (
                                <td key={Ee.key}>
                                  {kn(Ee.finish, false)}
                                  {Ee.actual ? " ✓" : ""}
                                </td>
                              ))}
                              <td
                                className={
                                  Q.slipDays == null
                                    ? ""
                                    : Q.slipDays > 0
                                      ? "rag-bad"
                                      : Q.slipDays < 0
                                        ? "rag-good"
                                        : ""
                                }
                              >
                                {Q.slipDays == null ? "—" : `${Ra(Q.slipDays)} d`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                  <section className="workspace-card">
                    <div className="card-heading">
                      <div>
                        <span className="step-kicker">LOGIC CHANGES</span>
                        <h2>
                          {qe.logic.length}
                          {" relationship changes"}
                        </h2>
                      </div>
                    </div>
                    {qe.logic.length ? (
                      <div className="table-scroll">
                        <table className="compact-table evm-table">
                          <thead>
                            <tr>
                              <th>Change</th>
                              <th>Predecessor</th>
                              <th>Successor</th>
                              <th>Before</th>
                              <th>After</th>
                            </tr>
                          </thead>
                          <tbody>
                            {qe.logic.slice(0, 200).map((Q, Ee) => (
                              <tr
                                key={Ee}
                                className="pick"
                                onClick={() => {
                                  (T((Xe) => ({
                                    ...Xe,
                                    ids: [Q.predecessorId, Q.successorId],
                                    label: `${Q.predecessorId} → ${Q.successorId}`,
                                  })),
                                    m("progress"));
                                }}
                              >
                                <td>
                                  <span
                                    className={`state-label ${Q.kind === "added" ? "done" : Q.kind === "removed" ? "blocked" : "working"}`}
                                  >
                                    {Q.kind}
                                  </span>
                                </td>
                                <td>{Q.predecessorId}</td>
                                <td>{Q.successorId}</td>
                                <td>{Q.before}</td>
                                <td>{Q.after}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="muted">No logic changes between these two programmes.</p>
                    )}
                  </section>
                </div>
                <section className="workspace-card">
                  <div className="card-heading">
                    <div>
                      <span className="step-kicker">ACTIVITY CHANGES</span>
                      <h2>
                        {qe.changes.length}
                        {" activities added, removed or changed (largest finish movement first)"}
                      </h2>
                    </div>
                  </div>
                  <div className="table-scroll tall">
                    <table className="compact-table evm-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Activity</th>
                          <th>Kind</th>
                          <th>Start</th>
                          <th>Finish</th>
                          <th>Duration</th>
                          <th>Progress</th>
                          <th>Critical</th>
                          <th>Other changes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {qe.changes.slice(0, 500).map((Q) => (
                          <tr
                            key={Q.id + Q.kind}
                            className="pick"
                            onClick={() => {
                              (T((Ee) => ({
                                ...Ee,
                                ids: [Q.id],
                                label: Q.id,
                              })),
                                m("progress"));
                            }}
                          >
                            <td>{Q.id}</td>
                            <td title={Q.name}>{Q.name}</td>
                            <td>
                              <span
                                className={`state-label ${Q.kind === "added" ? "done" : Q.kind === "removed" ? "blocked" : "working"}`}
                              >
                                {Q.kind}
                              </span>
                            </td>
                            <td className={Q.startSlipDays != null && Q.startSlipDays > 0 ? "rag-bad" : ""}>
                              {Q.startSlipDays == null ? "" : `${Ra(Q.startSlipDays, 1)} d`}
                            </td>
                            <td
                              className={
                                Q.finishSlipDays != null && Q.finishSlipDays > 0
                                  ? "rag-bad"
                                  : Q.finishSlipDays != null && Q.finishSlipDays < 0
                                    ? "rag-good"
                                    : ""
                              }
                            >
                              {Q.finishSlipDays == null ? "" : `${Ra(Q.finishSlipDays, 1)} d`}
                            </td>
                            <td>{Q.durationDeltaHours == null ? "" : `${Ra(Q.durationDeltaHours)} h`}</td>
                            <td>{Q.progressDelta == null ? "" : `${Ra(Q.progressDelta)} %`}</td>
                            <td>
                              {Q.wasCritical === Q.isCritical
                                ? Q.isCritical
                                  ? "yes"
                                  : ""
                                : Q.isCritical
                                  ? "joined"
                                  : "left"}
                            </td>
                            <td className="muted">
                              {Q.changes
                                .filter((Ee) => !["Start", "Finish", "Duration", "% complete"].includes(Ee.field))
                                .map((Ee) => `${Ee.field}: ${Ee.before} → ${Ee.after}`)
                                .join("; ")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </>
    ),
    Na = (Q) => `${X.projectId}|${Q.code}|${Q.activityId || ""}`,
    _r = (
      <>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">DATA PACK</span>
                <h2>{i ? i.fileName : "No data pack loaded"}</h2>
              </div>
              <button className="button secondary small" onClick={xt}>
                <Icon name="download" size={14} />
                Template (prefilled)
              </button>
            </div>
            {i ? (
              <>
                <p className="muted">
                  {sn}
                  {" · sheets read: "}
                  {i.sheetsRead.join(", ") || "none"}
                </p>
                {i.warnings.length > 0 && (
                  <details className="warn-details">
                    <summary>
                      {i.warnings.length}
                      {" reading warning"}
                      {i.warnings.length === 1 ? "" : "s"}
                    </summary>
                    <ul className="flag-list">
                      {i.warnings.slice(0, 80).map((Q, Ee) => (
                        <li key={Ee} className="warn">
                          {Q}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : (
              <p className="muted">
                Budgets, period ledger (timesheets), resource plan, system and equipment gates and changes come from the
                Excel data pack. Download the prefilled template, fill the purple columns, drop it here.
              </p>
            )}
            <FileDrop
              onFiles={(Q) => Q[0] && Qe(Q[0])}
              compact
              title={i ? "Replace the data pack" : "Drop the filled data pack"}
              hint="Excel (.xlsx) or CSV with the template's headers — read on this device"
              accept=".xlsx,.xlsm,.csv,.txt"
            />
            {o && (
              <p className="muted small">
                {"File: "}
                {o.name}
                {" · "}
                {(o.size / 1024).toFixed(0)}
                {" KB"}
              </p>
            )}
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">RECONCILIATION</span>
                <h2>Pack against programme</h2>
              </div>
            </div>
            {tt ? (
              <div className="kv-grid">
                <div className="kv">
                  <span>Budget rows</span>
                  <b>
                    {tt.budgets.matched}
                    {" matched of "}
                    {tt.budgets.rows}
                  </b>
                  <small>
                    {tt.budgets.withHours}
                    {" with hours ("}
                    {Ts(tt.budgets.hoursTotal)}
                    {" h) · "}
                    {tt.budgets.withCost}
                    {" with cost ("}
                    {Ts(tt.budgets.costTotal)})
                  </small>
                </div>
                <div className="kv">
                  <span>Unmatched budget IDs</span>
                  <b className={tt.budgets.unmatched.length ? "rag-bad" : ""}>{tt.budgets.unmatched.length}</b>
                  <small>
                    {tt.budgets.unmatched.slice(0, 12).join(", ")}
                    {tt.budgets.unmatched.length > 12 ? "…" : ""}
                  </small>
                </div>
                <div className="kv">
                  <span>Duplicate budget rows</span>
                  <b className={tt.budgets.duplicates.length ? "rag-bad" : ""}>{tt.budgets.duplicates.length}</b>
                  <small>{tt.budgets.duplicates.slice(0, 12).join(", ")}</small>
                </div>
                <div className="kv">
                  <span>Ledger records</span>
                  <b>
                    {tt.ledger.matched}
                    {" matched of "}
                    {tt.ledger.rows}
                  </b>
                  <small>
                    {tt.ledger.firstDate || "—"}
                    {" → "}
                    {tt.ledger.lastDate || "—"}
                    {" · earned "}
                    {Ts(tt.ledger.earnedTotal)}
                    {" h · actual "}
                    {Ts(tt.ledger.actualTotal)}
                    {" h"}
                  </small>
                </div>
                <div className="kv">
                  <span>Ledger issues</span>
                  <b className={tt.ledger.unmatched.length || tt.ledger.duplicates ? "rag-bad" : ""}>
                    {tt.ledger.unmatched.length}
                    {" unmatched IDs · "}
                    {tt.ledger.duplicates}
                    {" duplicate keys"}
                  </b>
                  <small>{tt.ledger.unmatched.slice(0, 10).join(", ")}</small>
                </div>
                <div className="kv">
                  <span>Systems / changes</span>
                  <b>
                    {tt.systems.matched}/{tt.systems.rows}
                    {" · "}
                    {tt.changes.matched}/{tt.changes.rows}
                    {" linked"}
                  </b>
                  <small>{[...tt.systems.unmatchedRefs, ...tt.changes.unmatchedRefs].slice(0, 8).join("; ")}</small>
                </div>
                {tt.warnings.map((Q, Ee) => (
                  <div key={Ee} className="kv warn">
                    <span>Warning</span>
                    <b>{Q}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Load a data pack to see matching, duplicates and totals.</p>
            )}
          </section>
        </div>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">{"COVERAGE & SOURCES"}</span>
                <h2>What each number is built from</h2>
              </div>
            </div>
            <div className="kv-grid">
              <div className="kv">
                <span>Activities in scope</span>
                <b>{rs.total}</b>
                <small>
                  {de.length}
                  {" tasks/milestones (WBS summaries excluded)"}
                  {De ? ` · ${Pt.length} in the current filter` : ""}
                </small>
              </div>
              <div className="kv">
                <span>Budget coverage</span>
                <b>
                  {"cost "}
                  {Ie.coverage.cost}
                  {" · hours "}
                  {Ie.coverage.hours}
                  {" · duration "}
                  {Ie.coverage.duration}
                </b>
                <small>
                  {"activities carrying a budget in each basis; the chosen basis is "}
                  {Ae}
                </small>
              </div>
              <div className="kv">
                <span>Planned value</span>
                <b>{rs.pvSource}</b>
                <small>
                  {Ie.coverage.baselineDated}
                  {" activities with baseline dates"}
                </small>
              </div>
              <div className="kv">
                <span>Earned value history</span>
                <b>{rs.evSource}</b>
                <small>
                  {Ie.coverage.ledgerActivities}
                  {" activities with ledger records ("}
                  {Ie.coverage.ledgerRecords}
                  {" records)"}
                </small>
              </div>
              <div className="kv">
                <span>{Ae === "duration" ? "Elapsed" : "Actuals"}</span>
                <b>{rs.acSource}</b>
                <small>
                  {Ie.coverage.assignments}
                  {" resource assignments in the file"}
                </small>
              </div>
              <div className="kv">
                <span>Reporting date</span>
                <b>{kn(rs.reportingDate)}</b>
                <small>
                  {S
                    ? "overridden on screen"
                    : X.dataDate
                      ? "the programme's data date"
                      : "latest actual date (no data date in the file)"}
                </small>
              </div>
            </div>
            <h4>Formulas</h4>
            <ul className="formula-list">
              <li>
                PV = Σ BAC × (working hours from planned start to min(t, planned finish) ÷ planned working hours), per
                activity calendar
              </li>
              <li>EV = Σ BAC × earned % (earning rule; default the programme's % complete)</li>
              <li>
                {"AC = Σ recorded actual "}
                {Ae === "cost" ? "cost" : "hours"}
                {" (ledger first, then data-pack actuals, then assignments)"}
                {Ae === "duration" ? "; duration basis: working hours elapsed since actual start" : ""}
              </li>
              <li>SV = EV − PV · CV = EV − AC · SPI = EV ÷ PV · CPI = EV ÷ AC — all from totals, never averaged</li>
              <li>
                ETC = BAC − EV (or ÷ CPI, ÷ CPI×SPI) · EAC = AC + ETC · VAC = BAC − EAC · TCPI = (BAC − EV) ÷ (BAC − AC)
              </li>
              <li>
                ES = instant at which cumulative PV equals today's EV (exact calendar) · AT = reporting date − plan
                start · SPI(t) = ES ÷ AT · IEAC(t) = PD ÷ SPI(t)
              </li>
            </ul>
            <h4>Limits</h4>
            <ul className="formula-list">
              <li>
                This is not an EVMS-compliant system: it reports from the files supplied and says where values are
                reconstructed or missing.
              </li>
              <li>Actuals are what the pack calls actuals; commitments and payments are not mixed in.</li>
              <li>Without a baseline, PV follows current dates and SV only measures slippage inside this update.</li>
              <li>Reconstructed histories (no ledger) are uniform over working time between actual dates.</li>
            </ul>
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">EXCEPTIONS</span>
                <h2>
                  {Bi.length}
                  {" exceptions"}
                  {De ? " in this filter" : ""}
                </h2>
              </div>
            </div>
            {Bi.length ? (
              <div className="table-scroll tall">
                <table className="compact-table evm-table">
                  <thead>
                    <tr>
                      <th>Severity</th>
                      <th>Exception</th>
                      <th>Owner</th>
                      <th>Action</th>
                      <th>Due</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Bi.slice(0, 300).map((Q, Ee) => {
                      const Xe = Na(Q),
                        Lt = oe[Xe];
                      return (
                        <tr key={Ee} className={Lt?.status === "done" ? "dim" : ""}>
                          <td>
                            <span
                              className={`state-label ${Q.severity === "error" ? "blocked" : Q.severity === "warning" ? "working" : ""}`}
                            >
                              {Q.severity}
                            </span>
                          </td>
                          <td
                            className={Q.activityId ? "pick" : ""}
                            onClick={() => {
                              Q.activityId &&
                                (M(Q.activityId),
                                T((Nn) => ({
                                  ...Nn,
                                  search: Q.activityId,
                                })),
                                m("progress"));
                            }}
                          >
                            {Q.message}
                          </td>
                          <td>
                            <input
                              className="cell-input"
                              value={Lt?.owner || ""}
                              placeholder="owner"
                              onChange={(Nn) =>
                                Fe(Xe, {
                                  owner: Nn.target.value,
                                })
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="cell-input wide"
                              value={Lt?.action || ""}
                              placeholder="action"
                              onChange={(Nn) =>
                                Fe(Xe, {
                                  action: Nn.target.value,
                                })
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="date"
                              className="cell-input"
                              value={Lt?.due || ""}
                              onChange={(Nn) =>
                                Fe(Xe, {
                                  due: Nn.target.value,
                                })
                              }
                            />
                          </td>
                          <td>
                            <button
                              className="link-button"
                              onClick={() =>
                                Fe(Xe, {
                                  status: Lt?.status === "done" ? "open" : "done",
                                })
                              }
                            >
                              {Lt?.status === "done" ? "done ✓" : "open"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted good">No exceptions.</p>
            )}
            <p className="muted small">
              Owner/action/due are kept in this browser (per project and exception) and included in the Excel workbook.
            </p>
          </section>
        </div>
      </>
    ),
    Bo = (
      <>
        <div className="evm-grid two">
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">PDF</span>
                <h2>Branded EVM report</h2>
              </div>
            </div>
            <div className="section-picker">
              {Object.keys($).map((Q) => (
                <label key={Q} className="toggle-line">
                  <input
                    type="checkbox"
                    checked={$[Q]}
                    onChange={(Ee) =>
                      ee((Xe) => ({
                        ...Xe,
                        [Q]: Ee.target.checked,
                      }))
                    }
                  />
                  <span>
                    <b>
                      {
                        {
                          overview: "Overview & KPIs",
                          curves: "S-curves & period values",
                          labour: "Labour & productivity",
                          progress: "Progress by group",
                          systems: "Systems & equipment",
                          forecast: "Forecast & recovery",
                          compare: "Programme comparison",
                          changes: "Changes & history",
                          assurance: "Data, formulas & limits",
                        }[Q]
                      }
                    </b>
                  </span>
                </label>
              ))}
            </div>
            <div className="btn-row">
              <button className="button" onClick={Sn}>
                <Icon name="download" size={15} />
                Export PDF (A4 landscape)
              </button>
              <span className="muted small">
                {"Prepared by "}
                {preparedByText() || "—"}
                {" · vector charts"}
                {De ? " · includes the filtered view" : ""}
              </span>
            </div>
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">{"EXCEL & CSV"}</span>
                <h2>Workbook and data</h2>
              </div>
            </div>
            <ul className="formula-list">
              <li>
                <b>EVM workbook</b>
                {": KPIs, activity table, period series, rollups by "}
                {Et.find((Q) => Q.id === z)?.label}, exceptions with owners/actions, reconciliation, readiness matrix,
                comparison and milestone trend, snapshots.
              </li>
              <li>
                <b>Series CSV</b>: cumulative and period PV/EV/AC/EAC/early/late.
              </li>
              <li>
                <b>Activities CSV</b>: per-activity EVM values with derivation flags.
              </li>
            </ul>
            <div className="btn-row">
              <button className="button" onClick={os}>
                <Icon name="download" size={15} />
                EVM workbook (.xlsx)
              </button>
              <button className="button secondary" onClick={bn}>
                Series CSV
              </button>
              <button className="button secondary" onClick={Gn}>
                Activities CSV
              </button>
              <button className="button secondary" onClick={xt}>
                Data pack template
              </button>
            </div>
          </section>
        </div>
      </>
    );
  return (
    <div className="view-shell evm-view">
      <p className="view-intro">
        Earned value, labour and delivery intelligence on the loaded programme set. Missing data is reported as missing,
        every ratio is recomputed from totals, and reconstructed histories are flagged.
      </p>
      {Jr}
      {oo}
      {g === "overview" && gs}
      {g === "compare" && Ji}
      {g === "progress" && Be}
      {g === "labour" && pt}
      {g === "curves" && Zt}
      {g === "systems" && an}
      {g === "forecast" && un}
      {g === "changes" && Ca}
      {g === "assurance" && _r}
      {g === "reports" && Bo}
    </div>
  );
}
export { EvmView };
