import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BellOff, Check, PlugZap, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { SignalBadge } from "@/components/market/SignalBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { dailySummary, formatSessionDate, SIGNAL_META, slotLabel } from "@/lib/momentum";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحة التحكم | مراقب السوق" },
      { name: "description", content: "لوحة تحكم مالك مراقب السوق: التنبيهات وإعداداتها ومصدر البيانات." },
      { property: "og:title", content: "لوحة التحكم | مراقب السوق" },
      { property: "og:description", content: "التنبيهات وإعداداتها ومصدر البيانات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

type AlertRow = Database["public"]["Tables"]["alerts"]["Row"];
type SettingsRow = Database["public"]["Tables"]["alert_settings"]["Row"];

function DashboardPage() {
  const { loading, session, isOwner } = useAuth();

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!session) {
    return (
      <Gate
        title="لوحة التحكم لمالك الموقع"
        text="سجّل الدخول لإدارة التنبيهات وإعداداتها. تصفح الزخم والسجل متاح للجميع بدون تسجيل."
      >
        <Button asChild className="h-11">
          <Link to="/auth">تسجيل دخول المالك</Link>
        </Button>
      </Gate>
    );
  }

  if (!isOwner) {
    return (
      <Gate title="لا تملك صلاحية لوحة التحكم" text="هذه الصفحة لمالك الموقع فقط.">
        <Button variant="outline" onClick={() => void supabase.auth.signOut()}>
          تسجيل الخروج
        </Button>
      </Gate>
    );
  }

  return (
    <div className="space-y-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight">لوحة التحكم</h1>
          <p className="mt-1 truncate text-sm text-muted-foreground" dir="ltr">
            {session.user.email}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void supabase.auth.signOut()}>
          خروج
        </Button>
      </header>

      <Tabs defaultValue="alerts" dir="rtl">
        <TabsList className="grid h-11 w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="alerts">التنبيهات</TabsTrigger>
          <TabsTrigger value="settings">الإعدادات</TabsTrigger>
          <TabsTrigger value="source">مصدر البيانات</TabsTrigger>
        </TabsList>
        <TabsContent value="alerts" className="mt-5">
          <AlertsPanel />
        </TabsContent>
        <TabsContent value="settings" className="mt-5">
          <SettingsPanel />
        </TabsContent>
        <TabsContent value="source" className="mt-5">
          <SourcePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Gate({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function AlertsPanel() {
  const queryClient = useQueryClient();
  const alerts = useQuery({
    queryKey: ["alerts"],
    queryFn: async (): Promise<AlertRow[]> => {
      const { data, error } = await supabase
        .from("alerts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["alerts"] });

  const markRead = useMutation({
    mutationFn: async (id: string | null) => {
      const q = supabase.from("alerts").update({ read_at: new Date().toISOString() });
      const { error } = id ? await q.eq("id", id) : await q.is("read_at", null);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: () => toast.error("تعذر تحديث التنبيه"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("alerts").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: () => toast.error("تعذر حذف التنبيه"),
  });

  if (alerts.isPending) return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (alerts.isError) {
    return <p className="rounded-xl border bg-card p-5 text-sm">تعذر تحميل التنبيهات. حدّث الصفحة.</p>;
  }
  if (alerts.data.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
        <BellOff className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
        <h2 className="mt-3 font-semibold">لا توجد تنبيهات</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          ستظهر هنا عند صدور إشارات تطابق إعداداتك.
        </p>
      </div>
    );
  }

  const unread = alerts.data.filter((a) => !a.read_at).length;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="num font-semibold text-foreground">{unread}</span> غير مقروء
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={unread === 0 || markRead.isPending}
          onClick={() => markRead.mutate(null)}
        >
          تعليم الكل كمقروء
        </Button>
      </div>
      <ul className="space-y-2">
        {alerts.data.map((a) => (
          <li
            key={a.id}
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3",
              !a.read_at && "border-primary/45",
            )}
          >
            <SignalBadge signal={a.signal} size="md" />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Link
                  to="/stocks/$symbol"
                  params={{ symbol: a.symbol }}
                  search={{ date: a.session_date }}
                  className="num hover:text-primary"
                >
                  {a.symbol}
                </Link>
                {a.is_demo && (
                  <span className="rounded-md border border-primary/40 bg-primary/8 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                    تجريبي
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {a.hour_slot === 0
                  ? `الإشارة اليومية: ${dailySummary(a.signal)}`
                  : `${SIGNAL_META[a.signal].label} في ساعة ${slotLabel(a.hour_slot)}`}
                {" · "}
                {formatSessionDate(a.session_date, true)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {!a.read_at && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`تعليم تنبيه ${a.symbol} كمقروء`}
                  onClick={() => markRead.mutate(a.id)}
                >
                  <Check />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`حذف تنبيه ${a.symbol}`}
                onClick={() => remove.mutate(a.id)}
              >
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Toggle = "notify_strong_up" | "notify_strong_down" | "notify_medium" | "notify_daily";
const toggles: { key: Toggle; title: string; hint: string }[] = [
  { key: "notify_strong_up", title: "زخم صعودي قوي ↑", hint: "عند ظهور الإشارة الخضراء في أي ساعة" },
  { key: "notify_strong_down", title: "زخم هبوطي قوي ↓", hint: "عند ظهور الإشارة الحمراء في أي ساعة" },
  { key: "notify_medium", title: "زخم متوسط C / P", hint: "إشارات الزخم المتوسط في كل ساعة" },
  { key: "notify_daily", title: "الإشارة اليومية", hint: "إشارة واحدة لكل سهم في نهاية الجلسة" },
];

function SettingsPanel() {
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: ["alert-settings"],
    queryFn: async (): Promise<SettingsRow> => {
      const { data, error } = await supabase.from("alert_settings").select("*").limit(1).single();
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const stocks = useQuery({
    queryKey: ["stock-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stocks")
        .select("symbol")
        .eq("is_active", true)
        .order("symbol")
        .limit(500);
      if (error) throw new Error(error.message);
      return data.map((s) => s.symbol);
    },
  });

  const [draft, setDraft] = useState<SettingsRow | null>(null);
  useEffect(() => {
    if (settings.data) setDraft(settings.data);
  }, [settings.data]);

  const save = useMutation({
    mutationFn: async (next: SettingsRow) => {
      const { error } = await supabase
        .from("alert_settings")
        .update({
          notify_strong_up: next.notify_strong_up,
          notify_strong_down: next.notify_strong_down,
          notify_medium: next.notify_medium,
          notify_daily: next.notify_daily,
          watch_symbols: next.watch_symbols,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("تم حفظ الإعدادات");
      void queryClient.invalidateQueries({ queryKey: ["alert-settings"] });
    },
    onError: () => toast.error("تعذر حفظ الإعدادات"),
  });

  if (settings.isError) {
    return <p className="rounded-xl border bg-card p-5 text-sm">تعذر تحميل الإعدادات. حدّث الصفحة.</p>;
  }
  if (!draft) return <Skeleton className="h-64 w-full rounded-2xl" />;

  const toggleSymbol = (symbol: string) =>
    setDraft({
      ...draft,
      watch_symbols: draft.watch_symbols.includes(symbol)
        ? draft.watch_symbols.filter((s) => s !== symbol)
        : [...draft.watch_symbols, symbol],
    });

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">متى أُنبَّه؟</h2>
        <ul className="mt-3 divide-y">
          {toggles.map((t) => (
            <li key={t.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3.5">
              <div className="min-w-0">
                <Label htmlFor={t.key} className="text-sm font-medium">
                  {t.title}
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
              </div>
              <Switch
                id={t.key}
                dir="ltr"
                checked={draft[t.key]}
                onCheckedChange={(v) => setDraft({ ...draft, [t.key]: v })}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">الأسهم المتابَعة</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {draft.watch_symbols.length === 0
            ? "لم تختر أسهماً، فستصلك تنبيهات كل الأسهم."
            : "ستصلك تنبيهات الأسهم المختارة فقط."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(stocks.data ?? []).map((symbol) => {
            const on = draft.watch_symbols.includes(symbol);
            return (
              <button
                key={symbol}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSymbol(symbol)}
                className={cn(
                  "num rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-surface text-muted-foreground hover:text-foreground",
                )}
              >
                {symbol}
              </button>
            );
          })}
        </div>
      </section>

      <Button className="h-11 w-full sm:w-auto sm:px-8" disabled={save.isPending} onClick={() => save.mutate(draft)}>
        {save.isPending ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
      </Button>
    </div>
  );
}

function SourcePanel() {
  const runs = useQuery({
    queryKey: ["ingest-runs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ingest_runs")
        .select("*")
        .order("ran_at", { ascending: false })
        .limit(10);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const connected = (runs.data ?? []).some((r) => r.status === "ok");

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <PlugZap className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">
              {connected ? "مصدر البيانات مربوط" : "لم يُربط مصدر بيانات حقيقي بعد"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {connected
                ? "تُحدَّث بيانات الزخم كل ساعة خلال جلسة التداول الأمريكية، وتصدر الإشارة اليومية عند الإغلاق."
                : "الأرقام الظاهرة في الموقع الآن تجريبية ومعلَّمة بذلك في كل صفحة. بعد ربط مصدر بيانات عقود الخيارات سيبدأ التحديث كل ساعة خلال الجلسة، وتصدر الإشارة اليومية عند الإغلاق."}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">آخر عمليات التحديث</h2>
        {runs.isPending ? (
          <Skeleton className="mt-4 h-16 w-full" />
        ) : runs.isError ? (
          <p className="mt-3 text-sm text-muted-foreground">تعذر تحميل السجل.</p>
        ) : runs.data.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">لم تُسجَّل أي عملية تحديث بعد.</p>
        ) : (
          <ul className="mt-3 divide-y text-sm">
            {runs.data.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="num text-muted-foreground">
                  {new Date(r.ran_at).toISOString().slice(0, 16).replace("T", " ")}
                </span>
                <span className={r.status === "ok" ? "text-bull" : "text-bear"}>
                  {r.status === "ok" ? `تم · ${r.rows_written} سهم` : "فشل"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
