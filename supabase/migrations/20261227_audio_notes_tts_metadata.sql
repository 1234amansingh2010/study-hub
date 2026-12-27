alter table public.audio_notes
  add column if not exists course text,
  add column if not exists medium text,
  add column if not exists audio_type text,
  add column if not exists language text;

comment on column public.audio_notes.course is 'Study Hub course selected when the audio note was created.';
comment on column public.audio_notes.medium is 'Learning medium selected for the audio note.';
comment on column public.audio_notes.audio_type is 'Study material/audio note type selected in Audio Studio.';
comment on column public.audio_notes.language is 'Spoken language selected for text-to-speech generation.';
