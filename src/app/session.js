import * as React from "react";
let activeSchedule = null,
  evmSession = {
    programmes: [],
    pack: null,
    packFile: null,
    qsra: null,
    qsraProject: "",
  };
const sessionListeners = new Set(),
  notifySession = () => sessionListeners.forEach((t) => t());
function setActiveSchedule(t, e) {
  !e ||
    !e.schedule ||
    ((activeSchedule = {
      file: t,
      analysis: e,
      at: Date.now(),
    }),
    notifySession());
}
function useActiveSchedule() {
  const [t, e] = React.useState(activeSchedule);
  return (
    React.useEffect(() => {
      const n = () => e(activeSchedule);
      return (
        sessionListeners.add(n),
        () => {
          sessionListeners.delete(n);
        }
      );
    }, []),
    t
  );
}
function updateEvmSession(t) {
  ((evmSession = {
    ...evmSession,
    ...(typeof t == "function" ? t(evmSession) : t),
  }),
    notifySession());
}
function useEvmSession() {
  const [t, e] = React.useState(evmSession);
  return (
    React.useEffect(() => {
      const n = () => e(evmSession);
      return (
        sessionListeners.add(n),
        () => {
          sessionListeners.delete(n);
        }
      );
    }, []),
    t
  );
}
export { setActiveSchedule, useActiveSchedule, updateEvmSession, useEvmSession };
