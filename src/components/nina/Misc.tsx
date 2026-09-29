import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "./Button";

/* ─────────────────────────── ListRow ─────────────────────────── */

type ListRowProps = React.HTMLAttributes<HTMLElement> & {
  leading?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
  surface?: "field" | "card" | "sand";
};

/** Ligne de liste arrondie (20 px), cliquable si `onClick` est fourni. */
export const ListRow = ({ leading, title, subtitle, trailing, onClick, surface = "field", className, children, ...props }: ListRowProps) => {
  const classes = cn(
    "flex w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left",
    surface === "field" && "bg-nina-field",
    surface === "card" && "bg-nina-card",
    surface === "sand" && "bg-nina-sand",
    onClick && "cursor-pointer transition-colors hover:bg-nina-sand",
    className,
  );
  const content = (
    <>
      {leading ? <div className="shrink-0">{leading}</div> : null}
      {title || subtitle ? (
        <div className="min-w-0 flex-1">
          {title ? <div className="truncate text-[15px] font-bold leading-snug text-nina-ink">{title}</div> : null}
          {subtitle ? <div className="truncate text-[13px] text-nina-muted">{subtitle}</div> : null}
        </div>
      ) : null}
      {children}
      {trailing ? <div className="flex shrink-0 items-center gap-1">{trailing}</div> : null}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes} {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}>
        {content}
      </button>
    );
  }
  return (
    <div className={classes} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
      {content}
    </div>
  );
};

/* ─────────────────────── SegmentedControl ─────────────────────── */

export type SegmentOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
  badge?: React.ReactNode;
};

type SegmentedControlProps<T extends string> = {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
};

/** Contrôle segmenté pilule (piste #F0E2CF, option active bordeaux). */
export function SegmentedControl<T extends string>({ value, options, onChange, className, ariaLabel }: SegmentedControlProps<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn("inline-flex flex-wrap gap-1 rounded-full bg-nina-track p-1", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={option.disabled}
            onClick={() => !option.disabled && onChange(option.value)}
            className={cn(
              "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-bold transition-colors",
              active ? "bg-nina-bordeaux text-nina-card" : "text-nina-bordeaux hover:bg-nina-sand",
              option.disabled && "cursor-not-allowed text-nina-muted/70 hover:bg-transparent",
            )}
          >
            {option.label}
            {option.badge}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Toggle ─────────────────────────── */

type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
};

/** Interrupteur (role="switch"). */
export const Toggle = ({ checked, onChange, disabled, label, className }: ToggleProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      checked ? "bg-nina-bordeaux" : "bg-nina-dash",
      className,
    )}
  >
    <span
      className={cn(
        "inline-block h-5 w-5 rounded-full bg-nina-card transition-transform duration-200",
        checked ? "translate-x-6" : "translate-x-1",
      )}
    />
  </button>
);

/* ─────────────────────────── Modal ─────────────────────────── */

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
};

/** Modale (rayon 32 px) : se ferme avec Échap ou un clic sur le fond. */
export const Modal = ({ open, onClose, title, description, children, footer, className }: ModalProps) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="nina-backdrop nina-scope fixed inset-0 z-[100] grid place-items-center bg-[#201e1d]/45 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn("nina-modal w-full max-w-[520px] rounded-[32px] bg-nina-card p-7 text-nina-ink", className)}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            {title ? <h2 className="font-display text-[26px] font-normal leading-tight">{title}</h2> : null}
            {description ? <p className="mt-1 text-[14px] text-nina-muted">{description}</p> : null}
          </div>
          <Button variant="icon" aria-label="Fermer" onClick={onClose}>
            <XIcon className="h-4 w-4" strokeWidth={2.75} />
          </Button>
        </div>
        {children}
        {footer ? <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
};

/* ─────────────────────────── EmptyState ─────────────────────────── */

type EmptyStateProps = {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
};

export const EmptyState = ({ icon, title, description, action, className }: EmptyStateProps) => (
  <div className={cn("flex flex-col items-center justify-center gap-2 rounded-[22px] bg-nina-field px-6 py-10 text-center", className)}>
    {icon ? <div className="mb-1 grid h-12 w-12 place-items-center rounded-full bg-nina-sand text-nina-bordeaux">{icon}</div> : null}
    <div className="text-[16px] font-bold text-nina-ink">{title}</div>
    {description ? <p className="max-w-md text-[14px] text-nina-muted">{description}</p> : null}
    {action ? <div className="mt-2">{action}</div> : null}
  </div>
);

/* ─────────────────────────── ProgressBar ─────────────────────────── */

type ProgressBarProps = {
  /** Valeur entre 0 et 1. */
  value: number;
  className?: string;
  barClassName?: string;
  height?: number;
};

/** Barre de progression plate qui se remplit à l'apparition. */
export const ProgressBar = ({ value, className, barClassName, height = 14 }: ProgressBarProps) => {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-nina-track", className)} style={{ height }}>
      <div className={cn("nina-fill h-full rounded-full bg-nina-bordeaux", barClassName)} style={{ width: `${pct}%` }} />
    </div>
  );
};

/* ─────────────────────────── Stars ─────────────────────────── */

export const Stars = ({ value = 5, size = 14, className }: { value?: number; size?: number; className?: string }) => (
  <span className={cn("inline-flex items-center gap-0.5 text-nina-star", className)} aria-label={`${value} sur 5`}>
    {[0, 1, 2, 3, 4].map((i) => (
      <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i < Math.round(value) ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2}>
        <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" strokeLinejoin="round" />
      </svg>
    ))}
  </span>
);
