-- STUDY HUB Audio Notes: isolated schema + private storage bucket.
-- Apply this migration to the Supabase project before using the Audio Studio.
create extension if not exists pgcrypto;

create table if not exists public.audio_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  board text,
  class_name text,
  subject text not null,
  chapter text not null,
  access_tier text not null default 'free' check (access_tier in ('free','premium')),
  voice text not null default 'female' check (voice in ('male','female')),
  audio_format text not null check (audio_format in ('mp3','wav')),
  storage_path text not null unique,
  source_pdf_path text,
  related_material_id uuid references public.materials(id) on delete set null,
  notes_text text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.audio_notes enable row level security;

drop policy if exists "audio notes staff manage" on public.audio_notes;
create policy "audio notes staff manage" on public.audio_notes
for all to authenticated
using (
  exists (select 1 from public.profiles p where p.id=auth.uid() and
    (p.role='owner' or (p.role='admin' and exists (
      select 1 from public.admin_permissions ap where ap.admin_id=p.id and ap.can_upload=true
    )))
  )
)
with check (
  exists (select 1 from public.profiles p where p.id=auth.uid() and
    (p.role='owner' or (p.role='admin' and exists (
      select 1 from public.admin_permissions ap where ap.admin_id=p.id and ap.can_upload=true
    )))
  )
);

drop policy if exists "audio notes students read free or entitled" on public.audio_notes;
create policy "audio notes students read free or entitled" on public.audio_notes
for select to authenticated
using (
  status='published' and (
    access_tier='free' or exists (
      select 1 from public.profiles p where p.id=auth.uid() and p.role='owner'
    ) or exists (
      select 1 from public.profiles p where p.id=auth.uid() and p.role='owner'
    ) or exists (
      select 1 from public.premium_access_grants g
      where g.user_id=auth.uid() and (g.grant_all_premium=true or g.material_id=audio_notes.related_material_id)
    ) or exists (
      select 1 from public.student_material_purchases sp
      where sp.user_id=auth.uid() and sp.material_id=audio_notes.related_material_id
    )
  )
);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('audio-notes','audio-notes',false,104857600,
  array['audio/mpeg','audio/wav','application/pdf'])
on conflict (id) do update set
  public=false,
  file_size_limit=104857600,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "audio storage staff upload" on storage.objects;
create policy "audio storage staff upload" on storage.objects
for insert to authenticated with check (
  bucket_id='audio-notes' and exists (
    select 1 from public.profiles p where p.id=auth.uid() and
    (p.role='owner' or (p.role='admin' and exists (
      select 1 from public.admin_permissions ap where ap.admin_id=p.id and ap.can_upload=true
    )))
  )
);
drop policy if exists "audio storage entitled read" on storage.objects;
create policy "audio storage entitled read" on storage.objects
for select to authenticated using (
  bucket_id='audio-notes' and exists (
    select 1 from public.audio_notes a
    where a.storage_path=name and a.status='published' and (
      a.access_tier='free'
      or exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='owner')
      or exists (select 1 from public.premium_access_grants g where g.user_id=auth.uid()
        and (g.grant_all_premium=true or g.material_id=a.related_material_id))
      or exists (select 1 from public.student_material_purchases sp where sp.user_id=auth.uid() and sp.material_id=a.related_material_id)
    )
  )
);
drop policy if exists "audio storage staff delete" on storage.objects;
create policy "audio storage staff delete" on storage.objects
for delete to authenticated using (
  bucket_id='audio-notes' and exists (
    select 1 from public.profiles p where p.id=auth.uid() and
    (p.role='owner' or (p.role='admin' and exists (
      select 1 from public.admin_permissions ap where ap.admin_id=p.id and ap.can_delete=true
    )))
  )
);

create index if not exists audio_notes_library_idx
on public.audio_notes(status, access_tier, created_at desc);
