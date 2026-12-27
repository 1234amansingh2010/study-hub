-- Tighten isolated Audio Notes permissions.
-- Admin upload permission must not implicitly grant delete permission.
drop policy if exists "audio notes staff manage" on public.audio_notes;
drop policy if exists "audio notes staff read" on public.audio_notes;
drop policy if exists "audio notes staff insert" on public.audio_notes;
drop policy if exists "audio notes staff update" on public.audio_notes;
drop policy if exists "audio notes staff delete" on public.audio_notes;

create policy "audio notes staff read" on public.audio_notes
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'owner'
        or (p.role = 'admin' and exists (
          select 1 from public.admin_permissions ap
          where ap.admin_id = p.id and ap.can_upload = true
        ))
      )
  )
);

create policy "audio notes staff insert" on public.audio_notes
for insert to authenticated
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'owner'
        or (p.role = 'admin' and exists (
          select 1 from public.admin_permissions ap
          where ap.admin_id = p.id and ap.can_upload = true
        ))
      )
  )
);

create policy "audio notes staff update" on public.audio_notes
for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'owner'
        or (p.role = 'admin' and exists (
          select 1 from public.admin_permissions ap
          where ap.admin_id = p.id and ap.can_upload = true
        ))
      )
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'owner'
        or (p.role = 'admin' and exists (
          select 1 from public.admin_permissions ap
          where ap.admin_id = p.id and ap.can_upload = true
        ))
      )
  )
);

create policy "audio notes staff delete" on public.audio_notes
for delete to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'owner'
        or (p.role = 'admin' and exists (
          select 1 from public.admin_permissions ap
          where ap.admin_id = p.id and ap.can_delete = true
        ))
      )
  )
);

drop policy if exists "audio storage entitled read" on storage.objects;
create policy "audio storage entitled read" on storage.objects
for select to authenticated
using (
  bucket_id = 'audio-notes'
  and exists (
    select 1 from public.audio_notes a
    where (a.storage_path = name or a.source_pdf_path = name)
      and a.status = 'published'
      and (
        a.access_tier = 'free'
        or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner')
        or exists (
          select 1 from public.premium_access_grants g
          where g.user_id = auth.uid()
            and (g.grant_all_premium = true or g.material_id = a.related_material_id)
        )
        or exists (
          select 1 from public.student_material_purchases sp
          where sp.user_id = auth.uid() and sp.material_id = a.related_material_id
        )
      )
  )
);
