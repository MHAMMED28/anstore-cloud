export type WorkspaceMode = "preview" | "live";

export type OrderStatus =
  | "draft"
  | "new"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type SalesStatus = "draft" | "confirmed" | "void";

export type PaymentStatus =
  | "not_due"
  | "unpaid"
  | "partial"
  | "paid"
  | "customer_credit";

export type DeliveryCollectionMode =
  | "none"
  | "customer_via_store"
  | "customer_direct";

export type PaymentDirection = "receipt" | "refund";
export type PaymentKind =
  | "deposit"
  | "partial"
  | "balance"
  | "full"
  | "delivery_fee"
  | "refund"
  | "migration"
  | "adjustment";
export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "card"
  | "wallet"
  | "other";
export type LedgerAccount = "store" | "delivery";

export interface StoreMembership {
  store_id: string;
  role: "owner" | "admin" | "accountant" | "staff" | "viewer";
  status: "invited" | "active" | "suspended";
  stores: {
    name_ar: string;
    code: string;
    currency: string;
    timezone: string;
  } | null;
}

export interface OrderWorkspaceRow {
  store_id: string;
  order_id: string;
  order_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  delivery_time_from: string | null;
  delivery_time_to: string | null;
  details: string | null;
  design_notes: string | null;
  internal_notes: string | null;
  order_status: OrderStatus;
  sales_status: SalesStatus;
  payment_status: PaymentStatus;
  confirmed_at: string | null;
  delivery_due_date: string | null;
  archived_at: string | null;
  quoted_store_total: string | number;
  order_discount: string | number;
  recognized_store_sales: string | number;
  store_net_collected: string | number;
  store_remaining: string | number;
  store_customer_credit: string | number;
  delivery_fee: string | number;
  delivery_collection_mode: DeliveryCollectionMode;
  delivery_customer_due: string | number;
  delivery_net_collected: string | number;
  delivery_remaining: string | number;
  delivery_customer_credit: string | number;
  total_customer_due_display: string | number;
  total_net_collected: string | number;
  total_remaining_display: string | number;
  total_customer_credit: string | number;
  active_item_count: number;
  delivery_included: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ReportSummary {
  store_sales: string | number;
  store_receipts: string | number;
  store_refunds: string | number;
  delivery_receipts: string | number;
  delivery_refunds: string | number;
  delivery_fees: string | number;
  expenses: string | number;
  orders_created: number;
  confirmed_orders: number;
  store_outstanding: string | number;
  delivery_outstanding: string | number;
  customer_credit: string | number;
  upcoming_orders: number;
  overdue_orders: number;
}

export interface OrderItemDraft {
  id: string;
  product_name: string;
  description: string;
  quantity: string;
  unit_price: string;
  line_discount: string;
}

export interface OrderFormValues {
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  delivery_due_date: string;
  delivery_time_from: string;
  delivery_time_to: string;
  details: string;
  design_notes: string;
  internal_notes: string;
  order_discount: string;
  delivery_included: boolean;
  delivery_fee: string;
  delivery_collection_mode: DeliveryCollectionMode;
  items: OrderItemDraft[];
}

export interface RpcReceipt {
  operation: "create" | "update" | "items" | "payment" | "void" | "replace_payment";
  orderId: string;
  orderNumber: string;
  version: number;
  committedAt: string;
  referenceId?: string;
}

export interface OrderDetailRecord {
  id: string;
  store_id: string;
  order_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  order_status: OrderStatus;
  sales_status: SalesStatus;
  confirmed_at: string | null;
  delivery_due_date: string | null;
  delivery_time_from: string | null;
  delivery_time_to: string | null;
  details: string | null;
  design_notes: string | null;
  internal_notes: string | null;
  order_discount: string | number;
  delivery_included: boolean;
  delivery_fee: string | number;
  delivery_collection_mode: DeliveryCollectionMode;
  version: number;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface OrderItemRecord {
  id: string;
  store_id: string;
  order_id: string;
  line_no: number;
  product_name: string;
  description: string | null;
  quantity: string | number;
  unit_price: string | number;
  line_discount: string | number;
  line_total: string | number;
}

export interface OrderFinancials {
  order_id: string;
  store_id: string;
  payment_status: PaymentStatus;
  quoted_store_total: string | number;
  recognized_store_sales: string | number;
  store_net_collected: string | number;
  store_remaining: string | number;
  store_customer_credit: string | number;
  delivery_fee: string | number;
  delivery_customer_due: string | number;
  delivery_net_collected: string | number;
  delivery_remaining: string | number;
  delivery_customer_credit: string | number;
  total_customer_due_display: string | number;
  total_net_collected: string | number;
  total_remaining_display: string | number;
  total_customer_credit: string | number;
  active_item_count: number;
}

export interface OrderPaymentRecord {
  store_id: string;
  order_id: string;
  payment_id: string;
  direction: PaymentDirection;
  payment_kind: PaymentKind;
  status: "posted" | "voided";
  amount: string | number;
  method: PaymentMethod;
  received_at: string;
  notes: string | null;
  replaces_payment_id: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
  store_allocation: string | number;
  delivery_allocation: string | number;
}

export interface OrderReadModel {
  order: OrderDetailRecord;
  items: OrderItemRecord[];
  financials: OrderFinancials;
  payments: OrderPaymentRecord[];
}

export interface DraftItemsRpcReceipt {
  order_id: string;
  order_number: string;
  request_id: string;
  idempotent_replay: boolean;
  previous_version: number;
  current_version: number;
  active_item_count: number;
  quoted_store_total: string | number;
  audit_log_id: number;
}

export interface PaymentRpcReceipt {
  payment_id: string;
  idempotent_replay: boolean;
  store_remaining: string | number;
  delivery_remaining: string | number;
  store_customer_credit: string | number;
  delivery_customer_credit: string | number;
  payment_state: PaymentStatus;
}

export type WorkspaceStateOverride =
  | "none"
  | "loading"
  | "error"
  | "conflict"
  | "empty"
  | "forbidden";
