create or replace function public.initialize_student_coin_wallet(p_referral_code text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_code text;
  v_referrer uuid;
  v_wallet public.student_coin_wallets%rowtype;
  v_welcome boolean := false;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.role in ('student','owner','admin')) then
    raise exception 'Student account required';
  end if;

  select referral_code into v_code from public.student_coin_wallets where user_id = v_uid;
  if v_code is null then
    v_code := upper(substr(replace(v_uid::text,'-',''),1,10));
    insert into public.student_coin_wallets(user_id, referral_code)
    values(v_uid, v_code)
    on conflict(user_id) do nothing;
  end if;

  if nullif(upper(trim(coalesce(p_referral_code,''))),'') is not null then
    select user_id into v_referrer
    from public.student_coin_wallets
    where referral_code = upper(trim(p_referral_code))
      and user_id <> v_uid;
    if v_referrer is not null then
      insert into public.student_referrals(referrer_id,referred_id,referral_code)
      values(v_referrer,v_uid,upper(trim(p_referral_code)))
      on conflict(referred_id) do nothing;
      if found then
        update public.student_coin_wallets set balance = balance + 3, updated_at = now() where user_id = v_referrer;
        insert into public.student_coin_transactions(user_id,amount,transaction_type,description,related_id)
        values(v_referrer,3,'referral_reward','Friend registered and logged in',v_uid);
      end if;
    end if;
  end if;

  update public.student_coin_wallets
    set welcome_seen_at = coalesce(welcome_seen_at, now()), updated_at = now()
    where user_id = v_uid and welcome_seen_at is null;
  v_welcome := found;

  if v_welcome then
    update public.student_coin_wallets
      set balance = balance + 5, updated_at = now()
      where user_id = v_uid;
    insert into public.student_coin_transactions(user_id,amount,transaction_type,description)
    values(v_uid,5,'welcome_bonus','First-login welcome bonus');
  end if;

  select * into v_wallet from public.student_coin_wallets where user_id = v_uid;
  return jsonb_build_object('balance',v_wallet.balance,'referral_code',v_wallet.referral_code,'welcome_required',v_welcome);
end;
$function$;