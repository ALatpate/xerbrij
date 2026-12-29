import * as React from "react";
import { initialsOf } from "../app/identity.js";
import { exportFileName } from "../core/names.js";
import { NAVIGATION } from "../views/home-parts.jsx";
import { APP_VERSION, REPO_URL, fullName } from "../app/brand.js";
import { SidebarBrand, SidebarLines } from "../app/WelcomePage.jsx";
const VIEWS = [
  {
    id: "home",
    label: "Home",
    icon: "home",
  },
  {
    id: "convert",
    label: "Convert",
    icon: "swap",
  },
  {
    id: "decide",
    label: "Decisions",
    icon: "target",
  },
  {
    id: "issue",
    label: "Issue check",
    icon: "check",
  },
  {
    id: "progress",
    label: "Progress check",
    icon: "bars",
  },
  {
    id: "three",
    label: "3D programme",
    icon: "cube",
  },
  {
    id: "raw",
    label: "File inspector",
    icon: "search",
  },
  {
    id: "about",
    label: "About",
    icon: "user",
  },
  {
    id: "quality",
    label: "QA Studio",
    icon: "pulse",
  },
  {
    id: "risk",
    label: "Risk / QSRA",
    icon: "bars",
  },
  {
    id: "graph",
    label: "Schedule graph",
    icon: "graph",
  },
  {
    id: "evm",
    label: "EVM & Labour",
    icon: "clock",
  },
  {
    id: "viewer",
    label: "Schedule viewer",
    icon: "gantt",
  },
  {
    id: "compare",
    label: "Compare",
    icon: "compare",
  },
  {
    id: "batch",
    label: "Batch jobs",
    icon: "stack",
  },
  {
    id: "profiles",
    label: "Mapping profiles",
    icon: "sliders",
  },
  {
    id: "formats",
    label: "Format map",
    icon: "grid",
  },
];
function Icon({ name: t, size: e = 18 }) {
  const n = {
    home: <path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z" />,
    target: (
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
      </>
    ),
    cube: <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />,
    cloud: <path d="M7 18a4 4 0 0 1-.5-7.97 6 6 0 0 1 11.6 1.02A3.5 3.5 0 0 1 17.5 18z" />,
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    bars: <path d="M4 20V12M9 20V6M14 20V9M19 20V15" />,
    graph: (
      <>
        <circle cx="5" cy="12" r="2.4" />
        <circle cx="19" cy="6" r="2.4" />
        <circle cx="19" cy="18" r="2.4" />
        <path d="m7.2 11 9.6-4M7.2 13l9.6 4" />
      </>
    ),
    gantt: <path d="M4 6h9M7 12h9M12 18h8" />,
    compare: <path d="M5 4h5v16H5zM14 4h5v16h-5zM10 12h4" />,
    swap: (
      <>
        <path d="M4 7h13" />
        <path d="m14 4 3 3-3 3" />
        <path d="M20 17H7" />
        <path d="m10 14-3 3 3 3" />
      </>
    ),
    pulse: (
      <>
        <path d="M3 12h4l2-7 4 14 2-7h6" />
      </>
    ),
    stack: (
      <>
        <rect x="4" y="4" width="16" height="5" rx="1" />
        <rect x="4" y="10" width="16" height="5" rx="1" />
        <rect x="4" y="16" width="16" height="4" rx="1" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 6h6M14 6h6M4 12h10M18 12h2M4 18h2M10 18h10" />
        <circle cx="12" cy="6" r="2" />
        <circle cx="16" cy="12" r="2" />
        <circle cx="8" cy="18" r="2" />
      </>
    ),
    grid: (
      <>
        <rect x="4" y="4" width="6" height="6" rx="1" />
        <rect x="14" y="4" width="6" height="6" rx="1" />
        <rect x="4" y="14" width="6" height="6" rx="1" />
        <rect x="14" y="14" width="6" height="6" rx="1" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M5 15v4h14v-4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    shield: (
      <>
        <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    file: (
      <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v5h5" />
        <path d="M9 13h6M9 17h6" />
      </>
    ),
    download: (
      <>
        <path d="M12 4v11" />
        <path d="m8 11 4 4 4-4" />
        <path d="M5 20h14" />
      </>
    ),
    chevron: <path d="m9 6 6 6-6 6" />,
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.4 4.2L18 9l-4.6 1.8L12 15l-1.4-4.2L6 9l4.6-1.8L12 3Z" />
        <path d="m19 15 .7 2.1L22 18l-2.3.9L19 21l-.7-2.1L16 18l2.3-.9L19 15Z" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    search: (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 5 5" />
      </>
    ),
    warning: (
      <>
        <path d="M12 4 3 20h18L12 4Z" />
        <path d="M12 9v5M12 17h.01" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    play: <path d="m9 6 9 6-9 6V6Z" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    scale: (
      <>
        <path d="M12 4v16M5 20h14" />
        <path d="M4 8h16" />
        <path d="m7 8-3 7a3 3 0 0 0 6 0l-3-7Z" />
        <path d="m17 8-3 7a3 3 0 0 0 6 0l-3-7Z" />
      </>
    ),
  };
  return (
    <svg
      width={e}
      height={e}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {n[t]}
    </svg>
  );
}
function formatName(t) {
  return (
    {
      mspdi: "Microsoft Project XML",
      mpp: "Microsoft Project MPP",
      mpx: "Microsoft Project MPX",
      xer: "Primavera P6 XER",
      pmxml: "Primavera P6 XML",
      gan: "GanttProject GAN",
      csv: "Schedule CSV",
      json: "Canonical JSON",
      pp: "Asta Powerproject PP",
      spx: "Safran Project SPX",
      bk3: "Deltek Open Plan BK3",
      pod: "ProjectLibre POD",
      tilos: "TILOS",
      suretrak: "Primavera SureTrak",
      sdef: "USACE SDEF",
    }[t] || "Not detected"
  );
}
function t5(t) {
  return t < 1024 ? `${t} B` : t < 1024 * 1024 ? `${Math.round(t / 1024)} KB` : `${(t / 1024 / 1024).toFixed(1)} MB`;
}
function formatShortDate(t) {
  if (!t) return "Not set";
  const e = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return e
    ? new Intl.DateTimeFormat("en-IE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(`${e[1]}-${e[2]}-${e[3]}T12:00:00Z`))
    : t;
}
function kI(t) {
  return t.severity === "error" ? "blocked" : t.severity === "warning" ? "review" : "noted";
}
function downloadFile(t, e, n) {
  e = exportFileName(e);
  const i = new Blob([t.buffer.slice(t.byteOffset, t.byteOffset + t.byteLength)], {
      type: n,
    }),
    o = URL.createObjectURL(i),
    r = document.createElement("a");
  ((r.href = o),
    (r.download = e),
    document.body.appendChild(r),
    r.click(),
    r.remove(),
    setTimeout(() => URL.revokeObjectURL(o), 1200));
}
function ScoreRing({ value: t, label: e, tone: n = "green" }) {
  return (
    <div
      className={`score-ring ${n}`}
      style={{
        "--score": `${Math.max(0, Math.min(100, t)) * 3.6}deg`,
      }}
    >
      <div>
        <strong>{t}%</strong>
        <span>{e}</span>
      </div>
    </div>
  );
}
function MiniBar({ label: t, value: e, max: n, tone: i = "navy" }) {
  const o = n ? Math.min(100, Math.round((e / n) * 100)) : 0;
  return (
    <div className="mini-bar">
      <div className="mini-bar-label">
        <span>{t}</span>
        <strong>{e}</strong>
      </div>
      <div className="mini-bar-track">
        <span
          className={i}
          style={{
            width: `${o}%`,
          }}
        />
      </div>
    </div>
  );
}
function FileDrop({ onFiles: t, multiple: e = false, compact: n = false, title: i, hint: o, accept: r }) {
  const c = React.useRef(null),
    [d, u] = React.useState(false);
  return (
    <div
      className={`drop-zone ${d ? "dragging" : ""} ${n ? "compact" : ""}`}
      onDragOver={(f) => {
        (f.preventDefault(), u(true));
      }}
      onDragLeave={() => u(false)}
      onDrop={(f) => {
        (f.preventDefault(), u(false), t(Array.from(f.dataTransfer.files)));
      }}
      onClick={() => c.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(f) => {
        (f.key === "Enter" || f.key === " ") && c.current?.click();
      }}
    >
      <input
        ref={c}
        type="file"
        hidden
        multiple={e}
        accept={
          r ||
          ".xer,.xml,.pmxml,.mpx,.gan,.csv,.tsv,.json,.mpp,.mpt,.mpd,.mpw,.pp,.ppb,.mdb,.spx,.sp,.spp,.bk3,.pod,.hsp,.dir,.stx,.sdef"
        }
        onChange={(f) => t(Array.from(f.target.files || []))}
      />
      <div className="upload-mark">
        <Icon name="upload" size={22} />
      </div>
      <div>
        <strong>{i || (e ? "Drop schedules for a batch job" : "Drop a schedule to begin")}</strong>
        <p>
          {o ||
            (e
              ? "Select multiple MPP, XER, XML, MPX, GAN, JSON or CSV files"
              : "MPP, XER, P6 XML, MSP XML/MPX, GAN, JSON and CSV — processed on this device")}
        </p>
      </div>
      <button className="button secondary small" type="button">
        Browse files
      </button>
    </div>
  );
}
function UserMenu({ identity: t, onEdit: e, onSwitch: n }) {
  const [i, o] = React.useState(false),
    r = React.useRef(null);
  return (
    React.useEffect(() => {
      if (!i) return;
      const c = (d) => {
        r.current && !r.current.contains(d.target) && o(false);
      };
      return (document.addEventListener("mousedown", c), () => document.removeEventListener("mousedown", c));
    }, [i]),
    (
      <div className="user-menu-wrap" ref={r}>
        <button
          className={`avatar avatar-button ${i ? "open" : ""}`}
          title={fullName(t)}
          onClick={() => o(!i)}
          aria-haspopup="menu"
          aria-expanded={i}
        >
          {initialsOf(t.firstName, t.lastName)}
        </button>
        {i && (
          <div className="user-menu" role="menu">
            <div className="user-menu-head">
              <span className="avatar big">{initialsOf(t.firstName, t.lastName)}</span>
              <div>
                <strong>{fullName(t)}</strong>
                <small>{t.company || t.role || "No company set"}</small>
              </div>
            </div>
            <p>
              {t.company || fullName(t)
                ? ["Reports you export carry ", <b>{[t.company, fullName(t)].filter(Boolean).join(" and ")}</b>, "."]
                : "Add your company, logo and name to put them on your reports."}
            </p>
            <button
              role="menuitem"
              onClick={() => {
                (o(false), e());
              }}
            >
              Edit report details
            </button>
            <button
              role="menuitem"
              className="danger"
              onClick={() => {
                (o(false), n());
              }}
            >
              Clear my details
            </button>
          </div>
        )}
      </div>
    )
  );
}
function PageHeader({ view: t, history: e, identity: n, onEdit: i, onSwitch: o }) {
  const r = VIEWS.find((c) => c.id === t)?.label || "Workspace";
  return (
    <header className="app-header">
      <div>
        <p className="eyebrow">
          {"Workspace / "}
          {r}
        </p>
        <h1>
          {t === "convert"
            ? "Schedule conversion workbench"
            : t === "quality"
              ? "Schedule quality studio"
              : t === "batch"
                ? "Batch conversion centre"
                : t === "viewer"
                  ? "Schedule viewer"
                  : t === "risk"
                    ? "Quantitative schedule risk analysis"
                    : t === "graph"
                      ? "Schedule graph & critical paths"
                      : t === "evm"
                        ? "EVM, labour & delivery intelligence"
                        : t === "profiles"
                          ? "Mapping profiles"
                          : {
                              compare: "Compare programmes",
                              home: "Welcome",
                              decide: "Decisions",
                              issue: "Issue check",
                              progress: "Progress check",
                              three: "Programme in 3D",
                              raw: "File inspector",
                              about: "About Xerbrij",
                            }[t] || "Format capability map"}
        </h1>
      </div>
      <div className="header-actions">
        <div className="privacy-chip">
          <Icon name="shield" size={16} />
          <span>Local processing</span>
        </div>
        <span className="history-count" title="Recent conversions">
          <Icon name="clock" size={16} />
          {e.length}
        </span>
        <UserMenu identity={n} onEdit={i} onSwitch={o} />
      </div>
    </header>
  );
}
function Sidebar({ view: t, onView: e, history: n }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <SidebarBrand />
      </div>
      <nav className="main-nav" aria-label="Workspace navigation">
        {NAVIGATION.map(([h, l], k) => (
          <div key={k} className="xn-g">
            {h && <p>{h}</p>}
            {l.map((q) => {
              const i = VIEWS.find((z) => z.id === q);
              return (
                <button
                  key={i.id}
                  className={t === i.id ? "active" : ""}
                  aria-current={t === i.id ? "page" : undefined}
                  title={i.label}
                  onClick={() => e(i.id)}
                >
                  <Icon name={i.icon} />
                  <span>{i.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="sidebar-recent">
        <div className="section-label">
          <span>Recent</span>
          <Icon name="clock" size={15} />
        </div>
        {n.length ? (
          n.slice(0, 3).map((i) => (
            <button key={i.id} className="recent-item" onClick={() => e("convert")}>
              <span className={`recent-file ${i.passed ? "ok" : "warn"}`}>
                <Icon name="file" size={14} />
              </span>
              <span>
                <strong>{i.file}</strong>
                <small>
                  {i.source}
                  {" → "}
                  {i.target}
                </small>
              </span>
            </button>
          ))
        ) : (
          <div className="recent-empty">
            <span>No conversions yet</span>
            <small>Files converted in this session appear here.</small>
          </div>
        )}
      </div>
      <SidebarLines />
      <div className="sidebar-footer">
        <div className="connection-dot" />
        <div>
          <strong>Engine ready</strong>
          <span>
            {"Browser edition · "}
            {APP_VERSION}
          </span>
        </div>
      </div>
      <a className="sidebar-credit" href={REPO_URL} target="_blank" rel="noopener noreferrer">Free and open source</a>
    </aside>
  );
}
function Stepper({ step: t }) {
  const e = ["Source", "Compatibility", "Convert", "Verify"];
  return (
    <div className="workflow-steps">
      {e.map((n, i) => (
        <div key={n} className={`${i + 1 < t ? "done" : ""} ${i + 1 === t ? "active" : ""}`}>
          <span>{i + 1 < t ? <Icon name="check" size={14} /> : i + 1}</span>
          <strong>{n}</strong>
          {i < e.length - 1 && <i />}
        </div>
      ))}
    </div>
  );
}
export {
  Icon,
  formatName,
  t5,
  formatShortDate,
  kI,
  downloadFile,
  ScoreRing,
  MiniBar,
  FileDrop,
  PageHeader,
  Sidebar,
  Stepper,
};
