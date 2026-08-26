import { randomUUID } from "node:crypto";
import postgres from "postgres";

const databaseUrl = process.env.STAGING_DATABASE_URL;
const stagingProjectRef =
  process.env.SUPABASE_STAGING_PROJECT_REF ?? "fhallebzyvixbknowpha";
const productionProjectRef = "ifaicfviqrwsuddipbbz";

if (!databaseUrl) {
  throw new Error("STAGING_DATABASE_URL is required");
}
if (databaseUrl.includes(productionProjectRef)) {
  throw new Error("Refusing to run draft item concurrency tests on production");
}
if (!databaseUrl.includes(stagingProjectRef)) {
  throw new Error(
    `Database URL does not identify the approved staging project ${stagingProjectRef}`,
  );
}

const storeId = "91000000-0000-4000-8000-000000000001";
const userId = "90000000-0000-4000-8000-000000000001";
const claims = JSON.stringify({ sub: userId, role: "authenticated" });
const clientA = postgres(databaseUrl, { max: 1, prepare: false });
const clientB = postgres(databaseUrl, { max: 1, prepare: false });

async function asFixtureMember(sql, callback) {
  return sql.begin(async (tx) => {
    await tx`select pg_catalog.set_config('request.jwt.claims', ${claims}, true)`;
    await tx`select pg_catalog.set_config('request.jwt.claim.sub', ${userId}, true)`;
    await tx.unsafe("set local role authenticated");
    return callback(tx);
  });
}

let orderId;
let lastVersion;
const checks = [];

try {
  const creationKey = randomUUID();
  const [created] = await asFixtureMember(clientA, (tx) => tx`
    select id, order_number, version
    from public.rpc_create_order(
      p_store_id => ${storeId}::uuid,
      p_idempotency_key => ${creationKey}::uuid,
      p_customer_name => 'اختبار تزامن بنود المسودة',
      p_customer_phone => '0599000010',
      p_items => '[{"product_name":"قبل التزامن","quantity":1,"unit_price":10,"line_discount":0}]'::jsonb,
      p_delivery_due_date => current_date + 7
    )
  `);
  orderId = created.id;
  lastVersion = Number(created.version);

  const requestId = randomUUID();
  const replacementItems = JSON.stringify([
    {
      product_name: "بعد التزامن أ",
      quantity: 2,
      unit_price: 12.5,
      line_discount: 1,
    },
    {
      product_name: "بعد التزامن ب",
      quantity: 1,
      unit_price: 7,
      line_discount: 0,
    },
  ]);

  const replace = (client) =>
    asFixtureMember(client, (tx) => tx`
      select *
      from public.rpc_replace_draft_order_items(
        ${storeId}::uuid,
        ${orderId}::uuid,
        ${lastVersion}::bigint,
        ${requestId}::uuid,
        ${replacementItems}::jsonb
      )
    `);

  const [firstRows, secondRows] = await Promise.all([
    replace(clientA),
    replace(clientB),
  ]);
  const receipts = [firstRows[0], secondRows[0]];

  checks.push({
    name: "two physical connections completed",
    passed: receipts.length === 2,
  });
  checks.push({
    name: "one commit and one idempotent replay",
    passed:
      receipts.filter((row) => row.idempotent_replay === false).length === 1 &&
      receipts.filter((row) => row.idempotent_replay === true).length === 1 &&
      receipts[0].audit_log_id === receipts[1].audit_log_id,
  });

  lastVersion = Number(receipts[0].current_version);
  const [refresh] = await asFixtureMember(clientA, (tx) => tx`
    select public.rpc_order_read_model(${orderId}::uuid) as model
  `);
  checks.push({
    name: "fresh transaction sees the committed item snapshot",
    passed:
      Number(refresh.model.order.version) === lastVersion &&
      refresh.model.items.length === 2 &&
      Number(refresh.model.financials.quoted_store_total) === 31,
  });

  const [audit] = await asFixtureMember(clientA, (tx) => tx`
    select count(*)::integer as count
    from public.audit_logs
    where store_id = ${storeId}::uuid
      and request_id = ${requestId}::uuid
      and action = 'replace_draft_order_items'
  `);
  checks.push({
    name: "operation audit is written exactly once",
    passed: audit.count === 1,
  });

  const failed = checks.filter((check) => !check.passed);
  process.stdout.write(
    `${JSON.stringify(
      {
        project_ref: stagingProjectRef,
        result: `${checks.length - failed.length}/${checks.length}`,
        checks,
      },
      null,
      2,
    )}\n`,
  );
  if (failed.length > 0) process.exitCode = 1;
} finally {
  if (orderId && lastVersion) {
    try {
      await asFixtureMember(clientA, (tx) => tx`
        select id
        from public.rpc_archive_order(${orderId}::uuid, ${lastVersion}::bigint)
      `);
    } catch (error) {
      process.stderr.write(`Fixture archival warning: ${error.message}\n`);
    }
  }
  await Promise.all([clientA.end({ timeout: 5 }), clientB.end({ timeout: 5 })]);
}
