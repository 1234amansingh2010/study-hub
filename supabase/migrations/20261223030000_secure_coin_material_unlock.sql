-- Secure, atomic premium material unlock using student coins.
-- One coin represents non-cash Study Hub platform credit only.
create or replace function public.purchase_premium_material_with_coins(p_material_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_material public.materials%rowtype;
  v_price numeric(10,2);
  v_cost integer;
  v_balance integer;
  v_purchase public.student_material_purchases%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid;

  if v_role is null or v_role not in ('student', 'admin') then
    raise exception 'Student portal account required';
  end if;

  select * into v_material
  from public.materials
  where id = p_material_id
    and coalesce(is_premium, false) = true;

  if not found then
    raise exception 'Premium material not found';
  end if;

  v_price := coalesce(v_material.discount_price, v_material.original_price);
  if v_price is null or v_price < 0 then
    raise exception 'Material price is not configured';
  end if;
  v_cost := ceil(v_price)::integer;

  insert into public.student_coin_wallets(user_id, referral_code)
  values (v_uid, upper(substr(replace(v_uid::text, '-', ''), 1, 10)))
  on conflict (user_id) do nothing;

  -- Lock this wallet so concurrent requests cannot overspend its balance.
  select w.balance into v_balance
  from public.student_coin_wallets w
  where w.user_id = v_uid
  for update;

  select * into v_purchase
  from public.student_material_purchases
  where user_id = v_uid
    and material_id = p_material_id;

  if found then
    insert into public.premium_access_grants(user_id, material_id, grant_all_premium, created_by)
    values (v_uid, p_material_id, false, v_uid)
    on conflict do nothing;

    return jsonb_build_object(
      'success', true,
      'already_purchased', true,
      'purchase_id', v_purchase.id,
      'coin_amount', v_purchase.coin_amount,
      'balance', v_balance
    );
  end if;

  if v_balance < v_cost then
    return jsonb_build_object(
      'success', false,
      'insufficient_coins', true,
      'balance', v_balance,
      'required', v_cost
    );
  end if;

  update public.student_coin_wallets
  set balance = balance - v_cost,
      updated_at = now()
  where user_id = v_uid;

  insert into public.student_material_purchases(user_id, material_id, coin_amount, rupee_value)
  values (v_uid, p_material_id, v_cost, v_price)
  returning * into v_purchase;

  insert into public.student_coin_transactions(user_id, amount, transaction_type, description, related_id)
  values (v_uid, -v_cost, 'material_purchase', 'Unlocked: ' || v_material.title, p_material_id);

  insert into public.premium_access_grants(user_id, material_id, grant_all_premium, created_by)
  values (v_uid, p_material_id, false, v_uid)
  on conflict do nothing;

  return jsonb_build_object(
    'success', true,
    'already_purchased', false,
    'purchase_id', v_purchase.id,
    'coin_amount', v_cost,
    'balance', v_balance - v_cost
  );
end;
$function$;

revoke all on function public.purchase_premium_material_with_coins(uuid) from public;
revoke all on function public.purchase_premium_material_with_coins(uuid) from anon;
grant execute on function public.purchase_premium_material_with_coins(uuid) to authenticated;
