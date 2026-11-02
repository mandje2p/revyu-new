"use client";

import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Bouncy slide used by the nav and segmented-control highlight pills.
export const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 } as const;

export function PageHeader({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 pt-[30px] pb-[12px]">
      <div>
        <Eyebrow className="text-ink/48">{eyebrow}</Eyebrow>
        <h1 className="font-heading text-[38px] leading-[42px]">{title}</h1>
      </div>
      {action}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "text-[11.52px] leading-[17px] font-bold tracking-[0.12em] text-ink/45 uppercase",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[21.6px] bg-panel p-[14.4px]", className)}>{children}</section>
  );
}

export function PanelTitle({
  eyebrow,
  title,
  badge,
  size = "md",
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  badge?: ReactNode;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div className={cn("mb-[12px] flex items-start justify-between gap-2", className)}>
      <div className="min-w-0">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2
          className={cn(
            "font-heading",
            size === "lg" ? "text-[22px] leading-[26px]" : "text-[19px] leading-[23px]",
          )}
        >
          {title}
        </h2>
      </div>
      {badge}
    </div>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[23px] shrink-0 items-center rounded-[8px] bg-tile px-[7px] text-[10.56px] font-semibold tracking-[-0.02em] text-ink/60",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function WhiteButton({ children, icon, onClick, disabled, title }: { children: ReactNode; icon?: ReactNode; onClick?: () => void; disabled?: boolean; title?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="flex h-[37px] items-center gap-[8px] rounded-[11px] bg-bordeaux px-[12px] text-[13.76px] font-semibold tracking-[-0.02em] text-cream transition-colors hover:bg-bordeaux/90 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-bordeaux"
    >
      {icon}
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const pillId = useId();
  return (
    <div className={cn("flex rounded-[12.48px] bg-card2 p-[3.12px]", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "relative h-[28px] flex-1 rounded-[9.5px] text-[12.48px] font-semibold tracking-[-0.02em] transition-colors",
            value === o.value ? "text-cream" : "text-ink/48 hover:text-ink/80",
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={pillId}
              className="absolute inset-0 rounded-[9.5px] bg-bordeaux"
              transition={SPRING}
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function StatTile({
  label,
  value,
  className,
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-[14px] bg-card2 px-[12px] py-[11px]", className)}>
      <p className="text-[10.88px] leading-[16px] font-semibold tracking-[0.12em] text-ink/48 uppercase">
        {label}
      </p>
      <p className="mt-[2px] text-[14.72px] font-semibold tracking-[-0.02em]">{value}</p>
    </div>
  );
}

export function ActionRow({
  icon,
  children,
  danger,
  onClick,
}: {
  icon: ReactNode;
  children: ReactNode;
  danger?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-[37px] w-full items-center gap-[12px] rounded-[12.46px] bg-card2 px-[9.2px] text-left text-[13.12px] font-semibold tracking-[-0.02em] transition-colors hover:bg-tile",
        danger ? "text-bordeaux" : "text-ink",
      )}
    >
      <span className="flex size-[22px] items-center justify-center [&_svg]:size-[15px]">
        {icon}
      </span>
      {children}
    </button>
  );
}

export function Avatar({ initials, size = 32 }: { initials: string; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[9px] bg-pink font-heading text-bordeaux"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials}
    </span>
  );
}
