"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Decorative QR-style pattern (not scannable): three finder squares plus
// deterministic pseudo-random modules, so it looks like a real pass code.
const SIZE = 25;

function isQuietAroundFinder(x: number, y: number) {
  const near = (ox: number, oy: number) => x >= ox - 1 && x <= ox + 7 && y >= oy - 1 && y <= oy + 7;
  return near(0, 0) || near(SIZE - 7, 0) || near(0, SIZE - 7);
}

const MODULES: [number, number][] = [];
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    if (isQuietAroundFinder(x, y)) continue;
    const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    if (h - Math.floor(h) > 0.52) MODULES.push([x, y]);
  }
}

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={7} height={7} />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} />
    </g>
  );
}

export function QrMock({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={className} shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <Finder x={0} y={0} />
      <Finder x={SIZE - 7} y={0} />
      <Finder x={0} y={SIZE - 7} />
      {MODULES.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />
      ))}
    </svg>
  );
}

// Real, scannable QR code for a URL (rendered client-side by the qrcode library).
export function RealQr({ value, className }: { value: string; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: "svg", margin: 0, color: { dark: "#201e1d", light: "#ffffff" } }).then((s) => alive && setSvg(s));
    return () => {
      alive = false;
    };
  }, [value]);
  // The SVG string comes from the qrcode library, not from user input.
  return <span className={cn("block [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
}
