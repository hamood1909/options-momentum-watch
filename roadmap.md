# Roadmap

- [x] Add Alpaca options data provider (src/lib/alpaca.server.ts) and wire it into the ingest
- [x] Schedule the hourly ingest call on weekdays (New York session times, UTC cron covering both EST and EDT)
- [ ] Alpaca keys saved but rejected by Alpaca (HTTP 401 on every endpoint, including /v2/account) — owner must re-enter the correct pair
- [ ] First real ingest run checked after publish (waits on valid keys and on publishing)
