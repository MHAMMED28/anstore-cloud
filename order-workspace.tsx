"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  CircleHelp,
  ClipboardList,
  Filter,
  FlaskConical,
  Menu,
  MoreHorizontal,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
  Store,
  Truck,
  UsersRound,
  X,
} from "lucide-react";
import { FinancialStrip } from "@/components/financial-strip";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  orderStatusOptions,
  paymentStatusOptions,
} from "@/components/ui/status-badge";
import { LoadingRows, SystemState } from "@/components/ui/system-state";
import type {
  OrderStatus,
  OrderWorkspaceRow,
  PaymentStatus,
  ReportSummary,
  WorkspaceMode,
  WorkspaceStateOverride,
} from "@/lib/types";

type DueFilter = "all" | "today" | "upcoming" | "overdue" | "unscheduled";

function money(value: string | number) {
  return new Intl.NumberFormat("ar-PS", { maximumFractionDigits: 2 }).format(Number(value));
}

function dateLabel(value: string | null) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-PS", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function normalized(value: string | null) {
  return (value ?? "").toLocaleLowerCase("ar").replace(/[\s\-()]/g, "");
}

function todayIso() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Hebron",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function OrderWorkspace({
  mode,
  storeName,
  memberRole,
  orders,
  summary,
  loading,
  loadError,
  onReload,
  onCreate,
  onEdit,
  onOpenDetails,
  onExitPreview,
  onLogout,
}: {
  mode: WorkspaceMode;
  storeName: string;
  memberRole: string;
  orders: OrderWorkspaceRow[];
  summary: ReportSummary;
  loading: boolean;
  loadError: string | null;
  onReload: () => void;
  onCreate: () => void;
  onEdit: (order: OrderWorkspaceRow) => void;
  onOpenDetails: (order: OrderWorkspaceRow) => void;
  onExitPreview: () => void;
  onLogout: () => void;
}) {
  const [query, setQuery] = useState("");
  const [orderStatus, setOrderStatus] = useState<OrderStatus | "all">("all");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "all">("all");
  const [dueFilter, setDueFilter] = useState<DueFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stateLabOpen, setStateLabOpen] = useState(false);
  const [stateOverride, setStateOverride] = useState<WorkspaceStateOverride>("none");

  const filtered = useMemo(() => {
    const needle = normalized(query);
    const today = todayIso();
    return orders.filter((order) => {
      const matchesQuery =
        !needle ||
        normalized(order.order_number).includes(needle) ||
        normalized(order.customer_name).includes(needle) ||
        normalized(order.customer_phone).includes(needle);
      const matchesOrderStatus = orderStatus === "all" || order.order_status === orderStatus;
      const matchesPaymentStatus = paymentStatus === "all" || order.payment_status === paymentStatus;
      const matchesDue =
        dueFilter === "all" ||
        (dueFilter === "today" && order.delivery_due_date === today) ||
        (dueFilter === "upcoming" && Boolean(order.delivery_due_date && order.delivery_due_date > today)) ||
        (dueFilter === "overdue" &&
          Boolean(order.delivery_due_date && order.delivery_due_date < today) &&
          !["delivered", "cancelled"].includes(order.order_status)) ||
        (dueFilter === "unscheduled" && !order.delivery_due_date);
      return matchesQuery && matchesOrderStatus && matchesPaymentStatus && matchesDue;
    });
  }, [orders, query, orderStatus, paymentStatus, dueFilter]);

  const activeFilters = [
    orderStatus !== "all"
      ? {
          key: "order",
          label: `حالة الطلب: ${orderStatusOptions.find((item) => item.value === orderStatus)?.label}`,
          clear: () => setOrderStatus("all"),
        }
      : null,
    paymentStatus !== "all"
      ? {
          key: "payment",
          label: `حالة الدفع: ${paymentStatusOptions.find((item) => item.value === paymentStatus)?.label}`,
          clear: () => setPaymentStatus("all"),
        }
      : null,
    dueFilter !== "all"
      ? {
          key: "due",
          label: `التسليم: ${{ today: "اليوم", upcoming: "قادم", overdue: "متأخر", unscheduled: "بلا موعد" }[dueFilter]}`,
          clear: () => setDueFilter("all"),
        }
      : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  const visibleState: WorkspaceStateOverride = stateOverride !== "none"
    ? stateOverride
    : loading
      ? "loading"
      : loadError
        ? "error"
        : filtered.length === 0
          ? "empty"
          : "none";

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <div className="brand-lockup">
          <span className="brand-mark">آن</span>
          <div><strong>متجر آن</strong><small>AN Store</small></div>
        </div>
        <nav aria-label="التنقل الرئيسي">
          <a className="nav-item active" href="#orders"><ClipboardList size={19} /> الطلبات</a>
          <button className="nav-item coming" type="button"><Store size={19} /> لوحة التحكم <small>لاحقًا</small></button>
          <button className="nav-item coming" type="button"><Truck size={19} /> دلفري اليوم <small>لاحقًا</small></button>
          <button className="nav-item coming" type="button"><CalendarDays size={19} /> التقارير <small>لاحقًا</small></button>
          <button className="nav-item coming" type="button"><UsersRound size={19} /> العملاء <small>لاحقًا</small></button>
        </nav>
        <div className="sidebar-spacer" />
        <button className="nav-item coming" type="button"><Settings2 size={19} /> الإعدادات <small>لاحقًا</small></button>
        <div className="sidebar-user">
          <span className="avatar">م</span>
          <div><strong>مسؤول المتجر</strong><small>{memberRole}</small></div>
          <MoreHorizontal size={18} />
        </div>
      </aside>

      <main className="workspace" id="orders">
        <div className="staging-banner">
          <span><FlaskConical size={15} /> بيئة Staging فقط</span>
          <b>{mode === "preview" ? "معاينة بلا كتابات" : "متصل بقاعدة staging"}</b>
          <span>الإنتاج غير متصل بهذه الواجهة</span>
        </div>

        <header className="topbar">
          <div className="mobile-brand">
            <button className="icon-button" type="button" aria-label="فتح القائمة"><Menu size={21} /></button>
            <span className="brand-mark small">آن</span>
          </div>
          <div className="store-switcher">
            <span className="store-dot" />
            <div><small>مساحة العمل</small><strong>{storeName}</strong></div>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" type="button" aria-label="الإشعارات"><Bell size={20} /></button>
            <button className="button button-quiet" type="button" onClick={mode === "preview" ? onExitPreview : onLogout}>
              {mode === "preview" ? "تسجيل الدخول" : "تسجيل الخروج"}
            </button>
          </div>
        </header>

        <div className="workspace-content">
          <header className="page-heading">
            <div>
              <p className="eyebrow">مساحة العمليات</p>
              <h1>الطلبات</h1>
              <p>بحث وتصفية وإنشاء وتعديل الطلبات، مع فصل الحالة التشغيلية عن حالة الدفع.</p>
            </div>
            <button className="button button-primary desktop-create" type="button" onClick={onCreate}>
              <Plus size={19} /> طلب جديد
            </button>
          </header>

          <FinancialStrip summary={summary} />

          <section className="orders-panel">
            <div className="orders-toolbar">
              <label className="search-field">
                <Search size={19} aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="رقم الطلب، اسم العميل أو رقم الجوال"
                  aria-label="البحث في الطلبات"
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث"><X size={17} /></button>
                )}
              </label>

              <button
                className={`button button-secondary filter-trigger ${activeFilters.length ? "has-filters" : ""}`}
                type="button"
                onClick={() => setFiltersOpen(true)}
              >
                <Filter size={17} /> الفلاتر
                {activeFilters.length > 0 && <b>{activeFilters.length}</b>}
              </button>

              <div className="desktop-filters">
                <label>
                  <span className="sr-only">حالة الطلب</span>
                  <select value={orderStatus} onChange={(event) => setOrderStatus(event.target.value as OrderStatus | "all")}>
                    <option value="all">كل حالات الطلب</option>
                    {orderStatusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
                <label>
                  <span className="sr-only">حالة الدفع</span>
                  <select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as PaymentStatus | "all")}>
                    <option value="all">كل حالات الدفع</option>
                    {paymentStatusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
                <label>
                  <span className="sr-only">موعد التسليم</span>
                  <select value={dueFilter} onChange={(event) => setDueFilter(event.target.value as DueFilter)}>
                    <option value="all">كل مواعيد التسليم</option>
                    <option value="today">تسليم اليوم</option>
                    <option value="upcoming">طلبات قادمة</option>
                    <option value="overdue">طلبات متأخرة</option>
                    <option value="unscheduled">بلا موعد</option>
                  </select>
                </label>
              </div>

              <button className="icon-button refresh-button" type="button" onClick={onReload} aria-label="إعادة قراءة البيانات من قاعدة البيانات">
                <RefreshCw size={18} />
              </button>

              <div className="state-lab-wrap">
                <button className="icon-button" type="button" onClick={() => setStateLabOpen((open) => !open)} aria-label="اختبار حالات الواجهة">
                  <FlaskConical size={18} />
                </button>
                {stateLabOpen && (
                  <div className="state-lab-menu">
                    <strong>مختبر حالات Staging</strong>
                    <p>يغيّر العرض فقط ولا يكتب أي بيانات.</p>
                    {[
                      ["none", "الحالة الفعلية"],
                      ["loading", "Loading"],
                      ["error", "خطأ"],
                      ["conflict", "تعارض نسخة"],
                      ["empty", "لا توجد بيانات"],
                      ["forbidden", "لا توجد صلاحية"],
                    ].map(([value, label]) => (
                      <button
                        className={stateOverride === value ? "active" : ""}
                        key={value}
                        type="button"
                        onClick={() => { setStateOverride(value as WorkspaceStateOverride); setStateLabOpen(false); }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {activeFilters.length > 0 && (
              <div className="active-filters" aria-label="الفلاتر المفعلة">
                <span>مفعّل:</span>
                {activeFilters.map((filter) => (
                  <button key={filter.key} type="button" onClick={filter.clear}>
                    {filter.label}<X size={14} />
                  </button>
                ))}
                <button className="clear-all" type="button" onClick={() => {
                  setOrderStatus("all"); setPaymentStatus("all"); setDueFilter("all");
                }}>إزالة الكل</button>
              </div>
            )}

            <div className="orders-panel-meta">
              <p><strong>{filtered.length}</strong> طلبًا ظاهرًا</p>
              <p><SlidersHorizontal size={15} /> الحالة التشغيلية والدفع معروضان كلٌ على حدة</p>
            </div>

            {visibleState === "loading" ? (
              <LoadingRows />
            ) : visibleState !== "none" ? (
              <SystemState state={visibleState} onRetry={visibleState === "forbidden" ? undefined : onReload} />
            ) : (
              <>
                <div className="orders-table-wrap">
                  <table className="orders-table">
                    <thead><tr>
                      <th>الطلب والعميل</th>
                      <th>موعد التسليم</th>
                      <th>حالة الطلب</th>
                      <th>حالة الدفع</th>
                      <th>مبيعات المتجر</th>
                      <th>المتبقي</th>
                      <th>الدلفري</th>
                      <th><span className="sr-only">إجراءات</span></th>
                    </tr></thead>
                    <tbody>
                      {filtered.map((order) => (
                        <tr key={order.order_id}>
                          <td>
                            <button className="order-link" type="button" onClick={() => onOpenDetails(order)}>
                              <strong>{order.order_number}</strong>
                              <span>{order.customer_name || "عميل بلا اسم"}</span>
                              <small dir="ltr">{order.customer_phone || "—"}</small>
                            </button>
                          </td>
                          <td><strong>{dateLabel(order.delivery_due_date)}</strong><small>{order.delivery_address || "استلام من المتجر"}</small></td>
                          <td><OrderStatusBadge status={order.order_status} /></td>
                          <td><PaymentStatusBadge status={order.payment_status} /></td>
                          <td className="money-cell"><strong>{money(order.recognized_store_sales)} ₪</strong><small>من View المبيعات</small></td>
                          <td className="money-cell emphasis"><strong>{money(order.store_remaining)} ₪</strong><small>متبقي المتجر</small></td>
                          <td className="money-cell delivery-cell"><strong>{money(order.delivery_fee)} ₪</strong><small>منفصل</small></td>
                          <td><button className="icon-button" type="button" onClick={() => onEdit(order)} aria-label={`تعديل ${order.order_number}`}><PencilLine size={17} /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="order-cards">
                  {filtered.map((order) => (
                    <article className="order-card" key={order.order_id}>
                      <header>
                        <div><strong>{order.order_number}</strong><span>{order.customer_name || "عميل بلا اسم"}</span></div>
                        <button className="icon-button" type="button" onClick={() => onEdit(order)} aria-label={`تعديل ${order.order_number}`}><PencilLine size={17} /></button>
                      </header>
                      <div className="mobile-status-grid">
                        <div><small>حالة الطلب</small><OrderStatusBadge status={order.order_status} /></div>
                        <div><small>حالة الدفع</small><PaymentStatusBadge status={order.payment_status} /></div>
                      </div>
                      <div className="order-card-due">
                        <CalendarDays size={16} />
                        <div><small>موعد التسليم</small><strong>{dateLabel(order.delivery_due_date)}</strong></div>
                        <span>{order.delivery_address || "استلام من المتجر"}</span>
                      </div>
                      <div className="mobile-finance-grid">
                        <div><small>مبيعات المتجر</small><strong>{money(order.recognized_store_sales)} ₪</strong></div>
                        <div className="remaining"><small>متبقي المتجر</small><strong>{money(order.store_remaining)} ₪</strong></div>
                        <div className="delivery"><small><Truck size={13} /> الدلفري</small><strong>{money(order.delivery_fee)} ₪</strong></div>
                      </div>
                      <footer>
                        <span dir="ltr">{order.customer_phone || "—"}</span>
                        <button type="button" onClick={() => onOpenDetails(order)}>فتح الطلب <ChevronLeft size={16} /></button>
                      </footer>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        <button className="mobile-create" type="button" onClick={onCreate}>
          <Plus size={20} /> طلب جديد
        </button>

        <nav className="mobile-nav" aria-label="التنقل على الجوال">
          <button className="active" type="button"><ClipboardList size={20} /><span>الطلبات</span></button>
          <button type="button"><Truck size={20} /><span>الدلفري</span></button>
          <button type="button"><Search size={20} /><span>بحث</span></button>
          <button type="button"><CircleHelp size={20} /><span>المزيد</span></button>
        </nav>
      </main>

      {filtersOpen && (
        <div className="filters-backdrop" role="presentation">
          <section className="filters-sheet" role="dialog" aria-modal="true" aria-labelledby="filters-title">
            <header><div><p className="eyebrow">بحث أسرع</p><h2 id="filters-title">فلاتر الطلبات</h2></div><button className="icon-button" onClick={() => setFiltersOpen(false)} type="button" aria-label="إغلاق"><X size={20} /></button></header>
            <label><span>حالة الطلب</span><select value={orderStatus} onChange={(event) => setOrderStatus(event.target.value as OrderStatus | "all")}><option value="all">كل حالات الطلب</option>{orderStatusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label><span>حالة الدفع</span><select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as PaymentStatus | "all")}><option value="all">كل حالات الدفع</option>{paymentStatusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label><span>موعد التسليم</span><select value={dueFilter} onChange={(event) => setDueFilter(event.target.value as DueFilter)}><option value="all">كل المواعيد</option><option value="today">اليوم</option><option value="upcoming">قادم</option><option value="overdue">متأخر</option><option value="unscheduled">بلا موعد</option></select></label>
            <footer><button className="button button-secondary" type="button" onClick={() => { setOrderStatus("all"); setPaymentStatus("all"); setDueFilter("all"); }}>إزالة الكل</button><button className="button button-primary" type="button" onClick={() => setFiltersOpen(false)}>عرض {filtered.length} طلبًا</button></footer>
          </section>
        </div>
      )}
    </div>
  );
}
