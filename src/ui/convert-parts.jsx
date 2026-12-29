import { preparedByText } from "../app/identity.js";
import { CODE_PAGES } from "../core/text-encoding.js";
import { TARGET_FORMATS, conversionReportPage } from "../quality/dcma.js";
import { Icon, MiniBar, ScoreRing, downloadFile, formatName, kI, t5 } from "./shell.jsx";
function SourceCard({ file: t, analysis: e, clear: n }) {
  const i = e.schedule;
  return (
    <div className="source-file-card">
      <div className={`file-tile ${e.supported ? "source-ok" : "source-blocked"}`}>
        <Icon name={e.supported ? "file" : "lock"} size={23} />
        <span>{t.name.split(".").pop()?.toUpperCase()}</span>
      </div>
      <div className="source-file-copy">
        <strong>{t.name}</strong>
        <span>
          {t5(t.size)}
          {" · "}
          {e.label}
        </span>
      </div>
      {i && (
        <div className="source-mini-counts">
          <span>
            <b>{i.activities.length}</b>
            {" activities"}
          </span>
          <span>
            <b>{i.relationships.length}</b>
            {" links"}
          </span>
          <span>
            <b>{i.calendars.length}</b>
            {" calendars"}
          </span>
        </div>
      )}
      <button className="icon-button plain" onClick={n} title="Remove file">
        <Icon name="close" />
      </button>
    </div>
  );
}
const FI = {
    id: "pdf",
    label: "Programme report",
    sub: "Branded PDF — summary, milestones, Gantt by WBS, activity table",
    extension: ".pdf",
    group: "Browser-native",
  },
  X0 = [...TARGET_FORMATS, FI];
function TargetSelect({ target: t, setTarget: e }) {
  const n = X0.find((i) => i.id === t);
  return (
    <label className="target-select-card">
      <span className="route-label">TARGET FORMAT</span>
      <div className="format-orb target">
        <span>{n.extension.replace(".", "").toUpperCase()}</span>
      </div>
      <div>
        <strong>{n.label}</strong>
        <small>{n.sub}</small>
      </div>
      <select value={t} onChange={(i) => e(i.target.value)} aria-label="Target format">
        {["Browser-native"].map((i) => (
          <optgroup key={i} label={i}>
            {X0.filter((o) => o.group === i).map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
                {" — "}
                {o.extension}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <Icon name="chevron" size={16} />
    </label>
  );
}
function ScheduleProfile({ analysis: t, target: e }) {
  const n = t.schedule;
  if (!n) return null;
  if (e === "pdf")
    return (
      <div className="compat-panel">
        <div className="compat-score">
          <ScoreRing value={100} label="report" tone="green" />
          <div>
            <strong>Report target: nothing is translated</strong>
            <p>
              {formatName(t.detected)}
              {" → PDF · dates, float and logic are presented as read from the file"}
            </p>
          </div>
        </div>
        <div className="compat-facts">
          <span>
            <i className="green" />
            <b>{n.activities.filter((c) => !c.summary).length}</b>
            {" activities"}
          </span>
          <span>
            <i className="green" />
            <b>{n.relationships.length}</b>
            {" links"}
          </span>
          <span>
            <i className="green" />
            <b>{n.wbs.length}</b>
            {" WBS nodes"}
          </span>
        </div>
      </div>
    );
  const i = t.issues.filter((c) => c.fidelity === "blocked").length,
    o = t.issues.filter((c) => c.severity === "warning").length,
    r = Math.max(0, 100 - i * 25 - o * 3);
  return (
    <div className="compat-panel">
      <div className="compat-score">
        <ScoreRing value={r} label="preflight" tone={r >= 90 ? "green" : "amber"} />
        <div>
          <strong>
            {r >= 95
              ? "Preflight: excellent conversion path"
              : r >= 80
                ? "Preflight: compatible with review"
                : "Preflight: mapping decisions required"}
          </strong>
          <p>
            {formatName(t.detected)}
            {" → "}
            {X0.find((c) => c.id === e)?.label}
            {" · output not yet generated or verified"}
          </p>
        </div>
      </div>
      <div className="compat-facts">
        <span>
          <i className="green" />
          <b>{n.activities.length + n.relationships.length}</b>
          {" objects captured"}
        </span>
        <span>
          <i className="amber" />
          <b>{o}</b>
          {" review items"}
        </span>
        <span>
          <i className="red" />
          <b>{i}</b>
          {" blockers"}
        </span>
      </div>
    </div>
  );
}
function OptionsPanel({ options: t, setOptions: e }) {
  const n = (i, o) =>
    e({
      ...t,
      [i]: o,
    });
  return (
    <details className="settings-panel">
      <summary>
        <span>
          <Icon name="sliders" size={17} />
          <strong>Conversion policy</strong>
          <small>Strict fidelity and source-safe defaults</small>
        </span>
        <Icon name="chevron" size={16} />
      </summary>
      <div className="settings-grid">
        <label>
          <span>Target version</span>
          <select value={t.targetVersion} onChange={(i) => n("targetVersion", i.target.value)}>
            <option>P6 23.x / 24.x</option>
            <option>P6 20.x / 22.x</option>
            <option>P6 19.12 compatibility</option>
            <option>Microsoft Project 2021+</option>
          </select>
        </label>
        <label>
          <span>Activity ID policy</span>
          <select value={t.activityIdMode} onChange={(i) => n("activityIdMode", i.target.value)}>
            <option value="preserve">Preserve source IDs</option>
            <option value="generate">Generate sequential IDs</option>
            <option value="outline">Use outline numbers</option>
          </select>
        </label>
        <label>
          <span>Data / status date</span>
          <input type="date" value={t.dataDate.slice(0, 10)} onChange={(i) => n("dataDate", i.target.value)} />
        </label>
        <label>
          <span>Start milestones in MS Project</span>
          <select
            value={t.pinMilestones === false ? "no" : "yes"}
            onChange={(i) => n("pinMilestones", i.target.value === "yes")}
            title="Without a constraint, MS Project shows a start milestone at the finish of its predecessor, often the previous working day"
          >
            <option value="yes">Hold the P6 date (adds a constraint)</option>
            <option value="no">No constraint (may show a day earlier)</option>
          </select>
        </label>
        <label>
          <span>XER text encoding</span>
          <select
            value={t.xerEncoding || "cp1252"}
            onChange={(i) => n("xerEncoding", i.target.value)}
            title="An XER file has no encoding declaration: P6 reads it in the Windows code page of the PC that imports it"
          >
            {CODE_PAGES.map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
                {" — "}
                {i.hint}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Generated ID prefix</span>
          <div className="triple-input">
            <input value={t.activityPrefix} onChange={(i) => n("activityPrefix", i.target.value)} />
            <input type="number" value={t.activityStart} onChange={(i) => n("activityStart", Number(i.target.value))} />
            <input type="number" value={t.activityStep} onChange={(i) => n("activityStep", Number(i.target.value))} />
          </div>
        </label>
        <label className="toggle-line">
          <input type="checkbox" checked={t.strictMode} onChange={(i) => n("strictMode", i.target.checked)} />
          <span>
            <b>Strict fidelity</b>
            <small>Block output when a relationship or identity cannot be verified.</small>
          </span>
        </label>
        <label className="toggle-line">
          <input
            type="checkbox"
            checked={t.preserveUnsupported}
            onChange={(i) => n("preserveUnsupported", i.target.checked)}
          />
          <span>
            <b>Preserve unsupported fields</b>
            <small>Keep them in the evidence package and source trace fields.</small>
          </span>
        </label>
        <label className="toggle-line">
          <input
            type="checkbox"
            checked={t.includeResources}
            onChange={(i) => n("includeResources", i.target.checked)}
          />
          <span>
            <b>Resources and assignments</b>
            <small>Include resource loading and assignment quantities.</small>
          </span>
        </label>
        <label className="toggle-line">
          <input type="checkbox" checked={t.includeCosts} onChange={(i) => n("includeCosts", i.target.checked)} />
          <span>
            <b>Costs and rates</b>
            <small>Include planned/actual costs where target fields exist.</small>
          </span>
        </label>
      </div>
    </details>
  );
}
function IssueList({ issues: t, limit: e }) {
  const n = typeof e == "number" ? t.slice(0, e) : t;
  return n.length ? (
    <div className="issues-list">
      {n.map((i) => (
        <div key={i.id} className="issue-row">
          <span className={`issue-state ${kI(i)}`}>
            <Icon name={i.severity === "error" ? "close" : i.severity === "warning" ? "warning" : "info"} size={14} />
          </span>
          <div>
            <strong>{i.message}</strong>
            <p>
              {i.objectName ? `${i.objectName} · ` : ""}
              {i.resolution}
            </p>
          </div>
          <span className={`fidelity-tag ${i.fidelity}`}>{i.fidelity}</span>
        </div>
      ))}
    </div>
  ) : (
    <div className="all-clear">
      <span>
        <Icon name="check" />
      </span>
      <div>
        <strong>Preflight passed — no translation risks found in the source</strong>
        <p>
          This is the source check only. The output is generated and round-trip verified when you convert; importing
          into the target application is the final confirmation.
        </p>
      </div>
    </div>
  );
}
function ConversionResult({ result: t, onReset: e, schedule: n, issues: i, sourceName: o, sourceKind: r, target: c }) {
  const { verification: d, fidelity: u } = t,
    f = () => {
      if (!n) return;
      const A = conversionReportPage(n, i || [], {
          sourceName: o || "source",
          sourceKind: r || "",
          targetName: t.filename,
          target: c || "",
          targetHash: t.targetHash,
          verification: d,
          preparedBy: preparedByText(),
        }),
        p = URL.createObjectURL(
          new Blob([A], {
            type: "text/html",
          }),
        );
      (window.open(p, "_blank") || downloadFile(new TextEncoder().encode(A), "conversion-report.html", "text/html"),
        setTimeout(() => URL.revokeObjectURL(p), 6e4));
    };
  return (
    <section className="result-card">
      <div className="result-banner">
        <div className={`result-icon ${d.passed ? "passed" : "failed"}`}>
          <Icon name={d.passed ? "check" : "warning"} size={25} />
        </div>
        <div>
          <p className="eyebrow">ROUND-TRIP VERIFICATION</p>
          <h2>{d.passed ? "Conversion verified" : "Converted with issues to resolve"}</h2>
          <p>{d.passed ? t.verificationNote : d.problems.join(" ")}</p>
        </div>
        <span className={`verification-badge ${d.passed ? "pass" : "fail"}`}>
          <i />
          {d.passed ? "PASS" : "REVIEW"}
        </span>
      </div>
      <ol className="confidence-ladder" aria-label="Confidence reached">
        <li className="done">
          <b>1</b>
          <span>
            Preflight passed<small>source read, translation decisions listed</small>
          </span>
        </li>
        <li className="done">
          <b>2</b>
          <span>
            Output generated
            <small>
              {t.filename}
              {" written"}
            </small>
          </span>
        </li>
        <li className={d.passed ? "done" : "warn"}>
          <b>3</b>
          <span>
            Round-trip verified
            <small>{d.passed ? "re-read and reconciled field by field" : "differences listed below"}</small>
          </span>
        </li>
        <li className="todo">
          <b>4</b>
          <span>
            Target application tested<small>not done by Xerbrij — import into P6 / MS Project to confirm</small>
          </span>
        </li>
      </ol>
      <div className="result-fidelity">
        <ScoreRing value={u.captured} label="fields verified" />
        <div className="fidelity-breakdown">
          <MiniBar label="Target-native" value={u.native} max={100} tone="green" />
          <MiniBar label="Sidecar preserved" value={u.preserved} max={100} tone="amber" />
          <MiniBar label="Blocked" value={u.blocked} max={100} tone="red" />
        </div>
        <div className="result-reconcile">
          <span>
            <b>
              {d.activityMatches}/{d.activityTotal}
            </b>
            activities
          </span>
          <span>
            <b>
              {d.relationshipMatches}/{d.relationshipTotal}
            </b>
            relationships
          </span>
          <span>
            <b>
              {d.wbsMatches}/{d.wbsTotal}
            </b>
            WBS nodes
          </span>
        </div>
      </div>
      {t.fieldVerification && (
        <section className="field-matrix">
          <header>
            <span className="step-kicker">FIELD-LEVEL ROUND TRIP</span>
            <h3>
              {t.fieldVerification.checks.filter((A) => A.matched === A.compared).length}
              {" of "}
              {t.fieldVerification.checks.length}
              {" field checks exact"}
            </h3>
          </header>
          <div className="field-grid">
            {t.fieldVerification.checks.map((A) => (
              <div
                key={A.field}
                className={`field-check ${A.compared === 0 ? "na" : A.matched === A.compared ? "pass" : "fail"}`}
                title={[
                  ...A.mismatches.slice(0, 3).map((p) => `${p.id} ${p.name}: expected ${p.expected} · got ${p.actual}`),
                  ...(A.translated || []).slice(0, 3).map((p) => `${p.id} ${p.name}: ${p.note}`),
                ].join(`
`)}
              >
                <span>{A.field}</span>
                <b>
                  {A.compared === 0 ? "n/a" : `${A.matched}/${A.compared}`}
                  {A.translated?.length ? (
                    <small className="field-note">
                      {" · "}
                      {A.translated.length}
                      {" translated"}
                    </small>
                  ) : null}
                </b>
              </div>
            ))}
          </div>
          {(() => {
            const A = t.fieldVerification.checks.flatMap((p) =>
              (p.translated || []).map((g) => ({
                field: p.field,
                ...g,
              })),
            );
            return A.length ? (
              <details className="translations">
                <summary>
                  {A.length}
                  {" translation"}
                  {A.length === 1 ? "" : "s"}
                  {" applied — exact, deterministic changes the target format requires (nothing lost)"}
                </summary>
                <ul>
                  {A.slice(0, 60).map((p, g) => (
                    <li key={g}>
                      <b>{p.field}</b>
                      {" · "}
                      {p.id}
                      {p.name ? ` ${p.name}` : ""}
                      {" — "}
                      {p.note}
                    </li>
                  ))}
                  {A.length > 60 && (
                    <li>
                      {A.length - 60}
                      {" more in the conversion audit."}
                    </li>
                  )}
                </ul>
              </details>
            ) : null;
          })()}
          {t.engine && (
            <p className="engine-line">
              <Icon name="shield" size={14} />
              {" Engine self-check "}
              {t.engine.selfCheck?.ok ? "passed" : "reported problems"}
              {" · CPM oracle dates "}
              {String(t.engine.stats.cpm_dates ?? "n/a")}
              {" · float "}
              {String(t.engine.stats.cpm_float ?? "n/a")}
              {" · critical "}
              {String(t.engine.stats.cpm_critical ?? "n/a")}
            </p>
          )}
        </section>
      )}
      {(() => {
        const A = new Set((i || []).map((g) => g.id + "|" + g.message)),
          p = t.issues.filter(
            (g) =>
              !A.has(g.id + "|" + g.message) &&
              (g.severity !== "info" || /encoding|summary|cpm|oracle|late dates/i.test(g.category + " " + g.message)),
          );
        return p.length ? (
          <section className="conversion-findings">
            <header>
              <span className="step-kicker">WRITTEN FILE</span>
              <h3>
                {p.length}
                {" finding"}
                {p.length === 1 ? "" : "s"}
                {" from writing and verifying the target"}
              </h3>
            </header>
            <IssueList issues={p} limit={8} />
            {p.length > 8 && (
              <p className="engine-line">
                {p.length - 8}
                {" more in the conversion report and audit."}
              </p>
            )}
          </section>
        ) : null;
      })()}
      <div className="download-grid">
        <button className="download-card primary-file" onClick={() => downloadFile(t.bytes, t.filename, t.mime)}>
          <span>
            <Icon name="download" />
          </span>
          <div>
            <strong>{t.filename}</strong>
            <small>{t.deliveryNote}</small>
          </div>
          <b>DOWNLOAD</b>
        </button>
        <button
          className="download-card"
          onClick={() => downloadFile(t.bundleBytes, t.bundleFilename, "application/zip")}
        >
          <span>
            <Icon name="shield" />
          </span>
          <div>
            <strong>Evidence package</strong>
            <small>Source + target + canonical model</small>
          </div>
          <b>.ZIP</b>
        </button>
        <button
          className="download-card"
          onClick={() => downloadFile(t.auditBytes, t.auditFilename, "application/json")}
        >
          <span>
            <Icon name="file" />
          </span>
          <div>
            <strong>Conversion audit</strong>
            <small>Mappings, issues and checksums</small>
          </div>
          <b>.JSON</b>
        </button>
        <button className="download-card" onClick={() => f()}>
          <span>
            <Icon name="file" />
          </span>
          <div>
            <strong>Conversion report</strong>
            <small>Printable summary — print to PDF</small>
          </div>
          <b>REPORT</b>
        </button>
        {t.engine && (
          <button
            className="download-card"
            onClick={() => {
              const A = URL.createObjectURL(
                new Blob([t.engine.reportHtml], {
                  type: "text/html",
                }),
              );
              (window.open(A, "_blank") ||
                downloadFile(
                  new TextEncoder().encode(t.engine.reportHtml),
                  t.filename.replace(/\.[^.]+$/, "") + "-engine-audit.html",
                  "text/html",
                ),
                setTimeout(() => URL.revokeObjectURL(A), 6e4));
            }}
          >
            <span>
              <Icon name="shield" />
            </span>
            <div>
              <strong>P6 engine audit</strong>
              <small>Every mapping decision, CPM oracle, self-check</small>
            </div>
            <b>AUDIT</b>
          </button>
        )}
      </div>
      <div className="checksum">
        <Icon name="lock" size={14} />
        <span>Target SHA-256</span>
        <code>{t.sha256}</code>
      </div>
      <div className="result-actions">
        <button className="button secondary" onClick={e}>
          Convert another schedule
        </button>
        <span>Nothing was silently discarded. Review preserved items in the audit.</span>
      </div>
    </section>
  );
}
export { SourceCard, TargetSelect, ScheduleProfile, OptionsPanel, IssueList, ConversionResult };
