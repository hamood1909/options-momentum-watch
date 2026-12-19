-- Signals
CREATE TYPE public.momentum_signal AS ENUM ('strong_up', 'medium_up', 'medium_down', 'strong_down');
CREATE TYPE public.app_role AS ENUM ('admin');

-- Single source of truth for the classification rule.
-- CALL share >= 65% strong up, >= 50% medium up, > 35% medium down, else strong down.
CREATE OR REPLACE FUNCTION public.classify_momentum(_calls bigint, _puts bigint)
RETURNS public.momentum_signal
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN coalesce(_calls, 0) + coalesce(_puts, 0) <= 0 THEN NULL
    WHEN _calls::numeric / (_calls + _puts) >= 0.65 THEN 'strong_up'::public.momentum_signal
    WHEN _calls::numeric / (_calls + _puts) >= 0.50 THEN 'medium_up'::public.momentum_signal
    WHEN _calls::numeric / (_calls + _puts) > 0.35 THEN 'medium_down'::public.momentum_signal
    ELSE 'strong_down'::public.momentum_signal
  END
$$;

-- Stocks
CREATE TABLE public.stocks (
  symbol text PRIMARY KEY,
  name text NOT NULL,
  name_ar text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.stocks TO anon, authenticated;
GRANT ALL ON public.stocks TO service_role;
ALTER TABLE public.stocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read stocks" ON public.stocks FOR SELECT TO anon, authenticated USING (true);

-- Hourly momentum (hour_slot 1..7 = 09:30, 10:30 ... 15:30 New York time)
CREATE TABLE public.hourly_momentum (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL REFERENCES public.stocks(symbol) ON DELETE CASCADE,
  session_date date NOT NULL,
  hour_slot smallint NOT NULL CHECK (hour_slot BETWEEN 1 AND 7),
  call_contracts bigint NOT NULL DEFAULT 0 CHECK (call_contracts >= 0),
  put_contracts bigint NOT NULL DEFAULT 0 CHECK (put_contracts >= 0),
  signal public.momentum_signal GENERATED ALWAYS AS (public.classify_momentum(call_contracts, put_contracts)) STORED,
  is_demo boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'unknown',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (symbol, session_date, hour_slot)
);
CREATE INDEX hourly_momentum_date_symbol_idx ON public.hourly_momentum (session_date DESC, symbol);
GRANT SELECT ON public.hourly_momentum TO anon, authenticated;
GRANT ALL ON public.hourly_momentum TO service_role;
ALTER TABLE public.hourly_momentum ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read hourly momentum" ON public.hourly_momentum FOR SELECT TO anon, authenticated USING (true);

-- Daily signal, issued once at session close
CREATE TABLE public.daily_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL REFERENCES public.stocks(symbol) ON DELETE CASCADE,
  session_date date NOT NULL,
  call_contracts bigint NOT NULL DEFAULT 0 CHECK (call_contracts >= 0),
  put_contracts bigint NOT NULL DEFAULT 0 CHECK (put_contracts >= 0),
  signal public.momentum_signal GENERATED ALWAYS AS (public.classify_momentum(call_contracts, put_contracts)) STORED,
  is_demo boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'unknown',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (symbol, session_date)
);
CREATE INDEX daily_signals_date_idx ON public.daily_signals (session_date DESC);
GRANT SELECT ON public.daily_signals TO anon, authenticated;
GRANT ALL ON public.daily_signals TO service_role;
ALTER TABLE public.daily_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read daily signals" ON public.daily_signals FOR SELECT TO anon, authenticated USING (true);

-- Running totals per stock per session
CREATE VIEW public.session_totals WITH (security_invoker = on) AS
SELECT
  h.symbol,
  h.session_date,
  sum(h.call_contracts)::bigint AS call_contracts,
  sum(h.put_contracts)::bigint AS put_contracts,
  count(*)::int AS hours_reported,
  bool_or(h.is_demo) AS is_demo,
  public.classify_momentum(sum(h.call_contracts)::bigint, sum(h.put_contracts)::bigint) AS signal,
  CASE WHEN sum(h.call_contracts) + sum(h.put_contracts) > 0
    THEN round(greatest(sum(h.call_contracts), sum(h.put_contracts))::numeric * 100
         / (sum(h.call_contracts) + sum(h.put_contracts)), 1)
    ELSE 0 END AS dominance_pct
FROM public.hourly_momentum h
GROUP BY h.symbol, h.session_date;
GRANT SELECT ON public.session_totals TO anon, authenticated, service_role;

-- Roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- The first account to register becomes the site owner (admin).
CREATE OR REPLACE FUNCTION public.assign_first_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.assign_first_admin() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created_assign_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.assign_first_admin();

-- Alert settings (single row, owner only)
CREATE TABLE public.alert_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  notify_strong_up boolean NOT NULL DEFAULT true,
  notify_strong_down boolean NOT NULL DEFAULT true,
  notify_medium boolean NOT NULL DEFAULT false,
  notify_daily boolean NOT NULL DEFAULT true,
  watch_symbols text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.alert_settings TO authenticated;
GRANT ALL ON public.alert_settings TO service_role;
ALTER TABLE public.alert_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads alert settings" ON public.alert_settings FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owner inserts alert settings" ON public.alert_settings FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owner updates alert settings" ON public.alert_settings FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.alert_settings (id) VALUES (true);

-- Alerts shown in the dashboard (hour_slot 0 = daily signal)
CREATE TABLE public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL REFERENCES public.stocks(symbol) ON DELETE CASCADE,
  session_date date NOT NULL,
  hour_slot smallint NOT NULL DEFAULT 0 CHECK (hour_slot BETWEEN 0 AND 7),
  signal public.momentum_signal NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (symbol, session_date, hour_slot)
);
CREATE INDEX alerts_created_idx ON public.alerts (created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads alerts" ON public.alerts FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owner updates alerts" ON public.alerts FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owner deletes alerts" ON public.alerts FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- Data refresh log (owner only)
CREATE TABLE public.ingest_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ran_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL,
  status text NOT NULL,
  session_date date,
  hour_slot smallint,
  rows_written int NOT NULL DEFAULT 0,
  message text
);
CREATE INDEX ingest_runs_ran_at_idx ON public.ingest_runs (ran_at DESC);
GRANT SELECT ON public.ingest_runs TO authenticated;
GRANT ALL ON public.ingest_runs TO service_role;
ALTER TABLE public.ingest_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads ingest runs" ON public.ingest_runs FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- Reference rows: stocks
INSERT INTO public.stocks (symbol, name, name_ar) VALUES
  ('AAPL', 'Apple Inc.', 'أبل'),
  ('MSFT', 'Microsoft Corporation', 'مايكروسوفت'),
  ('NVDA', 'NVIDIA Corporation', 'إنفيديا'),
  ('TSLA', 'Tesla, Inc.', 'تسلا'),
  ('AMZN', 'Amazon.com, Inc.', 'أمازون'),
  ('META', 'Meta Platforms, Inc.', 'ميتا'),
  ('GOOGL', 'Alphabet Inc.', 'ألفابت'),
  ('AMD', 'Advanced Micro Devices, Inc.', 'إيه إم دي'),
  ('NFLX', 'Netflix, Inc.', 'نتفليكس'),
  ('JPM', 'JPMorgan Chase & Co.', 'جي بي مورغان'),
  ('SPY', 'SPDR S&P 500 ETF Trust', 'صندوق إس آند بي 500'),
  ('QQQ', 'Invesco QQQ Trust', 'صندوق ناسداك 100'),
  ('PLTR', 'Palantir Technologies Inc.', 'بالانتير'),
  ('COIN', 'Coinbase Global, Inc.', 'كوين بيس'),
  ('BA', 'The Boeing Company', 'بوينغ'),
  ('DIS', 'The Walt Disney Company', 'ديزني');

-- Demo rows (flagged is_demo, never real market data): 5 sessions x 7 hours x 16 stocks
INSERT INTO public.hourly_momentum (symbol, session_date, hour_slot, call_contracts, put_contracts, is_demo, source)
SELECT
  x.symbol, x.d, x.slot,
  round(x.total * x.share)::bigint,
  round(x.total * (1 - x.share))::bigint,
  true, 'demo'
FROM (
  SELECT
    s.symbol,
    d::date AS d,
    slot,
    (4000 + (('x' || substr(md5(s.symbol), 1, 6))::bit(24)::int % 60000)
      * (0.6 + (('x' || substr(md5(s.symbol || d::text || slot::text || 'v'), 1, 4))::bit(16)::int % 100) / 100.0)) AS total,
    least(0.92, greatest(0.08,
      0.18 + (('x' || substr(md5(s.symbol || d::text), 1, 4))::bit(16)::int % 65) / 100.0
      + ((('x' || substr(md5(s.symbol || d::text || slot::text), 1, 4))::bit(16)::int % 31) - 15) / 100.0
    )) AS share
  FROM public.stocks s
  CROSS JOIN generate_series('2026-12-14'::date, '2026-12-18'::date, interval '1 day') d
  CROSS JOIN generate_series(1, 7) slot
) x;

INSERT INTO public.daily_signals (symbol, session_date, call_contracts, put_contracts, is_demo, source)
SELECT symbol, session_date, sum(call_contracts), sum(put_contracts), true, 'demo'
FROM public.hourly_momentum
GROUP BY symbol, session_date;

INSERT INTO public.alerts (symbol, session_date, hour_slot, signal, is_demo)
SELECT symbol, session_date, 0, signal, true
FROM public.daily_signals
WHERE session_date = '2026-12-18' AND signal IN ('strong_up', 'strong_down');