import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DraftItemsRpcReceipt,
  LedgerAccount,
  OrderFormValues,
  OrderItemDraft,
  OrderPaymentRecord,
  OrderReadModel,
  OrderWorkspaceRow,
  PaymentDirection,
  PaymentKind,
  PaymentMethod,
  PaymentRpcReceipt,
  ReportSummary,
  StoreMembership,
} from "./types";

export class WorkspaceError extends Error {
  constructor(
    message: string,
    public readonly kind:
      | "generic"
      | "conflict"
      | "forbidden"
      | "unauthenticated",
    public readonly code?: string,
  ) {
    super(message);
  }
}

export function translateError(error: { message?: string; code?: string }) {
  const message = error.message ?? "تعذّر إكمال العملية.";
  if (error.code === "40001" || /modified by another session|version/i.test(message)) {
    return new WorkspaceError(
      "عُدّل الطلب في جلسة أخرى. أعد تحميل أحدث نسخة قبل المحاولة مجددًا.",
      "conflict",
      error.code,
    );
  }
  if (error.code === "42501" || /permission|not authorized|store role/i.test(message)) {
    return new WorkspaceError(
      "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية.",
      "forbidden",
      error.code,
    );
  }
  if (
    error.code === "23514" &&
    /allocation exceeds|balance|remaining|credit|confirmed order|current draft/i.test(message)
  ) {
    return new WorkspaceError(
      "تغيّر الرصيد أو حالة الطلب في جلسة أخرى. أعد قراءة الطلب ثم حاول مجددًا.",
      "conflict",
      error.code,
    );
  }
  if (/jwt|session|authenticated/i.test(message)) {
    return new WorkspaceError(
      "انتهت جلسة الدخول. سجّل الدخول مجددًا مع الاحتفاظ بمدخلاتك.",
      "unauthenticated",
      error.code,
    );
  }
  return new WorkspaceError(message, "generic", error.code);
}

export async function loadMembership(
  client: SupabaseClient,
  userId: string,
): Promise<StoreMembership> {
  const { data, error } = await client
    .from("store_members")
    .select("store_id,role,status,stores(name_ar,code,currency,timezone)")
    .eq("user_id", userId)
    .eq("status", "active")
    .limit(1)
    .single();

  if (error) throw translateError(error);
  return data as unknown as StoreMembership;
}

export async function loadWorkspace(
  client: SupabaseClient,
  storeId: string,
): Promise<{ orders: OrderWorkspaceRow[]; summary: ReportSummary }> {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Hebron",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const datePart = (type: "year" | "month" | "day") =>
    dateParts.find((part) => part.type === type)?.value ?? "";
  const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;

  const [ordersResult, summaryResult] = await Promise.all([
    client
      .from("v_orders_workspace")
      .select("*")
      .eq("store_id", storeId)
      .is("archived_at", null)
      .order("updated_at", { ascending: false })
      .limit(100),
    client.rpc("rpc_report_summary", {
      p_store_id: storeId,
      p_date_from: today,
      p_date_to: today,
    }),
  ]);

  if (ordersResult.error) throw translateError(ordersResult.error);
  if (summaryResult.error) throw translateError(summaryResult.error);

  return {
    orders: (ordersResult.data ?? []) as unknown as OrderWorkspaceRow[],
    summary: (summaryResult.data?.[0] ?? {}) as ReportSummary,
  };
}

function numberOrZero(value: string) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function createOrder(
  client: SupabaseClient,
  storeId: string,
  idempotencyKey: string,
  values: OrderFormValues,
) {
  const { data, error } = await client.rpc("rpc_create_order", {
    p_store_id: storeId,
    p_idempotency_key: idempotencyKey,
    p_customer_name: values.customer_name,
    p_customer_phone: values.customer_phone,
    p_items: values.items.map((item) => ({
      product_name: item.product_name,
      description: item.description || null,
      quantity: numberOrZero(item.quantity),
      unit_price: numberOrZero(item.unit_price),
      line_discount: numberOrZero(item.line_discount),
    })),
    p_customer_id: null,
    p_delivery_address: values.delivery_address || null,
    p_delivery_due_date: values.delivery_due_date || null,
    p_delivery_time_from: values.delivery_time_from || null,
    p_delivery_time_to: values.delivery_time_to || null,
    p_details: values.details || null,
    p_design_notes: values.design_notes || null,
    p_internal_notes: values.internal_notes || null,
    p_order_discount: numberOrZero(values.order_discount),
    p_delivery_included: values.delivery_included,
    p_delivery_fee: values.delivery_included
      ? numberOrZero(values.delivery_fee)
      : 0,
    p_delivery_collection_mode: values.delivery_included
      ? values.delivery_collection_mode
      : "none",
  });

  if (error) throw translateError(error);
  return data;
}

export async function updateOrder(
  client: SupabaseClient,
  order: OrderWorkspaceRow,
  values: OrderFormValues,
) {
  const { data, error } = await client.rpc("rpc_update_order", {
    p_order_id: order.order_id,
    p_expected_version: order.version,
    p_customer_name: values.customer_name,
    p_customer_phone: values.customer_phone,
    p_delivery_address: values.delivery_address || null,
    p_delivery_due_date: values.delivery_due_date || null,
    p_delivery_time_from: values.delivery_time_from || null,
    p_delivery_time_to: values.delivery_time_to || null,
    p_details: values.details || null,
    p_design_notes: values.design_notes || null,
    p_internal_notes: values.internal_notes || null,
    p_order_discount: numberOrZero(values.order_discount),
    p_delivery_included: values.delivery_included,
    p_delivery_fee: values.delivery_included
      ? numberOrZero(values.delivery_fee)
      : 0,
    p_delivery_collection_mode: values.delivery_included
      ? values.delivery_collection_mode
      : "none",
  });

  if (error) throw translateError(error);
  return data;
}

export async function loadOrderReadModel(
  client: SupabaseClient,
  orderId: string,
): Promise<OrderReadModel> {
  const { data, error } = await client.rpc("rpc_order_read_model", {
    p_order_id: orderId,
  });
  if (error) throw translateError(error);
  const model = data as unknown as OrderReadModel;
  return { ...model, payments: model.payments ?? [] };
}

function itemPayload(items: OrderItemDraft[]) {
  return items.map((item) => ({
    product_name: item.product_name,
    description: item.description || null,
    quantity: numberOrZero(item.quantity),
    unit_price: numberOrZero(item.unit_price),
    line_discount: numberOrZero(item.line_discount),
  }));
}

export async function replaceDraftOrderItems(
  client: SupabaseClient,
  input: {
    storeId: string;
    orderId: string;
    expectedVersion: number;
    idempotencyKey: string;
    items: OrderItemDraft[];
  },
): Promise<DraftItemsRpcReceipt> {
  const { data, error } = await client.rpc("rpc_replace_draft_order_items", {
    p_store_id: input.storeId,
    p_order_id: input.orderId,
    p_expected_version: input.expectedVersion,
    p_idempotency_key: input.idempotencyKey,
    p_items: itemPayload(input.items),
  });
  if (error) throw translateError(error);
  return (data?.[0] ?? data) as DraftItemsRpcReceipt;
}

export interface PaymentMutationInput {
  storeId: string;
  orderId: string;
  idempotencyKey: string;
  direction: PaymentDirection;
  kind: PaymentKind;
  amount: string;
  method: PaymentMethod;
  account: LedgerAccount;
  receivedAt: string;
  notes: string;
}

export async function registerOrderPayment(
  client: SupabaseClient,
  input: PaymentMutationInput,
): Promise<PaymentRpcReceipt> {
  const amount = numberOrZero(input.amount);
  const { data, error } = await client.rpc("rpc_register_payment", {
    p_store_id: input.storeId,
    p_order_id: input.orderId,
    p_idempotency_key: input.idempotencyKey,
    p_direction: input.direction,
    p_payment_kind: input.kind,
    p_amount: amount,
    p_method: input.method,
    p_allocations: [{ account: input.account, amount }],
    p_received_at: input.receivedAt,
    p_notes: input.notes || null,
    p_source_system: null,
    p_source_payment_id: null,
  });
  if (error) throw translateError(error);
  return (data?.[0] ?? data) as PaymentRpcReceipt;
}

export async function voidOrderPayment(
  client: SupabaseClient,
  paymentId: string,
  reason: string,
  requestId: string,
): Promise<OrderPaymentRecord> {
  const { data, error } = await client.rpc("rpc_void_payment", {
    p_payment_id: paymentId,
    p_reason: reason,
    p_request_id: requestId,
  });
  if (error) throw translateError(error);
  return (Array.isArray(data) ? data[0] : data) as OrderPaymentRecord;
}

export async function replaceOrderPayment(
  client: SupabaseClient,
  oldPaymentId: string,
  reason: string,
  input: PaymentMutationInput,
): Promise<PaymentRpcReceipt> {
  const amount = numberOrZero(input.amount);
  const { data, error } = await client.rpc("rpc_replace_payment", {
    p_old_payment_id: oldPaymentId,
    p_void_reason: reason,
    p_new_idempotency_key: input.idempotencyKey,
    p_direction: input.direction,
    p_payment_kind: input.kind,
    p_amount: amount,
    p_method: input.method,
    p_allocations: [{ account: input.account, amount }],
    p_received_at: input.receivedAt,
    p_notes: input.notes || null,
  });
  if (error) throw translateError(error);
  return (data?.[0] ?? data) as PaymentRpcReceipt;
}
