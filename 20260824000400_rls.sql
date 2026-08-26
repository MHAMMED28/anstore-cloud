-- Tenant isolation and least-privilege grants for Supabase Data API access.

create or replace function private.is_active_store_member(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_members sm
    where sm.store_id = p_store_id
      and sm.user_id = auth.uid()
      and sm.status = 'active'
  );
$$;

create or replace function private.has_store_role(
  p_store_id uuid,
  p_roles public.member_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_members sm
    where sm.store_id = p_store_id
      and sm.user_id = auth.uid()
      and sm.status = 'active'
      and sm.role = any(p_roles)
  );
$$;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
revoke all on function private.is_active_store_member(uuid) from public, anon, authenticated;
revoke all on function private.has_store_role(uuid, public.member_role[]) from public, anon, authenticated;
grant execute on function private.is_active_store_member(uuid) to authenticated;
grant execute on function private.has_store_role(uuid, public.member_role[]) to authenticated;

alter table public.stores enable row level security;
alter table public.profiles enable row level security;
alter table public.store_members enable row level security;
alter table public.store_order_sequences enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.payment_allocations enable row level security;
alter table public.delivery_runs enable row level security;
alter table public.expenses enable row level security;
alter table public.order_status_history enable row level security;
alter table public.credit_dispositions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.migration_batches enable row level security;
alter table public.migration_rows enable row level security;

create policy stores_member_select on public.stores
for select to authenticated
using (private.is_active_store_member(id));

create policy profiles_self_select on public.profiles
for select to authenticated
using (user_id = auth.uid());

create policy store_members_tenant_select on public.store_members
for select to authenticated
using (private.is_active_store_member(store_id));

create policy store_order_sequences_admin_select on public.store_order_sequences
for select to authenticated
using (private.has_store_role(store_id, array['owner', 'admin']::public.member_role[]));

create policy customers_tenant_select on public.customers
for select to authenticated
using (private.is_active_store_member(store_id));

create policy orders_tenant_select on public.orders
for select to authenticated
using (private.is_active_store_member(store_id));

create policy order_items_tenant_select on public.order_items
for select to authenticated
using (private.is_active_store_member(store_id));

create policy payments_tenant_select on public.payments
for select to authenticated
using (private.is_active_store_member(store_id));

create policy payment_allocations_tenant_select on public.payment_allocations
for select to authenticated
using (private.is_active_store_member(store_id));

create policy delivery_runs_tenant_select on public.delivery_runs
for select to authenticated
using (private.is_active_store_member(store_id));

create policy expenses_tenant_select on public.expenses
for select to authenticated
using (private.is_active_store_member(store_id));

create policy order_status_history_tenant_select on public.order_status_history
for select to authenticated
using (private.is_active_store_member(store_id));

create policy credit_dispositions_tenant_select on public.credit_dispositions
for select to authenticated
using (private.has_store_role(
  store_id,
  array['owner', 'admin', 'accountant']::public.member_role[]
));

create policy audit_logs_privileged_select on public.audit_logs
for select to authenticated
using (private.has_store_role(
  store_id,
  array['owner', 'admin', 'accountant']::public.member_role[]
));

create policy migration_batches_admin_select on public.migration_batches
for select to authenticated
using (private.has_store_role(store_id, array['owner', 'admin']::public.member_role[]));

create policy migration_rows_admin_select on public.migration_rows
for select to authenticated
using (private.has_store_role(store_id, array['owner', 'admin']::public.member_role[]));

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.stores,
  public.profiles,
  public.store_members,
  public.store_order_sequences,
  public.customers,
  public.orders,
  public.order_items,
  public.payments,
  public.payment_allocations,
  public.delivery_runs,
  public.expenses,
  public.order_status_history,
  public.credit_dispositions,
  public.audit_logs,
  public.migration_batches,
  public.migration_rows
to authenticated;

grant select on public.v_order_item_totals,
  public.v_payment_account_totals,
  public.v_order_financials,
  public.v_orders_created_by_day,
  public.v_sales_by_day,
  public.v_collections_by_day,
  public.v_delivery_report_detail,
  public.v_delivery_by_day,
  public.v_expenses_by_day,
  public.v_dashboard_by_day
to authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

