import * as React from "react";
import { DEFAULT_OPTIONS } from "../xer/convert.js";
import { convertSchedule } from "../core/convert.js";
import { TARGET_FORMATS } from "../quality/dcma.js";
import { FileDrop, Icon, downloadFile, t5 } from "../ui/shell.jsx";
function BatchView({ onHistory: t }) {
  const [e, n] = React.useState([]),
    [i, o] = React.useState("xer"),
    [r, c] = React.useState(false);
  function d(f) {
    n((A) => [
      ...A,
      ...f.map((p) => ({
        file: p,
        state: "queued",
        message: "Ready",
      })),
    ]);
  }
  async function u() {
    c(true);
    for (let f = 0; f < e.length; f++)
      if (e[f].state === "queued") {
        n((A) =>
          A.map((p, g) =>
            g === f
              ? {
                  ...p,
                  state: "working",
                  message: "Converting and verifying…",
                }
              : p,
          ),
        );
        try {
          const A = await convertSchedule(e[f].file, i, DEFAULT_OPTIONS);
          (n((p) =>
            p.map((g, m) =>
              m === f
                ? {
                    ...g,
                    state: "done",
                    message: A.verification.passed ? "Verified" : "Review required",
                    result: A,
                  }
                : g,
            ),
          ),
            t({
              id: crypto.randomUUID(),
              file: e[f].file.name,
              source: A.schedule.sourceKind.toUpperCase(),
              target: i.toUpperCase(),
              when: new Date().toISOString(),
              passed: A.verification.passed,
              activities: A.schedule.activities.length,
            }));
        } catch (A) {
          n((p) =>
            p.map((g, m) =>
              m === f
                ? {
                    ...g,
                    state: "blocked",
                    message: A instanceof Error ? A.message : String(A),
                  }
                : g,
            ),
          );
        }
      }
    c(false);
  }
  return (
    <div className="view-shell">
      <div className="view-intro">
        <p>Apply one controlled mapping policy across multiple contractor or portfolio schedules.</p>
      </div>
      <section className="workspace-card">
        <div className="card-heading">
          <div>
            <span className="step-kicker">BATCH INPUT</span>
            <h2>Portfolio conversion queue</h2>
          </div>
          <div className="inline-target">
            <span>Convert all to</span>
            <select value={i} onChange={(f) => o(f.target.value)}>
              {TARGET_FORMATS.filter((f) => !f.requiresBridge).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} {f.extension}
                </option>
              ))}
            </select>
          </div>
        </div>
        <FileDrop onFiles={d} multiple compact={e.length > 0} />
        {e.length > 0 && (
          <div className="batch-table">
            <div className="batch-head">
              <span>Schedule</span>
              <span>Size</span>
              <span>Status</span>
              <span>Output</span>
            </div>
            {e.map((f, A) => (
              <div key={`${f.file.name}-${A}`} className="batch-row">
                <span className="batch-name">
                  <i className={`file-state ${f.state}`}>
                    <Icon
                      name={
                        f.state === "done"
                          ? "check"
                          : f.state === "blocked"
                            ? "close"
                            : f.state === "working"
                              ? "clock"
                              : "file"
                      }
                      size={14}
                    />
                  </i>
                  <span>
                    <strong>{f.file.name}</strong>
                    <small>{f.message}</small>
                  </span>
                </span>
                <span>{t5(f.file.size)}</span>
                <span>
                  <b className={`state-label ${f.state}`}>{f.state}</b>
                </span>
                <span>
                  {f.result ? (
                    <button
                      className="icon-button plain"
                      title="Download target"
                      onClick={() => downloadFile(f.result.bytes, f.result.filename, f.result.mime)}
                    >
                      <Icon name="download" />
                    </button>
                  ) : (
                    <button
                      className="icon-button plain"
                      title="Remove"
                      onClick={() => n((p) => p.filter((g, m) => m !== A))}
                    >
                      <Icon name="close" />
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      {e.length > 0 && (
        <div className="convert-footer">
          <div>
            <Icon name="stack" />
            <span>
              <strong>
                {e.length}
                {" schedule"}
                {e.length === 1 ? "" : "s"}
                {" queued"}
              </strong>
              <small>Each output receives its own evidence package.</small>
            </span>
          </div>
          <button
            className="button primary convert-button"
            disabled={r || !e.some((f) => f.state === "queued")}
            onClick={u}
          >
            {r ? (
              <>
                <span className="button-spinner" />
                Processing batch…
              </>
            ) : (
              <>
                <Icon name="play" />
                Run batch conversion
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
export { BatchView };
