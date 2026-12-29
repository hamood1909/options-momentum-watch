import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import type { HourPoint, RecentDay, SessionDay, Signal, StockSnapshot } from "./momentum";
import { STOCK_UNIVERSE } from "./stock-universe";

type Db = SupabaseClient<Database>;

/** Read-only client for the public momentum tables (visitor access rules apply). */
function publicDb(): Db {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Backend is not configured");
  return createClient<Database>(url, key, {
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function rows<T>(res: { data: T[] | null; error: { message: string } | null }): T[] {
  if (res.error) {
    console.error("[market] query failed:", res.error.message);
    throw new Error("تعذر تحميل البيانات");
  }
  return res.data ?? [];
}

async function latestSessionDate(db: Db): Promise<string | null> {
  const r = rows(
    await db
      .from("hourly_momentum")
      .select("session_date")
      .order("session_date", { ascending: false })
      .limit(1),
  );
  return r[0]?.session_date ?? null;
}

async function listSessionDays(db: Db): Promise<SessionDay[]> {
  const r = rows(
    await db
      .from("session_dates")
      .select("session_date, is_demo")
      .order("session_date", { ascending: false })
      .limit(60),
  );
  return r.flatMap((d) =>
    d.session_date ? [{ date: d.session_date, isDemo: d.is_demo ?? false }] : [],
  );
}

async function buildSnapshots(db: Db, date: string, symbols: string[]): Promise<StockSnapshot[]> {
  if (symbols.length === 0) return [];

  const recentDateRows = rows(
    await db
      .from("session_dates")
      .select("session_date")
      .lte("session_date", date)
      .order("session_date", { ascending: false })
      .limit(6),
  );
  const recentDates = recentDateRows.flatMap((d) => (d.session_date ? [d.session_date] : []));
  const [stocksRes, totalsRes, hourlyRes, recentTotalsRes, recentDailyRes, recentHourlyRes] = await Promise.all([
    db.from("stocks").select("symbol, name, name_ar").in("symbol", symbols),
    db
      .from("session_totals")
      .select("symbol, call_contracts, put_contracts, dominance_pct, signal, hours_reported, is_demo")
      .eq("session_date", date)
      .in("symbol", symbols),
    db
      .from("hourly_momentum")
      .select("symbol, hour_slot, call_contracts, put_contracts, signal")
      .eq("session_date", date)
      .in("symbol", symbols)
      .order("hour_slot", { ascending: true })
      .limit(symbols.length * 7),
    db
      .from("session_totals")
      .select("symbol, session_date, signal, is_demo")
      .in("session_date", recentDates)
      .in("symbol", symbols),
    db
      .from("daily_signals")
      .select("symbol, session_date, signal")
      .in("session_date", recentDates)
      .in("symbol", symbols),
    Promise.all(
      recentDates.map((sessionDate) =>
        db
          .from("hourly_momentum")
          .select("symbol, session_date, call_contracts, put_contracts, signal, hour_slot")
          .eq("session_date", sessionDate)
          .in("symbol", symbols)
          .order("hour_slot", { ascending: true })
          .limit(symbols.length * 7),
      ),
    ),
  ]);

  const stocks = new Map(rows(stocksRes).map((s) => [s.symbol, s]));
  const totals = new Map(rows(totalsRes).map((t) => [t.symbol, t]));
  const daily = new Map(rows(recentDailyRes).map((d) => [`${d.session_date}:${d.symbol}`, d.signal]));
  const allTotals = new Map(
    rows(recentTotalsRes).map((t) => [`${t.session_date}:${t.symbol}`, t]),
  );
  const dailyPeaks = new Map<string, { signal: Signal | null; strength: number }>();
  for (const h of recentHourlyRes.flatMap((result) => rows(result))) {
    const total = (h.call_contracts ?? 0) + (h.put_contracts ?? 0);
    if (total <= 0) continue;
    const strength = Math.abs((h.call_contracts ?? 0) - (h.put_contracts ?? 0)) / total;
    const key = `${h.session_date}:${h.symbol}`;
    const current = dailyPeaks.get(key);
    if (!current || strength > current.strength) {
      dailyPeaks.set(key, { signal: h.signal as Signal | null, strength });
    }
  }
  const hours = new Map<string, HourPoint[]>();
  for (const h of rows(hourlyRes)) {
    const list = hours.get(h.symbol) ?? [];
    list.push({
      slot: h.hour_slot,
      calls: h.call_contracts,
      puts: h.put_contracts,
      signal: h.signal as Signal | null,
    });
    hours.set(h.symbol, list);
  }

  return symbols.flatMap((symbol) => {
    const stock = stocks.get(symbol);
    if (!stock) return [];
    const t = totals.get(symbol);
    const recentDays: RecentDay[] = recentDates.map((sessionDate) => {
      const total = allTotals.get(`${sessionDate}:${symbol}`);
      const signal =
        (dailyPeaks.get(`${sessionDate}:${symbol}`)?.signal ??
          (sessionDate === date ? total?.signal : daily.get(`${sessionDate}:${symbol}`) ?? total?.signal) ??
          null) as Signal | null;
      return { date: sessionDate, signal, isDemo: total?.is_demo ?? false };
    });
    return [
      {
        symbol,
        name: stock.name,
        nameAr: stock.name_ar,
        calls: t?.call_contracts ?? 0,
        puts: t?.put_contracts ?? 0,
        dominancePct: dailyPeaks.has(`${date}:${symbol}`)
          ? 50 + (dailyPeaks.get(`${date}:${symbol}`)?.strength ?? 0) * 50
          : Number(t?.dominance_pct ?? 0),
        signal: (dailyPeaks.get(`${date}:${symbol}`)?.signal ?? null) as Signal | null,
        daily: (dailyPeaks.get(`${date}:${symbol}`)?.signal ?? null) as Signal | null,
        hoursReported: t?.hours_reported ?? 0,
        isDemo: t?.is_demo ?? false,
        hours: hours.get(symbol) ?? [],
        recentDays,
      },
    ];
  });
}

export type Overview = { date: string | null; isDemo: boolean; top: StockSnapshot[] };

export async function fetchTopMovers(): Promise<Overview> {
  const db = publicDb();
  const date = await latestSessionDate(db);
  if (!date) return { date: null, isDemo: false, top: [] };
  const ranked = rows(
    await db
      .from("session_totals")
      .select("symbol")
      .eq("session_date", date)
      .order("dominance_pct", { ascending: false })
      .order("symbol", { ascending: true })
      .limit(5),
  );
  const top = await buildSnapshots(
    db,
    date,
    ranked.flatMap((r) => (r.symbol ? [r.symbol] : [])),
  );
  return { date, isDemo: top.some((s) => s.isDemo), top };
}

export async function fetchSearch(q: string): Promise<{ date: string | null; results: StockSnapshot[] }> {
  // Letters, digits and spaces only: the term is placed inside a filter expression.
  const term = q.replace(/[^\p{L}\p{N} ]/gu, "").trim().slice(0, 30);
  if (!term) return { date: null, results: [] };
  const db = publicDb();
  const pattern = `%${term}%`;
  const [date, found] = await Promise.all([
    latestSessionDate(db),
    db
      .from("stocks")
      .select("symbol, name, name_ar")
      .eq("is_active", true)
      .or(`symbol.ilike.${pattern},name.ilike.${pattern},name_ar.ilike.${pattern}`)
      .order("symbol", { ascending: true })
      .limit(20),
  ]);
  const databaseStocks = rows(found);
  const databaseSymbols = new Set(databaseStocks.map((s) => s.symbol));
  const extraStocks = STOCK_UNIVERSE.filter(
    (s) =>
      !databaseSymbols.has(s.symbol) &&
      (s.symbol.toLowerCase().includes(term.toLowerCase()) ||
        s.name.toLowerCase().includes(term.toLowerCase()) ||
        s.name_ar.includes(term)),
  );
  const stocks = [
    ...databaseStocks,
    ...extraStocks.map((s) => ({ symbol: s.symbol, name: s.name, name_ar: s.name_ar })),
  ];
  if (!date) {
    return {
      date: null,
      results: stocks.map((s) => ({
        symbol: s.symbol,
        name: s.name,
        nameAr: s.name_ar,
        calls: 0,
        puts: 0,
        dominancePct: 0,
        signal: null,
        daily: null,
        hoursReported: 0,
        isDemo: false,
        hours: [],
        recentDays: [],
      })),
    };
  }
  const snapshots = await buildSnapshots(
    db,
    date,
    databaseStocks.map((s) => s.symbol),
  );
  const snapshotSymbols = new Set(snapshots.map((s) => s.symbol));
  const emptySnapshots: StockSnapshot[] = extraStocks
    .filter((s) => !snapshotSymbols.has(s.symbol))
    .map((s) => ({
      symbol: s.symbol,
      name: s.name,
      nameAr: s.name_ar,
      calls: 0,
      puts: 0,
      dominancePct: 0,
      signal: null,
      daily: null,
      hoursReported: 0,
      isDemo: false,
      hours: [],
      recentDays: [],
    }));
  return { date, results: [...snapshots, ...emptySnapshots] };
}

export type HistoryDay = {
  date: string;
  calls: number;
  puts: number;
  /** Daily signal when issued, otherwise null (session still open). */
  daily: Signal | null;
  isDemo: boolean;
};

export type StockDetail = {
  date: string | null;
  snapshot: StockSnapshot | null;
  stock: { symbol: string; name: string; nameAr: string | null };
  days: HistoryDay[];
};

export async function fetchStockDetail(
  symbol: string,
  requestedDate: string | undefined,
): Promise<StockDetail | null> {
  const db = publicDb();
  const stockRows = rows(
    await db.from("stocks").select("symbol, name, name_ar").eq("symbol", symbol).limit(1),
  );
  const stock =
    stockRows[0] ??
    (() => {
      const tracked = STOCK_UNIVERSE.find((s) => s.symbol === symbol);
      return tracked ? { symbol: tracked.symbol, name: tracked.name, name_ar: tracked.name_ar } : null;
    })();
  if (!stock) return null;
  if (!stockRows[0]) {
    return {
      date: null,
      snapshot: null,
      stock: { symbol: stock.symbol, name: stock.name, nameAr: stock.name_ar },
      days: [],
    };
  }
  const [totalsRes, dailyRes, hourlyRes] = await Promise.all([
    db
      .from("session_totals")
      .select("session_date, call_contracts, put_contracts, is_demo")
      .eq("symbol", symbol)
      .order("session_date", { ascending: false })
      .limit(60),
    db
      .from("daily_signals")
      .select("session_date, signal")
      .eq("symbol", symbol)
      .order("session_date", { ascending: false })
      .limit(60),
    db
      .from("hourly_momentum")
      .select("session_date, call_contracts, put_contracts, signal, hour_slot")
      .eq("symbol", symbol)
      .order("session_date", { ascending: false })
      .order("hour_slot", { ascending: true })
      .limit(420),
  ]);
  const issued = new Map(rows(dailyRes).map((d) => [d.session_date, d.signal]));
  const historyPeaks = new Map<string, { signal: Signal | null; strength: number }>();
  for (const h of rows(hourlyRes)) {
    const total = (h.call_contracts ?? 0) + (h.put_contracts ?? 0);
    if (total <= 0) continue;
    const strength = Math.abs((h.call_contracts ?? 0) - (h.put_contracts ?? 0)) / total;
    const current = historyPeaks.get(h.session_date);
    if (!current || strength > current.strength) {
      historyPeaks.set(h.session_date, { signal: h.signal as Signal | null, strength });
    }
  }
  const days: HistoryDay[] = rows(totalsRes).flatMap((t) =>
    t.session_date
      ? [
          {
            date: t.session_date,
            calls: t.call_contracts ?? 0,
            puts: t.put_contracts ?? 0,
            daily: (historyPeaks.get(t.session_date)?.signal ?? issued.get(t.session_date) ?? null) as Signal | null,
            isDemo: t.is_demo ?? false,
          },
        ]
      : [],
  );
  const date =
    requestedDate && days.some((d) => d.date === requestedDate)
      ? requestedDate
      : (days[0]?.date ?? null);
  const snapshot = date ? ((await buildSnapshots(db, date, [symbol]))[0] ?? null) : null;
  return {
    date,
    snapshot,
    stock: { symbol: stock.symbol, name: stock.name, nameAr: stock.name_ar },
    days,
  };
}

export type History = { date: string | null; days: SessionDay[]; stocks: StockSnapshot[] };

export async function fetchHistory(requestedDate: string | undefined): Promise<History> {
  const db = publicDb();
  const days = await listSessionDays(db);
  const date =
    requestedDate && days.some((d) => d.date === requestedDate)
      ? requestedDate
      : (days[0]?.date ?? null);
  if (!date) return { date: null, days, stocks: [] };
  const symbols = rows(
    await db
      .from("session_totals")
      .select("symbol")
      .eq("session_date", date)
      .order("symbol", { ascending: true })
      .limit(500),
  ).flatMap((r) => (r.symbol ? [r.symbol] : []));
  return { date, days, stocks: await buildSnapshots(db, date, symbols) };
}
