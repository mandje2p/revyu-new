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
        icon: <LoaderCircle className="h-7 w-7 animate-spin" strokeWidth={2.5} />,
        tone: "neutral" as const,
        title: isValidating ? "Validation en cours…" : "Chargement…",
        subtitle: null as string | null,
      };
    }
    if (isSuccess) {
      return { icon: <ShieldCheck className="h-7 w-7" strokeWidth={2.5} />, tone: "success" as const, title: "Gain validé", subtitle: formattedRedeemedAt ? `Remis le ${formattedRedeemedAt}` : null };
    }
    if (isRedeemed) {
      return {
        icon: <AlertTriangle className="h-7 w-7" strokeWidth={2.5} />,
        tone: "warning" as const,
        title: "Déjà utilisé",
        subtitle: formattedRedeemedAt ? `Ce gain a été remis le ${formattedRedeemedAt}.` : "Ce gain a déjà été remis.",
      };
    }
    if (isPending) {
      return { icon: <Gift className="h-7 w-7" strokeWidth={2.5} />, tone: "neutral" as const, title: "Votre gain", subtitle: "Présentez ce QR code en caisse." };
    }
    return {
      icon: <AlertTriangle className="h-7 w-7" strokeWidth={2.5} />,
      tone: "error" as const,
      title: "QR code invalide",
      subtitle: isError ? (state as { message: string }).message : null,
    };
  })();

  // Pastille d'état aux couleurs Nina : sauge = validé, bordeaux = attention / erreur.
  const toneClasses = {
    neutral: "bg-nina-bg text-nina-bordeaux",
    success: "bg-nina-sage-bg text-nina-sage-ink",
    warning: "bg-nina-tint text-nina-bordeaux",
    error: "bg-nina-tint text-nina-bordeaux",
  }[statusView.tone];

  const hasDetails = isSuccess || isRedeemed || isPending;

  return (
    <div
      data-testid="redeem-shell"
      className="nina-scope flex min-h-screen w-full justify-center bg-nina-bg px-4 py-6 font-figtree text-nina-ink sm:py-10"
      style={{ minHeight: "100dvh" }}
    >
      <div className="nina-reveal w-full max-w-md space-y-3">
        {/* En-tête : commerce */}
        <div className="flex items-center gap-3 rounded-full bg-nina-card py-2.5 pl-2.5 pr-5">
          <img
            src={logoDataUrl || "/icons/ninalogo-head.png"}
            alt=""
            className="h-12 w-12 shrink-0 rounded-full bg-nina-bg object-contain p-1"
          />
          <div className="min-w-0">
            <div className="text-[12px] font-bold text-nina-bordeaux">Commerce</div>
            <div className="truncate font-display text-[20px] leading-tight">{businessName}</div>
          </div>
        </div>

        {/* État principal */}
        <div className="rounded-[32px] bg-nina-card p-6 text-center sm:p-8">
          <div key={statusView.tone + statusView.title} className={`redeem-badge mx-auto flex h-16 w-16 items-center justify-center rounded-full ${toneClasses}`}>
            {statusView.icon}
          </div>
          <h1 className={`mt-4 font-display text-[34px] font-normal leading-[1.05] ${statusView.tone === "success" ? "text-nina-sage-ink" : "text-nina-ink"}`}>
            {statusView.title}
          </h1>
          {statusView.subtitle ? <p className="mx-auto mt-2 max-w-[320px] text-[15px] leading-[1.5] text-nina-brown">{statusView.subtitle}</p> : null}

          {prizeLabel ? (
            <div className="mt-5 rounded-[24px] bg-nina-bordeaux px-5 py-4 text-nina-card">
              <div className="text-[13px] font-bold text-nina-tint">Gain</div>
              <div className="mt-0.5 font-display text-[26px] leading-tight">{prizeLabel}</div>
            </div>
          ) : null}

          {isPending && isViewMode ? (
            <div className="mt-5 flex flex-col items-center gap-3 rounded-[24px] bg-nina-bg p-5">
              {qrImage ? (
                <img src={qrImage} alt="QR code à présenter en caisse" className="h-56 w-56 rounded-[20px] bg-white p-3" data-testid="redeem-qr" />
              ) : (
                <div className="grid h-56 w-56 place-items-center rounded-[20px] bg-white">
                  <LoaderCircle className="h-7 w-7 animate-spin text-nina-bordeaux" />
                </div>
              )}
              <p className="m-0 text-[13px] font-semibold text-nina-muted">Valable une seule fois, validé dès qu'il est scanné.</p>
            </div>
          ) : null}

          {isError && !isViewMode ? (
            <button
              type="button"
              onClick={handleValidate}
              data-testid="redeem-validate-button"
              className="mt-5 inline-flex h-12 items-center justify-center rounded-full bg-nina-bordeaux px-7 text-[15px] font-bold text-nina-card transition-colors hover:bg-nina-bordeaux-hover"
            >
              Réessayer
            </button>
          ) : null}
        </div>

        {/* Client (compact) */}
        {hasDetails && !isViewMode && (clientName || clientEmail || clientPhone) ? (
          <div className="rounded-[28px] bg-nina-card p-5">
            <div className="mb-3 text-[13px] font-bold text-nina-bordeaux">Client</div>
            <div className="space-y-2 text-[14px] font-semibold">
              {[
                { Icon: UserRound, value: clientName },
                { Icon: Mail, value: clientEmail },
                { Icon: Phone, value: clientPhone },
              ].map(({ Icon, value }, index) => (
                <div key={index} className="flex items-center gap-3 rounded-full bg-nina-bg px-4 py-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-nina-bordeaux" strokeWidth={2.5} />
                  <span className="truncate">{value}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-center gap-2 pt-2 text-[12px] font-semibold text-nina-muted">
          <img src="/landing/nina-head.png" alt="" className="h-5 w-auto" />
          Propulsé par Nina
        </div>
      </div>
    </div>
  );
};
