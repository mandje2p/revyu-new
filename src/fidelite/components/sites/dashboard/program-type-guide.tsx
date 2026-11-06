"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Bike,
  BookOpen,
  CarFront,
  Coffee,
  Croissant,
  Dumbbell,
  Flower2,
  Gem,
  Gift,
  Glasses,
  Hamburger,
  Pause,
  Play,
  QrCode,
  ScissorsSquare,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  SprayCan,
  Store,
  Truck,
  Utensils,
  Wine,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";
import type { ProgramType } from "./store";

// "Que choisir ?": an auto-playing, three-step explainer for each programme type
// (how it works → what the customer gets → ideal for), like the source's wizard.

export const PROGRAM_TYPES: ProgramType[] = ["Tampons", "Cashback", "Réduction", "Points"];

export const TYPE_COLOR: Record<ProgramType, string> = {
  Tampons: "#e8c98f",
  Cashback: "#9ec5f0",
  Réduction: "#a8b98a",
  Points: "#d98c7a",
};

const STEP_TITLES = ["Comment ça marche", "Ce que gagne le client", "Idéal pour"];
const STEP_MS = 4500;

// Types explained by a video instead of the drawn scene. `marks` are the seconds where each step
// starts in the video: the steps follow the video, and the ones after it use the drawn scene.
const VIDEOS: Partial<Record<ProgramType, { src: string; marks: number[] }>> = {
  // 0 s: three scans fill the card; 3.05 s: the card is full, the gift unlocks, the card starts over.
  Tampons: { src: "/sites/videos/tampons-comment-ca-marche", marks: [0, 3.05] },
  // 0 s: three purchases fill the cagnotte; 3.95 s: it is spent at the counter.
  Cashback: { src: "/sites/videos/cashback-comment-ca-marche", marks: [0, 3.95] },
  // 0 s: the customer scans the QR code and gets the card; 2.7 s: the discount at the counter.
  Réduction: { src: "/sites/videos/reduction-comment-ca-marche", marks: [0, 2.7] },
  // 0 s: three receipts earn points (1 € = 10 pts); 3.5 s: the rewards list, a dessert is exchanged.
  Points: { src: "/sites/videos/points-comment-ca-marche", marks: [0, 3.5] },
};
// The video's background, so the drawn steps after it look the same.
const VIDEO_BG = "radial-gradient(90% 110% at 29% 31%, #432a2a 0%, #302626 55%, #212121 100%)";

type Guide = { texts: [string, string, string]; ideal: { icon: ReactNode; label: string }[] };

const GUIDES: Record<ProgramType, Guide> = {
  Tampons: {
    texts: [
      "Le client passe en caisse, vous scannez sa carte : il reçoit un tampon.",
      "Carte remplie = un cadeau offert (un café, une coupe…), puis la carte repart à zéro.",
      "Pour les clients qui reviennent souvent avec des achats proches : le plus simple à expliquer.",
    ],
    ideal: [
      { icon: <Coffee />, label: "Café" },
      { icon: <Croissant />, label: "Boulangerie" },
      { icon: <Hamburger />, label: "Fast-food" },
      { icon: <Truck />, label: "Food truck" },
      { icon: <ScissorsSquare />, label: "Coiffeur" },
      { icon: <CarFront />, label: "Lavage auto" },
    ],
  },
  Cashback: {
    texts: [
      "À chaque achat, vous entrez le montant : un pourcentage tombe dans la cagnotte du client.",
      "La cagnotte se dépense comme de l’argent lors d’un prochain achat chez vous.",
      "Pour les paniers qui varient beaucoup : chaque euro dépensé compte.",
    ],
    ideal: [
      { icon: <ShoppingBasket />, label: "Épicerie" },
      { icon: <Shirt />, label: "Mode" },
      { icon: <Wine />, label: "Cave" },
      { icon: <Store />, label: "Concept store" },
      { icon: <Flower2 />, label: "Fleuriste" },
      { icon: <BookOpen />, label: "Librairie" },
    ],
  },
  Réduction: {
    texts: [
      "Le client scanne votre QR code : sa carte de réduction arrive dans son téléphone.",
      "Il montre sa carte en caisse et profite de la remise à chaque achat, sans rien cumuler.",
      "Pour attirer de nouveaux clients ou remercier les habitués avec un avantage immédiat.",
    ],
    ideal: [
      { icon: <Utensils />, label: "Restaurant" },
      { icon: <Bike />, label: "Atelier vélo" },
      { icon: <Sparkles />, label: "Institut" },
      { icon: <Store />, label: "Commerce local" },
      { icon: <Glasses />, label: "Opticien" },
      { icon: <Dumbbell />, label: "Salle de sport" },
    ],
  },
  Points: {
    texts: [
      "Chaque euro dépensé rapporte des points, selon la règle que vous choisissez.",
      "Arrivé à un palier, le client échange ses points contre une récompense.",
      "Pour les gros paniers et les récompenses à plusieurs niveaux.",
    ],
    ideal: [
      { icon: <Sparkles />, label: "Beauté" },
      { icon: <ShoppingBag />, label: "Boutique" },
      { icon: <Utensils />, label: "Restaurant" },
      { icon: <Wine />, label: "Bar à vin" },
      { icon: <SprayCan />, label: "Parfumerie" },
      { icon: <Gem />, label: "Bijouterie" },
    ],
  },
};

function CardShell({ type, label, children }: { type: ProgramType; label: string; children: ReactNode }) {
  // Types with a video keep the video's card, in Nina's colours.
  const nina = Boolean(VIDEOS[type]);
  return (
    <div
      className={cn("w-[230px] shrink-0 rounded-[18px] p-[14px] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)]", nina ? "text-cream" : "text-ink")}
      style={{ background: nina ? "#7b1f1f" : TYPE_COLOR[type] }}
    >
      <div className="mb-[10px] flex items-center gap-[7px] text-[12.5px] font-bold">
        <span className={cn("flex size-[24px] items-center justify-center rounded-full", nina ? "bg-cream" : "bg-ink text-cream")}>
          {nina ? <img src={withBase("/sites/ninaapp/nina-head.png")} alt="" className="w-[17px]" /> : <Store className="size-[12px]" />}
        </span>
        Votre commerce
      </div>
      <p className={cn("text-[10px] font-bold tracking-[0.12em] uppercase", nina ? "text-[#e8c98f]" : "text-ink/60")}>{label}</p>
      {children}
    </div>
  );
}

const pop = { initial: { opacity: 0, scale: 0.9, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 } };

function Bubble({ children }: { children: ReactNode }) {
  return (
    <motion.div {...pop} transition={{ delay: 0.5, type: "spring", stiffness: 300, damping: 24 }} className="rounded-[16px] bg-cream/10 px-[16px] py-[12px] text-center text-cream ring-1 ring-cream/15">
      {children}
    </motion.div>
  );
}

// Left: the customer's card for this type; right: what happens at this step.
function Scene({ type, step }: { type: ProgramType; step: number }) {
  const ideal = GUIDES[type].ideal;
  let card: ReactNode;
  let side: ReactNode;

  if (type === "Tampons") {
    const filled = step === 0 ? 6 : step === 1 ? 10 : 1;
    card = (
      <CardShell type={type} label="Tampons">
        <p className="-mt-[16px] text-right font-heading text-[20px]">{filled}/10</p>
        <div className="mt-[8px] grid grid-cols-5 gap-[6px]">
          {Array.from({ length: 10 }, (_, i) => (
            <motion.span
              key={i}
              className="flex aspect-square items-center justify-center rounded-full"
              animate={{ backgroundColor: i < filled ? "#fbf4eb" : "#94403b", scale: i < filled ? 1 : 0.92 }}
              transition={{ delay: 0.15 + i * 0.08 }}
            >
              {i === 9 ? <Gift className="size-[14px] text-[#e8c98f]" /> : i < filled && <Coffee className="size-[13px] text-bordeaux" />}
            </motion.span>
          ))}
        </div>
      </CardShell>
    );
    side =
      step === 0 ? (
        <Bubble>
          <QrCode className="mx-auto size-[46px]" />
          <p className="mt-[6px] text-[12px] font-semibold">Scan en caisse</p>
          <p className="text-[11px] text-cream/60">+1 tampon</p>
        </Bubble>
      ) : (
        <Bubble>
          <Gift className="mx-auto size-[34px] text-gold" />
          <p className="mt-[6px] font-heading text-[18px]">Cadeau offert !</p>
          <p className="text-[11px] text-cream/60">La carte repart à zéro</p>
        </Bubble>
      );
  } else if (type === "Cashback") {
    const amount = step === 0 ? "1,20 €" : step === 1 ? "3,60 €" : "0,60 €";
    card = (
      <CardShell type={type} label="Cagnotte">
        <motion.p key={amount} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="font-heading text-[30px] leading-[36px]">
          {amount}
        </motion.p>
        <span className="mt-[6px] inline-block rounded-full bg-cream/15 px-[8px] py-[2px] text-[11px] font-semibold">5 % sur chaque achat</span>
      </CardShell>
    );
    side =
      step === 0 ? (
        <Bubble>
          <p className="text-[10px] font-bold tracking-[0.12em] text-cream/60 uppercase">Commande</p>
          <div className="mt-[8px] h-[6px] w-[120px] rounded-full bg-cream/15" />
          <div className="mt-[5px] h-[6px] w-[80px] rounded-full bg-cream/15" />
          <p className="mt-[10px] flex justify-between gap-[20px] text-[12px]">
            Total <b className="font-heading text-[16px]">24,00 €</b>
          </p>
        </Bubble>
      ) : (
        <Bubble>
          <ShoppingBag className="mx-auto size-[32px] text-gold" />
          <p className="mt-[6px] font-heading text-[18px]">−3,60 €</p>
          <p className="text-[11px] text-cream/60">déduits de l’achat suivant</p>
        </Bubble>
      );
  } else if (type === "Réduction") {
    card = (
      <CardShell type={type} label="Réduction">
        <p className="font-heading text-[34px] leading-[40px]">−10 %</p>
        <p className="text-[11px] font-semibold text-cream/70">sur chaque achat, toute l’année</p>
      </CardShell>
    );
    side =
      step === 0 ? (
        <Bubble>
          <QrCode className="mx-auto size-[46px]" />
          <p className="mt-[6px] text-[12px] font-semibold">Scanner pour rejoindre</p>
        </Bubble>
      ) : (
        <Bubble>
          <p className="text-[12px] text-cream/50 line-through">20,00 €</p>
          <p className="font-heading text-[22px]">18,00 €</p>
          <p className="text-[11px] text-cream/60">remise appliquée</p>
        </Bubble>
      );
  } else {
    const pts = step === 0 ? 120 : step === 1 ? 250 : 20;
    card = (
      <CardShell type={type} label="Points">
        <motion.p key={pts} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="font-heading text-[30px] leading-[36px]">
          {pts} <span className="text-[14px]">pts</span>
        </motion.p>
        <p className="mt-[4px] flex justify-between text-[10px] font-bold tracking-[0.08em] text-[#e8c98f] uppercase">
          Prochain palier <span>250 pts</span>
        </p>
        <div className="mt-[4px] h-[6px] overflow-hidden rounded-full bg-[#94403b]">
          <motion.div className="h-full rounded-full bg-[#e8c98f]" initial={{ width: 0 }} animate={{ width: `${(pts / 250) * 100}%` }} transition={{ delay: 0.4, duration: 0.8 }} />
        </div>
      </CardShell>
    );
    side =
      step === 0 ? (
        <Bubble>
          <p className="font-heading text-[18px]">1 € = 10 pts</p>
          <p className="text-[11px] text-cream/60">12 € d’achat → +120 pts</p>
        </Bubble>
      ) : (
        <Bubble>
          <Gift className="mx-auto size-[34px] text-gold" />
          <p className="mt-[6px] font-heading text-[18px]">Palier atteint</p>
          <p className="text-[11px] text-cream/60">250 pts échangés contre un cadeau</p>
        </Bubble>
      );
  }

  if (step === 2) {
    side = (
      <motion.div {...pop} transition={{ delay: 0.3 }} className="text-cream">
        <p className="mb-[10px] text-center text-[11px] font-bold tracking-[0.14em] text-cream/55 uppercase">Idéal pour</p>
        <div className="grid grid-cols-2 gap-[8px]">
          {ideal.map((it, i) => (
            <motion.span
              key={it.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 + i * 0.07 }}
              className="flex items-center gap-[8px] rounded-full bg-black/45 py-[5px] pr-[14px] pl-[5px] text-[14px] font-bold"
            >
              <span
                className={cn("flex size-[28px] shrink-0 items-center justify-center rounded-full [&_svg]:size-[15px]", VIDEOS[type] ? "text-cream" : "text-ink")}
                style={{ background: VIDEOS[type] ? "#7b1f1f" : TYPE_COLOR[type] }}
              >
                {it.icon}
              </span>
              {it.label}
            </motion.span>
          ))}
        </div>
      </motion.div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-[22px] sm:flex-row sm:gap-[36px]">
      {card}
      {/* Keyed so each step's side panel mounts fresh and replays its entrance. */}
      <div key={`${type}-${step}`} className="min-w-[170px]">
        {side}
      </div>
    </div>
  );
}

/** A length in the 1920-wide videos, as a share of the box's width: the step after a video is laid out like its last frame. */
const vpx = (n: number) => `${(n / 19.2).toFixed(3)}cqw`;
const NINA = { card: "#7b1f1f", cream: "#fbf4eb", sand: "#e8c98f", empty: "#94403b" };

/** Text placed like on the videos' canvas: `y` is its middle, `align: "right"` puts its end at `x`. */
function VText({ x, y, size, weight, color = NINA.cream, align, spacing, children }: { x: number; y: number; size: number; weight: number; color?: string; align?: "right"; spacing?: number; children: ReactNode }) {
  const style: CSSProperties = { position: "absolute", top: vpx(y), transform: "translateY(-50%)", fontSize: vpx(size), fontWeight: weight, color, lineHeight: 1, whiteSpace: "nowrap" };
  if (align === "right") style.right = vpx(730 - x);
  else style.left = vpx(x);
  if (spacing) style.letterSpacing = vpx(spacing);
  return <span style={style}>{children}</span>;
}

// After a video: its last frame, still — the card where the video leaves it, « Idéal pour » where the phone was.
function VideoEnd({ type }: { type: ProgramType }) {
  const label = { Tampons: "TAMPONS", Cashback: "CAGNOTTE", Réduction: "RÉDUCTION", Points: "POINTS" }[type];
  let body: ReactNode;
  if (type === "Tampons") {
    body = (
      <>
        <VText x={682} y={200} size={56} weight={900} align="right">0/10</VText>
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className="absolute flex items-center justify-center rounded-full"
            style={{ left: vpx(48 + (i % 5) * 131), top: vpx(288 + Math.floor(i / 5) * 131), width: vpx(112), height: vpx(112), background: NINA.empty }}
          >
            {i === 9 && <Gift style={{ width: vpx(54), height: vpx(54), color: NINA.sand }} />}
          </span>
        ))}
      </>
    );
  } else if (type === "Cashback") {
    body = (
      <>
        <VText x={48} y={315} size={120} weight={900}>0,00 €</VText>
        <span
          className="absolute flex items-center justify-center rounded-full font-bold"
          style={{ left: vpx(48), top: vpx(410), width: vpx(330), height: vpx(60), fontSize: vpx(28), background: "rgba(251,244,235,0.14)" }}
        >
          5 % sur chaque achat
        </span>
      </>
    );
  } else if (type === "Réduction") {
    body = (
      <>
        <VText x={48} y={320} size={150} weight={900}>−10 %</VText>
        <VText x={48} y={450} size={30} weight={700} color="rgba(251,244,235,0.7)">sur chaque achat, toute l’année</VText>
      </>
    );
  } else {
    body = (
      <>
        <span className="absolute flex items-baseline" style={{ left: vpx(48), top: vpx(310), transform: "translateY(-50%)", gap: vpx(16), lineHeight: 1 }}>
          <span style={{ fontSize: vpx(120), fontWeight: 900 }}>20</span>
          <span style={{ fontSize: vpx(44), fontWeight: 800 }}>pts</span>
        </span>
        <VText x={48} y={412} size={24} weight={700} color={NINA.sand} spacing={2}>PROCHAIN PALIER</VText>
        <VText x={682} y={412} size={28} weight={800} align="right">250 pts</VText>
        <span className="absolute rounded-full" style={{ left: vpx(48), top: vpx(446), width: vpx(634), height: vpx(24), background: NINA.empty }}>
          <span className="block h-full rounded-full" style={{ width: vpx(51), background: NINA.sand }} />
        </span>
      </>
    );
  }

  return (
    <>
      <div
        className="absolute shadow-[0_18px_50px_rgba(0,0,0,0.35)]"
        style={{ left: vpx(150), top: vpx(300), width: vpx(730), height: vpx(545), borderRadius: vpx(70), background: NINA.card, color: NINA.cream }}
      >
        <span className="absolute flex items-center justify-center rounded-full" style={{ left: vpx(42), top: vpx(47), width: vpx(82), height: vpx(82), background: NINA.cream }}>
          <img src={withBase("/sites/ninaapp/nina-head.png")} alt="" style={{ width: vpx(62), marginTop: vpx(4) }} />
        </span>
        <VText x={148} y={90} size={37} weight={800}>Votre commerce</VText>
        <VText x={48} y={203} size={28} weight={700} color={NINA.sand} spacing={3}>{label}</VText>
        {body}
      </div>

      <div className="absolute text-cream" style={{ left: vpx(948), top: "50%", width: vpx(864), transform: "translateY(-50%)" }}>
        <p className="text-center font-bold text-cream/55 uppercase" style={{ fontSize: vpx(32), letterSpacing: "0.14em", marginBottom: vpx(28) }}>
          Idéal pour
        </p>
        <div className="grid grid-cols-2" style={{ gap: vpx(24) }}>
          {GUIDES[type].ideal.map((it, i) => (
            <motion.span
              key={it.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.07 }}
              className="flex items-center rounded-full bg-black/45 font-bold whitespace-nowrap"
              style={{ height: vpx(106), gap: vpx(22), paddingLeft: vpx(14), paddingRight: vpx(30), fontSize: vpx(40) }}
            >
              <span className="flex shrink-0 items-center justify-center rounded-full text-ink [&_svg]:size-[55%]" style={{ width: vpx(78), height: vpx(78), background: TYPE_COLOR[type] }}>
                {it.icon}
              </span>
              {it.label}
            </motion.span>
          ))}
        </div>
      </div>
    </>
  );
}

export function ProgramTypeGuide({ initial, onChoose, onClose }: { initial: ProgramType; onChoose: (t: ProgramType) => void; onClose: () => void }) {
  const [type, setType] = useState(initial);
  // Current step and how far along it is (0–1); steps loop while playing.
  const [{ step, progress }, setPos] = useState({ step: 0, progress: 0 });
  const [playing, setPlaying] = useState(true);
  const media = VIDEOS[type];
  const video = media && step < media.marks.length ? media : undefined;
  const videoRef = useRef<HTMLVideoElement>(null);
  // Where to seek once the video is on screen, after a click on one of its steps.
  const seekTo = useRef<number | null>(null);

  // The video drives its steps: it follows play / pause, and the bar follows where it is.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !video) return;
    if (seekTo.current !== null) {
      v.currentTime = seekTo.current;
      seekTo.current = null;
    }
    if (playing) v.play().catch(() => setPlaying(false));
    else v.pause();
    let frame = 0;
    const follow = () => {
      // At the end, move on here too: a last update of the bar after « ended » would put the
      // video's own step back and the next step would never start.
      if (v.ended) {
        setPos({ step: video.marks.length % 3, progress: 0 });
        return;
      }
      if (v.duration) {
        const at = v.currentTime;
        const i = video.marks.findLastIndex((m) => at >= m);
        const end = video.marks[i + 1] ?? v.duration;
        setPos({ step: i, progress: Math.min(1, (at - video.marks[i]) / (end - video.marks[i])) });
      }
      frame = requestAnimationFrame(follow);
    };
    if (playing) frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing, video]);

  useEffect(() => {
    if (!playing || video) return;
    const id = setInterval(() => {
      setPos((p) => {
        const next = p.progress + 100 / STEP_MS;
        return next < 1 ? { ...p, progress: next } : { step: (p.step + 1) % 3, progress: 0 };
      });
    }, 100);
    return () => clearInterval(id);
  }, [playing, video]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Close only the guide, not the programme form underneath.
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const show = (t: ProgramType, s = 0) => {
    setType(t);
    setPos({ step: s, progress: 0 });
    // A step inside a video plays the video from that step.
    const marks = VIDEOS[t]?.marks;
    if (marks && s < marks.length) {
      seekTo.current = marks[s];
      if (videoRef.current) {
        videoRef.current.currentTime = marks[s];
        seekTo.current = null;
      }
    }
  };

  // Portal: the form's modal is transformed, which would trap a fixed overlay inside it.
  return createPortal(
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/55 p-[16px] backdrop-blur-[3px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e: React.MouseEvent) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Que choisir ?"
        className="w-full max-w-[700px] rounded-[24px] bg-panel p-[18px] text-ink shadow-2xl"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
      >
        <div className="flex items-start justify-between gap-[12px]">
          <div>
            <h2 className="font-heading text-[26px] leading-[30px]">Que choisir ?</h2>
            <p className="mt-[2px] text-[13px] text-ink/60">Regardez comment marche chaque programme, puis prenez celui qui colle à votre commerce.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-card2 hover:bg-tile">
            <X className="size-[16px]" />
          </button>
        </div>

        <div className="mt-[14px] grid grid-cols-2 gap-[6px] sm:grid-cols-4">
          {PROGRAM_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => show(t)}
              className={cn(
                "relative flex h-[40px] items-center justify-center gap-[7px] rounded-[13px] text-[13.5px] font-semibold transition-colors",
                t === type ? "text-cream" : "bg-card2 text-ink/70 hover:bg-tile",
              )}
            >
              {t === type && <motion.span layoutId="guide-type-pill" className="absolute inset-0 rounded-[13px] bg-bordeaux" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative size-[8px] rounded-full" style={{ background: TYPE_COLOR[t] }} />
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>

        {video ? (
          <video
            key={video.src}
            ref={videoRef}
            src={withBase(`${video.src}.mp4`)}
            poster={withBase(`${video.src}.jpg`)}
            muted
            playsInline
            preload="auto"
            aria-label={`${type} : comment ça marche et ce que gagne le client`}
            onEnded={() => setPos({ step: video.marks.length % 3, progress: 0 })}
            className="mt-[12px] aspect-video w-full rounded-[18px] bg-ink object-cover"
          />
        ) : media ? (
          <div className="relative mt-[12px] aspect-video w-full overflow-hidden rounded-[18px]" style={{ background: VIDEO_BG, containerType: "inline-size" }}>
            <VideoEnd key={type} type={type} />
          </div>
        ) : (
          <div className="relative mt-[12px] flex min-h-[260px] items-center justify-center overflow-hidden rounded-[18px] bg-ink px-[16px] py-[24px]">
            <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: `radial-gradient(60% 70% at 30% 50%, ${TYPE_COLOR[type]}55, transparent)` }} />
            <div className="relative">
              <Scene type={type} step={step} />
            </div>
          </div>
        )}

        <div className="mt-[12px] flex items-center gap-[12px]">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Mettre en pause" : "Lecture"}
            className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-bordeaux text-cream"
          >
            {playing ? <Pause className="size-[15px]" /> : <Play className="size-[15px]" />}
          </button>
          <div className="grid flex-1 grid-cols-3 gap-[8px]">
            {STEP_TITLES.map((title, i) => (
              <button key={title} type="button" onClick={() => show(type, i)} className="text-left">
                <span className="block h-[3px] overflow-hidden rounded-full bg-ink/12">
                  <span className="block h-full rounded-full bg-bordeaux" style={{ width: `${i < step ? 100 : i === step ? progress * 100 : 0}%` }} />
                </span>
                <span className={cn("mt-[5px] block text-[11.5px] font-semibold", i === step ? "text-ink" : "text-ink/45")}>{title}</span>
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.p
            key={`${type}-${step}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-[12px] min-h-[40px] text-[14.5px] font-medium"
          >
            {GUIDES[type].texts[step]}
          </motion.p>
        </AnimatePresence>

        <div className="mt-[8px] flex justify-end">
          <button
            type="button"
            onClick={() => onChoose(type)}
            className="h-[42px] rounded-[13px] bg-bordeaux px-[20px] text-[14px] font-semibold text-cream hover:bg-bordeaux/90"
          >
            Choisir {type}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
