import React from "react";
import ReactDOM from "react-dom/client";

import { installWindowStorage } from "./lib/storage";
import "./styles/index.css";
import VerynieApp from "./App";

// Must run before VerynieApp's first render, its persistence effect calls
// window.storage.get(...) on mount (see the `hasLoadedStorage` effect near
// the bottom of App.tsx).
installWindowStorage();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <VerynieApp />
  </React.StrictMode>
);
