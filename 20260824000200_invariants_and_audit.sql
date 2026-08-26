-- Cross-row invariants, lifecycle guards, and append-only audit behavior.

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create or replace function private.touch_order()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  new.version := old.version + 1;
  return new;
end;
$$;

create trigger stores_touch before update on public.stores
for each row execute function private.touch_updated_at();
create trigger profiles_touch before update on public.profiles
for each row execute function private.touch_updated_at();
create trigger store_members_touch before update on public.store_members
for each row execute function private.touch_updated_at();
create trigger customers_touch before update on public.customers
for each row execute function private.touch_updated_at();
create trigger order_items_touch before update on public.order_items
for each row execute function private.touch_updated_at();
create trigger orders_touch before update on public.orders
for each row execute function private.touch_order();

create or replace function private.validate_order_lifecycle()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_items_total numeric(14,2);
  v_item_count integer;
begin
  if tg_op = 'UPDATE' then
    if old.confirmed_at is not null and new.confirmed_at is distinct from old.confirmed_at then
      raise exception using errcode = '23514', message = 'confirmed_at is immutable after confirmation';
    end if;

    if old.sales_status = 'confirmed' and new.sales_status = 'draft' then
      raise exception using errcode = '23514', message = 'confirmed sales cannot return to draft';
    end if;
    if old.sales_status = 'void' and new.sales_status <> 'void' then
      raise exception using errcode = '23514', message = 'void sales are terminal';
    end if;

    if old.sales_status <> 'draft'
       and coalesce(current_setting('app.allow_order_reprice', true), 'off') <> 'on'
       and (
         new.order_discount is distinct from old.order_discount
         or new.delivery_included is distinct from old.delivery_included
         or new.delivery_fee is distinct from old.delivery_fee
         or new.delivery_collection_mode is distinct from old.delivery_collection_mode
       ) then
      raise exception using errcode = '55000',
        message = 'confirmed financial terms are immutable; use a controlled adjustment';
    end if;

    if new.order_status is distinct from old.order_status and not (
      (old.order_status = 'draft' and new.order_status in ('new', 'cancelled'))
      or (old.order_status = 'new' and new.order_status in ('preparing', 'ready', 'cancelled'))
      or (old.order_status = 'preparing' and new.order_status in ('ready', 'cancelled'))
      or (old.order_status = 'ready' and new.order_status in ('preparing', 'out_for_delivery', 'cancelled'))
      or (old.order_status = 'out_for_delivery' and new.order_status in ('ready', 'delivered', 'cancelled'))
      or (old.order_status = 'delivered' and new.order_status = 'cancelled')
    ) then
      raise exception using errcode = '23514',
        message = format('invalid order transition: %s -> %s', old.order_status, new.order_status);
    end if;
  end if;

  if new.sales_status = 'confirmed' then
    if new.delivery_due_date is null then
      raise exception using errcode = '23514', message = 'delivery_due_date is required before confirmation';
    end if;
    if new.customer_name is null or btrim(new.customer_name) = ''
       or new.customer_phone is null or btrim(new.customer_phone) = '' then
      raise exception using errcode = '23514', message = 'customer name and phone snapshots are required before confirmation';
    end if;

    select count(*)::integer, coalesce(sum(oi.line_total), 0)
      into v_item_count, v_items_total
    from public.order_items oi
    where oi.store_id = new.store_id
      and oi.order_id = new.id
      and oi.archived_at is null;

    if v_item_count = 0 then
      raise exception using errcode = '23514', message = 'at least one active order item is required before confirmation';
    end if;
    if new.order_discount > v_items_total then
      raise exception using errcode = '23514', message = 'order discount cannot exceed active item total';
    end if;
  end if;

  if new.order_status = 'cancelled' and new.sales_status <> 'void' then
    raise exception using errcode = '23514', message = 'a cancelled order must void its sales status';
  end if;

  return new;
end;
$$;

create trigger orders_validate_lifecycle
before insert or update on public.orders
for each row execute function private.validate_order_lifecycle();

create or replace function private.prevent_confirmed_item_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_store_id uuid := coalesce(new.store_id, old.store_id);
  v_order_id uuid := coalesce(new.order_id, old.order_id);
  v_status public.sales_status;
begin
  select o.sales_status into v_status
  from public.orders o
  where o.store_id = v_store_id and o.id = v_order_id;

  if v_status <> 'draft'
     and coalesce(current_setting('app.allow_order_reprice', true), 'off') <> 'on' then
    raise exception using errcode = '55000', message = 'confirmed order items are immutable; use a controlled adjustment';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger order_items_guard
before insert or update or delete on public.order_items
for each row execute function private.prevent_confirmed_item_mutation();

create or replace function private.prevent_unsafe_order_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.sales_status <> 'draft'
     or exists (
       select 1 from public.payments p
       where p.store_id = old.store_id and p.order_id = old.id
     ) then
    raise exception using errcode = '55000', message = 'confirmed or financially referenced orders must be archived, not deleted';
  end if;
  return old;
end;
$$;

create trigger orders_delete_guard
before delete on public.orders
for each row execute function private.prevent_unsafe_order_delete();

create or replace function private.validate_payment_allocation_total()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_payment_id uuid;
  v_store_id uuid;
  v_expected numeric(14,2);
  v_actual numeric(14,2);
begin
  if tg_table_name = 'payments' then
    v_payment_id := coalesce(new.id, old.id);
    v_store_id := coalesce(new.store_id, old.store_id);
  else
    v_payment_id := coalesce(new.payment_id, old.payment_id);
    v_store_id := coalesce(new.store_id, old.store_id);
  end if;

  select p.amount into v_expected
  from public.payments p
  where p.store_id = v_store_id and p.id = v_payment_id;

  if v_expected is null then
    return null;
  end if;

  select coalesce(sum(a.amount), 0) into v_actual
  from public.payment_allocations a
  where a.store_id = v_store_id and a.payment_id = v_payment_id;

  if v_actual <> v_expected then
    raise exception using errcode = '23514',
      message = format('payment allocations %s must equal payment amount %s', v_actual, v_expected);
  end if;
  return null;
end;
$$;

create constraint trigger payments_allocation_total
after insert or update on public.payments
deferrable initially deferred
for each row execute function private.validate_payment_allocation_total();

create constraint trigger allocations_payment_total
after insert or update or delete on public.payment_allocations
deferrable initially deferred
for each row execute function private.validate_payment_allocation_total();

create or replace function private.guard_financial_record_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.allow_financial_mutation', true), 'off') <> 'on' then
    raise exception using errcode = '55000', message = 'posted financial records are append-only; use void and replacement RPCs';
  end if;
  if tg_op = 'DELETE' then
    raise exception using errcode = '55000', message = 'financial records cannot be physically deleted';
  end if;
  return new;
end;
$$;

create trigger payments_mutation_guard
before update or delete on public.payments
for each row execute function private.guard_financial_record_mutation();
create trigger payment_allocations_mutation_guard
before update or delete on public.payment_allocations
for each row execute function private.guard_financial_record_mutation();

create or replace function private.guard_delivery_run_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '55000', message = 'delivery runs cannot be deleted; void the run';
end;
$$;

create trigger delivery_runs_delete_guard
before delete on public.delivery_runs
for each row execute function private.guard_delivery_run_delete();

create or replace function private.guard_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '55000', message = 'audit logs are append-only';
end;
$$;

create trigger audit_logs_mutation_guard
before update or delete on public.audit_logs
for each row execute function private.guard_audit_log_mutation();

create or replace function private.capture_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid := coalesce(new.store_id, old.store_id);
  v_entity_id uuid := coalesce(new.id, old.id);
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'INSERT' then
    v_after := to_jsonb(new);
  elsif tg_op = 'UPDATE' then
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
  else
    v_before := to_jsonb(old);
  end if;

  insert into public.audit_logs (
    store_id, actor_user_id, action, entity_type, entity_id,
    request_id, before_data, after_data
  ) values (
    v_store_id, auth.uid(), lower(tg_op), tg_table_name, v_entity_id,
    nullif(current_setting('app.request_id', true), '')::uuid,
    v_before, v_after
  );
  return coalesce(new, old);
end;
$$;

create trigger customers_audit after insert or update or delete on public.customers
for each row execute function private.capture_audit_log();
create trigger orders_audit after insert or update or delete on public.orders
for each row execute function private.capture_audit_log();
create trigger order_items_audit after insert or update or delete on public.order_items
for each row execute function private.capture_audit_log();
create trigger payments_audit after insert or update on public.payments
for each row execute function private.capture_audit_log();
create trigger payment_allocations_audit after insert or update on public.payment_allocations
for each row execute function private.capture_audit_log();
create trigger delivery_runs_audit after insert or update on public.delivery_runs
for each row execute function private.capture_audit_log();
create trigger expenses_audit after insert or update on public.expenses
for each row execute function private.capture_audit_log();
create trigger credit_dispositions_audit after insert or update on public.credit_dispositions
for each row execute function private.capture_audit_log();

create or replace function private.capture_order_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (store_id, order_id, from_status, to_status, changed_by)
    values (new.store_id, new.id, null, new.order_status, auth.uid());
  elsif new.order_status is distinct from old.order_status then
    insert into public.order_status_history (store_id, order_id, from_status, to_status, changed_by)
    values (new.store_id, new.id, old.order_status, new.order_status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger orders_status_history
after insert or update of order_status on public.orders
for each row execute function private.capture_order_status_history();
