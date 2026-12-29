import * as React from "react";
import { DCMA_DEFAULTS } from "./dcma.js";
const yx = "xerbrij.dcmaSettings.v1";
function readDcmaSettings() {
  try {
    const t = localStorage.getItem(yx);
    if (t) {
      const e = JSON.parse(t);
      return {
        ...DCMA_DEFAULTS,
        ...e,
        enabled: {
          ...DCMA_DEFAULTS.enabled,
          ...(e.enabled || {}),
        },
      };
    }
  } catch {}
  return {
    ...DCMA_DEFAULTS,
    enabled: {
      ...DCMA_DEFAULTS.enabled,
    },
  };
}
function saveDcmaSettings(t) {
  try {
    localStorage.setItem(yx, JSON.stringify(t));
  } catch {}
}
function useDcmaSettings() {
  const [t, e] = React.useState(() => readDcmaSettings());
  return (
    React.useEffect(() => {
      const n = () => e(readDcmaSettings());
      return (
        window.addEventListener("xerbrij:dcma-settings", n),
        () => window.removeEventListener("xerbrij:dcma-settings", n)
      );
    }, []),
    [
      t,
      (n) => {
        (saveDcmaSettings(n), e(n), window.dispatchEvent(new Event("xerbrij:dcma-settings")));
      },
    ]
  );
}
export { readDcmaSettings, saveDcmaSettings, useDcmaSettings };
