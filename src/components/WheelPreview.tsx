import React, { useMemo } from "react";
import type { AdminGameSnapshot } from "../lib/adminGame";

interface WheelPreviewProps {
  snapshot: AdminGameSnapshot | null;
  logoDataUrl: string | null;
  size?: number;
}

export const WheelPreview: React.FC<WheelPreviewProps> = ({ snapshot, logoDataUrl, size = 280 }) => {
  const wheelData = useMemo(() => {
    if (!snapshot) return null;

    const prizes = snapshot.prizes || [];
    const segments = prizes
      .filter((p) => p.name?.toLowerCase() !== "perdu")
      .map((p) => ({
        name: p.label || p.name || "?",
        win: true,
      }));

    // Ajoute un segment PERDU
    if (snapshot.wheel?.lossProbabilityPct && snapshot.wheel.lossProbabilityPct > 0) {
      segments.push({ name: "PERDU", win: false });
    }

    // Force 8 segments en alternance
    const normalized = [];
    for (let i = 0; i < 8; i += 1) {
      const src = segments[i % segments.length];
      normalized.push({
        label: src.name.toUpperCase(),
        win: src.win,
        color: i % 2 === 0 ? "#111827" : "#F5F5F5",
      });
    }

    return normalized;
  }, [snapshot]);

  if (!wheelData || wheelData.length === 0) return null;

  const centerX = size / 2;
  const centerY = size / 2;
  const radius = size * 0.38;
  const segmentCount = wheelData.length;
  const segmentAngle = (2 * Math.PI) / segmentCount;

  const paths = wheelData.map((segment, i) => {
    const startAngle = i * segmentAngle - Math.PI / 2;
    const endAngle = (i + 1) * segmentAngle - Math.PI / 2;

    const x1 = centerX + radius * Math.cos(startAngle);
    const y1 = centerY + radius * Math.sin(startAngle);
    const x2 = centerX + radius * Math.cos(endAngle);
    const y2 = centerY + radius * Math.sin(endAngle);

    const largeArc = segmentAngle > Math.PI ? 1 : 0;

    const pathData = [
      `M ${centerX} ${centerY}`,
      `L ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      "Z",
    ].join(" ");

    const midAngle = startAngle + segmentAngle / 2;
    const midAngleDeg = (midAngle * 180) / Math.PI;
    const labelRadius = radius * 0.72;
    const labelX = centerX + labelRadius * Math.cos(midAngle);
    const labelY = centerY + labelRadius * Math.sin(midAngle);

    return { pathData, segment, labelX, labelY, midAngleDeg, i };
  });

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="drop-shadow-lg">
      {/* Segments */}
      {paths.map(({ pathData, segment, i }) => (
        <path
          key={`segment-${i}`}
          d={pathData}
          fill={segment.color}
          stroke="#111827"
          strokeWidth="1.5"
          strokeLinejoin="miter"
        />
      ))}

      {/* Textes des gains */}
      {paths.map(({ segment, labelX, labelY, midAngleDeg, i }) => (
        <g key={`label-${i}`} transform={`rotate(${midAngleDeg} ${centerX} ${centerY})`}>
          <text
            x={labelX}
            y={labelY}
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="Arial, sans-serif"
            fontSize={size * 0.045}
            fontWeight="bold"
            fill={segment.win ? "#111827" : "#F5F5F5"}
            letterSpacing="0.5"
          >
            {segment.label}
          </text>
        </g>
      ))}

      {/* Logo au centre */}
      <circle cx={centerX} cy={centerY} r={size * 0.12} fill="white" stroke="#111827" strokeWidth="2" />

      {logoDataUrl ? (
        <image
          x={centerX - size * 0.1}
          y={centerY - size * 0.1}
          width={size * 0.2}
          height={size * 0.2}
          href={logoDataUrl}
          preserveAspectRatio="xMidYMid slice"
        />
      ) : (
        <circle cx={centerX} cy={centerY} r={size * 0.08} fill="#e5e7eb" />
      )}

      {/* Pointer en haut */}
      <polygon points={`${centerX},${size * 0.02} ${centerX - size * 0.02},${size * 0.08} ${centerX + size * 0.02},${size * 0.08}`} fill="#791F1D" />
    </svg>
  );
};
