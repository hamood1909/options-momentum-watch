import { formatContracts } from "@/lib/momentum";
import { cn } from "@/lib/utils";

/** CALL versus PUT contracts with a proportional bar. */
export function FlowBar({
  calls,
  puts,
  compact = false,
}: {
  calls: number;
  puts: number;
  compact?: boolean;
}) {
  const total = calls + puts;
  const callPct = total > 0 ? (calls / total) * 100 : 50;
  return (
    <div className="min-w-0">
      <div className={cn("flex items-baseline justify-between gap-3", compact ? "text-xs" : "text-sm")}>
        <span className="flex items-baseline gap-1.5">
          <span className="font-mono text-[11px] font-semibold tracking-wide text-bull">CALL</span>
          <span className="num font-semibold">{formatContracts(calls)}</span>
        </span>
        <span className="flex items-baseline gap-1.5">
          <span className="num font-semibold">{formatContracts(puts)}</span>
          <span className="font-mono text-[11px] font-semibold tracking-wide text-bear">PUT</span>
        </span>
      </div>
      <div
        className={cn("mt-1.5 flex overflow-hidden rounded-full bg-muted", compact ? "h-1" : "h-1.5")}
        aria-hidden="true"
      >
        {total > 0 && (
          <>
            <div className="bg-bull" style={{ width: `${callPct}%` }} />
            <div className="bg-bear" style={{ width: `${100 - callPct}%` }} />
          </>
        )}
      </div>
    </div>
  );
}
