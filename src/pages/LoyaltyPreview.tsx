import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { Button, Card, CardTitle, NinaPage, PageHeader, WheelSpinPreview } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { CheckIcon, CopyIcon, DownloadIcon, ExternalLinkIcon, PlayIcon } from "lucide-react";
import { buildQrCodePdf } from "../lib/qrPdf";
import { loadSelectedGameSnapshot, type AdminGameSnapshot } from "../lib/adminGame";
import { loadOrgBusinessConfigsForOrg } from "../lib/orgConfigs";
import QRCode from "qrcode";
import { getGameIdFromStorage, resolvePlayLink } from "../lib/playLink";
import { isDbConfigured, db } from "../lib/dbClient";
import { ensureDefaultOrgForUser } from "../lib/org";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import {
  createCustomerPortalSession,
  DEFAULT_BILLING_SNAPSHOT,
  loadBillingSnapshot,
  resolveBillingAccessState,
} from "../lib/billing";
import { useAuth } from "../hooks/useAuth";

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
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
  const { user, session } = useAuth();
  const [previewSnapshot, setPreviewSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [qrCodeError, setQrCodeError] = useState<string | null>(null);
  const [link, setLink] = useState(() => resolvePlayLink());
  const [billingSnapshot, setBillingSnapshot] = useState(DEFAULT_BILLING_SNAPSHOT);
  const [portalError, setPortalError] = useState("");
  const [isPortalLoading, setIsPortalLoading] = useState(false);

  const accessState = useMemo(
    () => resolveBillingAccessState(billingSnapshot),
    [billingSnapshot],
  );
  const isTrialExpired = accessState.isTrialExpired;
  const hasPortalAccess = Boolean(billingSnapshot.stripeCustomerId);

  useEffect(() => {
    if (!user || !isDbConfigured || !db) return;
    let cancelled = false;
    loadBillingSnapshot(db, user)
      .then((snapshot) => {
        if (cancelled) return;
        setBillingSnapshot(snapshot);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [user]);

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
      if (!isDbConfigured || !db) return;

      const { data } = await db.auth.getUser();
      if (cancelled || !data.user) return;

      const orgId = await ensureDefaultOrgForUser(db, data.user);
      if (cancelled || !orgId) return;

      const gameId = await ensureDefaultGameForOrg(db, orgId);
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

  /**
   * Télécharge le QR code au format PDF (page A5, QR code centré).
   */
  const handleDownloadQrCodePdf = async () => {
    if (!qrCodeDataUrl) return;
    try {
      const blob = await buildQrCodePdf(qrCodeDataUrl);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "qr-code.pdf";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setQrCodeError("Impossible de générer le PDF.");
    }
  };

  // Aperçu téléphone : lecture seule du jeu sélectionné et du nom de l'établissement.
  useEffect(() => {
    if (!isDbConfigured || !db || typeof window === "undefined") return;
    const client = db;
    let cancelled = false;
    loadSelectedGameSnapshot(client, window.localStorage)
      .then(async (snapshot) => {
        if (cancelled || !snapshot) return;
        setPreviewSnapshot(snapshot);
        const configs = await loadOrgBusinessConfigsForOrg(client, snapshot.orgId);
        if (!cancelled) setPlaceName(configs?.name ?? null);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenPortal = useCallback(async () => {
    if (!session?.access_token) {
      setPortalError("Session invalide : reconnectez-vous pour gérer votre abonnement.");
      return;
    }
    if (!hasPortalAccess) {
      setPortalError("Aucune souscription Stripe active. Démarrez un abonnement depuis vos paramètres.");
      return;
    }
    setIsPortalLoading(true);
    setPortalError("");
    try {
      const result = await createCustomerPortalSession(session.access_token, { returnPath: "/loyalty/preview" });
      window.location.assign(result.url);
    } catch (error) {
      setPortalError(error instanceof Error ? error.message : "Impossible d'ouvrir le portail client Stripe.");
    } finally {
      setIsPortalLoading(false);
    }
  }, [hasPortalAccess, session?.access_token]);

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Performance"
        title={t('loyaltyPreview.title')}
        description={t('loyaltyPreview.description')}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col gap-4 lg:col-span-7">
        {isTrialExpired ? (
          <Card {...reveal("bg-nina-tint")} tone="field" role="alert" data-testid="trial-expired-banner">
            <p className="text-[16px] font-bold text-nina-bordeaux">Période d'essai expirée</p>
            <p className="mt-1 text-[14px] leading-relaxed text-nina-muted">
              Vos 7 jours d'essai sont terminés. Pour relancer votre jeu, copier le lien ou télécharger le QR code, souscrivez à un abonnement via le portail Stripe ci-dessous.
            </p>
            {portalError ? <p className="mt-2 text-[14px] font-semibold text-nina-bordeaux">{portalError}</p> : null}
            <Button className="mt-4" onClick={() => void handleOpenPortal()} disabled={isPortalLoading || !hasPortalAccess}>
              <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
              {isPortalLoading ? t('loyaltyPreview.portalOpening') : "Changer d'abonnement via Stripe"}
            </Button>
          </Card>
        ) : (
          <Card {...reveal("flex items-center gap-4 py-6")} tone="bordeaux">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-nina-card text-nina-bordeaux">
              <CheckIcon className="h-5 w-5" strokeWidth={3} />
            </span>
            <div>
              <div className="font-display text-[24px] leading-tight">{t('loyaltyPreview.gameReady')}</div>
              <div className="mt-1 text-[14px] text-nina-tint">{t('loyaltyPreview.shareDesc')}</div>
            </div>
          </Card>
        )}

        <Card {...reveal()}>
          <CardTitle className="mb-4">{t('loyaltyPreview.gameLink')}</CardTitle>
          <div className="flex items-center gap-2 rounded-full bg-nina-field py-1.5 pl-5 pr-1.5">
            <div className="min-w-0 flex-1 truncate font-mono text-[14px] text-nina-ink">{link}</div>
            <Button
              size="sm"
              onClick={handleCopy}
              disabled={isTrialExpired}
              aria-label="Copier le lien du jeu"
              title={isTrialExpired ? "Indisponible pendant l'essai expiré" : "Copier le lien du jeu"}
            >
              {copied ? <CheckIcon className="h-4 w-4" strokeWidth={3} /> : <CopyIcon className="h-4 w-4" strokeWidth={2.5} />}
              {copied ? t('loyaltyPreview.linkCopied') : "Copier"}
            </Button>
          </div>
        </Card>

        <Card {...reveal("flex flex-col items-start gap-6 sm:flex-row sm:items-center")}>
          <div className="grid h-[150px] w-[150px] shrink-0 place-items-center rounded-[22px] bg-white">
            {qrCodeDataUrl ? (
              <img src={qrCodeDataUrl} alt="QR code du jeu" className="h-[128px] w-[128px] object-contain" />
            ) : (
              <div className="h-[120px] w-[120px] rounded-[12px] bg-nina-field" aria-label="QR code en cours de génération" />
            )}
          </div>
          <div>
            <h2 className="font-display text-[22px] font-normal leading-tight">QR code</h2>
            <p className="mt-1 text-[14px] text-nina-muted">{t('loyaltyPreview.downloadQr')}</p>
            {qrCodeError ? <p className="mt-1 text-[14px] font-semibold text-nina-bordeaux">{qrCodeError}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={handleDownloadQrCode}
                disabled={!qrCodeDataUrl || isTrialExpired}
                aria-label="Télécharger le QR code"
                title={isTrialExpired ? "Indisponible pendant l'essai expiré" : "Télécharger le QR code"}
              >
                <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
                PNG
              </Button>
              <Button
                variant="secondary"
                onClick={() => void handleDownloadQrCodePdf()}
                disabled={!qrCodeDataUrl || isTrialExpired}
                aria-label="Télécharger le QR code en PDF"
                title={isTrialExpired ? "Indisponible pendant l'essai expiré" : "Télécharger le QR code en PDF"}
              >
                <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
                PDF
              </Button>
            </div>
          </div>
        </Card>

        </div>

        <Card {...reveal("lg:col-span-5 flex flex-col items-center justify-center gap-5 py-6")} tone="sand">
          <div className="w-[230px] rounded-[38px] bg-nina-ink p-2.5">
            <div className="flex min-h-[420px] flex-col items-center rounded-[30px] bg-nina-field px-4 pb-4 pt-5">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-nina-bordeaux font-display text-[14px] text-nina-card">N</span>
                <span className="font-display text-[16px]">{placeName ?? "Votre établissement"}</span>
              </div>
              <div className="mt-4 text-center font-display text-[18px] leading-tight">Tournez la roue et gagnez</div>
              <div className="mt-3 w-full">
                <WheelSpinPreview snapshot={previewSnapshot} logoDataUrl={previewSnapshot?.branding.logoDataUrl ?? null} size={190} showSpinButton={false} />
              </div>
              <div className="mt-auto flex h-11 w-full items-center justify-center rounded-full bg-nina-bordeaux text-[14px] font-bold text-nina-card">
                Jouer
              </div>
            </div>
          </div>
          <Button
            onClick={() => window.open(link, "_blank", "noopener,noreferrer")}
            disabled={isTrialExpired}
            title={isTrialExpired ? "Indisponible pendant l'essai expiré" : undefined}
            className="h-12 px-7 text-[15px]"
          >
            <PlayIcon className="h-4 w-4" fill="currentColor" strokeWidth={2.5} />
            {t('loyaltyPreview.testGame')}
          </Button>
        </Card>
      </div>
    </NinaPage>
  );
};
