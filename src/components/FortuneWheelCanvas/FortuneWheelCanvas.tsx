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
      wheelBorderColor = "#C4BAD9",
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

      ctx.clearRect(0, 0, width, height);

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(rotationRef.current);

      for (let i = 0; i < segmentCount; i += 1) {
        const start = -Math.PI / 2 + i * segmentAngle;
        const end = start + segmentAngle;

        const prize = safePrizes[i];
        const fill =
          prize?.color ??
          (i % 2 === 0 ? "rgba(255,255,255,1)" : "rgba(209,213,219,1)");

        ctx.beginPath();
        ctx.arc(0, 0, radius, start, end, false);
        ctx.arc(0, 0, innerRadius, end, start, true);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();

        ctx.strokeStyle = wheelBorderColor;
        ctx.lineWidth = Math.max(1, size * 0.006);
        ctx.stroke();

        const label = prize ? truncateLabel(getPrizeLabel(prize), 16) : "";
        const emoji = sanitizeEmoji(prize?.emoji);
        if (label || emoji) {
          const isLossSegment = prize?.name?.trim().toLowerCase() === "perdu" || prize?.value?.trim().toLowerCase() === "perdu";
          const mid = start + segmentAngle / 2;
          const textRadius = (radius + innerRadius) / 2;
          const tx = textRadius * Math.cos(mid);
          const ty = textRadius * Math.sin(mid);

          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(mid + Math.PI / 2);
          ctx.fillStyle = isLossSegment ? lossSegmentTextColor : segmentTextColor;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const emojiSize = Math.max(16, size * 0.05);
          const labelSize = Math.max(11, size * 0.028);
          const yOffset = emoji ? labelSize * 0.6 : 0;

          if (emoji) {
            ctx.font = `800 ${emojiSize}px Inter, ui-sans-serif, system-ui`;
            ctx.fillText(emoji, 0, -yOffset, radius);
          }

          if (label) {
            ctx.font = `800 ${labelSize}px Inter, ui-sans-serif, system-ui`;
            ctx.fillText(label, 0, yOffset, radius);
          }
          ctx.restore();
        }
      }

      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, TAU);
      ctx.strokeStyle = wheelBorderColor;
      ctx.lineWidth = Math.max(2, size * 0.012);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius, 0, TAU);
      ctx.strokeStyle = wheelBorderColor;
      ctx.lineWidth = Math.max(2, size * 0.012);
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
        <canvas ref={canvasRef} className="w-full h-full" aria-label="Roue de la fortune" role="img" />
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true" />
        <span className="sr-only">État : {state}</span>
      </div>
    );
  },
);

FortuneWheelCanvas.displayName = "FortuneWheelCanvas";
