import { useMemo, useState } from "react";
import { XIcon } from "lucide-react";
import { Button } from "../ui/button";

interface FortuneWheelGameProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

type Prize = {
  id: string;
  name: string;
  probability: number;
  type: "percentage" | "item" | "freebie";
  value: string;
};

const normalizeRotation = (rotation: number) => {
  const r = rotation % 360;
  return r < 0 ? r + 360 : r;
};

const pickWeightedIndex = (items: Prize[]) => {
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

const getPrizeLabel = (prize: Prize) => {
  if (prize.type === "percentage") {
    if (prize.name?.includes("%")) return prize.name;
    return `${prize.value}%`;
  }
  if (prize.value?.trim()) return prize.value;
  return prize.name;
};

export const FortuneWheelGame = ({ isOpen, onClose, gameData }: FortuneWheelGameProps): JSX.Element | null => {
  const prizes = useMemo<Prize[]>(() => {
    const p = Array.isArray(gameData?.prizes) ? (gameData.prizes as Prize[]) : [];
    if (p.length) return p;
    return [
      { id: "1", name: "Boisson", probability: 20, type: "item", value: "Boisson" },
      { id: "2", name: "Burger", probability: 20, type: "item", value: "Burger" },
      { id: "3", name: "-15%", probability: 15, type: "percentage", value: "15" },
      { id: "4", name: "-10%", probability: 15, type: "percentage", value: "10" },
      { id: "5", name: "Dessert", probability: 15, type: "item", value: "Dessert" },
      { id: "6", name: "Perdu", probability: 15, type: "freebie", value: "Perdu" },
    ];
  }, [gameData?.prizes]);

  const segmentCount = Math.max(2, prizes.length);
  const segmentAngle = 360 / segmentCount;

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);

  const wheelColor = typeof gameData?.wheelColor === "string" ? gameData.wheelColor : "#ff0000";

  const currentHighlightedIndex = useMemo(() => {
    const normalized = normalizeRotation(rotation);
    const idx = Math.floor((360 - normalized + segmentAngle / 2) / segmentAngle) % segmentCount;
    return idx;
  }, [rotation, segmentAngle, segmentCount]);

  const highlightedPrize = prizes[winnerIndex ?? currentHighlightedIndex];
  const highlightedLabel = highlightedPrize ? getPrizeLabel(highlightedPrize) : "";

  const spinWheel = () => {
    if (isSpinning || segmentCount < 2) return;

    const targetIndex = pickWeightedIndex(prizes);
    const desiredNormalized = normalizeRotation(360 - targetIndex * segmentAngle);
    const currentNormalized = normalizeRotation(rotation);
    const delta = normalizeRotation(desiredNormalized - currentNormalized);
    const spins = 7 + Math.floor(Math.random() * 3);
    const finalRotation = rotation + spins * 360 + delta;

    setIsSpinning(true);
    setWinnerIndex(null);
    setRotation(finalRotation);

    window.setTimeout(() => {
      setIsSpinning(false);
      setWinnerIndex(targetIndex);
    }, 4100);
  };

  const centerX = 200;
  const centerY = 200;
  const radius = 155;

  const selectorWedgePath = useMemo(() => {
    const wedge = Math.min(segmentAngle, 60);
    const startDeg = -90 - wedge / 2;
    const endDeg = -90 + wedge / 2;
    const start = (startDeg * Math.PI) / 180;
    const end = (endDeg * Math.PI) / 180;
    const x1 = centerX + radius * Math.cos(start);
    const y1 = centerY + radius * Math.sin(start);
    const x2 = centerX + radius * Math.cos(end);
    const y2 = centerY + radius * Math.sin(end);
    const largeArcFlag = wedge > 180 ? 1 : 0;
    return `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
  }, [segmentAngle]);

  const dashedArcPath = useMemo(() => {
    const arcRadius = radius + 18;
    const startDeg = 210;
    const endDeg = 330;
    const start = (startDeg * Math.PI) / 180;
    const end = (endDeg * Math.PI) / 180;
    const x1 = centerX + arcRadius * Math.cos(start);
    const y1 = centerY + arcRadius * Math.sin(start);
    const x2 = centerX + arcRadius * Math.cos(end);
    const y2 = centerY + arcRadius * Math.sin(end);
    return `M ${x1} ${y1} A ${arcRadius} ${arcRadius} 0 0 1 ${x2} ${y2}`;
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-md rounded-[24px] bg-white shadow-2xl overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="text-[14px] font-semibold text-[#2d2d2d] truncate">{gameData?.name ?? "Roue de la Fortune"}</div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center"
          >
            <XIcon className="w-5 h-5 text-[#2d2d2d]" />
          </button>
        </div>

        <div className="px-6 pb-6">
          <div className="text-center">
            <div className="text-[22px] font-extrabold text-[#111827]">
              Bienvenue sur la
            </div>
            <div className="mt-1 text-[22px] font-extrabold text-[#111827] underline decoration-black decoration-2 underline-offset-4">
              Roue de la Fortune !
            </div>
            <div className="mt-4 text-[13px] text-[#111827] leading-5">
              Tournez la roue pour découvrir votre récompense !
              <br />
              Cliquez sur “{gameData?.launchButtonText ?? "Lancer"}” et attendez que la roue s’arrête.
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center">
            <div className="relative w-[340px] h-[340px]">
              <svg viewBox="0 0 400 400" className="w-full h-full">
                <defs>
                  <filter id="wheelShadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#000000" floodOpacity="0.12" />
                  </filter>
                </defs>

                <circle cx={centerX} cy={centerY} r={radius + 28} fill="#ffffff" filter="url(#wheelShadow)" />
                <circle cx={centerX} cy={centerY} r={radius + 22} fill="none" stroke="#e5e7eb" strokeWidth="2" />

                <path d={dashedArcPath} fill="none" stroke="#111827" strokeWidth="8" strokeDasharray="18 18" strokeLinecap="round" />

                <g
                  style={{
                    transformOrigin: `${centerX}px ${centerY}px`,
                    transform: `rotate(${rotation}deg)`,
                    transition: isSpinning ? "transform 4000ms cubic-bezier(0.12, 0.9, 0.12, 1)" : undefined,
                  }}
                >
                  {Array.from({ length: segmentCount }).map((_, index) => {
                    const startAngle = (index * segmentAngle * Math.PI) / 180;
                    const endAngle = ((index + 1) * segmentAngle * Math.PI) / 180;
                    const x1 = centerX + radius * Math.cos(startAngle);
                    const y1 = centerY + radius * Math.sin(startAngle);
                    const x2 = centerX + radius * Math.cos(endAngle);
                    const y2 = centerY + radius * Math.sin(endAngle);
                    const largeArcFlag = segmentAngle > 180 ? 1 : 0;
                    const pathData = `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

                    const label = prizes[index] ? getPrizeLabel(prizes[index]) : "";
                    const mid = startAngle + (endAngle - startAngle) / 2;
                    const textRadius = radius * 0.72;
                    const tx = centerX + textRadius * Math.cos(mid);
                    const ty = centerY + textRadius * Math.sin(mid);
                    const rotateDeg = (mid * 180) / Math.PI + 90;

                    return (
                      <g key={index}>
                        <path d={pathData} fill={index % 2 === 0 ? "#ffffff" : "#d1d5db"} />
                        <text
                          x={tx}
                          y={ty}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={label.length > 8 ? 18 : 22}
                          fill="#111827"
                          fontWeight={800}
                          fontFamily="Montserrat, ui-sans-serif, system-ui"
                          transform={`rotate(${rotateDeg}, ${tx}, ${ty})`}
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}
                </g>

                <path d={selectorWedgePath} fill={wheelColor} />
                <text
                  x={centerX}
                  y={centerY - radius * 0.48}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={22}
                  fill="#ffffff"
                  fontWeight={900}
                  fontFamily="Montserrat, ui-sans-serif, system-ui"
                  transform={`rotate(90, ${centerX}, ${centerY - radius * 0.48})`}
                >
                  {highlightedLabel}
                </text>

                <g transform={`translate(${centerX}, ${centerY + radius - 6})`}>
                  <polygon points="-18,0 18,0 0,28" fill="#ffffff" />
                </g>
              </svg>

              <button
                type="button"
                onClick={spinWheel}
                disabled={isSpinning}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[104px] h-[104px] rounded-full bg-black text-white font-extrabold text-[16px] shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {gameData?.launchButtonText ?? "Lancer"}
              </button>
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[126px] h-[126px] rounded-full border-[10px] border-white pointer-events-none shadow-md" />
            </div>
          </div>

          {winnerIndex !== null && (
            <div className="mt-5 rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-center">
              <div className="text-[12px] text-[#6b7280]">Résultat</div>
              <div className="text-[18px] font-extrabold text-[#111827]">{highlightedLabel}</div>
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <Button
              onClick={spinWheel}
              disabled={isSpinning}
              className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-6 py-3 h-auto"
            >
              {isSpinning ? "En cours..." : "Relancer"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
