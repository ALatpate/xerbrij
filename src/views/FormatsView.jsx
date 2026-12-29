import { Icon } from "../ui/shell.jsx";
const FORMATS = [
  [
    "Programme report",
    ".pdf",
    "Write",
    "Native browser",
    "Branded PDF of any programme read here: summary, milestones, Gantt by WBS, activity table, reading guide",
  ],
  [
    "Microsoft Project native",
    ".mpp / .mpt",
    "Read",
    "Native browser",
    "Local reader; direct export to XER, P6 XML, MSP XML and open formats",
  ],
  ["Microsoft Project XML", ".xml", "Read + write", "Native browser", "Current full-project Microsoft interchange"],
  [
    "Microsoft Project Exchange",
    ".mpx",
    "Read + write",
    "Native browser",
    "Legacy text exchange used by P6 and older Project versions",
  ],
  [
    "Primavera P6 XER",
    ".xer",
    "Read + write",
    "Native browser",
    "Projects, WBS, logic, calendars, resources and UDF traces",
  ],
  ["Primavera P6 XML", ".xml / .pmxml", "Read + write", "Native browser", "Project and baseline interchange"],
  ["GanttProject", ".gan", "Read + write", "Native browser", "Open XML tasks, logic and resources"],
  [
    "Excel assurance workbook",
    ".xlsx",
    "Write",
    "Native browser",
    "Activities, logic, WBS, calendars, resources and audit",
  ],
  ["Schedule CSV / TSV", ".csv / .tsv", "Read + write", "Native browser", "Portable structured activity table"],
  ["Canonical bridge model", ".json", "Read + write", "Native browser", "Lossless neutral schedule representation"],
];
function FormatsView() {
  return (
    <div className="view-shell">
      <div className="view-intro">
        <p>Every format below is read or written on this device. Nothing is uploaded.</p>
      </div>
      <section className="workspace-card">
        <div className="card-heading">
          <div>
            <span className="step-kicker">CAPABILITY MATRIX</span>
            <h2>Formats this tool reads and writes</h2>
          </div>
          <span className="local-note">
            <i className="green-dot" />
            all processed on this device
          </span>
        </div>
        <div className="format-table">
          <div className="format-head">
            <span>Format</span>
            <span>Extension</span>
            <span>Capability</span>
            <span>Processing</span>
            <span>Coverage</span>
          </div>
          {FORMATS.filter((t) => t[3] !== "a desktop app").map((t) => (
            <div key={t[0]} className="format-row">
              <span>
                <i className={t[3] === "Native browser" ? "browser" : "bridge"}>
                  <Icon name={t[3] === "Native browser" ? "shield" : "lock"} size={14} />
                </i>
                <strong>{t[0]}</strong>
              </span>
              <code>{t[1]}</code>
              <span>{t[2]}</span>
              <span>
                <b className={t[3] === "Native browser" ? "native-tag" : "bridge-tag"}>{t[3]}</b>
              </span>
              <span>{t[4]}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="workspace-card truth-card">
        <div className="truth-header">
          <span>
            <Icon name="shield" />
          </span>
          <div>
            <span className="step-kicker">FIDELITY CONTRACT</span>
            <h2>No silent loss, not an impossible promise</h2>
          </div>
        </div>
        <div className="truth-grid">
          <div>
            <i className="exact" />
            <strong>Exact</strong>
            <p>Same native meaning in the target.</p>
          </div>
          <div>
            <i className="transformed" />
            <strong>Transformed</strong>
            <p>Documented equivalent representation.</p>
          </div>
          <div>
            <i className="preserved" />
            <strong>Preserved</strong>
            <p>Retained in trace fields and evidence package.</p>
          </div>
          <div>
            <i className="blocked" />
            <strong>Blocked</strong>
            <p>Conversion stops until safely resolved.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
export { FormatsView };
