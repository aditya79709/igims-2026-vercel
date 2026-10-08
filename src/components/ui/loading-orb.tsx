import { ThinkingOrb } from "thinking-orbs";
import { cn } from "@/lib/utils";

/** Pending work only. The caller owns status, success, error and retry behaviour. */
export function LoadingOrb({
  size = 20,
  label,
  theme = "dark",
  paused = false,
  className,
}: {
  size?: 20 | 64;
  label?: string;
  theme?: "dark" | "light";
  paused?: boolean;
  className?: string;
}) {
  return (
    <span
      data-loading-orb={size}
      className={cn("inline-flex shrink-0 items-center justify-center align-middle", className)}
      style={{ width: size, height: size }}
      aria-hidden={label ? undefined : true}
    >
      <ThinkingOrb
        state="working"
        size={size}
        // The site is dark even when the visitor's OS uses light mode.
        theme={theme}
        paused={paused}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      />
    </span>
  );
}
