CREATE TABLE public.daily_momentum (
  symbol text NOT NULL REFERENCES public.stocks(symbol) ON DELETE CASCADE,
  session_date date NOT NULL,
  call_contracts bigint NOT NULL DEFAULT 0 CHECK (call_contracts >= 0),
  put_contracts bigint NOT NULL DEFAULT 0 CHECK (put_contracts >= 0),
  signal public.momentum_signal GENERATED ALWAYS AS (public.classify_momentum(call_contracts, put_contracts)) STORED,
  is_demo boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'unknown',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (symbol, session_date)
);

CREATE INDEX daily_momentum_session_date_idx ON public.daily_momentum (session_date DESC);

GRANT SELECT ON public.daily_momentum TO anon, authenticated;
GRANT ALL ON public.daily_momentum TO service_role;

ALTER TABLE public.daily_momentum ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read daily momentum"
  ON public.daily_momentum
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE VIEW public.daily_session_dates
  WITH (security_invoker = true)
  AS
  SELECT
    session_date,
    bool_or(is_demo) AS is_demo,
    count(*)::integer AS stocks_count
  FROM public.daily_momentum
  GROUP BY session_date;

GRANT SELECT ON public.daily_session_dates TO anon, authenticated, service_role;