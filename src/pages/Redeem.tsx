import { AlertTriangle, Gift, LoaderCircle, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type RedeemClientInfo = {
  fullName: string | null;
  email: string | null;
  phone: string | null;
};

type RedeemState =
  | { status: "idle" | "loading" }
  | {
      status: "success";
      prizeLabel: string | null;
      redeemedAt: string;
      businessName: string | null;
      logoDataUrl: string | null;
      client: RedeemClientInfo;
    }
  | { status: "error"; message: string };

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Normalise les informations client renvoyées par la fonction `redeem`.
 *
 * @param {unknown} value Payload `client` renvoyé par Supabase.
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
 * @returns {JSX.Element} Interface premium alignée avec l'email QR, adaptée aux états loading, succès et erreur.
 * @throws {never} Ne propage pas les erreurs de validation ; les convertit en messages d'interface.
 * @example
 * <Redeem />
 */
export const Redeem = (): JSX.Element => {
  const [params] = useSearchParams();
  const token = useMemo(() => params.get("token")?.trim() ?? "", [params]);
  const [state, setState] = useState<RedeemState>({ status: "idle" });
  const formattedRedeemedAt = state.status === "success" ? formatRedeemedAt(state.redeemedAt) : null;
  const businessName = state.status === "success" ? state.businessName ?? "Votre commerce" : "Votre commerce";
  const clientName = state.status === "success" ? state.client.fullName ?? "Client non renseigné" : null;
  const clientEmail = state.status === "success" ? state.client.email ?? "Email non renseigné" : null;
  const clientPhone = state.status === "success" ? state.client.phone ?? "Téléphone non renseigné" : null;

  useEffect(() => {
    if (!token) {
      setState({ status: "error", message: "QR code invalide : token manquant." });
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setState({ status: "error", message: "Application non configurée (Supabase)." });
      return;
    }

    setState({ status: "loading" });
    supabase.functions
      .invoke("redeem", { body: { token } })
      .then(({ data, error }) => {
        if (error) {
          const message = error.message || "Impossible de valider ce QR code.";
          setState({ status: "error", message });
          return;
        }
        if (!data || data.ok !== true || typeof data.redeemedAt !== "string") {
          setState({ status: "error", message: "Réponse invalide." });
          return;
        }
        setState({
          status: "success",
          prizeLabel: typeof data.prizeLabel === "string" ? data.prizeLabel : null,
          redeemedAt: data.redeemedAt,
          businessName: safeTrim(data.businessName),
          logoDataUrl: safeTrim(data.logoDataUrl),
          client: parseRedeemClientInfo(data.client),
        });
      })
      .catch(() => {
        setState({ status: "error", message: "Impossible de valider ce QR code." });
      });
  }, [token]);

  const isLoading = state.status === "loading" || state.status === "idle";
  const isError = state.status === "error";

  return (
    <div
      data-testid="redeem-shell"
      className="min-h-screen overflow-hidden bg-[#0b0b0d] p-4 text-white sm:p-6"
      style={{
        minHeight: "100dvh",
        paddingTop: "calc(env(safe-area-inset-top) + 1rem)",
        paddingRight: "calc(env(safe-area-inset-right) + 1rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)",
        paddingLeft: "calc(env(safe-area-inset-left) + 1rem)",
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-6xl">
        <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,#141418_0%,#0f0f12_100%)] shadow-[0_22px_60px_rgba(0,0,0,0.35)]">
          <div className="pointer-events-none absolute -left-24 top-12 h-56 w-56 rounded-full bg-[#ffc44f]/15 blur-3xl" />
          <div className="pointer-events-none absolute right-[-4rem] top-[-2rem] h-72 w-72 rounded-full bg-[#8ab4ff]/10 blur-3xl" />

          <div className="relative flex items-center justify-between gap-4 border-b border-white/10 px-6 py-5 sm:px-8">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#ffc44f]/20 bg-[#ffc44f]/10 px-4 py-2 text-[12px] font-bold uppercase tracking-[0.24em] text-[#ffc44f]">
                <span className="h-2 w-2 rounded-full bg-[#ffc44f]" />
                Validation sécurisée
              </div>
              <p className="mt-3 text-[13px] uppercase tracking-[0.2em] text-[#9ca3af]">Expérience de remise</p>
            </div>

            {state.status === "success" ? (
              <div className="flex items-center gap-3 rounded-[24px] border border-white/10 bg-white/5 px-4 py-3">
                {state.logoDataUrl ? (
                  <img
                    src={state.logoDataUrl}
                    alt={`Logo ${businessName}`}
                    className="h-12 w-12 rounded-[16px] border border-white/10 bg-white object-contain p-2"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-[16px] border border-white/10 bg-white/10 text-[18px] font-semibold text-white">
                    {businessName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="text-right">
                  <p className="text-[12px] uppercase tracking-[0.18em] text-[#9ca3af]">Commerce</p>
                  <p className="mt-1 text-[16px] font-semibold text-white">{businessName}</p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative grid min-h-0 flex-1 gap-6 px-6 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1.05fr_0.95fr]">
            <section className="flex min-h-0 flex-col justify-center">
              <h1 className="max-w-xl text-[30px] font-semibold leading-[1.05] text-white sm:text-[42px]">
                {isLoading && "Validation sécurisée de votre QR code"}
                {isError && "Remise impossible"}
                {state.status === "success" && "Gain remis avec succès"}
              </h1>

              <p className="mt-4 max-w-xl text-[15px] leading-7 text-[#d1d5db] sm:text-[16px]">
                {isLoading && "Nous vérifions le token et préparons les informations de remise du client ainsi que du commerce."}
                {isError && "Le QR code n'a pas pu être validé. Vérifiez le lien reçu par email ou demandez une nouvelle émission si besoin."}
                {state.status === "success" &&
                  "La remise est confirmée. Vous pouvez identifier immédiatement le client et le lot sans changer de vue."}
              </p>

              <div className="mt-8 rounded-[28px] border border-white/10 bg-white/[0.04] p-5 sm:p-6">
                <div className="text-[12px] font-semibold uppercase tracking-[0.2em] text-[#9ca3af]">Lot concerné</div>
                <div className="mt-4 flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-[#ffc44f]/12 text-[#ffc44f]">
                    <Gift className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-[24px] font-semibold leading-tight text-white">
                      {state.status === "success" && state.prizeLabel ? state.prizeLabel : "Validation du gain en cours"}
                    </p>
                    <p className="mt-2 text-[14px] leading-6 text-[#d1d5db]">
                      {state.status === "success"
                        ? formattedRedeemedAt
                          ? `Confirmé le ${formattedRedeemedAt}.`
                          : "La validation a bien été enregistrée."
                        : "Le lot et les détails associés apparaissent dès que la vérification est terminée."}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section aria-live="polite" className="flex min-h-0">
              <div className="flex h-full w-full flex-col rounded-[28px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm sm:p-8">
                {isLoading ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#ffc44f]/12 text-[#ffc44f]">
                        <LoaderCircle className="h-8 w-8 animate-spin" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[#9ca3af]">Validation en cours…</p>
                        <h2 className="mt-2 text-[24px] font-semibold text-white">Analyse du token</h2>
                      </div>
                    </div>

                    <div className="mt-8 rounded-[24px] border border-white/10 bg-[#111318] p-5">
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-2/3 animate-pulse rounded-full bg-[#ffc44f]" />
                      </div>
                      <p className="mt-4 text-[14px] leading-6 text-[#d1d5db]">
                        Veuillez patienter pendant la vérification du QR code et la préparation des informations client.
                      </p>
                    </div>
                  </div>
                ) : null}

                {isError ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#ff8b8b]/12 text-[#ff8b8b]">
                        <AlertTriangle className="h-8 w-8" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[#9ca3af]">Contrôle refusé</p>
                        <h2 className="mt-2 text-[24px] font-semibold text-white">Remise impossible</h2>
                      </div>
                    </div>

                    <div className="mt-8 rounded-[24px] border border-[#ffc44f]/18 bg-[#ffc44f]/8 p-5">
                      <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#ffc44f]">Détail</div>
                      <p className="mt-3 text-[15px] leading-7 text-[#f3f4f6]">{state.message}</p>
                    </div>

                    <div className="mt-5 rounded-[24px] border border-white/10 bg-[#111318] p-5 text-[14px] leading-7 text-[#d1d5db]">
                      Si le problème persiste, ouvrez à nouveau le lien reçu dans l'email de gain ou contactez le commerce pour régénérer le QR code.
                    </div>
                  </div>
                ) : null}

                {state.status === "success" ? (
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#22c55e]/12 text-[#4ade80]">
                        <ShieldCheck className="h-8 w-8" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[#9ca3af]">Remise confirmée</p>
                        <h2 className="mt-2 text-[24px] font-semibold text-white">Gain remis</h2>
                      </div>
                    </div>

                    <div className="mt-8 grid gap-3">
                      <div className="rounded-[24px] border border-white/10 bg-[#111318] p-5">
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Client</div>
                        <div className="mt-4 grid gap-3">
                          <div className="flex items-center gap-3 text-[15px] text-white">
                            <UserRound className="h-4 w-4 text-[#ffc44f]" />
                            <span>{clientName}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-white">
                            <Mail className="h-4 w-4 text-[#ffc44f]" />
                            <span>{clientEmail}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[15px] text-white">
                            <Phone className="h-4 w-4 text-[#ffc44f]" />
                            <span>{clientPhone}</span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-[24px] border border-white/10 bg-[#111318] p-5">
                        <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Statut</div>
                        <p className="mt-3 text-[15px] font-medium text-white">Usage consommé et remise enregistrée</p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          <footer className="relative border-t border-white/10 px-6 py-4 text-center text-[13px] text-[#9ca3af] sm:px-8">
            Powered by Revyu © 2026
          </footer>
        </div>
      </div>
    </div>
  );
};
