import { Link } from "@tanstack/react-router";

import { dailySummary, formatSessionDate, SIGNAL_META, type StockSnapshot } from "@/lib/momentum";
import { FlowBar } from "./FlowBar";
import { SignalBadge } from "./SignalBadge";

export function StockCard({ stock, rank }: { stock: StockSnapshot; rank?: number }) {
  return (
    <Link
      to="/stocks/$symbol"
      params={{ symbol: stock.symbol }}
      className="group block rounded-2xl border bg-card p-4 transition-colors hover:border-primary/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {rank !== undefined && (
              <span className="num rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                {rank}
              </span>
            )}
            <h3 className="num text-xl font-bold tracking-tight group-hover:text-primary">
              {stock.symbol}
            </h3>
          </div>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {stock.nameAr ? `${stock.nameAr} · ` : ""}
            <span dir="ltr">{stock.name}</span>
          </p>
        </div>
        <div className="flex flex-col items-center gap-1">
          <SignalBadge signal={stock.signal} size="lg" />
          <span className="num text-[11px] text-muted-foreground">
            {stock.dominancePct > 0 ? `${stock.dominancePct.toFixed(0)}%` : ""}
          </span>
        </div>
      </div>

      <div className="mt-3">
        <p className="mb-2 text-[11px] text-muted-foreground">إشارات آخر 6 جلسات · الأحدث أولاً</p>
        <ol className="grid grid-cols-6 gap-1" aria-label="إشارات اليوم والخمسة أيام السابقة">
          {stock.recentDays.map((day) => (
            <li key={day.date} className="flex min-w-0 flex-col items-center gap-1">
              <span className="num text-[10px] text-muted-foreground">
                {formatSessionDate(day.date, true)}
              </span>
              <SignalBadge signal={day.signal} size="sm" />
              {day.isDemo && <span className="text-[9px] text-muted-foreground">تجريبي</span>}
            </li>
          ))}
          {Array.from({ length: Math.max(0, 6 - stock.recentDays.length) }, (_, i) => (
            <li key={`empty-${i}`} className="flex flex-col items-center gap-1">
              <span className="text-[10px] text-muted-foreground">—</span>
              <SignalBadge signal={null} size="sm" />
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-4">
        <FlowBar calls={stock.calls} puts={stock.puts} />
      </div>

      <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
        {stock.daily ? (
          <>
            الإشارة اليومية:{" "}
            <span className="font-semibold text-foreground">{dailySummary(stock.daily)}</span>
          </>
        ) : stock.signal ? (
          <>الجلسة مفتوحة — {SIGNAL_META[stock.signal].label} حتى الآن</>
        ) : (
          <>لا توجد بيانات لهذه الجلسة</>
        )}
      </p>
    </Link>
  );
}
