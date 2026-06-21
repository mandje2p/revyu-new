import { useEffect, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { CopyIcon, DownloadIcon } from "lucide-react";
import QRCode from "qrcode";
import { getGameIdFromStorage, resolvePlayLink } from "../lib/playLink";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { ensureDefaultOrgForUser } from "../lib/org";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";

/**
 * Page "Aperçu & test" du module fidélité : génération du lien de jeu, QR code et actions de partage.
 *
 * @returns {JSX.Element} L'interface d'aperçu avec lien et QR code téléchargeable.
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @throws {Error} Si `window` n'est pas disponible (rendu SSR) et qu'une action utilisateur tente d'ouvrir/copier.
 * @example
 * <Route path="/loyalty/preview" element={<LoyaltyPreview />} />
 */
export const LoyaltyPreview = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [copied, setCopied] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [qrCodeError, setQrCodeError] = useState<string | null>(null);
  const [link, setLink] = useState(() => resolvePlayLink());

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const intervalMs = 200;
    const maxAttempts = 25;

    const refreshLink = () => {
      if (cancelled) return;
      setLink(resolvePlayLink());
    };

    const hydrateGameId = async () => {
      if (typeof window === "undefined") return;
      if (getGameIdFromStorage(window.localStorage)) {
        refreshLink();
        return;
      }
      if (!isSupabaseConfigured || !supabase) return;

      const { data } = await supabase.auth.getUser();
      if (cancelled || !data.user) return;

      const orgId = await ensureDefaultOrgForUser(supabase, data.user);
      if (cancelled || !orgId) return;

      const gameId = await ensureDefaultGameForOrg(supabase, orgId);
      if (cancelled || !gameId) return;

      seedGamesStorage(window.localStorage, gameId);
      refreshLink();
    };

    refreshLink();
    hydrateGameId().catch(() => null);

    const intervalId = window.setInterval(() => {
      if (cancelled) return;
      attempts += 1;

      const gameId = getGameIdFromStorage(window.localStorage);
      if (gameId) {
        setLink(resolvePlayLink());
        window.clearInterval(intervalId);
        return;
      }

      if (attempts >= maxAttempts) {
        window.clearInterval(intervalId);
      }
    }, intervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setQrCodeError(null);
    setQrCodeDataUrl(null);

    QRCode.toDataURL(link, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 220,
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (cancelled) return;
        setQrCodeDataUrl(dataUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setQrCodeError("Impossible de générer le QR code.");
      });

    return () => {
      cancelled = true;
    };
  }, [link]);

  /**
   * Copie le lien du jeu dans le presse-papiers et affiche un indicateur temporaire.
   *
   * @returns {Promise<void>} Promesse résolue après la mise à jour des états.
   * @throws {DOMException} Peut être levée par `navigator.clipboard.writeText` (permission refusée, contexte non sécurisé).
   * @example
   * await handleCopy();
   */
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  /**
   * Télécharge le QR code généré sous forme de fichier PNG (via un `<a download>`).
   *
   * @returns {void}
   * @throws {Error} Si le DOM n'est pas disponible (rendu SSR) ou si la création d'élément échoue.
   * @example
   * handleDownloadQrCode();
   */
  const handleDownloadQrCode = () => {
    if (!qrCodeDataUrl) return;
    const anchor = document.createElement("a");
    anchor.href = qrCodeDataUrl;
    anchor.download = "qr-code.png";
    anchor.click();
  };

  return (
    <PremiumPage gradient={currentTheme.colors.backgroundGradient}>
      <PremiumHero
        eyebrow="Fidélité premium"
        title="Aperçu & test"
        description="Partagez votre lien de jeu, téléchargez le QR code et vérifiez l'expérience finale dans le même langage visuel que l'onboarding premium."
        badge={copied ? "Lien copié" : "Prêt à diffuser"}
      />

      <div className="rounded-[28px] border border-white/60 bg-white/50 p-4 shadow-[0_24px_80px_rgba(77,46,129,0.08)] backdrop-blur-sm sm:p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Aperçu & test</h2>
          </div>
        </div>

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
                  {qrCodeDataUrl ? (
                    <img src={qrCodeDataUrl} alt="QR code du jeu" className="w-[96px] h-[96px] object-contain" />
                  ) : (
                    <div className="w-[88px] h-[88px] bg-gray-100 rounded" aria-label="QR code en cours de génération" />
                  )}
                </div>
                <div>
                  <div className="text-[12px] font-medium text-[#2d2d2d]">Vous pouvez télécharger votre QR Code ici</div>
                  {qrCodeError ? <div className="text-[11px] text-red-600 mt-1">{qrCodeError}</div> : null}
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadQrCode}
                disabled={!qrCodeDataUrl}
                className="p-2 rounded hover:bg-white/60 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Télécharger"
              >
                <DownloadIcon className="w-5 h-5 text-[#3d5afe]" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 pt-2">
              <Button
                onClick={() => window.open(link, "_blank", "noopener,noreferrer")}
                className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[14px] px-10 py-3 h-auto w-full max-w-[420px]"
              >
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
    </PremiumPage>
  );
};
