import { useMemo, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { BrandLogo } from "../components/BrandLogo";
import { BadgeCheckIcon, LockIcon, PlusIcon, XIcon } from "lucide-react";

type ActionRow = {
  id: string;
  order: string;
  action: string;
  target: string;
  verified: boolean;
};

export const LoyaltyActions = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [showBanner, setShowBanner] = useState(true);

  const rows = useMemo<ActionRow[]>(
    () => [
      {
        id: "1",
        order: "Action 1",
        action: "Avis Google",
        target: "https://search.google.com/local/writereview?placeid=...",
        verified: true,
      },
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
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Configuration</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="rounded-[18px] h-auto px-4 py-2 text-[12px]">
              Mon code PIN
            </Button>
            <Button className="bg-[#ffb800] hover:bg-[#f0a900] text-[#2d2d2d] rounded-[18px] px-4 py-2 h-auto text-[12px]">
              QR CODE
            </Button>
            <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]">
              SAUVEGARDER
            </Button>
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
            <div className="flex items-center gap-2">
              <Button className="bg-[#ffb800] hover:bg-[#f0a900] text-[#2d2d2d] rounded-[12px] px-3 py-2 h-auto text-[11px]">
                MODIFIER MON CODE PIN
              </Button>
              <button
                type="button"
                className="p-1 rounded hover:bg-white/60"
                onClick={() => setShowBanner(false)}
                aria-label="Fermer"
              >
                <XIcon className="w-4 h-4 text-[#6b7280]" />
              </button>
            </div>
          </div>
        )}

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
                <div>
                  <div className="text-[#2d2d2d] text-[14px] font-semibold">CHOIX DE L’ACTION</div>
                  <div className="text-[#6b7280] text-[12px] mt-1">
                    Définissez l’ordre et les actions à réaliser par vos clients pour maximiser l’engagement.
                  </div>
                </div>
              </div>
              <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]">
                AJOUTER UNE ACTION +
              </Button>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border border-gray-200 rounded-[14px] overflow-hidden bg-white">
                <thead className="bg-gray-50">
                  <tr className="text-[11px] text-[#6b7280]">
                    <th className="px-4 py-3 font-medium">Ordre des actions</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                    <th className="px-4 py-3 font-medium">Cible</th>
                    <th className="px-4 py-3 font-medium text-right"> </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t border-gray-100 text-[12px]">
                      <td className="px-4 py-3 text-[#2d2d2d]">{row.order}</td>
                      <td className="px-4 py-3 text-[#2d2d2d]">
                        <div className="flex items-center gap-2">
                          {row.action === "Avis Google" && (
                            <span className="w-6 h-6 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                              <BrandLogo domain="google.com" alt="Google" className="w-4 h-4" />
                            </span>
                          )}
                          <span>{row.action}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#3d5afe] truncate max-w-[440px]">{row.target}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {row.verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full bg-green-100 text-green-700">
                              <BadgeCheckIcon className="w-4 h-4" />
                              Vérifié
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-gray-100">
                    <td colSpan={4} className="px-4 py-3">
                      <button type="button" className="text-[12px] text-[#3d5afe] inline-flex items-center gap-2">
                        <PlusIcon className="w-4 h-4" />
                        Ajouter une action
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
