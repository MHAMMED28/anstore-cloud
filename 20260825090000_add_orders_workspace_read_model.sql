-- Staging UI support read model.
--
-- Financial values remain sourced verbatim from v_order_financials. This view
-- only adds operational/customer fields needed by the orders workspace so the
-- client never reimplements accounting formulas or joins financial ledgers.

create or replace view public.v_orders_workspace
with (security_invoker = true)
as
select
  f.store_id,
  f.order_id,
  f.order_number,
  o.customer_name,
  o.customer_phone,
  o.delivery_address,
  o.delivery_time_from,
  o.delivery_time_to,
  o.details,
  o.design_notes,
  o.internal_notes,
  f.order_status,
  f.sales_status,
  f.payment_status,
  f.confirmed_at,
  f.delivery_due_date,
  f.archived_at,
  f.quoted_store_total,
  f.recognized_store_sales,
  f.store_net_collected,
  f.store_remaining,
  f.store_customer_credit,
  f.delivery_fee,
  f.delivery_collection_mode,
  f.delivery_customer_due,
  f.delivery_net_collected,
  f.delivery_remaining,
  f.delivery_customer_credit,
  f.total_customer_due_display,
  f.total_net_collected,
  f.total_remaining_display,
  f.total_customer_credit,
  f.active_item_count,
  o.delivery_included,
  o.version,
  o.created_at,
  o.updated_at
from public.v_order_financials as f
join public.orders as o
  on o.store_id = f.store_id
 and o.id = f.order_id;

comment on view public.v_orders_workspace is
  'RLS-aware orders workspace read model. Financial fields are selected unchanged from v_order_financials.';

revoke all on public.v_orders_workspace from public, anon;
grant select on public.v_orders_workspace to authenticated, service_role;
