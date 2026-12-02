"use client";

import Image from "next/image";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import {
  CalendarClock,
  Phone,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { euros, pointRewards, points } from "@/lib/purchases";
import { QrMock, RealQr } from "./qr-mock";
import { DEFAULT_DESIGN, inkOn, stampLook } from "@/lib/pass-design";
import type { PassDesign, ProgramType } from "./store";
import { withBase } from "@/lib/base-path";
import { stampIcon } from "@/lib/stamp-icons";
import { stampShape } from "@/lib/stamp-shapes";

export { DEFAULT_DESIGN, inkOn };

// Wallet pass rendered from a programme's PassDesign (wizard preview + loyalty "Pass" tab).

export type WalletView = "ios26" | "ios27" | "google";


export { STAMP_ICONS } from "@/lib/stamp-icons";

export const QUICK_ACTIONS: Record<string, { icon: LucideIcon; color: string }> = {
  "Voir les avantages": { icon: Sparkles, color: "#b04fd6" },
  "Voir les offres": { icon: Tag, color: "#e07a2e" },
  "Boutique en ligne": { icon: ShoppingBag, color: "#3d9a5b" },
  Commander: { icon: ShoppingCart, color: "#2f7fd1" },
  "Prendre rendez-vous": { icon: CalendarClock, color: "#d1453b" },
  Appeler: { icon: Phone, color: "#3d9a5b" },
};

export type PassContent = {
  name: string;
  type: ProgramType;
  goal: number;
  businessName: string;
  hours?: string;
  description?: string;
  design: PassDesign;
  /** The member's card code: shows a real, scannable QR code instead of the sample one. */
  qrValue?: string;
  memberName?: string;
  /** Wizard expiration step: replays a demo on the filled stamps (they fade away, or bounce for « Jamais »). */
  demo?: { kind: "expire" | "keep"; id: number };
  /** First display of the wizard preview: the stamps pop in one after the other. */
  intro?: boolean;
  /** VIP customer: « ⭐ VIP » next to the shop name and a gold star on the stamp band. */
  vip?: boolean;
  /** The member's real stamp count; the sample count is shown when it is missing. */
  filled?: number;
  /** Cashback: cents in the member's cagnotte. Points: the member's points (a sample is shown when missing). */
  balance?: number;
};



const FILLED = 2;
const SAMPLE_MEMBER = "Camille M.";

function fieldValue(label: string, c: PassContent) {
  switch (label) {
    case "Commerce":
      return c.businessName;
    case "Membre":
      return c.memberName ?? SAMPLE_MEMBER;
    case "Membre n°":
      return "CM-4253";
    case "Prochaine récompense":
      return c.type === "Points" ? `${c.goal} pts` : `${c.goal - (c.filled ?? FILLED)} ${c.type === "Tampons" ? "tampons" : ""}`.trim();
    case "Membre depuis":
      return "oct. 2026";
    case "Visites":
      return String(c.filled ?? FILLED);
    case "Programme":
      return c.name || "Programme";
    case "Expiration":
      return c.design.expirationDays ? `${c.design.expirationDays} j` : "Aucune";
    case "Tampons":
      return c.type === "Tampons" ? `${c.filled ?? FILLED}/${c.goal}` : c.type === "Points" ? (c.balance === undefined ? "40 pts" : points(c.balance)) : c.type === "Cashback" ? euros(c.balance ?? 0) : `−${c.goal} %`;
    default:
      return "—";
  }
}

const fieldLabel = (label: string, type: ProgramType) =>
  label === "Tampons" ? ({ Tampons: "Tampons", Points: "Points", Cashback: "Cagnotte", Réduction: "Réduction" } as const)[type] : label;

function Field({ label, value, right }: { label: string; value: string; right?: boolean }) {
  return (
    <div className={cn("min-w-0", right && "text-right")}>
      <p className="text-[8px] font-extrabold tracking-[0.06em] uppercase opacity-80">{label}</p>
      <p className="truncate text-[12.5px] font-medium">{value}</p>
    </div>
  );
}

function Logo({ design, ink, round }: { design: PassDesign; ink: string; round?: boolean }) {
  // Google Wallet shows the logo as a round badge.
  if (round && design.googleLogo) {
    return <img src={design.googleLogo} alt="Logo" className="size-[32px] shrink-0 rounded-full bg-white object-cover" />;
  }
  if (design.logo) {
    // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
    return <img src={design.logo} alt="Logo" className="h-[30px] max-w-[110px] object-contain object-left" />;
  }
  // No logo of their own: the round Nina head for Google, « Nina Fidélité » for the Apple Wallet header.
  if (round) {
    return (
      <span className="flex size-[32px] items-center justify-center overflow-hidden rounded-full" style={{ background: ink === "#201e1d" ? "#fbf4eb" : "#201e1d" }}>
        <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="" width={147} height={132} className="w-[88%] object-contain" />
      </span>
    );
  }
  return <Image src={withBase("/sites/ninaapp/nina-fidelite-pass-logo.png")} alt="Nina Fidélité" width={480} height={150} className="h-[30px] w-auto" />;
}

/** A stamp shape (our own SVG set, 100 × 100 grid) filled with one colour. */
export function ShapeSvg({ shape, fill, className, style }: { shape: string; fill: string; className?: string; style?: CSSProperties }) {
  // The markup comes from our own constant list (lib/stamp-shapes.ts), never from user input.
  return <svg viewBox="0 0 100 100" fill={fill} aria-hidden className={className} style={style} dangerouslySetInnerHTML={{ __html: stampShape(shape).svg }} />;
}

/**
 * A filled stamp in the expiration step: each new demo id plays once, one stamp after the other
 * (they fade away, or bounce for « Jamais »). Played imperatively: the stamp grid's AnimatePresence
 * skips mount animations, which would silently swallow a remount-based one.
 */
function DemoStamp({ demo, index, children }: { demo?: PassContent["demo"]; index: number; children: ReactNode }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  useEffect(() => {
    if (!demo || !scope.current) return;
    const controls =
      demo.kind === "expire"
        ? animate(scope.current, { opacity: [1, 0.15, 0.15, 1], scale: [1, 0.85, 0.85, 1] }, { duration: 1.6, times: [0, 0.3, 0.7, 1], delay: index * 0.18 })
        : animate(scope.current, { scale: [1, 1.2, 0.95, 1] }, { duration: 0.6, delay: index * 0.1 });
    return () => controls.stop();
  }, [demo?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- replay only for a new demo
  return (
    <span ref={scope} className="absolute inset-0 flex items-center justify-center">
      {children}
    </span>
  );
}

/** Gold star in the corner of a VIP's stamp band (the real pass draws the same one). */
function VipStar() {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      aria-label="Client VIP"
      // In the band's side padding, clear of the stamps.
      className="absolute top-[2px] right-[1px] size-[13px] drop-shadow-[0_1px_1px_rgba(32,30,29,0.35)]"
      initial={{ scale: 0, rotate: -40 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 16 }}
    >
      <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#d99a2b" stroke="#fbf4eb" strokeWidth="1.2" strokeLinejoin="round" />
    </motion.svg>
  );
}

// The middle band: stamp grid for Tampons, a balance for the other types.
function Banner({ c, tall }: { c: PassContent; tall?: boolean }) {
  const { design } = c;
  const style =
    design.banner.kind === "image"
      ? { backgroundImage: `url(${design.banner.src})`, backgroundSize: "cover", backgroundPosition: "center" }
      : { background: design.banner.color };
  const bandInk = design.banner.kind === "color" ? inkOn(design.banner.color) : "#fbf4eb";
  let content: ReactNode;
  if (c.type === "Tampons") {
    const goal = Math.min(c.goal, 20);
    const perRow = goal <= 10 ? 5 : goal <= 12 ? 6 : 7;
    const StampIcon = stampIcon(design.stampIcon).icon;
    const RewardIcon = stampIcon(design.rewardIcon).icon;
    const look = stampLook(design);
    content = (
      <div className="grid gap-[6px]" style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }}>
        {/* Changing the number of stamps: new ones pop in, removed ones shrink away, the reward slides to the end. */}
        <AnimatePresence initial={Boolean(c.intro)} mode="popLayout">
        {Array.from({ length: goal }, (_, i) => {
          const last = i === goal - 1;
          const on = i < (c.filled ?? FILLED);
          // A removed reward icon: the last stamp looks like the others.
          const reward = last && (look.image || look.reward !== null);
          const Icon = reward ? RewardIcon : StampIcon;
          const color = reward ? look.reward : look.stamp;
          const img = reward ? look.rewardImage : look.stampImage;
          return (
            <motion.span
              key={last ? "reward" : i}
              layout
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: on || reward ? 1 : 0.75 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 30, delay: c.intro ? 0.45 + i * 0.06 : 0 }}
              className="relative flex aspect-square items-center justify-center"
            >
              <DemoStamp demo={on ? c.demo : undefined} index={i}>
                {look.shape && <ShapeSvg shape={design.stampShape} fill={look.shape} className="absolute inset-0 size-full" style={{ opacity: on ? 1 : 0.45 }} />}
                {img ? (
                  <img src={img} alt="" className="relative w-[62%] object-contain" style={{ opacity: on || reward ? 1 : 0.35 }} />
                ) : color ? (
                  <Icon className="relative w-[55%]" strokeWidth={on ? 2.4 : 1.6} style={{ color }} />
                ) : null}
              </DemoStamp>
            </motion.span>
          );
        })}
        </AnimatePresence>
      </div>
    );
  } else {
    const big = c.type === "Points" ? (c.balance === undefined ? "40 pts" : points(c.balance)) : c.type === "Cashback" ? euros(c.balance ?? 0) : `−${c.goal} %`;
    const gifts = c.type === "Points" ? pointRewards({ stampsGoal: c.goal, design: c.design }) : [];
    const nextGift = gifts.find((r) => r.cost > (c.balance ?? 0));
    const small = c.type === "Points" ? (nextGift ? `Prochain cadeau : ${nextGift.name} à ${points(nextGift.cost)}` : "Tous les cadeaux sont disponibles 🎁") : c.type === "Cashback" ? `${c.goal} % de chaque achat` : "sur chaque achat";
    content = (
      <div style={{ color: bandInk }}>
        <p className="font-heading text-[30px] leading-[34px]">{big}</p>
        <p className="text-[11px] font-semibold opacity-80">{small}</p>
        {c.type === "Points" && (
          <div className="mt-[6px] h-[5px] overflow-hidden rounded-full bg-black/15">
            <div className="h-full rounded-full" style={{ background: bandInk, width: `${c.balance === undefined ? 16 : Math.min(100, (c.balance / c.goal) * 100)}%` }} />
          </div>
        )}
      </div>
    );
  }
  return (
    <div className={cn("relative mx-[12px] rounded-[14px] px-[14px]", tall ? "py-[14px]" : "py-[12px]")} style={style}>
      {content}
      {c.vip && <VipStar />}
    </div>
  );
}

export function DesignedPass({ c, view, className }: { c: PassContent; view: WalletView; className?: string }) {
  const ink = inkOn(c.design.bg);
  const fields = c.design.fields.slice(0, view === "google" ? 5 : 3);

  if (view === "google") {
    return (
      <div className={cn("overflow-hidden rounded-[18px] shadow-[0_24px_50px_-28px_rgba(32,30,29,0.7)]", className)} style={{ background: c.design.bg, color: ink }}>
        <div className="flex items-center gap-[8px] px-[14px] pt-[14px]">
          <Logo design={c.design} ink={ink} round />
          <p className="truncate text-[12px] font-semibold">{c.businessName}</p>
        </div>
        <p className="px-[14px] pt-[10px] font-heading text-[19px] leading-[22px]">{c.name || "Votre programme"}</p>
        <div className="grid grid-cols-2 gap-[8px] px-[14px] pt-[10px]">
          {fields.map((f, i) => (
            <Field key={f + i} label={fieldLabel(f, c.type)} value={fieldValue(f, c)} right={i % 2 === 1} />
          ))}
        </div>
        <div className="flex justify-center py-[14px]">
          <span className="rounded-[8px] bg-white p-[6px] text-ink">
            {c.qrValue ? <RealQr value={c.qrValue} className="size-[80px]" /> : <QrMock className="size-[80px]" />}
          </span>
        </div>
        <Banner c={c} />
      </div>
    );
  }

  const tall = view === "ios27";
  return (
    <div className={className}>
      <div
        className={cn("overflow-hidden shadow-[0_24px_50px_-28px_rgba(32,30,29,0.7)]", tall ? "rounded-[26px] pb-[16px]" : "rounded-[16px]")}
        style={{ background: c.design.bg, color: ink }}
      >
        <div className="flex items-start justify-between gap-[10px] px-[14px] pt-[12px] pb-[10px]">
          <Logo design={c.design} ink={ink} />
          <span className="flex min-w-0 items-start gap-[10px]">
            {c.vip && <Field label="Statut" value="⭐ VIP" right />}
            <Field label="Commerce" value={c.businessName} right />
          </span>
        </div>
        <Banner c={c} tall={tall} />
        <div className={cn("grid gap-[8px] px-[14px] pt-[10px]", fields.length > 2 ? "grid-cols-3" : "grid-cols-2")}>
          {fields.map((f, i) => (
            <Field key={f + i} label={fieldLabel(f, c.type)} value={fieldValue(f, c)} right={i === fields.length - 1 && i > 0} />
          ))}
        </div>
        <div className={cn("flex justify-center", tall ? "pt-[16px]" : "py-[16px]")}>
          <span className="rounded-[8px] bg-white p-[6px] text-center text-ink">
            {c.qrValue ? <RealQr value={c.qrValue} className="size-[84px]" /> : <QrMock className="size-[84px]" />}
            <span className="block text-[7.5px] tracking-[0.05em]">{c.qrValue ?? "0000000000001"}</span>
          </span>
        </div>
      </div>
      {tall && (
        <div className="mt-[8px] grid grid-cols-2 gap-[6px]">
          {[0, 1].map((i) => {
            const name = c.design.actions[i];
            const a = name ? QUICK_ACTIONS[name] : null;
            return (
              <div key={i} className={cn("flex items-center gap-[7px] rounded-[14px] px-[9px] py-[8px] text-[11px] font-semibold", a ? "bg-ink text-cream" : "border border-dashed border-ink/25 text-ink/45")}>
                {a ? (
                  <>
                    <span className="flex size-[20px] items-center justify-center rounded-full text-white" style={{ background: a.color }}>
                      <a.icon className="size-[11px]" />
                    </span>
                    <span className="truncate">{name}</span>
                  </>
                ) : (
                  "+ Raccourci"
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const BACK_ROWS: [keyof PassDesign["back"], string][] = [
  ["phone", "Téléphone"],
  ["booking", "Réservation / commande"],
  ["website", "Site web"],
  ["google", "Fiche Google"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["twitter", "X / Twitter"],
];

export function DesignedPassBack({ c, address, className }: { c: PassContent; address?: string; className?: string }) {
  const { back } = c.design;
  const rows: [string, string, boolean?][] = [
    ["Membre depuis", "oct. 2026"],
    ...(c.description ? [["Programme", c.description] as [string, string]] : []),
    ...(c.hours ? [["Horaires", c.hours] as [string, string]] : []),
    ...(address ? [["Itinéraire", address, true] as [string, string, boolean]] : []),
    ...BACK_ROWS.filter(([k]) => back[k]).map(([k, l]) => [l, back[k], true] as [string, string, boolean]),
    ...(c.design.expirationDays ? [["Expiration", `${c.design.expirationDays} jours sans visite`] as [string, string]] : []),
    ...(c.design.referral ? [["Parrainez un ami", "Partager le lien", true] as [string, string, boolean]] : []),
    ["Propulsé par", "Nina Fidélité"],
  ];
  return (
    <div className={cn("rounded-[18px] bg-ink p-[12px] text-cream shadow-[0_24px_50px_-28px_rgba(32,30,29,0.7)]", className)}>
      <p className="pb-[8px] text-center text-[12px] font-semibold">{c.businessName}</p>
      <div className="divide-y divide-cream/10 rounded-[12px] bg-cream/8 px-[10px]">
        {rows.map(([l, v, link]) => (
          <div key={l} className="flex items-start justify-between gap-[10px] py-[7px] text-[11px]">
            <span className="shrink-0 font-semibold">{l}</span>
            <span className={cn("min-w-0 text-right break-words", link ? "text-[#8ab4ff]" : "text-cream/65")}>{v}</span>
          </div>
        ))}
      </div>
      {back.thanks && <p className="mt-[10px] px-[4px] text-center text-[11.5px] text-cream/75 italic">{back.thanks}</p>}
    </div>
  );
}
