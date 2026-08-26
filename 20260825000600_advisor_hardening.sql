-- AN Store Database & Accounting Spec v1.1
-- Supabase Advisor hardening: RLS init-plan optimization and FK coverage.

drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles
for select to authenticated
using (user_id = (select auth.uid()));

-- Cover every public foreign key reported by the Supabase performance advisor.
-- These indexes support referential checks and common audit/tenant lookups.
create index if not exists audit_logs_actor_user_idx
  on public.audit_logs (actor_user_id);

create index if not exists credit_dispositions_decided_by_idx
  on public.credit_dispositions (decided_by);
create index if not exists credit_dispositions_payment_idx
  on public.credit_dispositions (store_id, payment_id);

create index if not exists customers_created_by_idx
  on public.customers (created_by);

create index if not exists delivery_runs_created_by_idx
  on public.delivery_runs (created_by);

create index if not exists expenses_created_by_idx
  on public.expenses (created_by);
create index if not exists expenses_voided_by_idx
  on public.expenses (voided_by);

create index if not exists migration_batches_created_by_idx
  on public.migration_batches (created_by);

create index if not exists order_status_history_changed_by_idx
  on public.order_status_history (changed_by);

create index if not exists orders_cancelled_by_idx
  on public.orders (cancelled_by);
create index if not exists orders_created_by_idx
  on public.orders (created_by);
create index if not exists orders_store_customer_idx
  on public.orders (store_id, customer_id);
create index if not exists orders_updated_by_idx
  on public.orders (updated_by);

create index if not exists payment_allocations_payment_order_idx
  on public.payment_allocations (store_id, payment_id, order_id);

create index if not exists payments_created_by_idx
  on public.payments (created_by);
create index if not exists payments_replaces_payment_idx
  on public.payments (store_id, replaces_payment_id);
create index if not exists payments_voided_by_idx
  on public.payments (voided_by);
