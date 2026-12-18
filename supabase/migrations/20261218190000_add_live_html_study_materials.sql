alter table public.materials
  add column if not exists is_live_html boolean not null default false,
  add column if not exists live_html_content text,
  add column if not exists live_view_enabled boolean not null default true,
  add column if not exists live_updated_at timestamptz;

alter table public.materials
  add constraint materials_live_html_content_check
  check (is_live_html = false or (live_html_content is not null and length(live_html_content) > 0))
  not valid;
