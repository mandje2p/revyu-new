"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ImageUp, Minus, Move, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LogoCrop, PassDesign } from "./store";

// Logo step of the programme wizard: the merchant drags and zooms their logo inside the
// Apple Wallet header frame and the round Google Wallet badge. The original image and the
// crop are kept (to adjust again later); the cropped images are what the passes use.

export const DEFAULT_CROP: LogoCrop = { x: 0, y: 0, zoom: 1 };
const ZOOM = { min: 0.5, max: 3, step: 0.05 };
/** Apple Wallet logo area is 160 × 50 pt: rendered at 3× for sharp iPhone screens. */
const APPLE = { w: 480, h: 150, frameW: 300, frameH: 93.75 };
const GOOGLE = { size: 300, frame: 180 };

/** Reads a picked file as a data URL, scaled down to fit maxW × maxH. */
export function readImage(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        // Photos stay JPEG (lighter); PNG, SVG and WebP become PNG to keep their transparency.
        resolve(canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/** Where the image sits in a w × h frame: contained at zoom 1, centre moved by (x, y) frame widths/heights. */
export function placement(iw: number, ih: number, w: number, h: number, crop: LogoCrop) {
  const scale = Math.min(w / iw, h / ih) * crop.zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  return { left: w / 2 + crop.x * w - dw / 2, top: h / 2 + crop.y * h - dh / 2, width: dw, height: dh };
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** The cropped image as a transparent PNG (what lies outside the frame is cut off). */
async function renderCrop(src: string, crop: LogoCrop, w: number, h: number) {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const p = placement(img.naturalWidth, img.naturalHeight, w, h, crop);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, p.left, p.top, p.width, p.height);
  return canvas.toDataURL("image/png");
}

/** Keeps a cropped image in sync with its source and crop (re-rendered shortly after each change). */
export function useRendered(src: string | undefined, crop: LogoCrop, w: number, h: number, onRendered: (png: string) => void) {
  const latest = useRef(onRendered);
  useEffect(() => {
    latest.current = onRendered;
  });
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const timer = setTimeout(() => {
      renderCrop(src, crop, w, h)
        .then((png) => alive && latest.current(png))
        .catch(() => undefined);
    }, 150);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [src, crop.x, crop.y, crop.zoom, w, h]); // eslint-disable-line react-hooks/exhaustive-deps -- crop compared by value
}

export function CropFrame({ src, crop, onChange, width, height, round }: { src: string; crop: LogoCrop; onChange: (c: LogoCrop) => void; width: number; height: number; round?: boolean }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [moved, setMoved] = useState(false);
  const drag = useRef<{ x: number; y: number; crop: LogoCrop } | null>(null);

  useEffect(() => {
    let alive = true;
    loadImage(src)
      .then((img) => alive && setSize({ w: img.naturalWidth, h: img.naturalHeight }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [src]);

  const p = size ? placement(size.w, size.h, width, height, crop) : null;
  const zoomBy = (d: number) => onChange({ ...crop, zoom: Math.min(ZOOM.max, Math.max(ZOOM.min, Math.round((crop.zoom + d) * 100) / 100)) });

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, crop };
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    setMoved(true);
    onChange({ ...start.crop, x: start.crop.x + (e.clientX - start.x) / width, y: start.crop.y + (e.clientY - start.y) / height });
  };
  const up = () => {
    drag.current = null;
  };

  return (
    <div>
      <div
        role="img"
        aria-label="Aperçu du recadrage : glissez pour déplacer l’image"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className={cn("relative mx-auto cursor-grab touch-none overflow-hidden border-2 border-dashed border-ink/30 bg-white select-none active:cursor-grabbing", round ? "rounded-full" : "rounded-[12px]")}
        style={{ width, height }}
      >
        {p && (
          <img src={src} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={{ left: p.left, top: p.top, width: p.width, height: p.height }} />
        )}
        {!moved && (
          <span className="pointer-events-none absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-[6px] rounded-full bg-ink/70 px-[12px] py-[6px] text-[12.5px] font-semibold whitespace-nowrap text-cream">
            <Move className="size-[14px]" /> Glissez pour déplacer
          </span>
        )}
      </div>
      <div className="mt-[12px] flex items-center gap-[10px] px-[4px]">
        <button type="button" aria-label="Dézoomer" onClick={() => zoomBy(-0.1)} className="flex size-[28px] items-center justify-center rounded-full text-ink/55 hover:bg-tile hover:text-ink">
          <Minus className="size-[15px]" />
        </button>
        <input
          type="range"
          aria-label="Zoom"
          min={ZOOM.min}
          max={ZOOM.max}
          step={ZOOM.step}
          value={crop.zoom}
          onChange={(e) => onChange({ ...crop, zoom: Number(e.target.value) })}
          className="h-[6px] flex-1 cursor-pointer accent-bordeaux"
        />
        <button type="button" aria-label="Zoomer" onClick={() => zoomBy(0.1)} className="flex size-[28px] items-center justify-center rounded-full text-ink/55 hover:bg-tile hover:text-ink">
          <Plus className="size-[15px]" />
        </button>
      </div>
      <p className="mt-[8px] flex items-start gap-[8px] text-left text-[12px] leading-[16px] text-ink/55">
        <Move className="mt-[1px] size-[14px] shrink-0" /> Glissez l’image (même au-delà du cadre pour la rogner), puis zoomez.
      </p>
    </div>
  );
}

function PickButton({ onPick, children, className }: { onPick: (dataUrl: string) => void; children: React.ReactNode; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" onClick={() => input.current?.click()} className={className}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            setError("");
            onPick(await readImage(file, 800, 800));
          } catch {
            setError("Image illisible, essayez un PNG ou un JPG.");
          }
        }}
      />
      {error && <span className="block w-full text-[12px] font-semibold text-bordeaux">{error}</span>}
    </>
  );
}

const label = "text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase";
const pill = "flex h-[36px] items-center gap-[6px] rounded-full bg-cream px-[14px] text-[13px] font-semibold hover:bg-white";

export function LogoEditor({ design, onChange }: { design: PassDesign; onChange: (patch: Partial<PassDesign>) => void }) {
  // Programmes made before cropping existed only have the final logo: it becomes the source.
  const src = design.logoSrc ?? design.logo;
  const googleSrc = design.googleLogoSrc ?? src;
  const crop = design.logoCrop ?? DEFAULT_CROP;
  const googleCrop = design.googleCrop ?? DEFAULT_CROP;

  useRendered(src, crop, APPLE.w, APPLE.h, (png) => png !== design.logo && onChange({ logo: png }));
  useRendered(googleSrc, googleCrop, GOOGLE.size, GOOGLE.size, (png) => png !== design.googleLogo && onChange({ googleLogo: png }));

  if (!src) {
    return (
      <div className="w-full max-w-[340px]">
        <PickButton
          onPick={(v) => onChange({ logoSrc: v, logoCrop: DEFAULT_CROP, googleCrop: DEFAULT_CROP })}
          className="flex min-h-[170px] w-full flex-col items-center justify-center gap-[8px] rounded-[18px] border-2 border-dashed border-ink/20 bg-card2 p-[16px] hover:border-bordeaux/50"
        >
          <ImageUp className="size-[34px] text-ink/40" />
          <span className="text-[13.5px] font-semibold">Ajouter votre logo</span>
          <span className="max-w-[260px] text-center text-[11.5px] text-ink/55">Pour Apple et Google Wallet — PNG transparent idéal. Vous pourrez le recadrer ensuite. Sans logo, la carte affiche celui de Nina Fidélité.</span>
        </PickButton>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[360px]">
      <div className="rounded-[22px] bg-card2 p-[18px]">
        <p className={label}>Votre logo</p>
        <div className="mt-[10px] flex flex-wrap gap-[8px]">
          <PickButton onPick={(v) => onChange({ logoSrc: v, logoCrop: DEFAULT_CROP, ...(design.googleLogoSrc ? {} : { googleCrop: DEFAULT_CROP }) })} className={pill}>
            <ImageUp className="size-[15px]" /> Changer l’image
          </PickButton>
          <button
            type="button"
            onClick={() =>
              onChange({ logo: undefined, logoSrc: undefined, logoCrop: undefined, googleLogo: undefined, googleLogoSrc: undefined, googleCrop: undefined })
            }
            className={pill}
          >
            <Trash2 className="size-[15px]" /> Supprimer
          </button>
        </div>

        <div className="my-[16px] h-px bg-ink/10" />
        <p className={cn(label, "mb-[12px]")}>En-tête Apple Wallet</p>
        <CropFrame src={src} crop={crop} onChange={(c) => onChange({ logoCrop: c })} width={APPLE.frameW} height={APPLE.frameH} />

        <div className="my-[16px] h-px bg-ink/10" />
        <p className={cn(label, "mb-[12px]")}>Badge Google Wallet</p>
        {googleSrc && <CropFrame src={googleSrc} crop={googleCrop} onChange={(c) => onChange({ googleCrop: c })} width={GOOGLE.frame} height={GOOGLE.frame} round />}
      </div>
      <div className="mt-[12px] text-center">
        {design.googleLogoSrc ? (
          <button type="button" onClick={() => onChange({ googleLogoSrc: undefined, googleCrop: DEFAULT_CROP })} className="text-[13.5px] font-semibold text-ink/60 hover:text-ink">
            Utiliser le même logo pour Google
          </button>
        ) : (
          <PickButton onPick={(v) => onChange({ googleLogoSrc: v, googleCrop: DEFAULT_CROP })} className="text-[13.5px] font-semibold text-ink/60 hover:text-ink">
            Logo différent pour Google ?
          </PickButton>
        )}
      </div>
    </div>
  );
}
