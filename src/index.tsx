import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { registerPwaServiceWorker } from "./lib/pwa";
import "./styles/bordeaux-overrides.css";
import "./styles/nina.css";

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerPwaServiceWorker();
