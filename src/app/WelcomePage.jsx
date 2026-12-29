import * as React from "react";
import { BRAND_ACCENT, readLogo } from "./brand.js";
/* ===== start page: who you are and whose logo goes on the reports ===== */
function BrandMark({ size = 34 }) {
  return (
    <svg className="xb-mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="xbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22e6d0" />
          <stop offset=".55" stopColor="#8b5cff" />
          <stop offset="1" stopColor="#ff4fa3" />
        </linearGradient>
      </defs>
      <path
        d="M6 10 L18 24 L6 38"
        fill="none"
        stroke="url(#xbg)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M42 10 L30 24 L42 38"
        fill="none"
        stroke="url(#xbg)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M18 24 H30" stroke="#22e6d0" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
function WelcomePage({ initial: t, onDone, onCancel }) {
  const [f, setF] = React.useState(() => ({
      firstName: "",
      lastName: "",
      role: "",
      company: "",
      logo: "",
      logoW: 0,
      logoH: 0,
      accent: BRAND_ACCENT,
      ...(t || {}),
      ...(t && !t.accent
        ? {
            accent: BRAND_ACCENT,
          }
        : {}),
    })),
    [err, setErr] = React.useState(""),
    [over, setOver] = React.useState(false),
    pick = React.useRef(null),
    set = (k) => (e) => {
      const v = e.target.value;
      setF((q) => ({
        ...q,
        [k]: v,
      }));
    };
  const logo = async (file) => {
      if (!file) return;
      setErr("");
      try {
        const l = await readLogo(file);
        setF((q) => ({
          ...q,
          ...l,
        }));
      } catch (e) {
        setErr(e.message);
      }
    },
    save = (e) => {
      e?.preventDefault();
      onDone({
        ...f,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        role: f.role.trim(),
        company: f.company.trim(),
        since: t?.since || new Date().toISOString(),
      });
    },
    who = `${f.firstName} ${f.lastName}`.trim();
  return (
    <div className="wl" role="dialog" aria-labelledby="wl-t">
      <div className="wl-grid" aria-hidden="true" />
      <div className="wl-in">
        <section className="wl-l">
          <div className="wl-b">
            <BrandMark size={44} />
            <b>Xerbrij</b>
          </div>
          <h1 id="wl-t">{t ? "Your report details" : "Read any schedule. Trust every date."}</h1>
          <p>
            {t
              ? "Changes apply to the next report you export."
              : "Convert between Microsoft Project and Primavera P6, check the logic, and see what could delay the finish. Everything runs in this browser."}
          </p>
          <div
            className="wl-p"
            style={{
              "--ac": f.accent,
            }}
            aria-label="Preview of a report cover"
          >
            <div className="wl-ph">
              {f.logo ? (
                <img src={f.logo} alt="Your logo" />
              ) : f.company ? (
                <b>{f.company}</b>
              ) : (
                <span>Your logo here</span>
              )}
              <em>Progress report</em>
            </div>
            <div className="wl-pl">
              <i />
              <strong>Aurora Research Centre</strong>
              <small>{who ? `Prepared by ${who}${f.role ? ", " + f.role : ""}` : "Prepared by you"}</small>
            </div>
            <div className="wl-pb" aria-hidden="true">
              {[34, 52, 71, 88, 64, 43, 27].map((h, i) => (
                <i
                  key={i}
                  style={{
                    height: h + "%",
                  }}
                />
              ))}
            </div>
          </div>
        </section>
        <form className="wl-f" onSubmit={save} autoComplete="off">
          <h2>Put your name on the reports</h2>
          <p>All of this is optional, and it stays in this browser.</p>
          <label>
            Company name
            <input value={f.company} maxLength={60} placeholder="Northwind Construction" onChange={set("company")} />
          </label>
          <div className="wl-lg">
            <span>Company logo</span>
            <button
              type="button"
              className={"wl-d" + (over ? " on" : "")}
              onClick={() => pick.current.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                logo(e.dataTransfer.files[0]);
              }}
            >
              {f.logo ? (
                <img src={f.logo} alt="Your logo" />
              ) : (
                <>
                  <b>Drop a logo or browse</b>
                  <small>PNG, JPG, WebP or SVG</small>
                </>
              )}
            </button>
            <input
              ref={pick}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              aria-label="Company logo"
              hidden
              onChange={(e) => {
                logo(e.target.files[0]);
                e.target.value = "";
              }}
            />
            {f.logo && (
              <button
                type="button"
                className="wl-x"
                onClick={() =>
                  setF((q) => ({
                    ...q,
                    logo: "",
                    logoW: 0,
                    logoH: 0,
                  }))
                }
              >
                Remove logo
              </button>
            )}
            {err && (
              <p className="wl-e" role="alert">
                {err}
              </p>
            )}
          </div>
          <div className="wl-2">
            <label>
              First name
              <input value={f.firstName} maxLength={40} onChange={set("firstName")} />
            </label>
            <label>
              Last name
              <input value={f.lastName} maxLength={40} onChange={set("lastName")} />
            </label>
          </div>
          <div className="wl-2">
            <label>
              Role
              <input value={f.role} maxLength={60} placeholder="Project planner" onChange={set("role")} />
            </label>
            <label>
              Report colour
              <span className="wl-c">
                <input type="color" value={f.accent} onChange={set("accent")} />
                <code>{f.accent}</code>
              </span>
            </label>
          </div>
          <div className="wl-a">
            {onCancel && (
              <button type="button" className="wl-g" onClick={onCancel}>
                Cancel
              </button>
            )}
            {!t && (
              <button
                type="button"
                className="wl-g"
                onClick={() =>
                  onDone({
                    firstName: "",
                    lastName: "",
                    role: "",
                    company: "",
                    logo: "",
                    logoW: 0,
                    logoH: 0,
                    accent: "",
                    since: new Date().toISOString(),
                  })
                }
              >
                Skip
              </button>
            )}
            <button type="submit" className="wl-s">
              {t ? "Save" : "Start"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
function SidebarBrand() {
  return (
    <div className="brand">
      <BrandMark size={30} />
      <span className="brand-name">Xerbrij</span>
    </div>
  );
}
function SidebarLines() {
  return null;
}
export { BrandMark, WelcomePage, SidebarBrand, SidebarLines };
