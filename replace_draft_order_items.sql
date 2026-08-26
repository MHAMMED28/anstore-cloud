-- Transactional regression suite for rpc_replace_draft_order_items.
-- The staging fixture member is supplied by the database package seed.

begin;

select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '90000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;

do $$
declare
  v_store_id constant uuid := '91000000-0000-4000-8000-000000000001';
  v_other_store_id constant uuid := '91000000-0000-4000-8000-000000000002';
  v_order public.orders%rowtype;
  v_receipt record;
  v_replay record;
  v_model jsonb;
  v_version bigint;
  v_audit_count integer;
begin
  select * into v_order
  from public.rpc_create_order(
    p_store_id => v_store_id,
    p_idempotency_key => 'a1000000-0000-4000-8000-000000000001',
    p_customer_name => 'اختبار استبدال البنود',
    p_customer_phone => '0599000001',
    p_items => '[
      {"product_name":"بند أول","quantity":1,"unit_price":20,"line_discount":0}
    ]'::jsonb,
    p_delivery_due_date => current_date + 7
  );

  -- Add an item (1 -> 2).
  select * into v_receipt
  from public.rpc_replace_draft_order_items(
    v_store_id,
    v_order.id,
    v_order.version,
    'a2000000-0000-4000-8000-000000000001',
    '[
      {"product_name":"بند أول","quantity":1,"unit_price":20,"line_discount":0},
      {"product_name":"بند ثان","quantity":2,"unit_price":15,"line_discount":0}
    ]'::jsonb
  );
  if v_receipt.idempotent_replay or v_receipt.active_item_count <> 2 then
    raise exception 'add item assertion failed';
  end if;
  v_version := v_receipt.current_version;

  -- Delete an item (2 -> 1).
  select * into v_receipt
  from public.rpc_replace_draft_order_items(
    v_store_id,
    v_order.id,
    v_version,
    'a2000000-0000-4000-8000-000000000002',
    '[
      {"product_name":"بند أول","quantity":1,"unit_price":20,"line_discount":0}
    ]'::jsonb
  );
  if v_receipt.active_item_count <> 1 then
    raise exception 'delete item assertion failed';
  end if;
  v_version := v_receipt.current_version;

  -- Change quantity.
  select * into v_receipt
  from public.rpc_replace_draft_order_items(
    v_store_id,
    v_order.id,
    v_version,
    'a2000000-0000-4000-8000-000000000003',
    '[
      {"product_name":"بند أول","quantity":3.5,"unit_price":20,"line_discount":0}
    ]'::jsonb
  );
  v_version := v_receipt.current_version;

  select public.rpc_order_read_model(v_order.id) into v_model;
  if (v_model->'items'->0->>'quantity')::numeric <> 3.5 then
    raise exception 'quantity update or fresh read assertion failed';
  end if;

  -- Change unit price and line discount while still a draft.
  select * into v_receipt
  from public.rpc_replace_draft_order_items(
    v_store_id,
    v_order.id,
    v_version,
    'a2000000-0000-4000-8000-000000000004',
    '[
      {"product_name":"بند أول","quantity":3.5,"unit_price":24.50,"line_discount":4.25}
    ]'::jsonb
  );
  v_version := v_receipt.current_version;

  select public.rpc_order_read_model(v_order.id) into v_model;
  if (v_model->'items'->0->>'unit_price')::numeric <> 24.50
     or (v_model->'items'->0->>'line_discount')::numeric <> 4.25
     or (v_model->'financials'->>'quoted_store_total')::numeric <> 81.50 then
    raise exception 'price, discount or canonical total assertion failed';
  end if;

  -- Invalid line discount is rejected and leaves the committed version intact.
  begin
    perform public.rpc_replace_draft_order_items(
      v_store_id,
      v_order.id,
      v_version,
      'a2000000-0000-4000-8000-000000000005',
      '[
        {"product_name":"بند أول","quantity":1,"unit_price":10,"line_discount":11}
      ]'::jsonb
    );
    raise exception 'invalid discount was accepted';
  exception
    when check_violation then null;
  end;

  select public.rpc_order_read_model(v_order.id) into v_model;
  if (v_model->'order'->>'version')::bigint <> v_version
     or (v_model->'items'->0->>'unit_price')::numeric <> 24.50 then
    raise exception 'failed replacement was not rolled back atomically';
  end if;

  -- Exact duplicate replays the original receipt and writes no second audit row.
  select * into v_receipt
  from public.rpc_replace_draft_order_items(
    v_store_id,
    v_order.id,
    v_version,
    'a2000000-0000-4000-8000-000000000006',
    '[
      {"product_name":"بند أول","quantity":4,"unit_price":24.50,"line_discount":4.25}
    ]'::jsonb
  );
  select * into v_replay
  from public.rpc_replace_draft_order_items(
    v_store_id,
    v_order.id,
    v_version,
    'a2000000-0000-4000-8000-000000000006',
    '[
      {"product_name":"بند أول","quantity":4,"unit_price":24.50,"line_discount":4.25}
    ]'::jsonb
  );
  if not v_replay.idempotent_replay
     or v_replay.current_version <> v_receipt.current_version
     or v_replay.audit_log_id <> v_receipt.audit_log_id then
    raise exception 'idempotent replay assertion failed';
  end if;

  select count(*)::integer into v_audit_count
  from public.audit_logs a
  where a.store_id = v_store_id
    and a.request_id = 'a2000000-0000-4000-8000-000000000006'
    and a.action = 'replace_draft_order_items';
  if v_audit_count <> 1 then
    raise exception 'operation audit must be written exactly once';
  end if;
  v_version := v_receipt.current_version;

  -- Membership and tenant scope are checked before order lookup.
  begin
    perform public.rpc_replace_draft_order_items(
      v_other_store_id,
      v_order.id,
      v_version,
      'a2000000-0000-4000-8000-000000000007',
      '[{"product_name":"مرفوض","quantity":1,"unit_price":1,"line_discount":0}]'::jsonb
    );
    raise exception 'cross-store replacement was accepted';
  exception
    when insufficient_privilege then null;
  end;

  -- Confirmed orders are immutable even when the caller has a current version.
  select * into v_order
  from public.rpc_confirm_order(v_order.id, v_version, statement_timestamp());

  begin
    perform public.rpc_replace_draft_order_items(
      v_store_id,
      v_order.id,
      v_order.version,
      'a2000000-0000-4000-8000-000000000008',
      '[{"product_name":"مرفوض","quantity":1,"unit_price":1,"line_discount":0}]'::jsonb
    );
    raise exception 'confirmed order item replacement was accepted';
  exception
    when sqlstate '55000' then null;
  end;
end
$$;

rollback;
