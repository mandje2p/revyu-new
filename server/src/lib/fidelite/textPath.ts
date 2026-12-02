// Texte → tracé SVG à partir d'un fichier TrueType, sans police installée sur le serveur.
// Les serveurs de production n'ont aucune police : un <text> SVG y sort vide. Ici chaque lettre est
// lue dans le fichier (tables cmap, hmtx, loca, glyf) et devient un chemin, dessiné comme les tampons.

type Glyph = { advance: number; d: string };

class TrueTypeFont {
  private readonly data: DataView;
  private readonly tables = new Map<string, { offset: number; length: number }>();
  readonly unitsPerEm: number;
  private readonly longLoca: boolean;
  private readonly numberOfHMetrics: number;
  private readonly cmap = new Map<number, number>();
  private readonly cache = new Map<number, Glyph>();

  constructor(bytes: Buffer) {
    this.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = this.u16(4);
    for (let i = 0; i < count; i++) {
      const at = 12 + i * 16;
      const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => this.data.getUint8(at + k)));
      this.tables.set(tag, { offset: this.u32(at + 8), length: this.u32(at + 12) });
    }
    const head = this.table("head");
    this.unitsPerEm = this.u16(head + 18);
    this.longLoca = this.i16(head + 50) === 1;
    this.numberOfHMetrics = this.u16(this.table("hhea") + 34);
    this.readCmap();
  }

  private u16 = (at: number) => this.data.getUint16(at);
  private i16 = (at: number) => this.data.getInt16(at);
  private u32 = (at: number) => this.data.getUint32(at);

  private table(tag: string) {
    const t = this.tables.get(tag);
    if (!t) throw new Error(`Table ${tag} absente de la police`);
    return t.offset;
  }

  /** Correspondance caractère → glyphe (sous-tables Unicode de format 4 ou 12). */
  private readCmap() {
    const base = this.table("cmap");
    const subtables = this.u16(base + 2);
    let best = -1;
    let bestFormat = 0;
    for (let i = 0; i < subtables; i++) {
      const platform = this.u16(base + 4 + i * 8);
      const encoding = this.u16(base + 6 + i * 8);
      const offset = base + this.u32(base + 8 + i * 8);
      const format = this.u16(offset);
      const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
      if (unicode && (format === 12 || (format === 4 && bestFormat !== 12))) {
        best = offset;
        bestFormat = format;
      }
    }
    if (best < 0) throw new Error("Pas de table Unicode dans la police");
    if (bestFormat === 4) {
      const segX2 = this.u16(best + 6);
      const ends = best + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = this.u16(ends + s * 2);
        const start = this.u16(starts + s * 2);
        const delta = this.i16(deltas + s * 2);
        const rangeAt = ranges + s * 2;
        const range = this.u16(rangeAt);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number;
          if (range === 0) g = (c + delta) & 0xffff;
          else {
            const at = rangeAt + range + (c - start) * 2;
            g = this.u16(at);
            if (g !== 0) g = (g + delta) & 0xffff;
          }
          if (g) this.cmap.set(c, g);
        }
      }
    } else {
      const groups = this.u32(best + 12);
      for (let i = 0; i < groups; i++) {
        const at = best + 16 + i * 12;
        const start = this.u32(at);
        const end = this.u32(at + 4);
        const first = this.u32(at + 8);
        for (let c = start; c <= end; c++) this.cmap.set(c, first + (c - start));
      }
    }
  }

  private advanceOf(glyph: number) {
    const hmtx = this.table("hmtx");
    const i = Math.min(glyph, this.numberOfHMetrics - 1);
    return this.u16(hmtx + i * 4);
  }

  private glyphRange(glyph: number) {
    const loca = this.table("loca");
    const start = this.longLoca ? this.u32(loca + glyph * 4) : this.u16(loca + glyph * 2) * 2;
    const end = this.longLoca ? this.u32(loca + (glyph + 1) * 4) : this.u16(loca + (glyph + 1) * 2) * 2;
    return { start: this.table("glyf") + start, empty: end <= start };
  }

  /** Contours d'un glyphe en coordonnées de police (y vers le haut), décalés de (dx, dy). */
  private contours(glyph: number, dx = 0, dy = 0, depth = 0): string {
    const { start, empty } = this.glyphRange(glyph);
    if (empty || depth > 4) return "";
    const contourCount = this.i16(start);
    if (contourCount < 0) {
      // Glyphe composé (ex. « é » = « e » + accent) : chaque morceau, décalé.
      let at = start + 10;
      let d = "";
      for (;;) {
        const flags = this.u16(at);
        const part = this.u16(at + 2);
        at += 4;
        let x: number;
        let y: number;
        if (flags & 0x1) {
          x = this.i16(at);
          y = this.i16(at + 2);
          at += 4;
        } else {
          x = this.data.getInt8(at);
          y = this.data.getInt8(at + 1);
          at += 2;
        }
        if (flags & 0x8) at += 2;
        else if (flags & 0x40) at += 4;
        else if (flags & 0x80) at += 8;
        d += this.contours(part, dx + x, dy + y, depth + 1);
        if (!(flags & 0x20)) break;
      }
      return d;
    }
    const ends: number[] = [];
    for (let i = 0; i < contourCount; i++) ends.push(this.u16(start + 10 + i * 2));
    const pointCount = (ends.at(-1) ?? -1) + 1;
    let at = start + 10 + contourCount * 2;
    at += 2 + this.u16(at); // instructions
    const flags: number[] = [];
    while (flags.length < pointCount) {
      const f = this.data.getUint8(at++);
      flags.push(f);
      if (f & 0x8) {
        const repeat = this.data.getUint8(at++);
        for (let r = 0; r < repeat; r++) flags.push(f);
      }
    }
    const coords = (short: number, same: number) => {
      const values: number[] = [];
      let v = 0;
      for (const f of flags) {
        if (f & short) {
          const n = this.data.getUint8(at++);
          v += f & same ? n : -n;
        } else if (!(f & same)) {
          v += this.i16(at);
          at += 2;
        }
        values.push(v);
      }
      return values;
    };
    const xs = coords(0x2, 0x10);
    const ys = coords(0x4, 0x20);
    let d = "";
    let first = 0;
    for (const last of ends) {
      const pts = [];
      for (let i = first; i <= last; i++) pts.push({ x: xs[i] + dx, y: ys[i] + dy, on: (flags[i] & 1) === 1 });
      first = last + 1;
      if (!pts.length) continue;
      // Point de départ sur la courbe (milieu de deux points de contrôle si besoin).
      const n = pts.length;
      let startIndex = pts.findIndex((p) => p.on);
      let begin: { x: number; y: number };
      if (startIndex < 0) {
        begin = { x: (pts[0].x + pts[n - 1].x) / 2, y: (pts[0].y + pts[n - 1].y) / 2 };
        startIndex = 0;
      } else {
        begin = pts[startIndex];
        startIndex += 1;
      }
      d += `M${begin.x} ${-begin.y}`;
      let control: { x: number; y: number } | null = null;
      for (let k = 0; k < n; k++) {
        const p = pts[(startIndex + k) % n];
        if (p.on) {
          d += control ? `Q${control.x} ${-control.y} ${p.x} ${-p.y}` : `L${p.x} ${-p.y}`;
          control = null;
        } else {
          if (control) {
            const mid = { x: (control.x + p.x) / 2, y: (control.y + p.y) / 2 };
            d += `Q${control.x} ${-control.y} ${mid.x} ${-mid.y}`;
          }
          control = p;
        }
      }
      d += control ? `Q${control.x} ${-control.y} ${begin.x} ${-begin.y}Z` : "Z";
    }
    return d;
  }

  glyph(char: number): Glyph {
    const id = this.cmap.get(char) ?? this.cmap.get(0x3f) ?? 0; // inconnu : « ? »
    const known = this.cache.get(id);
    if (known) return known;
    const g = { advance: this.advanceOf(id), d: this.contours(id) };
    this.cache.set(id, g);
    return g;
  }
}

const fonts = new Map<string, TrueTypeFont>();

/** Charge une police une seule fois (base64 du fichier .ttf). */
export function fontFrom(key: string, base64: string) {
  let font = fonts.get(key);
  if (!font) {
    font = new TrueTypeFont(Buffer.from(base64, "base64"));
    fonts.set(key, font);
  }
  return font;
}

/**
 * Le texte en un `<path>` SVG : `x` à gauche, `baseline` la ligne de base, `size` en pixels.
 * Réduit pour tenir dans `maxWidth`. Renvoie aussi la largeur obtenue.
 */
export function textPath(font: TrueTypeFont, text: string, opts: { x: number; baseline: number; size: number; fill: string; opacity?: number; maxWidth?: number }) {
  const glyphs = [...text].map((c) => font.glyph(c.codePointAt(0) ?? 0x3f));
  const units = glyphs.reduce((w, g) => w + g.advance, 0);
  let scale = opts.size / font.unitsPerEm;
  if (opts.maxWidth && units * scale > opts.maxWidth) scale = opts.maxWidth / units;
  let pen = 0;
  const parts: string[] = [];
  for (const g of glyphs) {
    if (g.d) parts.push(`<path transform="translate(${pen} 0)" d="${g.d}"/>`);
    pen += g.advance;
  }
  const opacity = opts.opacity !== undefined && opts.opacity < 1 ? ` fill-opacity="${opts.opacity}"` : "";
  const svg = `<g transform="translate(${opts.x} ${opts.baseline}) scale(${scale})" fill="${opts.fill}"${opacity}>${parts.join("")}</g>`;
  return { svg, width: units * scale };
}
