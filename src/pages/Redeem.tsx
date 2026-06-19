import { AlertTriangle, Gift, LoaderCircle, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type RedeemState =
  | { status: "idle" | "loading" }
  | { status: "success"; prizeLabel: string | null; redeemedAt: string }
  | { status: "error"; message: string };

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
        });
      })
      .catch(() => {
        setState({ status: "error", message: "Impossible de valider ce QR code." });
      });
  }, [token]);

  const isLoading = state.status === "loading" || state.status === "idle";
  const isError = state.status === "error";

  return (
    <div className="min-h-screen overflow-hidden bg-[#0b0b0d] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center justify-center">
        <div className="relative w-full overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,#141418_0%,#0f0f12_100%)] shadow-[0_22px_60px_rgba(0,0,0,0.35)]">
          <div className="pointer-events-none absolute -left-24 top-12 h-56 w-56 rounded-full bg-[#ffc44f]/15 blur-3xl" />
          <div className="pointer-events-none absolute right-[-4rem] top-[-2rem] h-72 w-72 rounded-full bg-[#8ab4ff]/10 blur-3xl" />
          <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:p-10">
            <section className="flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#ffc44f]/20 bg-[#ffc44f]/10 px-4 py-2 text-[12px] font-bold uppercase tracking-[0.24em] text-[#ffc44f]">
                  <span className="h-2 w-2 rounded-full bg-[#ffc44f]" />
                  Expérience premium
                </div>
                <h1 className="mt-6 max-w-xl text-[30px] font-semibold leading-[1.1] text-white sm:text-[42px]">
                  {isLoading && "Validation sécurisée de votre QR code"}
                  {isError && "Remise impossible"}
                  {state.status === "success" && "Gain remis avec succès"}
                </h1>
                <p className="mt-4 max-w-xl text-[15px] leading-7 text-[#d1d5db] sm:text-[16px]">
                  {isLoading && "Nous vérifions votre jeton de remise pour confirmer le lot associé, sans modifier le parcours de validation existant."}
                  {isError && "Le QR code n'a pas pu être validé. Vérifiez le lien reçu par email ou demandez une nouvelle émission si besoin."}
                  {state.status === "success" && "La remise a été enregistrée et le lot peut maintenant être remis au bénéficiaire en caisse."}
                </p>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Canal</div>
                  <p className="mt-3 text-[15px] font-medium text-white">Email + QR code</p>
                </div>
                <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Sécurité</div>
                  <p className="mt-3 text-[15px] font-medium text-white">Usage unique</p>
                </div>
                <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Support</div>
                  <p className="mt-3 text-[15px] font-medium text-white">Validation instantanée</p>
                </div>
              </div>
            </section>

            <section aria-live="polite" className="rounded-[28px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm sm:p-8">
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
                      Veuillez patienter pendant la vérification du QR code et la confirmation du lot associé.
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

                  <div className="mt-8 rounded-[28px] border border-white/10 bg-white/5 p-6">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-[#ffc44f]/12 text-[#ffc44f]">
                        <Gift className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="text-[12px] font-semibold uppercase tracking-[0.2em] text-[#9ca3af]">Lot validé</div>
                        <p className="mt-3 text-[22px] font-semibold leading-tight text-white">
                          {state.prizeLabel ? state.prizeLabel : "Lot validé."}
                        </p>
                        <p className="mt-3 text-[14px] leading-7 text-[#d1d5db]">
                          {formattedRedeemedAt ? `Confirmé le ${formattedRedeemedAt}.` : "La validation a bien été enregistrée."}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[24px] border border-white/10 bg-[#111318] p-5">
                      <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Statut</div>
                      <p className="mt-3 text-[15px] font-medium text-white">Usage consommé</p>
                    </div>
                    <div className="rounded-[24px] border border-white/10 bg-[#111318] p-5">
                      <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#9ca3af]">Canal d'origine</div>
                      <p className="mt-3 text-[15px] font-medium text-white">QR code envoyé par email</p>
                    </div>
                  </div>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
