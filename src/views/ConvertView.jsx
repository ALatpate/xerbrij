import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { setActiveSchedule } from "../app/session.js";
import { DEFAULT_OPTIONS, StrictBlockError } from "../xer/convert.js";
import { i1 } from "../readers/other.js";
import { readScheduleFile } from "../readers/index.js";
import { convertSchedule } from "../core/convert.js";
import { TARGET_FORMATS } from "../quality/dcma.js";
import { programmePdf } from "../reports/programme-pdf.js";
import { FileDrop, Icon, Stepper, downloadFile } from "../ui/shell.jsx";
import {
  ConversionResult,
  IssueList,
  OptionsPanel,
  ScheduleProfile,
  SourceCard,
  TargetSelect,
} from "../ui/convert-parts.jsx";
import { exportFileName } from "../core/names.js";
import { sampleName } from "./HomeView.jsx";
function ConvertView({ onHistory: t }) {
  const [e, n] = React.useState(null),
    [i, o] = React.useState(null),
    [r, c] = React.useState("xer"),
    [d, u] = React.useState(DEFAULT_OPTIONS),
    [f, A] = React.useState({
      paper: "a4",
      table: true,
      baseline: true,
      thresholdDays: 0,
    }),
    [p, g] = React.useState(null),
    [m, w] = React.useState(false),
    [v, y] = React.useState(false),
    [x, k] = React.useState(null),
    [j, S] = React.useState(""),
    [N, D] = React.useState([]),
    [T, I] = React.useState(0),
    [M, z] = React.useState(false),
    U = [
      "Reading source objects",
      "Normalising schedule semantics",
      "Applying target mappings",
      "Writing target format",
      "Parsing target back",
      "Reconciling logic and duration",
    ],
    O = r !== "pdf" && i1(r),
    re = (W) => (W === "pdf" ? "json" : W);
  async function oe(W) {
    const L = W[0];
    if (L) {
      (n(L), w(true), S(""), k(null), g(null));
      try {
        const V = await readScheduleFile(L, re(r));
        (setActiveSchedule(L, V),
          V.detected === "xer" || V.detected === "pmxml"
            ? c("mspdi")
            : (V.detected === "mpp" || V.detected === "mspdi" || V.detected === "mpx") && c("xer"),
          o(V));
      } catch (V) {
        (o(null), S(V instanceof Error ? V.message : String(V)));
      } finally {
        w(false);
      }
    }
  }
  async function ie(W) {
    if ((c(W), k(null), g(null), e)) {
      w(true);
      try {
        o(await readScheduleFile(e, re(W)));
      } finally {
        w(false);
      }
    }
  }
  async function J() {
    if (!e || !i?.supported) return;
    if (r === "pdf") {
      if (!i.schedule) return;
      (y(true), S(""));
      try {
        await new Promise((_) => setTimeout(_, 20));
        const L = programmePdf(i.schedule, {
            sourceName: e.name,
            preparedBy: preparedByText(),
            paper: f.paper,
            includeTable: f.table,
            showBaseline: f.baseline,
            floatThresholdHours: f.thresholdDays * 8,
          }),
          V = exportFileName(`${e.name.replace(/\.[^.]+$/, "")}-programme-report.pdf`);
        (g({
          bytes: L,
          filename: V,
          at: Date.now(),
        }),
          downloadFile(L, V, "application/pdf"),
          t({
            id: crypto.randomUUID(),
            file: e.name,
            source: i.detected.toUpperCase(),
            target: "PDF",
            when: new Date().toISOString(),
            passed: true,
            activities: i.schedule.activities.length,
          }));
      } catch (L) {
        S(L instanceof Error ? L.message : String(L));
      } finally {
        y(false);
      }
      return;
    }
    (y(true), S(""), D([]), I(0));
    const W = window.setInterval(() => I((L) => Math.min(U.length - 1, L + 1)), 260);
    try {
      await new Promise((V) => setTimeout(V, 160));
      const L = await convertSchedule(e, r, d);
      (k(L),
        t({
          id: crypto.randomUUID(),
          file: e.name,
          source: i.detected.toUpperCase(),
          target: r.toUpperCase(),
          when: new Date().toISOString(),
          passed: L.verification.passed,
          activities: L.schedule.activities.length,
        }));
    } catch (L) {
      (S(L instanceof Error ? L.message : String(L)), L instanceof StrictBlockError && D(L.details));
    } finally {
      (clearInterval(W), y(false));
    }
  }
  function P() {
    fetch(`./samples/${encodeURIComponent(sampleName("Rev 03"))}`)
      .then((q) => q.blob())
      .then((q) => oe([new File([q], sampleName("Rev 03"))]))
      .catch(() => S("The sample could not be loaded."));
  }
  const Y = x ? 4 : v ? 3 : i ? 2 : 1;
  return x ? (
    <div className="view-shell">
      <Stepper step={4} />
      <ConversionResult
        result={x}
        schedule={i?.schedule}
        issues={i?.issues}
        sourceName={e?.name}
        sourceKind={i?.detected}
        target={r}
        onReset={() => {
          (n(null), o(null), k(null));
        }}
      />
    </div>
  ) : (
    <div className="view-shell">
      <div className="view-intro">
        <div>
          <p>
            Convert locally with no uploads or API dependency. MPP opens in-browser; Microsoft Project output downloads
            as MSPDI XML.
          </p>
        </div>
        <button className="button ghost sample-button" onClick={P}>
          <Icon name="spark" size={16} />
          Load a sample
        </button>
      </div>
      <Stepper step={Y} />
      <section className="workspace-card">
        <div className="card-heading">
          <div>
            <span className="step-kicker">{"01 · SOURCE & TARGET"}</span>
            <h2>Choose your conversion route</h2>
          </div>
          <span className="local-note">
            <Icon name="shield" size={14} />
            Files remain on this device
          </span>
        </div>
        {e ? (
          m ? (
            <div className="analysis-loading">
              <span className="spinner" />
              <div>
                <strong>Inspecting schedule structure</strong>
                <p>Detecting format, objects and compatibility risks…</p>
              </div>
            </div>
          ) : i ? (
            <>
              <SourceCard
                file={e}
                analysis={i}
                clear={() => {
                  (n(null), o(null), S(""));
                }}
              />
              <div className="route-grid">
                <div className="source-route-card">
                  <span className="route-label">SOURCE FORMAT</span>
                  <div className="format-orb">
                    <span>{i.detected.toUpperCase()}</span>
                  </div>
                  <div>
                    <strong>{i.label}</strong>
                    <small>{i.version || "Format detected from contents"}</small>
                  </div>
                  <span className={`detected-badge ${i.supported ? "ok" : "blocked"}`}>
                    {i.supported ? (
                      <>
                        <Icon name="check" size={12} />
                        Detected
                      </>
                    ) : (
                      <>
                        <Icon name="lock" size={12} />
                        Bridge needed
                      </>
                    )}
                  </span>
                </div>
                <div className="route-arrow">
                  <span />
                  <div>
                    <Icon name="swap" />
                  </div>
                  <span />
                </div>
                <TargetSelect target={r} setTarget={ie} />
              </div>
              {i.supported && !O && <ScheduleProfile analysis={i} target={r} />}
              {i.supported && O && (
                <div className="bridge-required">
                  <div className="bridge-icon">
                    <Icon name="lock" size={23} />
                  </div>
                  <div>
                    <span className="step-kicker">NATIVE OUTPUT ROUTE</span>
                    <h3>
                      {TARGET_FORMATS.find((W) => W.id === r)?.label}
                      {" requires a desktop app "}
                      <span className="state-label blocked">Not connected</span>
                    </h3>
                    <p>
                      The canonical schedule is ready, but this proprietary target must be written through its licensed
                      desktop application so vendor-specific data remains valid. a desktop app is a Windows service that
                      drives that application; this browser edition has no bridge connected.
                    </p>
                    <div className="bridge-status">
                      <span className="state-label done">Available now</span>
                      {" XER, P6 XML, MS Project XML, MPX, GanttProject, Excel, CSV, JSON, PDF report "}
                      <span className="state-label blocked">Requires installed bridge</span>
                      {" Asta PP, Safran SPX, Open Plan BK3, SDEF"}
                    </div>
                    <div className="bridge-guidance">
                      <span>
                        Pick a browser-native target above, or export to Excel or JSON for another tool — the target
                        list then shows "Connected".
                      </span>
                      <Icon name="chevron" size={14} />
                    </div>
                  </div>
                </div>
              )}
              {!i.supported && (
                <div className="bridge-required">
                  <div className="bridge-icon">
                    <Icon name="lock" size={23} />
                  </div>
                  <div>
                    <span className="step-kicker">CLOSED FORMAT</span>
                    <h3>
                      {i.label}
                      {" detected"}
                    </h3>
                    <p>
                      This file can only be opened by the program that made it. Export it from there as XER, P6 XML or Microsoft Project XML, then drop that file here.
                    </p>
                    <div className="bridge-guidance">
                      <span>{i.issues[0]?.resolution || "Open through the matching licensed desktop application"}</span>
                      <Icon name="chevron" size={14} />
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null
        ) : (
          <FileDrop onFiles={oe} />
        )}
      </section>
      {i?.supported && !O && (
        <>
          <section className="workspace-card compact-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">02 · COMPATIBILITY</span>
                <h2>Review translation decisions</h2>
              </div>
              <span className="issue-count">
                {i.issues.length}
                {" findings"}
              </span>
            </div>
            <IssueList issues={i.issues} limit={M ? undefined : 4} />
            {i.issues.length > 4 && (
              <button className="text-button" onClick={() => z((W) => !W)}>
                {M ? "Show fewer findings" : `View all ${i.issues.length} findings`} <Icon name="chevron" size={14} />
              </button>
            )}
          </section>
          {r === "pdf" ? (
            <section className="workspace-card compact-card pdf-options">
              <div className="card-heading">
                <div>
                  <span className="step-kicker">03 · REPORT OPTIONS</span>
                  <h2>Programme report</h2>
                </div>
              </div>
              <div className="btn-row">
                <label className="inline-label">
                  Paper
                  <select
                    className="small-select"
                    value={f.paper}
                    onChange={(W) =>
                      A({
                        ...f,
                        paper: W.target.value,
                      })
                    }
                  >
                    <option value="a4">A4 landscape</option>
                    <option value="a3">A3 landscape</option>
                  </select>
                </label>
                <label className="inline-label">
                  Critical when float ≤
                  <input
                    type="number"
                    className="small-select"
                    style={{
                      width: 60,
                    }}
                    min={0}
                    value={f.thresholdDays}
                    onChange={(W) =>
                      A({
                        ...f,
                        thresholdDays: Math.max(0, Number(W.target.value) || 0),
                      })
                    }
                  />
                  {" d"}
                </label>
                <label className="inline-label">
                  <input
                    type="checkbox"
                    checked={f.table}
                    onChange={(W) =>
                      A({
                        ...f,
                        table: W.target.checked,
                      })
                    }
                  />
                  {" activity table with predecessors"}
                </label>
                <label className="inline-label">
                  <input
                    type="checkbox"
                    checked={f.baseline}
                    onChange={(W) =>
                      A({
                        ...f,
                        baseline: W.target.checked,
                      })
                    }
                  />
                  {" baseline bars where the file has them"}
                </label>
              </div>
              <p className="muted small">
                Summary, milestones, Gantt grouped by WBS with the full activity names, and an optional activity table,
                with your company name and logo.
              </p>
              {p && (
                <div className="all-clear">
                  <span>
                    <Icon name="check" />
                  </span>
                  <div>
                    <strong>
                      {p.filename}
                      {" generated"}
                    </strong>
                    <p>
                      {"Downloaded at "}
                      {new Date(p.at).toLocaleTimeString()}
                      {
                        ". A report is not a schedule exchange: nothing was translated, so there is no round-trip to verify. "
                      }
                      <button
                        className="link-button"
                        onClick={() => downloadFile(p.bytes, p.filename, "application/pdf")}
                      >
                        Download again
                      </button>
                    </p>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <OptionsPanel options={d} setOptions={u} />
          )}
          {j && (
            <div className="error-banner">
              <Icon name="warning" />
              <div>
                <strong>Conversion stopped safely</strong>
                <p>{j}</p>
                {N.length > 0 && (
                  <div className="blocked-detail">
                    {N.map((W) => (
                      <div key={W.field}>
                        <b>
                          {W.field}
                          {": "}
                          {W.compared - W.matched}
                          {" of "}
                          {W.compared}
                          {" differ"}
                        </b>
                        <table className="compact-table">
                          <thead>
                            <tr>
                              <th>Activity</th>
                              <th>Source</th>
                              <th>Written</th>
                            </tr>
                          </thead>
                          <tbody>
                            {W.mismatches.slice(0, 8).map((L, V) => (
                              <tr key={V}>
                                <td>{L.id || L.name}</td>
                                <td>{L.expected}</td>
                                <td>{L.actual}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {W.mismatches.length > 8 && (
                          <small>
                            {W.mismatches.length - 8}
                            {" more in the fidelity matrix once converted with Strict fidelity off."}
                          </small>
                        )}
                      </div>
                    ))}
                    <small>
                      These are the exact fields the written file could not reproduce. Fix them in the source, or turn
                      Strict fidelity off to receive the file with each difference listed as a finding.
                    </small>
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="convert-footer">
            <div>
              <Icon name="shield" />
              <span>
                <strong>
                  {r === "pdf" ? "Report from the file as read" : `Strict fidelity is ${d.strictMode ? "on" : "off"}`}
                </strong>
                <small>
                  {r === "pdf"
                    ? "No translation, no verification needed."
                    : d.strictMode
                      ? "Unverified output is blocked."
                      : "Review transformed items before import."}
                </small>
              </span>
            </div>
            <button className="button primary convert-button" onClick={J} disabled={v}>
              {v ? (
                <>
                  <span className="button-spinner" />
                  {r === "pdf" ? "Building report" : U[T]}…
                </>
              ) : (
                <>
                  <Icon name="play" />
                  {r === "pdf" ? "Generate PDF report" : "Convert and verify"}
                </>
              )}
            </button>
          </div>
        </>
      )}
      {j && !i?.supported && (
        <div className="error-banner">
          <Icon name="warning" />
          <div>
            <strong>Could not analyse this schedule</strong>
            <p>{j}</p>
          </div>
        </div>
      )}
    </div>
  );
}
export { ConvertView };
