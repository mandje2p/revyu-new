import { useMemo, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { LockIcon, UploadCloudIcon, XIcon } from "lucide-react";

type GameChoice = {
  id: string;
  title: string;
  image: string;
};

export const LoyaltyCustomization = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [showBanner, setShowBanner] = useState(true);
  const [primary, setPrimary] = useState("#000000");
  const [secondary, setSecondary] = useState("#ff0000");

  const games = useMemo<GameChoice[]>(
    () => [
      { id: "wheel", title: "ROUE DE LA FORTUNE", image: "/roue.png" },
      { id: "mystery", title: "CADEAU MYSTÈRE", image: "/preview.png" },
      { id: "slots", title: "MACHINE À SOUS", image: "/players.png" },
    ],
    [],
  );

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Jeu & personnalisation</h2>
          </div>
        </div>

        {showBanner && (
          <div className="bg-[#fff4c2] border border-[#ffd36a] rounded-[14px] px-4 py-3 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center border border-[#ffd36a]">
                <LockIcon className="w-4 h-4 text-[#b45309]" />
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#2d2d2d]">
                  Votre code PIN est toujours celui par défaut (1234)
                </div>
                <div className="text-[11px] text-[#6b7280] mt-1">
                  Pour plus de sécurité, nous vous recommandons de le personnaliser avant que vos clients récupèrent leurs cadeaux.
                </div>
              </div>
            </div>
            <button
              type="button"
              className="p-1 rounded hover:bg-white/60"
              onClick={() => setShowBanner(false)}
              aria-label="Fermer"
            >
              <XIcon className="w-4 h-4 text-[#6b7280]" />
            </button>
          </div>
        )}

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">CHOIX DU JEU</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  Sélectionnez parmi 3 jeux interactifs pour engager vos utilisateurs et créer une expérience unique.
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col md:flex-row gap-4 justify-center">
              {games.map((game) => (
                <div key={game.id} className="w-full md:w-[220px]">
                  <div className="rounded-[18px] bg-[#e8ecff] p-4 flex flex-col items-center justify-center">
                    <img src={game.image} alt={game.title} className="w-[140px] h-[120px] object-contain" />
                    <div className="mt-3 text-[11px] font-semibold text-[#2d2d2d] text-center">{game.title}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[#2d2d2d] text-[14px] font-semibold">PERSONNALISEZ VOTRE JEU</div>
                    <div className="text-[#6b7280] text-[12px] mt-1">
                      Importez votre logo et sélectionnez vos couleurs pour créer un jeu à l’image de votre marque.
                    </div>
                  </div>
                  <button type="button" className="text-[12px] text-[#3d5afe] font-medium">
                    Voir l’aperçu
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white rounded-[18px] border border-gray-100 p-6">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">Votre logo</div>
                    <div className="mt-4 border border-dashed border-[#3d5afe] rounded-[16px] h-[220px] flex flex-col items-center justify-center text-center px-6">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                        <UploadCloudIcon className="w-5 h-5 text-[#6b7280]" />
                      </div>
                      <Button className="mt-4 bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[12px] px-4 py-2 h-auto text-[11px]">
                        SÉLECTIONNEZ VOTRE LOGO
                      </Button>
                    </div>
                  </div>

                  <div className="bg-white rounded-[18px] border border-gray-100 p-6">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">Choisissez vos couleurs</div>
                    <div className="mt-4 flex items-start gap-6">
                      <div className="flex flex-col items-center gap-3">
                        <input
                          type="color"
                          value={primary}
                          onChange={(e) => setPrimary(e.target.value)}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={primary}
                          onChange={(e) => setPrimary(e.target.value)}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="flex flex-col items-center gap-3">
                        <input
                          type="color"
                          value={secondary}
                          onChange={(e) => setSecondary(e.target.value)}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={secondary}
                          onChange={(e) => setSecondary(e.target.value)}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="text-[11px] text-[#6b7280] mt-1">
                        Personnalisez votre jeu en ajoutant jusqu’à deux couleurs.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
