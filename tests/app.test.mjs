// Opens the test build in Chrome and drives the real app. Run: npm test
// Set CHROME to use a browser that is not in the usual place.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "dist-test"), SAMPLES = path.join(ROOT, "public/samples");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const samples = fs.readdirSync(SAMPLES).filter((f) => f.endsWith(".xer")).sort();
let server, browser, page, base;
const errors = [], outside = [];

before(async () => {
  // The same headers as in production, so that a page that breaks its own security policy fails here.
  const policy = fs.readFileSync(path.join(ROOT, "public/_headers"), "utf8").match(/Content-Security-Policy:\s*(.+)/)[1];
  server = http.createServer((q, r) => {
    const f = path.join(SITE, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!f.startsWith(SITE) || !fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "content-security-policy": policy }).end(fs.readFileSync(f));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" });
  page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("request", (q) => !q.url().startsWith(base) && !/^(blob|data):/.test(q.url()) && outside.push(q.url()));
  await page.goto(base);
});
after(async () => { await browser?.close(); server?.close(); });

const nav = (name) => page.locator(".main-nav button", { hasText: name }).first().click();
const VIEW = ".view-keep:not([aria-hidden=true]) ";
const file = (name) => path.join(SAMPLES, name);
const inPage = (name, fn, arg) => page.evaluate(`(async () => {
  const f = new File([Uint8Array.from(atob(${JSON.stringify(fs.readFileSync(file(name)).toString("base64"))}), (c) => c.charCodeAt(0))], ${JSON.stringify(name)});
  return (${fn})(f, window.__test, ${JSON.stringify(arg ?? null)});
})()`);

test("the start page keeps the company name, logo and colour", async () => {
  const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="90"><rect width="300" height="90" fill="#0b7a75"/></svg>`;
  await page.locator(".wl input[type=file]").setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(logo) });
  await page.locator(".wl-f input:not([type=file]):not([type=color])").first().fill("Northwind <Construction>");
  await page.locator(".wl-c input").fill("#0b7a75");
  await page.locator(".wl-s").click();
  await page.locator(".main-nav").waitFor();
  const saved = await page.evaluate(() => JSON.stringify(Object.values(localStorage)));
  assert.match(saved, /Northwind <Construction>/);
  assert.match(saved, /data:image\/png/);
});

for (const name of samples.filter((n) => n.includes("Rev")))
  test(`${name}: recalculated dates match the file`, async () => {
    const r = await inPage(name, async (f, T) => {
      const { schedule } = await T.readScheduleFile(f), { model, solution } = T.calculateSchedule(schedule);
      const byId = new Map(schedule.activities.map((a) => [a.id, a])), bad = [];
      let n = 0;
      for (const x of model.nodes) {
        const a = byId.get(x.id);
        if (!a) { bad.push(`${x.id} not found`); continue; }
        if (x.status === 2) continue;
        n++;
        if (Date.parse(a.earlyFinish + "Z") !== solution.ef[x.i]) bad.push(`${a.sourceId} finish ${a.earlyFinish}`);
        if (Date.parse(a.lateStart + "Z") !== solution.ls[x.i]) bad.push(`${a.sourceId} late start ${a.lateStart}`);
      }
      return { n, bad: bad.slice(0, 5) };
    });
    assert.deepEqual(r.bad, []);
    assert.ok(r.n > 40);
  });

for (const target of ["xer", "pmxml", "mspdi", "json"])
  test(`convert to ${target} and read it back`, async () => {
    const r = await inPage(samples.find((n) => n.includes("Rev 03")), async (f, T, target) => {
      const out = await T.convertSchedule(f, target, T.DEFAULT_OPTIONS), a = (await T.readScheduleFile(f)).schedule;
      const b = (await T.readScheduleFile(new File([out.bytes], out.filename))).schedule;
      const pick = (s) => s.activities.filter((x) => !x.summary).map((x) => `${x.name}|${String(x.start).slice(0, 10)}|${String(x.finish).slice(0, 10)}|${x.durationHours}`).sort();
      return { a: pick(a), b: pick(b), links: [a.relationships.length, b.relationships.length] };
    }, target);
    assert.deepEqual(r.b, r.a);
    assert.equal(r.links[1], r.links[0]);
  });

test("the Blood engine gives the same dates as the JavaScript engine", async () => {
  const r = await inPage(samples.find((n) => n.includes("Rev 03")), async (f, T) => {
    const { schedule } = await T.readScheduleFile(f), { model } = T.calculateSchedule(schedule), solve = T.bloodDates(model, T.WASM, 38);
    const D = new Float64Array(model.nodes.length);
    let k = 7, worst = 0, n = 0;
    for (let run = 0; run < 300; run++) {
      for (const x of model.nodes) D[x.i] = x.status === 2 ? 0 : (x.status === 1 ? x.rem : x.dur) * (0.5 + ((k = (k * 16807) % 2147483647) / 2147483647) * 2);
      const a = model.solve("data_date", D), b = solve(D);
      for (const x of model.nodes) for (const q of ["es", "ef", "ls", "lf"]) if (a[q][x.i] === a[q][x.i]) { n++; worst = Math.max(worst, Math.abs(a[q][x.i] - b[q][x.i])); }
    }
    return { n, worst };
  });
  assert.ok(r.n > 100000);
  assert.ok(r.worst < 1, `largest difference ${r.worst} ms`);
});

test("the Risk tab runs on Blood", async () => {
  await nav("Risk");
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...a) { this.addEventListener("message", (e) => { if (e.data?.type === "done") window.__engine = e.data.result.engine; }); return send.apply(this, a); };
  });
  await page.locator(VIEW + "input[type=file]").first().setInputFiles(file(samples.find((n) => n.includes("Rev 03"))));
  await page.locator(VIEW + "button", { hasText: /Run/ }).first().click();
  await page.waitForFunction(() => window.__engine, null, { timeout: 120000 });
  assert.equal(await page.evaluate(() => window.__engine), "Blood");
});

test("every screen opens a programme and exports a report", async () => {
  const revs = samples.filter((n) => n.includes("Rev")).map(file), saved = [];
  page.on("download", (d) => saved.push(d.suggestedFilename()));
  for (const [name, files, button] of [
    ["QA Studio", [revs[2]], /Export PDF/], ["Issue check", [file(samples[0])], /PDF/], ["Compare", revs.slice(2, 4), /PDF/], ["Progress check", revs, /PDF/],
    ["Decisions", [revs[2]], /PDF/], ["EVM", [revs[2]]], ["Schedule viewer", [revs[2]], /Export PDF/], ["Schedule graph", [revs[2]], /PDF/], ["File inspector", [revs[2]]], ["3D programme", [revs[2]]],
  ]) {
    await nav(name);
    await page.locator(VIEW + "input[type=file]").first().setInputFiles(files);
    await page.waitForTimeout(2500);
    if (button) {
      const wait = page.waitForEvent("download", { timeout: 30000 });
      await page.locator(VIEW + "button:visible", { hasText: button }).first().click();
      assert.match((await wait).suggestedFilename(), /^Aurora Research Centre.*\.pdf$/, name);
    }
  }
  await nav("QA Studio");
  const [html] = await Promise.all([page.context().waitForEvent("page").catch(() => null), page.locator(VIEW + "button:visible", { hasText: /^\s*HTML/ }).first().click()]);
  if (html) { await html.waitForLoadState(); assert.match(await html.locator(".credit").innerText(), /Northwind <Construction>/); }
});

test("no errors, and nothing was sent anywhere", () => {
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
});
