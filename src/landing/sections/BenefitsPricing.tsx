import { useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3Icon, CheckIcon, HandshakeIcon, RocketIcon, StarIcon, type LucideIcon } from "lucide-react";
import { benefits, landingLinks, pricing, type BenefitIcon } from "../content";
import { formatAed, getBillingPlanOption, isComingSoonFeature, planCodeFor, type BillingCycle, type BillingPlanTierKey } from "../../lib/plans";
import { AnimatedWords } from "./Sections";

const BENEFIT_ICONS: Record<BenefitIcon, LucideIcon> = {
  star: StarIcon,
  handshake: HandshakeIcon,
  chart: BarChart3Icon,
  rocket: RocketIcon,
};

/** Pastille étoilée (comme sur votre visuel) avec le numéro du bénéfice. */
const Starburst = ({ n }: { n: number }) => {
  const points = Array.from({ length: 24 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 40;
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
  }).join(" ");
  return (
    <span className="benefit-burst relative grid h-[84px] w-[84px] shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <polygon points={points} className="fill-nina-card" />
      </svg>
      <span className="relative font-display text-[34px] leading-none text-nina-bordeaux">{n}</span>
    </span>
  );
};

/** « Vos bénéfices » : bandeau bordeaux, 4 bénéfices numérotés. */
export const Benefits = (): JSX.Element => (
  <section id={benefits.id} className="scroll-mt-28 py-[72px]">
    <div data-anim="zoom" className="relative overflow-hidden rounded-[40px] bg-nina-bordeaux px-6 py-14 text-nina-card sm:px-12 sm:py-16">
      <div aria-hidden="true" className="landing-spin absolute -right-24 -top-24 h-[260px] w-[260px] rounded-full border-2 border-dashed border-nina-card/15" />
      <div className="relative mb-10 max-w-[680px]">
        <div className="mb-2.5 inline-flex items-center gap-2 text-[13px] font-bold text-nina-tint">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-nina-gold" />
          {benefits.eyebrow}
        </div>
        <h2 className="m-0 font-display text-[clamp(34px,4vw,48px)] font-normal leading-[1.08]" aria-label={benefits.title}>
          <AnimatedWords text={benefits.title} />
        </h2>
      </div>
      <ol className="relative m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {benefits.items.map((item, index) => {
          const Icon = BENEFIT_ICONS[item.icon];
          return (
            <li
              key={item.title}
              data-anim-child="rise"
              className="benefit-card group flex flex-col gap-4 rounded-[28px] bg-nina-card/[0.08] p-6 transition-colors hover:bg-nina-card/[0.14]"
            >
              <div className="flex items-center justify-between gap-3">
                <Starburst n={index + 1} />
                <span className="grid h-11 w-11 place-items-center rounded-full bg-nina-card/[0.12] text-nina-gold transition-transform duration-500 group-hover:rotate-[-12deg] group-hover:scale-110">
                  <Icon className="h-5 w-5" strokeWidth={2.5} />
                </span>
              </div>
              <h3 className="m-0 font-display text-[22px] font-normal leading-tight">{item.title}</h3>
              <p className="m-0 text-[15px] leading-[1.55] text-nina-tint [text-wrap:pretty]">{item.text}</p>
            </li>
          );
        })}
      </ol>
    </div>
  </section>
);

/** Tarifs publics : toggle Mensuel / Annuel et 3 formules (même catalogue que l'onboarding). */
export const Pricing = (): JSX.Element => {
  const [cycle, setCycle] = useState<BillingCycle>("month");
  const tiers: BillingPlanTierKey[] = ["trial", "starter", "pro"];

  return (
    <section id={pricing.id} className="scroll-mt-28 px-2 py-[72px]">
      <div className="mb-9 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div data-anim className="max-w-[640px]">
          <div className="mb-2.5 inline-flex items-center gap-2 text-[13px] font-bold text-nina-bordeaux">
            <span aria-hidden="true" className="landing-dot h-2 w-2 rounded-full bg-nina-bordeaux" />
            {pricing.eyebrow}
          </div>
          <h2 className="m-0 font-display text-[clamp(34px,4vw,48px)] font-normal leading-[1.08]" aria-label={pricing.title}>
            <AnimatedWords text={pricing.title} />
          </h2>
          <p className="m-0 mt-3 text-[16px] leading-[1.55] text-nina-brown">{pricing.text}</p>
        </div>
        <div data-anim="right" role="tablist" aria-label="Cadence de facturation" className="inline-flex shrink-0 gap-1 self-start rounded-full bg-nina-track p-1 lg:self-auto">
          {(["month", "year"] as const).map((value) => {
            const active = cycle === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCycle(value)}
                className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-bold transition-colors ${
                  active ? "bg-nina-bordeaux text-nina-card" : "text-nina-bordeaux hover:bg-nina-sand"
                }`}
              >
                {value === "month" ? pricing.monthly : pricing.yearly}
                {value === "year" ? (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${active ? "bg-nina-card text-nina-bordeaux" : "bg-nina-sage-bg text-nina-sage-ink"}`}>
                    {pricing.yearlyBadge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        {tiers.map((tier) => {
          const plan = getBillingPlanOption(planCodeFor(tier, cycle));
          const highlighted = tier === "pro";
          const isTrial = tier === "trial";
          const perMonth = plan.interval === "year" ? Math.round((plan.priceAed / 12) * 100) / 100 : null;
          return (
            <article
              key={tier}
              data-anim="rise"
              className={`landing-card relative flex flex-col rounded-[32px] p-7 ${highlighted ? "bg-nina-bordeaux text-nina-card" : "bg-nina-card text-nina-ink"}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-[12px] font-extrabold ${
                    highlighted ? "bg-nina-gold text-nina-bordeaux-ink" : isTrial ? "bg-nina-sage-bg text-nina-sage-ink" : "bg-nina-sand text-nina-bordeaux"
                  }`}
                >
                  {plan.badge}
                </span>
              </div>
              <h3 className="m-0 mt-5 font-display text-[34px] font-normal leading-none">{plan.tierLabel}</h3>
              <div className="mt-4 min-h-[64px]">
                {isTrial ? (
                  <p className="m-0 font-display text-[30px] leading-tight">0 AED</p>
                ) : (
                  <p key={plan.code} className="pricing-amount m-0 font-display text-[30px] leading-tight">
                    {formatAed(plan.priceAed)}
                    <span className={`ml-1 font-figtree text-[15px] font-bold ${highlighted ? "text-nina-tint" : "text-nina-muted"}`}>
                      / {plan.interval === "year" ? "an" : "mois"}
                    </span>
                  </p>
                )}
                <p className={`m-0 mt-1 text-[14px] font-semibold ${highlighted ? "text-nina-tint" : "text-nina-muted"}`}>
                  {isTrial ? "7 jours, sans carte bancaire" : perMonth ? `soit ${formatAed(perMonth)} / mois` : "Sans engagement"}
                </p>
              </div>
              <ul className="m-0 mb-7 mt-5 flex flex-1 list-none flex-col gap-2.5 p-0">
                {plan.features.map((feature) => (
                  <li key={feature} className={`flex gap-2.5 text-[15px] leading-snug ${highlighted ? "text-nina-card" : "text-nina-brown"}`}>
                    <span
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${highlighted ? "bg-nina-card text-nina-bordeaux" : "bg-nina-bordeaux text-nina-card"}`}
                    >
                      <CheckIcon className="h-3 w-3" strokeWidth={3.5} />
                    </span>
                    <span>
                      {feature}
                      {isComingSoonFeature(feature) ? (
                        <span
                          className={`ml-2 inline-block rounded-full px-2 py-0.5 align-middle text-[11px] font-extrabold ${
                            highlighted ? "bg-nina-gold text-nina-bordeaux-ink" : "bg-nina-sand text-nina-bordeaux"
                          }`}
                        >
                          Bientôt disponible
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                to={`${landingLinks.signup}?plan=${plan.code}`}
                className={`landing-cta inline-flex h-[52px] items-center justify-center rounded-full px-6 text-[15px] font-bold ${
                  highlighted ? "bg-nina-card text-nina-bordeaux hover:bg-nina-bg" : "bg-nina-bordeaux text-nina-card hover:bg-nina-bordeaux-hover"
                }`}
              >
                {isTrial ? pricing.trialCta : pricing.paidCta(plan.tierLabel)}
              </Link>
            </article>
          );
        })}
      </div>
      <p data-anim className="m-0 mt-5 text-center text-[13px] font-semibold text-nina-muted">
        {pricing.note}
      </p>
    </section>
  );
};
