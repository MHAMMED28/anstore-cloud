-- Read-only staging assertion for the UI workspace view.
do $$
declare
  v_reloptions text[];
  v_mismatches bigint;
begin
  select c.reloptions into v_reloptions
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'v_orders_workspace';

  if not ('security_invoker=true' = any(v_reloptions)) then
    raise exception 'v_orders_workspace must use security_invoker';
  end if;

  if has_table_privilege('anon', 'public.v_orders_workspace', 'select') then
    raise exception 'anon must not select v_orders_workspace';
  end if;

  if not has_table_privilege('authenticated', 'public.v_orders_workspace', 'select') then
    raise exception 'authenticated must select v_orders_workspace';
  end if;

  select count(*) into v_mismatches
  from public.v_orders_workspace w
  join public.v_order_financials f
    on f.store_id = w.store_id and f.order_id = w.order_id
  where w.recognized_store_sales is distinct from f.recognized_store_sales
     or w.order_discount is distinct from f.order_discount
     or w.store_net_collected is distinct from f.store_net_collected
     or w.store_remaining is distinct from f.store_remaining
     or w.store_customer_credit is distinct from f.store_customer_credit
     or w.delivery_fee is distinct from f.delivery_fee
     or w.delivery_remaining is distinct from f.delivery_remaining
     or w.total_customer_credit is distinct from f.total_customer_credit;

  if v_mismatches <> 0 then
    raise exception 'financial read-model mismatch count: %', v_mismatches;
  end if;
end
$$;
