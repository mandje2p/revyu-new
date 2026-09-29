import React from "react";
import { cn } from "../../lib/utils";

/** Classes d'un champ pilule (fond crème foncé, sans bordure). */
export const ninaInputClasses = (surface: "field" | "card" = "field") =>
  cn(
    "h-12 w-full rounded-full border-0 px-5 text-[14px] font-semibold text-nina-ink outline-none transition-shadow placeholder:font-semibold placeholder:text-nina-muted/70",
    "focus:ring-2 focus:ring-nina-bordeaux disabled:cursor-not-allowed disabled:opacity-70",
    surface === "field" ? "bg-nina-field" : "bg-nina-card",
  );

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { surface?: "field" | "card" };

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, surface, ...props }, ref) => (
  <input ref={ref} className={cn(ninaInputClasses(surface), className)} {...props} />
));
Input.displayName = "NinaInput";

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { surface?: "field" | "card" };

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, surface, children, ...props }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(ninaInputClasses(surface), "cursor-pointer appearance-none pr-11", className)}
      {...props}
    >
      {children}
    </select>
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-nina-bordeaux"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </div>
));
Select.displayName = "NinaSelect";

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { surface?: "field" | "card" };

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, surface = "field", ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "min-h-[110px] w-full resize-y rounded-[22px] border-0 px-5 py-3.5 text-[14px] font-semibold text-nina-ink outline-none placeholder:text-nina-muted/70 focus:ring-2 focus:ring-nina-bordeaux",
      surface === "field" ? "bg-nina-field" : "bg-nina-card",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "NinaTextarea";

type FieldProps = {
  label?: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

/** Libellé + champ + aide/erreur. */
export const Field = ({ label, htmlFor, hint, error, className, children }: FieldProps): JSX.Element => (
  <div className={cn("flex flex-col gap-2", className)}>
    {label ? (
      <label htmlFor={htmlFor} className="text-[13px] font-bold text-nina-ink">
        {label}
      </label>
    ) : null}
    {children}
    {error ? <p className="text-[12px] font-semibold text-nina-bordeaux">{error}</p> : null}
    {!error && hint ? <p className="text-[12px] text-nina-muted">{hint}</p> : null}
  </div>
);
