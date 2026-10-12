import { Link } from "react-router-dom";
import { ClockIcon, HeadsetIcon, LockIcon, MailIcon, MessageCircleIcon, SparklesIcon } from "lucide-react";
import { Card, CardTitle, NinaPage, PageHeader, Tag, ninaButtonClasses } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { usePlanTier } from "../hooks/usePlanTier";
import { SUPPORT_EMAIL, buildSupportWhatsAppUrl } from "../lib/support";

/** Page « Service client » : contact prioritaire WhatsApp pour les abonnés Pro. */
export const CustomerService = (): JSX.Element => {
  const reveal = useStaggeredReveal();
  const { user } = useAuth();
  const { badge, isLoading } = usePlanTier();
  const isPro = badge?.tier === "pro";
  const whatsappUrl = buildSupportWhatsAppUrl(
    `Bonjour, je suis client Nina Pro (${user?.email ?? "compte"}). J'ai besoin d'aide concernant : `,
  );

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Support prioritaire"
        title="Service client"
        description="Une question, un souci, une idée ? L'équipe Nina vous répond directement sur WhatsApp."
        actions={<Tag tone={isPro ? "gold" : "neutral"}>{isPro ? "Inclus dans votre formule Pro" : "Formule Pro"}</Tag>}
      />

      {isLoading ? (
        <p className="py-10 text-center text-[14px] text-nina-muted">Chargement…</p>
      ) : !isPro ? (
        <Card {...reveal("flex flex-col items-start gap-4")}>
          <span className="grid h-14 w-14 place-items-center rounded-full bg-nina-field text-nina-bordeaux">
            <LockIcon className="h-6 w-6" strokeWidth={2.5} />
          </span>
          <h2 className="m-0 font-display text-[26px] font-normal">Réservé aux abonnés Pro</h2>
          <p className="m-0 max-w-[560px] text-[15px] leading-[1.6] text-nina-muted">
            Le support prioritaire via WhatsApp est inclus dans la formule Pro. Vous pouvez toujours nous écrire à{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-nina-bordeaux underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
          <Link to="/settings" className={ninaButtonClasses("primary")}>
            <SparklesIcon className="h-4 w-4" strokeWidth={2.5} />
            Passer à Pro
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card {...reveal("lg:col-span-7 flex flex-col gap-5")} tone="bordeaux">
            <span className="support-icon grid h-16 w-16 place-items-center rounded-full bg-nina-card text-nina-bordeaux">
              <HeadsetIcon className="h-7 w-7" strokeWidth={2.5} />
            </span>
            <div>
              <h2 className="m-0 font-display text-[30px] font-normal leading-tight">Parlez à l'équipe Nina</h2>
              <p className="m-0 mt-2 max-w-[520px] text-[15px] leading-[1.6] text-nina-tint">
                Lancez la conversation sur WhatsApp : votre message est pré-rempli avec votre compte, il vous suffit d'ajouter votre question.
              </p>
            </div>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-14 items-center justify-center gap-2.5 self-start rounded-full bg-[#25D366] px-7 text-[16px] font-extrabold text-white transition-transform hover:-translate-y-0.5 hover:bg-[#1fbd5a]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                  <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.64-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.57.93.96-3.48-.23-.36a9.4 9.4 0 0 1-1.45-5.02c0-5.2 4.24-9.43 9.45-9.43 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.24 9.44-9.43 9.44zm8.03-17.47A11.28 11.28 0 0 0 12.05.7C5.8.7.7 5.78.7 12.04c0 2 .52 3.95 1.52 5.67L.6 23.3l5.73-1.5a11.3 11.3 0 0 0 5.42 1.38h.01c6.25 0 11.34-5.09 11.34-11.34 0-3.03-1.18-5.88-3.32-8.02z" />
                </svg>
                Ouvrir la conversation WhatsApp
              </a>
            ) : (
              <p className="m-0 rounded-[20px] bg-nina-card/10 px-4 py-3 text-[14px] font-semibold text-nina-tint">
                Le numéro WhatsApp du support n'est pas encore configuré. Écrivez-nous à {SUPPORT_EMAIL}.
              </p>
            )}
          </Card>

          <Card {...reveal("lg:col-span-5 self-start")}>
            <CardTitle>Bon à savoir</CardTitle>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {[
                { Icon: ClockIcon, title: "Réponse rapide", text: "Votre demande est traitée en priorité par l'équipe." },
                { Icon: MessageCircleIcon, title: "Sur WhatsApp", text: "Envoyez captures, photos ou messages vocaux si besoin." },
                { Icon: MailIcon, title: "Par e-mail aussi", text: SUPPORT_EMAIL },
              ].map(({ Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3 rounded-[20px] bg-nina-field px-4 py-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-nina-bordeaux" strokeWidth={2.5} />
                  <span>
                    <span className="block text-[14px] font-bold">{title}</span>
                    <span className="block text-[13px] text-nina-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </NinaPage>
  );
};

export default CustomerService;
