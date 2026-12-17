ALTER TABLE public.materials
  ADD COLUMN IF NOT EXISTS lesson text;

CREATE INDEX IF NOT EXISTS materials_school_lesson_lookup_idx
  ON public.materials (board, class_name, medium, subject, lesson)
  WHERE lesson IS NOT NULL;

CREATE INDEX IF NOT EXISTS materials_course_lesson_lookup_idx
  ON public.materials (exam, medium, subject, lesson)
  WHERE lesson IS NOT NULL;
