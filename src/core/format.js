const formatNumber = (v, d = 1) =>
  v == null || !Number.isFinite(v) ? "—" : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("en-GB");
const formatDay = (v) =>
  v == null || !Number.isFinite(v)
    ? "—"
    : new Date(v).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });

export { formatNumber, formatDay };
