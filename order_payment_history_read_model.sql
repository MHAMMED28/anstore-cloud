do $$
declare
  v_reloptions text[];
  v_mismatches bigint;
begin
  select c.reloptions into v_reloptions
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'v_order_payment_history';

  if not ('security_invoker=true' = any(v_reloptions)) then
    raise exception 'v_order_payment_history must use security_invoker';
  end if;

  if has_table_privilege('anon', 'public.v_order_payment_history', 'select') then
    raise exception 'anon must not select v_order_payment_history';
  end if;

  if not has_table_privilege('authenticated', 'public.v_order_payment_history', 'select') then
    raise exception 'authenticated must select v_order_payment_history';
  end if;

  select count(*) into v_mismatches
  from public.v_order_payment_history h
  join public.payments p
    on p.store_id = h.store_id and p.id = h.payment_id and p.order_id = h.order_id
  where h.amount is distinct from p.amount
     or (h.store_allocation + h.delivery_allocation) is distinct from p.amount;

  if v_mismatches <> 0 then
    raise exception 'payment history allocation mismatch count: %', v_mismatches;
  end if;
end
$$;
