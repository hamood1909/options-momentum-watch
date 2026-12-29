# Roadmap

- [x] Add Alpaca options data provider (src/lib/alpaca.server.ts) and wire it into the ingest
- [x] Schedule the hourly ingest call on weekdays (New York session times, UTC cron covering both EST and EDT)
- [x] Alpaca keys saved as server secrets and accepted by Alpaca (HTTP 200)
- [x] First real ingest run checked locally — 16 real rows written for 2026-12-29, shown in the UI with no demo notice
- [ ] Publish so the hourly scheduled job runs against the live site
