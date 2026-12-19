import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { fetchHistory, fetchSearch, fetchStockDetail, fetchTopMovers } from "./market.server";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export const getTopMovers = createServerFn({ method: "GET" }).handler(async () => fetchTopMovers());

export const searchStocks = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().max(60) }).parse(d))
  .handler(async ({ data }) => fetchSearch(data.q));

export const getStockDetail = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ symbol: z.string().regex(/^[A-Za-z.-]{1,10}$/), date: dateSchema }).parse(d),
  )
  .handler(async ({ data }) => fetchStockDetail(data.symbol.toUpperCase(), data.date));

export const getHistory = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ date: dateSchema }).parse(d))
  .handler(async ({ data }) => fetchHistory(data.date));
