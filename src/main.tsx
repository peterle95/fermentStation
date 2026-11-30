import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { App } from "./App";
import { UpdatePrompt } from "./components/UpdatePrompt";
import "./styles.css";
import { shouldRegisterServiceWorker } from "./platform/pwa";
import { checkForUpdatesOnOpen, reloadIntoNewVersion } from "./platform/pwa-update";

// autoUpdate: a new service worker activates as soon as it downloads (skipWaiting + clientsClaim),
// then the page reloads into it, or offers the reload when a form has unsaved changes.
if (shouldRegisterServiceWorker({ native: Capacitor.isNativePlatform() })) {
  void import("virtual:pwa-register").then(({ registerSW }) => {
    registerSW({
      immediate: true,
      onNeedReload: () => reloadIntoNewVersion(),
      onRegisteredSW: (_url, registration) => {
        if (registration) checkForUpdatesOnOpen(registration);
      },
    });
  }).catch(() => undefined);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <UpdatePrompt />
  </StrictMode>,
);
