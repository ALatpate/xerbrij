import * as React from "react";
import { preparedByText } from "../app/identity.js";
import { revisionOf } from "../core/names.js";
import { formatDay, formatNumber } from "../core/format.js";
import { xcM, xcTitle, xcTx } from "./CompareView.jsx";
/* ===== the programme update email, from two revisions ===== */
const XU_T =
    /contract execution|contract award|\blease\b|exclusiv|\bSPA\b|closing|planning (?:permission|approval|consent|granted)|\bpermits?\b|consent|term sheet/i,
  XU_P = /energis|energiz|power[- ]?on|permanent power|grid connection/i,
  XU_R = /ready for (?:service|use|occupation)|\bRFS\b/i,
  XU_C = /practical completion|building complete|project complete|substantial completion|completion of building/i,
  XU_X = /contingency|\bhold\b|\bstart\b|application|submit|submission|dossier|pre-?application/i;
const xuNm = (n) => {
  let s = xcTx(n).replace(/\s*\([^)]*\)\s*$/, "");
  s = s.replace(/^(?:SW|KM|DC|GC|IMS)\s*[-–:]\s*/, "");
  return s;
};
function updateFacts(d) {
  const A = new Map(d.a.sch.activities.map((a) => [a.id.trim(), a])),
    mv = new Map(d.out.ms.map((r) => [r.id, r])),
    ms = d.b.sch.activities
      .filter((a) => a.milestone && !a.summary && !a.actualFinish && a.finish)
      .map((a) => {
        const o = A.get(a.id.trim()),
          r = mv.get(a.id.trim());
        return {
          id: a.id,
          raw: a.name,
          name: xuNm(a.name),
          now: xcM(a.finish),
          was: o ? xcM(o.finish) : null,
          d: r?.d ?? 0,
        };
      })
      .sort((x, y) => x.now - y.now),
    seen = new Set(),
    uniq = ms.filter((m) => {
      const k = m.name.toLowerCase();
      return !seen.has(k) && seen.add(k);
    });
  const pick = (l, n) => {
    if (l.length <= n) return l;
    const c = l
        .filter((m) => m.d)
        .sort((x, y) => Math.abs(y.d) - Math.abs(x.d))
        .slice(0, n),
      r = [...c];
    for (const m of [l.at(-1), ...l]) r.length < n && !r.includes(m) && r.push(m);
    return r.sort((x, y) => x.now - y.now);
  };
  const T = pick(
      uniq.filter((m) => XU_T.test(m.raw) && !XU_X.test(m.raw) && !XU_R.test(m.raw)),
      4,
    ),
    P = pick(
      uniq.filter((m) => XU_P.test(m.raw) && !XU_X.test(m.raw) && !XU_R.test(m.raw)),
      4,
    ),
    B = new Map(),
    key = (n) => {
      const m = /\b(?:Building|Bldg)\s*-?\s*([A-Z]?\d+)\b/i.exec(n);
      if (m) return "Building " + m[1].toUpperCase();
      const q = /^([A-Z]{1,4}\d{1,2}[A-Z]?)\b/.exec(n);
      return q && !/^(?:DH|SS|L|TX|TR|RF|GF|B)\d/.test(q[1]) ? q[1] : "";
    };
  for (const m of uniq) {
    const r = XU_R.test(m.raw),
      c = XU_C.test(m.raw);
    if ((!r && !c) || /contingency|\bstart\b/i.test(m.raw)) continue;
    const k = key(m.name);
    B.has(k) ||
      B.set(k, {
        r: [],
        c: [],
      });
    B.get(k)[r ? "r" : "c"].push(m);
  }
  if (B.size > 1 && B.has("") && !B.get("").r.length) {
    const c = B.get("").c.at(-1);
    B.delete("");
    B.set("Project", {
      r: [],
      c: [c],
    });
  }
  const bl = [...B]
      .map(([k, v]) => [k || "Project", [v.r[0], v.r.length > 1 ? v.r.at(-1) : null, v.c.at(-1)].filter(Boolean)])
      .filter((x) => x[1].length)
      .slice(0, 8),
    all = [...T, ...P, ...bl.flatMap((x) => x[1])],
    ch = all.filter((m) => m.d && m.was != null);
  return {
    T,
    P,
    bl,
    ch:
      ch.length > 6
        ? ch
            .slice()
            .sort((x, y) => Math.abs(y.d) - Math.abs(x.d))
            .slice(0, 6)
            .sort((x, y) => x.now - y.now)
        : ch,
    fin: uniq.at(-1),
  };
}
function updateEmail(d, ev, links) {
  const D = updateFacts(d),
    t = xcTitle(d),
    L = [],
    w = (n) => `${formatNumber(Math.abs(n))} working day${Math.abs(n) === 1 ? "" : "s"}`,
    li = (m) => L.push(`- ${m.name}: ${formatDay(m.now)}`);
  L.push(
    "Hi all,",
    "",
    `Please find the updated ${t.base} programme${links.p || links.r ? " below" : " attached"}:`,
    `- Programme: ${links.p || d.b.name}`,
    `- Assumptions and key dates register: ${links.r || "[add link]"}`,
    "",
    `Following ${ev.trim() || "[what changed]"}, the programme has been revised as follows:`,
  );
  D.ch.forEach((m) => L.push(`- ${m.name}: ${formatDay(m.now)} (previously ${formatDay(m.was)})`));
  D.ch.length || L.push("- No change to the headline milestones");
  L.push(
    d.move
      ? `- Net effect on delivery: completion is ${w(d.move)} ${d.move > 0 ? "later" : "earlier"}, now ${formatDay(d.e1)}`
      : `- Net effect on delivery: none, completion stays at ${formatDay(d.e1)}`,
  );
  L.push("", "Revised headline milestones");
  if (D.T.length) {
    L.push("", "Contracts and approvals");
    D.T.forEach(li);
  }
  if (D.P.length) {
    L.push("", "Power and utilities");
    D.P.forEach(li);
  }
  for (const [k, l] of D.bl) {
    L.push("", k);
    l.forEach(li);
  }
  const me = String(preparedByText() || "")
    .trim()
    .split(/\s+/)[0];
  L.push("", "Please send me any comments. I will include them in the next revision.", "", "Thanks,", me || "[name]");
  return {
    subject: `${t.base} - programme update${revisionOf(d.b.stem) ? ` (${revisionOf(d.b.stem)})` : ""}`,
    text: L.join("\n"),
  };
}
function UpdateEmailCard({ d }) {
  const [on, setOn] = React.useState(false),
    [ev, setEv] = React.useState(""),
    [p, setP] = React.useState(""),
    [r, setR] = React.useState(""),
    [own, setOwn] = React.useState(null),
    [ok, setOk] = React.useState(""),
    m = React.useMemo(
      () =>
        updateEmail(d, ev, {
          p: p.trim(),
          r: r.trim(),
        }),
      [d, ev, p, r],
    ),
    text = own ?? m.text;
  React.useEffect(() => {
    setOwn(null);
    setOk("");
  }, [d]);
  const up = (f) => (e) => {
      f(e.target.value);
      setOwn(null);
      setOk("");
    },
    copy = async () => {
      try {
        await navigator.clipboard.writeText(text);
        setOk("Copied");
      } catch {
        document.getElementById("xu-t")?.select();
        setOk("Press Ctrl+C to copy");
      }
    };
  return (
    <section className="workspace-card">
      <div className="xt-h">
        <h3>Update email</h3>
        {!on ? (
          <button className="button secondary small" onClick={() => setOn(true)}>
            Write the email
          </button>
        ) : (
          <div className="xt-ex">
            {ok && <span className="xt-n">{ok}</span>}
            {own != null && (
              <button className="link-button" onClick={() => setOwn(null)}>
                Undo my edits
              </button>
            )}
            <button className="button primary small" onClick={copy}>
              Copy
            </button>
            <a
              className="button secondary small"
              href={`mailto:?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`}
            >
              Open in email
            </a>
          </div>
        )}
      </div>
      {on && (
        <>
          <div className="ic-o">
            <label className="ic-w">
              What changed
              <input value={ev} placeholder="the revised grid date" onChange={up(setEv)} />
            </label>
            <label>
              Link to the programme
              <input value={p} placeholder="Optional" onChange={up(setP)} />
            </label>
            <label>
              Link to the register
              <input value={r} placeholder="Optional" onChange={up(setR)} />
            </label>
          </div>
          <p className="xt-n xu-s">Subject: {m.subject}</p>
          <textarea
            id="xu-t"
            className="xu-t"
            aria-label="Email text"
            rows={Math.min(34, text.split("\n").length + 1)}
            value={text}
            onChange={(e) => {
              setOwn(e.target.value);
              setOk("");
            }}
          />
        </>
      )}
    </section>
  );
}
export { UpdateEmailCard };
