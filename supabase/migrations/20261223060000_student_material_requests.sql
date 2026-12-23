create table if not exists public.student_material_requests (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references auth.users(id) on delete cascade,
 board text,
 class_name text not null,
 course text not null,
 subject text not null,
 chapter text not null,
 material_type text not null,
 details text,
 status text not null default 'pending' check (status in ('pending','in_progress','completed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists student_material_requests_created_idx on public.student_material_requests(created_at desc);
create index if not exists student_material_requests_student_idx on public.student_material_requests(student_id);
alter table public.student_material_requests enable row level security;
drop policy if exists "Students can create own material requests" on public.student_material_requests;
create policy "Students can create own material requests" on public.student_material_requests for insert to authenticated with check (auth.uid()=student_id);
drop policy if exists "Students can read own material requests" on public.student_material_requests;
create policy "Students can read own material requests" on public.student_material_requests for select to authenticated using (auth.uid()=student_id);
drop policy if exists "Staff can read material requests" on public.student_material_requests;
create policy "Staff can read material requests" on public.student_material_requests for select to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('owner','admin')));
drop policy if exists "Staff can update material requests" on public.student_material_requests;
create policy "Staff can update material requests" on public.student_material_requests for update to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('owner','admin'))) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('owner','admin')));
grant select,insert,update on public.student_material_requests to authenticated;
