import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { wakeBackend } from "./services/api";

import "./index.css";

// Start waking the free-tier backend as soon as the app loads, so it is
// ready by the time the user opens a page that needs it.
if (localStorage.getItem("gramverse-large-text") === "1") {
  document.documentElement.classList.add("gv-large-text");
}
wakeBackend();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);