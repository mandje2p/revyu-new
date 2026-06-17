import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { seedGamesStorage } from "../lib/gamesBootstrap";

/**
 * Page `/play` : affiche le jeu en iframe plein écran, basé sur un HTML standalone (`/fortune-wheel.html`).
 *
 * Les query params sont propagés au fichier HTML afin de permettre l'appel direct à l'Edge Function Supabase `log-spin`
 * (ex: `gameId`, `sbUrl`, `sbAnonKey`).
 *
 * @returns {JSX.Element} L'iframe plein écran du jeu.
 * @throws {Error} Si le composant est rendu en dehors d'un `Router` (contexte `react-router-dom` manquant).
 * @example
 * <Route path="/play" element={<FortuneWheelPlay />} />
 */
export const FortuneWheelPlay = (): JSX.Element => {
  const location = useLocation();
  const iframeSrc = useMemo(() => `/fortune-wheel.html${location.search ?? ""}`, [location.search]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(location.search ?? "");
    const gameId = params.get("gameId")?.trim();
    if (!gameId) return;
    seedGamesStorage(window.localStorage, gameId);
  }, [location.search]);

  return (
    <div style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", background: "#000" }}>
      <iframe
        title="Roue de la Fortune"
        src={iframeSrc}
        style={{ border: 0, width: "100%", height: "100%" }}
        allow="fullscreen"
      />
    </div>
  );
};
