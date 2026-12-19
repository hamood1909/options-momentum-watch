import { keepPreviousData, queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { DemoNotice, EmptyData, SignalLegend } from "@/components/market/Notices";
import { StockCard } from "@/components/market/StockCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getTopMovers, searchStocks } from "@/lib/market.functions";
import { formatSessionDate } from "@/lib/momentum";

const topMoversQuery = queryOptions({
  queryKey: ["top-movers"],
  queryFn: () => getTopMovers(),
  staleTime: 60_000,
});

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = s["q"];
    return typeof q === "string" && q.trim() ? { q: q.slice(0, 40) } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(topMoversQuery),
  head: () => ({
    meta: [
      { title: "مراقب السوق — أقوى الأسهم الأمريكية زخماً في عقود الخيارات" },
      {
        name: "description",
        content:
          "أقوى 5 أسهم أمريكية من حيث زخم عقود CALL و PUT، بتحديث كل ساعة وإشارة يومية في نهاية الجلسة.",
      },
      { property: "og:title", content: "مراقب السوق — زخم عقود الخيارات" },
      {
        property: "og:description",
        content: "أقوى 5 أسهم أمريكية من حيث زخم عقود CALL و PUT، بتحديث كل ساعة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: LoadError,
  notFoundComponent: () => <EmptyData />,
  component: Index,
});

function LoadError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="rounded-2xl border bg-card px-6 py-12 text-center">
      <h1 className="text-lg font-semibold">تعذر تحميل بيانات الزخم</h1>
      <p className="mt-2 text-sm text-muted-foreground">حاول مرة أخرى بعد قليل.</p>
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

function Index() {
  const { data } = useSuspenseQuery(topMoversQuery);
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(q ?? "");

  // Keep the search term in the address so results can be shared and reloaded.
  useEffect(() => {
    const next = text.trim();
    if (next === (q ?? "")) return;
    const timer = setTimeout(() => {
      void navigate({ to: ".", search: next ? { q: next } : {}, replace: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [text, q, navigate]);

  const term = q ?? "";
  const search = useQuery({
    queryKey: ["stock-search", term],
    queryFn: () => searchStocks({ data: { q: term } }),
    enabled: term.length > 0,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-medium text-primary">زخم عقود الخيارات · الأسهم الأمريكية</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          أقوى 5 أسهم زخماً
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {data.date ? (
            <>
              جلسة {formatSessionDate(data.date)} · يُحدَّث كل ساعة خلال جلسة التداول (بتوقيت نيويورك)
            </>
          ) : (
            <>يُحدَّث كل ساعة خلال جلسة التداول الأمريكية</>
          )}
        </p>
      </section>

      {data.isDemo && <DemoNotice />}

      <section aria-label="البحث عن سهم">
        <div className="relative">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="ابحث برمز السهم أو اسمه، مثل AAPL أو أبل"
            aria-label="ابحث عن سهم"
            className="h-12 rounded-xl bg-card pr-10 pl-10 text-base"
          />
          {text && (
            <button
              type="button"
              onClick={() => setText("")}
              aria-label="مسح البحث"
              className="absolute left-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </section>

      {term ? (
        <section aria-live="polite">
          <h2 className="mb-4 text-lg font-semibold">نتائج البحث عن «{term}»</h2>
          {search.isError ? (
            <p className="rounded-xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
              تعذر البحث الآن. حاول مرة أخرى.
            </p>
          ) : !search.data ? (
            <p className="text-sm text-muted-foreground">جارٍ البحث…</p>
          ) : search.data.results.length === 0 ? (
            <p className="rounded-xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
              لا يوجد سهم مطابق. جرّب رمزاً آخر.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {search.data.results.map((s) => (
                <StockCard key={s.symbol} stock={s} />
              ))}
            </div>
          )}
        </section>
      ) : data.top.length === 0 ? (
        <EmptyData />
      ) : (
        <section>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.top.map((s, i) => (
              <StockCard key={s.symbol} stock={s} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border bg-surface p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold">دليل الإشارات</h2>
        <SignalLegend />
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          يُصنَّف الزخم حسب نصيب عقود CALL من إجمالي العقود المتداولة: 65% فأكثر صعودي قوي، من 50% صعودي
          متوسط، أقل من 50% هبوطي متوسط، و35% فأقل هبوطي قوي.
        </p>
      </section>
    </div>
  );
}
