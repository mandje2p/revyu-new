import { Fragment, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDownIcon, GiftIcon, RotateCwIcon, ScanLineIcon, StarIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { dashboard, faq, features, finalCta, footer, howItWorks, landingLinks, type FeatureIcon } from "../content";
import { Logo } from "../Logo";

/** Titre de section : le titre apparaît mot par mot. */
const SectionHeading = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div data-anim className="mb-9 max-w-[640px]">
    <div className="mb-2.5 inline-flex items-center gap-2 text-[13px] font-bold text-nina-bordeaux">
      <span aria-hidden="true" className="landing-dot h-2 w-2 rounded-full bg-nina-bordeaux" />
      {eyebrow}
    </div>
    <h2 className="m-0 font-display text-[clamp(34px,4vw,48px)] font-normal leading-[1.08]" aria-label={title}>
      <AnimatedWords text={title} />
    </h2>
  </div>
);

/** Texte découpé en mots qui apparaissent un à un (le parent `[data-anim]` déclenche la cascade). */
export const AnimatedWords = ({ text }: { text: string }) => (
  <>
    {text.split(" ").map((word, index) => (
      <Fragment key={`${word}-${index}`}>
        {index > 0 ? " " : null}
        <span aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <span data-anim-child="word" className="inline-block">
            {word}
          </span>
        </span>
      </Fragment>
    ))}
  </>
);

/* ─────────────────────────── Fonctionnement ─────────────────────────── */

const STEP_ICONS: LucideIcon[] = [ScanLineIcon, StarIcon, RotateCwIcon, GiftIcon];
/** Étape active selon le scroll : les cartes en ligne (desktop) avancent avec la progression dans la section,
 * les cartes empilées (mobile) s'allument quand elles passent le milieu de l'écran. */
function stepFromScroll(list: HTMLElement): number {
  const items = Array.from(list.children) as HTMLElement[];
  if (!items.length) return 0;
  const vh = window.innerHeight;
  const first = items[0].getBoundingClientRect();
  const last = items[items.length - 1].getBoundingClientRect();
  if (Math.abs(first.top - last.top) < 4) {
    const progress = (vh * 0.9 - first.top) / (vh * 0.65);
    return Math.min(items.length - 1, Math.max(0, Math.floor(progress * items.length)));
  }
  let active = 0;
  items.forEach((item, index) => {
    if (item.getBoundingClientRect().top < vh * 0.55) active = index;
  });
  return active;
}

/** Étapes : chaque carte apparaît quand on l'atteint, puis s'allume au fil du scroll (survol = prise de main). */
export const HowItWorks = (): JSX.Element => {
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const steps = howItWorks.steps;

  useEffect(() => {
    const list = listRef.current;
    if (!list || isPaused) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setActive(stepFromScroll(list));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [isPaused]);

  return (
    <section id={howItWorks.id} className="scroll-mt-28 px-2 py-[72px]">
      <SectionHeading eyebrow={howItWorks.eyebrow} title={howItWorks.title} />

      <div data-anim="zoom" aria-hidden="true" className="mb-5 flex items-center gap-3">
        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-nina-track">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-nina-bordeaux transition-[width] duration-700 ease-out"
            style={{ width: `${((active + 1) / steps.length) * 100}%` }}
          />
        </div>
        <span className="font-display text-[15px] tabular-nums text-nina-bordeaux">
          {active + 1}/{steps.length}
        </span>
      </div>

      <ol
        ref={listRef}
        onMouseLeave={() => setIsPaused(false)}
        className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4"
      >
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[index] ?? StarIcon;
          const isActive = index === active;
          const isDone = index < active;
          return (
            <li key={step.title} data-anim="rise" className="h-full">
              <button
                type="button"
                onMouseEnter={() => {
                  setIsPaused(true);
                  setActive(index);
                }}
                onFocus={() => {
                  setIsPaused(true);
                  setActive(index);
                }}
                onBlur={() => setIsPaused(false)}
                onClick={() => setActive(index)}
                aria-current={isActive ? "step" : undefined}
                className={`landing-step group relative flex h-full min-h-[240px] w-full flex-col gap-3.5 overflow-hidden rounded-[28px] p-7 text-left ${
                  isActive ? "is-active bg-nina-bordeaux text-nina-card" : "bg-nina-card text-nina-ink"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-3 -top-6 font-display text-[120px] leading-none transition-colors duration-500 ${
                    isActive ? "text-nina-card/10" : "text-nina-bg"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="relative flex items-center gap-2.5">
                  <span
                    className={`landing-step-icon grid h-[52px] w-[52px] place-items-center rounded-full transition-colors duration-500 ${
                      isActive ? "bg-nina-card text-nina-bordeaux" : isDone ? "bg-nina-bordeaux text-nina-card" : "bg-nina-bg text-nina-bordeaux"
                    }`}
                  >
                    <Icon className="h-[22px] w-[22px]" strokeWidth={2.5} />
                  </span>
                  <span className={`text-[12px] font-bold transition-colors duration-500 ${isActive ? "text-nina-tint" : "text-nina-muted"}`}>
                    Étape {index + 1}
                  </span>
                </span>
                <span className="relative font-display text-[22px] leading-tight">{step.title}</span>
                <span
                  className={`relative text-[15px] leading-[1.55] transition-colors duration-500 [text-wrap:pretty] ${
                    isActive ? "text-nina-card/85" : "text-nina-brown"
                  }`}
                >
                  {step.text}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

/* ─────────────────────────── Fonctionnalités ─────────────────────────── */

/** Icône « roue » : dessinée comme dans la maquette (pas d'équivalent Lucide exact). */
const WheelIcon: LucideIcon = (({ className, strokeWidth = 2.75 }: { className?: string; strokeWidth?: number }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3a9 9 0 1 0 9 9M12 3v9l6.4-6.4" />
  </svg>
)) as unknown as LucideIcon;

const FEATURE_ICONS: Record<FeatureIcon, LucideIcon> = {
  wheel: WheelIcon,
  gift: GiftIcon,
  star: StarIcon,
  users: UsersIcon,
};

export const Features = (): JSX.Element => (
  <section id={features.id} className="scroll-mt-28 px-2 py-[72px]">
    <SectionHeading eyebrow={features.eyebrow} title={features.title} />
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
      <div data-anim="zoom" className="col-span-full flex flex-wrap items-center gap-9 rounded-[28px] bg-nina-bordeaux p-7 text-nina-card sm:p-9">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
          <h3 className="m-0 font-display text-[32px] font-normal leading-[1.1]">{features.actionsBlock.title}</h3>
          <p className="m-0 text-[16px] leading-[1.55] opacity-[0.88] [text-wrap:pretty]">{features.actionsBlock.text}</p>
        </div>
        <ol className="m-0 flex min-w-0 flex-[1_1_360px] list-none flex-col gap-2 p-0">
          {features.actionsBlock.actions.map((action, index) => (
            <li key={action.name} data-anim-child="slide" className="flex items-center gap-3.5 rounded-[22px] bg-nina-card/10 py-3 pl-3 pr-4 transition-[background-color,transform] duration-300 hover:translate-x-1.5 hover:bg-nina-card/[0.16]">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-nina-card font-display text-[15px] text-nina-bordeaux">{index + 1}</span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-nina-card/[0.16] text-[13px] font-extrabold">{action.short}</span>
              <span className="flex-1 text-[15px] font-bold">{action.name}</span>
              <span className="hidden text-[13px] opacity-80 sm:inline">{action.goal}</span>
            </li>
          ))}
        </ol>
      </div>
      {features.cards.map((card) => {
        const Icon = FEATURE_ICONS[card.icon];
        return (
          <div key={card.title} data-anim className="landing-card group flex flex-col gap-3 rounded-[28px] bg-nina-card p-7">
            <span className="landing-card-icon grid h-12 w-12 place-items-center rounded-full bg-nina-bg text-nina-bordeaux transition-colors duration-300 group-hover:bg-nina-bordeaux group-hover:text-nina-card">
              <Icon className="h-5 w-5" strokeWidth={2.75} />
            </span>
            <h3 className="m-0 font-display text-[22px] font-normal">{card.title}</h3>
            <p className="m-0 text-[15px] leading-[1.55] text-nina-brown [text-wrap:pretty]">{card.text}</p>
          </div>
        );
      })}
    </div>
  </section>
);

/* ─────────────────────────── Tableau de bord ─────────────────────────── */

export const DashboardFunnel = (): JSX.Element => {
  const max = Math.max(...dashboard.funnel.map((row) => row.value));
  return (
    <section className="px-2 py-[72px]">
      <div data-anim className="flex flex-wrap items-center gap-10 rounded-[36px] bg-nina-sand p-6 sm:p-11">
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5">
          <div className="text-[13px] font-bold text-nina-bordeaux">{dashboard.eyebrow}</div>
          <h2 className="m-0 font-display text-[clamp(30px,3.6vw,42px)] font-normal leading-[1.08] text-[#3a1414]">{dashboard.title}</h2>
          <p className="m-0 text-[16px] leading-[1.55] text-nina-brown [text-wrap:pretty]">{dashboard.text}</p>
        </div>
        <div className="landing-card flex min-w-0 flex-[1.3_1_420px] flex-col gap-3.5 rounded-[28px] bg-nina-card p-5 sm:p-7">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-[20px]">{dashboard.cardTitle}</span>
            <span className="text-[13px] text-nina-muted">{dashboard.period}</span>
          </div>
          {dashboard.funnel.map((row) => (
            <div key={row.label} className="grid grid-cols-[110px_minmax(0,1fr)_40px] items-center gap-3 sm:grid-cols-[140px_minmax(0,1fr)_44px] sm:gap-3.5">
              <span className="text-[14px] font-semibold">{row.label}</span>
              <div className="h-3.5 overflow-hidden rounded-full bg-nina-track">
                <div
                  data-grow
                  className={`h-full origin-left rounded-full ${row.tone === "sage" ? "bg-nina-sage" : "bg-nina-bordeaux"}`}
                  style={{ width: `${(row.value / max) * 100}%` }}
                />
              </div>
              <span data-count={row.value} className="text-right font-display text-[18px] tabular-nums">
                {row.value}
              </span>
            </div>
          ))}
          <div className="text-[12px] text-nina-muted">{dashboard.note}</div>
        </div>
      </div>
    </section>
  );
};

/* ─────────────────────────── FAQ ─────────────────────────── */

export const Faq = (): JSX.Element => {
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <section id={faq.id} className="flex scroll-mt-28 flex-wrap items-start gap-10 px-2 py-[72px]">
      <div data-anim="left" className="min-w-0 max-w-[400px] flex-[1_1_300px]">
        <div className="mb-2.5 text-[13px] font-bold text-nina-bordeaux">{faq.eyebrow}</div>
        <h2 className="m-0 mb-3.5 font-display text-[clamp(34px,4vw,48px)] font-normal leading-[1.08]">{faq.title}</h2>
        <p className="m-0 text-[16px] text-nina-brown">
          {faq.contactPrefix}{" "}
          <a href={landingLinks.contact} className="font-bold text-nina-bordeaux hover:text-nina-bordeaux-ink">
            {faq.contactLabel}
          </a>
        </p>
      </div>
      <div className="flex min-w-0 flex-[2_1_480px] flex-col gap-2">
        {faq.items.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `landing-faq-${index}`;
          return (
            <div key={item.q} data-anim="right" className="overflow-hidden rounded-[24px] bg-nina-card">
              <h3 className="m-0">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : index)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center gap-4 py-5 pl-6 pr-5 text-left transition-colors hover:bg-[#F7EDE0]"
                >
                  <span className="flex-1 text-[16px] font-bold text-nina-ink">{item.q}</span>
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
                      isOpen ? "bg-nina-bordeaux text-nina-card" : "bg-nina-track text-nina-bordeaux"
                    }`}
                  >
                    <ChevronDownIcon className={`h-[15px] w-[15px] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} strokeWidth={3} />
                  </span>
                </button>
              </h3>
              <div id={panelId} className="nina-collapse" data-open={isOpen}>
                <div>
                  <p className="m-0 pb-[22px] pl-6 pr-6 text-[15px] leading-[1.6] text-nina-brown sm:pr-[72px] [text-wrap:pretty]">{item.a}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/* ─────────────────────────── CTA final ─────────────────────────── */

export const FinalCta = (): JSX.Element => (
  <section id={finalCta.id} className="scroll-mt-28 pb-4 pt-10">
    <div
      data-anim="zoom"
      className="relative flex flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[40px] bg-nina-bordeaux px-6 py-14 text-nina-card sm:px-12 sm:py-[72px]"
    >
      <div aria-hidden="true" className="landing-pulse absolute -right-20 -top-20 h-[280px] w-[280px] rounded-full bg-nina-card/[0.07]" />
      <div aria-hidden="true" className="landing-float absolute -bottom-[120px] right-[140px] h-[220px] w-[220px] rounded-full bg-nina-card/5" />
      <div aria-hidden="true" className="landing-spin absolute -left-16 top-1/2 h-[180px] w-[180px] rounded-full border-2 border-dashed border-nina-card/15" />
      <span aria-hidden="true" className="landing-sparkle absolute left-[46%] top-8 text-[22px] text-nina-gold">✦</span>
      <span aria-hidden="true" className="landing-sparkle absolute bottom-10 left-[38%] text-[16px] text-nina-gold [animation-delay:1.2s]">✦</span>
      <div className="relative max-w-[620px]">
        <h2 className="m-0 mb-3.5 font-display text-[clamp(34px,4.4vw,54px)] font-normal leading-[1.05]">{finalCta.title}</h2>
        <p className="m-0 text-[17px] opacity-[0.88]">{finalCta.text}</p>
      </div>
      <div className="relative flex flex-wrap gap-2.5">
        <Link
          to={landingLinks.signup}
          className="landing-cta landing-wiggle inline-flex h-14 items-center gap-2 rounded-full bg-nina-card px-[30px] text-[16px] font-bold text-nina-bordeaux hover:bg-nina-bg"
          style={{ ["--wiggle-delay" as string]: "2.6s" }}
        >
          {finalCta.primary}
        </Link>
        <a
          href={landingLinks.demo}
          className="inline-flex h-14 items-center rounded-full bg-nina-card/[0.12] px-[26px] text-[16px] font-bold text-nina-card transition-colors hover:bg-nina-card/20"
        >
          {finalCta.secondary}
        </a>
      </div>
    </div>
  </section>
);

/* ─────────────────────────── Footer ─────────────────────────── */

export const LandingFooter = (): JSX.Element => (
  <footer className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-2 pb-4 pt-8 text-[14px] text-nina-muted">
    <div className="flex items-center gap-2.5">
      <Logo tone="dark" size="sm" showName={false} />
      <span>{footer.copyright}</span>
    </div>
    <ul className="m-0 flex list-none flex-wrap gap-5 p-0">
      {footer.links.map((link) => (
        <li key={link.label}>
          {link.href.startsWith("/") ? (
            <Link to={link.href} className="text-nina-muted transition-colors hover:text-nina-bordeaux">
              {link.label}
            </Link>
          ) : (
            <a href={link.href} className="text-nina-muted transition-colors hover:text-nina-bordeaux">
              {link.label}
            </a>
          )}
        </li>
      ))}
    </ul>
  </footer>
);
