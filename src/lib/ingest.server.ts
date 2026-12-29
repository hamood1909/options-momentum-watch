// Hourly options-flow ingest. Connect a real data source by returning a provider
// from getProvider(); until then the job writes nothing, so no made-up numbers
// can ever be stored as real data.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { alpacaProvider } from "./alpaca.server";
import { LAST_SLOT, sessionClock, type Signal } from "./momentum";
import { STOCK_UNIVERSE } from "./stock-universe";

export type HourFlow = { symbol: string; calls: number; puts: number };

export interface OptionsFlowProvider {
  /** Short identifier stored with every row, e.g. "polygon". */
  id: string;
  /** Contracts traded per symbol during one hour slot of one session. */
  fetchHour(args: { symbols: string[]; sessionDate: string; hourSlot: number }): Promise<HourFlow[]>;
}

/** Active only when both Alpaca keys are saved as server secrets. */
export function getProvider(): OptionsFlowProvider | null {
  const keyId = process.env["ALPACA_API_KEY_ID"];
  const secret = process.env["ALPACA_API_SECRET_KEY"];
  return keyId && secret ? alpacaProvider(keyId, secret) : null;
}

/** The free data is about 15 minutes late, so an hour counts as finished a bit later. */
const DATA_DELAY_MS = 16 * 60_000;

export type IngestResult = { status: "no_source" | "outside_session" | "ok" | "error"; rows: number };

export async function runIngest(now: Date): Promise<IngestResult> {
  const provider = getProvider();
  if (!provider) return { status: "no_source", rows: 0 };

  const clock = sessionClock(new Date(now.getTime() - DATA_DELAY_MS));
  if (!clock.isTradingDay || clock.completedSlot === null) return { status: "outside_session", rows: 0 };
  const { sessionDate, completedSlot: hourSlot } = clock;

  try {
    // A 15-minute scheduler may invoke this endpoint more than once per slot.
    // Skip slots already completed successfully to avoid duplicate Alpaca requests.
    const { data: priorRun, error: priorRunError } = await supabaseAdmin
      .from("ingest_runs")
      .select("id")
      .eq("session_date", sessionDate)
      .eq("hour_slot", hourSlot)
      .eq("source", provider.id)
      .eq("status", "ok")
      .limit(1)
      .maybeSingle();
    if (priorRunError) throw new Error(priorRunError.message);
    if (priorRun) return { status: "ok", rows: 0 };

    // Keep the tracked universe complete without requiring a schema migration.
    const { error: universeError } = await supabaseAdmin
      .from("stocks")
      .upsert([...STOCK_UNIVERSE], { onConflict: "symbol", ignoreDuplicates: true });
    if (universeError) throw new Error(universeError.message);

    const { data: stocks, error: stocksError } = await supabaseAdmin
      .from("stocks")
      .select("symbol")
      .eq("is_active", true)
      .limit(1000);
    if (stocksError) throw new Error(stocksError.message);
    const symbols = (stocks ?? []).map((s) => s.symbol);
    const known = new Set(symbols);
    const flows = (await provider.fetchHour({ symbols, sessionDate, hourSlot })).filter(
      (f) => known.has(f.symbol) && f.calls >= 0 && f.puts >= 0 && f.calls + f.puts > 0,
    );

    if (flows.length > 0) {
      const { error } = await supabaseAdmin.from("hourly_momentum").upsert(
        flows.map((f) => ({
          symbol: f.symbol,
          session_date: sessionDate,
          hour_slot: hourSlot,
          call_contracts: Math.round(f.calls),
          put_contracts: Math.round(f.puts),
          is_demo: false,
          source: provider.id,
        })),
        { onConflict: "symbol,session_date,hour_slot" },
      );
      if (error) throw new Error(error.message);
    }

    const { data: settings } = await supabaseAdmin.from("alert_settings").select("*").limit(1);
    const prefs = settings?.[0];
    const wanted = (symbol: string, signal: Signal, daily: boolean) => {
      if (!prefs) return false;
      if (prefs.watch_symbols.length > 0 && !prefs.watch_symbols.includes(symbol)) return false;
      if (daily) return prefs.notify_daily;
      if (signal === "strong_up") return prefs.notify_strong_up;
      if (signal === "strong_down") return prefs.notify_strong_down;
      return prefs.notify_medium;
    };

    const alerts: { symbol: string; session_date: string; hour_slot: number; signal: Signal }[] = [];
    if (flows.length > 0) {
      const { data: written } = await supabaseAdmin
        .from("hourly_momentum")
        .select("symbol, signal")
        .eq("session_date", sessionDate)
        .eq("hour_slot", hourSlot)
        .limit(1000);
      for (const r of written ?? []) {
        if (r.signal && wanted(r.symbol, r.signal, false)) {
          alerts.push({ symbol: r.symbol, session_date: sessionDate, hour_slot: hourSlot, signal: r.signal });
        }
      }
    }

    // One daily signal per stock once the closing hour is in.
    if (hourSlot === LAST_SLOT) {
      const { data: totals, error } = await supabaseAdmin
        .from("session_totals")
        .select("symbol, call_contracts, put_contracts, signal")
        .eq("session_date", sessionDate)
        .eq("is_demo", false)
        .limit(1000);
      if (error) throw new Error(error.message);
      const daily = (totals ?? []).flatMap((t) =>
        t.symbol
          ? [
              {
                symbol: t.symbol,
                session_date: sessionDate,
                call_contracts: t.call_contracts ?? 0,
                put_contracts: t.put_contracts ?? 0,
                is_demo: false,
                source: provider.id,
              },
            ]
          : [],
      );
      if (daily.length > 0) {
        const { error: dailyError } = await supabaseAdmin
          .from("daily_signals")
          .upsert(daily, { onConflict: "symbol,session_date" });
        if (dailyError) throw new Error(dailyError.message);
      }
      for (const t of totals ?? []) {
        if (t.symbol && t.signal && wanted(t.symbol, t.signal, true)) {
          alerts.push({ symbol: t.symbol, session_date: sessionDate, hour_slot: 0, signal: t.signal });
        }
      }
    }

    if (alerts.length > 0) {
      await supabaseAdmin
        .from("alerts")
        .upsert(alerts, { onConflict: "symbol,session_date,hour_slot", ignoreDuplicates: true });
    }

    await supabaseAdmin.from("ingest_runs").insert({
      source: provider.id,
      status: "ok",
      session_date: sessionDate,
      hour_slot: hourSlot,
      rows_written: flows.length,
    });
    return { status: "ok", rows: flows.length };
  } catch (error) {
    console.error("[ingest] failed:", error);
    await supabaseAdmin.from("ingest_runs").insert({
      source: provider.id,
      status: "error",
      session_date: sessionDate,
      hour_slot: hourSlot,
      message: error instanceof Error ? error.message.slice(0, 300) : "unknown error",
    });
    return { status: "error", rows: 0 };
  }
}
