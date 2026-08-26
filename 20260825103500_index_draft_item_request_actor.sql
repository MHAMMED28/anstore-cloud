-- Cover the actor foreign key used by the draft item replacement idempotency ledger.
-- The ledger remains private and has no client-facing policies or grants.
create index if not exists draft_order_item_replacement_requests_actor_idx
  on private.draft_order_item_replacement_requests (actor_user_id);
