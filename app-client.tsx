"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Eye,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { OrderForm } from "@/components/orders/order-form";
import { OrderDetails } from "@/components/orders/order-details";
import { OrderWorkspace } from "@/components/orders/order-workspace";
import { demoOrders, demoSummary } from "@/lib/demo-data";
import {
  createOrder,
  loadMembership,
  loadWorkspace,
  updateOrder,
  WorkspaceError,
} from "@/lib/order-service";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { isMuted, sound, toggleMuted, unlockAudio } from "@/lib/sound";
import type {
  OrderFormValues,
  OrderWorkspaceRow,
  ReportSummary,
  RpcReceipt,
  StoreMembership,
  WorkspaceMode,
} from "@/lib/types";
import { newUuid } from "@/lib/uuid";

const EMPTY_SUMMARY: ReportSummary = {
  store_sales: 0,
  store_receipts: 0,
  store_refunds: 0,
  delivery_receipts: 0,
  delivery_refunds: 0,
  delivery_fees: 0,
  expenses: 0,
  orders_created: 0,
  confirmed_orders: 0,
  store_outstanding: 0,
  delivery_outstanding: 0,
  customer_credit: 0,
  upcoming_orders: 0,
  overdue_orders: 0,
};

function SignIn({
  onPreview,
  onSignedIn,
}: {
  onPreview: () => void;
  onSignedIn: (session: Session) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setPending(false);
    if (signInError || !data.session) {
      setError("تعذّر تسجيل الدخول إلى staging. تحقق من الحساب وكلمة المرور ثم حاول مجددًا.");
      return;
    }
    onSignedIn(data.session);
  }

  return (
    <main className="auth-page">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />
      <section className="auth-story">
        <div className="brand-lockup large">
          <span className="brand-mark">آن</span>
          <div><strong>متجر آن</strong><small>AN Store</small></div>
        </div>
        <span className="stage-chip"><Database size={15} /> واجهة المرحلة الأولى — Staging</span>
        <h1>الطلبات اليومية،<br /><em>بوضوح محاسبي.</em></h1>
        <p>
          أول نسخة قابلة للتجربة من App Shell ومساحة الطلبات. المبيعات والتحصيل
          والمتبقي والرصيد الدائن والدلفري تظهر كدلالات مستقلة.
        </p>
        <div className="auth-principles">
          <div><ShieldCheck size={19} /><span><strong>Views للقراءة</strong><small>لا معادلات محاسبية في المتصفح</small></span></div>
          <div><LockKeyhole size={19} /><span><strong>RPCs للكتابة</strong><small>لا كتابة مباشرة للجداول الحساسة</small></span></div>
          <div><Sparkles size={19} /><span><strong>نجاح حقيقي</strong><small>بعد commit وإعادة القراءة فقط</small></span></div>
        </div>
      </section>

      <section className="auth-card">
        <header>
          <p className="eyebrow">دخول آمن</p>
          <h2>حساب Supabase Staging</h2>
          <p>استخدم حسابًا عضوًا في متجر الاختبار لتجربة RPCs الفعلية.</p>
        </header>
        <form onSubmit={submit}>
          {error && <div className="auth-error" role="alert"><X size={17} /><span>{error}</span></div>}
          <label><span>البريد الإلكتروني</span><input autoComplete="email" inputMode="email" dir="ltr" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></label>
          <label><span>كلمة المرور</span><input autoComplete="current-password" dir="ltr" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••••••" /></label>
          {!isSupabaseConfigured && (
            <div className="auth-error" role="alert">
              <X size={17} />
              <span>أضف متغيرات Supabase العامة في Netlify لتفعيل الدخول والبيانات الحقيقية.</span>
            </div>
          )}
          <button className="button button-primary auth-submit" disabled={pending || !email || !password || !isSupabaseConfigured} type="submit">
            {pending ? <LoaderCircle className="spin" size={18} /> : <KeyRound size={18} />}
            {pending ? "جارٍ التحقق..." : "الدخول إلى Staging"}
          </button>
        </form>
        <div className="auth-separator"><span>أو</span></div>
        <button className="button button-secondary preview-button" type="button" onClick={onPreview}>
          <Eye size={18} /> معاينة الواجهة بلا كتابات
        </button>
        <p className="auth-footnote">
          <LockKeyhole size={14} /> لا تتصل هذه النسخة ببيئة الإنتاج، ولا تحتوي Service Role Key.
        </p>
      </section>
    </main>
  );
}

function Receipt({ receipt, onClose }: { receipt: RpcReceipt; onClose: () => void }) {
  return (
    <div className="receipt-toast" role="status" aria-live="polite">
      <span className="receipt-icon"><CheckCircle2 size={21} /></span>
      <div>
        <small>نجحت العملية بعد استجابة RPC وإعادة القراءة</small>
        <strong>{receipt.operation === "create" ? "تم إنشاء الطلب" : "تم حفظ التعديل"}</strong>
        <p><ReceiptText size={15} /> رقم العملية: {receipt.orderNumber} · v{receipt.version}</p>
      </div>
      <button className="icon-button" type="button" onClick={onClose} aria-label="إغلاق"><X size={17} /></button>
    </div>
  );
}

export default function AppClient() {
  const [booting, setBooting] = useState(true);
  const [mode, setMode] = useState<WorkspaceMode | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [membership, setMembership] = useState<StoreMembership | null>(null);
  const [orders, setOrders] = useState<OrderWorkspaceRow[]>([]);
  const [summary, setSummary] = useState<ReportSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderWorkspaceRow | null>(null);
  const [formPending, setFormPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<RpcReceipt | null>(null);
  const [detailsOrderId, setDetailsOrderId] = useState<string | null>(null);
  const [muted, setMutedFlag] = useState(false);

  // فتح الصوت عند أول تفاعل من المستخدم (نقرة/لمسة/مفتاح)،
  // ثم تشغيل الصوت الافتتاحي مرة واحدة. المتصفحات تمنع الصوت
  // قبل أي تفاعل، لذا نربطه بأول حدث ونزيل المستمعين بعده.
  useEffect(() => {
    let done = false;
    function handleFirstInteraction() {
      if (done) return;
      done = true;
      unlockAudio();
      setMutedFlag(isMuted());
      sound.startup();
      remove();
    }
    function remove() {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("touchstart", handleFirstInteraction);
    }
    window.addEventListener("pointerdown", handleFirstInteraction, { once: false });
    window.addEventListener("keydown", handleFirstInteraction, { once: false });
    window.addEventListener("touchstart", handleFirstInteraction, { once: false });
    return remove;
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = toggleMuted();
    setMutedFlag(next);
    if (!next) sound.click();
  }, []);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session) setMode("live");
      setBooting(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) setMode("live");
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const reloadLive = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setLoadError(null);
    try {
      const nextMembership = membership ?? await loadMembership(supabase, session.user.id);
      setMembership(nextMembership);
      const workspace = await loadWorkspace(supabase, nextMembership.store_id);
      setOrders(workspace.orders);
      setSummary(workspace.summary);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "تعذّر تحميل بيانات staging.");
      throw error;
    } finally {
      setLoading(false);
    }
  }, [membership, session]);

  useEffect(() => {
    if (mode !== "live" || !session) return;
    const hydration = window.setTimeout(() => {
      void reloadLive().catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(hydration);
  }, [mode, session, reloadLive]);

  const workspaceData = useMemo(() => {
    if (mode === "preview") {
      return {
        orders: demoOrders,
        summary: demoSummary,
        storeName: "متجر آن — مراجعة UX",
        role: "owner · preview",
      };
    }
    return {
      orders,
      summary,
      storeName: membership?.stores?.name_ar ?? "متجر staging",
      role: membership?.role ?? "—",
    };
  }, [membership, mode, orders, summary]);

  function openCreate() {
    setEditingOrder(null);
    setFormError(null);
    setIdempotencyKey(newUuid());
    setFormOpen(true);
  }

  function openEdit(order: OrderWorkspaceRow) {
    setEditingOrder(order);
    setFormError(null);
    setIdempotencyKey(null);
    setFormOpen(true);
  }

  function openDetails(order: OrderWorkspaceRow) {
    setDetailsOrderId(order.order_id);
  }

  async function submitOrder(values: OrderFormValues) {
    if (mode !== "live" || !membership) return;
    if (formPending) return;
    setFormPending(true);
    setFormError(null);
    try {
      const result = editingOrder
        ? await updateOrder(supabase, editingOrder, values)
        : await createOrder(
            supabase,
            membership.store_id,
            idempotencyKey ?? newUuid(),
            values,
          );

      // The database is always the source of truth: after the RPC commits, the
      // complete list and financial report are re-read before success is shown.
      await reloadLive();

      const row = Array.isArray(result) ? result[0] : result;
      setReceipt({
        operation: editingOrder ? "update" : "create",
        orderId: row.id,
        orderNumber: row.order_number,
        version: Number(row.version),
        committedAt: new Date().toISOString(),
      });
      sound.success();
      setFormOpen(false);
      setEditingOrder(null);
      setIdempotencyKey(null);
    } catch (error) {
      const message = error instanceof WorkspaceError || error instanceof Error
        ? error.message
        : "تعذّر حفظ الطلب.";
      sound.error();
      setFormError(message);
    } finally {
      setFormPending(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setSession(null);
    setMembership(null);
    setOrders([]);
    setSummary(EMPTY_SUMMARY);
    setMode(null);
  }

  if (booting) {
    return (
      <main className="boot-screen" aria-live="polite">
        <span className="brand-mark">آن</span>
        <LoaderCircle className="spin" size={23} />
        <p>جارٍ التحقق من جلسة staging…</p>
      </main>
    );
  }

  if (!mode) {
    return <SignIn onPreview={() => setMode("preview")} onSignedIn={(nextSession) => { setSession(nextSession); setMode("live"); }} />;
  }

  return (
    <>
      <OrderWorkspace
        mode={mode}
        storeName={workspaceData.storeName}
        memberRole={workspaceData.role}
        orders={workspaceData.orders}
        summary={workspaceData.summary}
        loading={mode === "live" && loading}
        loadError={mode === "live" ? loadError : null}
        onReload={() => {
          if (mode === "live") void reloadLive().catch(() => undefined);
        }}
        onCreate={openCreate}
        onEdit={openEdit}
        onOpenDetails={openDetails}
        onExitPreview={() => setMode(session ? "live" : null)}
        onLogout={() => void logout()}
      />
      {formOpen && (
        <OrderForm
          key={editingOrder?.order_id ?? idempotencyKey ?? "new-order"}
          open
          mode={mode}
          order={editingOrder}
          pending={formPending}
          error={formError}
          onClose={() => {
            if (formPending) return;
            setFormOpen(false);
            setFormError(null);
          }}
          onSubmit={submitOrder}
        />
      )}
      {detailsOrderId && workspaceData.orders.find((order) => order.order_id === detailsOrderId) && (
        <OrderDetails
          key={detailsOrderId}
          open
          mode={mode}
          order={workspaceData.orders.find((order) => order.order_id === detailsOrderId)!}
          memberRole={workspaceData.role}
          onClose={() => setDetailsOrderId(null)}
          onEdit={(order) => {
            setDetailsOrderId(null);
            openEdit(order);
          }}
          onCommitted={reloadLive}
        />
      )}
      {receipt && <Receipt receipt={receipt} onClose={() => setReceipt(null)} />}
      <button
        className="sound-toggle"
        type="button"
        onClick={handleToggleMute}
        aria-pressed={muted}
        aria-label={muted ? "تشغيل الأصوات" : "كتم الأصوات"}
        title={muted ? "الأصوات مكتومة" : "الأصوات مفعّلة"}
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      {mode === "preview" && (
        <button className="preview-exit-pill" type="button" onClick={() => setMode(session ? "live" : null)}>
          دخول staging <ArrowLeft size={16} />
        </button>
      )}
    </>
  );
}
