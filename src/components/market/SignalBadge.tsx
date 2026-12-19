import { SIGNAL_META, type Signal } from "@/lib/momentum";
import { cn } from "@/lib/utils";

const tone: Record<Signal, string> = {
  strong_up: "bg-bull text-bull-foreground border-transparent",
  medium_up: "bg-bull/12 text-bull border-bull/45",
  medium_down: "bg-bear/12 text-bear border-bear/45",
  strong_down: "bg-bear text-bear-foreground border-transparent",
};

const sizes = {
  sm: "size-7 text-sm rounded-md",
  md: "size-9 text-base rounded-lg",
  lg: "size-12 text-2xl rounded-xl",
};

export function SignalBadge({
  signal,
  size = "md",
  className,
}: {
  signal: Signal | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  if (!signal) {
    return (
      <span
        role="img"
        aria-label="لا توجد إشارة بعد"
        title="لا توجد إشارة بعد"
        className={cn(
          "inline-flex shrink-0 items-center justify-center border border-dashed border-border text-muted-foreground",
          sizes[size],
          className,
        )}
      >
        –
      </span>
    );
  }
  const meta = SIGNAL_META[signal];
  return (
    <span
      role="img"
      aria-label={meta.label}
      title={meta.label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center border font-mono font-bold leading-none",
        tone[signal],
        sizes[size],
        className,
      )}
    >
      {meta.mark}
    </span>
  );
}
