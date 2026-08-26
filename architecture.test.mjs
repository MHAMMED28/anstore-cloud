import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const service = await readFile(
  new URL("../lib/order-service.ts", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);

test("orders use approved views and RPCs", () => {
  assert.match(service, /from\("v_orders_workspace"\)/);
  assert.match(service, /rpc\("rpc_report_summary"/);
  assert.match(service, /rpc\("rpc_create_order"/);
  assert.match(service, /rpc\("rpc_update_order"/);
  assert.match(service, /rpc\("rpc_order_read_model"/);
  assert.match(service, /rpc\("rpc_replace_draft_order_items"/);
  assert.match(service, /rpc\("rpc_register_payment"/);
  assert.match(service, /rpc\("rpc_void_payment"/);
  assert.match(service, /rpc\("rpc_replace_payment"/);
  assert.doesNotMatch(service, /from\("(?:orders|order_items|payments|payment_allocations)"\)\s*\.(?:insert|update|delete|upsert)/);
});

test("mobile primary actions remain thumb reachable", () => {
  assert.match(styles, /@media \(max-width: 700px\)/);
  assert.match(styles, /\.mobile-create \{[^}]*position: fixed/s);
  assert.match(styles, /\.mobile-nav \{[^}]*position: fixed/s);
  assert.match(styles, /\.sheet-footer \{[^}]*position: fixed/s);
  assert.match(styles, /\.order-sheet \{ width: 100%;/);
  assert.match(styles, /\.detail-sticky-actions \{[^}]*position: absolute/s);
  assert.match(styles, /\.nested-dialog-backdrop \{[^}]*align-items: end/s);
});

test("financial semantics have independent visual tokens", () => {
  for (const token of [
    ".financial-sales",
    ".financial-collected",
    ".financial-remaining",
    ".financial-credit",
    ".financial-delivery",
    ".detail-finance.store-sales",
    ".detail-finance.collected",
    ".detail-finance.remaining",
    ".detail-finance.credit",
    ".detail-finance.delivery",
  ]) {
    assert.ok(styles.includes(token), `missing ${token}`);
  }
});
