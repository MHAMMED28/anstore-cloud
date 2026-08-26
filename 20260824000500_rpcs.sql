-- Atomic write APIs. Client roles receive EXECUTE only; tables remain read-only.

create or replace function private.assert_store_role(
  p_store_id uuid,
  p_roles public.member_role[]
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_store_role(p_store_id, p_roles) then
    raise exception using errcode = '42501', message = 'insufficient store permission';
  end if;
end;
$$;

create or replace function public.rpc_create_customer(
  p_store_id uuid,
  p_name text,
  p_primary_phone text,
  p_alternate_phone text default null,
  p_address text default null,
  p_notes text default null
)
returns public.customers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers;
begin
  perform private.assert_store_role(
    p_store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );

  insert into public.customers (
    store_id, name, primary_phone, alternate_phone, address, notes, created_by
  ) values (
    p_store_id, btrim(p_name), btrim(p_primary_phone), p_alternate_phone, p_address, p_notes, auth.uid()
  ) returning * into v_customer;
  return v_customer;
end;
$$;

create or replace function public.rpc_create_order(
  p_store_id uuid,
  p_idempotency_key uuid,
  p_customer_name text,
  p_customer_phone text,
  p_items jsonb default '[]'::jsonb,
  p_customer_id uuid default null,
  p_delivery_address text default null,
  p_delivery_due_date date default null,
  p_delivery_time_from time default null,
  p_delivery_time_to time default null,
  p_details text default null,
  p_design_notes text default null,
  p_internal_notes text default null,
  p_order_discount numeric default 0,
  p_delivery_included boolean default false,
  p_delivery_fee numeric default 0,
  p_delivery_collection_mode public.delivery_collection_mode default 'none'
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_store_code text;
  v_timezone text;
  v_year smallint;
  v_sequence bigint;
  v_item jsonb;
  v_line_no integer := 0;
  v_fingerprint text;
begin
  perform private.assert_store_role(
    p_store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('order:' || p_store_id::text || ':' || p_idempotency_key::text, 0)
  );

  v_fingerprint := pg_catalog.md5(jsonb_build_object(
    'customer_id', p_customer_id,
    'customer_name', btrim(p_customer_name),
    'customer_phone', btrim(p_customer_phone),
    'delivery_address', p_delivery_address,
    'delivery_due_date', p_delivery_due_date,
    'delivery_time_from', p_delivery_time_from,
    'delivery_time_to', p_delivery_time_to,
    'details', p_details,
    'design_notes', p_design_notes,
    'internal_notes', p_internal_notes,
    'order_discount', p_order_discount,
    'delivery_included', p_delivery_included,
    'delivery_fee', p_delivery_fee,
    'delivery_collection_mode', p_delivery_collection_mode,
    'items', p_items
  )::text);

  select * into v_order
  from public.orders o
  where o.store_id = p_store_id and o.idempotency_key = p_idempotency_key;
  if found then
    if v_order.request_fingerprint is distinct from v_fingerprint then
      raise exception using errcode = '22023', message = 'idempotency key was already used with a different order payload';
    end if;
    return v_order;
  end if;

  select s.code, s.timezone into v_store_code, v_timezone
  from public.stores s where s.id = p_store_id and s.archived_at is null;
  if not found then
    raise exception using errcode = 'P0002', message = 'store not found or archived';
  end if;

  v_year := extract(year from (statement_timestamp() at time zone v_timezone))::smallint;
  insert into public.store_order_sequences (store_id, sequence_year, last_value)
  values (p_store_id, v_year, 1)
  on conflict (store_id, sequence_year)
  do update set last_value = public.store_order_sequences.last_value + 1,
                updated_at = statement_timestamp()
  returning last_value into v_sequence;

  perform set_config('app.request_id', p_idempotency_key::text, true);

  insert into public.orders (
    store_id, order_year, order_sequence, order_number,
    customer_id, customer_name, customer_phone, delivery_address,
    delivery_due_date, delivery_time_from, delivery_time_to,
    details, design_notes, internal_notes, order_discount,
    delivery_included, delivery_fee, delivery_collection_mode,
    idempotency_key, request_fingerprint, created_by, updated_by
  ) values (
    p_store_id, v_year, v_sequence,
    format('%s-%s-%s', v_store_code, v_year, lpad(v_sequence::text, 6, '0')),
    p_customer_id, btrim(p_customer_name), btrim(p_customer_phone), p_delivery_address,
    p_delivery_due_date, p_delivery_time_from, p_delivery_time_to,
    p_details, p_design_notes, p_internal_notes, p_order_discount,
    p_delivery_included, p_delivery_fee, p_delivery_collection_mode,
    p_idempotency_key, v_fingerprint, auth.uid(), auth.uid()
  ) returning * into v_order;

  if jsonb_typeof(p_items) <> 'array' then
    raise exception using errcode = '22023', message = 'items must be a JSON array';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_line_no := v_line_no + 1;
    insert into public.order_items (
      store_id, order_id, line_no, product_name, description,
      quantity, unit_price, line_discount
    ) values (
      p_store_id, v_order.id, v_line_no,
      v_item->>'product_name', v_item->>'description',
      (v_item->>'quantity')::numeric,
      (v_item->>'unit_price')::numeric,
      coalesce((v_item->>'line_discount')::numeric, 0)
    );
  end loop;

  return v_order;
end;
$$;

create or replace function public.rpc_update_order(
  p_order_id uuid,
  p_expected_version bigint,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_delivery_due_date date,
  p_delivery_time_from time,
  p_delivery_time_to time,
  p_details text,
  p_design_notes text,
  p_internal_notes text,
  p_order_discount numeric,
  p_delivery_included boolean,
  p_delivery_fee numeric,
  p_delivery_collection_mode public.delivery_collection_mode
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_order public.orders;
begin
  select o.store_id into v_store_id from public.orders o where o.id = p_order_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'order not found';
  end if;
  perform private.assert_store_role(
    v_store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );

  update public.orders o set
    customer_name = btrim(p_customer_name),
    customer_phone = btrim(p_customer_phone),
    delivery_address = p_delivery_address,
    delivery_due_date = p_delivery_due_date,
    delivery_time_from = p_delivery_time_from,
    delivery_time_to = p_delivery_time_to,
    details = p_details,
    design_notes = p_design_notes,
    internal_notes = p_internal_notes,
    order_discount = p_order_discount,
    delivery_included = p_delivery_included,
    delivery_fee = p_delivery_fee,
    delivery_collection_mode = p_delivery_collection_mode,
    updated_by = auth.uid()
  where o.id = p_order_id and o.version = p_expected_version
  returning * into v_order;

  if not found then
    raise exception using errcode = '40001', message = 'order was modified by another session; refresh and retry';
  end if;
  return v_order;
end;
$$;

create or replace function public.rpc_confirm_order(
  p_order_id uuid,
  p_expected_version bigint,
  p_confirmed_at timestamptz default statement_timestamp()
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_order public.orders;
begin
  select o.store_id into v_store_id from public.orders o where o.id = p_order_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'order not found';
  end if;
  perform private.assert_store_role(
    v_store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );

  update public.orders o set
    sales_status = 'confirmed',
    order_status = 'new',
    confirmed_at = p_confirmed_at,
    updated_by = auth.uid()
  where o.id = p_order_id
    and o.version = p_expected_version
    and o.sales_status = 'draft'
  returning * into v_order;

  if not found then
    raise exception using errcode = '40001', message = 'order is not a current draft or its version changed';
  end if;
  return v_order;
end;
$$;

create or replace function public.rpc_set_order_status(
  p_order_id uuid,
  p_expected_version bigint,
  p_status public.order_status,
  p_reason text default null
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_order public.orders;
begin
  if p_status in ('draft', 'out_for_delivery', 'delivered', 'cancelled') then
    raise exception using errcode = '22023', message = 'use the dedicated lifecycle RPC for this status';
  end if;
  select o.store_id into v_store_id from public.orders o where o.id = p_order_id;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;
  perform private.assert_store_role(
    v_store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );
  update public.orders o set order_status = p_status, updated_by = auth.uid()
  where o.id = p_order_id and o.version = p_expected_version
  returning * into v_order;
  if not found then raise exception using errcode = '40001', message = 'order version changed'; end if;

  if p_reason is not null then
    update public.order_status_history h set reason = p_reason
    where h.id = (
      select h2.id from public.order_status_history h2
      where h2.store_id = v_store_id and h2.order_id = p_order_id
      order by h2.changed_at desc, h2.id desc limit 1
    );
  end if;
  return v_order;
end;
$$;

create or replace function public.rpc_archive_order(
  p_order_id uuid,
  p_expected_version bigint
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_order public.orders;
begin
  select o.store_id into v_store_id from public.orders o where o.id = p_order_id;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;
  perform private.assert_store_role(v_store_id, array['owner', 'admin']::public.member_role[]);
  update public.orders o
  set archived_at = coalesce(o.archived_at, statement_timestamp()), updated_by = auth.uid()
  where o.id = p_order_id and o.version = p_expected_version
  returning * into v_order;
  if not found then raise exception using errcode = '40001', message = 'order version changed'; end if;
  return v_order;
end;
$$;

create or replace function public.rpc_register_payment(
  p_store_id uuid,
  p_order_id uuid,
  p_idempotency_key uuid,
  p_direction public.payment_direction,
  p_payment_kind public.payment_kind,
  p_amount numeric,
  p_method public.payment_method,
  p_allocations jsonb,
  p_received_at timestamptz default statement_timestamp(),
  p_notes text default null,
  p_source_system text default null,
  p_source_payment_id text default null
)
returns table (
  payment_id uuid,
  idempotent_replay boolean,
  store_remaining numeric,
  delivery_remaining numeric,
  store_customer_credit numeric,
  delivery_customer_credit numeric,
  payment_state text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_order public.orders;
  v_fin public.v_order_financials;
  v_sum numeric(14,2);
  v_store_allocation numeric(14,2);
  v_delivery_allocation numeric(14,2);
  v_account_count integer;
  v_existing_allocations jsonb;
  v_requested_allocations jsonb;
begin
  if p_direction = 'refund' then
    perform private.assert_store_role(
      p_store_id,
      array['owner', 'admin', 'accountant']::public.member_role[]
    );
  else
    perform private.assert_store_role(
      p_store_id,
      array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
    );
  end if;

  if jsonb_typeof(p_allocations) <> 'array' or jsonb_array_length(p_allocations) = 0 then
    raise exception using errcode = '22023', message = 'allocations must be a non-empty JSON array';
  end if;
  select coalesce(jsonb_object_agg(x.account::text, x.amount), '{}'::jsonb)
    into v_requested_allocations
  from jsonb_to_recordset(p_allocations) as x(account public.ledger_account, amount numeric);

  select * into v_payment
  from public.payments p
  where p.store_id = p_store_id and p.idempotency_key = p_idempotency_key;
  if found then
    select coalesce(jsonb_object_agg(a.account::text, a.amount), '{}'::jsonb)
      into v_existing_allocations
    from public.payment_allocations a
    where a.store_id = v_payment.store_id and a.payment_id = v_payment.id;
    if v_payment.order_id <> p_order_id
       or v_payment.direction <> p_direction
       or v_payment.payment_kind <> p_payment_kind
       or v_payment.amount <> p_amount
       or v_payment.method <> p_method
       or v_existing_allocations <> v_requested_allocations then
      raise exception using errcode = '22023', message = 'idempotency key was already used with a different payment payload';
    end if;
    select * into v_fin from public.v_order_financials f
    where f.store_id = p_store_id and f.order_id = p_order_id;
    return query select v_payment.id, true,
      v_fin.store_remaining, v_fin.delivery_remaining,
      v_fin.store_customer_credit, v_fin.delivery_customer_credit,
      v_fin.payment_status;
    return;
  end if;

  select * into v_order from public.orders o
  where o.store_id = p_store_id and o.id = p_order_id
  for update;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;

  -- A concurrent request may have committed while this request waited on the order lock.
  select * into v_payment
  from public.payments p
  where p.store_id = p_store_id and p.idempotency_key = p_idempotency_key;
  if found then
    select coalesce(jsonb_object_agg(a.account::text, a.amount), '{}'::jsonb)
      into v_existing_allocations
    from public.payment_allocations a
    where a.store_id = v_payment.store_id and a.payment_id = v_payment.id;
    if v_payment.order_id <> p_order_id
       or v_payment.direction <> p_direction
       or v_payment.payment_kind <> p_payment_kind
       or v_payment.amount <> p_amount
       or v_payment.method <> p_method
       or v_existing_allocations <> v_requested_allocations then
      raise exception using errcode = '22023', message = 'idempotency key was already used with a different payment payload';
    end if;
    select * into v_fin from public.v_order_financials f
    where f.store_id = p_store_id and f.order_id = p_order_id;
    return query select v_payment.id, true,
      v_fin.store_remaining, v_fin.delivery_remaining,
      v_fin.store_customer_credit, v_fin.delivery_customer_credit,
      v_fin.payment_status;
    return;
  end if;

  if p_direction = 'receipt' and v_order.sales_status <> 'confirmed' then
    raise exception using errcode = '23514', message = 'receipts require a confirmed, non-void order';
  end if;
  select
    coalesce(sum(x.amount), 0),
    coalesce(sum(x.amount) filter (where x.account = 'store'), 0),
    coalesce(sum(x.amount) filter (where x.account = 'delivery'), 0),
    count(distinct x.account)
  into v_sum, v_store_allocation, v_delivery_allocation, v_account_count
  from jsonb_to_recordset(p_allocations) as x(account public.ledger_account, amount numeric);

  if v_sum <> p_amount then
    raise exception using errcode = '23514', message = 'allocation total must equal payment amount';
  end if;
  if v_account_count <> jsonb_array_length(p_allocations) then
    raise exception using errcode = '23505', message = 'each ledger account may appear only once per payment';
  end if;
  if v_store_allocation < 0 or v_delivery_allocation < 0 then
    raise exception using errcode = '23514', message = 'allocation amounts must be positive';
  end if;

  select * into v_fin from public.v_order_financials f
  where f.store_id = p_store_id and f.order_id = p_order_id;
  if p_direction = 'receipt' then
    if v_store_allocation > v_fin.store_remaining
       or v_delivery_allocation > v_fin.delivery_remaining then
      raise exception using errcode = '23514', message = 'receipt allocation exceeds the selected ledger balance';
    end if;
  else
    if v_store_allocation > v_fin.store_customer_credit
       or v_delivery_allocation > v_fin.delivery_customer_credit then
      raise exception using errcode = '23514', message = 'refund allocation exceeds documented customer credit';
    end if;
  end if;

  perform set_config('app.request_id', p_idempotency_key::text, true);
  insert into public.payments (
    store_id, order_id, direction, payment_kind, amount, method,
    received_at, idempotency_key, notes, source_system, source_payment_id, created_by
  ) values (
    p_store_id, p_order_id, p_direction, p_payment_kind, p_amount, p_method,
    p_received_at, p_idempotency_key, p_notes, p_source_system, p_source_payment_id, auth.uid()
  ) returning * into v_payment;

  insert into public.payment_allocations (store_id, payment_id, order_id, account, amount)
  select p_store_id, v_payment.id, p_order_id, x.account, x.amount
  from jsonb_to_recordset(p_allocations) as x(account public.ledger_account, amount numeric);

  set constraints all immediate;
  set constraints all deferred;

  if p_direction = 'refund' then
    insert into public.credit_dispositions (
      store_id, order_id, account, disposition_type, amount,
      payment_id, notes, decided_by, decided_at
    )
    select p_store_id, p_order_id, x.account, 'refund', x.amount,
      v_payment.id, p_notes, auth.uid(), statement_timestamp()
    from jsonb_to_recordset(p_allocations) as x(account public.ledger_account, amount numeric);
  end if;

  select * into v_fin from public.v_order_financials f
  where f.store_id = p_store_id and f.order_id = p_order_id;
  return query select v_payment.id, false,
    v_fin.store_remaining, v_fin.delivery_remaining,
    v_fin.store_customer_credit, v_fin.delivery_customer_credit,
    v_fin.payment_status;
end;
$$;

create or replace function public.rpc_void_payment(
  p_payment_id uuid,
  p_reason text,
  p_request_id uuid
)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_fin public.v_order_financials;
begin
  select * into v_payment from public.payments p where p.id = p_payment_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'payment not found'; end if;
  perform private.assert_store_role(
    v_payment.store_id,
    array['owner', 'admin', 'accountant']::public.member_role[]
  );
  if v_payment.status = 'voided' then return v_payment; end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception using errcode = '23514', message = 'void reason is required';
  end if;

  perform set_config('app.request_id', p_request_id::text, true);
  perform set_config('app.allow_financial_mutation', 'on', true);
  update public.payments p set
    status = 'voided', voided_at = statement_timestamp(),
    voided_by = auth.uid(), void_reason = btrim(p_reason)
  where p.id = p_payment_id
  returning * into v_payment;
  perform set_config('app.allow_financial_mutation', 'off', true);

  select * into v_fin from public.v_order_financials f
  where f.store_id = v_payment.store_id and f.order_id = v_payment.order_id;
  if v_fin.store_net_collected < 0 or v_fin.delivery_net_collected < 0 then
    raise exception using errcode = '23514', message = 'voiding this payment would make a ledger net collection negative';
  end if;
  return v_payment;
end;
$$;

create or replace function public.rpc_replace_payment(
  p_old_payment_id uuid,
  p_void_reason text,
  p_new_idempotency_key uuid,
  p_direction public.payment_direction,
  p_payment_kind public.payment_kind,
  p_amount numeric,
  p_method public.payment_method,
  p_allocations jsonb,
  p_received_at timestamptz default statement_timestamp(),
  p_notes text default null
)
returns table (
  payment_id uuid,
  idempotent_replay boolean,
  store_remaining numeric,
  delivery_remaining numeric,
  store_customer_credit numeric,
  delivery_customer_credit numeric,
  payment_state text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.payments;
begin
  select * into v_old from public.payments p where p.id = p_old_payment_id;
  if not found then raise exception using errcode = 'P0002', message = 'payment not found'; end if;
  perform public.rpc_void_payment(p_old_payment_id, p_void_reason, p_new_idempotency_key);

  return query
  select * from public.rpc_register_payment(
    v_old.store_id, v_old.order_id, p_new_idempotency_key,
    p_direction, p_payment_kind, p_amount, p_method, p_allocations,
    p_received_at, p_notes, null, null
  );

  perform set_config('app.allow_financial_mutation', 'on', true);
  update public.payments p
  set replaces_payment_id = p_old_payment_id
  where p.store_id = v_old.store_id
    and p.idempotency_key = p_new_idempotency_key
    and p.replaces_payment_id is distinct from p_old_payment_id;
  perform set_config('app.allow_financial_mutation', 'off', true);
end;
$$;

create or replace function public.rpc_cancel_order(
  p_order_id uuid,
  p_expected_version bigint,
  p_reason text,
  p_request_id uuid
)
returns public.v_order_financials
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_before public.v_order_financials;
  v_after public.v_order_financials;
begin
  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;
  perform private.assert_store_role(
    v_order.store_id,
    array['owner', 'admin', 'accountant']::public.member_role[]
  );

  if p_reason is null or btrim(p_reason) = '' then
    raise exception using errcode = '23514', message = 'cancellation reason is required';
  end if;
  if v_order.order_status = 'cancelled' then
    select * into v_after from public.v_order_financials f
    where f.store_id = v_order.store_id and f.order_id = p_order_id;
    return v_after;
  end if;
  if v_order.version <> p_expected_version then
    raise exception using errcode = '40001', message = 'order version changed';
  end if;

  select * into v_before from public.v_order_financials f
  where f.store_id = v_order.store_id and f.order_id = p_order_id;
  perform set_config('app.request_id', p_request_id::text, true);

  update public.orders o set
    order_status = 'cancelled', sales_status = 'void',
    cancelled_at = statement_timestamp(), cancelled_by = auth.uid(),
    cancellation_reason = btrim(p_reason), updated_by = auth.uid()
  where o.id = p_order_id;

  if v_before.store_net_collected > 0 then
    insert into public.credit_dispositions (
      store_id, order_id, account, disposition_type, amount, notes
    ) values (
      v_order.store_id, p_order_id, 'store', 'open', v_before.store_net_collected,
      'Credit created by order cancellation'
    );
  end if;
  if v_before.delivery_net_collected > 0 then
    insert into public.credit_dispositions (
      store_id, order_id, account, disposition_type, amount, notes
    ) values (
      v_order.store_id, p_order_id, 'delivery', 'open', v_before.delivery_net_collected,
      'Credit created by order cancellation'
    );
  end if;

  select * into v_after from public.v_order_financials f
  where f.store_id = v_order.store_id and f.order_id = p_order_id;
  return v_after;
end;
$$;

create or replace function public.rpc_dispatch_order(
  p_order_id uuid,
  p_idempotency_key uuid,
  p_dispatched_at timestamptz default statement_timestamp(),
  p_notes text default null
)
returns public.delivery_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_run public.delivery_runs;
  v_cycle integer;
  v_chargeable boolean;
begin
  select * into v_run from public.delivery_runs r
  where r.store_id = (select o.store_id from public.orders o where o.id = p_order_id)
    and r.idempotency_key = p_idempotency_key;
  if found then
    if v_run.order_id <> p_order_id then
      raise exception using errcode = '22023', message = 'idempotency key was already used for another delivery run';
    end if;
    return v_run;
  end if;

  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;
  perform private.assert_store_role(
    v_order.store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );
  -- A concurrent dispatch may have committed while this request waited on the order lock.
  select * into v_run from public.delivery_runs r
  where r.store_id = v_order.store_id and r.idempotency_key = p_idempotency_key;
  if found then
    if v_run.order_id <> p_order_id then
      raise exception using errcode = '22023', message = 'idempotency key was already used for another delivery run';
    end if;
    return v_run;
  end if;
  if v_order.sales_status <> 'confirmed' or v_order.order_status <> 'ready' then
    raise exception using errcode = '23514', message = 'only a confirmed, ready order can be dispatched';
  end if;
  if not v_order.delivery_included then
    raise exception using errcode = '23514', message = 'order is not marked for delivery';
  end if;

  select coalesce(max(r.cycle_no), 0) + 1 into v_cycle
  from public.delivery_runs r
  where r.store_id = v_order.store_id and r.order_id = p_order_id;
  v_chargeable := not exists (
    select 1 from public.delivery_runs r
    where r.store_id = v_order.store_id and r.order_id = p_order_id
      and r.chargeable and r.voided_at is null
  );

  perform set_config('app.request_id', p_idempotency_key::text, true);
  insert into public.delivery_runs (
    store_id, order_id, cycle_no, dispatched_at, chargeable,
    delivery_fee_snapshot, notes, idempotency_key, created_by
  ) values (
    v_order.store_id, p_order_id, v_cycle, p_dispatched_at, v_chargeable,
    case when v_chargeable then v_order.delivery_fee else 0 end,
    p_notes, p_idempotency_key, auth.uid()
  ) returning * into v_run;

  update public.orders o set order_status = 'out_for_delivery', updated_by = auth.uid()
  where o.id = p_order_id;
  return v_run;
end;
$$;

create or replace function public.rpc_return_delivery(
  p_delivery_run_id uuid,
  p_returned_at timestamptz default statement_timestamp(),
  p_notes text default null
)
returns public.delivery_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.delivery_runs;
begin
  select * into v_run from public.delivery_runs r where r.id = p_delivery_run_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'delivery run not found'; end if;
  perform private.assert_store_role(
    v_run.store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );
  if v_run.delivered_at is not null or v_run.voided_at is not null then
    raise exception using errcode = '23514', message = 'closed delivery run cannot be returned';
  end if;
  if v_run.returned_at is null then
    update public.delivery_runs r set returned_at = p_returned_at, notes = coalesce(p_notes, r.notes)
    where r.id = p_delivery_run_id returning * into v_run;
    update public.orders o set order_status = 'ready', updated_by = auth.uid()
    where o.store_id = v_run.store_id and o.id = v_run.order_id;
  end if;
  return v_run;
end;
$$;

create or replace function public.rpc_complete_delivery(
  p_delivery_run_id uuid,
  p_delivered_at timestamptz default statement_timestamp()
)
returns public.delivery_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.delivery_runs;
begin
  select * into v_run from public.delivery_runs r where r.id = p_delivery_run_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'delivery run not found'; end if;
  perform private.assert_store_role(
    v_run.store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );
  if v_run.returned_at is not null or v_run.voided_at is not null then
    raise exception using errcode = '23514', message = 'returned or voided delivery run cannot be completed';
  end if;
  if v_run.delivered_at is null then
    update public.delivery_runs r set delivered_at = p_delivered_at
    where r.id = p_delivery_run_id returning * into v_run;
    update public.orders o set order_status = 'delivered', updated_by = auth.uid()
    where o.store_id = v_run.store_id and o.id = v_run.order_id;
  end if;
  return v_run;
end;
$$;

create or replace function public.rpc_record_expense(
  p_store_id uuid,
  p_idempotency_key uuid,
  p_category text,
  p_description text,
  p_amount numeric,
  p_expense_at timestamptz default statement_timestamp()
)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  perform private.assert_store_role(
    p_store_id,
    array['owner', 'admin', 'accountant']::public.member_role[]
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('expense:' || p_store_id::text || ':' || p_idempotency_key::text, 0)
  );
  select * into v_expense from public.expenses e
  where e.store_id = p_store_id and e.idempotency_key = p_idempotency_key;
  if found then
    if v_expense.category is distinct from btrim(p_category)
       or v_expense.description is distinct from btrim(p_description)
       or v_expense.amount is distinct from p_amount
       or v_expense.expense_at is distinct from p_expense_at then
      raise exception using errcode = '22023', message = 'idempotency key was already used with a different expense payload';
    end if;
    return v_expense;
  end if;
  perform set_config('app.request_id', p_idempotency_key::text, true);
  insert into public.expenses (
    store_id, category, description, amount, status, expense_at,
    idempotency_key, created_by
  ) values (
    p_store_id, btrim(p_category), btrim(p_description), p_amount, 'posted', p_expense_at,
    p_idempotency_key, auth.uid()
  ) returning * into v_expense;
  return v_expense;
end;
$$;

create or replace function public.rpc_void_expense(
  p_expense_id uuid,
  p_reason text
)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  select * into v_expense from public.expenses e where e.id = p_expense_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'expense not found'; end if;
  perform private.assert_store_role(
    v_expense.store_id,
    array['owner', 'admin', 'accountant']::public.member_role[]
  );
  if p_reason is null or btrim(p_reason) = '' then
    raise exception using errcode = '23514', message = 'void reason is required';
  end if;
  if v_expense.status <> 'voided' then
    update public.expenses e set status = 'voided', voided_at = statement_timestamp(),
      voided_by = auth.uid(), void_reason = btrim(p_reason)
    where e.id = p_expense_id returning * into v_expense;
  end if;
  return v_expense;
end;
$$;

create or replace function public.rpc_report_summary(
  p_store_id uuid,
  p_date_from date,
  p_date_to date
)
returns table (
  store_sales numeric,
  store_receipts numeric,
  store_refunds numeric,
  delivery_receipts numeric,
  delivery_refunds numeric,
  delivery_fees numeric,
  expenses numeric,
  orders_created bigint,
  confirmed_orders bigint,
  store_outstanding numeric,
  delivery_outstanding numeric,
  customer_credit numeric,
  upcoming_orders bigint,
  overdue_orders bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  perform private.assert_store_role(
    p_store_id,
    array['owner', 'admin', 'accountant', 'staff', 'viewer']::public.member_role[]
  );
  if p_date_from is null or p_date_to is null or p_date_to < p_date_from then
    raise exception using errcode = '22023', message = 'invalid report date range';
  end if;
  select (statement_timestamp() at time zone s.timezone)::date into v_today
  from public.stores s where s.id = p_store_id;

  return query
  with daily as (
    select
      coalesce(sum(d.store_sales), 0)::numeric as store_sales,
      coalesce(sum(d.store_receipts), 0)::numeric as store_receipts,
      coalesce(sum(d.store_refunds), 0)::numeric as store_refunds,
      coalesce(sum(d.delivery_receipts), 0)::numeric as delivery_receipts,
      coalesce(sum(d.delivery_refunds), 0)::numeric as delivery_refunds,
      coalesce(sum(d.delivery_fees), 0)::numeric as delivery_fees,
      coalesce(sum(d.expenses), 0)::numeric as expenses,
      coalesce(sum(d.orders_created), 0)::bigint as orders_created,
      coalesce(sum(d.confirmed_orders), 0)::bigint as confirmed_orders
    from public.v_dashboard_by_day d
    where d.store_id = p_store_id and d.report_date between p_date_from and p_date_to
  ), balances as (
    select
      coalesce(sum(f.store_remaining), 0)::numeric as store_outstanding,
      coalesce(sum(f.delivery_remaining), 0)::numeric as delivery_outstanding,
      coalesce(sum(f.total_customer_credit), 0)::numeric as customer_credit
    from public.v_order_financials f
    where f.store_id = p_store_id
  ), schedule as (
    select
      count(*) filter (
        where o.delivery_due_date >= v_today
          and o.order_status not in ('delivered', 'cancelled')
          and o.archived_at is null
      )::bigint as upcoming_orders,
      count(*) filter (
        where o.delivery_due_date < v_today
          and o.order_status not in ('delivered', 'cancelled')
          and o.archived_at is null
      )::bigint as overdue_orders
    from public.orders o where o.store_id = p_store_id
  )
  select d.store_sales, d.store_receipts, d.store_refunds,
    d.delivery_receipts, d.delivery_refunds, d.delivery_fees,
    d.expenses, d.orders_created, d.confirmed_orders,
    b.store_outstanding, b.delivery_outstanding, b.customer_credit,
    s.upcoming_orders, s.overdue_orders
  from daily d cross join balances b cross join schedule s;
end;
$$;

create or replace function public.rpc_delivery_daily(
  p_store_id uuid,
  p_report_date date
)
returns setof public.v_delivery_report_detail
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_store_role(
    p_store_id,
    array['owner', 'admin', 'accountant', 'staff', 'viewer']::public.member_role[]
  );
  return query
  select * from public.v_delivery_report_detail d
  where d.store_id = p_store_id and d.report_date = p_report_date
  order by d.dispatched_at, d.order_number;
end;
$$;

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
  select o.store_id into v_store_id from public.orders o where o.id = p_order_id;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;
  perform private.assert_store_role(
    v_store_id,
    array['owner', 'admin', 'accountant', 'staff', 'viewer']::public.member_role[]
  );
  select jsonb_build_object(
    'order', to_jsonb(o),
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.line_no)
      from public.order_items i
      where i.store_id = o.store_id and i.order_id = o.id and i.archived_at is null
    ), '[]'::jsonb),
    'financials', to_jsonb(f)
  ) into v_result
  from public.orders o
  join public.v_order_financials f on f.store_id = o.store_id and f.order_id = o.id
  where o.id = p_order_id;
  return v_result;
end;
$$;

create or replace function public.rpc_sms_payload_data(p_order_id uuid)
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
  select o.store_id into v_store_id from public.orders o where o.id = p_order_id;
  if not found then raise exception using errcode = 'P0002', message = 'order not found'; end if;
  perform private.assert_store_role(
    v_store_id,
    array['owner', 'admin', 'accountant', 'staff', 'viewer']::public.member_role[]
  );
  select jsonb_build_object(
    'order_number', o.order_number,
    'customer_phone', o.customer_phone,
    'store_remaining', f.store_remaining,
    'delivery_remaining', f.delivery_remaining,
    'total_remaining', f.total_remaining_display,
    'payment_status', f.payment_status
  ) into v_result
  from public.orders o
  join public.v_order_financials f on f.store_id = o.store_id and f.order_id = o.id
  where o.id = p_order_id;
  return v_result;
end;
$$;

create view public.v_migration_batch_reconciliation
with (security_invoker = true)
as
select
  b.store_id,
  b.id as batch_id,
  b.source_system,
  b.status,
  b.staged_count,
  b.imported_count,
  b.rejected_count,
  count(r.id)::bigint as actual_staged_rows,
  count(r.id) filter (where r.imported_at is not null)::bigint as actual_imported_rows,
  count(r.id) filter (where r.rejected_reason is not null)::bigint as actual_rejected_rows,
  count(r.id) filter (where r.imported_at is null and r.rejected_reason is null)::bigint as pending_rows,
  count(distinct (r.entity_type, r.source_id))::bigint as distinct_source_rows
from public.migration_batches b
left join public.migration_rows r
  on r.store_id = b.store_id and r.batch_id = b.id
group by b.store_id, b.id, b.source_system, b.status,
  b.staged_count, b.imported_count, b.rejected_count;

grant select on public.v_migration_batch_reconciliation to authenticated;

do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'rpc\_%' escape E'\\'
  loop
    execute 'revoke all on function ' || v_function || ' from public, anon, authenticated';
    execute 'grant execute on function ' || v_function || ' to authenticated';
  end loop;
end;
$$;
