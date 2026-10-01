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
                <MessageCircleIcon className="h-5 w-5" strokeWidth={2.75} />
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
