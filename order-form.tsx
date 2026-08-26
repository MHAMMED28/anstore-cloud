"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  CircleDollarSign,
  FileClock,
  LoaderCircle,
  LockKeyhole,
  PackagePlus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import type {
  OrderFormValues,
  OrderItemDraft,
  OrderWorkspaceRow,
  WorkspaceMode,
} from "@/lib/types";
import { newUuid } from "@/lib/uuid";

function makeItem(): OrderItemDraft {
  return {
    id: newUuid(),
    product_name: "",
    description: "",
    quantity: "1",
    unit_price: "",
    line_discount: "0",
  };
}

function initialValues(order: OrderWorkspaceRow | null): OrderFormValues {
  return {
    customer_name: order?.customer_name ?? "",
    customer_phone: order?.customer_phone ?? "",
    delivery_address: order?.delivery_address ?? "",
    delivery_due_date: order?.delivery_due_date ?? "",
    delivery_time_from: order?.delivery_time_from?.slice(0, 5) ?? "",
    delivery_time_to: order?.delivery_time_to?.slice(0, 5) ?? "",
    details: order?.details ?? "",
    design_notes: order?.design_notes ?? "",
    internal_notes: order?.internal_notes ?? "",
    order_discount: String(order?.order_discount ?? 0),
    delivery_included: order?.delivery_included ?? false,
    delivery_fee: String(order?.delivery_fee ?? 0),
    delivery_collection_mode:
      order?.delivery_collection_mode ?? "customer_via_store",
    items: order ? [] : [makeItem()],
  };
}

export function OrderForm({
  open,
  mode,
  order,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: WorkspaceMode;
  order: OrderWorkspaceRow | null;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (values: OrderFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<OrderFormValues>(() => initialValues(order));
  const [reviewOpen, setReviewOpen] = useState(false);
  const [validation, setValidation] = useState<string | null>(null);

  const isConfirmedEdit = order?.sales_status === "confirmed";
  const title = order ? `تعديل ${order.order_number}` : "إنشاء طلب جديد";
  const canSubmit = useMemo(() => {
    if (!values.customer_name.trim() || !values.customer_phone.trim()) return false;
    if (!order && values.items.some((item) => !item.product_name.trim())) return false;
    return true;
  }, [order, values]);

  if (!open) return null;

  function patchValue<K extends keyof OrderFormValues>(
    key: K,
    value: OrderFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function patchItem(id: string, key: keyof OrderItemDraft, value: string) {
    setValues((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, [key]: value } : item,
      ),
    }));
  }

  function requestSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "preview") {
      setValidation("وضع المعاينة لا يرسل كتابات. سجّل الدخول إلى staging لتنفيذ RPC حقيقي.");
      return;
    }
    if (!canSubmit) {
      setValidation("أكمل اسم العميل ورقم الجوال وبنود الطلب المطلوبة.");
      return;
    }
    setValidation(null);
    if (isConfirmedEdit) {
      setReviewOpen(true);
      return;
    }
    void onSubmit(values);
  }

  return (
    <div className="sheet-backdrop" role="presentation">
      <section
        aria-labelledby="order-form-title"
        aria-modal="true"
        className="order-sheet"
        role="dialog"
      >
        <header className="sheet-header">
          <div>
            <p className="eyebrow">الطلبات / {order ? "تعديل" : "جديد"}</p>
            <h2 id="order-form-title">{title}</h2>
            <p>الحفظ يتم عبر RPC، ولا تظهر نتيجة ناجحة قبل التزام قاعدة البيانات.</p>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="إغلاق">
            <X size={21} />
          </button>
        </header>

        <form className="order-form" onSubmit={requestSubmit}>
          {(error || validation) && (
            <div className="inline-alert inline-alert-error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>لم يُحفظ الطلب</strong>
                <p>{error ?? validation}</p>
                <small>بقيت جميع المدخلات كما هي.</small>
              </div>
            </div>
          )}

          {mode === "preview" && (
            <div className="inline-alert inline-alert-preview" role="status">
              <FileClock size={18} aria-hidden="true" />
              <div>
                <strong>وضع مراجعة الواجهة</strong>
                <p>يمكنك تجربة الحقول والجوال، لكن الكتابة متوقفة حتى تسجيل الدخول إلى staging.</p>
              </div>
            </div>
          )}

          <fieldset className="form-section">
            <legend><UserRound size={18} /> بيانات العميل</legend>
            <div className="form-grid form-grid-2">
              <label>
                <span>اسم العميل <b aria-hidden="true">*</b></span>
                <input
                  autoFocus
                  value={values.customer_name}
                  onChange={(event) => patchValue("customer_name", event.target.value)}
                  placeholder="الاسم الكامل"
                  autoComplete="name"
                />
              </label>
              <label>
                <span>رقم الجوال الأساسي <b aria-hidden="true">*</b></span>
                <input
                  dir="ltr"
                  inputMode="tel"
                  value={values.customer_phone}
                  onChange={(event) => patchValue("customer_phone", event.target.value)}
                  placeholder="0599 000 000"
                  autoComplete="tel"
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend><PackagePlus size={18} /> بنود الطلب</legend>
            {order ? (
              <div className="locked-items">
                <LockKeyhole size={19} aria-hidden="true" />
                <div>
                  <strong>{order.active_item_count} بنود محفوظة</strong>
                  <p>
                    {order.sales_status === "draft"
                      ? "تُعدّل بنود المسودة من شاشة تفاصيل الطلب عبر RPC الاستبدال الذري المعتمد."
                      : "بنود الطلب المؤكد غير قابلة للتعديل؛ أي تصحيح لاحق يحتاج مسار تعديل محاسبي مستقل."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="items-stack">
                {values.items.map((item, index) => (
                  <div className="item-card" key={item.id}>
                    <div className="item-card-header">
                      <strong>البند {index + 1}</strong>
                      {values.items.length > 1 && (
                        <button
                          className="text-button text-danger"
                          type="button"
                          onClick={() => patchValue(
                            "items",
                            values.items.filter((current) => current.id !== item.id),
                          )}
                        >
                          <Trash2 size={15} /> إزالة
                        </button>
                      )}
                    </div>
                    <div className="form-grid form-grid-item">
                      <label className="item-name-field">
                        <span>اسم المنتج <b aria-hidden="true">*</b></span>
                        <input
                          value={item.product_name}
                          onChange={(event) => patchItem(item.id, "product_name", event.target.value)}
                          placeholder="مثال: توزيعات تخرج"
                        />
                      </label>
                      <label>
                        <span>الكمية</span>
                        <input
                          inputMode="decimal"
                          min="0.01"
                          step="0.01"
                          type="number"
                          value={item.quantity}
                          onChange={(event) => patchItem(item.id, "quantity", event.target.value)}
                        />
                      </label>
                      <label>
                        <span>سعر الوحدة</span>
                        <input
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          type="number"
                          value={item.unit_price}
                          onChange={(event) => patchItem(item.id, "unit_price", event.target.value)}
                          placeholder="0"
                        />
                      </label>
                      <label>
                        <span>خصم البند</span>
                        <input
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          type="number"
                          value={item.line_discount}
                          onChange={(event) => patchItem(item.id, "line_discount", event.target.value)}
                        />
                      </label>
                      <label className="item-description-field">
                        <span>وصف البند</span>
                        <input
                          value={item.description}
                          onChange={(event) => patchItem(item.id, "description", event.target.value)}
                          placeholder="الخامة، اللون أو التغليف"
                        />
                      </label>
                    </div>
                </div>
                ))}
                <button
                  className="button button-ghost add-item-button"
                  type="button"
                  onClick={() => patchValue("items", [...values.items, makeItem()])}
                >
                  <Plus size={17} /> إضافة بند آخر
                </button>
              </div>
            )}
            <div className="accounting-source-note">
              <CircleDollarSign size={17} aria-hidden="true" />
              <span>لا تحسب الواجهة الإجمالي. ستظهر القيم من <code>v_order_financials</code> بعد الحفظ.</span>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend><Truck size={18} /> التسليم والدلفري</legend>
            <div className="segmented-control" role="radiogroup" aria-label="هل الطلب شامل التوصيل؟">
              <button
                type="button"
                className={!values.delivery_included ? "active" : ""}
                aria-pressed={!values.delivery_included}
                disabled={isConfirmedEdit}
                onClick={() => patchValue("delivery_included", false)}
              >
                غير شامل التوصيل
              </button>
              <button
                type="button"
                className={values.delivery_included ? "active" : ""}
                aria-pressed={values.delivery_included}
                disabled={isConfirmedEdit}
                onClick={() => patchValue("delivery_included", true)}
              >
                شامل التوصيل
              </button>
            </div>

            <div className="form-grid form-grid-2">
              <label className="full-field">
                <span>عنوان التسليم</span>
                <input
                  value={values.delivery_address}
                  onChange={(event) => patchValue("delivery_address", event.target.value)}
                  placeholder="المدينة، الحي، علامة مميزة"
                />
              </label>
              <label>
                <span>تاريخ التسليم</span>
                <input
                  type="date"
                  value={values.delivery_due_date}
                  onChange={(event) => patchValue("delivery_due_date", event.target.value)}
                />
              </label>
              <div className="time-pair">
                <label>
                  <span>من</span>
                  <input
                    type="time"
                    value={values.delivery_time_from}
                    onChange={(event) => patchValue("delivery_time_from", event.target.value)}
                  />
                </label>
                <label>
                  <span>إلى</span>
                  <input
                    type="time"
                    value={values.delivery_time_to}
                    onChange={(event) => patchValue("delivery_time_to", event.target.value)}
                  />
                </label>
              </div>
            </div>

            {values.delivery_included && (
              <div className="delivery-fee-box">
                <label>
                  <span>أجرة التوصيل المستقلة</span>
                  <div className="money-input">
                    <input
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      type="number"
                      value={values.delivery_fee}
                      disabled={isConfirmedEdit}
                      onChange={(event) => patchValue("delivery_fee", event.target.value)}
                    />
                    <b>₪</b>
                  </div>
                </label>
                <label>
                  <span>طريقة تحصيل أجرة التوصيل</span>
                  <select
                    value={values.delivery_collection_mode}
                    disabled={isConfirmedEdit}
                    onChange={(event) => patchValue(
                      "delivery_collection_mode",
                      event.target.value as OrderFormValues["delivery_collection_mode"],
                    )}
                  >
                    <option value="customer_via_store">يحصّلها المتجر من العميل</option>
                    <option value="customer_direct">يدفعها العميل مباشرة للدلفري</option>
                  </select>
                </label>
                <p>
                  <ShieldCheck size={16} /> هذه القيمة لا تدخل مبيعات المتجر، وتبقى في دفتر الدلفري.
                </p>
              </div>
            )}
          </fieldset>

          <fieldset className="form-section">
            <legend><FileClock size={18} /> التفاصيل والملاحظات</legend>
            <div className="form-grid form-grid-2">
              <label className="full-field">
                <span>تفاصيل الطلب</span>
                <textarea
                  rows={3}
                  value={values.details}
                  onChange={(event) => patchValue("details", event.target.value)}
                  placeholder="وصف مختصر لما يريده العميل"
                />
              </label>
              <label>
                <span>ملاحظات التصميم</span>
                <textarea
                  rows={3}
                  value={values.design_notes}
                  onChange={(event) => patchValue("design_notes", event.target.value)}
                  placeholder="ألوان، خطوط، أسماء..."
                />
              </label>
              <label>
                <span>ملاحظات داخلية</span>
                <textarea
                  rows={3}
                  value={values.internal_notes}
                  onChange={(event) => patchValue("internal_notes", event.target.value)}
                  placeholder="لا تظهر للعميل"
                />
              </label>
              <label>
                <span>خصم الطلب</span>
                <div className="money-input">
                  <input
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    type="number"
                    value={values.order_discount}
                    disabled={isConfirmedEdit}
                    onChange={(event) => patchValue("order_discount", event.target.value)}
                  />
                  <b>₪</b>
                </div>
              </label>
            </div>
          </fieldset>

          <footer className="sheet-footer">
            <div className="commit-note">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>لن تُعرض رسالة نجاح قبل استجابة RPC وإعادة القراءة.</span>
            </div>
            <div className="sheet-actions">
              <button className="button button-secondary" onClick={onClose} type="button" disabled={pending}>
                إلغاء
              </button>
              <button className="button button-primary" disabled={pending || !canSubmit} type="submit">
                {pending ? <LoaderCircle className="spin" size={18} /> : <ChevronLeft size={18} />}
                {pending ? "جارٍ الحفظ..." : order ? "حفظ التعديل" : "إنشاء الطلب"}
              </button>
            </div>
          </footer>
        </form>

        {reviewOpen && (
          <div className="review-backdrop">
            <div className="review-card" role="alertdialog" aria-modal="true" aria-labelledby="review-title">
              <span className="review-icon"><ShieldCheck size={24} /></span>
              <p className="eyebrow">مراجعة عملية حساسة</p>
              <h3 id="review-title">تعديل طلب مؤكد</h3>
              <p>
                سيُرسل التعديل مع رقم النسخة <b>v{order?.version}</b>. إذا كانت هناك نسخة أحدث،
                سترفض قاعدة البيانات العملية وتحافظ الواجهة على مدخلاتك.
              </p>
              <dl className="review-list">
                <div><dt>الطلب</dt><dd>{order?.order_number}</dd></div>
                <div><dt>موعد التسليم</dt><dd>{values.delivery_due_date || "غير محدد"}</dd></div>
                <div><dt>أجرة الدلفري</dt><dd>{values.delivery_included ? `${values.delivery_fee || 0} ₪` : "غير شامل"}</dd></div>
              </dl>
              <div className="review-actions">
                <button className="button button-secondary" type="button" onClick={() => setReviewOpen(false)} disabled={pending}>
                  العودة للمراجعة
                </button>
                <button
                  className="button button-primary"
                  type="button"
                  disabled={pending}
                  onClick={() => void onSubmit(values).finally(() => setReviewOpen(false))}
                >
                  {pending ? <LoaderCircle className="spin" size={18} /> : <ShieldCheck size={18} />}
                  تأكيد التعديل
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
