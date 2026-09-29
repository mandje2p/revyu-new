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

  return (
    <div
      data-testid="redeem-shell"
      className="min-h-screen w-full p-4 text-black sm:p-6"
      style={{
        minHeight: "100dvh",
        backgroundColor: PALETTE.background,
        paddingTop: "calc(env(safe-area-inset-top) + 1rem)",
        paddingRight: "calc(env(safe-area-inset-right) + 1rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)",
        paddingLeft: "calc(env(safe-area-inset-left) + 1rem)",
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-6xl">
        <div
          className="relative flex h-full w-full flex-col overflow-hidden rounded-[32px] border-2 bg-white"
          style={{ borderColor: PALETTE.primary }}
        >
          <div
            className="relative flex items-center justify-between gap-4 border-b-2 px-6 py-5 sm:px-8"
            style={{ borderColor: PALETTE.primary, backgroundColor: PALETTE.primaryLight }}
          >
            <div>
              <div
                className="inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-[12px] font-bold uppercase tracking-[0.24em]"
                style={{ borderColor: PALETTE.primary, color: PALETTE.primary, backgroundColor: "#FFFFFF" }}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PALETTE.primary }} />
                Validation sécurisée
              </div>
              <p className="mt-3 text-[13px] font-semibold uppercase tracking-[0.2em] text-black">
                Expérience de remise
              </p>
            </div>

            {state.status === "success" || state.status === "pending" || state.status === "redeemed" ? (
              <div
                className="flex items-center gap-3 rounded-[24px] border-2 bg-white px-4 py-3"
                style={{ borderColor: PALETTE.primary }}
              >
                {state.logoDataUrl ? (
                  <img
                    src={state.logoDataUrl}
                    alt={`Logo ${businessName}`}
                    className="h-12 w-12 rounded-[16px] border-2 bg-white object-contain p-2"
                    style={{ borderColor: PALETTE.border }}
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-[16px] border-2 text-[18px] font-semibold text-black"
                    style={{ borderColor: PALETTE.primary, backgroundColor: PALETTE.primaryLight }}
                  >
                    {businessName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="text-right">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-black">Commerce</p>
                  <p className="mt-1 text-[16px] font-semibold text-black">{businessName}</p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative grid min-h-0 flex-1 gap-6 px-6 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1.05fr_0.95fr]">
            <section className="flex min-h-0 flex-col justify-center">
              <h1 className="max-w-xl text-[30px] font-semibold leading-[1.05] text-black sm:text-[42px]">
                {isLoading && "Validation sécurisée de votre QR code"}
                {isError && "Remise impossible"}
                {isPending && "Gain prêt à être remis"}
                {isValidating && "Validation en cours…"}
                {isRedeemed && "Gain déjà remis"}
                {isSuccess && "Gain remis avec succès"}
              </h1>

              <p className="mt-4 max-w-xl text-[15px] leading-7 text-black sm:text-[16px]">
                {isLoading && "Nous vérifions le token et préparons les informations de remise du client ainsi que du commerce."}
                {isError && "Le QR code n'a pas pu être validé. Vérifiez le lien reçu par email ou demandez une nouvelle émission si besoin."}
                {isPending && "Vérifiez l'identité du client puis confirmez la remise pour valider définitivement ce gain."}
                {isValidating && "Confirmation de la remise en cours, ne fermez pas cette page."}
                {isRedeemed && formattedRedeemedAt && `Ce gain a déjà été remis le ${formattedRedeemedAt}.`}
                {isRedeemed && !formattedRedeemedAt && "Ce gain a déjà été remis."}
                {isSuccess && "La remise est confirmée. Vous pouvez identifier immédiatement le client et le lot sans changer de vue."}
              </p>

              <div
                className="mt-8 rounded-[28px] border-2 bg-white p-5 sm:p-6"
                style={{ borderColor: PALETTE.primary }}
              >
                <div className="text-[12px] font-semibold uppercase tracking-[0.2em] text-black">Lot concerné</div>
                <div className="mt-4 flex items-start gap-4">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px]"
                    style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                  >
                    <Gift className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-[24px] font-semibold leading-tight text-black">
                      {prizeLabel ?? "Validation du gain en cours"}
                    </p>
                    <p className="mt-2 text-[14px] leading-6 text-black">
                      {isSuccess && formattedRedeemedAt
                        ? `Confirmé le ${formattedRedeemedAt}.`
                        : isSuccess
                          ? "La validation a bien été enregistrée."
                          : isRedeemed && formattedRedeemedAt
                            ? `Remis le ${formattedRedeemedAt}.`
                            : isPending
                              ? "Le lot apparaît ici et reste disponible tant que la remise n'est pas confirmée."
                              : "Le lot et les détails associés apparaissent dès que la vérification est terminée."}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section aria-live="polite" className="flex min-h-0">
              <div
                className="flex h-full w-full flex-col rounded-[28px] border-2 bg-white p-6 sm:p-8"
                style={{ borderColor: PALETTE.primary }}
              >
                {isLoading ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                        style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                      >
                        <LoaderCircle className="h-8 w-8 animate-spin" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-black">
                          Validation en cours…
                        </p>
                        <h2 className="mt-2 text-[24px] font-semibold text-black">Analyse du token</h2>
                      </div>
                    </div>

                    <div
                      className="mt-8 rounded-[24px] border-2 bg-white p-5"
                      style={{ borderColor: PALETTE.border }}
                    >
                      <div
                        className="h-2 overflow-hidden rounded-full"
                        style={{ backgroundColor: PALETTE.border }}
                      >
                        <div
                          className="h-full w-2/3 animate-pulse rounded-full"
                          style={{ backgroundColor: PALETTE.primary }}
                        />
                      </div>
                      <p className="mt-4 text-[14px] leading-6 text-black">
                        Veuillez patienter pendant la vérification du QR code et la préparation des informations client.
                      </p>
                    </div>
                  </div>
                ) : null}

                {isError ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                        style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                      >
                        <AlertTriangle className="h-8 w-8" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-black">
                          Contrôle refusé
                        </p>
                        <h2 className="mt-2 text-[24px] font-semibold text-black">Remise impossible</h2>
                      </div>
                    </div>

                    <div
                      className="mt-8 rounded-[24px] border-2 bg-white p-5"
                      style={{ borderColor: PALETTE.primary }}
                    >
                      <div
                        className="text-[12px] font-semibold uppercase tracking-[0.18em]"
                        style={{ color: PALETTE.primary }}
                      >
                        Détail
                      </div>
                      <p className="mt-3 text-[15px] leading-7 text-black">{state.message}</p>
                    </div>

                    <div
                      className="mt-5 rounded-[24px] border-2 bg-white p-5 text-[14px] leading-7 text-black"
                      style={{ borderColor: PALETTE.border }}
                    >
                      Si le problème persiste, ouvrez à nouveau le lien reçu dans l'email de gain ou contactez le commerce pour régénérer le QR code.
                    </div>
                  </div>
                ) : null}

                {isPending ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                        style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                      >
                        <ShieldCheck className="h-8 w-8" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-black">
                          Prêt à valider
                        </p>
                        <h2 className="mt-2 text-[24px] font-semibold text-black">Identité à confirmer</h2>
                      </div>
                    </div>

                    <div className="mt-8 grid gap-3">
                      <div
                        className="rounded-[24px] border-2 bg-white p-5"
                        style={{ borderColor: PALETTE.primary }}
                      >
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-black">Client</div>
                        <div className="mt-4 grid gap-3">
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <UserRound className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientName}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <Mail className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientEmail}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <Phone className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientPhone}</span>
                          </div>
                        </div>
                      </div>

                      {isViewMode ? (
                        <div className="flex flex-col items-center gap-3 rounded-[20px] border border-black/10 bg-white p-5 text-center">
                          {qrImage ? (
                            <img src={qrImage} alt="QR code à présenter en caisse" className="h-56 w-56" data-testid="redeem-qr" />
                          ) : null}
                          <p className="text-[14px] font-semibold text-black">Présentez ce QR code en caisse.</p>
                          <p className="text-[12px] leading-5 text-black/70">
                            Il sera validé dès qu'il sera scanné et ne pourra être utilisé qu'une seule fois.
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleValidate}
                          disabled={isValidating}
                          data-testid="redeem-validate-button"
                          className="mt-2 inline-flex items-center justify-center gap-2 rounded-[20px] border-2 px-5 py-4 text-[15px] font-semibold uppercase tracking-[0.16em] text-white transition-colors"
                          style={{
                            backgroundColor: PALETTE.primary,
                            borderColor: PALETTE.primary,
                            opacity: isValidating ? 0.6 : 1,
                          }}
                        >
                          <ShieldCheck className="h-5 w-5" />
                          Valider la remise
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}

                {isValidating ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                        style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                      >
                        <LoaderCircle className="h-8 w-8 animate-spin" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-black">
                          Validation en cours…
                        </p>
                        <h2 className="mt-2 text-[24px] font-semibold text-black">Confirmation serveur</h2>
                      </div>
                    </div>

                    <div
                      className="mt-8 rounded-[24px] border-2 bg-white p-5"
                      style={{ borderColor: PALETTE.border }}
                    >
                      <p className="text-[14px] leading-6 text-black">
                        Ne fermez pas cette page tant que la confirmation du serveur n'est pas reçue.
                      </p>
                    </div>
                  </div>
                ) : null}

                {isRedeemed ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                        style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                      >
                        <ShieldCheck className="h-8 w-8" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-black">
                          Déjà consommé
                        </p>
                        <h2 className="mt-2 text-[24px] font-semibold text-black">Gain déjà remis</h2>
                      </div>
                    </div>

                    <div className="mt-8 grid gap-3">
                      <div
                        className="rounded-[24px] border-2 bg-white p-5"
                        style={{ borderColor: PALETTE.primary }}
                      >
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-black">Client</div>
                        <div className="mt-4 grid gap-3">
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <UserRound className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientName}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <Mail className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientEmail}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <Phone className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientPhone}</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="rounded-[24px] border-2 bg-white p-5"
                        style={{ borderColor: PALETTE.primary }}
                      >
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-black">Statut</div>
                        <p className="mt-3 text-[15px] font-medium text-black">
                          {formattedRedeemedAt ? `Remis le ${formattedRedeemedAt}.` : "Remise déjà enregistrée."}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {state.status === "success" ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                        style={{ backgroundColor: PALETTE.primaryLight, color: PALETTE.primary }}
                      >
                        <ShieldCheck className="h-8 w-8" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-black">
                          Remise confirmée
                        </p>
                        <h2 className="mt-2 text-[24px] font-semibold text-black">Gain remis</h2>
                      </div>
                    </div>

                    <div className="mt-8 grid gap-3">
                      <div
                        className="rounded-[24px] border-2 bg-white p-5"
                        style={{ borderColor: PALETTE.primary }}
                      >
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-black">Client</div>
                        <div className="mt-4 grid gap-3">
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <UserRound className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientName}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <Mail className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientEmail}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-black">
                            <Phone className="h-4 w-4" style={{ color: PALETTE.primary }} />
                            <span>{clientPhone}</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="rounded-[24px] border-2 bg-white p-5"
                        style={{ borderColor: PALETTE.primary }}
                      >
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-black">Statut</div>
                        <p className="mt-3 text-[15px] font-medium text-black">
                          Usage consommé et remise enregistrée
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          <footer
            className="relative border-t-2 px-6 py-4 text-center text-[13px] text-black sm:px-8"
            style={{ borderColor: PALETTE.primary }}
          >
            Powered by Revyu © 2026
          </footer>
        </div>
      </div>
    </div>
  );
};
