import * as React from "react";
import { Icon } from "../ui/shell.jsx";
import { ActivityLink, useOpenFiles } from "./DecisionsView.jsx";
import { x3Still } from "./ThreeView.jsx";
/* ===== home, about, navigation ===== */
const NAVIGATION = [
  ["", ["home"]],
  ["Convert", ["convert", "batch", "profiles", "formats", "raw"]],
  ["Check", ["quality", "issue", "compare", "progress"]],
  ["Decide", ["decide", "risk", "evm"]],
  ["See", ["viewer", "three", "graph"]],
  ["", ["about"]],
];
const XH_D = (() => {
  const r = xdRngLite(11),
    c = [],
    nx = 20,
    nz = 6;
  for (let z = 0; z < nz; z++) {
    const a = z * 2.4,
      b = a + 7 + r() * 6;
    for (let i = 0; i < nx; i++)
      if (i >= a - 1 && i <= b) {
        const m = 1 - Math.abs((i - (a + b) / 2) / ((b - a) / 2 + 1));
        c.push({
          i,
          z,
          h: Math.max(1, Math.round(1 + m * 9 * (0.6 + 0.6 * r()))),
          col: r() < 0.16 ? "b" : i < 3 ? "g" : "a",
        });
      }
  }
  return {
    nx,
    nz,
    cells: c,
    max: 10,
    xl: [],
    zl: [],
    dd: -1,
  };
})();
function xdRngLite(s) {
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const BigIcon = ({ n, z = 26 }) =>
  React.createElement(Icon, {
    name: n,
    size: z,
  });
function TiltTile({ children, ...p }) {
  return (
    <button
      {...p}
      onPointerMove={(e) => {
        if (x3Still()) return;
        const b = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - b.top) / b.height) * 9}deg`);
        e.currentTarget.style.setProperty("--ry", `${((e.clientX - b.left) / b.width - 0.5) * 9}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--rx", "0deg");
        e.currentTarget.style.setProperty("--ry", "0deg");
      }}
    >
      {children}
    </button>
  );
}
/* QA: the activities behind each failed check, one click from the file */
function FailedActivities({ sch, dcma, name }) {
  const bad = dcma.checks.filter((x) => x.passed === false && x.failing.length),
    [k, setK] = React.useState(0),
    L = useOpenFiles(),
    f = L.find((x) => x.name === name),
    c = bad[Math.min(k, bad.length - 1)];
  if (!c) return null;
  return (
    <section className="workspace-card">
      <div className="xt-h">
        <h3>Activities behind each failed check</h3>
        {f?.kind === "xer" && <p className="xt-n">Click an ID to see it in the file.</p>}
      </div>
      <div className="xc-tabs">
        {bad.map((x, i) => (
          <button key={x.no} className={c === x ? "on" : ""} onClick={() => setK(i)}>
            {x.name} <b>{x.failing.length.toLocaleString("en-GB")}</b>
          </button>
        ))}
      </div>
      <div className="xt-sc">
        <table className="xt-c">
          <thead>
            <tr>
              <th>Activity ID</th>
              <th>Activity</th>
              <th>Finding</th>
            </tr>
          </thead>
          <tbody>
            {c.failing.slice(0, 200).map((q, i) => (
              <tr key={i}>
                <td>
                  <ActivityLink id={q.id} f={f} />
                </td>
                <td>{q.name}</td>
                <td>{q.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {c.failing.length > 200 && (
        <p className="xt-n">
          {(c.failing.length - 200).toLocaleString("en-GB")} more are in the DCMA Findings workbook.
        </p>
      )}
    </section>
  );
}
export { NAVIGATION, XH_D, BigIcon, TiltTile, FailedActivities };
