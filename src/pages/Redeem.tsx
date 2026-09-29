import { AlertTriangle, Gift, LoaderCircle, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { useSearchParams } from "react-router-dom";
import { isDbConfigured, db } from "../lib/dbClient";

type RedeemClientInfo = {
  fullName: string | null;
  email: string | null;
  phone: string | null;
};

type RedeemCommon = {
  prizeLabel: string | null;
  businessName: string | null;
  logoDataUrl: string | null;
  client: RedeemClientInfo;
};

type RedeemState =
  | { status: "idle" | "loading" | "validating" }
  | ({ status: "pending" } & RedeemCommon)
  | ({ status: "redeemed"; redeemedAt: string | null } & RedeemCommon)
  | ({ status: "success"; redeemedAt: string } & RedeemCommon)
  | { status: "error"; message: string };

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function safeGetRawItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Construit l'état UI à partir de la réponse `read` (consultation publique sans auth).
 *
 * @param {Record<string, unknown>} data Payload JSON renvoyé par `redeem` en mode `read`.
 * @returns {Exclude<RedeemState, { status: "idle" | "loading" | "validating" | "error" }> | null} État prêt à afficher, ou `null` si payload invalide.
 * @throws {never} Ne lève jamais ; retourne `null` en cas de payload mal formé.
 * @example
 * buildReadState({ status: "pending", prizeLabel: "Boisson", ... });
 */
function buildReadState(
  data: Record<string, unknown>,
): Extract<RedeemState, { status: "pending" | "redeemed" }> | null {
  const status = data.status === "redeemed" ? "redeemed" : "pending";
  const redeemedAt = typeof data.redeemedAt === "string" ? data.redeemedAt : null;
  return {
    status,
    redeemedAt: status === "redeemed" ? redeemedAt : null,
    prizeLabel: safeTrim(data.prizeLabel),
    businessName: safeTrim(data.businessName),
    logoDataUrl: safeTrim(data.logoDataUrl),
    client: parseRedeemClientInfo(data.client),
  };
}

/**
 * Construit l'état UI de succès après une validation effective du QR code.
 *
 * @param {Record<string, unknown>} data Payload JSON renvoyé par `redeem` en mode `validate`.
 * @returns {RedeemState | null} État `success` prêt à afficher, ou `null` si `redeemedAt` manquant.
 * @throws {never} Ne lève jamais ; retourne `null` en cas de payload mal formé.
 * @example
 * buildValidatedState({ redeemedAt: "2026-09-04T20:00:00.000Z", prizeLabel: "Boisson", ... });
 */
function buildValidatedState(
  data: Record<string, unknown>,
): Extract<RedeemState, { status: "success" }> | null {
  if (typeof data.redeemedAt !== "string") return null;
  return {
    status: "success",
    redeemedAt: data.redeemedAt,
    prizeLabel: safeTrim(data.prizeLabel),
    businessName: safeTrim(data.businessName),
    logoDataUrl: safeTrim(data.logoDataUrl),
    client: parseRedeemClientInfo(data.client),
  };
}

/**
 * Normalise les informations client renvoyées par la fonction `redeem`.
 *
 * @param {unknown} value Payload `client` renvoyé par la base MySQL.
 * @returns {RedeemClientInfo} Objet prêt à l'affichage avec valeurs nulles sécurisées.
 * @throws {never} Ne lève pas d'erreur ; retourne des champs `null` si la structure est invalide.
 * @example
 * parseRedeemClientInfo({ fullName: "Alice", email: "alice@demo.test", phone: "0600000000" });
 */
function parseRedeemClientInfo(value: unknown): RedeemClientInfo {
  const payload = isRecord(value) ? value : {};
  return {
    fullName: safeTrim(payload.fullName),
    email: safeTrim(payload.email),
    phone: safeTrim(payload.phone),
  };
}

/**
 * Formate la date de remise pour l'affichage localisé côté interface.
 *
 * @param {string} value Horodatage ISO renvoyé par la validation du QR code.
 * @returns {string | null} Libellé de date/heure lisible en français, ou `null` si la valeur est invalide.
 * @throws {never} Ne propage pas d'erreur ; retourne `null` si le parsing échoue.
 * @example
 * formatRedeemedAt("2026-06-16T10:00:00.000Z");
 */
const formatRedeemedAt = (value: string): string | null => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
};

// Palette bordeaux Nina (alignée sur le dashboard)
const PALETTE = {
  primary: "#791F1D",
  primaryHover: "#5C1614",
  primaryLight: "#FDF2E6",
  background: "#F4E7D7",
  border: "#D9CCC0",
  text: "#000000",
  danger: "#791F1D",
  success: "#791F1D",
} as const;

/**
 * Affiche l'écran public de remise d'un gain à partir d'un token présent dans l'URL.
 *
 * @returns {JSX.Element} Interface claire alignée sur le dashboard Nina, adaptée aux états loading, succès et erreur.
 * @throws {never} Ne propage pas les erreurs de validation ; les convertit en messages d'interface.
 * @example
 * <Redeem />
 */
export const Redeem = (): JSX.Element => {
  const [params] = useSearchParams();
  const token = useMemo(() => params.get("token")?.trim() ?? "", [params]);
  // `view=1` : lien de l'email → on affiche le QR code sans le consommer.
  // Sans `view` : c'est le scan du QR code en caisse → validation immédiate (usage unique).
  const isViewMode = useMemo(() => params.get("view") === "1", [params]);
  const [qrImage, setQrImage] = useState<string | null>(null);
  // Le scan ne doit déclencher qu'une validation, même si l'effet est rejoué (StrictMode, re-render).
  const startedForTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isViewMode || !token || typeof window === "undefined") return;
    const scanUrl = `${window.location.origin}/redeem?token=${encodeURIComponent(token)}`;
    QRCode.toDataURL(scanUrl, { errorCorrectionLevel: "M", margin: 1, width: 360 })
      .then(setQrImage)
      .catch(() => setQrImage(null));
  }, [isViewMode, token]);
  const [state, setState] = useState<RedeemState>({ status: "idle" });
  const formattedRedeemedAt =
    state.status === "success"
      ? formatRedeemedAt(state.redeemedAt)
      : state.status === "redeemed" && state.redeemedAt
        ? formatRedeemedAt(state.redeemedAt)
        : null;
  const businessName =
    state.status === "success" || state.status === "pending" || state.status === "redeemed"
      ? state.businessName ?? "Votre commerce"
      : "Votre commerce";
  const clientName =
    state.status === "success" || state.status === "pending" || state.status === "redeemed"
      ? state.client.fullName ?? "Client non renseigné"
      : null;
  const clientEmail =
    state.status === "success" || state.status === "pending" || state.status === "redeemed"
      ? state.client.email ?? "Email non renseigné"
      : null;
  const clientPhone =
    state.status === "success" || state.status === "pending" || state.status === "redeemed"
      ? state.client.phone ?? "Téléphone non renseigné"
      : null;
  const prizeLabel =
    state.status === "success" || state.status === "pending" || state.status === "redeemed"
      ? state.prizeLabel
      : null;

  const runRedeem = async (action: "read" | "validate") => {
    if (!isDbConfigured || !db) {
      setState({ status: "error", message: "Application non configurée." });
      return;
    }

    // La validation n'exige pas de connexion : le QR code est à usage unique,
    // le premier scan valide le gain et les suivants sont refusés.
    const headers: Record<string, string> = { "Content-Type": "application/json" };

    const invoke = db.functions.invoke("redeem", {
      body: { token, action },
      headers,
    });
    const response = await invoke;
    const { data, error } = response;
    if (error) {
      const context = (error as { context?: { status?: number; text?: () => Promise<string> } })?.context;
      if (context?.status === 409 && typeof context.text === "function") {
        try {
          const body = JSON.parse(await context.text());
          if (isRecord(body) && body.error === "Already redeemed") {
            setState({
              status: "redeemed",
              redeemedAt: typeof body.redeemedAt === "string" ? body.redeemedAt : null,
              prizeLabel: safeTrim(body.prizeLabel),
              businessName: safeTrim(body.businessName),
              logoDataUrl: safeTrim(body.logoDataUrl),
              client: parseRedeemClientInfo(body.client),
            });
            return;
          }
        } catch {
          // on retombe sur le message d'erreur générique
        }
      }
      let detail = error.message || (action === "read" ? "Impossible de lire ce QR code." : "Impossible de valider ce QR code.");
      const responseBody = (error as { context?: Response })?.context;
      if (responseBody && typeof responseBody.text === "function") {
        try {
          const text = await responseBody.text();
          if (text) detail = `${detail} — ${text}`;
        } catch {
          // ignore, on garde detail
        }
      }
      console.error(`[redeem] edge function error (action=${action}):`, detail, { error });
      setState({ status: "error", message: detail });
      return;
    }
    if (!data || !isRecord(data)) {
      setState({ status: "error", message: "Réponse invalide." });
      return;
    }
    if (action === "read") {
      const next = buildReadState(data);
      if (!next) {
        setState({ status: "error", message: "Réponse invalide (read)." });
        return;
      }
      setState(next);
      return;
    }
    // action === "validate"
    if (data.already_redeemed === true && typeof data.redeemedAt === "string") {
      setState({
        status: "redeemed",
        redeemedAt: data.redeemedAt,
        prizeLabel: safeTrim(data.prizeLabel),
        businessName: safeTrim(data.businessName),
        logoDataUrl: safeTrim(data.logoDataUrl),
        client: parseRedeemClientInfo(data.client),
      });
      return;
    }
    const next = buildValidatedState(data);
    if (!next) {
      setState({ status: "error", message: "Réponse invalide (validate)." });
      return;
    }
    setState(next);
  };

  useEffect(() => {
    if (!token) {
      setState({ status: "error", message: "QR code invalide : token manquant." });
      return;
    }
    const runKey = `${isViewMode ? "view" : "scan"}:${token}`;
    if (startedForTokenRef.current === runKey) return;
    startedForTokenRef.current = runKey;
    if (isViewMode) {
      setState({ status: "loading" });
      runRedeem("read").catch((err) => {
        console.error("[redeem] network error:", err);
        setState({ status: "error", message: "Impossible de lire ce QR code." });
      });
      return;
    }
    setState({ status: "validating" });
    runRedeem("validate").catch((err) => {
      console.error("[redeem] validate network error:", err);
      setState({ status: "error", message: "Impossible de valider ce QR code." });
    });
    // runRedeem lit `token` au moment de l'appel ; on le capture dans le tableau de deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isViewMode]);

  const handleValidate = () => {
    setState({ status: "validating" });
    runRedeem("validate").catch((err) => {
      console.error("[redeem] validate network error:", err);
      setState({ status: "error", message: "Impossible de valider ce QR code." });
    });
  };

  const isLoading = state.status === "loading" || state.status === "idle";
  const isError = state.status === "error";
  const isPending = state.status === "pending";
  const isValidating = state.status === "validating";
  const isRedeemed = state.status === "redeemed";
  const isSuccess = state.status === "success";

  const logoDataUrl =
    state.status === "success" || state.status === "pending" || state.status === "redeemed" ? state.logoDataUrl : null;

  // Bandeau d'état : une seule information principale, lisible d'un coup d'œil en caisse.
  const statusView = (() => {
    if (isLoading || isValidating) {
      return {
        icon: <LoaderCircle className="h-7 w-7 animate-spin" />,
        tone: "neutral" as const,
        title: isValidating ? "Validation en cours…" : "Chargement…",
        subtitle: null as string | null,
      };
    }
    if (isSuccess) {
      return { icon: <ShieldCheck className="h-7 w-7" />, tone: "success" as const, title: "Gain validé", subtitle: formattedRedeemedAt ? `Remis le ${formattedRedeemedAt}` : null };
    }
    if (isRedeemed) {
      return {
        icon: <AlertTriangle className="h-7 w-7" />,
        tone: "warning" as const,
        title: "Déjà utilisé",
        subtitle: formattedRedeemedAt ? `Ce gain a été remis le ${formattedRedeemedAt}.` : "Ce gain a déjà été remis.",
      };
    }
    if (isPending) {
      return { icon: <Gift className="h-7 w-7" />, tone: "neutral" as const, title: "Votre gain", subtitle: "Présentez ce QR code en caisse." };
    }
    return {
      icon: <AlertTriangle className="h-7 w-7" />,
      tone: "error" as const,
      title: "QR code invalide",
      subtitle: isError ? (state as { message: string }).message : null,
    };
  })();

  const toneColors = {
    neutral: { bg: "#FDF1E5", fg: PALETTE.primary },
    success: { bg: "#E7F4EA", fg: "#1E6B34" },
    warning: { bg: "#FDECEA", fg: PALETTE.primary },
    error: { bg: "#FDECEA", fg: PALETTE.primary },
  }[statusView.tone];

  const hasDetails = isSuccess || isRedeemed || isPending;

  return (
    <div
      data-testid="redeem-shell"
      className="flex min-h-screen w-full justify-center px-4 py-6 text-black"
      style={{ minHeight: "100dvh", backgroundColor: PALETTE.background }}
    >
      <div className="w-full max-w-md space-y-4">
        {/* En-tête : commerce */}
        <div className="flex items-center gap-3 rounded-[18px] border-2 px-4 py-3" style={{ borderColor: PALETTE.primary, backgroundColor: "#FDF1E5" }}>
          <img
            src={logoDataUrl || "/icons/ninalogo-head.png"}
            alt=""
            className="h-11 w-11 shrink-0 rounded-full border object-contain"
            style={{ borderColor: PALETTE.border, backgroundColor: "#FDF1E5" }}
          />
          <div className="min-w-0">
            <div className="text-[12px]">Commerce</div>
            <div className="truncate text-[17px] font-semibold">{businessName}</div>
          </div>
        </div>

        {/* État principal */}
        <div className="rounded-[18px] border-2 p-5 text-center" style={{ borderColor: PALETTE.primary, backgroundColor: "#FDF1E5" }}>
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
            style={{ backgroundColor: toneColors.bg, color: toneColors.fg }}
          >
            {statusView.icon}
          </div>
          <h1 className="mt-3 text-[26px] font-bold leading-tight" style={{ color: statusView.tone === "success" ? "#1E6B34" : "#000" }}>
            {statusView.title}
          </h1>
          {statusView.subtitle ? <p className="mt-1 text-[14px]">{statusView.subtitle}</p> : null}

          {prizeLabel ? (
            <div className="mt-4 rounded-[14px] px-4 py-3" style={{ backgroundColor: "#F4E7D7" }}>
              <div className="text-[12px]">Gain</div>
              <div className="text-[20px] font-semibold">{prizeLabel}</div>
            </div>
          ) : null}

          {isPending && isViewMode ? (
            <div className="mt-4 flex flex-col items-center gap-2">
              {qrImage ? (
                <img src={qrImage} alt="QR code à présenter en caisse" className="h-56 w-56 rounded-[12px] bg-white p-2" data-testid="redeem-qr" />
              ) : null}
              <p className="text-[12px]">Valable une seule fois, validé dès qu'il est scanné.</p>
            </div>
          ) : null}

          {isError && !isViewMode ? (
            <button
              type="button"
              onClick={handleValidate}
              data-testid="redeem-validate-button"
              className="mt-4 inline-flex items-center justify-center rounded-[14px] px-5 py-3 text-[14px] font-semibold text-white"
              style={{ backgroundColor: PALETTE.primary }}
            >
              Réessayer
            </button>
          ) : null}
        </div>

        {/* Client (compact) */}
        {hasDetails && !isViewMode && (clientName || clientEmail || clientPhone) ? (
          <div className="rounded-[18px] border-2 px-4 py-3" style={{ borderColor: PALETTE.primary, backgroundColor: "#FDF1E5" }}>
            <div className="mb-2 text-[12px]">Client</div>
            <div className="space-y-1.5 text-[14px]">
              <div className="flex items-center gap-2">
                <UserRound className="h-4 w-4 shrink-0" style={{ color: PALETTE.primary }} />
                <span className="truncate">{clientName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0" style={{ color: PALETTE.primary }} />
                <span className="truncate">{clientEmail}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" style={{ color: PALETTE.primary }} />
                <span className="truncate">{clientPhone}</span>
              </div>
            </div>
          </div>
        ) : null}

        <p className="text-center text-[11px]">Nina · Revyu</p>
      </div>
    </div>
  );
};
