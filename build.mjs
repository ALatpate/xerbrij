// Builds the static site into dist/. Usage: node build.mjs [--serve] [--test]
import { build, context } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const args = new Set(process.argv.slice(2));
const OUT = args.has("--test") ? "dist-test" : "dist";
const loader = { ".wasm": "base64", ".ttf": "base64" };
const define = { "process.env.NODE_ENV": '"production"' };

/** jsPDF can load these on demand for features this app never uses. Leaving them out saves 400 KB. */
const skipOptional = {
  name: "skip-optional",
  setup(b) {
    b.onResolve({ filter: /^(html2canvas|dompurify|canvg|core-js.*|fs|crypto)$/ }, (a) => ({ path: a.path, namespace: "empty" }));
    b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "export default {}" }));
  },
};
/** import text from "worker:./file.js" gives a whole bundled worker as a string, so the page needs no second request. */
const workerText = {
  name: "worker-text",
  setup(b) {
    b.onResolve({ filter: /^worker:/ }, (a) => ({ path: new URL(a.path.slice(7), `file://${a.resolveDir}/`).pathname, namespace: "worker" }));
    b.onLoad({ filter: /.*/, namespace: "worker" }, async (a) => {
      const r = await build({ entryPoints: [a.path], bundle: true, minify: true, write: false, format: "iife", target: "es2022", loader, define, plugins: [skipOptional], logLevel: "warning" });
      return { contents: r.outputFiles[0].text, loader: "text" };
    });
  },
};

const options = {
  entryPoints: { app: args.has("--test") ? "tests/hooks.jsx" : "src/main.jsx" },
  bundle: true, minify: !args.has("--test"), format: "esm", target: "es2022", jsx: "automatic", charset: "utf8", legalComments: "none",
  outdir: `${OUT}/assets`, entryNames: args.has("--serve") || args.has("--test") ? "[name]" : "[name]-[hash]", metafile: true, loader, define, plugins: [skipOptional, workerText],
};

async function page(meta) {
  const js = Object.keys(meta.outputs).find((f) => f.endsWith(".js"));
  const css = await readFile("src/styles/app.css", "utf8");
  const hash = args.has("--serve") || args.has("--test") ? "" : "-" + createHash("sha256").update(css).digest("hex").slice(0, 8).toUpperCase();
  const min = await build({ stdin: { contents: css, loader: "css" }, minify: true, write: false, logLevel: "error", charset: "utf8" });
  await writeFile(`${OUT}/assets/app${hash}.css`, min.outputFiles[0].text);
  const html = (await readFile("public/index.html", "utf8")).replace("%SCRIPT%", js.replace(`${OUT}/`, "./")).replace("%STYLE%", `./assets/app${hash}.css`);
  await writeFile(`${OUT}/index.html`, html);
}

await rm(OUT, { recursive: true, force: true });
await mkdir(`${OUT}/assets`, { recursive: true });
await cp("public", OUT, { recursive: true });
if (args.has("--serve")) {
  const c = await context({ ...options, minify: false, plugins: [...options.plugins, { name: "page", setup: (b) => b.onEnd((r) => r.metafile && page(r.metafile)) }] });
  await c.watch();
  const { port } = await c.serve({ servedir: OUT, port: 5173 });
  console.log(`Open http://localhost:${port}`);
} else {
  const r = await build(options);
  await page(r.metafile);
  console.log(`Built ${OUT}/`);
}
