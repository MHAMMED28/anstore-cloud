-- Read-only payment history for the order details workspace.
-- Balances remain sourced from v_order_financials; this view exposes posted
-- records and their ledger allocations without recreating balance formulas.

create or replace view public.v_order_payment_history
with (security_invoker = true)
as
with allocations as (
  select
    a.store_id,
    a.payment_id,
    a.order_id,
    coalesce(sum(a.amount) filter (where a.account = 'store'), 0)::numeric(14,2)
      as store_allocation,
    coalesce(sum(a.amount) filter (where a.account = 'delivery'), 0)::numeric(14,2)
      as delivery_allocation
  from public.payment_allocations a
  group by a.store_id, a.payment_id, a.order_id
)
select
  p.store_id,
  p.order_id,
  p.id as payment_id,
  p.direction,
  p.payment_kind,
  p.status,
  p.amount,
  p.method,
  p.received_at,
  p.notes,
  p.replaces_payment_id,
  p.voided_at,
  p.void_reason,
  p.created_at,
  coalesce(a.store_allocation, 0)::numeric(14,2) as store_allocation,
  coalesce(a.delivery_allocation, 0)::numeric(14,2) as delivery_allocation
from public.payments p
left join allocations a
  on a.store_id = p.store_id
 and a.payment_id = p.id
 and a.order_id = p.order_id;

comment on view public.v_order_payment_history is
  'RLS-aware order payment history with store and delivery allocations kept separate.';

revoke all on public.v_order_payment_history from public, anon;
grant select on public.v_order_payment_history to authenticated, service_role;

create or replace function public.rpc_order_read_model(p_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_result jsonb;
begin
  select o.store_id into v_store_id
  from public.orders o
  where o.id = p_order_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'order not found';
  end if;

  perform private.assert_store_role(
    v_store_id,
    array['owner', 'admin', 'accountant', 'staff', 'viewer']::public.member_role[]
  );

  select pg_catalog.jsonb_build_object(
    'order', pg_catalog.to_jsonb(o),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(i) order by i.line_no)
      from public.order_items i
      where i.store_id = o.store_id
        and i.order_id = o.id
        and i.archived_at is null
    ), '[]'::jsonb),
    'financials', pg_catalog.to_jsonb(f),
    'payments', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.to_jsonb(p)
        order by p.received_at desc, p.created_at desc, p.payment_id
      )
      from public.v_order_payment_history p
      where p.store_id = o.store_id
        and p.order_id = o.id
    ), '[]'::jsonb)
  ) into v_result
  from public.orders o
  join public.v_order_financials f
    on f.store_id = o.store_id
   and f.order_id = o.id
  where o.id = p_order_id;

  return v_result;
end;
$$;

comment on function public.rpc_order_read_model(uuid) is
  'Authorized order details read model: order, active items, canonical financials and payment history.';

revoke execute on function public.rpc_order_read_model(uuid) from public, anon;
grant execute on function public.rpc_order_read_model(uuid) to authenticated, service_role;
