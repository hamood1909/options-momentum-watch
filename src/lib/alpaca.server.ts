// Free Alpaca data for personal testing: option volume, delayed about 15 minutes.
import type { HourFlow, OptionsFlowProvider } from "./ingest.server";
import { HOUR_SLOTS } from "./momentum";

const TRADING_URL = "https://paper-api.alpaca.markets/v2/options/contracts";
const BARS_URL = "https://data.alpaca.markets/v1beta1/options/bars";
/** Include several monthly/weekly expirations so symbols with less frequent cycles are not missed. */
const EXPIRY_DAYS = 45;
/** The free plan allows about 200 requests a minute. */
const GAP_MS = 320;

/** A New York wall-clock time on a given date, as a UTC Date (handles daylight saving). */
export function newYorkToUtc(date: string, minutes: number): Date {
  const wall = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  const zone = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    timeZoneName: "longOffset",
  })
    .formatToParts(new Date(wall))
    .find((p) => p.type === "timeZoneName")?.value;
  const hours = Number(/GMT([+-]\d{2})/.exec(zone ?? "")?.[1]);
  if (!Number.isFinite(hours)) throw new Error("Cannot read New York time offset");
  return new Date(wall - hours * 3_600_000);
}

export function alpacaProvider(keyId: string, secret: string): OptionsFlowProvider {
  const headers = { "APCA-API-KEY-ID": keyId, "APCA-API-SECRET-KEY": secret };

  async function get<T>(url: string): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      await new Promise((r) => setTimeout(r, GAP_MS));
      const res = await fetch(url, { headers });
      if (res.ok) return (await res.json()) as T;
      if (res.status !== 429 || attempt === 3) {
        const detail = (await res.text()).slice(0, 240);
        throw new Error(`Alpaca request failed: ${res.status}${detail ? ` - ${detail}` : ""}`);
      }
      await new Promise((r) => setTimeout(r, 20_000));
    }
  }

  /** Follows next_page_token until every page has been read. */
  async function pages<T extends { next_page_token?: string | null }>(
    base: string,
    params: Record<string, string>,
    onPage: (page: T) => void,
  ) {
    const query = new URLSearchParams(params);
    for (;;) {
      const page = await get<T>(`${base}?${query}`);
      onPage(page);
      if (!page.next_page_token) return;
      query.set("page_token", page.next_page_token);
    }
  }

  return {
    id: "alpaca",
    async fetchHour({ symbols, sessionDate, hourSlot }): Promise<HourFlow[]> {
      const slot = HOUR_SLOTS.find((s) => s.slot === hourSlot);
      if (!slot) return [];
      const start = newYorkToUtc(sessionDate, slot.startMin);
      const end = newYorkToUtc(sessionDate, slot.endMin);
      const lastExpiry = new Date(Date.parse(`${sessionDate}T00:00:00Z`) + EXPIRY_DAYS * 86_400_000)
        .toISOString()
        .slice(0, 10);

      const flows: HourFlow[] = [];
      for (const symbol of symbols) {
        const types = new Map<string, "call" | "put">();
        await pages<{
          option_contracts: { symbol: string; type: "call" | "put" }[];
          next_page_token?: string | null;
        }>(
          TRADING_URL,
          {
            underlying_symbols: symbol,
            expiration_date_gte: sessionDate,
            expiration_date_lte: lastExpiry,
            limit: "10000",
          },
          (page) => {
            for (const c of page.option_contracts ?? []) types.set(c.symbol, c.type);
          },
        );

        // Keep a focused diagnostic for SPCX so missing contracts and zero-volume
        // bars can be distinguished in server logs without exposing credentials.
        if (symbol === "SPCX") {
          const callCount = [...types.values()].filter((type) => type === "call").length;
          const putCount = [...types.values()].filter((type) => type === "put").length;
          console.info(`[alpaca] SPCX contracts found: ${types.size} (calls: ${callCount}, puts: ${putCount})`);
        }

        const flow: HourFlow = { symbol, calls: 0, puts: 0 };
        const contracts = [...types.keys()];
        for (let i = 0; i < contracts.length; i += 100) {
          await pages<{
            bars: Record<string, { t: string; v: number }[]>;
            next_page_token?: string | null;
          }>(
            BARS_URL,
            {
              symbols: contracts.slice(i, i + 100).join(","),
              timeframe: "30Min",
              start: start.toISOString(),
              end: new Date(end.getTime() - 60_000).toISOString(),
              limit: "10000",
            },
            (page) => {
              for (const [contract, bars] of Object.entries(page.bars ?? {})) {
                const volume = bars.reduce((sum, b) => sum + b.v, 0);
                if (types.get(contract) === "call") flow.calls += volume;
                else if (types.get(contract) === "put") flow.puts += volume;
              }
            },
          );
        }
        flows.push(flow);
      }
      return flows;
    },
  };
}
