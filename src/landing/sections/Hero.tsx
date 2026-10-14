import { useCallback, useEffect, useRef } from "react";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { hero, landingLinks } from "../content";
import { Logo } from "../Logo";
import { AnimatedWords } from "./Sections";

const SPIN_EASING = "cubic-bezier(.12,.8,.12,1)";
const SPIN_DURATION_MS = 6200;

/** Cadeaux posés au milieu des segments clairs (60–120°, 180–240°, 300–360° depuis le haut). */
const GIFT_SEGMENTS = [
  { angle: 90, emoji: "🎁" },
  { angle: 210, emoji: "🎀" },
  { angle: 330, emoji: "🎁" },
];
const GIFT_RADIUS = 66;

/** Téléphone avec la roue : tourne seule à 900 ms, puis à chaque clic sur « Jouer ». */
const PhoneWheel = (): JSX.Element => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);

  const spin = useCallback(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const from = angleRef.current;
    angleRef.current += 2520 + Math.floor(Math.random() * 360);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      wheel.style.transform = `rotate(${angleRef.current}deg)`;
      return;
    }
    wheel.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${angleRef.current}deg)` }], {
      duration: SPIN_DURATION_MS,
      easing: SPIN_EASING,
      fill: "forwards",
    });
  }, []);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(spin, 900);
    return () => window.clearTimeout(timer);
  }, [spin]);

  return (
    <div className="landing-float relative mt-2.5 h-[540px] w-[270px] rounded-[44px] bg-nina-ink p-2.5">
      <div className="flex h-full flex-col items-center gap-[18px] rounded-[36px] bg-nina-bg px-5 pb-5 pt-[30px]">
        <div className="flex items-center gap-2">
          <Logo tone="dark" size="xs" showName={false} />
          <span className="font-display text-[18px]">{hero.phone.business}</span>
        </div>
        <div className="text-center font-display text-[22px] leading-[1.15]">{hero.phone.title}</div>
        <div className="relative h-[200px] w-[200px]">
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-[-8px] z-[2] -ml-[10px] h-0 w-0 border-x-[10px] border-t-[18px] border-x-transparent border-t-nina-ink"
          />
          <div
            ref={wheelRef}
            aria-hidden="true"
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "conic-gradient(#7B1F1F 0 60deg,#FBF4EB 60deg 120deg,#7B1F1F 120deg 180deg,#FBF4EB 180deg 240deg,#7B1F1F 240deg 300deg,#FBF4EB 300deg 360deg)",
              boxShadow: "0 0 0 7px #7B1F1F",
            }}
          >
            {GIFT_SEGMENTS.map(({ angle, emoji }) => {
              const rad = (angle * Math.PI) / 180;
              return (
                <span
                  key={angle}
                  className="absolute text-[26px] leading-none"
                  style={{
                    left: 100 + GIFT_RADIUS * Math.sin(rad),
                    top: 100 - GIFT_RADIUS * Math.cos(rad),
                    transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                  }}
                >
                  {emoji}
                </span>
              );
            })}
            <div className="absolute left-1/2 top-1/2 -ml-[27px] -mt-[27px] h-[54px] w-[54px] rounded-full bg-nina-card" style={{ boxShadow: "0 0 0 5px #7B1F1F" }} />
          </div>
        </div>
        <button
          type="button"
          onClick={spin}
          className="mt-auto h-12 w-full rounded-full bg-nina-bordeaux text-[15px] font-bold text-nina-card transition-colors hover:bg-nina-bordeaux-hover"
        >
          {hero.phone.play}
        </button>
      </div>
    </div>
  );
};

export const Hero = (): JSX.Element => (
  <section className="flex flex-wrap items-center gap-12 px-2 pb-[72px] pt-14 md:pt-[88px]">
    <div className="flex min-w-0 flex-[1_1_480px] flex-col items-start gap-6">
      <span data-anim className="inline-flex h-8 items-center gap-2 rounded-full bg-nina-sage-bg px-3.5 text-[13px] font-bold text-nina-sage-ink">
        <span className="h-2 w-2 rounded-full bg-nina-sage" />
        {hero.badge}
      </span>
      <h1
        data-anim
        aria-label={hero.title}
        className="m-0 font-display text-[clamp(44px,6vw,76px)] font-normal leading-[1.02] tracking-[-0.01em] [text-wrap:balance]"
      >
        <AnimatedWords text={hero.title} />
      </h1>
      <p data-anim className="m-0 max-w-[520px] text-[18px] leading-[1.55] text-nina-brown [text-wrap:pretty]">
        {hero.text}
      </p>
      <div data-anim className="flex flex-wrap gap-2.5">
        <Link
          to={landingLinks.signup}
          className="landing-cta landing-wiggle inline-flex h-[54px] items-center gap-2 rounded-full bg-nina-bordeaux px-7 text-[16px] font-bold text-nina-card hover:bg-nina-bordeaux-hover"
          style={{ ["--wiggle-delay" as string]: "2.1s" }}
        >
          {hero.primaryCta}
          <ArrowRightIcon className="h-[17px] w-[17px]" strokeWidth={2.75} />
        </Link>
        <a
          href={hero.secondaryCta.href}
          className="landing-cta inline-flex h-[54px] items-center gap-2 rounded-full bg-nina-sand px-[26px] text-[16px] font-bold text-nina-bordeaux hover:bg-nina-sand-hover"
        >
          {hero.secondaryCta.label}
        </a>
      </div>
      <div data-anim className="mt-2 flex flex-wrap items-center gap-3">
        <span className="flex gap-0.5 text-[18px] text-nina-star" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((star) => (
            <span key={star} data-anim-child="pop" className="inline-block">
              ★
            </span>
          ))}
        </span>
        <span className="text-[14px] font-semibold text-nina-muted">{hero.proof}</span>
      </div>
    </div>

    <div data-anim="right" className="relative flex min-h-[560px] min-w-0 flex-[1_1_400px] justify-center">
      <div aria-hidden="true" className="absolute inset-[40px_0_0_40px] rounded-[48px] bg-nina-sand" />
      <div aria-hidden="true" className="landing-pulse absolute right-[4%] top-0 h-[120px] w-[120px] rounded-full bg-nina-sage-bg" />
      <span aria-hidden="true" className="landing-sparkle absolute left-[6%] top-[18%] text-[26px] text-nina-star">✦</span>
      <span aria-hidden="true" className="landing-sparkle absolute right-[2%] top-[46%] text-[18px] text-nina-bordeaux [animation-delay:1.4s]">✦</span>
      <PhoneWheel />
      <div className="landing-pop absolute bottom-[70px] left-0 flex items-center gap-3 rounded-[24px] bg-nina-card py-3.5 pl-3.5 pr-[18px]">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-nina-sage-bg text-nina-sage-ink">
          <CheckIcon className="h-[18px] w-[18px]" strokeWidth={3} />
        </span>
        <div>
          <div className="text-[14px] font-bold">{hero.toast.title}</div>
          <div className="text-[13px] text-nina-muted">{hero.toast.meta}</div>
        </div>
      </div>
    </div>
  </section>
);
