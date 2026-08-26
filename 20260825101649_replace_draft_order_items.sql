-- Atomic, idempotent replacement of order items for draft orders only.
--
-- The request ledger lives in the private schema and is not exposed through
-- PostgREST.  It records the committed result so an identical retry can be
-- replayed without mutating the order a second time.

create table private.draft_order_item_replacement_requests (
  store_id uuid not null,
  idempotency_key uuid not null,
  order_id uuid not null,
  actor_user_id uuid,
  request_fingerprint text not null,
  expected_version bigint not null,
  resulting_version bigint not null,
  active_item_count integer not null,
  quoted_store_total numeric(14,2) not null,
  audit_log_id bigint not null,
  created_at timestamptz not null default statement_timestamp(),
  constraint draft_order_item_replacement_requests_pkey
    primary key (store_id, idempotency_key),
  constraint draft_order_item_replacement_requests_order_fk
    foreign key (store_id, order_id)
    references public.orders (store_id, id)
    on delete restrict,
  constraint draft_order_item_replacement_requests_actor_fk
    foreign key (actor_user_id)
    references auth.users (id)
    on delete set null,
  constraint draft_order_item_replacement_requests_fingerprint_not_blank
    check (btrim(request_fingerprint) <> ''),
  constraint draft_order_item_replacement_requests_versions_valid
    check (expected_version > 0 and resulting_version > expected_version),
  constraint draft_order_item_replacement_requests_item_count_positive
    check (active_item_count > 0),
  constraint draft_order_item_replacement_requests_total_nonnegative
    check (quoted_store_total >= 0)
);

create index draft_order_item_replacement_requests_order_idx
  on private.draft_order_item_replacement_requests
  (store_id, order_id, created_at desc);

alter table private.draft_order_item_replacement_requests enable row level security;

revoke all on private.draft_order_item_replacement_requests
  from public, anon, authenticated;

comment on table private.draft_order_item_replacement_requests is
  'Immutable idempotency receipts for rpc_replace_draft_order_items. Not exposed to frontend roles.';

create or replace function public.rpc_replace_draft_order_items(
  p_store_id uuid,
  p_order_id uuid,
  p_expected_version bigint,
  p_idempotency_key uuid,
  p_items jsonb
)
returns table (
  order_id uuid,
  order_number text,
  request_id uuid,
  idempotent_replay boolean,
  previous_version bigint,
  current_version bigint,
  active_item_count integer,
  quoted_store_total numeric,
  audit_log_id bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing private.draft_order_item_replacement_requests%rowtype;
  v_order public.orders%rowtype;
  v_updated_order public.orders%rowtype;
  v_item jsonb;
  v_line_no integer;
  v_product_name text;
  v_description text;
  v_quantity numeric;
  v_unit_price numeric;
  v_line_discount numeric;
  v_line_total numeric;
  v_items_total numeric(14,2);
  v_active_item_count integer;
  v_normalized_items jsonb := '[]'::jsonb;
  v_before_items jsonb := '[]'::jsonb;
  v_after_items jsonb := '[]'::jsonb;
  v_fingerprint text;
  v_audit_log_id bigint;
  v_quoted_store_total numeric(14,2);
begin
  if p_store_id is null or p_order_id is null or p_idempotency_key is null then
    raise exception using errcode = '22023',
      message = 'store_id, order_id and idempotency_key are required';
  end if;
  if p_expected_version is null or p_expected_version <= 0 then
    raise exception using errcode = '22023',
      message = 'expected_version must be a positive integer';
  end if;

  perform private.assert_store_role(
    p_store_id,
    array['owner', 'admin', 'accountant', 'staff']::public.member_role[]
  );

  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array' then
    raise exception using errcode = '22023',
      message = 'items must be a JSON array';
  end if;
  if pg_catalog.jsonb_array_length(p_items) = 0 then
    raise exception using errcode = '23514',
      message = 'a draft order must contain at least one active item';
  end if;
  if pg_catalog.jsonb_array_length(p_items) > 500 then
    raise exception using errcode = '54000',
      message = 'an order cannot contain more than 500 active items';
  end if;

  -- Normalize and validate before acquiring the order row lock so the locked
  -- section remains short. JSON array order defines the stored line order.
  for v_item, v_line_no in
    select e.value, e.ordinality::integer
    from pg_catalog.jsonb_array_elements(p_items)
      with ordinality as e(value, ordinality)
  loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object' then
      raise exception using errcode = '22023',
        message = pg_catalog.format('item %s must be a JSON object', v_line_no);
    end if;

    v_product_name := pg_catalog.btrim(coalesce(v_item->>'product_name', ''));
    v_description := nullif(
      pg_catalog.btrim(coalesce(v_item->>'description', '')),
      ''
    );

    begin
      v_quantity := nullif(v_item->>'quantity', '')::numeric;
      v_unit_price := nullif(v_item->>'unit_price', '')::numeric;
      v_line_discount := coalesce(
        nullif(v_item->>'line_discount', '')::numeric,
        0
      );
    exception
      when invalid_text_representation or numeric_value_out_of_range then
        raise exception using errcode = '22023',
          message = pg_catalog.format(
            'item %s has an invalid quantity, unit price or discount',
            v_line_no
          );
    end;

    if v_product_name = '' then
      raise exception using errcode = '23514',
        message = pg_catalog.format('item %s product_name is required', v_line_no);
    end if;
    if v_quantity is null or v_quantity <= 0 or v_quantity <> pg_catalog.round(v_quantity, 3)
       or v_quantity >= 100000000000 then
      raise exception using errcode = '23514',
        message = pg_catalog.format(
          'item %s quantity must be positive, within range and have at most 3 decimals',
          v_line_no
        );
    end if;
    if v_unit_price is null or v_unit_price < 0
       or v_unit_price <> pg_catalog.round(v_unit_price, 2)
       or v_unit_price >= 1000000000000 then
      raise exception using errcode = '23514',
        message = pg_catalog.format(
          'item %s unit_price must be nonnegative, within range and have at most 2 decimals',
          v_line_no
        );
    end if;
    if v_line_discount < 0
       or v_line_discount <> pg_catalog.round(v_line_discount, 2)
       or v_line_discount >= 1000000000000
       or v_line_discount > pg_catalog.round(v_quantity * v_unit_price, 2) then
      raise exception using errcode = '23514',
        message = pg_catalog.format(
          'item %s discount must be nonnegative and cannot exceed its gross amount',
          v_line_no
        );
    end if;

    v_line_total := pg_catalog.round(
      (v_quantity * v_unit_price) - v_line_discount,
      2
    );
    if v_line_total >= 1000000000000 then
      raise exception using errcode = '22003',
        message = pg_catalog.format('item %s total exceeds the supported range', v_line_no);
    end if;

    v_normalized_items := v_normalized_items || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'line_no', v_line_no,
        'product_name', v_product_name,
        'description', v_description,
        'quantity', v_quantity,
        'unit_price', v_unit_price,
        'line_discount', v_line_discount
      )
    );
  end loop;

  v_fingerprint := pg_catalog.md5(
    pg_catalog.jsonb_build_object(
      'store_id', p_store_id,
      'order_id', p_order_id,
      'expected_version', p_expected_version,
      'items', v_normalized_items
    )::text
  );

  -- A single key is exclusive within a store, including attempts to reuse it
  -- against a different order.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'draft-order-items:' || p_store_id::text || ':' || p_idempotency_key::text,
      0
    )
  );

  select * into v_existing
  from private.draft_order_item_replacement_requests r
  where r.store_id = p_store_id
    and r.idempotency_key = p_idempotency_key;

  if found then
    if v_existing.order_id is distinct from p_order_id
       or v_existing.request_fingerprint is distinct from v_fingerprint then
      raise exception using errcode = '22023',
        message = 'idempotency key was already used with a different draft item payload';
    end if;

    return query
    select
      v_existing.order_id,
      o.order_number,
      v_existing.idempotency_key,
      true,
      v_existing.expected_version,
      v_existing.resulting_version,
      v_existing.active_item_count,
      v_existing.quoted_store_total,
      v_existing.audit_log_id
    from public.orders o
    where o.store_id = v_existing.store_id
      and o.id = v_existing.order_id;
    return;
  end if;

  select o.* into v_order
  from public.orders o
  join public.stores s on s.id = o.store_id and s.archived_at is null
  where o.store_id = p_store_id
    and o.id = p_order_id
  for update of o;

  if not found then
    raise exception using errcode = 'P0002',
      message = 'order not found in the selected active store';
  end if;

  if v_order.confirmed_at is not null
     or v_order.sales_status <> 'draft'
     or v_order.order_status <> 'draft' then
    raise exception using errcode = '55000',
      message = 'order items can only be replaced while the order is an unconfirmed draft';
  end if;
  if v_order.archived_at is not null then
    raise exception using errcode = '55000',
      message = 'archived draft order items cannot be replaced';
  end if;
  if v_order.version <> p_expected_version then
    raise exception using errcode = '40001',
      message = 'order was modified by another session; refresh and retry';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(pg_catalog.to_jsonb(i) order by i.line_no),
    '[]'::jsonb
  ) into v_before_items
  from public.order_items i
  where i.store_id = p_store_id
    and i.order_id = p_order_id;

  perform pg_catalog.set_config('app.request_id', p_idempotency_key::text, true);

  -- Draft item history is retained in the append-only audit log. Physical row
  -- replacement avoids collisions with the tenant-scoped line number key.
  delete from public.order_items i
  where i.store_id = p_store_id
    and i.order_id = p_order_id;

  insert into public.order_items (
    store_id,
    order_id,
    line_no,
    product_name,
    description,
    quantity,
    unit_price,
    line_discount
  )
  select
    p_store_id,
    p_order_id,
    x.line_no,
    x.product_name,
    x.description,
    x.quantity,
    x.unit_price,
    x.line_discount
  from pg_catalog.jsonb_to_recordset(v_normalized_items) as x(
    line_no integer,
    product_name text,
    description text,
    quantity numeric,
    unit_price numeric,
    line_discount numeric
  )
  order by x.line_no;

  select
    pg_catalog.count(*)::integer,
    coalesce(pg_catalog.sum(i.line_total), 0)::numeric(14,2),
    coalesce(
      pg_catalog.jsonb_agg(pg_catalog.to_jsonb(i) order by i.line_no),
      '[]'::jsonb
    )
  into v_active_item_count, v_items_total, v_after_items
  from public.order_items i
  where i.store_id = p_store_id
    and i.order_id = p_order_id
    and i.archived_at is null;

  if v_active_item_count = 0 then
    raise exception using errcode = '23514',
      message = 'a draft order must contain at least one active item';
  end if;
  if v_order.order_discount > v_items_total then
    raise exception using errcode = '23514',
      message = 'order discount cannot exceed the replacement item total';
  end if;

  update public.orders o
  set updated_by = auth.uid()
  where o.store_id = p_store_id
    and o.id = p_order_id
    and o.version = p_expected_version
    and o.confirmed_at is null
    and o.sales_status = 'draft'
    and o.order_status = 'draft'
    and o.archived_at is null
  returning * into v_updated_order;

  if not found then
    raise exception using errcode = '40001',
      message = 'order was modified by another session; refresh and retry';
  end if;

  select f.quoted_store_total
    into v_quoted_store_total
  from public.v_order_financials f
  where f.store_id = p_store_id
    and f.order_id = p_order_id;

  insert into public.audit_logs (
    store_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    request_id,
    before_data,
    after_data,
    metadata
  ) values (
    p_store_id,
    auth.uid(),
    'replace_draft_order_items',
    'orders',
    p_order_id,
    p_idempotency_key,
    pg_catalog.jsonb_build_object(
      'version', v_order.version,
      'items', v_before_items
    ),
    pg_catalog.jsonb_build_object(
      'version', v_updated_order.version,
      'items', v_after_items
    ),
    pg_catalog.jsonb_build_object(
      'previous_item_count', pg_catalog.jsonb_array_length(v_before_items),
      'active_item_count', v_active_item_count,
      'quoted_store_total', v_quoted_store_total
    )
  ) returning id into v_audit_log_id;

  insert into private.draft_order_item_replacement_requests (
    store_id,
    idempotency_key,
    order_id,
    actor_user_id,
    request_fingerprint,
    expected_version,
    resulting_version,
    active_item_count,
    quoted_store_total,
    audit_log_id
  ) values (
    p_store_id,
    p_idempotency_key,
    p_order_id,
    auth.uid(),
    v_fingerprint,
    p_expected_version,
    v_updated_order.version,
    v_active_item_count,
    v_quoted_store_total,
    v_audit_log_id
  );

  return query select
    p_order_id,
    v_updated_order.order_number,
    p_idempotency_key,
    false,
    p_expected_version,
    v_updated_order.version,
    v_active_item_count,
    v_quoted_store_total,
    v_audit_log_id;
end;
$$;

comment on function public.rpc_replace_draft_order_items(uuid, uuid, bigint, uuid, jsonb) is
  'Atomically replaces all active items of an unconfirmed draft order with tenant, role, version and idempotency checks.';

revoke execute on function public.rpc_replace_draft_order_items(uuid, uuid, bigint, uuid, jsonb)
  from public, anon;
grant execute on function public.rpc_replace_draft_order_items(uuid, uuid, bigint, uuid, jsonb)
  to authenticated, service_role;
