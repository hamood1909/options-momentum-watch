import { HOUR_SLOTS, type HourPoint } from "@/lib/momentum";
import { SignalBadge } from "./SignalBadge";

/** The seven trading hours of a session, earliest first. */
export function HourStrip({ hours, showLabels = true }: { hours: HourPoint[]; showLabels?: boolean }) {
  const bySlot = new Map(hours.map((h) => [h.slot, h]));
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label="زخم كل ساعة">
      {HOUR_SLOTS.map((s) => (
        <li key={s.slot} className="flex flex-col items-center gap-1">
          {showLabels && <span className="num text-[10px] text-muted-foreground">{s.label}</span>}
          <SignalBadge signal={bySlot.get(s.slot)?.signal ?? null} size="sm" />
        </li>
      ))}
    </ol>
  );
}
