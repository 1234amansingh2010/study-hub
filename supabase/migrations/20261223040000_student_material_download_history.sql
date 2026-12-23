create table if not exists public.student_material_downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  downloaded_at timestamptz not null default now(),
  constraint student_material_downloads_user_material_key unique (user_id, material_id)
);

create index if not exists student_material_downloads_user_date_idx
  on public.student_material_downloads (user_id, downloaded_at desc);

alter table public.student_material_downloads enable row level security;

drop policy if exists "Students read own material downloads" on public.student_material_downloads;
create policy "Students read own material downloads"
  on public.student_material_downloads for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Students record own material downloads" on public.student_material_downloads;
create policy "Students record own material downloads"
  on public.student_material_downloads for insert to authenticated
  with check (user_id = (select auth.uid()));

grant select, insert on public.student_material_downloads to authenticated;
