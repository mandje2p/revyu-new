import type { CSSProperties, ReactNode } from "react";
import type { FlyerDesignId } from "../../lib/flyers";

type Props = {
  design: FlyerDesignId;
  logoDataUrl: string | null;
  qrDataUrl: string | null;
  engravedQrDataUrl: string | null;
  businessName: string | null;
  /** Affiche le support physique (socle bois, vis de la plaque) autour du visuel. */
  withSupport?: boolean;
};

// Toutes les tailles sont exprimées en % de la largeur du visuel (unités cqw) pour un rendu identique à toutes les tailles.
const cq = (value: number) => `${value}cqw`;

const TITLE = "Votre avis compte !";
const SUBTITLE = "Scannez, laissez un avis et tentez de gagner un cadeau";

const LogoSlot = ({ logoDataUrl, size, tone, engraved }: { logoDataUrl: string | null; size: number; tone: "light" | "dark"; engraved?: boolean }) =>
  logoDataUrl ? (
    <img
      src={logoDataUrl}
      alt="Votre logo"
      style={{
        maxWidth: cq(size * 1.6),
        maxHeight: cq(size),
        objectFit: "contain",
        filter: engraved ? "grayscale(1) contrast(1.4) brightness(0.55)" : undefined,
        mixBlendMode: engraved ? "multiply" : undefined,
        opacity: engraved ? 0.85 : 1,
      }}
    />
  ) : (
    <div
      className={`grid place-items-center rounded-full border-dashed text-center font-bold ${tone === "dark" ? "border-nina-card/70 text-nina-card/80" : "border-nina-bordeaux/50 text-nina-bordeaux/70"}`}
      style={{ width: cq(size), height: cq(size), borderWidth: cq(0.6), fontSize: cq(size / 6), lineHeight: 1.1 }}
    >
      Votre
      <br />
      logo
    </div>
  );

const QrSlot = ({ src, size, className = "", style }: { src: string | null; size: number; className?: string; style?: CSSProperties }) => (
  <div className={`grid place-items-center ${className}`} style={{ width: cq(size), height: cq(size), ...style }}>
    {src ? <img src={src} alt="QR code du jeu" className="h-full w-full" style={{ imageRendering: "pixelated" }} /> : null}
  </div>
);

const Stars = ({ size, color }: { size: number; color: string }) => (
  <div style={{ color, fontSize: cq(size), letterSpacing: cq(size / 5), lineHeight: 1 }} aria-hidden="true">
    ★★★★★
  </div>
);

// Cartes format carte de visite (85 × 55 mm), glissées dans un socle bois : le bas-centre est masqué par le socle.
const CARD_BG = "#FFFDF9";

const InteriorLandscape = ({ logoDataUrl, qrDataUrl, businessName }: Pick<Props, "logoDataUrl" | "qrDataUrl" | "businessName">) => (
  <div className="flex h-full w-full text-nina-ink" style={{ background: CARD_BG, padding: `${cq(6)} ${cq(6)} ${cq(7)}`, gap: cq(5) }}>
    <div className="flex min-w-0 flex-1 flex-col items-start">
      <LogoSlot logoDataUrl={logoDataUrl} size={11} tone="light" />
      <div className="font-display text-nina-bordeaux" style={{ fontSize: cq(7.4), lineHeight: 1.02, marginTop: cq(3.5) }}>{TITLE}</div>
      <div className="font-semibold text-nina-muted" style={{ fontSize: cq(2.9), lineHeight: 1.35, marginTop: cq(2) }}>{SUBTITLE}</div>
    </div>
    <div className="flex shrink-0 flex-col items-center justify-start" style={{ gap: cq(1.8), width: cq(30) }}>
      <QrSlot src={qrDataUrl} size={30} />
      <Stars size={3.4} color="#D99A2B" />
      <div className="text-center font-bold uppercase text-nina-bordeaux" style={{ fontSize: cq(2.3), letterSpacing: cq(0.3), lineHeight: 1.25 }}>
        {businessName || "Votre établissement"}
      </div>
    </div>
  </div>
);

const InteriorPortrait = ({ logoDataUrl, qrDataUrl, businessName }: Pick<Props, "logoDataUrl" | "qrDataUrl" | "businessName">) => (
  <div className="flex h-full w-full flex-col text-nina-ink" style={{ background: CARD_BG, padding: `${cq(9)} ${cq(9)} ${cq(9)}` }}>
    <div className="flex items-start justify-between" style={{ gap: cq(4) }}>
      <div className="font-display text-nina-bordeaux" style={{ fontSize: cq(11), lineHeight: 1.02 }}>{TITLE}</div>
      <div className="shrink-0">
        <LogoSlot logoDataUrl={logoDataUrl} size={17} tone="light" />
      </div>
    </div>
    <div className="font-semibold text-nina-muted" style={{ fontSize: cq(4.4), lineHeight: 1.35, marginTop: cq(3.5) }}>{SUBTITLE}</div>
    <div className="flex items-end justify-between" style={{ marginTop: cq(6) }}>
      <QrSlot src={qrDataUrl} size={46} />
      <div className="flex flex-col items-end" style={{ gap: cq(2) }}>
        <Stars size={4.4} color="#D99A2B" />
        <div className="text-right font-bold uppercase text-nina-bordeaux" style={{ fontSize: cq(3.4), letterSpacing: cq(0.5), maxWidth: cq(30) }}>
          {businessName || "Votre établissement"}
        </div>
      </div>
    </div>
  </div>
);

/** Socle en bois demi-cylindrique vu de face (la fente reçoit le bas de la carte). */
const WoodenHolder = ({ width }: { width: number }) => (
  <div
    className="absolute left-1/2 -translate-x-1/2"
    style={{
      bottom: 0,
      width: cq(width),
      height: cq(width * 0.72),
      borderRadius: "50% 50% 10% 10% / 70% 70% 10% 10%",
      background:
        "repeating-radial-gradient(ellipse at 50% 120%, rgba(120,70,30,0.10) 0 3px, rgba(255,255,255,0.06) 3px 9px), linear-gradient(180deg, #e0b580 0%, #c8955c 55%, #a8743f 100%)",
      boxShadow: "0 14px 22px rgba(60,30,10,0.28), inset 0 3px 0 rgba(255,255,255,0.35), inset 0 -6px 10px rgba(90,50,20,0.25)",
    }}
  />
);

const ENGRAVE = "#2f3235";

const Plate = ({ children, landscape }: { children: ReactNode; landscape?: boolean }) => (
  <div
    className="relative h-full w-full overflow-hidden"
    style={{
      borderRadius: cq(4),
      background:
        "repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 1px, rgba(0,0,0,0.035) 1px 3px), linear-gradient(135deg, #e9ebec 0%, #c3c7ca 38%, #eef0f1 55%, #b8bcbf 100%)",
      boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.6), inset 0 -2px 6px rgba(0,0,0,0.12)",
    }}
  >
    {(landscape ? [[4, 6], [96, 6], [4, 94], [96, 94]] : [[6, 4.5], [94, 4.5], [6, 95.5], [94, 95.5]]).map(([x, y]) => (
      <span
        key={`${x}-${y}`}
        className="absolute rounded-full"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: cq(3.2),
          height: cq(3.2),
          transform: "translate(-50%, -50%)",
          background: "radial-gradient(circle at 35% 35%, #fafafa, #8e9396 70%)",
          boxShadow: "0 1px 1px rgba(0,0,0,0.35)",
        }}
      />
    ))}
    {children}
  </div>
);

const ExteriorCentered = ({ logoDataUrl, engravedQrDataUrl, businessName }: Pick<Props, "logoDataUrl" | "engravedQrDataUrl" | "businessName">) => (
  <Plate>
    <div className="flex h-full flex-col items-center text-center" style={{ padding: `${cq(10)} ${cq(10)} ${cq(9)}`, gap: cq(4), color: ENGRAVE }}>
      <LogoSlot logoDataUrl={logoDataUrl} size={20} tone="light" engraved />
      <div className="font-display" style={{ fontSize: cq(9.5), lineHeight: 1.05 }}>{TITLE}</div>
      <QrSlot src={engravedQrDataUrl} size={50} />
      <div className="font-semibold" style={{ fontSize: cq(4.2), lineHeight: 1.3, opacity: 0.85 }}>{SUBTITLE}</div>
      <div className="mt-auto font-bold uppercase" style={{ fontSize: cq(3.6), letterSpacing: cq(0.6) }}>
        {businessName || "Votre établissement"}
      </div>
    </div>
  </Plate>
);

const ExteriorLandscape = ({ logoDataUrl, engravedQrDataUrl, businessName }: Pick<Props, "logoDataUrl" | "engravedQrDataUrl" | "businessName">) => (
  <Plate landscape>
    <div className="flex h-full items-center" style={{ padding: `${cq(7)} ${cq(8)}`, gap: cq(6), color: ENGRAVE }}>
      <QrSlot src={engravedQrDataUrl} size={38} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col items-start text-left" style={{ gap: cq(2.5) }}>
        <LogoSlot logoDataUrl={logoDataUrl} size={13} tone="light" engraved />
        <div className="font-display" style={{ fontSize: cq(6.4), lineHeight: 1.05 }}>{TITLE}</div>
        <div className="font-semibold" style={{ fontSize: cq(2.9), lineHeight: 1.3, opacity: 0.85 }}>{SUBTITLE}</div>
        <div className="font-bold uppercase" style={{ fontSize: cq(2.6), letterSpacing: cq(0.4) }}>{businessName || "Votre établissement"}</div>
      </div>
    </div>
  </Plate>
);

export const DESIGN_ASPECT: Record<FlyerDesignId, string> = {
  interior_landscape: "85 / 55",
  interior_portrait: "55 / 85",
  exterior_centered: "1 / 1.3",
  exterior_landscape: "1.6 / 1",
};

/** Aperçu d'un visuel de support avec le logo et le QR code réels de l'établissement. */
export const FlyerVisual = ({ design, logoDataUrl, qrDataUrl, engravedQrDataUrl, businessName, withSupport = true }: Props): JSX.Element => {
  const visual = (
    <div className="w-full overflow-hidden shadow-[0_10px_30px_rgba(60,30,20,0.18)]" style={{ containerType: "inline-size", aspectRatio: DESIGN_ASPECT[design], borderRadius: design.startsWith("exterior") ? undefined : 4 }}>
      {design === "interior_landscape" ? <InteriorLandscape logoDataUrl={logoDataUrl} qrDataUrl={qrDataUrl} businessName={businessName} /> : null}
      {design === "interior_portrait" ? <InteriorPortrait logoDataUrl={logoDataUrl} qrDataUrl={qrDataUrl} businessName={businessName} /> : null}
      {design === "exterior_centered" ? <ExteriorCentered logoDataUrl={logoDataUrl} engravedQrDataUrl={engravedQrDataUrl} businessName={businessName} /> : null}
      {design === "exterior_landscape" ? <ExteriorLandscape logoDataUrl={logoDataUrl} engravedQrDataUrl={engravedQrDataUrl} businessName={businessName} /> : null}
    </div>
  );

  if (!withSupport || design.startsWith("exterior")) return visual;

  const holderWidth = design === "interior_portrait" ? 62 : 34;
  return (
    <div className="relative w-full" style={{ containerType: "inline-size", paddingBottom: `${holderWidth * 0.32}%` }}>
      {visual}
      <WoodenHolder width={holderWidth} />
    </div>
  );
};
