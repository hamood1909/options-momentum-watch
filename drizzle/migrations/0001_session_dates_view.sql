CREATE VIEW public.session_dates WITH (security_invoker = on) AS
SELECT session_date, bool_or(is_demo) AS is_demo, count(DISTINCT symbol)::int AS stocks_count
FROM public.hourly_momentum
GROUP BY session_date;
GRANT SELECT ON public.session_dates TO anon, authenticated, service_role;