/**
 * Enregistre le service worker de la PWA une fois la fenêtre chargée.
 *
 * L'enregistrement reste best-effort :
 * - aucun effet côté SSR/tests sans `window`,
 * - aucun effet si l'API Service Worker n'est pas disponible,
 * - les erreurs d'enregistrement sont ignorées pour ne pas bloquer l'app,
 * - un nouveau SW qui prend le contrôle déclenche un reload pour purger le cache obsolète.
 *
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * registerPwaServiceWorker();
 */
export function registerPwaServiceWorker(): void {
  if (typeof window === "undefined") return;
  if (typeof navigator === "undefined") return;
  if (!("serviceWorker" in navigator) || typeof navigator.serviceWorker?.register !== "function") return;

  // En dev, un SW met en cache un index.html sans le préambule Vite/React
  // (page blanche "can't detect preamble") : on désinscrit et on purge.
  if (import.meta.env.DEV && import.meta.env.MODE !== "test") {
    navigator.serviceWorker
      .getRegistrations?.()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => {});
    if (typeof caches !== "undefined") {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    }
    return;
  }

  const register = () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          registration.waiting.postMessage({ type: "SKIP_WAITING" });
        }
      })
      .catch(() => {
        // ignore
      });
  };

  // When a new SW takes over, force a single reload so the page uses the
  // fresh app shell instead of any stale cached bundle.
  let isReloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (isReloading) return;
    isReloading = true;
    window.location.reload();
  });

  if (document.readyState === "complete") {
    register();
    return;
  }

  window.addEventListener("load", register, { once: true });
}
