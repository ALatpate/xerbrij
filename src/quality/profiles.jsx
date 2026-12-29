import * as React from "react";
import { DCMA_CHECKS, DCMA_DEFAULTS, _m } from "./dcma.js";
import { boldCell, headerCell, ir, readXlsx, subtitleCell, titleCell, writeXlsx } from "../reports/xlsx.js";
import { saveDcmaSettings, useDcmaSettings } from "./settings.js";
import { Icon, downloadFile } from "../ui/shell.jsx";
import { APP_NAME } from "../app/brand.js";
const Yx = "xerbrij.dcmaProfiles.v1",
  Yh = "dcma-defaults",
  Wx = "xerbrij-dcma-settings",
  Wh = Array.from(
    {
      length: 14,
    },
    (t, e) => e + 1,
  ),
  R4 = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
  Yl = (t) => ({
    ...DCMA_DEFAULTS,
    ...t,
    enabled: {
      ...DCMA_DEFAULTS.enabled,
      ...(t.enabled || {}),
    },
  }),
  Iw = (t) =>
    JSON.stringify({
      ...Yl(t),
      enabled: Object.fromEntries(Wh.map((e) => [e, t.enabled?.[e] !== false])),
    }),
  qx = (t, e) => Iw(t) === Iw(e),
  L4 = () => ({
    id: Yh,
    name: "DCMA defaults",
    customer: "",
    notes: "The published DCMA 14-point thresholds.",
    settings: Yl(DCMA_DEFAULTS),
    updatedAt: "",
    builtIn: true,
  });
function readProfiles() {
  try {
    const t = localStorage.getItem(Yx);
    if (t) {
      const e = JSON.parse(t);
      return {
        profiles: (e.profiles || [])
          .filter((i) => i && i.id && i.name && i.settings)
          .map((i) => ({
            ...i,
            settings: Yl(i.settings),
            customer: i.customer || "",
            notes: i.notes || "",
            updatedAt: i.updatedAt || "",
          })),
        activeId: e.activeId || "",
      };
    }
  } catch {}
  return {
    profiles: [],
    activeId: "",
  };
}
function saveProfiles(t) {
  try {
    localStorage.setItem(Yx, JSON.stringify(t));
  } catch {}
  window.dispatchEvent(new Event("xerbrij:dcma-profiles"));
}
function allProfiles() {
  return [L4(), ...readProfiles().profiles.sort((t, e) => t.name.localeCompare(e.name))];
}
function G0() {
  return readProfiles().activeId || Yh;
}
function Km(t) {
  return allProfiles().find((e) => e.id === t);
}
function U4(t) {
  const e = Km(t);
  if (!e) return null;
  const n = readProfiles();
  return (
    saveProfiles({
      ...n,
      activeId: t,
    }),
    saveDcmaSettings(Yl(e.settings)),
    window.dispatchEvent(new Event("xerbrij:dcma-settings")),
    Yl(e.settings)
  );
}
function h0(t, e) {
  const n = readProfiles(),
    i = t.name.trim() || "Untitled profile",
    o = t.id && t.id !== Yh ? n.profiles.find((d) => d.id === t.id) : undefined,
    r = {
      id: o?.id || R4(),
      name: i,
      customer: (t.customer ?? o?.customer ?? "").trim(),
      notes: (t.notes ?? o?.notes ?? "").trim(),
      settings: Yl(e),
      updatedAt: new Date().toISOString(),
    },
    c = o ? n.profiles.map((d) => (d.id === r.id ? r : d)) : [...n.profiles, r];
  return (
    saveProfiles({
      profiles: c,
      activeId: r.id,
    }),
    saveDcmaSettings(r.settings),
    window.dispatchEvent(new Event("xerbrij:dcma-settings")),
    r
  );
}
function O4(t, e, n, i) {
  const o = readProfiles();
  saveProfiles({
    ...o,
    profiles: o.profiles.map((r) =>
      r.id === t
        ? {
            ...r,
            name: e.trim() || r.name,
            customer: n ?? r.customer,
            notes: i ?? r.notes,
            updatedAt: new Date().toISOString(),
          }
        : r,
    ),
  });
}
function H4(t) {
  if (t === Yh) return;
  const e = readProfiles(),
    n = {
      profiles: e.profiles.filter((i) => i.id !== t),
      activeId: e.activeId === t ? Yh : e.activeId,
    };
  (saveProfiles(n),
    e.activeId === t &&
      (saveDcmaSettings(Yl(DCMA_DEFAULTS)), window.dispatchEvent(new Event("xerbrij:dcma-settings"))));
}
const Vx = Object.fromEntries(DCMA_CHECKS.map((t) => [t.key, `Check ${t.check} — ${t.label} (${t.unit})`]));
function Jx(t) {
  const e = {
    format: Wx,
    version: 1,
    name: t.name,
    customer: t.customer || "",
    notes: t.notes || "",
    settings: {
      ...Object.fromEntries(DCMA_CHECKS.map((n) => [n.key, t.settings[n.key]])),
      enabled: Object.fromEntries(Wh.map((n) => [String(n), t.settings.enabled?.[n] !== false])),
    },
    _guide: {
      ...Vx,
      enabled: "true = the check counts towards the score; false = excluded (shown as N/A)",
      checks: Object.fromEntries(Wh.map((n) => [String(n), _m[n]])),
    },
  };
  return new TextEncoder().encode(JSON.stringify(e, null, 2));
}
function z4() {
  return Jx({
    name: "",
    customer: "",
    notes: "Fill in name, customer and the thresholds, then upload in QA Studio › DCMA settings.",
    settings: Yl(DCMA_DEFAULTS),
  });
}
const Gx = "DCMA settings";
function Q4(t) {
  const e = Yl(DCMA_DEFAULTS),
    n = [
      [titleCell("DCMA 14-point threshold settings")],
      [
        subtitleCell(
          "Fill in the yellow cells, save, and upload the file in QA Studio › DCMA settings › Upload. Values are the pass/fail limits the assessment applies; Included = Yes counts the check towards the score, No shows it as N/A.",
        ),
      ],
      [],
      [
        ir("Profile name"),
        {
          v: "",
          s: "cell",
        },
      ],
      [
        ir("Customer"),
        {
          v: "",
          s: "cell",
        },
      ],
      [
        ir("Notes"),
        {
          v: "",
          s: "cell",
        },
      ],
      [],
      [
        headerCell("Check"),
        headerCell("Setting"),
        headerCell("Key"),
        headerCell("Value"),
        headerCell("Unit"),
        headerCell("DCMA default"),
        headerCell("What it means"),
      ],
      ...DCMA_CHECKS.map((o) => [
        `${o.check} ${_m[o.check]}`,
        o.label,
        o.key,
        {
          v: e[o.key],
          s: "cell",
        },
        o.unit,
        DCMA_DEFAULTS[o.key],
        Vx[o.key],
      ]),
      [],
      [
        headerCell("Check"),
        headerCell("Name"),
        headerCell("Key"),
        headerCell("Included (Yes / No)"),
        headerCell(""),
        headerCell("DCMA default"),
        headerCell("What it means"),
      ],
      ...Wh.map((o) => [
        String(o),
        _m[o],
        `enabled.${o}`,
        {
          v: e.enabled?.[o] === false ? "No" : "Yes",
          s: "cell",
        },
        "",
        "Yes",
        o === 10
          ? "Resources — N/A when the file carries no resource loading"
          : o === 11 || o === 14
            ? "Needs baseline dates in the file"
            : "Counts towards the score when Yes",
      ]),
      [],
      [boldCell("Keys are read by name (column C), so rows may be reordered but the keys must stay as they are.")],
    ],
    i = {
      name: Gx,
      rows: n,
      widths: [22, 30, 20, 14, 20, 14, 60],
      freeze: 0,
      bodyFrom: 9,
      validations: [
        {
          range: `D${9 + DCMA_CHECKS.length + 2}:D${9 + DCMA_CHECKS.length + 1 + Wh.length}`,
          list: ["Yes", "No"],
        },
      ],
    };
  return writeXlsx([i], {
    title: "DCMA settings",
    creator: APP_NAME,
  });
}
const Y4 = (t) => {
    if (t == null || t === "") return null;
    const e = Number(String(t).replace(/[%\s]/g, ""));
    return Number.isFinite(e) ? e : null;
  },
  W4 = (t) => {
    const e = String(t ?? "")
      .trim()
      .toLowerCase();
    return e
      ? /^(y|yes|true|1|included|on)$/.test(e)
        ? true
        : /^(n|no|false|0|excluded|off)$/.test(e)
          ? false
          : null
      : null;
  };
function Dw(t, e, n) {
  const i = Yl(DCMA_DEFAULTS);
  for (const o of DCMA_CHECKS) {
    const r = Y4(t[o.key]);
    r == null
      ? n.push(`${o.key} (${o.label}) is missing — DCMA default ${DCMA_DEFAULTS[o.key]} used.`)
      : r < 0
        ? n.push(`${o.key} cannot be negative — DCMA default used.`)
        : (i[o.key] = r);
  }
  for (const o of Wh) {
    const r = W4(e[String(o)]);
    r == null
      ? (e[String(o)] != null && n.push(`Check ${o}: "${String(e[String(o)])}" is not Yes/No — included.`),
        (i.enabled[o] = true))
      : (i.enabled[o] = r);
  }
  return i;
}
async function q4(t) {
  const e = [],
    n = t.name.toLowerCase();
  if (n.endsWith(".json")) {
    let i;
    try {
      i = JSON.parse(await t.text());
    } catch {
      throw new Error(`${t.name} is not valid JSON.`);
    }
    const o = i.settings && typeof i.settings == "object" ? i.settings : i;
    i.format &&
      i.format !== Wx &&
      e.push(`File format "${String(i.format)}" is not a DCMA settings file; the keys it carries were read anyway.`);
    const r = o.enabled && typeof o.enabled == "object" ? o.enabled : {},
      c = Dw(o, r, e);
    if (!DCMA_CHECKS.some((d) => o[d.key] != null))
      throw new Error(
        `${t.name} carries none of the DCMA setting keys (logicPct, leadsMax, …). Download the template to see the layout.`,
      );
    return {
      name: String(i.name || "").trim(),
      customer: String(i.customer || "").trim(),
      notes: String(i.notes || "").trim(),
      settings: c,
      warnings: e,
    };
  }
  if (n.endsWith(".xlsx")) {
    const i = await readXlsx(new Uint8Array(await t.arrayBuffer())),
      o = i.find((A) => A.name === Gx) || i[0];
    if (!o) throw new Error(`${t.name} has no sheets.`);
    const r = {},
      c = {};
    let d = "",
      u = "",
      f = "";
    for (const A of o.rows) {
      const p = String(A[0] ?? "")
          .trim()
          .toLowerCase(),
        g = String(A[2] ?? "").trim();
      (p === "profile name"
        ? (d = String(A[1] ?? "").trim())
        : p === "customer"
          ? (u = String(A[1] ?? "").trim())
          : p === "notes" && (f = String(A[1] ?? "").trim()),
        /^enabled\.(\d+)$/.test(g) ? (c[g.slice(8)] = A[3]) : DCMA_CHECKS.some((m) => m.key === g) && (r[g] = A[3]));
    }
    if (!Object.keys(r).length)
      throw new Error(
        `${t.name} carries no DCMA setting keys in column C. Download the Excel template to see the layout.`,
      );
    return {
      name: d,
      customer: u,
      notes: f,
      settings: Dw(r, c, e),
      warnings: e,
    };
  }
  throw new Error("Upload a .json or .xlsx settings file (download a template for the layout).");
}
const V4 = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  J4 = (t) =>
    t
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "profile";
function DcmaProfiles({ compact: t = false }) {
  const [e, n] = useDcmaSettings(),
    [i, o] = React.useState(() => allProfiles()),
    [r, c] = React.useState(() => G0()),
    [d, u] = React.useState(null),
    [f, A] = React.useState(null),
    p = React.useRef(null);
  React.useEffect(() => {
    const D = () => {
      (o(allProfiles()), c(G0()));
    };
    return (
      window.addEventListener("xerbrij:dcma-profiles", D),
      () => window.removeEventListener("xerbrij:dcma-profiles", D)
    );
  }, []);
  const g = Km(r) || i[0],
    m = !g || !qx(e, g.settings),
    w = !g || g.builtIn === true,
    v = (D, T) => {
      (A({
        tone: D,
        text: T,
      }),
        window.setTimeout(() => A((I) => (I && I.text === T ? null : I)), 6e3));
    },
    y = (D) => {
      if (m && !confirm(`Switch profile? The unsaved changes to "${g?.name || "the current profile"}" will be lost.`))
        return;
      U4(D) && (c(D), v("ok", `Profile "${Km(D)?.name}" is now in use.`));
    },
    x = () => {
      if (!g || w) {
        u({
          mode: "new",
          name: "",
          customer: "",
          notes: "",
        });
        return;
      }
      const D = h0(
        {
          id: g.id,
          name: g.name,
        },
        e,
      );
      (o(allProfiles()), c(D.id), v("ok", `Saved "${D.name}".`));
    },
    k = () => {
      if (!d) return;
      const D = d.name.trim();
      if (!D) {
        v("bad", "Give the profile a name.");
        return;
      }
      if (i.some((T) => T.name.toLowerCase() === D.toLowerCase() && (d.mode === "new" || T.id !== g?.id))) {
        v("bad", `A profile called "${D}" already exists.`);
        return;
      }
      if (d.mode === "new") {
        const T = h0(
          {
            name: D,
            customer: d.customer,
            notes: d.notes,
          },
          e,
        );
        (o(allProfiles()), c(T.id), v("ok", `Saved "${T.name}" and made it the profile in use.`));
      } else g && !w && (O4(g.id, D, d.customer, d.notes), o(allProfiles()), v("ok", `Renamed to "${D}".`));
      u(null);
    },
    j = () => {
      !g ||
        w ||
        (confirm(`Delete the profile "${g.name}"? The DCMA defaults will be used until another profile is chosen.`) &&
          (H4(g.id), o(allProfiles()), c(Yh), v("ok", `Deleted "${g.name}". DCMA defaults in use.`)));
    },
    S = async (D) => {
      try {
        const T = await q4(D),
          I = T.name || D.name.replace(/\.[^.]+$/, ""),
          M = i.find((U) => !U.builtIn && U.name.toLowerCase() === I.toLowerCase());
        if (M && !confirm(`A profile called "${I}" already exists. Replace its thresholds with the uploaded ones?`)) {
          v("warn", "Upload cancelled — nothing changed.");
          return;
        }
        const z = h0(
          {
            id: M?.id,
            name: I,
            customer: T.customer || M?.customer,
            notes: T.notes || M?.notes,
          },
          T.settings,
        );
        (o(allProfiles()),
          c(z.id),
          v(
            T.warnings.length ? "warn" : "ok",
            `${M ? "Updated" : "Saved"} "${z.name}" from ${D.name} and made it the profile in use.${T.warnings.length ? ` ${T.warnings.length} note${T.warnings.length === 1 ? "" : "s"}: ${T.warnings.slice(0, 3).join(" ")}` : ""}`,
          ));
      } catch (T) {
        v("bad", T.message);
      }
    },
    N = (D, T) =>
      n({
        ...e,
        [D]: T,
      });
  return (
    <div className={`dcma-settings ${t ? "compact" : ""}`}>
      <div className="dcma-profile-row">
        <label className="dcma-profile-pick">
          <span>Threshold profile</span>
          <select value={r} onChange={(D) => y(D.target.value)}>
            {i.map((D) => (
              <option key={D.id} value={D.id}>
                {D.name}
                {D.customer ? ` — ${D.customer}` : ""}
              </option>
            ))}
          </select>
        </label>
        <span className={`dcma-profile-state ${m ? "dirty" : "clean"}`}>
          {m ? (w ? "edited — save as a new profile to keep" : "unsaved changes") : "in use"}
        </span>
        <div className="btn-row">
          <button
            className="dcma-report"
            onClick={x}
            disabled={!m && !w}
            title={
              w
                ? "The DCMA defaults cannot be changed; save your edits as a new profile"
                : "Save the edited thresholds into this profile"
            }
          >
            {w ? "Save as new…" : "Save"}
          </button>
          {!w && (
            <button
              className="dcma-report"
              onClick={() =>
                u({
                  mode: "new",
                  name: "",
                  customer: g?.customer || "",
                  notes: "",
                })
              }
            >
              Save as new…
            </button>
          )}
          {!w && (
            <button
              className="dcma-report"
              onClick={() =>
                u({
                  mode: "rename",
                  name: g.name,
                  customer: g.customer,
                  notes: g.notes,
                })
              }
            >
              Rename
            </button>
          )}
          {!w && (
            <button className="dcma-report" onClick={j}>
              Delete
            </button>
          )}
          <input
            ref={p}
            type="file"
            accept=".json,.xlsx"
            hidden
            onChange={(D) => {
              const T = D.target.files?.[0];
              (T && S(T), (D.target.value = ""));
            }}
          />
          <button
            className="dcma-report"
            onClick={() => p.current?.click()}
            title="A filled-in settings file (.json or .xlsx) becomes a saved profile"
          >
            <Icon name="upload" size={13} />
            Upload settings
          </button>
          <button
            className="dcma-report"
            onClick={() =>
              downloadFile(
                Jx({
                  name: g?.name || "DCMA settings",
                  customer: g?.customer,
                  notes: g?.notes,
                  settings: e,
                }),
                `dcma-settings-${J4(g?.name || "profile")}.json`,
                "application/json",
              )
            }
            title="This profile as a file to share or keep"
          >
            <Icon name="download" size={13} />
            Download profile
          </button>
          <button
            className="dcma-report"
            onClick={() => downloadFile(Q4(), "dcma-settings-template.xlsx", V4)}
            title="An empty settings sheet to fill in and upload"
          >
            Template (Excel)
          </button>
          <button
            className="dcma-report"
            onClick={() => downloadFile(z4(), "dcma-settings-template.json", "application/json")}
            title="An empty settings file to fill in and upload"
          >
            Template (JSON)
          </button>
        </div>
      </div>
      {d && (
        <div className="dcma-draft">
          <label>
            <span>Profile name</span>
            <input
              value={d.name}
              autoFocus
              placeholder="e.g. Customer A — framework 2026"
              onChange={(D) =>
                u({
                  ...d,
                  name: D.target.value,
                })
              }
              onKeyDown={(D) => {
                (D.key === "Enter" && k(), D.key === "Escape" && u(null));
              }}
            />
          </label>
          <label>
            <span>Customer</span>
            <input
              value={d.customer}
              placeholder="optional"
              onChange={(D) =>
                u({
                  ...d,
                  customer: D.target.value,
                })
              }
            />
          </label>
          <label className="wide">
            <span>Notes</span>
            <input
              value={d.notes}
              placeholder="where these limits come from (contract clause, customer standard…)"
              onChange={(D) =>
                u({
                  ...d,
                  notes: D.target.value,
                })
              }
            />
          </label>
          <div className="btn-row">
            <button className="dcma-report primary" onClick={k}>
              {d.mode === "new" ? "Save profile" : "Apply"}
            </button>
            <button className="dcma-report" onClick={() => u(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {f && <p className={`dcma-msg ${f.tone}`}>{f.text}</p>}
      <div className="dcma-settings-head">
        <strong>Thresholds and checks</strong>
        <span>
          {g && !w ? (
            <>
              {"Profile "}
              <b>{g.name}</b>
              {g.customer ? ` (${g.customer})` : ""}
              {g.notes ? ` · ${g.notes}` : ""}
              {". "}
            </>
          ) : (
            "DCMA defaults. "
          )}
          Every assessment, and every PDF / Excel export use the profile in use. Untick a check to exclude it from the
          score.
        </span>
        <button className="link-button" onClick={() => n(Yl(DCMA_DEFAULTS))}>
          Reset values to DCMA defaults
        </button>
      </div>
      <div className="dcma-settings-grid">
        {DCMA_CHECKS.map((D) => (
          <label key={D.key}>
            <span>
              {D.check}
              {". "}
              {D.label}
            </span>
            <input
              type="number"
              step={D.step || 1}
              min={0}
              value={e[D.key]}
              onChange={(T) => N(D.key, Number(T.target.value))}
            />
            <small>{D.unit}</small>
          </label>
        ))}
      </div>
      <div className="dcma-toggles">
        {Array.from(
          {
            length: 14,
          },
          (D, T) => T + 1,
        ).map((D) => (
          <label key={D} className={e.enabled[D] === false ? "off" : ""}>
            <input
              type="checkbox"
              checked={e.enabled[D] !== false}
              onChange={(T) =>
                n({
                  ...e,
                  enabled: {
                    ...e.enabled,
                    [D]: T.target.checked,
                  },
                })
              }
            />
            {D} {_m[D]}
          </label>
        ))}
      </div>
    </div>
  );
}
function G4(t) {
  const e = Km(G0()),
    n = e ? (e.builtIn ? "DCMA defaults" : `${e.name}${e.customer ? ` — ${e.customer}` : ""}`) : "DCMA defaults";
  return t && e && !qx(t, e.settings) ? `${n} (edited, unsaved)` : n;
}
function K4(t) {
  const [, e] = React.useState(0);
  return (
    React.useEffect(() => {
      const n = () => e((i) => i + 1);
      return (
        window.addEventListener("xerbrij:dcma-profiles", n),
        () => window.removeEventListener("xerbrij:dcma-profiles", n)
      );
    }, []),
    G4(t)
  );
}
export { DcmaProfiles, K4 };
