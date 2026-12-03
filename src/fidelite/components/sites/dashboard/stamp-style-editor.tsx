"use client";

import { useRef, useState, type ReactNode } from "react";
import { Ban, ChevronDown, ChevronUp, Plus, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { STAMP_COLORS, stampLook } from "@/lib/pass-design";
import { CropFrame, DEFAULT_CROP, readImage, useRendered } from "./logo-cropper";
import { STAMP_ICONS, stampIcon, type StampIconKey } from "@/lib/stamp-icons";
import { STAMP_SHAPES, stampShape, type StampShapeKey } from "@/lib/stamp-shapes";
import { ShapeSvg } from "./designed-pass";
import type { LogoCrop, PassDesign } from "./store";

// "Icônes tampons" step of the programme wizard: icon or own-image stamps, the shape,
// and a colour for each part (the bin removes it: no fill, or no icon).


const heading = "mb-[10px] text-center text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase";
const tile = "flex size-[56px] shrink-0 items-center justify-center rounded-[16px] bg-card2";

/** Icon preview drawn on a small stamp, so a light icon on a light shape stays visible as it will on the pass. */
function MiniStamp({ shape, fill, children }: { shape: string; fill: string | null; children: ReactNode }) {
  return (
    <span className="relative flex size-[28px] items-center justify-center">
      {fill && <ShapeSvg shape={shape} fill={fill} className="absolute inset-0 size-full drop-shadow-[0_0_0.5px_rgba(32,30,29,0.35)]" />}
      <span className="relative flex">{children}</span>
    </span>
  );
}

/** The current choice (preview + name); opens its grid of options below. */
function PickerButton({ label, preview, text, open, onToggle, dimmed }: { label: string; preview: ReactNode; text: string; open: boolean; onToggle: () => void; dimmed?: boolean }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`${label} : ${text}`}
      onClick={onToggle}
      className="flex h-[56px] min-w-0 flex-1 items-center gap-[12px] rounded-[16px] bg-card2 px-[14px] text-left"
    >
      <span className={cn("flex size-[28px] shrink-0 items-center justify-center", dimmed && "opacity-40")}>{preview}</span>
      <span className="flex-1 truncate text-[15px] font-semibold">{text}</span>
      {open ? <ChevronUp className="size-[16px] shrink-0 text-ink/50" /> : <ChevronDown className="size-[16px] shrink-0 text-ink/50" />}
    </button>
  );
}

/** Picker for a stamp or reward icon (« Aucune » when removed). */
function IconPicker({ label, preview, value, removed, open, onToggle }: { label: string; preview: ReactNode; value: StampIconKey; removed: boolean; open: boolean; onToggle: () => void }) {
  return (
    <PickerButton
      label={label}
      preview={removed ? <Ban className="size-[22px] text-ink/40" /> : preview}
      text={removed ? "Aucune" : stampIcon(value).label}
      open={open}
      onToggle={onToggle}
      dimmed={removed}
    />
  );
}

/** Every icon, « Aucune » first (removes the icon), as in the wizard mock-up. */
function IconGrid({ label, value, removed, onPick, onHover }: { label: string; value: StampIconKey; removed: boolean; onPick: (key: StampIconKey | null) => void; onHover: (key: StampIconKey | null | undefined) => void }) {
  // Hover or keyboard focus previews the icon on the pass; leaving it (undefined) shows the choice again.
  const preview = (key: StampIconKey | null) => ({
    onPointerEnter: () => onHover(key),
    onPointerLeave: () => onHover(undefined),
    onFocus: () => onHover(key),
    onBlur: () => onHover(undefined),
  });
  const cell = (selected: boolean) =>
    cn("flex flex-col items-center gap-[5px] rounded-[12px] px-[2px] py-[8px] text-[12.5px] transition-colors hover:bg-cream", selected ? "font-semibold text-ink" : "text-ink/55");
  return (
    <div role="radiogroup" aria-label={label} className="mt-[8px] grid grid-cols-4 gap-[2px] rounded-[18px] bg-card2 p-[8px]">
      <button type="button" role="radio" aria-checked={removed} onClick={() => onPick(null)} className={cell(removed)} {...preview(null)}>
        <Ban className="size-[28px] opacity-60" strokeWidth={1.6} strokeDasharray="3 3" />
        Aucune
      </button>
      {(Object.entries(STAMP_ICONS) as [StampIconKey, (typeof STAMP_ICONS)[StampIconKey]][]).map(([key, o]) => {
        const selected = !removed && key === value;
        return (
          <button key={key} type="button" role="radio" aria-checked={selected} onClick={() => onPick(key)} className={cell(selected)} {...preview(key)}>
            <o.icon className="size-[28px]" strokeWidth={selected ? 2.2 : 1.7} />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Colour swatch (native colour picker underneath), then a bin that removes the colour, or a + that puts it back. */
function ColorAndRemove({ label, color, fallback, onChange }: { label: string; color: string | null; fallback: string; onChange: (c: string | null) => void }) {
  return (
    <>
      <label className={cn(tile, "relative cursor-pointer", !color && "opacity-40")} title={`Couleur : ${label}`}>
        <span className="size-[34px] rounded-full ring-1 ring-ink/10" style={{ background: color ?? "transparent" }} />
        <input type="color" aria-label={`Couleur : ${label}`} value={color ?? fallback} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <button
        type="button"
        aria-label={color ? `Retirer : ${label}` : `Remettre : ${label}`}
        title={color ? "Retirer" : "Remettre"}
        onClick={() => onChange(color ? null : fallback)}
        className={cn(tile, "text-ink/50 hover:text-bordeaux")}
      >
        {color ? <Trash2 className="size-[20px]" /> : <Plus className="size-[20px]" />}
      </button>
    </>
  );
}

type ImagePatch = { image?: string; src?: string; crop?: LogoCrop };

/**
 * Image de tampon ou de récompense : importée, puis ajustable (« Modifier » : glisser, zoomer, rogner
 * dans un cadre carré). L'original et le recadrage sont gardés pour la réajuster plus tard.
 */
function ImageDrop({
  label,
  value,
  src: original,
  crop: savedCrop,
  active = true,
  onUse,
  onChange,
}: {
  label: string;
  value?: string;
  src?: string;
  crop?: LogoCrop;
  /** false : une icône de base est choisie pour cette case ; l'image reste gardée et peut être reprise. */
  active?: boolean;
  onUse?: () => void;
  onChange: (p: ImagePatch) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  // Images importées avant cette option : l'image finale sert d'original.
  const src = original ?? value;
  const crop = savedCrop ?? DEFAULT_CROP;
  useRendered(src, crop, 200, 200, (png) => png !== value && onChange({ image: png }));
  return (
    <div>
      {value || src ? (
        <div className="flex items-center gap-[8px]">
          {active ? (
            <span className="flex h-[56px] min-w-0 flex-1 items-center gap-[12px] rounded-[16px] bg-card2 px-[14px] ring-2 ring-bordeaux">
              <img src={value ?? src} alt="" className="size-[32px] object-contain" />
              <span className="flex-1 truncate text-[15px] font-semibold">Image importée</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onUse}
              className="flex h-[56px] min-w-0 flex-1 items-center gap-[12px] rounded-[16px] bg-card2 px-[14px] text-left hover:bg-cream"
            >
              <img src={value ?? src} alt="" className="size-[32px] object-contain opacity-50" />
              <span className="flex-1 truncate text-[15px] font-semibold text-ink/60">Utiliser l’image</span>
            </button>
          )}
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => setEditing((e) => !e)}
            className={cn(tile, "w-auto px-[14px] text-[13px] font-semibold", editing && "bg-bordeaux text-cream")}
          >
            {editing ? "Terminé" : "Modifier"}
          </button>
          <button type="button" onClick={() => input.current?.click()} className={cn(tile, "w-auto px-[14px] text-[13px] font-semibold")}>
            Changer
          </button>
          <button
            type="button"
            aria-label={`Supprimer l’image : ${label}`}
            onClick={() => {
              setEditing(false);
              onChange({ image: undefined, src: undefined, crop: undefined });
            }}
            className={cn(tile, "text-ink/50 hover:text-bordeaux")}
          >
            <Trash2 className="size-[20px]" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex h-[64px] w-full items-center justify-center gap-[10px] rounded-[16px] border-2 border-dashed border-ink/20 bg-card2 text-[15px] font-semibold text-ink/60 hover:border-bordeaux/50"
        >
          <Upload className="size-[20px]" /> Importer une image
        </button>
      )}
      {editing && src && (
        <div className="mt-[10px] rounded-[18px] bg-card2 p-[14px]">
          <CropFrame src={src} crop={crop} onChange={(c) => onChange({ crop: c })} width={180} height={180} />
          <button type="button" onClick={() => onChange({ crop: DEFAULT_CROP })} className="mx-auto mt-[8px] block text-[12.5px] font-semibold text-ink/55 hover:text-bordeaux">
            Recentrer
          </button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/svg+xml,image/webp,image/jpeg"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            setError("");
            // Assez grand pour pouvoir zoomer ; la carte n'utilise que le résultat (200 × 200).
            onChange({ src: await readImage(file, 600, 600), crop: DEFAULT_CROP });
            setEditing(true);
          } catch {
            setError("Image illisible, essayez un PNG ou un SVG.");
          }
        }}
      />
      {error && <p className="mt-[6px] text-[12px] font-semibold text-bordeaux">{error}</p>}
    </div>
  );
}

export function StampStyleEditor({
  design,
  onChange,
  onPreview,
}: {
  design: PassDesign;
  onChange: (patch: Partial<PassDesign>) => void;
  /** Temporary look for the pass preview while an icon is hovered (null = show the saved choice). */
  onPreview?: (patch: Partial<PassDesign> | null) => void;
}) {
  const look = stampLook(design);
  const mode = design.stampMode ?? "icon";
  const shape = stampShape(design.stampShape);
  const StampIcon = stampIcon(design.stampIcon).icon;
  const RewardIcon = stampIcon(design.rewardIcon).icon;
  // One grid (shape, stamp or reward) open at a time.
  const [openGrid, setOpenGrid] = useState<"shape" | "stamp" | "reward" | null>(null);
  const toggle = (g: "shape" | "stamp" | "reward") => {
    onPreview?.(null);
    setOpenGrid((cur) => (cur === g ? null : g));
  };
  // Hovered icon → preview patch; a removed colour comes back so the icon shows.
  const hoverStamp = (key: StampIconKey | null | undefined) =>
    onPreview?.(key === undefined ? null : key ? { stampIcon: key, stampColor: look.stamp ?? STAMP_COLORS.stamp, ...(mode === "image" ? { stampUse: "icon" as const } : {}) } : { stampColor: null });
  const hoverReward = (key: StampIconKey | null | undefined) =>
    onPreview?.(key === undefined ? null : key ? { rewardIcon: key, rewardColor: look.reward ?? STAMP_COLORS.reward, ...(mode === "image" ? { rewardUse: "icon" as const } : {}) } : { rewardColor: null });

  return (
    <div className="flex w-full max-w-[360px] flex-col">
      <div role="radiogroup" aria-label="Type de tampon" className="mb-[22px] flex rounded-[18px] bg-card2 p-[5px]">
        {(["icon", "image"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => onChange({ stampMode: m })}
            className={cn("h-[42px] flex-1 rounded-[14px] text-[15px] font-semibold transition-colors", mode === m ? "bg-bordeaux text-cream" : "text-ink/50 hover:text-ink")}
          >
            {m === "icon" ? "Icône" : "Image"}
          </button>
        ))}
      </div>

      <p className={heading}>Choisissez une forme</p>
      <div className="flex gap-[8px]">
        <PickerButton
          label="Forme des tampons"
          preview={look.shape ? <ShapeSvg shape={design.stampShape} fill={look.shape} className="size-[26px] drop-shadow-[0_0_0.5px_rgba(32,30,29,0.35)]" /> : <Ban className="size-[22px] text-ink/40" />}
          text={look.shape ? shape.label : "Aucune"}
          dimmed={!look.shape}
          open={openGrid === "shape"}
          onToggle={() => toggle("shape")}
        />
        <ColorAndRemove label="forme" color={look.shape} fallback={STAMP_COLORS.shape} onChange={(c) => onChange({ shapeColor: c })} />
      </div>
      {openGrid === "shape" && (
        <div role="radiogroup" aria-label="Forme des tampons" className="mt-[8px] grid max-h-[320px] grid-cols-4 gap-[2px] overflow-y-auto rounded-[18px] bg-card2 p-[8px]">
          {[null, ...(Object.keys(STAMP_SHAPES) as StampShapeKey[])].map((key) => {
            const selected = key === null ? !look.shape : Boolean(look.shape) && key === design.stampShape;
            // A removed shape comes back (default colour) when a shape is picked or hovered.
            const patch: Partial<PassDesign> = key === null ? { shapeColor: null } : { stampShape: key, ...(look.shape ? {} : { shapeColor: STAMP_COLORS.shape }) };
            const hoverShape = (on: boolean) => onPreview?.(on ? patch : null);
            return (
              <button
                key={key ?? "none"}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(patch)}
                onPointerEnter={() => hoverShape(true)}
                onPointerLeave={() => hoverShape(false)}
                onFocus={() => hoverShape(true)}
                onBlur={() => hoverShape(false)}
                className={cn("flex flex-col items-center gap-[6px] rounded-[12px] px-[2px] py-[9px] text-[12.5px] transition-colors hover:bg-cream", selected ? "font-semibold text-ink" : "text-ink/55")}
              >
                {key === null ? (
                  <Ban className="size-[30px] opacity-60" strokeWidth={1.6} strokeDasharray="3 3" />
                ) : (
                  // Solid ink with one opacity for the whole shape, so overlapping parts don't look darker.
                  <ShapeSvg shape={key} fill="#201e1d" className={cn("size-[30px]", selected ? "opacity-90" : "opacity-40")} />
                )}
                {key === null ? "Aucune" : stampShape(key).label}
              </button>
            );
          })}
        </div>
      )}

      <p className={cn(heading, "mt-[22px]")}>Tampon</p>
      {mode === "image" && (
        <>
          <ImageDrop
            label="tampon"
            value={design.stampImage}
            src={design.stampImageSrc}
            crop={design.stampCrop}
            active={design.stampUse !== "icon"}
            onUse={() => onChange({ stampUse: "image" })}
            onChange={(p) => onChange({ ...("image" in p ? { stampImage: p.image } : {}), ...("src" in p ? { stampImageSrc: p.src } : {}), ...("crop" in p ? { stampCrop: p.crop } : {}), ...(p.src || p.crop ? { stampUse: "image" as const } : {}) })}
          />
          <p className="mt-[14px] mb-[8px] text-[12.5px] font-semibold text-ink/55">Ou une icône de base</p>
        </>
      )}
      <div>
          <div className="flex gap-[8px]">
            <IconPicker
              label="Icône du tampon"
              preview={<MiniStamp shape={design.stampShape} fill={look.shape}><StampIcon className="size-[17px]" style={{ color: look.stamp ?? undefined }} strokeWidth={2.4} /></MiniStamp>}
              value={design.stampIcon}
              removed={!look.stamp}
              open={openGrid === "stamp"}
              onToggle={() => toggle("stamp")}
            />
            <ColorAndRemove label="icône du tampon" color={look.stamp} fallback={STAMP_COLORS.stamp} onChange={(c) => onChange({ stampColor: c })} />
          </div>
          {openGrid === "stamp" && (
            <IconGrid
              label="Icône du tampon"
              value={design.stampIcon}
              removed={!look.stamp}
              onPick={(key) => onChange(key ? { ...(mode === "image" ? { stampUse: "icon" as const } : {}), stampIcon: key, ...(look.stamp ? {} : { stampColor: STAMP_COLORS.stamp }) } : { stampColor: null })}
              onHover={hoverStamp}
            />
          )}
      </div>

      <p className={cn(heading, "mt-[22px]")}>Récompense</p>
      {mode === "image" && (
        <>
          <ImageDrop
            label="récompense"
            value={design.rewardImage}
            src={design.rewardImageSrc}
            crop={design.rewardCrop}
            active={design.rewardUse !== "icon"}
            onUse={() => onChange({ rewardUse: "image" })}
            onChange={(p) => onChange({ ...("image" in p ? { rewardImage: p.image } : {}), ...("src" in p ? { rewardImageSrc: p.src } : {}), ...("crop" in p ? { rewardCrop: p.crop } : {}), ...(p.src || p.crop ? { rewardUse: "image" as const } : {}) })}
          />
          <p className="mt-[14px] mb-[8px] text-[12.5px] font-semibold text-ink/55">Ou une icône de base</p>
        </>
      )}
      <div>
          <div className="flex gap-[8px]">
            <IconPicker
              label="Icône de la récompense"
              preview={<MiniStamp shape={design.stampShape} fill={look.shape}><RewardIcon className="size-[17px]" style={{ color: look.reward ?? undefined }} strokeWidth={2.4} /></MiniStamp>}
              value={design.rewardIcon}
              removed={!look.reward}
              open={openGrid === "reward"}
              onToggle={() => toggle("reward")}
            />
            <ColorAndRemove label="icône de la récompense" color={look.reward} fallback={STAMP_COLORS.reward} onChange={(c) => onChange({ rewardColor: c })} />
          </div>
          {openGrid === "reward" && (
            <IconGrid
              label="Icône de la récompense"
              value={design.rewardIcon}
              removed={!look.reward}
              onPick={(key) => onChange(key ? { ...(mode === "image" ? { rewardUse: "icon" as const } : {}), rewardIcon: key, ...(look.reward ? {} : { rewardColor: STAMP_COLORS.reward }) } : { rewardColor: null })}
              onHover={hoverReward}
            />
          )}
      </div>

      {mode === "image" && (
        <p className="mt-[18px] text-center text-[12.5px] leading-[17px] text-ink/55">
          Image carrée recommandée, idéalement sur fond transparent (PNG ou SVG).
          {!design.stampImage && " Tant qu’aucune image de tampon n’est importée, les tampons gardent l’icône."}
          {design.stampImage && design.stampUse !== "icon" && !design.rewardImage && design.rewardUse !== "icon" && " Sans image de récompense, la dernière case reprend celle du tampon."}
        </p>
      )}
    </div>
  );
}
