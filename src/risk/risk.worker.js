// Runs the risk simulation off the page thread. Bundled into a string by build.mjs.
import { simulateRisk } from "./simulate.js";

self.onmessage = ({ data }) => {
  try {
    const result = simulateRisk(data.schedule, data.config, (pct) => self.postMessage({ type: "progress", pct }), data.wasm);
    self.postMessage({ type: "done", result });
  } catch (error) {
    self.postMessage({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
