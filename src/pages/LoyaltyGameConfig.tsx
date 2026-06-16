import { useEffect, useMemo, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { PlusIcon } from "lucide-react";
import { buildSnapshotPlayLink, loadSelectedGameSnapshot, saveGameBasics, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

/**
 * Page "Configuration du jeu" du module fidélité (placeholder) : affiche un résumé et des actions rapides.
 *
 * @returns {JSX.Element} L'interface de configuration du jeu.
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @example
 * <Route path="/loyalty/game-config" element={<LoyaltyGameConfig />} />
 */
export const LoyaltyGameConfig = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [remoteSnapshot, setRemoteSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [gameName, setGameName] = useState("Roue de la fortune");

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || typeof window === "undefined") return;

    let isMounted = true;
    loadSelectedGameSnapshot(supabase, window.localStorage)
      .then((snapshot) => {
        if (!isMounted || !snapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, snapshot);
        setRemoteSnapshot(snapshot);
        setGameName(snapshot.name);
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  const playLink = useMemo(() => {
    if (remoteSnapshot) return buildSnapshotPlayLink(remoteSnapshot);
    return "https://play...";
  }, [remoteSnapshot]);

  const statusLabel = remoteSnapshot?.isActive ? "Actif" : "En pause";

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Configuration du jeu</h2>
            <p className="text-[#6b7280] text-[12px] mt-1">Réglez les paramètres principaux de votre programme.</p>
          </div>
          <Button
            className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]"
            onClick={() => {
              if (!remoteSnapshot || !isSupabaseConfigured || !supabase || typeof window === "undefined") return;
              saveGameBasics(supabase, window.localStorage, remoteSnapshot, {
                name: gameName,
                isActive: !remoteSnapshot.isActive,
              })
                .then((snapshot) => {
                  if (!snapshot) return;
                  setRemoteSnapshot(snapshot);
                  setGameName(snapshot.name);
                })
                .catch(() => null);
            }}
          >
            <PlusIcon className="w-4 h-4 mr-2" />
            {remoteSnapshot?.isActive ? "Mettre en pause" : "Activer le jeu"}
          </Button>
        </div>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="text-[#2d2d2d] text-[14px] font-semibold">Paramètres rapides</div>
            <div className="mt-4">
              <label className="text-[11px] text-[#6b7280]">Nom du jeu</label>
              <input
                value={gameName}
                onChange={(event) => setGameName(event.target.value)}
                onBlur={() => {
                  if (!remoteSnapshot || !isSupabaseConfigured || !supabase || typeof window === "undefined") return;
                  saveGameBasics(supabase, window.localStorage, remoteSnapshot, { name: gameName })
                    .then((snapshot) => {
                      if (!snapshot) return;
                      setRemoteSnapshot(snapshot);
                      setGameName(snapshot.name);
                    })
                    .catch(() => null);
                }}
                className="mt-2 w-full rounded-[14px] border border-gray-200 px-4 py-3 text-[12px] text-[#2d2d2d] bg-white"
              />
            </div>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: "Nom du jeu", value: gameName },
                { label: "Lien du jeu", value: playLink },
                { label: "Langue", value: "Français" },
                { label: "Statut", value: statusLabel },
              ].map((item) => (
                <div key={item.label} className="bg-white border border-gray-100 rounded-[16px] p-4">
                  <div className="text-[11px] text-[#6b7280]">{item.label}</div>
                  <div className="mt-2 text-[12px] font-medium text-[#2d2d2d] truncate">{item.value}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
