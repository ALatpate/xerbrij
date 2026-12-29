import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { setActiveSchedule, updateEvmSession, useActiveSchedule } from "../app/session.js";
import { readScheduleFile } from "../readers/index.js";
import { GanttCanvas } from "../ui/gantt-canvas.jsx";
import { dx } from "../ui/charts.jsx";
import { readDcmaSettings } from "../quality/settings.js";
import { RISK_DEFAULTS, ad, simulateRisk } from "../risk/simulate.js";
import { createRiskWorker } from "../risk/worker-client.js";
import { riskPdf } from "../reports/risk-pdf.js";
import { nI, riskReportPage, tI } from "../reports/risk-html.js";
import { riskWorkbook } from "../reports/risk-xlsx.js";
import { readRiskRegister, riskRegisterTemplate, suggestTargets } from "../risk/register.js";
import { FileDrop, Icon, downloadFile } from "../ui/shell.jsx";
import { BLOOD } from "../risk/blood.js";
const Lw = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  Ar = (t) =>
    t
      ? new Date(t).toLocaleDateString(undefined, {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })
      : "—",
  qf = (t) => (t > 0 ? `+${t}` : `${t}`);
function runRisk(t, e, n) {
  return new Promise((i, o) => {
    let r;
    try {
      r = new createRiskWorker();
    } catch (c) {
      o(new Error(`worker could not start: ${c.message}`));
      return;
    }
    ((r.onmessage = (c) => {
      c.data.type === "progress"
        ? n(c.data.pct || 0)
        : c.data.type === "done"
          ? (r.terminate(), i(c.data.result))
          : (r.terminate(), o(new Error(c.data.message || "Simulation failed")));
    }),
      (r.onerror = (c) => {
        (r.terminate(),
          o(new Error(`worker error: ${c.message || "no details"}${c.lineno ? ` (line ${c.lineno})` : ""}`)));
      }),
      (r.onmessageerror = () => {
        (r.terminate(), o(new Error("worker could not read the schedule (message error)")));
      }));
    try {
      r.postMessage({
        schedule: t,
        config: e,
        wasm: BLOOD.b64,
      });
    } catch (c) {
      (r.terminate(), o(new Error(`schedule could not be sent to the worker: ${c.message}`)));
    }
  });
}
async function bI(t, e, n, i) {
  let o = null;
  for (let r = 0; r < 2; r++)
    try {
      return await runRisk(t, e, n);
    } catch (c) {
      if (((o = c), /^worker|message error|could not be sent/.test(o.message))) {
        (i?.(
          `Background worker problem (${o.message}); ${r === 0 ? "retrying" : "running on the main thread instead"}.`,
        ),
          await new Promise((d) => setTimeout(d, 250)));
        continue;
      }
      throw o;
    }
  return (await new Promise((r) => setTimeout(r, 30)), simulateRisk(t, e, n, BLOOD.b64));
}
const Zx = "xerbrij.qsra.mode.v1";
function wI() {
  try {
    return localStorage.getItem(Zx) === "with" ? "with" : "without";
  } catch {
    return "without";
  }
}
function xI(t) {
  try {
    localStorage.setItem(Zx, t);
  } catch {}
}
function UiJI({ label: t, children: e }) {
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
        aria-expanded={!!n}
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
function Uw({ mode: t, onChange: e }) {
  return (
    <div className="mode-row">
      <div className="seg-toggle" role="radiogroup" aria-label="Analysis mode">
        <button
          type="button"
          role="radio"
          aria-checked={t === "without"}
          className={t === "without" ? "active" : ""}
          onClick={() => e("without")}
        >
          Without risk register
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={t === "with"}
          className={t === "with" ? "active" : ""}
          onClick={() => e("with")}
        >
          With risk register
        </button>
      </div>
      <UiJI label="What is the difference between the two modes?">
        <b>Without risk register</b>Duration uncertainty only: every remaining duration is ranged between the optimistic
        and pessimistic percentages. Nothing to prepare — just the programme.<b>With risk register</b>Those same ranges
        plus the risk events from your completed register: the chance each one happens, its minimum / likely / maximum
        delay, the activities it hits, and pre- vs post-mitigation values. Adds risk drivers, the risk-adjusted Gantt
        and the three scenarios side by side. Download the Excel template, fill it in, upload it with the programme.
      </UiJI>
    </div>
  );
}
function Ow({ id: t, step: e, title: n, dropTitle: i, hint: o, accept: r, file: c, summary: d, busy: u, onFiles: f }) {
  const A = React.useRef(null);
  return (
    <div className={`upload-tile ${c ? "done" : ""}`} data-tile={t}>
      <div className="tile-head">
        <span className="tile-step">{e}</span>
        <strong>{n}</strong>
      </div>
      {c ? (
        <div className="tile-loaded">
          <span className="tile-check">
            <Icon name="check" size={14} />
          </span>
          <div>
            <b title={c.name}>{c.name}</b>
            <small>{u ? "Reading…" : d}</small>
          </div>
          <button type="button" className="button secondary small" onClick={() => A.current?.click()}>
            Replace
          </button>
          <input
            ref={A}
            type="file"
            hidden
            accept={r}
            onChange={(p) => {
              (f(Array.from(p.target.files || [])), (p.target.value = ""));
            }}
          />
        </div>
      ) : (
        <FileDrop onFiles={f} compact title={i} hint={o} accept={r} />
      )}
    </div>
  );
}
function RiskView() {
  const t = useActiveSchedule(),
    [e, n] = React.useState(wI),
    i = (ge) => {
      (n(ge), xI(ge));
    },
    [o, r] = React.useState(false),
    [c, d] = React.useState(null),
    [u, f] = React.useState(null),
    [A, p] = React.useState(null),
    [g, m] = React.useState(RISK_DEFAULTS),
    [w, v] = React.useState(null),
    [y, x] = React.useState(null),
    [k, j] = React.useState(false),
    [S, N] = React.useState(false),
    [D, T] = React.useState(true),
    [I, M] = React.useState([]),
    [z, U] = React.useState(0),
    [O, re] = React.useState(false),
    [oe, ie] = React.useState(0),
    [J, P] = React.useState(""),
    [Y, W] = React.useState(""),
    [L, V] = React.useState(tI),
    [_, q] = React.useState(true),
    $ = I[z] || null,
    ee = !!y?.risks.some((ge) => ge.post && ge.targets.length),
    te = e === "with" && y ? "register" : "uncertainty",
    G = !A || (e === "with" && !w && !o);
  async function Z(ge) {
    if (ge[0]) {
      (f(ge[0]), M([]), W(""));
      try {
        const nt = await readScheduleFile(ge[0]);
        (p(nt), setActiveSchedule(ge[0], nt), w && nt.schedule && x(suggestTargets(w, nt.schedule)));
      } catch (nt) {
        (p(null), f(null), x(null), W(nt instanceof Error ? nt.message : String(nt)));
      }
    }
  }
  async function le(ge) {
    if (ge[0]) {
      (j(true), W(""), d(ge[0]), M([]));
      try {
        const nt = await readRiskRegister(ge[0]);
        nt.errors.length
          ? (v(null), x(null), d(null), W(`Risk register: ${nt.errors.join(" ")}`))
          : (v(nt),
            A?.schedule ? x(suggestTargets(nt, A.schedule)) : x(null),
            m(($t) => ({
              ...$t,
              basis: "register",
            })));
      } catch (nt) {
        (v(null), x(null), d(null), W(nt instanceof Error ? nt.message : String(nt)));
      } finally {
        j(false);
      }
    }
  }
  function ye() {
    (v(null),
      x(null),
      d(null),
      r(true),
      m((ge) => ({
        ...ge,
        basis: "uncertainty",
        mitigation: "pre",
      })));
  }
  function ae() {
    (p(null), f(null), M([]), x(null), r(false), W(""));
  }
  const we = () =>
    downloadFile(
      riskRegisterTemplate(A?.schedule || null, {
        optimisticPct: g.optimisticPct,
        pessimisticPct: g.pessimisticPct,
        distribution: g.distribution,
      }),
      `risk-register-template${A?.schedule ? `-${A.schedule.projectId || "project"}` : ""}.xlsx`,
      Lw,
    );
  async function xe() {
    if (!A?.schedule) return;
    (re(true), ie(0), W(""), M([]), U(0));
    const ge = y
        ? {
            risks: y.risks,
            uncertainty: [...y.uncertainty.entries()],
          }
        : null,
      nt = [],
      $t = te === "register" && !!ge;
    D && $t
      ? (nt.push({
          ...g,
          basis: "uncertainty",
          register: null,
        }),
        nt.push({
          ...g,
          basis: "register",
          mitigation: "pre",
          register: ge,
        }),
        ee &&
          nt.push({
            ...g,
            basis: "register",
            mitigation: "post",
            register: ge,
          }))
      : nt.push({
          ...g,
          basis: $t ? "register" : "uncertainty",
          register: $t ? ge : null,
          mitigation: $t ? g.mitigation : "pre",
        });
    try {
      const Et = [];
      for (let De = 0; De < nt.length; De++)
        (P(nt.length > 1 ? `Scenario ${De + 1} of ${nt.length}` : ""),
          Et.push(
            await bI(
              A.schedule,
              nt[De],
              (Ge) => ie(Math.round(((De + Ge / 100) / nt.length) * 100)),
              (Ge) => P(Ge),
            ),
          ));
      M(Et);
      const Gt = D && $t ? (g.mitigation === "post" && ee ? 2 : 1) : 0;
      (U(Gt),
        updateEvmSession({
          qsra: Et[Gt] || Et[0] || null,
          qsraProject: A.schedule.projectId,
        }));
    } catch (Et) {
      W(Et instanceof Error ? Et.message : String(Et));
    } finally {
      (re(false), P(""));
    }
  }
  const [Je, $e] = React.useState(""),
    X = () => (A?.schedule?.projectId || "project").toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
    He = async () => {
      if (!(!$ || !A?.schedule)) {
        ($e("pdf"), await new Promise((ge) => setTimeout(ge, 20)));
        try {
          downloadFile(
            riskPdf({
              schedule: A.schedule,
              sourceName: u?.name || "source",
              result: $,
              scenarios: I,
              mapping: y,
              sections: L,
              dcmaSettings: readDcmaSettings(),
              preparedBy: preparedByText(),
            }),
            `${X()}-schedule-risk-analysis.pdf`,
            "application/pdf",
          );
        } catch (ge) {
          W(`PDF export failed: ${ge.message}`);
        } finally {
          $e("");
        }
      }
    },
    tt = () => {
      if (!$ || !A?.schedule) return;
      const ge = riskReportPage({
          schedule: A.schedule,
          sourceName: u?.name || "source",
          result: $,
          scenarios: I,
          mapping: y,
          sections: L,
          preparedBy: preparedByText(),
        }),
        nt = new Blob([ge], {
          type: "text/html",
        }),
        $t = URL.createObjectURL(nt);
      (window.open($t, "_blank") || downloadFile(new TextEncoder().encode(ge), `${X()}-qsra-report.html`, "text/html"),
        setTimeout(() => URL.revokeObjectURL($t), 6e4));
    },
    je = () => {
      !$ ||
        !A?.schedule ||
        downloadFile(
          riskWorkbook(A.schedule, $, {
            includeQuality: _,
            scenarios: I,
            mapping: y,
            sourceName: u?.name || "source",
            dcmaSettings: readDcmaSettings(),
            preparedBy: preparedByText(),
          }),
          `${X()}-qsra-workbook.xlsx`,
          Lw,
        );
    },
    Ae = ($ && Math.max(...$.histogram.map((ge) => ge.count))) || 1,
    Ie = $ ? Math.max(0.001, ...$.criticality.map((ge) => Math.abs(ge.sensitivity))) : 1,
    de = ["#6c3ff0", "#140b2e", "#0fb5a0"],
    ze = React.useMemo(() => {
      if (!I.length) return null;
      const ge = Math.min(...I.map(($t) => $t.range.minMs)),
        nt = Math.max(...I.map(($t) => $t.range.maxMs));
      return {
        minMs: ge,
        maxMs: nt,
        span: Math.max(1, nt - ge),
      };
    }, [I]),
    Pe = (ge) => (ze ? 20 + ((ge - ze.minMs) / ze.span) * 560 : 20);
  return (
    <div className="view-shell">
      <p className="view-intro">
        Monte Carlo completion analysis on the schedule's own logic, calendars and progress — Latin Hypercube sampling,
        Iman–Conover correlation, optional risk register. Runs on this device.
      </p>
      {G ? (
        <section className="workspace-card landing-card">
          <div className="card-heading">
            <div>
              <span className="step-kicker">SCHEDULE RISK</span>
              <h2>{e === "with" ? "Load a programme and its risk register" : "Load a programme"}</h2>
            </div>
            <button className="button secondary small" onClick={we}>
              <Icon name="download" size={15} />
              Risk register template (Excel){A?.schedule ? " — pre-filled" : ""}
            </button>
          </div>
          <div className="mode-head">
            <span>Analysis mode</span>
            <Uw mode={e} onChange={i} />
          </div>
          {t && !A && (
            <div className="use-loaded">
              <Icon name="file" size={16} />
              <div>
                <b>{t.file.name}</b>
                <small>loaded in another tab</small>
              </div>
              <button
                className="button small"
                onClick={() => {
                  (f(t.file),
                    p(t.analysis),
                    M([]),
                    W(""),
                    w && t.analysis.schedule && x(suggestTargets(w, t.analysis.schedule)));
                }}
              >
                Use this programme
              </button>
            </div>
          )}
          {e === "without" ? (
            <FileDrop onFiles={Z} />
          ) : (
            <>
              <div className="dual-drop">
                <Ow
                  id="schedule"
                  step="1"
                  title="Programme"
                  dropTitle="Drop the schedule"
                  hint="MPP, XER, P6 XML, MSP XML/MPX, GAN, JSON or CSV — processed on this device"
                  file={u}
                  summary={
                    A?.schedule
                      ? `${A.schedule.activities.filter((ge) => !ge.summary).length} activities · ${A.schedule.projectName || A.schedule.projectId}`
                      : A
                        ? A.label
                        : "Reading…"
                  }
                  onFiles={Z}
                />
                <Ow
                  id="register"
                  step="2"
                  title="Completed risk register"
                  dropTitle="Drop the completed risk register"
                  hint="The filled-in Excel template (or a CSV with the same columns) — one row per risk"
                  accept=".xlsx,.xlsm,.csv,.txt"
                  file={c}
                  busy={k}
                  summary={
                    w
                      ? `${w.risks.length} risk${w.risks.length === 1 ? "" : "s"} read${w.uncertainties.length ? ` · ${w.uncertainties.length} activity range${w.uncertainties.length === 1 ? "" : "s"}` : ""}${A?.schedule ? "" : " — mapped once the programme is in"}`
                      : ""
                  }
                  onFiles={le}
                />
              </div>
              <p className="landing-note">
                Upload in any order — the analysis opens as soon as both files are in.
                {A && !w ? (
                  <>
                    {" No register to hand? "}
                    <button type="button" className="link-button" onClick={() => r(true)}>
                      Continue with the programme only
                    </button>
                    {" and add it later."}
                  </>
                ) : null}
              </p>
            </>
          )}
          {Y && (
            <div className="error-banner">
              <Icon name="warning" />
              <div>
                <strong>Problem</strong>
                <p>{Y}</p>
              </div>
            </div>
          )}
        </section>
      ) : (
        A && (
          <>
            <section className="workspace-card">
              <div className="card-heading">
                <div>
                  <span className="step-kicker">RISK INPUTS</span>
                  <h2>{A.schedule?.projectName}</h2>
                </div>
                <button className="button secondary small" onClick={ae}>
                  Use another schedule
                </button>
              </div>
              <div className="mode-head">
                <span>Analysis mode</span>
                <Uw
                  mode={e}
                  onChange={(ge) => {
                    (i(ge), M([]), ge === "with" && r(true));
                  }}
                />
                {e === "with" && !y && (
                  <small className="mode-hint">
                    {w ? "register read — mapping…" : "upload the completed register below to include its risks"}
                  </small>
                )}
              </div>
              <div className="qsra-inputs">
                <label>
                  Mitigation
                  <select
                    value={g.mitigation}
                    disabled={te !== "register" || !ee}
                    onChange={(ge) =>
                      m({
                        ...g,
                        mitigation: ge.target.value,
                      })
                    }
                  >
                    <option value="pre">Pre-mitigation values</option>
                    <option value="post">Post-mitigation values</option>
                  </select>
                </label>
                <label>
                  Iterations
                  <input
                    type="number"
                    min={100}
                    max={5e4}
                    step={500}
                    value={g.iterations}
                    onChange={(ge) =>
                      m({
                        ...g,
                        iterations: Number(ge.target.value) || 5e3,
                      })
                    }
                  />
                </label>
                <label>
                  Distribution
                  <select
                    value={g.distribution}
                    onChange={(ge) =>
                      m({
                        ...g,
                        distribution: ge.target.value,
                      })
                    }
                  >
                    <option value="pert">PERT (beta)</option>
                    <option value="triangular">Triangular</option>
                    <option value="uniform">Uniform</option>
                    <option value="lognormal">Lognormal</option>
                  </select>
                </label>
                <label>
                  Optimistic %
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={g.optimisticPct}
                    onChange={(ge) =>
                      m({
                        ...g,
                        optimisticPct: Number(ge.target.value) || 90,
                      })
                    }
                  />
                </label>
                <label>
                  Pessimistic %
                  <input
                    type="number"
                    min={100}
                    max={400}
                    value={g.pessimisticPct}
                    onChange={(ge) =>
                      m({
                        ...g,
                        pessimisticPct: Number(ge.target.value) || 130,
                      })
                    }
                  />
                </label>
                <label>
                  Correlation
                  <input
                    type="number"
                    min={0}
                    max={0.95}
                    step={0.05}
                    value={g.correlation}
                    onChange={(ge) =>
                      m({
                        ...g,
                        correlation: Number(ge.target.value),
                      })
                    }
                  />
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={D}
                    disabled={te !== "register"}
                    onChange={(ge) => T(ge.target.checked)}
                  />
                  {" Compare without / pre / post"}
                </label>
                <button className="button primary" onClick={xe} disabled={O}>
                  {O ? `Simulating ${oe}%${J ? ` · ${J}` : ""}` : "Run simulation"}
                </button>
              </div>
              {O && (
                <div className="qsra-progress">
                  <span
                    style={{
                      width: `${oe}%`,
                    }}
                  />
                </div>
              )}
              {Y && (
                <div className="error-banner">
                  <Icon name="warning" />
                  <div>
                    <strong>Problem</strong>
                    <p>{Y}</p>
                  </div>
                </div>
              )}
            </section>
            {e === "with" && (
              <section className="workspace-card register-card">
                <div className="card-heading">
                  <div>
                    <span className="step-kicker">RISK REGISTER</span>
                    <h2>{w ? w.fileName : "Upload the completed risk register"}</h2>
                  </div>
                  <div className="btn-row">
                    <button className="button secondary small" onClick={we}>
                      <Icon name="download" size={15} />
                      Excel template{A.schedule ? " (pre-filled with this schedule)" : ""}
                    </button>
                    {w && (
                      <button className="button secondary small" onClick={ye}>
                        Remove register
                      </button>
                    )}
                  </div>
                </div>
                {w ? (
                  k ? (
                    <p className="engine-line">Reading register…</p>
                  ) : y ? (
                    <div className="register-summary">
                      <div className="reg-stats">
                        <div>
                          <b>{y.summary.risksModelled}</b>
                          <span>risks modelled</span>
                        </div>
                        <div>
                          <b>{y.summary.risksTotal}</b>
                          <span>in register</span>
                        </div>
                        <div className={y.summary.risksUnmapped ? "warn" : ""}>
                          <b>{y.summary.risksUnmapped}</b>
                          <span>not mapped</span>
                        </div>
                        <div>
                          <b>{y.summary.risksExcluded}</b>
                          <span>closed</span>
                        </div>
                        <div>
                          <b>{y.summary.activitiesWithRisk}</b>
                          <span>activities carry risk</span>
                        </div>
                        <div>
                          <b>{y.summary.uncertaintyActivities}</b>
                          <span>activities with register ranges</span>
                        </div>
                        <div>
                          <b>{ee ? "yes" : "no"}</b>
                          <span>post-mitigation data</span>
                        </div>
                      </div>
                      <table className="qsra-table compact-table">
                        <thead>
                          <tr>
                            <th>ID</th>
                            <th>Risk</th>
                            <th>Type</th>
                            <th>P%</th>
                            <th>Impact (d)</th>
                            <th>Mapped to</th>
                            <th>Post</th>
                          </tr>
                        </thead>
                        <tbody>
                          {y.risks.slice(0, 12).map((ge) => (
                            <tr key={ge.id} className={ge.targets.length && !/closed/i.test(ge.status) ? "" : "dim"}>
                              <td>{ge.id}</td>
                              <td>{ge.title}</td>
                              <td>{ge.type}</td>
                              <td className="num">{ge.probability}</td>
                              <td className="num">
                                {ge.mode === "percent"
                                  ? `${ge.impact.min}/${ge.impact.likely}/${ge.impact.max}%`
                                  : `${ge.impact.min}/${ge.impact.likely}/${ge.impact.max}`}
                              </td>
                              <td>
                                {ge.targets.length
                                  ? `${ge.targets.length} activit${ge.targets.length === 1 ? "y" : "ies"} (${ge.matchedBy})`
                                  : "not mapped"}
                                {ge.unmatched.length ? (
                                  <i className="warn-text">
                                    {" · unknown "}
                                    {ge.unmatched.join(", ")}
                                  </i>
                                ) : null}
                              </td>
                              <td className="num">
                                {ge.post
                                  ? `${ge.post.probability}% · ${ge.post.min}/${ge.post.likely}/${ge.post.max}`
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {y.risks.length > 12 && (
                        <p className="engine-line">
                          {y.risks.length - 12}
                          {" more risks — all are listed in the Excel workbook and report."}
                        </p>
                      )}
                      {y.summary.warnings.length > 0 && (
                        <div className="reg-warnings">
                          <button className="link-button" onClick={() => N(!S)}>
                            {S ? "Hide" : "Show"} {y.summary.warnings.length}
                            {" mapping note"}
                            {y.summary.warnings.length === 1 ? "" : "s"}
                          </button>
                          {S && (
                            <ul>
                              {y.summary.warnings.map((ge, nt) => (
                                <li key={nt}>{ge}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                      <FileDrop
                        onFiles={le}
                        compact
                        title="Replace the risk register"
                        hint="Drop an updated Excel or CSV register — mapping and scenarios refresh on the next run"
                        accept=".xlsx,.xlsm,.csv,.txt"
                      />
                    </div>
                  ) : (
                    <p className="engine-line">Register read; load a schedule to map it.</p>
                  )
                ) : (
                  <FileDrop
                    onFiles={le}
                    compact
                    title="Drop a risk register (Excel or CSV)"
                    hint="Use the Excel template: Risks sheet for threats/opportunities, Uncertainty sheet for duration ranges — processed on this device"
                    accept=".xlsx,.xlsm,.csv,.txt"
                  />
                )}
              </section>
            )}
            {$ && (
              <>
                {I.length > 1 && (
                  <div className="scenario-tabs">
                    {I.map((ge, nt) => (
                      <button key={ge.scenario.label} className={nt === z ? "active" : ""} onClick={() => U(nt)}>
                        <i
                          style={{
                            background: de[nt % 3],
                          }}
                        />
                        {ge.scenario.label}
                        <small>
                          {"P80 "}
                          {Ar(ge.percentiles.P80.date)}
                        </small>
                      </button>
                    ))}
                  </div>
                )}
                <div className="qsra-kpis">
                  {[
                    ["Deterministic", Ar($.deterministicFinish), ""],
                    ["P50", Ar($.percentiles.P50.date), `${$.percentiles.P50.slipDays} d`],
                    ["P70", Ar($.percentiles.P70.date), `${$.percentiles.P70.slipDays} d`],
                    ["P80", Ar($.percentiles.P80.date), `${$.percentiles.P80.slipDays} d`],
                    ["P90", Ar($.percentiles.P90.date), `${$.percentiles.P90.slipDays} d`],
                  ].map(([ge, nt, $t]) => (
                    <article key={ge} className="qsra-kpi">
                      <span>{ge}</span>
                      <strong>{nt}</strong>
                      <small>{$t ? `${$t} exposure` : `CPM finish · ≈ P${$.deterministicConfidence}`}</small>
                    </article>
                  ))}
                </div>
                <p className="engine-line qsra-basis">
                  <Icon name="shield" size={14} /> {$.scenario.label}
                  {" · exact CPM on the schedule's own calendars, lags, constraints and progress · data date "}
                  {Ar($.dataDate)}
                  {" · "}
                  {$.activities}
                  {" activities ("}
                  {$.complete}
                  {" complete, "}
                  {$.inProgress}
                  {" in progress) · reproduces "}
                  {$.reconcile.dateMatched}/{$.reconcile.dateCompared}
                  {" stored dates and "}
                  {$.reconcile.floatMatched}/{$.reconcile.floatCompared}
                  {" float values"}
                  {$.storedFinish ? ` · stored finish ${Ar($.storedFinish)}` : ""}
                  {$.riskSummary ? ` · ${$.riskSummary.modelled} risks modelled` : ""}
                  {$.costExposure ? ` · cost exposure P80 ${$.costExposure.P80.toLocaleString()}` : ""}
                </p>
                <section className="workspace-card">
                  <div className="card-heading">
                    <div>
                      <span className="step-kicker">CONFIDENCE</span>
                      <h2>Completion distribution</h2>
                    </div>
                  </div>
                  <svg className="qsra-chart" viewBox="0 0 600 250" preserveAspectRatio="none">
                    {$.histogram.map((ge, nt) => {
                      const $t = ($.range.maxMs - $.range.minMs) / $.histogram.length;
                      return (
                        <rect
                          key={nt}
                          x={Pe(ge.dateMs - $t / 2)}
                          y={230 - (ge.count / Ae) * 190}
                          width={Math.max(1, Pe(ge.dateMs + $t / 2) - Pe(ge.dateMs - $t / 2) - 1)}
                          height={(ge.count / Ae) * 190}
                          fill="#d9d6e5"
                        />
                      );
                    })}
                    {I.map((ge, nt) => (
                      <polyline
                        key={ge.scenario.label}
                        points={ge.sCurve.map(($t) => `${Pe($t.dateMs)},${230 - ($t.p / 100) * 190}`).join(" ")}
                        fill="none"
                        stroke={de[nt % 3]}
                        strokeWidth={nt === z ? 2.5 : 1.5}
                        strokeDasharray={nt === z ? undefined : "6 3"}
                      />
                    ))}
                    <line
                      x1={Pe(+new Date($.deterministicFinish))}
                      x2={Pe(+new Date($.deterministicFinish))}
                      y1="30"
                      y2="230"
                      stroke="#140b2e"
                      strokeDasharray="3 3"
                    />
                    <line x1="20" y1="230" x2="580" y2="230" stroke="#9c96b6" />
                  </svg>
                  <div className="qsra-axis">
                    <span>{ze ? Ar(new Date(ze.minMs).toISOString()) : ""}</span>
                    <span>
                      {I.length > 1
                        ? I.map((ge, nt) => (
                            <em
                              key={ge.scenario.label}
                              style={{
                                color: de[nt % 3],
                                fontStyle: "normal",
                                marginRight: 12,
                              }}
                            >
                              {"— "}
                              {ge.scenario.label}
                            </em>
                          ))
                        : "frequency & cumulative probability"}
                      {" · deterministic ≈ P"}
                      {$.deterministicConfidence}
                    </span>
                    <span>{ze ? Ar(new Date(ze.maxMs).toISOString()) : ""}</span>
                  </div>
                  {I.length > 1 && (
                    <table className="qsra-table">
                      <thead>
                        <tr>
                          <th>Scenario</th>
                          <th>P50</th>
                          <th>P80</th>
                          <th>P90</th>
                          <th>P80 exposure</th>
                          <th>σ</th>
                          <th>Deterministic confidence</th>
                        </tr>
                      </thead>
                      <tbody>
                        {I.map((ge) => (
                          <tr key={ge.scenario.label}>
                            <td>{ge.scenario.label}</td>
                            <td>{Ar(ge.percentiles.P50.date)}</td>
                            <td>{Ar(ge.percentiles.P80.date)}</td>
                            <td>{Ar(ge.percentiles.P90.date)}</td>
                            <td className="num">
                              {qf(ge.percentiles.P80.slipDays)}
                              {" d"}
                            </td>
                            <td className="num">
                              {ge.stdevDays}
                              {" d"}
                            </td>
                            <td className="num">P{ge.deterministicConfidence}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
                {$.riskDrivers.length > 0 && (
                  <section className="workspace-card">
                    <div className="card-heading">
                      <div>
                        <span className="step-kicker">RISK DRIVERS</span>
                        <h2>Which risks move the finish date</h2>
                      </div>
                    </div>
                    <table className="qsra-table">
                      <thead>
                        <tr>
                          <th>Risk</th>
                          <th>Type</th>
                          <th>Expected delay</th>
                          <th>Probability</th>
                          <th>Delay when it occurs</th>
                          <th>P80 delay</th>
                          <th>Corr.</th>
                          <th>Critical when it occurs</th>
                          {$.costExposure && <th>Expected cost</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {$.riskDrivers.slice(0, 15).map((ge) => {
                          const nt = Math.max(0.1, ...$.riskDrivers.map(($t) => Math.abs($t.expectedDelayDays)));
                          return (
                            <tr key={ge.id}>
                              <td>
                                <b>{ge.id}</b> {ge.title}
                              </td>
                              <td>{ge.type}</td>
                              <td className="tor">
                                <span
                                  style={{
                                    width: `${(Math.abs(ge.expectedDelayDays) / nt) * 100}%`,
                                    background: ge.type === "threat" ? undefined : "#0fb5a0",
                                  }}
                                />
                                <small>
                                  {qf(ge.expectedDelayDays)}
                                  {" d"}
                                </small>
                              </td>
                              <td className="num">{ge.probability}%</td>
                              <td className="num">
                                {qf(ge.conditionalDelayDays)}
                                {" d"}
                              </td>
                              <td className="num">
                                {qf(ge.p80DelayDays)}
                                {" d"}
                              </td>
                              <td className="num">{ge.correlation.toFixed(2)}</td>
                              <td className="num">{ge.criticalShare}%</td>
                              {$.costExposure && (
                                <td className="num">
                                  {ge.expectedCost == null ? "—" : ge.expectedCost.toLocaleString()}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </section>
                )}
                <section className="workspace-card">
                  <div className="card-heading">
                    <div>
                      <span className="step-kicker">SENSITIVITY</span>
                      <h2>What drives the finish date</h2>
                    </div>
                  </div>
                  <table className="qsra-table">
                    <thead>
                      <tr>
                        <th>Activity</th>
                        <th>Tornado</th>
                        <th>Spearman</th>
                        <th>Criticality</th>
                        <th>Cruciality</th>
                        <th>P80 finish</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {$.criticality.slice(0, 15).map((ge) => {
                        const nt = $.activityStats.find(($t) => $t.id === ge.id);
                        return (
                          <tr key={ge.id}>
                            <td>{ge.name}</td>
                            <td className="tor">
                              <span
                                style={{
                                  width: `${(Math.abs(ge.sensitivity) / Ie) * 100}%`,
                                }}
                              />
                            </td>
                            <td className="num">{ge.sensitivity.toFixed(3)}</td>
                            <td className="num">{ge.index}%</td>
                            <td className="num">{nt ? `${nt.cruciality}%` : ""}</td>
                            <td className="num">{nt ? Ar(nt.finish.P80) : ""}</td>
                            <td className="num">
                              {ge.baseDays}
                              {" d"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
                {$.milestones.length > 0 && (
                  <section className="workspace-card">
                    <div className="card-heading">
                      <div>
                        <span className="step-kicker">MILESTONES</span>
                        <h2>Milestone confidence</h2>
                      </div>
                    </div>
                    <table className="qsra-table">
                      <thead>
                        <tr>
                          <th>Milestone</th>
                          <th>Deterministic</th>
                          <th>P50</th>
                          <th>P80</th>
                          <th>P90</th>
                          <th>P80 slip</th>
                          <th>Holds date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {$.milestones.slice(0, 20).map((ge) => (
                          <tr key={ge.id}>
                            <td>
                              <b>{ge.id}</b> {ge.name}
                            </td>
                            <td>{Ar(ge.detFinish)}</td>
                            <td>{Ar(ge.finish.P50)}</td>
                            <td>{Ar(ge.finish.P80)}</td>
                            <td>{Ar(ge.finish.P90)}</td>
                            <td className="num">
                              {qf(ge.slipP80Days)}
                              {" d"}
                            </td>
                            <td className="num">
                              <span
                                className={`rag ${ge.onTimeProbability >= 80 ? "g" : ge.onTimeProbability >= 50 ? "a" : "r"}`}
                              >
                                {ge.onTimeProbability}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {$.milestones.length > 20 && (
                      <p className="engine-line">
                        {$.milestones.length - 20}
                        {" more milestones in the Excel workbook."}
                      </p>
                    )}
                  </section>
                )}
                {A.schedule && (
                  <section className="workspace-card">
                    <div className="card-heading">
                      <div>
                        <span className="step-kicker">RISK-ADJUSTED VIEW</span>
                        <h2>Programme against confidence dates</h2>
                      </div>
                    </div>
                    <GanttCanvas
                      schedule={A.schedule}
                      pDates={[
                        {
                          label: "P50",
                          ms: +new Date($.percentiles.P50.date),
                        },
                        {
                          label: "P80",
                          ms: +new Date($.percentiles.P80.date),
                        },
                        {
                          label: "P90",
                          ms: +new Date($.percentiles.P90.date),
                        },
                      ]}
                    />
                  </section>
                )}
                <section className="workspace-card export-card">
                  <div className="card-heading">
                    <div>
                      <span className="step-kicker">EXPORT</span>
                      <h2>Reports</h2>
                    </div>
                  </div>
                  <div className="section-picker">
                    {nI.map(([ge, nt, $t]) => (
                      <label key={ge} className={`section-option ${L[ge] ? "on" : ""}`}>
                        <input
                          type="checkbox"
                          checked={L[ge]}
                          onChange={(Et) =>
                            V({
                              ...L,
                              [ge]: Et.target.checked,
                            })
                          }
                        />
                        <span>
                          <strong>{nt}</strong>
                          <small>{$t}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="export-actions">
                    <button className="button primary" onClick={He} disabled={!!Je}>
                      <Icon name="download" size={15} />
                      {Je === "pdf" ? "Building PDF…" : "Export PDF report"}
                    </button>
                    <button className="button secondary" onClick={je}>
                      <Icon name="download" size={15} />
                      Excel workbook
                    </button>
                    <button className="button secondary small" onClick={tt}>
                      Preview in browser
                    </button>
                    <label className="check-label">
                      <input type="checkbox" checked={_} onChange={(ge) => q(ge.target.checked)} />
                      {" include schedule-quality drill-down sheets"}
                    </label>
                    <button
                      className="button secondary small"
                      onClick={() =>
                        downloadFile(
                          new TextEncoder().encode(
                            JSON.stringify(
                              {
                                scenarios: I,
                                mapping: y
                                  ? {
                                      summary: y.summary,
                                      risks: y.risks,
                                    }
                                  : null,
                              },
                              null,
                              2,
                            ),
                          ),
                          "qsra-results.json",
                          "application/json",
                        )
                      }
                    >
                      JSON
                    </button>
                  </div>
                  <p className="engine-line">
                    PDF: A4 landscape, your logo and title on every page, repeated table headers, vector charts and the
                    paginated risk-adjusted Gantt. Workbook: dashboard linked to Confidence, Milestones, Activity
                    P-dates, Sensitivity, Risk drivers, Register, Distribution, Convergence, Inputs
                    {_ ? " and one drill-down sheet per schedule-quality check" : ""}
                    {". "}
                    {ad($.config.distribution)}
                    {" sampling."}
                  </p>
                </section>
              </>
            )}
          </>
        )
      )}
    </div>
  );
}
export { RiskView };
