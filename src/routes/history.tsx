import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps, Link, useRouter } from "@tanstack/react-router";

import { DemoNotice, EmptyData, SignalLegend } from "@/components/market/Notices";
import { SignalBadge } from "@/components/market/SignalBadge";
import { Button } from "@/components/ui/button";
import { getHistory } from "@/lib/market.functions";
import { formatSessionDate, HOUR_SLOTS } from "@/lib/momentum";
import { cn } from "@/lib/utils";

const historyQuery = (date: string | undefined) =>
  queryOptions({
    queryKey: ["history", date ?? null],
    queryFn: () => getHistory({ data: date ? { date } : {} }),
    staleTime: 60_000,
  });

export const Route = createFileRoute("/history")({
  validateSearch: (s: Record<string, unknown>): { date?: string } => {
    const d = s["date"];
    return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? { date: d } : {};
  },
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(historyQuery(deps.date)),
  head: () => ({
    meta: [
      { title: "السجل التاريخي للزخم | مراقب السوق" },
      {
        name: "description",
        content: "راجع زخم عقود الخيارات لكل ساعة تداول والإشارة اليومية لكل سهم في الأيام السابقة.",
      },
      { property: "og:title", content: "السجل التاريخي للزخم | مراقب السوق" },
      {
        property: "og:description",
        content: "زخم كل ساعة تداول والإشارة اليومية لكل سهم في الأيام السابقة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: HistoryError,
  notFoundComponent: () => <EmptyData />,
  component: HistoryPage,
});

function HistoryError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="rounded-2xl border bg-card px-6 py-12 text-center">
      <h1 className="text-lg font-semibold">تعذر تحميل السجل</h1>
      <Button
        className="mt-5"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        إعادة المحاولة
      </Button>
    </div>
  );
}

const rowGrid =
  "grid grid-cols-[minmax(0,1fr)_repeat(7,1.75rem)_2.5rem] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_repeat(7,2.5rem)_4rem] sm:gap-2";

function HistoryPage() {
  const { date: requested } = Route.useSearch();
  const { data } = useSuspenseQuery(historyQuery(requested));
  const day = data.days.find((d) => d.date === data.date);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">السجل التاريخي</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          زخم كل ساعة والإشارة اليومية لكل سهم. اختر يوماً للمراجعة.
        </p>
      </header>

      {data.days.length === 0 || !data.date ? (
        <EmptyData />
      ) : (
        <>
          <nav aria-label="أيام الجلسات" className="-mx-4 overflow-x-auto px-4">
            <ul className="flex w-max gap-2">
              {data.days.map((d) => (
                <li key={d.date}>
                  <Link
                    to="/history"
                    search={{ date: d.date }}
                    resetScroll={false}
                    aria-current={d.date === data.date ? "true" : undefined}
                    className={cn(
                      "block whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors",
                      d.date === data.date
                        ? "border-primary bg-primary text-primary-foreground font-semibold"
                        : "bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {formatSessionDate(d.date, true)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {day?.isDemo && <DemoNotice />}

          <section className="rounded-2xl border bg-card p-3 sm:p-5">
            <h2 className="px-1 text-lg font-semibold">جلسة {formatSessionDate(data.date)}</h2>
            <div className={cn(rowGrid, "mt-4 border-b px-1 pb-2 text-muted-foreground")}>
              <span className="text-xs">السهم</span>
              {HOUR_SLOTS.map((s) => (
                <span key={s.slot} className="num text-center text-[9px] sm:text-[11px]">
                  {s.label}
                </span>
              ))}
              <span className="text-center text-[10px] sm:text-xs">اليومية</span>
            </div>
            <ul className="divide-y">
              {data.stocks.map((s) => {
                const bySlot = new Map(s.hours.map((h) => [h.slot, h.signal]));
                return (
                  <li key={s.symbol} className={cn(rowGrid, "px-1 py-2.5")}>
                    <Link
                      to="/stocks/$symbol"
                      params={{ symbol: s.symbol }}
                      search={data.date ? { date: data.date } : {}}
                      className="min-w-0 hover:text-primary"
                    >
                      <span className="num block text-sm font-bold">{s.symbol}</span>
                      <span className="hidden truncate text-xs text-muted-foreground sm:block">
                        {s.nameAr ?? s.name}
                      </span>
                    </Link>
                    {HOUR_SLOTS.map((slot) => (
                      <span key={slot.slot} className="flex justify-center">
                        <SignalBadge signal={bySlot.get(slot.slot) ?? null} size="sm" />
                      </span>
                    ))}
                    <span className="flex justify-center border-r pr-1 sm:pr-2">
                      <SignalBadge signal={s.daily} size="sm" className="sm:size-9 sm:text-base" />
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-2xl border bg-surface p-4">
            <SignalLegend />
          </section>
        </>
      )}
    </div>
  );
}
