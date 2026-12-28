# Roadmap

- [x] Add Alpaca options data provider (src/lib/alpaca.server.ts) and wire it into the ingest
- [x] Schedule the hourly ingest call on weekdays (New York session times, UTC cron covering both EST and EDT)
- [ ] Alpaca keys ALPACA_API_KEY_ID and ALPACA_API_SECRET_KEY saved as server secrets (waits on the owner: Project Settings → Secrets)
- [ ] First real ingest run checked after publish (waits on the keys and on publishing)
