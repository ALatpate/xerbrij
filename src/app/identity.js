import * as React from "react";
import { IDENTITY_EVENT, clearIdentity, nameAndRole, readIdentity, saveIdentity } from "./brand.js";
function initialsOf(t, e) {
  const n = (t || "").trim(),
    i = (e || "").trim();
  return `${n ? n[0] : ""}${i ? i[0] : n.length > 1 ? n[1] : ""}`.toUpperCase() || "?";
}
function useIdentity() {
  const [t, e] = React.useState(() => (typeof window > "u" ? null : readIdentity()));
  return (
    React.useEffect(() => {
      const n = () => e(readIdentity());
      return (
        window.addEventListener(IDENTITY_EVENT, n),
        window.addEventListener("storage", n),
        () => {
          (window.removeEventListener(IDENTITY_EVENT, n), window.removeEventListener("storage", n));
        }
      );
    }, []),
    [
      t,
      (n) => {
        (n ? saveIdentity(n) : clearIdentity(), e(n));
      },
    ]
  );
}
function preparedByText() {
  return nameAndRole(readIdentity());
}
export { initialsOf, useIdentity, preparedByText };
