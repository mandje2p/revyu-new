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
  const track = size === "sm" ? "w-9 h-5" : "w-11 h-6";
  const knob = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const translate = size === "sm" ? (checked ? "translate-x-4" : "translate-x-0") : (checked ? "translate-x-5" : "translate-x-0");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:cursor-not-allowed disabled:opacity-60",
        track,
        checked ? "bg-[#3d5afe] border-[#3d5afe]" : "bg-gray-200 border-gray-200",
        className,
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block rounded-full bg-white shadow transition-transform",
          knob,
          translate,
        )}
      />
    </button>
  );
};

