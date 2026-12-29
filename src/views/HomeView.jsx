import * as React from "react";
import { readScheduleFile } from "../readers/index.js";
import { goTo, openFiles } from "./DecisionsView.jsx";
import { ProgrammeCanvas } from "./ThreeView.jsx";
import { BigIcon, TiltTile, XH_D } from "./home-parts.jsx";
import { REPO_URL } from "../app/brand.js";
import { BrandMark } from "../app/WelcomePage.jsx";
/* ===== home and about ===== */
const SAMPLE = "Aurora Research Centre",
  sampleName = (r) => `${SAMPLE} - ${r}.xer`,
  wantedSample = {
    name: "",
    many: [],
  };
/* fictional programmes that ship with the app, read through the same path as a real file */
async function openSample(view, revs) {
  const names = revs.map(sampleName);
  for (const n of names) {
    const r = await fetch(`./samples/${encodeURIComponent(n)}`);
    if (!r.ok) throw new Error("The sample could not be loaded.");
    await readScheduleFile(new File([await r.blob()], n));
  }
  wantedSample.name = names.at(-1);
  wantedSample.many = names;
  goTo(view);
  window.dispatchEvent(new Event("xb-sample"));
}
function useSample(f, set) {
  React.useEffect(() => {
    const h = () => {
      const x = wantedSample.name && openFiles.find((q) => q.name === wantedSample.name);
      x && f?.name !== x.name && set(x);
    };
    f || h();
    window.addEventListener("xb-sample", h);
    return () => window.removeEventListener("xb-sample", h);
  }, []);
}
const XH_T = [
  ["convert", "swap", "Convert a programme", "Microsoft Project, Primavera P6 and more, checked field by field"],
  ["quality", "pulse", "Check its quality", "DCMA 14-point check, with a report"],
  ["issue", "check", "Check before you issue", "Dates in the past, names in notes, broken logic"],
  ["decide", "target", "Decide on a delay", "What it moves, and how much you can accept"],
  ["compare", "compare", "Compare two revisions", "What changed, and why the finish moved"],
  ["progress", "bars", "Follow the progress", "Which milestones keep slipping"],
  ["risk", "spark", "Measure the risk", "Monte Carlo simulation with a risk register"],
  ["three", "cube", "See it in 3D", "Where the work and the critical path pile up"],
];
const XH_S = [
  ["decide", ["Rev 03"], "What could delay the finish?"],
  ["progress", ["Rev 01", "Rev 02", "Rev 03", "Rev 04"], "Which dates keep slipping?"],
  ["issue", ["Draft 05"], "Is this draft ready to send?"],
  ["three", ["Rev 03"], "Show me the programme in 3D"],
];
function HomeView() {
  const [busy, setBusy] = React.useState(""),
    [err, setErr] = React.useState(""),
    go = async ([v, r]) => {
      setBusy(v);
      setErr("");
      try {
        await openSample(v, r);
      } catch (e) {
        setErr(e.message);
      }
      setBusy("");
    };
  return (
    <div className="xh">
      <section className="xh-hero">
        <div className="xh-glow" aria-hidden="true" />
        <div>
          <h2>Read any schedule. Trust every date.</h2>
          <p>
            Convert programmes between Microsoft Project and Primavera P6, check them and test decisions. The file never
            leaves your computer.
          </p>
          <div>
            <button className="button primary" onClick={() => goTo("convert")}>
              Convert a programme
            </button>
            <button className="button ghost" onClick={() => go(XH_S[0])} disabled={!!busy}>
              {busy ? "Opening…" : "Try it with a sample"}
            </button>
          </div>
        </div>
        <ProgrammeCanvas D={XH_D} dark spin h={390} label="Decorative programme drawn in 3D" />
      </section>
      <section className="xh-s">
        <b>Try a question on the sample building project</b>
        <div>
          {XH_S.map((s) => (
            <button key={s[0]} disabled={!!busy} onClick={() => go(s)}>
              {s[2]}
            </button>
          ))}
        </div>
        {err && <p className="xt-m bad">{err}</p>}
      </section>
      <section className="xh-t">
        {XH_T.map(([v, i, t, d]) => (
          <TiltTile key={v} onClick={() => goTo(v)}>
            <span>
              <BigIcon n={i} />
            </span>
            <b>{t}</b>
            <small>{d}</small>
          </TiltTile>
        ))}
      </section>
    </div>
  );
}
const XA_U = [
  ["check", "Checks its own work", "Every converted file is read back and compared with the original, field by field."],
  [
    "clock",
    "Works out dates itself",
    "Its own engine follows P6 scheduling rules, and says what should move when you press F9.",
  ],
  ["target", "Tests a decision", "Shows what a delay moves, how much you can accept and one way to win it back."],
  [
    "pulse",
    "Questions a recovery",
    "Finds the few changes a recovery plan rests on, and the first date that should prove it.",
  ],
  [
    "user",
    "Yours to brand",
    "Add your company name, logo and colour. They appear on every PDF, Excel and HTML report.",
  ],
  ["lock", "Works alone", "No account, no licence key and no server reading your programme."],
];
function AboutView() {
  const [st, setSt] = React.useState(0),
    keys = (() => {
      try {
        return Object.keys(localStorage).filter((k) => /^xerbrij/i.test(k));
      } catch {
        return [];
      }
    })();
  const clear = () => {
    if (st === 0) {
      setSt(1);
      return;
    }
    try {
      Object.keys(localStorage)
        .filter((k) => /^xerbrij/i.test(k))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
    setSt(2);
    setTimeout(() => location.reload(), 700);
  };
  return (
    <div className="xa">
      <section className="xa-me">
        <div className="xa-mk" aria-hidden="true">
          <BrandMark size={96} />
        </div>
        <div>
          <h2>Free, open and private</h2>
          <p>
            Moving a programme between Microsoft Project and Primavera P6 should not need an expensive licence, and you
            should be able to see that nothing was lost on the way.
          </p>
          <p>
            Xerbrij started as a converter. It grew into the checks planners do by hand: is the logic sound, what
            changed since the last revision, and can we live with this delay.
          </p>
          <p className="xa-r">Created by Aniket Latpate</p>
          <p>
            <a className="button primary" href={REPO_URL} target="_blank" rel="noopener noreferrer">
              See the code on GitHub
            </a>
          </p>
        </div>
      </section>
      <section className="xa-s">
        <h2>Your programme stays with you</h2>
        <div className="xa-d">
          <div className="xa-lap">
            <span className="xa-tag">Your computer</span>
            <div className="xa-f">
              <figure>
                <BigIcon n="file" z={34} />
                <figcaption>Your file</figcaption>
              </figure>
              <i />
              <figure>
                <BigIcon n="sliders" z={34} />
                <figcaption>Your browser does the work</figcaption>
              </figure>
              <i />
              <figure>
                <BigIcon n="download" z={34} />
                <figcaption>Your report</figcaption>
              </figure>
            </div>
          </div>
          <div className="xa-w" aria-hidden="true">
            <BigIcon n="lock" z={26} />
          </div>
          <div className="xa-net">
            <span className="xa-tag">The internet</span>
            <BigIcon n="cloud" z={46} />
            <p>Only the page itself is downloaded. No programme is sent.</p>
          </div>
        </div>
        <div className="xa-b">
          <div>
            <BigIcon n="shield" z={30} />
            <b>Outside connections blocked</b>
            <small>The page tells the browser to refuse any other site</small>
          </div>
          <div>
            <BigIcon n="user" z={30} />
            <b>No accounts or tracking</b>
            <small>No login, no database and no analytics code</small>
          </div>
          <div>
            <BigIcon n="close" z={30} />
            <b>Closed means gone</b>
            <small>Programmes are held in memory and go when you close the tab</small>
          </div>
        </div>
        <p className="xt-n">
          You can check this yourself. Load the page, disconnect from the internet, and it still works.
        </p>
      </section>
      <section className="xa-bl">
        <h2>Its simulations run on Blood</h2>
        <p>
          Blood is a new open-source programming language, built for speed. Xerbrij uses it for the heavy part: the risk
          simulations, which work out every date thousands of times. The screens and file readers are written in
          JavaScript.
        </p>
        <div className="xa-bb">
          <div className="xa-sp">
            <b>20,000 simulations of a 1,600-activity programme</b>
            <div>
              <span>In Blood</span>
              <i
                style={{
                  width: "37.6%",
                }}
                className="on"
              />
              <em>9 s</em>
            </div>
            <div>
              <span>In JavaScript</span>
              <i
                style={{
                  width: "100%",
                }}
              />
              <em>25 s</em>
            </div>
          </div>
          <ul>
            <li>
              <b>More certain dates</b>The speed allows 10,000 simulations by default instead of 2,000, so the
              confidence dates move less from run to run.
            </li>
            <li>
              <b>Sealed off</b>The engine cannot reach your files, the internet or the rest of the page. It only gets
              the numbers it has to work on.
            </li>
            <li>
              <b>Small</b>The whole engine is 44 KB, less than most photos.
            </li>
            <li>
              <b>Checked every time</b>A second engine in JavaScript works out the first simulations on every file. If
              the two disagree, the second one takes over.
            </li>
          </ul>
        </div>
        <p className="xt-n">
          Blood is young and still changing, which is why the second engine stays.{" "}
          <a href="https://github.com/anomalyco/blood" target="_blank" rel="noopener noreferrer">
            See the language on GitHub
          </a>
        </p>
      </section>
      <section className="xa-u">
        <h2>What it does for you</h2>
        <div>
          {XA_U.map(([i, t, d]) => (
            <article key={t}>
              <span>
                <BigIcon n={i} />
              </span>
              <b>{t}</b>
              <small>{d}</small>
            </article>
          ))}
        </div>
      </section>
      <section className="workspace-card xa-c">
        <div>
          <h3>Saved on this device</h3>
          <p className="xt-n">
            {keys.length
              ? "Your report details, check settings and saved progress snapshots are kept in this browser so you do not have to enter them again."
              : "Nothing is saved in this browser."}
          </p>
        </div>
        {keys.length > 0 && (
          <div>
            {st === 1 && <span className="xt-n">This cannot be undone.</span>}
            <button className={"button small " + (st ? "primary" : "secondary")} disabled={st === 2} onClick={clear}>
              {st === 2 ? "Cleared" : st ? "Yes, clear everything" : "Clear saved data"}
            </button>
            {st === 1 && (
              <button className="link-button" onClick={() => setSt(0)}>
                Keep it
              </button>
            )}
          </div>
        )}
      </section>
      <p className="xa-end">
        Xerbrij is not connected with Oracle or Microsoft. Primavera and P6 are trademarks of Oracle. Microsoft Project
        is a trademark of Microsoft.
      </p>
    </div>
  );
}
export { sampleName, wantedSample, useSample, HomeView, AboutView };
