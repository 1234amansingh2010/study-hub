-- Remove a redundant unique index; the primary key already enforces the same columns.
DROP INDEX IF EXISTS public.notification_reads_notification_student_uidx;
