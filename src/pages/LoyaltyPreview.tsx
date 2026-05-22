import { useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { CopyIcon, DownloadIcon, LockIcon, XIcon } from "lucide-react";

export const LoyaltyPreview = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [showBanner, setShowBanner] = useState(true);
  const [copied, setCopied] = useState(false);
  const link = "https://play.thegiftsclub.io/?id=f89074b5-f0a1-45d1-8349-5c0141861197";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Aperçu & test</h2>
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
          <CardContent className="p-6 space-y-4">
            <div>
              <div className="text-[#2d2d2d] text-[13px] font-semibold">VOTRE JEU EST PRÊT !</div>
              <div className="text-[#6b7280] text-[12px] mt-1">
                Voici un aperçu en temps réel de votre jeu personnalisé. C’est ce que vos clients verront quand ils scanneront votre flyer ou votre PLV.
              </div>
            </div>

            <div className="border border-[#3d5afe] rounded-[16px] bg-[#f1f4ff] p-4">
              <div className="text-[#2d2d2d] text-[12px] font-medium">
                Cliquez directement sur le lien ci-dessous pour ouvrir le jeu :
              </div>
              <div className="text-[#6b7280] text-[11px] mt-2">Lien du jeu</div>
              <div className="mt-2 flex items-center gap-2 bg-white border border-gray-200 rounded-[12px] px-3 py-2">
                <div className="text-[11px] text-[#2d2d2d] truncate flex-1 font-mono">{link}</div>
                <button type="button" onClick={handleCopy} className="p-1 rounded hover:bg-gray-50" aria-label="Copier">
                  <CopyIcon className="w-4 h-4 text-[#6b7280]" />
                </button>
              </div>
              {copied && <div className="text-[11px] text-green-700 mt-2">Lien copié</div>}
            </div>

            <div className="border border-[#3d5afe] rounded-[16px] bg-[#f1f4ff] p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-[110px] h-[110px] bg-white border border-gray-200 flex items-center justify-center">
                  <div className="w-[88px] h-[88px] bg-[linear-gradient(90deg,#000_0_10%,transparent_10_20%,#000_20_30%,transparent_30_40%,#000_40_50%,transparent_50_60%,#000_60_70%,transparent_70_80%,#000_80_90%,transparent_90_100%)] opacity-40" />
                </div>
                <div>
                  <div className="text-[12px] font-medium text-[#2d2d2d]">Vous pouvez télécharger votre QR Code ici</div>
                </div>
              </div>
              <button type="button" className="p-2 rounded hover:bg-white/60" aria-label="Télécharger">
                <DownloadIcon className="w-5 h-5 text-[#3d5afe]" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 pt-2">
              <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[14px] px-10 py-3 h-auto w-full max-w-[420px]">
                Tester mon jeu
              </Button>
              <Button variant="ghost" className="rounded-[14px] h-auto px-6 py-2 text-[12px] text-[#6b7280]">
                Retour
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
