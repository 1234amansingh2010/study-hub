drop index if exists public.materials_school_lesson_lookup_idx;
drop index if exists public.materials_course_lesson_lookup_idx;
alter table public.materials drop column if exists lesson;
