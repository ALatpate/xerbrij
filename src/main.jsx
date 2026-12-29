import * as ReactDOMClient from "react-dom/client";
import * as React from "react";
import { App, startPointerGlow } from "./app/App.jsx";
startPointerGlow();
ReactDOMClient.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
