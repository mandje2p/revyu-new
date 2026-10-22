import { useEffect, useMemo, useRef, useState } from "react";
import { PlayIcon } from "lucide-react";
import type { AdminGameSnapshot } from "../../lib/adminGame";
import { buildWheelSegments } from "../WheelPreview";
import { Button } from "./Button";

type WheelSpinPreviewProps = {
  snapshot: AdminGameSnapshot | null;
  logoDataUrl: string | null;
  /** Diamètre maximal en px. */
  size?: number;
  /** Affiche le bouton « Faire tourner ». */
  showSpinButton?: boolean;
  /** Chaque nouvelle valeur lance un tour (pour un bouton « Jouer » placé ailleurs). */
  spinSignal?: number;
};

const BORDEAUX = "#7B1F1F";
const CREAM = "#FBF4EB";
/** Logo par défaut au centre de la roue (même fichier que `public/fortune-wheel.html`). */
export const DEFAULT_WHEEL_LOGO = "/landing/nina-head.png";

/**
 * Aperçu de la roue aux couleurs Nina (segments bordeaux / crème, libellés des gains),
 * avec un bouton « Faire tourner » purement visuel (aucun tirage n'est enregistré).
 */
export const WheelSpinPreview = ({ snapshot, logoDataUrl, size = 380, showSpinButton = true, spinSignal }: WheelSpinPreviewProps) => {
  const [rotation, setRotation] = useState(0);
  const segments = useMemo(() => buildWheelSegments(snapshot, [BORDEAUX, CREAM]), [snapshot]);

  const view = 400;
  const c = view / 2;
  const radius = 182;
  const count = segments.length;
  const angle = (2 * Math.PI) / count;

  const spin = () => {
    // Plusieurs tours + un arrêt aléatoire, purement décoratif.
    setRotation((current) => current + 1440 + Math.floor(Math.random() * 360));
  };

  const lastSignal = useRef(spinSignal);
  useEffect(() => {
    if (spinSignal === lastSignal.current) return;
    lastSignal.current = spinSignal;
    spin();
  }, [spinSignal]);

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-full" style={{ maxWidth: size }}>
        <svg viewBox={`0 0 ${view} ${view}`} className="h-auto w-full" role="img" aria-label="Aperçu de la roue">
          <circle cx={c} cy={c} r={radius + 12} fill={BORDEAUX} />
          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: "50% 50%",
              transformBox: "view-box",
              transition: "transform 3.2s cubic-bezier(.2,.7,.2,1)",
            }}
          >
            {segments.map((segment, i) => {
              const start = i * angle - Math.PI / 2;
              const end = start + angle;
              const x1 = c + radius * Math.cos(start);
              const y1 = c + radius * Math.sin(start);
              const x2 = c + radius * Math.cos(end);
              const y2 = c + radius * Math.sin(end);
              const mid = start + angle / 2;
              const lx = c + radius * 0.62 * Math.cos(mid);
              const ly = c + radius * 0.62 * Math.sin(mid);
              // Texte orienté le long du rayon, retourné sur la moitié gauche pour rester lisible.
              const radial = (mid * 180) / Math.PI;
              const normalized = ((radial % 360) + 360) % 360;
              const deg = normalized > 90 && normalized < 270 ? radial + 180 : radial;
              const textColor = segment.color === BORDEAUX ? CREAM : BORDEAUX;
              const label = segment.label.length > 13 ? `${segment.label.slice(0, 12)}…` : segment.label;
              return (
                <g key={i}>
                  <path
                    d={`M ${c} ${c} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`}
                    fill={segment.color}
                  />
                  {label ? (
                    <text
                      x={lx}
                      y={ly}
                      fill={textColor}
                      fontFamily="Figtree, system-ui, sans-serif"
                      fontWeight={800}
                      fontSize={14}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${deg} ${lx} ${ly})`}
                    >
                      {label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
          <circle cx={c} cy={c} r={radius * 0.27} fill={BORDEAUX} />
          <circle cx={c} cy={c} r={radius * 0.23} fill={CREAM} />
          {/* Sans logo personnalisé : la tête Nina par défaut (comme sur la roue publique). */}
          <image
            x={c - radius * 0.17}
            y={c - radius * 0.17}
            width={radius * 0.34}
            height={radius * 0.34}
            href={logoDataUrl || DEFAULT_WHEEL_LOGO}
            preserveAspectRatio="xMidYMid meet"
          />
          <path d={`M ${c - 13} ${c - radius - 16} L ${c + 13} ${c - radius - 16} L ${c} ${c - radius + 10} Z`} fill="#201e1d" />
        </svg>
      </div>
      {showSpinButton ? (
        <Button variant="secondary" onClick={spin}>
          <PlayIcon className="h-4 w-4" fill="currentColor" strokeWidth={2.5} />
          Faire tourner
        </Button>
      ) : null}
    </div>
  );
};
