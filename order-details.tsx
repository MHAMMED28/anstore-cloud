"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  BadgeDollarSign,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  FilePenLine,
  HandCoins,
  History,
  LoaderCircle,
  LockKeyhole,
  MessageSquareText,
  PackageOpen,
  PencilLine,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Truck,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/status-badge";
import {
  loadOrderReadModel,
  registerOrderPayment,
  replaceDraftOrderItems,
  replaceOrderPayment,
  voidOrderPayment,
} from "@/lib/order-service";
import { supabase } from "@/lib/supabase";
import { sound } from "@/lib/sound";
import type {
  LedgerAccount,
  OrderItemDraft,
  OrderPaymentRecord,
  OrderReadModel,
  OrderWorkspaceRow,
  PaymentDirection,
  PaymentKind,
  PaymentMethod,
  WorkspaceMode,
} from "@/lib/types";
import { newUuid } from "@/lib/uuid";

function money(value: string | number | undefined) {
  return new Intl.NumberFormat("ar-PS", { maximumFractionDigits: 2 }).format(
    Number(value ?? 0),
  );
}

function dateLabel(value: string | null | undefined, withTime = false) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-PS", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(value.length === 10 ? `${value}T12:00:00` : value));
}

function localDateTimeValue(value?: string) {
  const date = value ? new Date(value) : new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function paymentKindLabel(kind: PaymentKind) {
  return {
    deposit: "عربون",
    partial: "دفعة جزئية",
    balance: "استلام المتبقي",
    full: "دفع كامل",
    delivery_fee: "أجرة دلفري",
    refund: "رد مبلغ",
    migration: "دفعة مرحّلة",
    adjustment: "تسوية",
  }[kind];
}

function paymentMethodLabel(method: PaymentMethod) {
  return {
    cash: "نقدي",
    bank_transfer: "حوالة بنكية",
    card: "بطاقة",
    wallet: "محفظة",
    other: "أخرى",
  }[method];
}

function buildPreviewModel(order: OrderWorkspaceRow): OrderReadModel {
  const isDraft = order.sales_status === "draft";
  return {
    order: {
      id: order.order_id,
      store_id: order.store_id,
      order_number: order.order_number,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      delivery_address: order.delivery_address,
      order_status: order.order_status,
      sales_status: order.sales_status,
      confirmed_at: order.confirmed_at,
      delivery_due_date: order.delivery_due_date,
      delivery_time_from: order.delivery_time_from,
      delivery_time_to: order.delivery_time_to,
      details: order.details,
      design_notes: order.design_notes,
      internal_notes: order.internal_notes,
      order_discount: order.order_discount,
      delivery_included: order.delivery_included,
      delivery_fee: order.delivery_fee,
      delivery_collection_mode: order.delivery_collection_mode,
      version: order.version,
      created_at: order.created_at,
      updated_at: order.updated_at,
      archived_at: order.archived_at,
    },
    items: [
      {
        id: `${order.order_id}-item-1`,
        store_id: order.store_id,
        order_id: order.order_id,
        line_no: 1,
        product_name: isDraft ? "توزيعات خطوبة" : "توزيعات مخصصة",
        description: "تغليف هادئ وبطاقة اسم",
        quantity: isDraft ? 20 : 25,
        unit_price: isDraft ? 13 : 12.8,
        line_discount: 0,
        line_total: order.quoted_store_total,
      },
    ],
    financials: {
      order_id: order.order_id,
      store_id: order.store_id,
      payment_status: order.payment_status,
      quoted_store_total: order.quoted_store_total,
      recognized_store_sales: order.recognized_store_sales,
      store_net_collected: order.store_net_collected,
      store_remaining: order.store_remaining,
      store_customer_credit: order.store_customer_credit,
      delivery_fee: order.delivery_fee,
      delivery_customer_due: order.delivery_customer_due,
      delivery_net_collected: order.delivery_net_collected,
      delivery_remaining: order.delivery_remaining,
      delivery_customer_credit: order.delivery_customer_credit,
      total_customer_due_display: order.total_customer_due_display,
      total_net_collected: order.total_net_collected,
      total_remaining_display: order.total_remaining_display,
      total_customer_credit: order.total_customer_credit,
      active_item_count: order.active_item_count,
    },
    payments: isDraft || Number(order.store_net_collected) === 0
      ? []
      : [
          {
            store_id: order.store_id,
            order_id: order.order_id,
            payment_id: `${order.order_id}-payment-1`,
            direction: "receipt",
            payment_kind: order.payment_status === "paid" ? "full" : "deposit",
            status: "posted",
            amount: order.store_net_collected,
            method: "bank_transfer",
            received_at: order.updated_at,
            notes: "إيصال معاينة من نموذج القراءة",
            replaces_payment_id: null,
            voided_at: null,
            void_reason: null,
            created_at: order.updated_at,
            store_allocation: order.store_net_collected,
            delivery_allocation: 0,
          },
        ],
  };
}

function makeDraftItem(): OrderItemDraft {
  return {
    id: newUuid(),
    product_name: "",
    description: "",
    quantity: "1",
    unit_price: "",
    line_discount: "0",
  };
}

type OperationNotice = {
  title: string;
  reference: string;
};

type PaymentEditorState = {
  mode: "new" | "replace";
  direction: PaymentDirection;
  account: LedgerAccount;
  kind: PaymentKind;
  amount: string;
  method: PaymentMethod;
  receivedAt: string;
  notes: string;
  reason: string;
  oldPayment: OrderPaymentRecord | null;
  requestId: string;
};

export function OrderDetails({
  open,
  mode,
  order,
  memberRole,
  onClose,
  onEdit,
  onCommitted,
}: {
  open: boolean;
  mode: WorkspaceMode;
  order: OrderWorkspaceRow;
  memberRole: string;
  onClose: () => void;
  onEdit: (order: OrderWorkspaceRow) => void;
  onCommitted: () => Promise<void>;
}) {
  const [model, setModel] = useState<OrderReadModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<OperationNotice | null>(null);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [draftItems, setDraftItems] = useState<OrderItemDraft[]>([]);
  const [itemsReview, setItemsReview] = useState(false);
  const [itemsPending, setItemsPending] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [itemsRequestId, setItemsRequestId] = useState(newUuid());
  const [paymentEditor, setPaymentEditor] = useState<PaymentEditorState | null>(null);
  const [paymentReview, setPaymentReview] = useState(false);
  const [paymentPending, setPaymentPending] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [voidPayment, setVoidPayment] = useState<OrderPaymentRecord | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidPending, setVoidPending] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = mode === "preview"
        ? buildPreviewModel(order)
        : await loadOrderReadModel(supabase, order.order_id);
      setModel(next);
      return next;
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "تعذّر تحميل تفاصيل الطلب.");
      throw nextError;
    } finally {
      setLoading(false);
    }
  }, [mode, order]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => void reload().catch(() => undefined), 0);
    return () => window.clearTimeout(timer);
  }, [open, reload]);

  const role = memberRole.split(" ")[0];
  const canWrite = role !== "viewer";
  const canManagePayments = ["owner", "admin", "accountant"].includes(role);
  const canRegisterReceipt = canWrite && model?.order.sales_status === "confirmed";
  const hasStoreRemaining = Number(model?.financials.store_remaining ?? 0) > 0;
  const hasDeliveryRemaining = Number(model?.financials.delivery_remaining ?? 0) > 0;
  const hasStoreCredit = Number(model?.financials.store_customer_credit ?? 0) > 0;
  const hasDeliveryCredit = Number(model?.financials.delivery_customer_credit ?? 0) > 0;

  const smsHref = useMemo(() => {
    if (!model?.order.customer_phone) return undefined;
    const remaining = model.financials.total_remaining_display;
    const body = Number(remaining) > 0
      ? `تم إرسال طلبكم ${model.order.order_number}. يرجى الانتباه للجوال لتواصل مندوب التوصيل. المبلغ المتبقي ${money(remaining)} شيكل. متجر آن | AN Store`
      : `تم إرسال طلبكم ${model.order.order_number}. يرجى الانتباه للجوال لتواصل مندوب التوصيل. متجر آن | AN Store`;
    return `sms:${model.order.customer_phone}?body=${encodeURIComponent(body)}`;
  }, [model]);

  if (!open) return null;

  function openItemsEditor() {
    if (!model) return;
    setDraftItems(model.items.map((item) => ({
      id: item.id,
      product_name: item.product_name,
      description: item.description ?? "",
      quantity: String(item.quantity),
      unit_price: String(item.unit_price),
      line_discount: String(item.line_discount),
    })));
    setItemsRequestId(newUuid());
    setItemsError(null);
    setItemsOpen(true);
  }

  function patchDraftItem(id: string, key: keyof OrderItemDraft, value: string) {
    setDraftItems((current) => current.map((item) =>
      item.id === id ? { ...item, [key]: value } : item,
    ));
  }

  async function commitItems() {
    if (!model || itemsPending) return;
    if (mode === "preview") {
      setItemsError("المعاينة لا ترسل كتابات. سجّل الدخول إلى staging.");
      setItemsReview(false);
      return;
    }
    setItemsPending(true);
    setItemsError(null);
    try {
      const receipt = await replaceDraftOrderItems(supabase, {
        storeId: model.order.store_id,
        orderId: model.order.id,
        expectedVersion: model.order.version,
        idempotencyKey: itemsRequestId,
        items: draftItems,
      });
      await Promise.all([reload(), onCommitted()]);
      setNotice({
        title: receipt.idempotent_replay ? "تم تأكيد الحفظ السابق" : "تم استبدال بنود المسودة",
        reference: `${receipt.request_id} · Audit #${receipt.audit_log_id}`,
      });
      sound.success();
      setItemsReview(false);
      setItemsOpen(false);
    } catch (nextError) {
      sound.error();
      setItemsError(nextError instanceof Error ? nextError.message : "تعذّر حفظ البنود.");
      setItemsReview(false);
    } finally {
      setItemsPending(false);
    }
  }

  function openPaymentEditor(
    direction: PaymentDirection,
    account?: LedgerAccount,
    oldPayment?: OrderPaymentRecord,
  ) {
    if (!model) return;
    const selectedAccount = account ?? (
      Number(oldPayment?.delivery_allocation ?? 0) > 0 ? "delivery" : "store"
    );
    const kind: PaymentKind = oldPayment?.payment_kind ?? (
      direction === "refund" ? "refund" : selectedAccount === "delivery" ? "delivery_fee" : "partial"
    );
    setPaymentEditor({
      mode: oldPayment ? "replace" : "new",
      direction,
      account: selectedAccount,
      kind,
      amount: oldPayment ? String(oldPayment.amount) : "",
      method: oldPayment?.method ?? "cash",
      receivedAt: localDateTimeValue(oldPayment?.received_at),
      notes: oldPayment?.notes ?? "",
      reason: "",
      oldPayment: oldPayment ?? null,
      requestId: newUuid(),
    });
    setPaymentError(null);
    setPaymentReview(false);
  }

  function canonicalAvailable(editor: PaymentEditorState) {
    if (!model) return 0;
    if (editor.direction === "refund") {
      return editor.account === "store"
        ? model.financials.store_customer_credit
        : model.financials.delivery_customer_credit;
    }
    return editor.account === "store"
      ? model.financials.store_remaining
      : model.financials.delivery_remaining;
  }

  async function commitPayment() {
    if (!model || !paymentEditor || paymentPending) return;
    if (mode === "preview") {
      setPaymentError("المعاينة لا ترسل كتابات. سجّل الدخول إلى staging.");
      setPaymentReview(false);
      return;
    }
    setPaymentPending(true);
    setPaymentError(null);
    try {
      const input = {
        storeId: model.order.store_id,
        orderId: model.order.id,
        idempotencyKey: paymentEditor.requestId,
        direction: paymentEditor.direction,
        kind: paymentEditor.kind,
        amount: paymentEditor.amount,
        method: paymentEditor.method,
        account: paymentEditor.account,
        receivedAt: new Date(paymentEditor.receivedAt).toISOString(),
        notes: paymentEditor.notes,
      };
      const receipt = paymentEditor.mode === "replace" && paymentEditor.oldPayment
        ? await replaceOrderPayment(
            supabase,
            paymentEditor.oldPayment.payment_id,
            paymentEditor.reason,
            input,
          )
        : await registerOrderPayment(supabase, input);

      await Promise.all([reload(), onCommitted()]);
      setNotice({
        title: paymentEditor.mode === "replace" ? "تم إلغاء الدفعة واستبدالها" : "تم تسجيل الدفعة",
        reference: `Payment ${receipt.payment_id}`,
      });
      sound.success();
      setPaymentReview(false);
      setPaymentEditor(null);
    } catch (nextError) {
      sound.error();
      setPaymentError(nextError instanceof Error ? nextError.message : "تعذّر تنفيذ الدفعة.");
      setPaymentReview(false);
    } finally {
      setPaymentPending(false);
    }
  }

  async function commitVoid() {
    if (!voidPayment || voidPending || mode === "preview") return;
    setVoidPending(true);
    setVoidError(null);
    const requestId = newUuid();
    try {
      await voidOrderPayment(supabase, voidPayment.payment_id, voidReason, requestId);
      await Promise.all([reload(), onCommitted()]);
      setNotice({ title: "تم إلغاء الدفعة", reference: requestId });
      sound.success();
      setVoidPayment(null);
      setVoidReason("");
    } catch (nextError) {
      sound.error();
      setVoidError(nextError instanceof Error ? nextError.message : "تعذّر إلغاء الدفعة.");
    } finally {
      setVoidPending(false);
    }
  }

  return (
    <div className="detail-backdrop" role="presentation">
      <section className="order-detail-sheet" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <header className="detail-header">
          <div className="detail-title-block">
            <p className="eyebrow">تفاصيل الطلب</p>
            <div><h2 id="detail-title">{model?.order.order_number ?? order.order_number}</h2><span>v{model?.order.version ?? order.version}</span></div>
            <p>{model?.order.customer_name ?? order.customer_name ?? "عميل بلا اسم"}</p>
          </div>
          <div className="detail-header-actions">
            {smsHref && <a className="button button-secondary" href={smsHref}><MessageSquareText size={17} /> SMS</a>}
            <button className="button button-secondary detail-edit-button" type="button" onClick={() => onEdit(order)}><PencilLine size={17} /> تعديل</button>
            <button className="icon-button" type="button" onClick={onClose} aria-label="إغلاق التفاصيل"><X size={21} /></button>
          </div>
        </header>

        {notice && (
          <div className="detail-success" role="status">
            <CheckCircle2 size={20} />
            <div><strong>{notice.title}</strong><p><ReceiptText size={14} /> {notice.reference}</p></div>
            <button className="icon-button" type="button" onClick={() => setNotice(null)} aria-label="إغلاق"><X size={16} /></button>
          </div>
        )}

        {loading && !model ? (
          <div className="detail-loading"><LoaderCircle className="spin" size={26} /><p>جارٍ قراءة الطلب من قاعدة البيانات…</p></div>
        ) : error && !model ? (
          <div className="detail-error" role="alert"><AlertTriangle size={23} /><h3>تعذّر فتح الطلب</h3><p>{error}</p><button className="button button-secondary" type="button" onClick={() => void reload().catch(() => undefined)}><RefreshCw size={17} /> إعادة المحاولة</button></div>
        ) : model ? (
          <div className="detail-scroll">
            <div className="detail-status-row">
              <div><small>حالة الطلب</small><OrderStatusBadge status={model.order.order_status} /></div>
              <div><small>حالة الدفع</small><PaymentStatusBadge status={model.financials.payment_status} /></div>
              <button className="text-button" type="button" onClick={() => void reload().catch(() => undefined)} disabled={loading}><RefreshCw className={loading ? "spin" : ""} size={15} /> قراءة أحدث نسخة</button>
            </div>

            <section className="detail-financial-grid" aria-label="الحسابات المعتمدة للطلب">
              <article className="detail-finance store-sales"><Banknote size={18} /><span>مبيعات المتجر</span><strong>{money(model.financials.recognized_store_sales)} ₪</strong><small>{model.order.sales_status === "draft" ? `قيمة المسودة ${money(model.financials.quoted_store_total)} ₪` : "عند التأكيد"}</small></article>
              <article className="detail-finance collected"><HandCoins size={18} /><span>المحصّل للمتجر</span><strong>{money(model.financials.store_net_collected)} ₪</strong><small>دفعات مستلمة فعليًا</small></article>
              <article className="detail-finance remaining"><CircleDollarSign size={18} /><span>متبقي المتجر</span><strong>{money(model.financials.store_remaining)} ₪</strong><small>رصيد المبيعات المفتوح</small></article>
              <article className="detail-finance credit"><BadgeDollarSign size={18} /><span>الرصيد الدائن</span><strong>{money(model.financials.total_customer_credit)} ₪</strong><small>مبلغ قابل للرد</small></article>
              <article className="detail-finance delivery"><Truck size={18} /><span>دفتر الدلفري</span><strong>{money(model.financials.delivery_remaining)} ₪</strong><small>الأجرة {money(model.financials.delivery_fee)} ₪ · منفصلة</small></article>
            </section>

            <div className="detail-columns">
              <section className="detail-card customer-card">
                <header><div><UserRound size={18} /><h3>العميل والتسليم</h3></div></header>
                <dl className="detail-definition-list">
                  <div><dt>الاسم</dt><dd>{model.order.customer_name || "—"}</dd></div>
                  <div><dt>الجوال</dt><dd dir="ltr">{model.order.customer_phone || "—"}</dd></div>
                  <div><dt>موعد التسليم</dt><dd>{dateLabel(model.order.delivery_due_date)}</dd></div>
                  <div><dt>العنوان</dt><dd>{model.order.delivery_address || "استلام من المتجر"}</dd></div>
                </dl>
              </section>

              <section className="detail-card items-card">
                <header>
                  <div><PackageOpen size={18} /><h3>بنود الطلب</h3><span>{model.items.length}</span></div>
                  {model.order.sales_status === "draft" && model.order.confirmed_at === null && canWrite && (
                    <button className="button button-secondary" type="button" onClick={openItemsEditor}><FilePenLine size={16} /> تعديل البنود</button>
                  )}
                </header>
                <div className="detail-items-list">
                  {model.items.map((item) => (
                    <article key={item.id}>
                      <div><strong>{item.product_name}</strong><p>{item.description || "بلا وصف إضافي"}</p></div>
                      <dl><div><dt>الكمية</dt><dd>{money(item.quantity)}</dd></div><div><dt>سعر الوحدة</dt><dd>{money(item.unit_price)} ₪</dd></div><div><dt>الخصم</dt><dd>{money(item.line_discount)} ₪</dd></div><div><dt>إجمالي البند</dt><dd>{money(item.line_total)} ₪</dd></div></dl>
                    </article>
                  ))}
                </div>
                <p className="canonical-note"><LockKeyhole size={15} /> القيم والإجماليات مقروءة من RPC وViews المعتمدة.</p>
              </section>
            </div>

            <section className="detail-card payments-card">
              <header>
                <div><History size={18} /><h3>سجل الدفعات</h3><span>{model.payments.length}</span></div>
                <div className="payment-header-actions">
                  {canRegisterReceipt && (hasStoreRemaining || hasDeliveryRemaining) && (
                    <button className="button button-primary" type="button" onClick={() => openPaymentEditor("receipt", hasStoreRemaining ? "store" : "delivery")}><Plus size={17} /> تسجيل دفعة</button>
                  )}
                  {canManagePayments && (hasStoreCredit || hasDeliveryCredit) && (
                    <button className="button button-secondary" type="button" onClick={() => openPaymentEditor("refund", hasStoreCredit ? "store" : "delivery")}><RotateCcw size={16} /> رد رصيد</button>
                  )}
                </div>
              </header>

              {model.payments.length === 0 ? (
                <div className="payments-empty"><WalletCards size={25} /><strong>لا توجد دفعات مسجلة</strong><p>أي دفعة ناجحة ستظهر هنا بعد إعادة القراءة من قاعدة البيانات.</p></div>
              ) : (
                <div className="payments-list">
                  {model.payments.map((payment) => (
                    <article className={payment.status === "voided" ? "voided" : ""} key={payment.payment_id}>
                      <span className={`payment-direction ${payment.direction}`}><ArrowDownToLine size={16} /></span>
                      <div className="payment-main"><div><strong>{payment.direction === "refund" ? "رد للعميل" : paymentKindLabel(payment.payment_kind)}</strong><span>{paymentMethodLabel(payment.method)} · {dateLabel(payment.received_at, true)}</span></div><p>{payment.notes || "بلا ملاحظات"}</p><small dir="ltr">{payment.payment_id}</small></div>
                      <div className="payment-ledgers"><div><small>دفتر المتجر</small><strong>{money(payment.store_allocation)} ₪</strong></div><div className="delivery"><small>دفتر الدلفري</small><strong>{money(payment.delivery_allocation)} ₪</strong></div></div>
                      <div className="payment-total"><small>{payment.status === "voided" ? "ملغاة" : payment.direction === "refund" ? "مردود" : "مستلم"}</small><strong>{money(payment.amount)} ₪</strong></div>
                      {payment.status === "posted" && canManagePayments && (
                        <div className="payment-row-actions"><button type="button" onClick={() => openPaymentEditor(payment.direction, undefined, payment)}>تصحيح</button><button className="danger" type="button" onClick={() => { setVoidPayment(payment); setVoidReason(""); setVoidError(null); }}>إلغاء</button></div>
                      )}
                      {payment.status === "voided" && payment.void_reason && <p className="void-reason">سبب الإلغاء: {payment.void_reason}</p>}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {model && canRegisterReceipt && (hasStoreRemaining || hasDeliveryRemaining) && (
          <footer className="detail-sticky-actions">
            <div><small>المتبقي المعتمد</small><strong>{money(model.financials.total_remaining_display)} ₪</strong></div>
            <button className="button button-primary" type="button" onClick={() => openPaymentEditor("receipt", hasStoreRemaining ? "store" : "delivery")}><HandCoins size={18} /> تسجيل دفعة</button>
          </footer>
        )}
      </section>

      {itemsOpen && model && (
        <div className="nested-dialog-backdrop">
          <section className="nested-dialog item-editor" role="dialog" aria-modal="true" aria-labelledby="items-title">
            <header><div><p className="eyebrow">Draft فقط</p><h3 id="items-title">استبدال بنود {model.order.order_number}</h3><p>الحفظ ذري، ويُرفض إذا تأكد الطلب أو تغيّرت نسخته.</p></div><button className="icon-button" type="button" onClick={() => !itemsPending && setItemsOpen(false)} aria-label="إغلاق"><X size={20} /></button></header>
            {itemsError && <div className="inline-alert inline-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>لم تُحفظ البنود</strong><p>{itemsError}</p><small>بقيت المدخلات كما هي.</small></div></div>}
            <div className="editor-scroll">
              {draftItems.map((item, index) => (
                <article className="draft-item-editor" key={item.id}>
                  <header><strong>البند {index + 1}</strong>{draftItems.length > 1 && <button className="text-button text-danger" type="button" onClick={() => setDraftItems((current) => current.filter((entry) => entry.id !== item.id))}><Trash2 size={15} /> حذف</button>}</header>
                  <div className="form-grid form-grid-item">
                    <label className="item-name-field"><span>اسم المنتج</span><input value={item.product_name} onChange={(event) => patchDraftItem(item.id, "product_name", event.target.value)} /></label>
                    <label><span>الكمية</span><input type="number" inputMode="decimal" min="0.001" step="0.001" value={item.quantity} onChange={(event) => patchDraftItem(item.id, "quantity", event.target.value)} /></label>
                    <label><span>سعر الوحدة</span><input type="number" inputMode="decimal" min="0" step="0.01" value={item.unit_price} onChange={(event) => patchDraftItem(item.id, "unit_price", event.target.value)} /></label>
                    <label><span>خصم البند</span><input type="number" inputMode="decimal" min="0" step="0.01" value={item.line_discount} onChange={(event) => patchDraftItem(item.id, "line_discount", event.target.value)} /></label>
                    <label className="item-description-field"><span>الوصف</span><input value={item.description} onChange={(event) => patchDraftItem(item.id, "description", event.target.value)} /></label>
                  </div>
                </article>
              ))}
              <button className="button button-ghost" type="button" onClick={() => setDraftItems((current) => [...current, makeDraftItem()])}><Plus size={17} /> إضافة بند</button>
            </div>
            <footer><div><LockKeyhole size={15} /><span>النسخة المتوقعة v{model.order.version}</span></div><button className="button button-secondary" type="button" onClick={() => setItemsOpen(false)} disabled={itemsPending}>إلغاء</button><button className="button button-primary" type="button" disabled={itemsPending || draftItems.length === 0 || draftItems.some((item) => !item.product_name.trim())} onClick={() => setItemsReview(true)}><ShieldCheck size={17} /> مراجعة الحفظ</button></footer>
          </section>
        </div>
      )}

      {itemsReview && model && (
        <div className="review-backdrop nested-review"><div className="review-card" role="alertdialog" aria-modal="true"><span className="review-icon"><ShieldCheck size={24} /></span><p className="eyebrow">مراجعة عملية حساسة</p><h3>استبدال جميع بنود المسودة؟</h3><p>ستُستبدل البنود الحالية داخل معاملة واحدة. لا تعرض الواجهة إجماليًا تقديريًا؛ ستقرأ القيمة المعتمدة بعد نجاح RPC.</p><dl className="review-list"><div><dt>عدد البنود الجديدة</dt><dd>{draftItems.length}</dd></div><div><dt>نسخة الطلب</dt><dd>v{model.order.version}</dd></div><div><dt>رقم العملية</dt><dd dir="ltr">{itemsRequestId}</dd></div></dl><div className="review-actions"><button className="button button-secondary" type="button" onClick={() => setItemsReview(false)} disabled={itemsPending}>العودة</button><button className="button button-primary" type="button" onClick={() => void commitItems()} disabled={itemsPending}>{itemsPending ? <LoaderCircle className="spin" size={18} /> : <ShieldCheck size={18} />}{itemsPending ? "جارٍ التنفيذ…" : "تنفيذ الاستبدال"}</button></div></div></div>
      )}

      {paymentEditor && model && (
        <div className="nested-dialog-backdrop">
          <section className="nested-dialog payment-editor" role="dialog" aria-modal="true" aria-labelledby="payment-title">
            <header><div><p className="eyebrow">{paymentEditor.mode === "replace" ? "Void + Replacement" : paymentEditor.direction === "refund" ? "رد رصيد" : "دفعة جديدة"}</p><h3 id="payment-title">{paymentEditor.mode === "replace" ? "تصحيح دفعة منشورة" : paymentEditor.direction === "refund" ? "رد مبلغ للعميل" : "تسجيل مبلغ مستلم"}</h3><p>دفتر المتجر والدلفري منفصلان، ويعيد النظام القراءة بعد النجاح.</p></div><button className="icon-button" type="button" onClick={() => !paymentPending && setPaymentEditor(null)} aria-label="إغلاق"><X size={20} /></button></header>
            {paymentError && <div className="inline-alert inline-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>لم تُنفّذ العملية</strong><p>{paymentError}</p><small>بقيت المدخلات كما هي.</small></div></div>}
            <form className="payment-form" onSubmit={(event) => { event.preventDefault(); setPaymentReview(true); }}>
              <fieldset><legend>الدفتر المستهدف</legend><div className="ledger-picker"><button className={paymentEditor.account === "store" ? "active" : ""} type="button" onClick={() => setPaymentEditor((current) => current ? { ...current, account: "store", kind: current.direction === "refund" ? "refund" : "partial" } : current)} disabled={paymentEditor.direction === "receipt" ? !hasStoreRemaining : !hasStoreCredit}><Banknote size={18} /><span><strong>مبيعات المتجر</strong><small>{paymentEditor.direction === "refund" ? "الرصيد الدائن" : "المتبقي"}: {money(paymentEditor.direction === "refund" ? model.financials.store_customer_credit : model.financials.store_remaining)} ₪</small></span></button><button className={paymentEditor.account === "delivery" ? "active delivery" : "delivery"} type="button" onClick={() => setPaymentEditor((current) => current ? { ...current, account: "delivery", kind: current.direction === "refund" ? "refund" : "delivery_fee" } : current)} disabled={paymentEditor.direction === "receipt" ? !hasDeliveryRemaining : !hasDeliveryCredit}><Truck size={18} /><span><strong>دفتر الدلفري</strong><small>{paymentEditor.direction === "refund" ? "الرصيد الدائن" : "المتبقي"}: {money(paymentEditor.direction === "refund" ? model.financials.delivery_customer_credit : model.financials.delivery_remaining)} ₪</small></span></button></div></fieldset>
              <div className="form-grid form-grid-2">
                <label><span>نوع الدفعة</span><select value={paymentEditor.kind} onChange={(event) => setPaymentEditor((current) => current ? { ...current, kind: event.target.value as PaymentKind } : current)} disabled={paymentEditor.direction === "refund" || paymentEditor.account === "delivery"}>{paymentEditor.direction === "refund" ? <option value="refund">رد مبلغ</option> : paymentEditor.account === "delivery" ? <option value="delivery_fee">أجرة دلفري</option> : <><option value="deposit">عربون</option><option value="partial">دفعة جزئية</option><option value="balance">استلام المتبقي</option><option value="full">دفع كامل</option></>}</select></label>
                <label><span>طريقة الدفع</span><select value={paymentEditor.method} onChange={(event) => setPaymentEditor((current) => current ? { ...current, method: event.target.value as PaymentMethod } : current)}><option value="cash">نقدي</option><option value="bank_transfer">حوالة بنكية</option><option value="card">بطاقة</option><option value="wallet">محفظة</option><option value="other">أخرى</option></select></label>
                <label><span>{paymentEditor.direction === "refund" ? "المبلغ المراد رده" : "المبلغ المستلم"}</span><div className="money-input"><input required type="number" inputMode="decimal" min="0.01" step="0.01" value={paymentEditor.amount} onChange={(event) => setPaymentEditor((current) => current ? { ...current, amount: event.target.value } : current)} /><b>₪</b></div><button className="use-balance" type="button" onClick={() => setPaymentEditor((current) => current ? { ...current, amount: String(canonicalAvailable(current)) } : current)}>استخدام كامل الرصيد المعتمد</button></label>
                <label><span>التاريخ والوقت</span><input required type="datetime-local" value={paymentEditor.receivedAt} onChange={(event) => setPaymentEditor((current) => current ? { ...current, receivedAt: event.target.value } : current)} /></label>
                <label className="full-field"><span>ملاحظات</span><textarea rows={2} value={paymentEditor.notes} onChange={(event) => setPaymentEditor((current) => current ? { ...current, notes: event.target.value } : current)} placeholder="رقم الحوالة أو ملاحظة الإيصال" /></label>
                {paymentEditor.mode === "replace" && <label className="full-field"><span>سبب إلغاء الدفعة القديمة <b>*</b></span><textarea required rows={2} value={paymentEditor.reason} onChange={(event) => setPaymentEditor((current) => current ? { ...current, reason: event.target.value } : current)} placeholder="سبب واضح يظهر في سجل العمليات" /></label>}
              </div>
              <div className="payment-separation-note"><ShieldCheck size={17} /><span>العملية تُسجّل في دفتر واحد فقط. قاعدة البيانات تتحقق من المبلغ والرصيد.</span></div>
              <footer><button className="button button-secondary" type="button" onClick={() => setPaymentEditor(null)} disabled={paymentPending}>إلغاء</button><button className="button button-primary" type="submit" disabled={paymentPending || !paymentEditor.amount || (paymentEditor.mode === "replace" && !paymentEditor.reason.trim())}><ShieldCheck size={17} /> مراجعة العملية</button></footer>
            </form>
          </section>
        </div>
      )}

      {paymentReview && paymentEditor && model && (
        <div className="review-backdrop nested-review"><div className="review-card" role="alertdialog" aria-modal="true"><span className="review-icon"><ShieldCheck size={24} /></span><p className="eyebrow">مراجعة مالية</p><h3>{paymentEditor.mode === "replace" ? "إلغاء الدفعة واستبدالها؟" : paymentEditor.direction === "refund" ? "تأكيد رد المبلغ؟" : "تأكيد تسجيل الدفعة؟"}</h3><p>سيُنفذ الطلب عبر RPC واحد. لن تظهر رسالة نجاح قبل إعادة قراءة الأرصدة من قاعدة البيانات.</p><dl className="review-list"><div><dt>الدفتر</dt><dd>{paymentEditor.account === "store" ? "مبيعات المتجر" : "الدلفري"}</dd></div><div><dt>العملية</dt><dd>{paymentEditor.direction === "refund" ? "رد" : paymentKindLabel(paymentEditor.kind)}</dd></div><div><dt>المبلغ</dt><dd>{money(paymentEditor.amount)} ₪</dd></div><div><dt>الرصيد الحالي من View</dt><dd>{money(canonicalAvailable(paymentEditor))} ₪</dd></div><div><dt>رقم العملية</dt><dd dir="ltr">{paymentEditor.requestId}</dd></div></dl><div className="review-actions"><button className="button button-secondary" type="button" onClick={() => setPaymentReview(false)} disabled={paymentPending}>العودة</button><button className="button button-primary" type="button" onClick={() => void commitPayment()} disabled={paymentPending}>{paymentPending ? <LoaderCircle className="spin" size={18} /> : <ShieldCheck size={18} />}{paymentPending ? "جارٍ التنفيذ…" : "تنفيذ العملية"}</button></div></div></div>
      )}

      {voidPayment && (
        <div className="review-backdrop nested-review"><div className="review-card" role="alertdialog" aria-modal="true"><span className="review-icon danger"><AlertTriangle size={24} /></span><p className="eyebrow">عملية مالية حساسة</p><h3>إلغاء الدفعة المنشورة؟</h3><p>لن تُحذف الدفعة. ستتحول إلى Voided وتبقى في السجل، ثم تُعاد قراءة الأرصدة.</p>{voidError && <div className="inline-alert inline-alert-error"><AlertTriangle size={17} /><div><strong>لم تُلغَ الدفعة</strong><p>{voidError}</p></div></div>}<label className="review-reason"><span>سبب الإلغاء <b>*</b></span><textarea rows={3} value={voidReason} onChange={(event) => setVoidReason(event.target.value)} placeholder="مثال: أُدخل المبلغ مرتين" /></label><div className="review-actions"><button className="button button-secondary" type="button" onClick={() => setVoidPayment(null)} disabled={voidPending}>العودة</button><button className="button button-danger" type="button" onClick={() => mode === "preview" ? setVoidError("المعاينة لا ترسل كتابات. سجّل الدخول إلى staging.") : void commitVoid()} disabled={voidPending || !voidReason.trim()}>{voidPending ? <LoaderCircle className="spin" size={18} /> : <Trash2 size={18} />}{voidPending ? "جارٍ الإلغاء…" : "إلغاء الدفعة"}</button></div></div></div>
      )}
    </div>
  );
}
