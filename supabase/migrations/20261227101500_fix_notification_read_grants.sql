-- Permit PostgREST to prepare notification reads during session restoration.
-- RLS remains enabled and there are no anon policies, so anon receives zero rows.
GRANT SELECT ON TABLE public.notifications TO anon;
GRANT SELECT ON TABLE public.notification_reads TO anon;
