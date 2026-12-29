import { Icon } from "../ui/shell.jsx";
const MAPPING_PROFILES = [
  {
    name: "Strict verified migration",
    badge: "Recommended",
    source: "Any",
    target: "Any",
    desc: "Stops on broken logic or failed round-trip verification. Preserves unsupported fields in the evidence package.",
    tone: "green",
  },
  {
    name: "MS Project → P6",
    badge: "Core",
    source: "MPP / MSP XML",
    target: "P6 XER",
    desc: "Reads MPP locally, derives its hierarchy and converts exposed task dates and relationship logic directly to XER.",
    tone: "blue",
  },
  {
    name: "P6 → Microsoft Project",
    badge: "Core",
    source: "XER / PMXML",
    target: "MSP XML",
    desc: "Translates WBS, activities, four relationship types, constraints, calendars and assignments.",
    tone: "amber",
  },
  {
    name: "L3 assurance workbook",
    badge: "Reporting",
    source: "Any",
    target: "Excel",
    desc: "Creates a multi-sheet activities, logic, WBS, calendar, resource and conversion-audit workbook.",
    tone: "violet",
  },
];
function ProfilesView({ onUse: t }) {
  return (
    <div className="view-shell">
      <div className="view-intro">
        <p>Controlled mapping policies keep project and contractor conversions consistent.</p>
        <button className="button primary" onClick={t}>
          <Icon name="play" />
          Start conversion
        </button>
      </div>
      <div className="profile-grid">
        {MAPPING_PROFILES.map((e) => (
          <article key={e.name} className="profile-card">
            <div className="profile-top">
              <span className={`profile-icon ${e.tone}`}>
                <Icon name="sliders" />
              </span>
              <span className={`profile-badge ${e.tone}`}>{e.badge}</span>
            </div>
            <h2>{e.name}</h2>
            <p>{e.desc}</p>
            <div className="profile-route">
              <span>{e.source}</span>
              <Icon name="swap" size={15} />
              <span>{e.target}</span>
            </div>
            <button className="button secondary" onClick={t}>
              Use this policy
            </button>
          </article>
        ))}
      </div>
      <section className="workspace-card profile-note">
        <span className="note-icon">
          <Icon name="info" />
        </span>
        <div>
          <strong>Four production-safe policies are included</strong>
          <p>
            Enterprise deployment can centralise additional approved profiles with role-based governance and signed
            change control.
          </p>
        </div>
      </section>
    </div>
  );
}
export { ProfilesView };
