import type { PassEffect } from "@/components/sites/dashboard/store";

// Decorative background effects for the stamp strip of the loyalty card, drawn as SVG.
// The real Apple Wallet pass draws the same shapes (server/src/lib/fidelite/passEffects.ts is
// a copy, checked by a server test). Apple allows only a flat colour behind a store card,
// so the effect lives in the strip, under the stamps.

export const PASS_EFFECTS: { value: PassEffect; label: string }[] = [
  { value: "none", label: "Aucun" },
  { value: "stripes", label: "Rayures" },
  { value: "dots", label: "Pois" },
  { value: "waves", label: "Vagues" },
  { value: "glow", label: "Halo" },
  { value: "confetti", label: "Confettis" },
  { value: "halftone", label: "Trame BD" },
  { value: "rays", label: "Rayons BD" },
  { value: "paper", label: "Papier vieilli" },
  { value: "bubbles", label: "Bulles BD" },
  { value: "beans", label: "Grains de café" },
  { value: "gingham", label: "Vichy" },
  { value: "cups", label: "Petites tasses" },
  { value: "sparkles", label: "Étincelles" },
  { value: "hearts", label: "Cœurs" },
  { value: "snow", label: "Flocons" },
];

// A repeating tile: `content` is drawn in a size×size cell, the second row shifted by half a cell.
function tile(size: number, content: string, rotate = 0) {
  return `<defs><pattern id="fx" width="${size}" height="${size * 2}" patternUnits="userSpaceOnUse"${rotate ? ` patternTransform="rotate(${rotate})"` : ""}>
    <g transform="translate(${size / 2} ${size / 2})">${content}</g>
    <g transform="translate(${size} ${size * 1.5})">${content}</g><g transform="translate(0 ${size * 1.5})">${content}</g>
  </pattern></defs>`;
}
const fill = (w: number, h: number) => `<rect width="${w}" height="${h}" fill="url(#fx)"/>`;

// Small deterministic random so confetti stay in the same place on every render.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** SVG shapes (no <svg> wrapper) for an effect, in `tone` (light or dark) over a w×h area. */
export function effectShapes(effect: PassEffect | undefined, w: number, h: number, tone: string) {
  const s = Math.max(w, h) / 300; // keeps the motif the same size at any resolution
  switch (effect) {
    case "stripes":
      return `<defs><pattern id="fx" width="${28 * s}" height="${28 * s}" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
        <rect width="${12 * s}" height="${28 * s}" fill="${tone}" fill-opacity="0.18"/></pattern></defs>
        <rect width="${w}" height="${h}" fill="url(#fx)"/>`;
    case "dots":
      return `<defs><pattern id="fx" width="${18 * s}" height="${18 * s}" patternUnits="userSpaceOnUse">
        <circle cx="${9 * s}" cy="${9 * s}" r="${2.6 * s}" fill="${tone}" fill-opacity="0.28"/></pattern></defs>
        <rect width="${w}" height="${h}" fill="url(#fx)"/>`;
    case "waves": {
      const paths = Array.from({ length: 5 }, (_, i) => {
        const y = (h / 5) * (i + 0.6);
        const a = 14 * s;
        return `<path d="M0 ${y} C ${w * 0.25} ${y - a}, ${w * 0.25} ${y + a}, ${w * 0.5} ${y} S ${w * 0.75} ${y - a}, ${w} ${y}" fill="none" stroke="${tone}" stroke-opacity="0.22" stroke-width="${6 * s}"/>`;
      });
      return paths.join("");
    }
    case "glow":
      return `<defs><radialGradient id="fx" cx="85%" cy="0%" r="90%">
        <stop offset="0" stop-color="${tone}" stop-opacity="0.5"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient></defs>
        <rect width="${w}" height="${h}" fill="url(#fx)"/>`;
    case "confetti": {
      const rnd = seeded(7);
      const n = Math.round((w * h) / (1300 * s * s));
      return Array.from({ length: n }, () => {
        const x = rnd() * w;
        const y = rnd() * h;
        const size = (3 + rnd() * 5) * s;
        const rot = Math.round(rnd() * 180);
        return rnd() > 0.5
          ? `<rect x="${x}" y="${y}" width="${size}" height="${size * 0.45}" rx="${size * 0.15}" fill="${tone}" fill-opacity="0.42" transform="rotate(${rot} ${x} ${y})"/>`
          : `<circle cx="${x}" cy="${y}" r="${size * 0.4}" fill="${tone}" fill-opacity="0.36"/>`;
      }).join("");
    }
    case "halftone": {
      // Comic-style halftone (like Nina's hair): dots on a 45° grid, growing from one corner to the other.
      const g = 5.5 * s;
      const out: string[] = [];
      for (let row = 0, y = 0; y < h + g; row++, y += g * 0.866) {
        for (let x = row % 2 ? g / 2 : 0; x < w + g; x += g) {
          const t = Math.min(1, Math.max(0, (x / w) * 0.55 + (1 - y / h) * 0.45));
          const r = g * 0.46 * t;
          if (r > 0.25 * s) out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}"/>`);
        }
      }
      return `<g fill="${tone}" fill-opacity="0.3">${out.join("")}</g>`;
    }
    case "rays": {
      // Comic "burst": alternating wedges spreading from the top-right corner.
      const cx = w * 1.02;
      const cy = -h * 0.15;
      const R = Math.hypot(w, h) * 1.4;
      const n = 22;
      const wedges = Array.from({ length: n }, (_, i) => {
        if (i % 2) return "";
        const a1 = (Math.PI * 2 * i) / n;
        const a2 = (Math.PI * 2 * (i + 1)) / n;
        return `<path d="M${cx} ${cy} L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)} L${cx + R * Math.cos(a2)} ${cy + R * Math.sin(a2)} Z"/>`;
      });
      return `<g fill="${tone}" fill-opacity="0.11">${wedges.join("")}</g>`;
    }
    case "paper": {
      // Old paper: fine grain plus a few faint fibres.
      const rnd = seeded(11);
      const n = Math.round((w * h) / (70 * s * s));
      const grain = Array.from({ length: n }, () => `<circle cx="${(rnd() * w).toFixed(1)}" cy="${(rnd() * h).toFixed(1)}" r="${((0.35 + rnd() * 0.6) * s).toFixed(2)}" fill-opacity="${(0.08 + rnd() * 0.16).toFixed(2)}"/>`);
      const fibres = Array.from({ length: Math.round(n / 40) }, () => {
        const x = rnd() * w;
        const y = rnd() * h;
        const l = (8 + rnd() * 18) * s;
        const a = rnd() * Math.PI;
        return `<line x1="${x}" y1="${y}" x2="${x + l * Math.cos(a)}" y2="${y + l * Math.sin(a)}" stroke="${tone}" stroke-opacity="0.08" stroke-width="${0.6 * s}"/>`;
      });
      return `<g fill="${tone}">${grain.join("")}</g>${fibres.join("")}`;
    }
    case "bubbles": {
      const u = 7 * s;
      const bubble = `<g fill="none" stroke="${tone}" stroke-opacity="0.24" stroke-width="${0.9 * s}" stroke-linejoin="round">
        <path d="M${-u} ${-u * 0.6} h${u * 2} a${u * 0.5} ${u * 0.5} 0 0 1 ${u * 0.5} ${u * 0.5} v${u * 0.7} a${u * 0.5} ${u * 0.5} 0 0 1 ${-u * 0.5} ${u * 0.5} h${-u * 1.1} l${-u * 0.6} ${u * 0.55} l${u * 0.1} ${-u * 0.55} h${-u * 0.4} a${u * 0.5} ${u * 0.5} 0 0 1 ${-u * 0.5} ${-u * 0.5} v${-u * 0.7} a${u * 0.5} ${u * 0.5} 0 0 1 ${u * 0.5} ${-u * 0.5} z"/></g>`;
      return tile(34 * s, bubble, -8) + fill(w, h);
    }
    case "beans": {
      const u = 5 * s;
      const bean = `<g transform="rotate(-35)"><ellipse rx="${u}" ry="${u * 1.4}" fill="${tone}" fill-opacity="0.2"/>
        <path d="M0 ${-u * 1.25} C ${u * 0.55} ${-u * 0.4}, ${-u * 0.55} ${u * 0.4}, 0 ${u * 1.25}" fill="none" stroke="${tone}" stroke-opacity="0.32" stroke-width="${0.8 * s}"/></g>`;
      return tile(24 * s, bean) + fill(w, h);
    }
    case "gingham": {
      const g = 14 * s;
      return `<defs><pattern id="fx" width="${g * 2}" height="${g * 2}" patternUnits="userSpaceOnUse">
        <rect width="${g}" height="${g * 2}" fill="${tone}" fill-opacity="0.09"/>
        <rect width="${g * 2}" height="${g}" fill="${tone}" fill-opacity="0.09"/></pattern></defs>${fill(w, h)}`;
    }
    case "cups": {
      const u = 5.5 * s;
      const cup = `<g fill="${tone}" fill-opacity="0.2"><path d="M${-u} ${-u * 0.6} h${u * 1.7} v${u * 0.9} a${u * 0.85} ${u * 0.85} 0 0 1 ${-u * 1.7} 0 z"/>
        <path d="M${u * 0.7} ${-u * 0.35} h${u * 0.25} a${u * 0.38} ${u * 0.38} 0 0 1 0 ${u * 0.76} h${-u * 0.25}" fill="none" stroke="${tone}" stroke-opacity="0.2" stroke-width="${0.9 * s}"/>
        <rect x="${-u * 1.3}" y="${u * 1.15}" width="${u * 2.3}" height="${u * 0.22}" rx="${u * 0.11}"/></g>`;
      return tile(30 * s, cup) + fill(w, h);
    }
    case "sparkles": {
      const rnd = seeded(23);
      const n = Math.round((w * h) / (1700 * s * s));
      return `<g fill="${tone}">${Array.from({ length: n }, () => {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = (3 + rnd() * 6) * s;
        const k = r * 0.22;
        return `<path fill-opacity="${(0.22 + rnd() * 0.25).toFixed(2)}" d="M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r} Z"/>`;
      }).join("")}</g>`;
    }
    case "hearts": {
      const u = 4.5 * s;
      const heart = `<path fill="${tone}" fill-opacity="0.2" transform="rotate(-12)" d="M0 ${u * 1.1} C ${-u * 1.9} ${-u * 0.1}, ${-u * 1.2} ${-u * 1.6}, 0 ${-u * 0.55} C ${u * 1.2} ${-u * 1.6}, ${u * 1.9} ${-u * 0.1}, 0 ${u * 1.1} Z"/>`;
      return tile(26 * s, heart) + fill(w, h);
    }
    case "snow": {
      const rnd = seeded(31);
      const n = Math.round((w * h) / (1900 * s * s));
      return Array.from({ length: n }, () => {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = (3 + rnd() * 5) * s;
        if (rnd() < 0.35) return `<circle cx="${x}" cy="${y}" r="${r * 0.25}" fill="${tone}" fill-opacity="0.3"/>`;
        const arms = [0, 60, 120].map((a) => {
          const t = (a * Math.PI) / 180;
          return `<line x1="${x - r * Math.cos(t)}" y1="${y - r * Math.sin(t)}" x2="${x + r * Math.cos(t)}" y2="${y + r * Math.sin(t)}"/>`;
        });
        return `<g stroke="${tone}" stroke-opacity="0.32" stroke-width="${0.9 * s}" stroke-linecap="round">${arms.join("")}</g>`;
      }).join("");
    }
    default:
      return "";
  }
}

/** Light tone on dark cards, dark tone on light ones. */
export const effectTone = (ink: string) => (ink === "#201e1d" ? "#201e1d" : "#ffffff");

/** CSS background-image value for the preview, or undefined for no effect. */
export function effectBackground(effect: PassEffect | undefined, ink: string, w = 300, h = 420) {
  const shapes = effectShapes(effect, w, h, effectTone(ink));
  if (!shapes) return undefined;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${shapes}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
