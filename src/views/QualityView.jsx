import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { setActiveSchedule, useActiveSchedule } from "../app/session.js";
import { readScheduleFile } from "../readers/index.js";
import { dcmaReportPage, runDcma, scheduleFacts } from "../quality/dcma.js";
import { writeXlsx } from "../reports/xlsx.js";
import { useDcmaSettings } from "../quality/settings.js";
import { DcmaProfiles, K4 } from "../quality/profiles.jsx";
import { qualityWorkbook } from "../reports/quality-xlsx.js";
import { FileDrop, Icon, ScoreRing, downloadFile, formatShortDate } from "../ui/shell.jsx";
import { IssueList } from "../ui/convert-parts.jsx";
import { dcmaPdf } from "../quality/tests.js";
import { XgQa } from "../ui/report-charts.jsx";
import { FailedActivities } from "./home-parts.jsx";
function QualityView() {
  const t = useActiveSchedule(),
    [e, n] = React.useState(null),
    [i, o] = React.useState(null),
    [r, c] = React.useState(false),
    [d, u] = React.useState(""),
    [f] = useDcmaSettings(),
    [A, p] = React.useState(false),
    g = K4(f),
    m = i?.schedule ? scheduleFacts(i.schedule, f) : null,
    w = i?.schedule ? runDcma(i.schedule, f) : null,
    v = () => (i?.schedule?.projectId || "schedule").toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
    y = () => {
      if (!i?.schedule || !w) return;
      const S = dcmaReportPage(i.schedule, w, e?.name || "source", preparedByText()),
        N = URL.createObjectURL(
          new Blob([S], {
            type: "text/html",
          }),
        );
      (window.open(N, "_blank") ||
        downloadFile(new TextEncoder().encode(S), `${v()}-dcma-assessment.html`, "text/html"),
        setTimeout(() => URL.revokeObjectURL(N), 6e4));
    },
    x = () => {
      if (!(!i?.schedule || !w))
        try {
          downloadFile(
            dcmaPdf(i.schedule, e?.name || "source", f, w, preparedByText(), g),
            `${v()}-schedule-quality.pdf`,
            "application/pdf",
          );
        } catch (S) {
          u(`PDF export failed: ${S.message}`);
        }
    },
    k = () => {
      !i?.schedule ||
        !w ||
        downloadFile(
          writeXlsx(
            qualityWorkbook(i.schedule, e?.name || "source", {
              dcma: w,
              settings: f,
              preparedBy: preparedByText(),
              profileLabel: g,
            }),
          ),
          `${v()}-quality-drilldown.xlsx`,
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
    };
  async function j(S) {
    if (S[0]) {
      (n(S[0]), c(true), u(""));
      try {
        const N = await readScheduleFile(S[0]);
        (o(N), setActiveSchedule(S[0], N));
      } catch (N) {
        (o(null), u(N instanceof Error ? N.message : String(N)));
      } finally {
        c(false);
      }
    }
  }
  return (
    <div className="view-shell">
      <div className="view-intro">
        <p>Separate source quality problems from translation risk before you migrate.</p>
      </div>
      {e ? (
        r ? (
          <div className="workspace-card analysis-loading">
            <span className="spinner" />
            <div>
              <strong>Running schedule assurance</strong>
              <p>Checking logic, progress, constraints, float and field integrity…</p>
            </div>
          </div>
        ) : i?.schedule && m ? (
          <>
            <section className="qa-hero workspace-card">
              <div className="qa-score-block">
                <ScoreRing
                  value={w ? w.score : 0}
                  label="DCMA score"
                  tone={w && w.score >= 80 ? "green" : w && w.score >= 50 ? "amber" : "red"}
                />
                <div>
                  <span className="step-kicker">SCHEDULE HEALTH · DCMA 14-POINT</span>
                  <h2>{i.schedule.projectName}</h2>
                  <p>
                    {e.name}
                    {" · Data date "}
                    {formatShortDate(i.schedule.dataDate)}
                  </p>
                  <p className="muted small">
                    {w ? `${w.passedCount} of ${w.applicable} applicable checks passed` : ""}
                    {" · thresholds: "}
                    {g}. The counts below are what the checks are measured on; the DCMA score is the only score.
                  </p>
                </div>
              </div>
              <button
                className="button secondary"
                onClick={() => {
                  (n(null), o(null));
                }}
              >
                Inspect another
              </button>
            </section>
            <div className="metric-grid">
              {[
                [
                  "Open ends",
                  m.openEnds,
                  "Incomplete activities lacking a predecessor or successor",
                  m.openEnds ? "amber" : "green",
                ],
                [
                  "Hard constraints",
                  m.hardConstraints,
                  "Must Start/Finish constraints",
                  m.hardConstraints ? "amber" : "green",
                ],
                ["Leads", m.leads, "Negative relationship lag", m.leads ? "amber" : "green"],
                ["Dangling logic", m.dangling, "Relationships with missing endpoints", m.dangling ? "red" : "green"],
                [
                  "High float",
                  m.highFloat,
                  `More than ${f.highFloatDays} working days`,
                  m.highFloat ? "amber" : "green",
                ],
                [
                  "Negative float",
                  m.negativeFloat,
                  "Incomplete activities below zero",
                  m.negativeFloat ? "red" : "green",
                ],
                [
                  "Long duration",
                  m.longDuration,
                  `More than ${f.highDurationDays} working days`,
                  m.longDuration ? "amber" : "green",
                ],
                ["Positive lags", m.lags, "Relationships using delay", m.lags ? "blue" : "green"],
              ].map(([S, N, D, T]) => (
                <article key={String(S)} className="metric-card">
                  <span className={`metric-dot ${T}`} />
                  <strong>{String(N)}</strong>
                  <h3>{String(S)}</h3>
                  <p>{String(D)}</p>
                </article>
              ))}
            </div>
            <XgQa sch={i.schedule} lim={f.highFloatDays} />
            <FailedActivities sch={i.schedule} dcma={w} name={e?.name} />
            <section className="workspace-card">
              <div className="card-heading">
                <div>
                  <span className="step-kicker">FINDINGS</span>
                  <h2>Translation and data integrity</h2>
                </div>
                <button
                  className="button secondary small"
                  onClick={() =>
                    downloadFile(
                      new TextEncoder().encode(
                        JSON.stringify(
                          {
                            project: i.schedule?.projectName,
                            dcma: w
                              ? {
                                  score: w.score,
                                  passed: w.passedCount,
                                  applicable: w.applicable,
                                  thresholds: g,
                                  checks: w.checks.map((S) => ({
                                    no: S.no,
                                    name: S.name,
                                    value: S.value,
                                    threshold: S.threshold,
                                    passed: S.passed,
                                  })),
                                }
                              : null,
                            counts: {
                              ...m,
                              index: undefined,
                            },
                            issues: i.issues,
                          },
                          null,
                          2,
                        ),
                      ),
                      `${e.name.replace(/\.[^.]+$/, "")}.qa.json`,
                      "application/json",
                    )
                  }
                >
                  <Icon name="download" size={15} />
                  Export QA
                </button>
              </div>
              <IssueList issues={i.issues} />
            </section>
            {w && (
              <section className="dcma-panel">
                <header className="dcma-head">
                  <div>
                    <p className="eyebrow">DCMA 14-POINT ASSESSMENT</p>
                    <h3>Schedule health</h3>
                    <p className="dcma-sub">
                      {w.passedCount}
                      {" of "}
                      {w.applicable}
                      {" applicable checks passed · working days at "}
                      {w.hoursPerDay}
                      {" h/day · the same score as the ring above"}
                    </p>
                  </div>
                  <div className={`dcma-score ${w.score >= 80 ? "good" : w.score >= 50 ? "warn" : "bad"}`}>
                    {w.score}%
                  </div>
                  <div className="btn-row">
                    <button className="dcma-report" onClick={() => p(!A)}>
                      {A ? "Hide settings" : "DCMA settings"}
                      <i className="profile-tag" title="threshold profile in use">
                        {g}
                      </i>
                    </button>
                    <button className="dcma-report" onClick={k}>
                      Excel drill-down
                    </button>
                    <button className="dcma-report" onClick={y}>
                      HTML
                    </button>
                    <button className="dcma-report primary" onClick={x}>
                      Export PDF
                    </button>
                  </div>
                </header>
                {A && <DcmaProfiles />}
                <div className="dcma-grid">
                  {w.checks.map((S) => (
                    <div key={S.no} className={`dcma-check ${S.passed === null ? "na" : S.passed ? "pass" : "fail"}`}>
                      <span className="dcma-no">{S.no}</span>
                      <div className="dcma-body">
                        <strong>{S.name}</strong>
                        <span>{S.value}</span>
                        <small>
                          {"needs "}
                          {S.threshold}
                        </small>
                      </div>
                      <b>{S.passed === null ? "N/A" : S.passed ? "PASS" : "FAIL"}</b>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="error-banner">
            <Icon name="warning" />
            <div>
              <strong>Schedule could not be inspected</strong>
              <p>{d || i?.issues[0]?.message || "Use a supported interchange format."}</p>
            </div>
          </div>
        )
      ) : (
        <>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">SCHEDULE HEALTH</span>
                <h2>Inspect a programme</h2>
              </div>
              {t && (
                <button
                  className="button secondary small"
                  onClick={() => {
                    (n(t.file), o(t.analysis), u(""));
                  }}
                >
                  <Icon name="file" size={15} />
                  {"Use "}
                  {t.file.name}
                </button>
              )}
            </div>
            <FileDrop onFiles={j} />
          </section>
          <section className="workspace-card">
            <div className="card-heading">
              <div>
                <span className="step-kicker">DCMA 14-POINT THRESHOLDS</span>
                <h2>Threshold profiles</h2>
                <p className="muted small">
                  {"Profile in use: "}
                  <b>{g}</b>. Keep one profile per client or contract; the profile in use applies to every assessment
                  and every export.
                </p>
              </div>
              <button className="button secondary small" onClick={() => p(!A)}>
                {A ? "Hide" : "Manage profiles"}
              </button>
            </div>
            {A && <DcmaProfiles />}
          </section>
        </>
      )}
    </div>
  );
}
export { QualityView };
