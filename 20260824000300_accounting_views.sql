-- Canonical accounting and reporting views. All UI/report consumers must use these.

create view public.v_order_item_totals
with (security_invoker = true)
as
select
  o.store_id,
  o.id as order_id,
  coalesce(sum(round(oi.quantity * oi.unit_price, 2)) filter (where oi.archived_at is null), 0)::numeric(14,2)
    as gross_item_amount,
  coalesce(sum(oi.line_discount) filter (where oi.archived_at is null), 0)::numeric(14,2)
    as line_discounts,
  coalesce(sum(oi.line_total) filter (where oi.archived_at is null), 0)::numeric(14,2)
    as item_total_after_line_discounts,
  count(oi.id) filter (where oi.archived_at is null)::integer as active_item_count
from public.orders o
left join public.order_items oi
  on oi.store_id = o.store_id and oi.order_id = o.id
group by o.store_id, o.id;

create view public.v_payment_account_totals
with (security_invoker = true)
as
select
  o.store_id,
  o.id as order_id,
  coalesce(sum(
    case when p.status = 'posted' and a.account = 'store' and p.direction = 'receipt' then a.amount
         when p.status = 'posted' and a.account = 'store' and p.direction = 'refund' then -a.amount
         else 0 end
  ), 0)::numeric(14,2) as store_net_collected,
  coalesce(sum(
    case when p.status = 'posted' and a.account = 'delivery' and p.direction = 'receipt' then a.amount
         when p.status = 'posted' and a.account = 'delivery' and p.direction = 'refund' then -a.amount
         else 0 end
  ), 0)::numeric(14,2) as delivery_net_collected,
  coalesce(sum(
    case when p.status = 'posted' and p.direction = 'receipt' then a.amount
         when p.status = 'posted' and p.direction = 'refund' then -a.amount
         else 0 end
  ), 0)::numeric(14,2) as total_net_collected
from public.orders o
left join public.payments p
  on p.store_id = o.store_id and p.order_id = o.id
left join public.payment_allocations a
  on a.store_id = p.store_id and a.payment_id = p.id and a.order_id = p.order_id
group by o.store_id, o.id;

create view public.v_order_financials
with (security_invoker = true)
as
with base as (
  select
    o.*,
    i.gross_item_amount,
    i.line_discounts,
    i.item_total_after_line_discounts,
    i.active_item_count,
    greatest(i.item_total_after_line_discounts - o.order_discount, 0)::numeric(14,2) as quoted_store_total,
    case when o.sales_status = 'confirmed'
      then greatest(i.item_total_after_line_discounts - o.order_discount, 0)
      else 0 end::numeric(14,2) as recognized_store_sales,
    case when o.sales_status = 'confirmed'
               and o.delivery_collection_mode = 'customer_via_store'
      then o.delivery_fee else 0 end::numeric(14,2) as delivery_customer_due,
    p.store_net_collected,
    p.delivery_net_collected,
    p.total_net_collected
  from public.orders o
  join public.v_order_item_totals i
    on i.store_id = o.store_id and i.order_id = o.id
  join public.v_payment_account_totals p
    on p.store_id = o.store_id and p.order_id = o.id
), balances as (
  select
    b.*,
    (b.recognized_store_sales - b.store_net_collected)::numeric(14,2) as store_balance_signed,
    (b.delivery_customer_due - b.delivery_net_collected)::numeric(14,2) as delivery_balance_signed
  from base b
)
select
  x.store_id,
  x.id as order_id,
  x.order_number,
  x.order_status,
  x.sales_status,
  x.confirmed_at,
  x.delivery_due_date,
  x.archived_at,
  x.gross_item_amount,
  x.line_discounts,
  x.item_total_after_line_discounts,
  x.order_discount,
  x.quoted_store_total,
  x.recognized_store_sales,
  x.delivery_fee,
  x.delivery_collection_mode,
  x.delivery_customer_due,
  (x.recognized_store_sales + x.delivery_customer_due)::numeric(14,2) as total_customer_due_display,
  x.store_net_collected,
  x.delivery_net_collected,
  x.total_net_collected,
  x.store_balance_signed,
  x.delivery_balance_signed,
  greatest(x.store_balance_signed, 0)::numeric(14,2) as store_remaining,
  greatest(-x.store_balance_signed, 0)::numeric(14,2) as store_customer_credit,
  greatest(x.delivery_balance_signed, 0)::numeric(14,2) as delivery_remaining,
  greatest(-x.delivery_balance_signed, 0)::numeric(14,2) as delivery_customer_credit,
  (greatest(x.store_balance_signed, 0) + greatest(x.delivery_balance_signed, 0))::numeric(14,2)
    as total_remaining_display,
  (greatest(-x.store_balance_signed, 0) + greatest(-x.delivery_balance_signed, 0))::numeric(14,2)
    as total_customer_credit,
  case
    when greatest(-x.store_balance_signed, 0) + greatest(-x.delivery_balance_signed, 0) > 0 then 'customer_credit'
    when x.recognized_store_sales + x.delivery_customer_due = 0 and x.total_net_collected = 0 then 'not_due'
    when x.store_balance_signed <= 0 and x.delivery_balance_signed <= 0 then 'paid'
    when x.total_net_collected = 0 then 'unpaid'
    else 'partial'
  end as payment_status,
  x.active_item_count
from balances x;

create view public.v_orders_created_by_day
with (security_invoker = true)
as
select
  o.store_id,
  (o.created_at at time zone s.timezone)::date as report_date,
  count(*)::bigint as order_count,
  count(*) filter (where o.archived_at is null and o.order_status <> 'cancelled')::bigint as active_order_count
from public.orders o
join public.stores s on s.id = o.store_id
group by o.store_id, (o.created_at at time zone s.timezone)::date;

create view public.v_sales_by_day
with (security_invoker = true)
as
select
  f.store_id,
  (f.confirmed_at at time zone s.timezone)::date as report_date,
  count(*)::bigint as confirmed_order_count,
  sum(f.recognized_store_sales)::numeric(14,2) as store_sales,
  sum(f.delivery_fee)::numeric(14,2) as delivery_fees_reference,
  sum(f.delivery_customer_due)::numeric(14,2) as delivery_customer_due
from public.v_order_financials f
join public.stores s on s.id = f.store_id
where f.sales_status = 'confirmed'
group by f.store_id, (f.confirmed_at at time zone s.timezone)::date;

create view public.v_collections_by_day
with (security_invoker = true)
as
select
  p.store_id,
  (p.received_at at time zone s.timezone)::date as report_date,
  sum(case when p.direction = 'receipt' and a.account = 'store' then a.amount else 0 end)::numeric(14,2)
    as store_receipts,
  sum(case when p.direction = 'refund' and a.account = 'store' then a.amount else 0 end)::numeric(14,2)
    as store_refunds,
  sum(case when p.direction = 'receipt' and a.account = 'delivery' then a.amount else 0 end)::numeric(14,2)
    as delivery_receipts,
  sum(case when p.direction = 'refund' and a.account = 'delivery' then a.amount else 0 end)::numeric(14,2)
    as delivery_refunds,
  sum(case when p.direction = 'receipt' then a.amount else -a.amount end)::numeric(14,2)
    as total_net_cash_movement
from public.payments p
join public.payment_allocations a
  on a.store_id = p.store_id and a.payment_id = p.id and a.order_id = p.order_id
join public.stores s on s.id = p.store_id
where p.status = 'posted'
group by p.store_id, (p.received_at at time zone s.timezone)::date;

create view public.v_delivery_report_detail
with (security_invoker = true)
as
select
  r.store_id,
  (r.dispatched_at at time zone s.timezone)::date as report_date,
  r.id as delivery_run_id,
  r.cycle_no,
  r.order_id,
  o.order_number,
  o.customer_name,
  o.customer_phone,
  o.delivery_address,
  r.dispatched_at,
  case
    when r.voided_at is not null then 'voided'
    when r.delivered_at is not null then 'delivered'
    when r.returned_at is not null then 'returned'
    else 'active'
  end::public.delivery_run_outcome as outcome,
  r.chargeable,
  r.delivery_fee_snapshot,
  case when r.chargeable and r.voided_at is null then r.delivery_fee_snapshot else 0 end::numeric(14,2)
    as chargeable_delivery_fee
from public.delivery_runs r
join public.orders o on o.store_id = r.store_id and o.id = r.order_id
join public.stores s on s.id = r.store_id;

create view public.v_delivery_by_day
with (security_invoker = true)
as
select
  d.store_id,
  d.report_date,
  count(*) filter (where d.outcome <> 'voided')::bigint as dispatch_count,
  count(distinct d.order_id) filter (where d.outcome <> 'voided')::bigint as order_count,
  sum(d.chargeable_delivery_fee)::numeric(14,2) as delivery_fees
from public.v_delivery_report_detail d
group by d.store_id, d.report_date;

create view public.v_expenses_by_day
with (security_invoker = true)
as
select
  e.store_id,
  (e.expense_at at time zone s.timezone)::date as report_date,
  count(*)::bigint as expense_count,
  sum(e.amount)::numeric(14,2) as expenses
from public.expenses e
join public.stores s on s.id = e.store_id
where e.status = 'posted'
group by e.store_id, (e.expense_at at time zone s.timezone)::date;

create view public.v_dashboard_by_day
with (security_invoker = true)
as
with keys as (
  select store_id, report_date from public.v_orders_created_by_day
  union
  select store_id, report_date from public.v_sales_by_day
  union
  select store_id, report_date from public.v_collections_by_day
  union
  select store_id, report_date from public.v_delivery_by_day
  union
  select store_id, report_date from public.v_expenses_by_day
)
select
  k.store_id,
  k.report_date,
  coalesce(o.order_count, 0) as orders_created,
  coalesce(o.active_order_count, 0) as active_orders_created,
  coalesce(sa.confirmed_order_count, 0) as confirmed_orders,
  coalesce(sa.store_sales, 0)::numeric(14,2) as store_sales,
  coalesce(c.store_receipts, 0)::numeric(14,2) as store_receipts,
  coalesce(c.store_refunds, 0)::numeric(14,2) as store_refunds,
  coalesce(c.delivery_receipts, 0)::numeric(14,2) as delivery_receipts,
  coalesce(c.delivery_refunds, 0)::numeric(14,2) as delivery_refunds,
  coalesce(d.dispatch_count, 0) as delivery_dispatches,
  coalesce(d.delivery_fees, 0)::numeric(14,2) as delivery_fees,
  coalesce(e.expense_count, 0) as expense_count,
  coalesce(e.expenses, 0)::numeric(14,2) as expenses
from keys k
left join public.v_orders_created_by_day o using (store_id, report_date)
left join public.v_sales_by_day sa using (store_id, report_date)
left join public.v_collections_by_day c using (store_id, report_date)
left join public.v_delivery_by_day d using (store_id, report_date)
left join public.v_expenses_by_day e using (store_id, report_date);
