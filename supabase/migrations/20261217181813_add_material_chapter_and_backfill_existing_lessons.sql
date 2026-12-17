alter table public.materials add column if not exists chapter text;

update public.materials
set chapter = nullif(btrim(lesson), '')
where chapter is null and lesson is not null;
