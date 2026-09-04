import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "../../lib/utils";

/**
 * États possibles de la roue (utilisés pour piloter l'UI externe).
 *
 * - `IDLE` : arrêtée.
 * - `SLOW` : rotation lente (phase "JOUER").
 * - `FAST` : rotation rapide (phase "Instagram" puis "STOP").
 *
 * @example
 * const [state, setState] = useState<FortuneWheelState>("IDLE");
 */
export type FortuneWheelState = "IDLE" | "SLOW" | "FAST";

/**
 * Décrit un lot/segment de la roue.
 *
 * @property id Identifiant stable du lot (utilisé côté config/localStorage).
 * @property name Libellé de base du lot (fallback si `value` est absent).
 * @property probability Poids relatif de tirage (non normalisé).
 * @property color Couleur optionnelle du segment (CSS color string).
 * @property type Type métier du lot (impacte l'affichage de certains labels).
 * @property value Valeur optionnelle (ex: `15` pour un pourcentage, ou texte).
 *
 * @example
 * const prize: FortuneWheelPrize = { id: "1", name: "-15%", probability: 10, type: "percentage", value: "15" };
 */
export type FortuneWheelPrize = {
  id: string;
  name: string;
  probability: number;
  color?: string;
  emoji?: string;
  type?: "percentage" | "item" | "freebie";
  value?: string;
};

/**
 * API impérative exposée via `ref` pour contrôler l'animation.
 *
 * @property startSlow Lance la rotation lente.
 * @property startFast Lance la rotation rapide.
 * @property stop Déclenche la décélération et choisit un gagnant pondéré.
 * @property reset Réinitialise l'état interne et l'angle à 0.
 * @property getState Retourne l'état courant (source de vérité interne).
 *
 * @example
 * const ref = useRef<FortuneWheelHandle>(null);
 * ref.current?.startSlow();
 */
export type FortuneWheelHandle = {
  startSlow: () => void;
  startFast: () => void;
  stop: () => void;
  reset: () => void;
  getState: () => FortuneWheelState;
};

/**
 * Props du composant canvas.
 *
 * @property prizes Liste des lots/segments affichés.
 * @property className Classe(s) additionnelles appliquées au wrapper.
 * @property wheelBorderColor Couleur des séparateurs entre segments.
 * @property pointerColor Couleur du pointeur en haut de la roue.
 * @property segmentTextColor Couleur par défaut du texte dans les segments gagnants.
 * @property lossSegmentTextColor Couleur du texte dans les segments "Perdu".
 * @property onSpinEnd Callback appelé lorsque la décélération se termine.
 * @property onStateChange Callback appelé à chaque changement d'état de rotation.
 */
type FortuneWheelCanvasProps = {
  prizes: FortuneWheelPrize[];
  className?: string;
  wheelBorderColor?: string;
  pointerColor?: string;
  segmentTextColor?: string;
  lossSegmentTextColor?: string;
  onSpinEnd?: (result: { prize: FortuneWheelPrize; index: number }) => void;
  onStateChange?: (state: FortuneWheelState) => void;
};

const TAU = Math.PI * 2;

/**
 * Seed pseudo-aléatoire déterministe pour produire un effet "tremblé" stable par appel de dessin.
 *
 * @param a Première valeur.
 * @param b Seconde valeur.
 * @returns Nombre pseudo-aléatoire dans `[-0.5, 0.5]`.
 *
 * @example
 * jitterFor(1.2, 0.4); // => ex. 0.17
 */
const jitterFor = (a: number, b: number) => {
  const v = Math.sin(a * 928.371 + b * 412.13) * 43758.5453;
  return (v - Math.floor(v)) - 0.5;
};

/**
 * Trace un segment de droite en pointillés tremblés pour donner un rendu "fait main".
 *
 * @param ctx Contexte 2D du canvas.
 * @param x1 Origine X.
 * @param y1 Origine Y.
 * @param x2 Destination X.
 * @param y2 Destination Y.
 * @param jitter Amplitude du tremblement (en pixels canvas).
 *
 * @example
 * roughLine(ctx, 0, 0, 100, 100, 1.5);
 */
const roughLine = (
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  jitter: number,
) => {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(3, Math.ceil(dist / 6));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const jx = jitterFor(i, t) * jitter;
    const jy = jitterFor(t, i) * jitter;
    const x = x1 + (x2 - x1) * t + jx;
    const y = y1 + (y2 - y1) * t + jy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
};

/**
 * Trace un arc en pointillés tremblés (effet dessin à la main).
 *
 * @param ctx Contexte 2D du canvas.
 * @param cx Centre X.
 * @param cy Centre Y.
 * @param radius Rayon de l'arc.
 * @param startAngle Angle de départ (rad).
 * @param endAngle Angle de fin (rad).
 * @param jitter Amplitude du tremblement (en pixels canvas).
 *
 * @example
 * roughArc(ctx, 0, 0, 100, 0, Math.PI / 2, 1.2);
 */
const roughArc = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  jitter: number,
) => {
  const steps = Math.max(16, Math.ceil(Math.abs(endAngle - startAngle) * 32));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = startAngle + (endAngle - startAngle) * t;
    const r = radius + jitterFor(i, angle) * jitter;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
};

/**
 * Remplit un segment (anneau entre `innerRadius` et `radius`) avec des hachures diagonales.
 *
 * @param ctx Contexte 2D du canvas.
 * @param startAngle Angle de départ du segment (rad).
 * @param endAngle Angle de fin du segment (rad).
 * @param radius Rayon extérieur.
 * @param innerRadius Rayon intérieur.
 * @param step Pas angulaire entre chaque hachure (rad).
 *
 * @example
 * hatchSegment(ctx, 0, Math.PI / 4, 100, 40, 0.12);
 */
const hatchSegment = (
  ctx: CanvasRenderingContext2D,
  startAngle: number,
  endAngle: number,
  radius: number,
  innerRadius: number,
  step: number,
) => {
  for (let a = startAngle; a <= endAngle; a += step) {
    const x1 = innerRadius * Math.cos(a);
    const y1 = innerRadius * Math.sin(a);
    const x2 = radius * Math.cos(a);
    const y2 = radius * Math.sin(a);
    ctx.beginPath();
    roughLine(ctx, x1, y1, x2, y2, 0.6);
    ctx.stroke();
  }
};

/**
 * Normalise un angle en radians dans l'intervalle `[0, 2π[`.
 *
 * @param rad Angle en radians (peut être négatif ou > 2π).
 * @returns Angle normalisé dans `[0, 2π[`.
 *
 * @example
 * normalizeAngle(-Math.PI / 2); // => 1.5π
 */
const normalizeAngle = (rad: number) => {
  const r = rad % TAU;
  return r < 0 ? r + TAU : r;
};

/**
 * Fonction d'easing (décélération douce) utilisée pendant l'animation d'arrêt.
 *
 * @param t Progression normalisée dans `[0, 1]`.
 * @returns Valeur ease-out dans `[0, 1]`.
 *
 * @example
 * const eased = easeOutQuart(0.5);
 */
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * Sélectionne un index de lot selon une pondération (`probability`).
 *
 * @param items Liste de lots à pondérer.
 * @returns Index gagnant dans `items`.
 *
 * @throws Ne jette pas d'exception ; en cas de données invalides, retombe sur un tirage uniforme.
 *
 * @example
 * const idx = pickWeightedIndex([{ id: "1", name: "A", probability: 90 }, { id: "2", name: "B", probability: 10 }]);
 */
const pickWeightedIndex = (items: FortuneWheelPrize[]) => {
  const weights = items.map((p) => Math.max(0, Number.isFinite(p.probability) ? p.probability : 0));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return Math.floor(Math.random() * items.length);
  const r = Math.random() * total;
  let acc = 0;
  for (let i = 0; i < weights.length; i += 1) {
    acc += weights[i];
    if (r <= acc) return i;
  }
  return items.length - 1;
};

/**
 * Construit le label à afficher dans un segment, en tenant compte de `type` et `value`.
 *
 * @param prize Lot à formater.
 * @returns Libellé final affichable.
 *
 * @example
 * getPrizeLabel({ id: "1", name: "-15%", probability: 1, type: "percentage", value: "15" }); // "15%"
 */
const getPrizeLabel = (prize: FortuneWheelPrize) => {
  if (prize.type === "percentage") {
    if (prize.name?.includes("%")) return prize.name;
    if (prize.value?.trim()) return `${prize.value}%`;
  }
  if (prize.value?.trim()) return prize.value;
  return prize.name;
};

/**
 * Nettoie un emoji (valeur courte, optionnelle) afin d'éviter des rendus étranges.
 *
 * @param value Emoji brut.
 * @returns Emoji prêt à afficher (ou chaîne vide).
 *
 * @example
 * sanitizeEmoji("🎁"); // "🎁"
 */
const sanitizeEmoji = (value: unknown) => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.length > 6 ? "" : trimmed;
};

/**
 * Coupe un label trop long pour éviter que le texte dépasse du segment.
 *
 * @param value Texte brut.
 * @param maxLen Taille max.
 * @returns Texte tronqué si nécessaire.
 *
 * @example
 * truncateLabel("Très long label", 8); // "Très lon…"
 */
const truncateLabel = (value: string, maxLen: number) => {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 1))}…`;
};

/**
 * Affiche une roue de la fortune sur canvas et expose une API impérative de contrôle.
 *
 * @param props Props du composant.
 * @param props.prizes Liste des lots/segments affichés.
 * @param props.className Classe(s) additionnelles appliquées au wrapper.
 * @param props.wheelBorderColor Couleur des séparateurs entre segments.
 * @param props.pointerColor Couleur du pointeur en haut de la roue.
 * @param props.segmentTextColor Couleur appliquée au texte des segments gagnants.
 * @param props.lossSegmentTextColor Couleur appliquée au texte du segment "Perdu".
 * @param props.onSpinEnd Appelé quand la roue s'arrête avec le lot gagnant.
 * @param props.onStateChange Appelé quand la roue passe entre `IDLE`, `SLOW` et `FAST`.
 * @param ref Ref recevant l'API impérative (start/stop/reset).
 * @returns Élément React contenant un `canvas` rendu à l'échelle (DPR).
 *
 * @throws Ne jette pas ; ignore simplement les situations où la roue n'est pas dans un état valide (ex: <2 lots).
 *
 * @example
 * const ref = useRef<FortuneWheelHandle>(null);
 * <FortuneWheelCanvas ref={ref} prizes={prizes} onSpinEnd={({ prize }) => console.log(prize)} />;
 * ref.current?.startSlow();
 */
export const FortuneWheelCanvas = forwardRef<FortuneWheelHandle, FortuneWheelCanvasProps>(
  (
    {
      prizes,
      className,
      wheelBorderColor = "#111827",
      pointerColor = "#111827",
      segmentTextColor = "#111827",
      lossSegmentTextColor = "#111827",
      onSpinEnd,
      onStateChange,
    },
    ref,
  ): JSX.Element => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rafIdRef = useRef<number | null>(null);
    const rotationRef = useRef(0);
    const stateRef = useRef<FortuneWheelState>("IDLE");
    const winnerIndexRef = useRef<number | null>(null);
    const isDeceleratingRef = useRef(false);
    const speedRef = useRef(0);
    const lastFrameTimeRef = useRef<number | null>(null);

    const [state, setState] = useState<FortuneWheelState>("IDLE");

    const safePrizes = useMemo(() => (Array.isArray(prizes) ? prizes.filter(Boolean) : []), [prizes]);
    const segmentCount = Math.max(2, safePrizes.length);
    const segmentAngle = TAU / segmentCount;

    const stopAnimation = useCallback(() => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lastFrameTimeRef.current = null;
    }, []);

    const draw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const width = canvas.width;
      const height = canvas.height;
      const size = Math.min(width, height);
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = size * 0.41;
      const innerRadius = radius * 0.36;
      const strokeW = Math.max(1.2, size * 0.006);
      const outlineW = Math.max(2.4, size * 0.014);

      ctx.clearRect(0, 0, width, height);

      // Fond crème pour le canvas (autour de la roue)
      ctx.save();
      ctx.fillStyle = "#F5EFE7";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(rotationRef.current);

      for (let i = 0; i < segmentCount; i += 1) {
        const start = -Math.PI / 2 + i * segmentAngle;
        const end = start + segmentAngle;
        const prize = safePrizes[i];
        const isLoss = prize?.name?.trim().toLowerCase() === "perdu" || prize?.value?.trim().toLowerCase() === "perdu";

        // Remplissage blanc du segment
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius, start, end, false);
        ctx.arc(0, 0, innerRadius, end, start, true);
        ctx.closePath();
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.restore();

        // Hachures pour les segments "Perdu" (croquis plus dense)
        if (isLoss) {
          ctx.save();
          ctx.strokeStyle = "rgba(17, 24, 39, 0.55)";
          ctx.lineWidth = Math.max(0.6, size * 0.003);
          ctx.lineCap = "round";
          hatchSegment(ctx, start, end, radius, innerRadius, segmentAngle / 14);
          ctx.restore();
        } else if (prize) {
          // Hachures très légères pour les segments gagnants
          ctx.save();
          ctx.strokeStyle = "rgba(17, 24, 39, 0.18)";
          ctx.lineWidth = Math.max(0.5, size * 0.0024);
          ctx.lineCap = "round";
          hatchSegment(ctx, start, end, radius, innerRadius, segmentAngle / 18);
          ctx.restore();
        }

        // Bordures tremblées du segment (deux rayons + deux arcs)
        ctx.save();
        ctx.strokeStyle = wheelBorderColor;
        ctx.lineWidth = strokeW;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        roughLine(ctx, 0, 0, radius * Math.cos(start), radius * Math.sin(start), 0.8);
        ctx.stroke();
        ctx.beginPath();
        roughLine(ctx, 0, 0, radius * Math.cos(end), radius * Math.sin(end), 0.8);
        ctx.stroke();
        ctx.beginPath();
        roughArc(ctx, 0, 0, radius, start, end, 0.7);
        ctx.stroke();
        ctx.beginPath();
        roughArc(ctx, 0, 0, innerRadius, end, start, 0.7);
        ctx.stroke();
        ctx.restore();

        // Label + emoji
        const label = prize ? truncateLabel(getPrizeLabel(prize), 16) : "";
        const emoji = sanitizeEmoji(prize?.emoji);
        if (label || emoji) {
          const mid = start + segmentAngle / 2;
          const textRadius = (radius + innerRadius) / 2;
          const tx = textRadius * Math.cos(mid);
          const ty = textRadius * Math.sin(mid);

          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(mid + Math.PI / 2);
          ctx.fillStyle = isLoss ? lossSegmentTextColor : segmentTextColor;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const emojiSize = Math.max(16, size * 0.05);
          const labelSize = Math.max(11, size * 0.028);
          const yOffset = emoji ? labelSize * 0.6 : 0;

          if (emoji) {
            ctx.font = `700 ${emojiSize}px "Caveat", "Kalam", "Patrick Hand", "Comic Sans MS", cursive`;
            ctx.fillText(emoji, 0, -yOffset, radius);
          }

          if (label) {
            // Texte manuscrit : double passe pour effet "crayon"
            ctx.font = `700 ${labelSize}px "Caveat", "Kalam", "Patrick Hand", "Comic Sans MS", cursive`;
            ctx.fillText(label, 0, yOffset, radius);
            ctx.globalAlpha = 0.35;
            ctx.fillText(label, jitterFor(i, 1.3) * 1.2, yOffset + jitterFor(i, 2.1) * 1.2, radius);
            ctx.globalAlpha = 1;
          }
          ctx.restore();
        }
      }

      ctx.restore();

      // Cercle extérieur tremblé (double passe)
      ctx.save();
      ctx.strokeStyle = wheelBorderColor;
      ctx.lineWidth = outlineW;
      ctx.lineCap = "round";
      ctx.beginPath();
      roughArc(ctx, centerX, centerY, radius + outlineW * 0.4, 0, TAU, 1.1);
      ctx.stroke();
      ctx.beginPath();
      roughArc(ctx, centerX, centerY, radius, 0, TAU, 0.9);
      ctx.stroke();
      ctx.restore();

      // Cercle intérieur tremblé
      ctx.save();
      ctx.strokeStyle = wheelBorderColor;
      ctx.lineWidth = outlineW;
      ctx.lineCap = "round";
      ctx.beginPath();
      roughArc(ctx, centerX, centerY, innerRadius, 0, TAU, 0.9);
      ctx.stroke();
      ctx.restore();

      // Petits "ampoules" tremblées tout autour (style manège)
      ctx.save();
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = wheelBorderColor;
      ctx.lineWidth = Math.max(1, size * 0.004);
      const bulbCount = 16;
      for (let i = 0; i < bulbCount; i += 1) {
        const a = (i / bulbCount) * TAU;
        const r = radius + outlineW * 1.3;
        const x = centerX + r * Math.cos(a);
        const y = centerY + r * Math.sin(a);
        const br = Math.max(3, size * 0.014);
        ctx.beginPath();
        roughArc(ctx, x, y, br, 0, TAU, 0.6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Pointeur (flèche) en haut de la roue, dessiné à la main
      ctx.save();
      ctx.translate(centerX, centerY - radius - outlineW * 1.8);
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = wheelBorderColor;
      ctx.lineWidth = Math.max(1.2, size * 0.005);
      ctx.lineJoin = "round";
      const pw = Math.max(10, size * 0.05);
      const ph = Math.max(14, size * 0.07);
      ctx.beginPath();
      ctx.moveTo(jitterFor(1, 1) * 0.6, -ph);
      roughLine(ctx, 0, -ph, -pw, ph * 0.4, 0.6);
      roughLine(ctx, -pw, ph * 0.4, pw, ph * 0.4, 0.6);
      roughLine(ctx, pw, ph * 0.4, 0, -ph, 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }, [lossSegmentTextColor, pointerColor, safePrizes, segmentAngle, segmentCount, segmentTextColor, wheelBorderColor]);

    const resizeCanvas = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      draw();
    }, [draw]);

    const setInternalState = useCallback((next: FortuneWheelState) => {
      stateRef.current = next;
      setState(next);
      onStateChange?.(next);
    }, [onStateChange]);

    const reset = useCallback(() => {
      stopAnimation();
      winnerIndexRef.current = null;
      isDeceleratingRef.current = false;
      speedRef.current = 0;
      rotationRef.current = 0;
      setInternalState("IDLE");
      draw();
    }, [draw, setInternalState, stopAnimation]);

    const tickRotation = useCallback(
      (now: number) => {
        if (isDeceleratingRef.current) return;
        const last = lastFrameTimeRef.current ?? now;
        const dt = now - last;
        lastFrameTimeRef.current = now;
        rotationRef.current += speedRef.current * dt;
        draw();
        rafIdRef.current = window.requestAnimationFrame(tickRotation);
      },
      [draw],
    );

    const startSlow = useCallback(() => {
      if (safePrizes.length < 2) return;
      if (isDeceleratingRef.current) return;
      speedRef.current = TAU / 9000;
      setInternalState("SLOW");
      if (rafIdRef.current === null) rafIdRef.current = window.requestAnimationFrame(tickRotation);
    }, [safePrizes.length, setInternalState, tickRotation]);

    const startFast = useCallback(() => {
      if (safePrizes.length < 2) return;
      if (isDeceleratingRef.current) return;
      speedRef.current = TAU / 1200;
      setInternalState("FAST");
      if (rafIdRef.current === null) rafIdRef.current = window.requestAnimationFrame(tickRotation);
    }, [safePrizes.length, setInternalState, tickRotation]);

    const stop = useCallback(() => {
      if (safePrizes.length < 2) return;
      if (isDeceleratingRef.current) return;
      if (stateRef.current !== "FAST") return;

      isDeceleratingRef.current = true;
      speedRef.current = 0;

      const targetIndex = pickWeightedIndex(safePrizes);
      winnerIndexRef.current = targetIndex;

      const desiredNormalized = normalizeAngle(-((targetIndex + 0.5) * segmentAngle));
      const currentNormalized = normalizeAngle(rotationRef.current);
      const delta = normalizeAngle(desiredNormalized - currentNormalized);

      const spins = 3 + Math.floor(Math.random() * 3);
      const start = rotationRef.current;
      const end = start + spins * TAU + delta;
      const durationMs = 2400 + Math.floor(Math.random() * 1600);
      const startTime = performance.now();

      const tick = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        rotationRef.current = start + (end - start) * easeOutQuart(t);
        draw();
        if (t < 1) {
          rafIdRef.current = window.requestAnimationFrame(tick);
          return;
        }
        stopAnimation();
        isDeceleratingRef.current = false;
        setInternalState("IDLE");
        const idx = winnerIndexRef.current ?? targetIndex;
        const prize = safePrizes[idx];
        if (prize) onSpinEnd?.({ prize, index: idx });
      };

      stopAnimation();
      rafIdRef.current = window.requestAnimationFrame(tick);
    }, [draw, onSpinEnd, safePrizes, segmentAngle, setInternalState, stopAnimation]);

    useImperativeHandle(
      ref,
      () => ({
        startSlow,
        startFast,
        stop,
        reset,
        getState: () => stateRef.current,
      }),
      [reset, startFast, startSlow, stop],
    );

    useEffect(() => {
      resizeCanvas();
      const onResize = () => resizeCanvas();
      window.addEventListener("resize", onResize);
      return () => {
        window.removeEventListener("resize", onResize);
        stopAnimation();
      };
    }, [resizeCanvas, stopAnimation]);

    useEffect(() => {
      if (!isDeceleratingRef.current) draw();
    }, [draw, safePrizes]);

    return (
      <div className={cn("relative w-full aspect-square", className)}>
        <svg
          aria-hidden="true"
          focusable="false"
          width="0"
          height="0"
          style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
        >
          <defs>
            <filter id="fortuneWheelSketch" x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" />
            </filter>
          </defs>
        </svg>
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          aria-label="Roue de la fortune"
          role="img"
          style={{ filter: "url(#fortuneWheelSketch)" }}
        />
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true" />
        <span className="sr-only">État : {state}</span>
      </div>
    );
  },
);

FortuneWheelCanvas.displayName = "FortuneWheelCanvas";
