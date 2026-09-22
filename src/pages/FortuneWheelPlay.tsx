import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { seedGamesStorage, seedPublicGameConfig } from "../lib/gamesBootstrap";
import { normalizePublicGameId, seedPublicSupabaseRuntime } from "../lib/playLink";
import { createClient } from "@supabase/supabase-js";

/**
 * Page `/play` : affiche le jeu en iframe plein écran, basé sur un HTML standalone (`/fortune-wheel.html`).
 *
 * Le lien public reste volontairement court (`/play?gameId=...`) ; la configuration
 * Supabase publique nécessaire au HTML standalone est semée côté navigateur avant usage.
 *
 * @returns {JSX.Element} L'iframe plein écran du jeu.
 * @throws {Error} Si le composant est rendu en dehors d'un `Router` (contexte `react-router-dom` manquant).
 * @example
 * <Route path="/play" element={<FortuneWheelPlay />} />
 */
export const FortuneWheelPlay = (): JSX.Element => {
  const location = useLocation();
  const iframeSrc = useMemo(() => {
    const params = new URLSearchParams(location.search ?? "");
    const gameId = normalizePublicGameId(params.get("gameId"));
    const nextParams = new URLSearchParams();

    if (gameId) nextParams.set("gameId", gameId);

    for (const [key, value] of params.entries()) {
      if (key === "gameId" || key === "sbUrl" || key === "sbAnonKey") continue;
      nextParams.append(key, value);
    }

    const query = nextParams.toString();
    return query ? `/fortune-wheel.html?${query}` : "/fortune-wheel.html";
  }, [location.search]);

  if (typeof window !== "undefined") {
    seedPublicSupabaseRuntime(window.localStorage, {
      sbUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? null,
      sbAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? null,
    });
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(location.search ?? "");
    const gameId = normalizePublicGameId(params.get("gameId"));
    if (!gameId) return;

    seedGamesStorage(window.localStorage, gameId);

    // Load game config (prizes, actions, branding) from Supabase for public play
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

    if (supabaseUrl && supabaseAnonKey) {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      seedPublicGameConfig(supabase, window.localStorage, gameId).catch(() => {
        // Silently ignore errors
      });
    }
  }, [location.search]);

  return (
    <div
      data-testid="play-shell"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100dvh",
        background: "#000",
        paddingTop: "env(safe-area-inset-top)",
        paddingRight: "env(safe-area-inset-right)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
        boxSizing: "border-box",
      }}
    >
      <iframe
        title="Roue de la Fortune"
        src={iframeSrc}
        style={{ border: 0, width: "100%", height: "100%" }}
        allow="fullscreen"
      />
    </div>
  );
};
