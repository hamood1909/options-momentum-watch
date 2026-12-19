import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  type ErrorComponentProps,
  Link,
  notFound,
  useRouter,
} from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { FlowBar } from "@/components/market/FlowBar";
import { DemoNotice } from "@/components/market/Notices";
import { SignalBadge } from "@/components/market/SignalBadge";
import { Button } from "@/components/ui/button";
import { getStockDetail } from "@/lib/market.functions";
import {
  dailySummary,
  formatContracts,
  formatSessionDate,
  HOUR_SLOTS,
  SIGNAL_META,
} from "@/lib/momentum";
import { cn } from "@/lib/utils";

const detailQuery = (symbol: string, date: string | undefined) =>
  queryOptions({
    queryKey: ["stock-detail", symbol, date ?? null],
    queryFn: async () => {
      const detail = await getStockDetail({ data: date ? { symbol, date } : { symbol } });
      if (!detail) throw notFound();
      return detail;
    },
    staleTime: 60_000,
  });

export const Route = createFileRoute("/stocks/$symbol")({
  validateSearch: (s: Record<string, unknown>): { date?: string } => {
    const d = s["date"];
    return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? { date: d } : {};
  },
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: ({ context, params, deps }) => {
    if (!/^[A-Za-z.-]{1,10}$/.test(params.symbol)) throw notFound();
    return context.queryClient.ensureQueryData(detailQuery(params.symbol.toUpperCase(), deps.date));
  },
  head: ({ loaderData, params }) => {
    const symbol = params.symbol.toUpperCase();
    const title = `${symbol} — زخم عقود الخيارات | مراقب السوق`;
    const description = loaderData
      ? `سجل زخم عقود CALL و PUT لسهم ${loaderData.stock.nameAr ?? loaderData.stock.name} (${symbol}) خلال ساعات التداول والأيام السابقة.`
      : "تفاصيل زخم عقود الخيارات للسهم.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  errorComponent: DetailError,
  notFoundComponent: StockNotFound,
  component: StockPage,
});

function BackLink() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowRight className="size-4" aria-hidden="true" />
      كل الأسهم
    </Link>
  );
}

function StockNotFound() {
  const { symbol } = Route.useParams();
  return (
    <div className="space-y-4">
      <BackLink />
      <div className="rounded-2xl border bg-card px-6 py-12 text-center">
        <h1 className="text-lg font-semibold">
          السهم <span className="num">{symbol.toUpperCase()}</span> غير موجود
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">تحقق من الرمز أو ابحث من الصفحة الرئيسية.</p>
      </div>
    </div>
  );
}

function DetailError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="rounded-2xl border bg-card px-6 py-12 text-center">
      <h1 className="text-lg font-semibold">تعذر تحميل بيانات السهم</h1>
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

function StockPage() {
  const { symbol } = Route.useParams();
  const { date: requested } = Route.useSearch();
  const { data } = useSuspenseQuery(detailQuery(symbol.toUpperCase(), requested));
  const { stock, snapshot, days, date } = data;
  const bySlot = new Map((snapshot?.hours ?? []).map((h) => [h.slot, h]));
  const showDemo = snapshot?.isDemo || days.some((d) => d.isDemo);

  return (
    <div className="space-y-6">
      <BackLink />

      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h1 className="num text-4xl font-bold tracking-tight">{stock.symbol}</h1>
          <p className="mt-1 truncate text-muted-foreground">
            {stock.nameAr ? `${stock.nameAr} · ` : ""}
            <span dir="ltr">{stock.name}</span>
          </p>
        </div>
        {snapshot && <SignalBadge signal={snapshot.signal} size="lg" />}
      </header>

      {showDemo && <DemoNotice />}

      {!snapshot || !date ? (
        <div className="rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">لا توجد بيانات زخم لهذا السهم بعد</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            ستظهر هنا بعد ربط مصدر بيانات عقود الخيارات.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-2xl border bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">جلسة {formatSessionDate(date)}</h2>
              <p className="text-sm text-muted-foreground">
                {snapshot.daily ? (
                  <>
                    الإشارة اليومية:{" "}
                    <span className="font-semibold text-foreground">
                      {dailySummary(snapshot.daily)}
                    </span>
                  </>
                ) : snapshot.signal ? (
                  <>الجلسة مفتوحة — {SIGNAL_META[snapshot.signal].label} حتى الآن</>
                ) : null}
              </p>
            </div>
            <div className="mt-4">
              <FlowBar calls={snapshot.calls} puts={snapshot.puts} />
            </div>
          </section>

          <section className="rounded-2xl border bg-card p-4 sm:p-6">
            <h2 className="text-lg font-semibold">الزخم وعدد العقود في كل ساعة</h2>
            <p className="mt-1 text-xs text-muted-foreground">الأوقات بتوقيت نيويورك</p>
            <ol className="mt-4 divide-y">
              {HOUR_SLOTS.map((s) => {
                const h = bySlot.get(s.slot);
                return (
                  <li
                    key={s.slot}
                    className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 py-3"
                  >
                    <span className="num text-sm text-muted-foreground">{s.label}</span>
                    {h ? (
                      <FlowBar calls={h.calls} puts={h.puts} compact />
                    ) : (
                      <span className="text-xs text-muted-foreground">لم تصل بيانات هذه الساعة</span>
                    )}
                    <SignalBadge signal={h?.signal ?? null} size="md" />
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="rounded-2xl border bg-card p-4 sm:p-6">
            <h2 className="text-lg font-semibold">الأيام السابقة</h2>
            <p className="mt-1 text-xs text-muted-foreground">اختر يوماً لعرض ساعاته</p>
            <ul className="mt-4 space-y-2">
              {days.map((d) => (
                <li key={d.date}>
                  <Link
                    to="/stocks/$symbol"
                    params={{ symbol: stock.symbol }}
                    search={{ date: d.date }}
                    resetScroll={false}
                    aria-current={d.date === date ? "true" : undefined}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:border-primary/50",
                      d.date === date ? "border-primary/60 bg-primary/6" : "bg-surface",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{formatSessionDate(d.date)}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="text-bull">CALL</span>{" "}
                        <span className="num">{formatContracts(d.calls)}</span>
                        <span className="mx-1.5">·</span>
                        <span className="text-bear">PUT</span>{" "}
                        <span className="num">{formatContracts(d.puts)}</span>
                      </p>
                    </div>
                    <SignalBadge signal={d.daily} size="md" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
