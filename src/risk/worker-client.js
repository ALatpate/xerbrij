import RISK_WORKER from "worker:./risk.worker.js";
const RISK_WORKER_TEXT = RISK_WORKER,
  riskWorkerBlob =
    typeof self < "u" &&
    self.Blob &&
    new Blob(["(self.URL || self.webkitURL).revokeObjectURL(self.location.href);", RISK_WORKER_TEXT], {
      type: "text/javascript;charset=utf-8",
    });
function createRiskWorker(t) {
  let e;
  try {
    if (((e = riskWorkerBlob && (self.URL || self.webkitURL).createObjectURL(riskWorkerBlob)), !e)) throw "";
    const n = new Worker(e, {
      name: t?.name,
    });
    return (
      n.addEventListener("error", () => {
        (self.URL || self.webkitURL).revokeObjectURL(e);
      }),
      n
    );
  } catch {
    return new Worker("data:text/javascript;charset=utf-8," + encodeURIComponent(RISK_WORKER_TEXT), {
      name: t?.name,
    });
  }
}
export { createRiskWorker };
