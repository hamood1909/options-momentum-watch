// Shared, browser-safe momentum types and helpers.
// The classification rule itself lives in the database (classify_momentum).

export type Signal = "strong_up" | "medium_up" | "medium_down" | "strong_down";

export type HourPoint = {
  slot: number;
  calls: number;
  puts: number;
  signal: Signal | null;
};

export type RecentDay = {
  date: string;
  signal: Signal | null;
  isDemo: boolean;
};

export type StockSnapshot = {
  symbol: string;
  name: string;
  nameAr: string | null;
  calls: number;
  puts: number;
  dominancePct: number;
  /** Strongest single-hour signal observed so far in the current session. */
  signal: Signal | null;
  /** Strongest signal observed during the session; available while the market is open. */
  daily: Signal | null;
  hoursReported: number;
  isDemo: boolean;
  hours: HourPoint[];
  /** Current session plus the five previous sessions, newest first. */
  recentDays: RecentDay[];
};

export type SessionDay = { date: string; isDemo: boolean };

/** Trading hours in New York time. The last slot is the closing half hour. */
export const HOUR_SLOTS = [
  { slot: 1, label: "9:30", startMin: 570, endMin: 630 },
  { slot: 2, label: "10:30", startMin: 630, endMin: 690 },
  { slot: 3, label: "11:30", startMin: 690, endMin: 750 },
  { slot: 4, label: "12:30", startMin: 750, endMin: 810 },
  { slot: 5, label: "13:30", startMin: 810, endMin: 870 },
  { slot: 6, label: "14:30", startMin: 870, endMin: 930 },
  { slot: 7, label: "15:30", startMin: 930, endMin: 960 },
] as const;

export const LAST_SLOT = 7;

export const SIGNAL_META: Record<
  Signal,
  { mark: string; label: string; side: "CALL" | "PUT"; strong: boolean }
> = {
  strong_up: { mark: "↑", label: "زخم صعودي قوي", side: "CALL", strong: true },
  medium_up: { mark: "C", label: "زخم صعودي متوسط", side: "CALL", strong: false },
  medium_down: { mark: "P", label: "زخم هبوطي متوسط", side: "PUT", strong: false },
  strong_down: { mark: "↓", label: "زخم هبوطي قوي", side: "PUT", strong: true },
};

export function dailySummary(signal: Signal): string {
  const meta = SIGNAL_META[signal];
  return `غلبة ${meta.side} — ${meta.strong ? "قوي" : "متوسط"}`;
}

export function slotLabel(slot: number): string {
  return HOUR_SLOTS.find((s) => s.slot === slot)?.label ?? "";
}

const numberFormat = new Intl.NumberFormat("en-US");
export function formatContracts(n: number): string {
  return numberFormat.format(n);
}

const dayFormat = new Intl.DateTimeFormat("ar-u-nu-latn-ca-gregory", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const shortDayFormat = new Intl.DateTimeFormat("ar-u-nu-latn-ca-gregory", {
  weekday: "short",
  day: "numeric",
  month: "numeric",
  timeZone: "UTC",
});

export function formatSessionDate(date: string, short = false): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return (short ? shortDayFormat : dayFormat).format(d);
}

const nyParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export type SessionClock = {
  /** New York calendar date, YYYY-MM-DD. */
  sessionDate: string;
  isTradingDay: boolean;
  /** The latest hour slot that has fully finished, or null before 10:30. */
  completedSlot: number | null;
  /** True once the closing bell (16:00 New York) has passed. */
  sessionClosed: boolean;
};

/** Where a moment falls in the US trading session (weekends are not trading days). */
export function sessionClock(now: Date): SessionClock {
  const parts: Record<string, string> = {};
  for (const p of nyParts.formatToParts(now)) parts[p.type] = p.value;
  const sessionDate = `${parts["year"]}-${parts["month"]}-${parts["day"]}`;
  const weekday = parts["weekday"] ?? "";
  const isTradingDay = weekday !== "Sat" && weekday !== "Sun";
  const minutes = Number(parts["hour"]) * 60 + Number(parts["minute"]);
  let completedSlot: number | null = null;
  if (isTradingDay) {
    for (const s of HOUR_SLOTS) if (minutes >= s.endMin) completedSlot = s.slot;
  }
  return {
    sessionDate,
    isTradingDay,
    completedSlot,
    sessionClosed: isTradingDay && completedSlot === LAST_SLOT,
  };
}
