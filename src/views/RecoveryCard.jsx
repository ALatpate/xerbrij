import * as React from "react";
import { formatDate } from "../reports/pdf.js";
import { io } from "../reports/programme-pdf.js";
import { programmeName, revisionOf } from "../core/names.js";
import { Chart, chartToPdf, columnChart, waterfallChart, xgProg } from "../ui/report-charts.jsx";
import { formatDay, formatNumber } from "../core/format.js";
import { KEY_MILESTONE, checkRecovery } from "../decide/engine.js";
import { xdD, xdPc } from "./DecisionsView.jsx";
/* ===== recovery check inside Compare ===== */
const XR_K = {
  dur: "Duration",
  link: "Links before it",
  cstr: "Constraint",
};
const xrGoals = (d) => [
  ["", "Overall finish"],
  ...d.out.ms
    .filter((r) => r.d < -0.5 && r.to)
    .slice(0, 25)
    .map((r) => [r.id, r.name]),
];
function recoveryFindings(r) {
  const n = r.pick.length,
    L = [],
    g = r.goal.name;
  if (r.gain > 0.5 && n)
    L.push([
      r.hard ? "bad" : "warn",
      `${n} of ${r.all} change${r.all === 1 ? "" : "s"} carr${n === 1 ? "ies" : "y"} ${xdPc(Math.min(1, r.share))} of the days won back`,
      "Check these first. If one of them is not achievable, the recovery is not either.",
    ]);
  r.hard &&
    L.push([
      "bad",
      `${r.hard} of them ${r.hard === 1 ? "is" : "are"} cut by more than 30%`,
      "Ask what is different now: more people, longer shifts or less work.",
    ]);
  if (r.first)
    L.push([
      "neutral",
      `First proof: ${r.first.x.name} by ${formatDay(r.first.now)}`,
      `It was ${formatDay(r.first.was)}. If this date is missed, treat the recovery as failed.`,
    ]);
  if (r.won > 0.5)
    L.push(
      r.early < 0.25
        ? [
            "bad",
            "The days come back late",
            `No milestone in the first half of the remaining programme improves by much. There is little chance to see it failing before ${formatDay(r.half)}.`,
          ]
        : [
            "good",
            "Some of the gain shows early",
            `Milestones before ${formatDay(r.half)} already carry ${xdPc(r.early)} of it.`,
          ],
    );
  if (r.won - r.gain > 0.5 && r.gain >= 0)
    L.push([
      "neutral",
      `${xdD(r.won - r.gain)} come from progress, calendars or added and deleted activities`,
      "These are not in the list of changes.",
    ]);
  return L;
}
function RecoveryCard({ d, onRes }) {
  const [g, setG] = React.useState(null),
    [r, setR] = React.useState(null),
    G = React.useMemo(() => xrGoals(d), [d]),
    cur = g == null ? (d.move < -0.5 ? "" : G[1]?.[0]) : g;
  React.useEffect(() => {
    setR(null);
    if (cur == null) {
      onRes(null);
      return;
    }
    const t = setTimeout(() => {
      const v = checkRecovery(d.a.sch, d.b.sch, cur || null);
      setR(v);
      onRes(v.no ? null : v);
    }, 60);
    return () => clearTimeout(t);
  }, [d, cur]);
  if (cur == null) return null;
  return (
    <section className="workspace-card">
      <div className="xt-h">
        <h3>Can we believe the recovery?</h3>
        <select className="xr-s" aria-label="Date to check" value={cur} onChange={(e) => setG(e.target.value)}>
          {G.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {!r ? (
        <p className="engine-line">Working out which changes win the days back…</p>
      ) : r.no ? (
        <p className="xt-n">{r.no}</p>
      ) : (
        <>
          <p className="xr-h">
            {r.won > 0.5
              ? `${xdD(r.won)} won back: ${formatDay(r.was)} to ${formatDay(r.now)}`
              : `${r.goal.name} has not improved.`}
          </p>
          {r.won > 0.5 && (
            <div className="xt-two">
              <div>
                {recoveryFindings(r).map((k, i) => (
                  <div key={i} className={"xd-l " + k[0]}>
                    <b>{k[1]}</b>
                    <span>{k[2]}</span>
                  </div>
                ))}
              </div>
              <div>
                {r.pick.length > 0 ? (
                  <>
                    <Chart
                      draw={waterfallChart}
                      data={{
                        steps: r.pick
                          .slice(0, 10)
                          .map((e) => [
                            e.x.name.length > 34 ? e.x.name.slice(0, 33) + "…" : e.x.name,
                            -Math.round(e.gain * 10) / 10,
                          ]),
                      }}
                      w={640}
                      label="Days won back by each change"
                    />
                    <table className="xt-c">
                      <thead>
                        <tr>
                          <th>Activity</th>
                          <th>Change</th>
                          <th>Was</th>
                          <th>Now</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.pick.slice(0, 15).map((e, i) => (
                          <tr key={i}>
                            <td>
                              {e.x.id}
                              <br />
                              {e.x.name}
                            </td>
                            <td>{XR_K[e.k]}</td>
                            <td>{e.from}</td>
                            <td className={e.k === "dur" && e.cut > 0.3 ? "xt-badt" : ""}>{e.to}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <p className="xt-n">No single duration, link or constraint explains the gain.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
function xrPdf(f, r) {
  if (!r || r.won <= 0.5) return;
  f.h2(
    "Can we believe the recovery?",
    `${r.goal.name}: ${xdD(r.won)} won back, ${formatDay(r.was)} to ${formatDay(r.now)}.`,
    50,
  );
  f.lines(
    recoveryFindings(r).map((k) => ({
      text: k[1],
      sub: k[2],
      tone: k[0],
    })),
  );
  if (r.pick.length) {
    chartToPdf(f, waterfallChart, {
      steps: r.pick
        .slice(0, 10)
        .map((e) => [e.x.name.length > 34 ? e.x.name.slice(0, 33) + "..." : e.x.name, -Math.round(e.gain * 10) / 10]),
    });
    f.table(
      ["Activity ID", "Activity", "Change", "Was", "Now"],
      r.pick.slice(0, 20).map((e) => [e.x.id, e.x.name, XR_K[e.k], e.from, e.to]),
      {
        widths: {
          0: 40,
          2: 30,
          3: 44,
          4: 44,
        },
      },
    );
  }
}
/* first pages of the older reports */
function programmeCover(r, t, e, k) {
  const base = programmeName(String(e.sourceName || t.projectName).replace(/\.[^.]+$/, "")),
    rev = revisionOf(String(e.sourceName || "").replace(/\.[^.]+$/, "")),
    g = xgProg(
      {
        ...t,
        activities: k.acts,
      },
      44,
    ),
    D = (v) => (Number.isFinite(v) ? formatDate(v) : "Not set"),
    ms = k.ms.filter((m) => !m.actualFinish && KEY_MILESTONE.test(m.name)),
    seen = new Set(),
    nx = k.ms.filter((m) => !m.actualFinish && (!Number.isFinite(k.dd) || io(m.finish) >= k.dd)).slice(0, 1)[0],
    key = ms.filter((m) => {
      const n = m.name.replace(/\s*\([^)]*\)\s*$/, "") + formatDate(m.finish);
      return !seen.has(n) && seen.add(n);
    });
  r.cover(
    base,
    `Programme report${rev ? " · revision " + rev : ""}`,
    [
      ["Data date", D(k.dd)],
      ["Start", D(k.s)],
      ["Activities", `${k.acts.length.toLocaleString("en-GB")} (${k.open.toLocaleString("en-GB")} open)`],
      ["Links", t.relationships.length.toLocaleString("en-GB")],
      ["Report date", formatDate(Date.now())],
    ],
    {
      v: Number.isFinite(k.f) ? formatDay(k.f) : "–",
      l: "planned finish",
    },
  );
  r.h2("Summary");
  r.lines([
    {
      text: `The programme finishes on ${D(k.f)}`,
      sub: `${k.crit.toLocaleString("en-GB")} open activities are critical. ${k.done.toLocaleString("en-GB")} are complete and ${k.prog.toLocaleString("en-GB")} are in progress.`,
      tone: "neutral",
    },
    ...(nx
      ? [
          {
            text: `Next milestone: ${nx.name}, ${formatDate(nx.finish)}`,
            tone: "neutral",
          },
        ]
      : []),
    ...(g.peak
      ? [
          {
            text: `The busiest period has ${g.peak}`,
            sub: "Check that the team can supply this many work fronts at once.",
            tone: "neutral",
          },
        ]
      : []),
  ]);
  g.work && (r.h2("Tasks under way", "", 60), chartToPdf(r, columnChart, g.work));
  const kk = key.length > 14 ? key.filter((_, i) => i % Math.ceil(key.length / 14) === 0 || i === key.length - 1) : key;
  kk.length &&
    (r.h2("Key milestones", "", 30),
    r.table(
      ["Milestone", "Date", "Float, days"],
      kk.map((m) => [
        m.name,
        formatDate(m.finish),
        m.totalFloatHours == null
          ? ""
          : formatNumber(m.totalFloatHours / (t.calendars.find((c) => c.id === m.calendarId)?.hoursPerDay || 8)),
      ]),
      {
        widths: {
          1: 30,
          2: 28,
        },
        align: {
          2: "right",
        },
        fontSize: 7.8,
      },
    ));
  g.float &&
    (r.h2("Total float, working days", "Number of open activities in each band. Pink is above 44 days.", 60),
    chartToPdf(r, columnChart, g.float));
}
export { RecoveryCard, xrPdf, programmeCover };
