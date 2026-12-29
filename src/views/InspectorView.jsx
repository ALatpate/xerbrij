import * as React from "react";
import { FilePicker, openFiles, xsGo } from "./DecisionsView.jsx";
/* ===== raw file view: every table and row in an XER, and everything the file says about one activity ===== */
const XW_L = {
  PROJECT: "Project",
  CALENDAR: "Calendars",
  PROJWBS: "WBS",
  TASK: "Activities",
  TASKPRED: "Links",
  ACTVTYPE: "Activity code types",
  ACTVCODE: "Activity codes",
  TASKACTV: "Codes on activities",
  TASKRSRC: "Resources on activities",
  RSRC: "Resources",
  UDFTYPE: "User field types",
  UDFVALUE: "User field values",
  MEMOTYPE: "Notebook topics",
  TASKMEMO: "Notes on activities",
  SCHEDOPTIONS: "Schedule options",
  CURRTYPE: "Currency",
};
async function xwRead(f) {
  const b = new Uint8Array(await f.file.arrayBuffer());
  if (f.kind === "xer") {
    const tx = new TextDecoder("windows-1252").decode(b),
      T = [],
      L = tx.split(/\r?\n/);
    let c = null;
    L.forEach((l, i) => {
      const k = l.slice(0, 2);
      if (k === "%T")
        T.push(
          (c = {
            n: l.split("\t")[1]?.trim(),
            f: [],
            r: [],
            at: i + 1,
          }),
        );
      else if (k === "%F" && c) c.f = l.split("\t").slice(1);
      else if (k === "%R" && c)
        c.r.push({
          n: i + 1,
          c: l.split("\t").slice(1),
        });
    });
    return {
      T,
      lines: L.length,
    };
  }
  if (b[0] === 0xd0 && b[1] === 0xcf)
    return {
      bin: true,
    };
  const tx = new TextDecoder("utf-8").decode(b.subarray(0, 4e7)),
    L = tx.replace(/></g, ">\n<").split(/\r?\n/);
  return {
    T: [
      {
        n: "File text",
        f: ["Text"],
        r: L.map((l, i) => ({
          n: i + 1,
          c: [l],
        })),
        at: 1,
      },
    ],
    lines: L.length,
    text: true,
  };
}
function XwGrid({ t, rows, sel, onSel, top }) {
  const ref = React.useRef(null),
    [y, setY] = React.useState(0),
    H = 26,
    h = 520,
    a = Math.max(0, Math.floor(y / H) - 6),
    b = Math.min(rows.length, a + Math.ceil(h / H) + 14),
    w = React.useMemo(
      () =>
        t.f.map((n, i) => {
          let m = n.length;
          for (let k = 0; k < Math.min(60, rows.length); k++) m = Math.max(m, (rows[k].c[i] || "").length);
          return Math.max(56, Math.min(t.f.length === 1 ? 1600 : 300, m * 7.4 + 18));
        }),
      [t, rows],
    ),
    W = w.reduce((p, q) => p + q, 70);
  React.useEffect(() => {
    if (ref.current && top != null) {
      ref.current.scrollTop = Math.max(0, top * H - 120);
      setY(ref.current.scrollTop);
    }
  }, [top, t]);
  return (
    <div
      className="xw-g"
      ref={ref}
      style={{
        height: h,
      }}
      onScroll={(e) => setY(e.currentTarget.scrollTop)}
    >
      <div
        className="xw-h"
        style={{
          width: W,
        }}
      >
        <b
          style={{
            width: 70,
          }}
        >
          Line
        </b>
        {t.f.map((n, i) => (
          <b
            key={i}
            style={{
              width: w[i],
            }}
          >
            {n}
          </b>
        ))}
      </div>
      <div
        style={{
          height: rows.length * H,
          width: W,
          position: "relative",
        }}
      >
        {rows.slice(a, b).map((r, k) => (
          <div
            key={r.n}
            className={"xw-r" + (sel === r ? " on" : "")}
            style={{
              top: (a + k) * H,
              width: W,
            }}
            onClick={() => onSel(r)}
          >
            <span
              style={{
                width: 70,
              }}
              className="n"
            >
              {r.n.toLocaleString("en-GB")}
            </span>
            {t.f.map((_, i) => (
              <span
                key={i}
                style={{
                  width: w[i],
                }}
                title={(r.c[i] || "").slice(0, 400)}
              >
                {(r.c[i] || "").slice(0, 300)}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
function InspectorView() {
  const [F, setF] = React.useState(null),
    [D, setD] = React.useState(null),
    [k, setK] = React.useState(0),
    [q, setQ] = React.useState(""),
    [sel, setSel] = React.useState(null),
    [aid, setAid] = React.useState(""),
    [top, setTop] = React.useState(null);
  React.useEffect(() => {
    const go = () => {
      if (!xsGo.id) return;
      const f = openFiles.find((x) => x.name === xsGo.name);
      if (f) {
        setF(f);
        setAid(xsGo.id);
      }
      xsGo.id = "";
    };
    go();
    const h = (e) => e.detail.view === "raw" && go();
    window.addEventListener("xb-go", h);
    return () => window.removeEventListener("xb-go", h);
  }, []);
  React.useEffect(() => {
    setD(null);
    setSel(null);
    setQ("");
    if (!F) return;
    let on = true;
    xwRead(F).then((d) => {
      if (!on) return;
      setD(d);
      d.T &&
        setK(
          Math.max(
            0,
            d.T.findIndex((t) => t.n === "TASK"),
          ),
        );
    });
    return () => {
      on = false;
    };
  }, [F]);
  const t = D?.T?.[k],
    rows = React.useMemo(() => {
      if (!t) return [];
      const s = q.trim().toLowerCase();
      return s ? t.r.filter((r) => r.c.some((c) => c.toLowerCase().includes(s))) : t.r;
    }, [t, q]);
  const about = React.useMemo(() => {
    const s = aid.trim().toLowerCase();
    if (!D?.T || D.text || !s) return null;
    const T = D.T.find((x) => x.n === "TASK");
    if (!T) return null;
    const ic = T.f.indexOf("task_code"),
      ii = T.f.indexOf("task_id"),
      im = T.f.indexOf("task_name"),
      r = T.r.find((x) => x.c[ic]?.trim().toLowerCase() === s);
    if (!r)
      return {
        none: true,
      };
    const id = r.c[ii],
      nm = new Map(T.r.map((x) => [x.c[ii], x.c[ic]])),
      out = [
        {
          t: T,
          r: [r],
        },
      ];
    for (const x of D.T) {
      if (x === T) continue;
      const ks = x.f
        .map((f, i) => (f === "task_id" || f === "pred_task_id" || (x.n === "UDFVALUE" && f === "fk_id") ? i : -1))
        .filter((i) => i >= 0);
      if (!ks.length) continue;
      const m = x.r.filter((y) => ks.some((i) => y.c[i] === id));
      m.length &&
        out.push({
          t: x,
          r: m,
        });
    }
    return {
      r,
      id,
      name: r.c[im],
      out,
      nm,
    };
  }, [D, aid]);
  const jump = (tb, r) => {
    const i = D.T.indexOf(tb);
    setQ("");
    setK(i);
    setSel(r);
    setTop(tb.r.indexOf(r));
  };
  return (
    <div className="view-shell xt">
      <FilePicker
        f={F}
        set={setF}
        title="File inspector"
        text="Look inside an XER exactly as it was written: every table, row and line number."
      />
      {D?.bin && (
        <section className="workspace-card">
          <p className="xt-n">
            An .mpp file is not text, so its rows cannot be shown here. Convert it to XER or XML and open that.
          </p>
        </section>
      )}
      {t && (
        <>
          {!D.text && (
            <section className="workspace-card">
              <div className="xw-q">
                <label>
                  Activity ID
                  <input value={aid} placeholder="For example A1000" onChange={(e) => setAid(e.target.value)} />
                </label>
                {about?.none && <p className="xt-n">No activity has that ID.</p>}
                {about && !about.none && (
                  <div className="xw-a">
                    <b>{about.name}</b>
                    <p>
                      {about.out.map((o) => (
                        <button key={o.t.n} className="xv-chip" onClick={() => jump(o.t, o.r[0])}>
                          {XW_L[o.t.n] || o.t.n} <b>{o.r.length}</b>
                        </button>
                      ))}
                    </p>
                    {(() => {
                      const l = about.out.find((o) => o.t.n === "TASKPRED");
                      if (!l) return null;
                      const f = l.t.f,
                        a = f.indexOf("task_id"),
                        b = f.indexOf("pred_task_id"),
                        ty = f.indexOf("pred_type"),
                        pre = l.r.filter((r) => r.c[a] === about.id),
                        suc = l.r.filter((r) => r.c[b] === about.id),
                        show = (L, i) =>
                          L.slice(0, 12).map((r) => (
                            <button
                              key={r.n}
                              className="link-button"
                              onClick={() => setAid(about.nm.get(r.c[i]) || "")}
                            >
                              {about.nm.get(r.c[i])} {r.c[ty]?.replace("PR_", "")}
                            </button>
                          ));
                      return (
                        <p className="xw-l">
                          <span>
                            Before it: {pre.length ? show(pre, b) : "nothing"}
                            {pre.length > 12 && ` and ${pre.length - 12} more`}
                          </span>
                          <span>
                            After it: {suc.length ? show(suc, a) : "nothing"}
                            {suc.length > 12 && ` and ${suc.length - 12} more`}
                          </span>
                        </p>
                      );
                    })()}
                  </div>
                )}
              </div>
            </section>
          )}
          <section className="workspace-card xw">
            <nav aria-label="Tables in the file">
              {D.T.map((x, i) => (
                <button
                  key={i}
                  className={i === k ? "on" : ""}
                  onClick={() => {
                    setK(i);
                    setSel(null);
                    setTop(0);
                    setQ("");
                  }}
                >
                  <b>{XW_L[x.n] || x.n}</b>
                  <small>{x.n}</small>
                  <em>{x.r.length.toLocaleString("en-GB")}</em>
                </button>
              ))}
            </nav>
            <div>
              <div className="xw-t">
                <input
                  value={q}
                  placeholder={`Search ${XW_L[t.n] || t.n}`}
                  aria-label="Search this table"
                  onChange={(e) => {
                    setQ(e.target.value);
                    setTop(0);
                    setSel(null);
                  }}
                />
                <span>
                  {rows.length.toLocaleString("en-GB")} of {t.r.length.toLocaleString("en-GB")} rows
                </span>
              </div>
              <XwGrid t={t} rows={rows} sel={sel} onSel={setSel} top={top} />
              {sel && !D.text && (
                <div className="xw-d">
                  <h3>Line {sel.n.toLocaleString("en-GB")}</h3>
                  <dl>
                    {t.f.map((f, i) =>
                      sel.c[i] ? (
                        <div key={i}>
                          <dt>{f}</dt>
                          <dd>{sel.c[i].slice(0, 2000)}</dd>
                        </div>
                      ) : null,
                    )}
                  </dl>
                  <p className="xt-n">{t.f.filter((_, i) => !sel.c[i]).length} empty fields are not shown.</p>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
export { InspectorView };
