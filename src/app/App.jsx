import * as React from "react";
import { useIdentity } from "./identity.js";
import { GraphView } from "../views/GraphView.jsx";
import { EvmView } from "../views/EvmView.jsx";
import { RiskView } from "../views/RiskView.jsx";
import { PageHeader, Sidebar } from "../ui/shell.jsx";
import { ConvertView } from "../views/ConvertView.jsx";
import { QualityView } from "../views/QualityView.jsx";
import { BatchView } from "../views/BatchView.jsx";
import { ProfilesView } from "../views/ProfilesView.jsx";
import { FormatsView } from "../views/FormatsView.jsx";
import { ViewerView } from "../views/ViewerView.jsx";
import { CompareView } from "../views/CompareView.jsx";
import { DecisionsView } from "../views/DecisionsView.jsx";
import { ThreeView } from "../views/ThreeView.jsx";
import { InspectorView } from "../views/InspectorView.jsx";
import { IssueView } from "../views/IssueView.jsx";
import { ProgressView } from "../views/ProgressView.jsx";
import { REPO_URL } from "./brand.js";
import { BrandMark, WelcomePage } from "./WelcomePage.jsx";
import { AboutView, HomeView } from "../views/HomeView.jsx";
function App() {
  const [t, e] = React.useState("home"),
    [n, i] = React.useState(() => {
      try {
        localStorage.removeItem("xerbrij-history");
      } catch {}
      return [];
    });
  function o(p) {
    i((g) => [p, ...g].slice(0, 20));
  }
  const [r, c] = useIdentity(),
    [d, u] = React.useState(false),
    [f, A] = React.useState(() => new Set([t]));
  return (
    React.useEffect(() => {
      A((p) => (p.has(t) ? p : new Set([...p, t])));
      window.scrollTo(0, 0);
    }, [t]),
    React.useEffect(() => {
      const h = (q) => e(q.detail.view);
      window.addEventListener("xb-go", h);
      return () => window.removeEventListener("xb-go", h);
    }, []),
    !r || d ? (
      <WelcomePage
        initial={d ? r : null}
        onDone={(p) => {
          (c(p), u(false));
        }}
        onCancel={d && r ? () => u(false) : undefined}
      />
    ) : (
      <div className="app-shell">
        <Sidebar view={t} onView={e} history={n} />
        <main className="main-canvas">
          <PageHeader view={t} history={n} identity={r} onEdit={() => u(true)} onSwitch={() => c(null)} />
          <div className="content-canvas">
            {[
              ["home", <HomeView />],
              ["decide", <DecisionsView />],
              ["issue", <IssueView />],
              ["progress", <ProgressView />],
              ["three", <ThreeView />],
              ["raw", <InspectorView />],
              ["about", <AboutView />],
              ["convert", <ConvertView onHistory={o} />],
              ["quality", <QualityView />],
              ["risk", <RiskView />],
              ["graph", <GraphView />],
              ["evm", <EvmView />],
              ["viewer", <ViewerView />],
              ["compare", <CompareView />],
              ["batch", <BatchView onHistory={o} />],
              ["profiles", <ProfilesView onUse={() => e("convert")} />],
              ["formats", <FormatsView />],
            ].map(([p, g]) =>
              f.has(p) ? (
                <div
                  key={p}
                  className="view-keep"
                  style={
                    t === p
                      ? undefined
                      : {
                          display: "none",
                        }
                  }
                  aria-hidden={t !== p}
                >
                  {g}
                </div>
              ) : null,
            )}
          </div>
          <footer className="app-footer">
            <div className="footer-brand">
              <BrandMark size={26} />
              <span className="footer-credit">
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  Free and open source on GitHub
                </a>
              </span>
            </div>
            <span className="footer-claim">Read any schedule. Trust every date.</span>
            <span className="footer-note">Xerbrij · processed on this device · nothing is uploaded</span>
          </footer>
        </main>
      </div>
    )
  );
}
function startPointerGlow() {
  if (typeof window > "u") return;
  const t = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    e = window.matchMedia?.("(pointer: coarse)").matches;
  if (t || e) return;
  const n = document.documentElement;
  let i = window.innerWidth * 0.6,
    o = window.innerHeight * 0.35,
    r = i,
    c = o,
    d = 0,
    u = false;
  const f = document.createElement("div");
  ((f.className = "pointer-glow"), f.setAttribute("aria-hidden", "true"), document.body.appendChild(f));
  const A = () => {
    ((r += (i - r) * 0.08),
      (c += (o - c) * 0.08),
      n.style.setProperty("--mx", `${r.toFixed(1)}px`),
      n.style.setProperty("--my", `${c.toFixed(1)}px`),
      n.style.setProperty("--px", `${(r / Math.max(1, window.innerWidth) - 0.5).toFixed(3)}`),
      n.style.setProperty("--py", `${(c / Math.max(1, window.innerHeight) - 0.5).toFixed(3)}`),
      Math.abs(i - r) > 0.3 || Math.abs(o - c) > 0.3 ? (d = requestAnimationFrame(A)) : ((d = 0), (u = false)));
  };
  (window.addEventListener(
    "pointermove",
    (p) => {
      ((i = p.clientX), (o = p.clientY), u || ((u = true), (d = requestAnimationFrame(A))));
    },
    {
      passive: true,
    },
  ),
    window.addEventListener("blur", () => {
      (d && cancelAnimationFrame(d), (d = 0), (u = false));
    }),
    A());
}
export { App, startPointerGlow };
