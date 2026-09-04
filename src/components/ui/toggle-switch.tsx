import { cn } from "../../lib/utils";

type ToggleSize = "sm" | "md";

type ToggleSwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: ToggleSize;
  className?: string;
};

export const ToggleSwitch = ({ checked, onCheckedChange, disabled, size = "md", className }: ToggleSwitchProps): JSX.Element => {
  const track = size === "sm" ? "w-11 h-7" : "w-16 h-8";
  const knob = size === "sm" ? "w-5 h-5" : "w-7 h-7";
  const translate = size === "sm" ? (checked ? "translate-x-4" : "translate-x-1") : (checked ? "translate-x-8" : "translate-x-0.5");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9724C] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
        track,
        checked ? "bg-[#C9724C] shadow-lg shadow-[#C9724C]/40" : "bg-gray-300",
        className,
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block rounded-full bg-white transition-transform",
          knob,
          translate,
          checked ? "shadow-md shadow-black/10" : "shadow-md shadow-black/15",
        )}
      />
    </button>
  );
};

