import { Check, Gift } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { members, program } from "./data";
import type { Business, Program } from "./store";
import { QrMock, RealQr } from "./qr-mock";
import { withBase } from "@/lib/base-path";

export type PassVariant = "google" | "ios26" | "ios27";

const defaultMember = members[0].name.split(" ")[0];

function Mascot({ size = 34 }: { size?: number }) {
  return (
    <span
      className="flex items-center justify-center overflow-hidden rounded-full bg-cream"
      style={{ width: size, height: size }}
    >
      <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="" width={147} height={132} className="w-[88%] object-contain" />
    </span>
  );
}

/** Default Apple Wallet header logo: « Nina Fidélité » in its bordeaux pill, as on the real pass. */
function NinaLogo() {
  return <Image src={withBase("/sites/ninaapp/nina-fidelite-pass-logo.png")} alt="Nina Fidélité" width={480} height={150} className="h-[30px] w-auto" />;
}

function Stamp({ index, filled, goal, size = 18 }: { index: number; filled: number; goal: number; size?: number }) {
  const last = index === goal - 1;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        index < filled ? "bg-bordeaux text-cream" : "border border-ink/30 text-ink/45",
      )}
      style={{ width: size, height: size }}
    >
      {last ? <Gift style={{ width: size * 0.55 }} /> : <Check style={{ width: size * 0.55 }} />}
    </span>
  );
}

// Stamps laid out `perRow` per line, with the last (shorter) line centred.
function Stamps({ filled, goal, perRow, size, gap }: { filled: number; goal: number; perRow: number; size: number; gap: number }) {
  return (
    <div className="mx-auto flex flex-wrap justify-center" style={{ gap, width: perRow * size + (perRow - 1) * gap }}>
      {Array.from({ length: goal }).map((_, i) => (
        <Stamp key={i} index={i} filled={filled} goal={goal} size={size} />
      ))}
    </div>
  );
}

function Field({ label, value, align = "left", mono }: { label: string; value: string; align?: "left" | "right"; mono?: boolean }) {
  return (
    <div className={align === "right" ? "text-right" : undefined}>
      <div className={cn("text-[8px] font-extrabold uppercase", mono && "font-mono font-normal normal-case opacity-60")}>
        {label}
      </div>
      <div className={cn("text-[11px] font-medium", mono && "font-mono text-[13px]")}>{value}</div>
    </div>
  );
}

const STRIPES = "bg-[repeating-linear-gradient(115deg,transparent_0_28px,rgba(255,255,255,0.22)_28px_44px)]";

// Wallet pass mock-up used in the loyalty card thumbnail and the "Pass" tab.
export function PassCard({
  className,
  filled = 2,
  variant = "ios26",
  goal = program.stampsGoal,
  businessName = "Mon commerce",
  memberName = defaultMember,
  qrValue,
}: {
  className?: string;
  filled?: number;
  variant?: PassVariant;
  goal?: number;
  businessName?: string;
  memberName?: string;
  /** The member's card code: shows a real, scannable QR code instead of the sample one. */
  qrValue?: string;
}) {
  const qr = (size: string) => (qrValue ? <RealQr value={qrValue} className={size} /> : <QrMock className={size} />);
  // Large point goals would not fit as stamps; cap the visual grid.
  const shown = Math.min(goal, 20);
  if (variant === "google") {
    return (
      <div className={cn("overflow-hidden rounded-[14px] bg-pink text-ink", className)}>
        <div className="p-[12px]">
          <Mascot />
          <p className="mt-[10px] font-heading text-[15px] uppercase">{businessName}</p>
          <div className="mt-[10px] flex justify-between">
            <Field label="Membre" value={memberName} />
            <Field label="Tampons" value={`${filled}/${goal}`} align="right" />
          </div>
          <div className="mt-[14px] flex justify-center">
            <span className="rounded-[6px] bg-white px-[6px] pt-[6px] pb-[3px] text-center">
              {qr("size-[84px]")}
              <span className="block text-[7.5px] tracking-[0.05em]">{qrValue ?? "0000000000001"}</span>
            </span>
          </div>
        </div>
        <div className={cn("bg-cream/45 px-[12px] py-[12px]", STRIPES)}>
          <Stamps filled={filled} goal={shown} perRow={5} size={18} gap={10} />
        </div>
      </div>
    );
  }

  if (variant === "ios27") {
    return (
      <div
        className={cn(
          "relative overflow-hidden rounded-[22px] text-ink",
          "bg-[radial-gradient(120%_80%_at_80%_10%,#f3e2bd_0%,#e8c98f_55%,#ddb877_100%)]",
          className,
        )}
      >
        <div className="flex items-start justify-between p-[12px]">
          <NinaLogo />
          <Field label="Commerce" value={businessName} align="right" />
        </div>
        <div className="mx-[16px] rounded-[12px] bg-ink/10 p-[10px] backdrop-blur">
          <Stamps filled={filled} goal={shown} perRow={6} size={20} gap={6} />
        </div>
        <div className="mt-[16px] flex justify-center">
          <span className="rounded-[6px] bg-white p-[5px]">
            {qr("size-[78px]")}
          </span>
        </div>
        <div className="flex justify-between px-[12px] pt-[16px] pb-[16px]">
          <Field label="Membre" value={memberName} mono />
          <Field label="Tampons" value={`${filled}/${goal}`} align="right" mono />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden rounded-[12px] bg-pink text-ink", STRIPES, className)}>
      <div className="flex items-start justify-between p-[10px]">
        <NinaLogo />
        <Field label="Commerce" value={businessName} align="right" />
      </div>
      <div className="px-[14px] pb-[10px]">
        <Stamps filled={filled} goal={shown} perRow={5} size={18} gap={8} />
      </div>
      <div className="flex justify-between px-[10px] pb-[16px]">
        <Field label="Membre" value={memberName} />
        <Field label="Tampons" value={`${filled}/${goal}`} align="right" />
      </div>
      <div className="flex justify-center pb-[20px]">
        <span className="rounded-[6px] bg-white p-[6px] text-ink">
          {qr("size-[72px]")}
        </span>
      </div>
    </div>
  );
}

// Back of the pass ("Voir le verso").
export function PassBack({ className, program, business }: { className?: string; program: Program; business?: Business }) {
  return (
    <div className={cn("rounded-[14px] bg-panel p-[14px] text-ink", className)}>
      <p className="font-heading text-[15px]">{program.name}</p>
      <div className="mt-[12px] space-y-[10px] text-[12px]">
        <div>
          <p className="text-[9px] font-bold tracking-[0.1em] text-ink/50 uppercase">Horaires</p>
          <p>{program.hours || "—"}</p>
        </div>
        <div>
          <p className="text-[9px] font-bold tracking-[0.1em] text-ink/50 uppercase">Description</p>
          <p>{program.description || "—"}</p>
        </div>
        <div>
          <p className="text-[9px] font-bold tracking-[0.1em] text-ink/50 uppercase">Adresse</p>
          <p>{business?.address || "—"}</p>
        </div>
        <div>
          <p className="text-[9px] font-bold tracking-[0.1em] text-ink/50 uppercase">ID du pass</p>
          <p className="font-mono">{program.passId}</p>
        </div>
      </div>
    </div>
  );
}

export function PhoneThumb({ goal, businessName, filled }: { goal?: number; businessName?: string; filled?: number }) {
  return (
    <div className="relative flex h-[176px] items-start justify-center overflow-hidden bg-pink pt-[18px]">
      <div className="w-[112px] rounded-t-[20px] border-[3px] border-b-0 border-[#3a3a3a] bg-[#f4f4f4] p-[4px] pb-0">
        <div className="mx-auto mb-[3px] h-[6px] w-[34px] rounded-full bg-[#2b2b2b]" />
        <div className="w-[98px] overflow-hidden">
          <PassCard className="w-[158px] origin-top-left scale-[0.62]" goal={goal} businessName={businessName} filled={filled} />
        </div>
      </div>
    </div>
  );
}
