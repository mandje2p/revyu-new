/**
 * Enregistre le service worker de la PWA une fois la fenêtre chargée.
 *
 * L'enregistrement reste best-effort :
 * - aucun effet côté SSR/tests sans `window`,
 * - aucun effet si l'API Service Worker n'est pas disponible,
 * - les erreurs d'enregistrement sont ignorées pour ne pas bloquer l'app.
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

  const register = () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // ignore
    });
  };

  if (document.readyState === "complete") {
    register();
    return;
  }

  window.addEventListener("load", register, { once: true });
}
