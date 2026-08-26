-- AN Store Database & Accounting Spec v1.1
-- Core schemas, types, and tenant-safe tables.

create schema if not exists private;

create type public.member_role as enum ('owner', 'admin', 'accountant', 'staff', 'viewer');
create type public.membership_status as enum ('invited', 'active', 'suspended');
create type public.order_status as enum (
  'draft', 'new', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'
);
create type public.sales_status as enum ('draft', 'confirmed', 'void');
create type public.delivery_collection_mode as enum ('none', 'customer_via_store', 'customer_direct');
create type public.ledger_account as enum ('store', 'delivery');
create type public.payment_direction as enum ('receipt', 'refund');
create type public.payment_kind as enum (
  'deposit', 'partial', 'balance', 'full', 'delivery_fee', 'refund', 'migration', 'adjustment'
);
create type public.payment_status as enum ('posted', 'voided');
create type public.payment_method as enum ('cash', 'bank_transfer', 'card', 'wallet', 'other');
create type public.delivery_run_outcome as enum ('active', 'delivered', 'returned', 'voided');
create type public.expense_status as enum ('draft', 'posted', 'voided');
create type public.credit_disposition_type as enum ('open', 'refund', 'store_credit', 'forfeit', 'adjustment');
create type public.migration_batch_status as enum ('staged', 'validated', 'imported', 'failed', 'rolled_back');

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name_ar text not null,
  name_en text,
  timezone text not null default 'Asia/Hebron',
  currency char(3) not null default 'ILS',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint stores_code_format check (code ~ '^[A-Z0-9][A-Z0-9_-]{1,15}$'),
  constraint stores_code_key unique (code),
  constraint stores_currency_format check (currency ~ '^[A-Z]{3}$')
);

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null,
  status public.membership_status not null default 'active',
  invited_at timestamptz,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create index store_members_user_active_idx
  on public.store_members (user_id, store_id)
  where status = 'active';

create table public.store_order_sequences (
  store_id uuid not null references public.stores(id) on delete cascade,
  sequence_year smallint not null,
  last_value bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (store_id, sequence_year),
  constraint sequence_year_valid check (sequence_year between 2020 and 2200),
  constraint sequence_value_nonnegative check (last_value >= 0)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  primary_phone text not null,
  alternate_phone text,
  address text,
  notes text,
  source_system text,
  source_customer_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint customers_store_id_id_key unique (store_id, id),
  constraint customers_name_not_blank check (btrim(name) <> ''),
  constraint customers_phone_not_blank check (btrim(primary_phone) <> '')
);

create unique index customers_source_key
  on public.customers (store_id, source_system, source_customer_id)
  where source_system is not null and source_customer_id is not null;

create index customers_search_idx on public.customers (store_id, primary_phone, name);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_year smallint not null,
  order_sequence bigint not null,
  order_number text not null,
  customer_id uuid,
  customer_name text,
  customer_phone text,
  delivery_address text,
  order_status public.order_status not null default 'draft',
  sales_status public.sales_status not null default 'draft',
  confirmed_at timestamptz,
  delivery_due_date date,
  delivery_time_from time,
  delivery_time_to time,
  details text,
  design_notes text,
  internal_notes text,
  order_discount numeric(14,2) not null default 0,
  delivery_included boolean not null default false,
  delivery_fee numeric(14,2) not null default 0,
  delivery_collection_mode public.delivery_collection_mode not null default 'none',
  idempotency_key uuid,
  request_fingerprint text,
  source_system text,
  source_order_id text,
  version bigint not null default 1,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id) on delete set null,
  cancellation_reason text,
  archived_at timestamptz,
  constraint orders_store_id_id_key unique (store_id, id),
  constraint orders_display_number_key unique (store_id, order_number),
  constraint orders_sequence_key unique (store_id, order_year, order_sequence),
  constraint orders_customer_tenant_fk
    foreign key (store_id, customer_id)
    references public.customers (store_id, id)
    on delete restrict,
  constraint orders_year_valid check (order_year between 2020 and 2200),
  constraint orders_sequence_positive check (order_sequence > 0),
  constraint orders_number_not_blank check (btrim(order_number) <> ''),
  constraint orders_discount_nonnegative check (order_discount >= 0),
  constraint orders_delivery_fee_nonnegative check (delivery_fee >= 0),
  constraint orders_version_positive check (version > 0),
  constraint orders_delivery_time_range check (
    delivery_time_from is null or delivery_time_to is null or delivery_time_to > delivery_time_from
  ),
  constraint orders_delivery_consistency check (
    (not delivery_included and delivery_fee = 0 and delivery_collection_mode = 'none')
    or
    (delivery_included and delivery_collection_mode <> 'none')
  ),
  constraint orders_confirmation_timestamp_consistency check (
    (sales_status = 'draft' and confirmed_at is null)
    or (sales_status = 'confirmed' and confirmed_at is not null)
    or (sales_status = 'void' and confirmed_at is not null)
  ),
  constraint orders_cancellation_consistency check (
    (order_status <> 'cancelled' and cancelled_at is null)
    or (order_status = 'cancelled' and cancelled_at is not null)
  )
);

create unique index orders_source_key
  on public.orders (store_id, source_system, source_order_id)
  where source_system is not null and source_order_id is not null;
create unique index orders_idempotency_key
  on public.orders (store_id, idempotency_key)
  where idempotency_key is not null;

create index orders_due_status_idx
  on public.orders (store_id, delivery_due_date, order_status)
  where archived_at is null;
create index orders_confirmed_idx
  on public.orders (store_id, confirmed_at)
  where sales_status = 'confirmed';
create index orders_phone_idx on public.orders (store_id, customer_phone);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null,
  line_no integer not null,
  product_name text not null,
  description text,
  quantity numeric(14,3) not null,
  unit_price numeric(14,2) not null,
  line_discount numeric(14,2) not null default 0,
  line_total numeric(14,2) generated always as
    (round((quantity * unit_price) - line_discount, 2)) stored,
  source_system text,
  source_item_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint order_items_store_id_id_key unique (store_id, id),
  constraint order_items_order_fk
    foreign key (store_id, order_id)
    references public.orders (store_id, id)
    on delete restrict,
  constraint order_items_line_key unique (store_id, order_id, line_no),
  constraint order_items_line_positive check (line_no > 0),
  constraint order_items_name_not_blank check (btrim(product_name) <> ''),
  constraint order_items_quantity_positive check (quantity > 0),
  constraint order_items_unit_price_nonnegative check (unit_price >= 0),
  constraint order_items_discount_valid check (
    line_discount >= 0 and line_discount <= round(quantity * unit_price, 2)
  ),
  constraint order_items_total_nonnegative check (line_total >= 0)
);

create unique index order_items_source_key
  on public.order_items (store_id, source_system, source_item_id)
  where source_system is not null and source_item_id is not null;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null,
  direction public.payment_direction not null,
  payment_kind public.payment_kind not null,
  status public.payment_status not null default 'posted',
  amount numeric(14,2) not null,
  method public.payment_method not null,
  received_at timestamptz not null,
  idempotency_key uuid not null,
  notes text,
  source_system text,
  source_payment_id text,
  replaces_payment_id uuid,
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  void_reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint payments_store_id_id_key unique (store_id, id),
  constraint payments_store_id_id_order_key unique (store_id, id, order_id),
  constraint payments_order_fk
    foreign key (store_id, order_id)
    references public.orders (store_id, id)
    on delete restrict,
  constraint payments_replacement_fk
    foreign key (store_id, replaces_payment_id)
    references public.payments (store_id, id)
    on delete restrict,
  constraint payments_idempotency_key unique (store_id, idempotency_key),
  constraint payments_amount_positive check (amount > 0),
  constraint payments_refund_kind check (
    direction = 'receipt' or payment_kind in ('refund', 'migration', 'adjustment')
  ),
  constraint payments_void_consistency check (
    (status = 'posted' and voided_at is null)
    or (status = 'voided' and voided_at is not null and void_reason is not null)
  ),
  constraint payments_not_self_replacement check (replaces_payment_id is null or replaces_payment_id <> id)
);

create unique index payments_source_key
  on public.payments (store_id, source_system, source_payment_id)
  where source_system is not null and source_payment_id is not null;
create index payments_order_received_idx
  on public.payments (store_id, order_id, received_at)
  where status = 'posted';

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  payment_id uuid not null,
  order_id uuid not null,
  account public.ledger_account not null,
  amount numeric(14,2) not null,
  created_at timestamptz not null default now(),
  constraint payment_allocations_store_id_id_key unique (store_id, id),
  constraint payment_allocations_payment_order_fk
    foreign key (store_id, payment_id, order_id)
    references public.payments (store_id, id, order_id)
    on delete restrict,
  constraint payment_allocations_account_key unique (store_id, payment_id, account),
  constraint payment_allocations_amount_positive check (amount > 0)
);

create index payment_allocations_order_idx
  on public.payment_allocations (store_id, order_id, account);

create table public.delivery_runs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null,
  cycle_no integer not null,
  dispatched_at timestamptz not null,
  delivered_at timestamptz,
  returned_at timestamptz,
  voided_at timestamptz,
  chargeable boolean not null default false,
  delivery_fee_snapshot numeric(14,2) not null default 0,
  notes text,
  idempotency_key uuid not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint delivery_runs_store_id_id_key unique (store_id, id),
  constraint delivery_runs_order_fk
    foreign key (store_id, order_id)
    references public.orders (store_id, id)
    on delete restrict,
  constraint delivery_runs_cycle_key unique (store_id, order_id, cycle_no),
  constraint delivery_runs_idempotency_key unique (store_id, idempotency_key),
  constraint delivery_runs_cycle_positive check (cycle_no > 0),
  constraint delivery_runs_fee_nonnegative check (delivery_fee_snapshot >= 0),
  constraint delivery_runs_one_outcome check (
    num_nonnulls(delivered_at, returned_at, voided_at) <= 1
  ),
  constraint delivery_runs_outcome_after_dispatch check (
    (delivered_at is null or delivered_at >= dispatched_at)
    and (returned_at is null or returned_at >= dispatched_at)
    and (voided_at is null or voided_at >= dispatched_at)
  ),
  constraint delivery_runs_charge_consistency check (
    chargeable or delivery_fee_snapshot = 0
  )
);

create unique index delivery_runs_one_active_idx
  on public.delivery_runs (store_id, order_id)
  where delivered_at is null and returned_at is null and voided_at is null;
create unique index delivery_runs_one_charge_idx
  on public.delivery_runs (store_id, order_id)
  where chargeable and voided_at is null;
create index delivery_runs_day_idx on public.delivery_runs (store_id, dispatched_at);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category text not null,
  description text not null,
  amount numeric(14,2) not null,
  status public.expense_status not null default 'posted',
  expense_at timestamptz not null,
  idempotency_key uuid,
  source_system text,
  source_expense_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  void_reason text,
  constraint expenses_store_id_id_key unique (store_id, id),
  constraint expenses_category_not_blank check (btrim(category) <> ''),
  constraint expenses_description_not_blank check (btrim(description) <> ''),
  constraint expenses_amount_positive check (amount > 0),
  constraint expenses_void_consistency check (
    (status <> 'voided' and voided_at is null)
    or (status = 'voided' and voided_at is not null and void_reason is not null)
  )
);

create unique index expenses_source_key
  on public.expenses (store_id, source_system, source_expense_id)
  where source_system is not null and source_expense_id is not null;
create unique index expenses_idempotency_key
  on public.expenses (store_id, idempotency_key)
  where idempotency_key is not null;
create index expenses_day_idx on public.expenses (store_id, expense_at) where status = 'posted';

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null,
  from_status public.order_status,
  to_status public.order_status not null,
  reason text,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint order_status_history_store_id_id_key unique (store_id, id),
  constraint order_status_history_order_fk
    foreign key (store_id, order_id)
    references public.orders (store_id, id)
    on delete restrict,
  constraint order_status_history_changed check (from_status is null or from_status <> to_status)
);

create index order_status_history_order_idx
  on public.order_status_history (store_id, order_id, changed_at);

create table public.credit_dispositions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null,
  account public.ledger_account not null,
  disposition_type public.credit_disposition_type not null default 'open',
  amount numeric(14,2) not null,
  payment_id uuid,
  notes text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint credit_dispositions_store_id_id_key unique (store_id, id),
  constraint credit_dispositions_order_fk
    foreign key (store_id, order_id)
    references public.orders (store_id, id)
    on delete restrict,
  constraint credit_dispositions_payment_fk
    foreign key (store_id, payment_id)
    references public.payments (store_id, id)
    on delete restrict,
  constraint credit_dispositions_amount_positive check (amount > 0),
  constraint credit_dispositions_decision_consistency check (
    (disposition_type = 'open' and decided_at is null)
    or (disposition_type <> 'open' and decided_at is not null)
  )
);

create index credit_dispositions_order_idx
  on public.credit_dispositions (store_id, order_id, account);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  store_id uuid not null references public.stores(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  request_id uuid,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  constraint audit_logs_action_not_blank check (btrim(action) <> ''),
  constraint audit_logs_entity_not_blank check (btrim(entity_type) <> '')
);

create index audit_logs_entity_idx
  on public.audit_logs (store_id, entity_type, entity_id, occurred_at desc);
create index audit_logs_request_idx
  on public.audit_logs (store_id, request_id)
  where request_id is not null;

create table public.migration_batches (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  source_system text not null,
  source_export_checksum text not null,
  status public.migration_batch_status not null default 'staged',
  staged_count integer not null default 0,
  imported_count integer not null default 0,
  rejected_count integer not null default 0,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  notes text,
  constraint migration_batches_store_id_id_key unique (store_id, id),
  constraint migration_batches_source_key unique (store_id, source_system, source_export_checksum),
  constraint migration_batches_counts_nonnegative check (
    staged_count >= 0 and imported_count >= 0 and rejected_count >= 0
  )
);

create table public.migration_rows (
  id bigint generated always as identity primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  batch_id uuid not null,
  entity_type text not null,
  source_id text not null,
  source_hash text not null,
  target_id uuid,
  imported_at timestamptz,
  rejected_reason text,
  raw_data jsonb not null,
  constraint migration_rows_batch_fk
    foreign key (store_id, batch_id)
    references public.migration_batches (store_id, id)
    on delete cascade,
  constraint migration_rows_source_key unique (store_id, batch_id, entity_type, source_id),
  constraint migration_rows_result_consistency check (
    not (imported_at is not null and rejected_reason is not null)
  )
);

create index migration_rows_lookup_idx
  on public.migration_rows (store_id, entity_type, source_id);
