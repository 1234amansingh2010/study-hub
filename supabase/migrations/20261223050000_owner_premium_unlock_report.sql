-- Owner-only report of premium material unlocks.
create or replace function public.owner_premium_unlock_report()
returns table (
  record_id text,
  student_id uuid,
  student_name text,
  student_email text,
  board text,
  class_name text,
  course text,
  material_id uuid,
  material_title text,
  subject text,
  chapter text,
  material_type text,
  unlock_type text,
  coin_amount integer,
  unlocked_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_study_hub_owner() then
    raise exception 'Owner access required';
  end if;

  return query
  select
    ('purchase:' || p.id::text)::text,
    p.user_id,
    coalesce(pr.full_name, 'Student'),
    au.email::text,
    pr.board,
    pr.class_name,
    pr.course,
    m.id,
    m.title,
    m.subject,
    m.chapter,
    m.material_type,
    'Coins'::text,
    p.coin_amount,
    p.created_at
  from public.student_material_purchases p
  join public.profiles pr on pr.id = p.user_id
  left join auth.users au on au.id = p.user_id
  join public.materials m on m.id = p.material_id

  union all

  select
    ('grant:' || g.id::text)::text,
    g.user_id,
    coalesce(pr.full_name, 'Student'),
    au.email::text,
    pr.board,
    pr.class_name,
    pr.course,
    m.id,
    m.title,
    m.subject,
    m.chapter,
    m.material_type,
    'Owner Access'::text,
    null::integer,
    g.created_at
  from public.premium_access_grants g
  join public.profiles pr on pr.id = g.user_id
  left join auth.users au on au.id = g.user_id
  join public.materials m
    on (g.material_id = m.id or (g.grant_all_premium = true and g.material_id is null))
   and coalesce(m.is_premium, false) = true
  where not exists (
    select 1 from public.student_material_purchases p
    where p.user_id = g.user_id and p.material_id = m.id
  )
  order by 15 desc;
end;
$function$;

revoke all on function public.owner_premium_unlock_report() from public;
revoke all on function public.owner_premium_unlock_report() from anon;
grant execute on function public.owner_premium_unlock_report() to authenticated;
