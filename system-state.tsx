import {
  AlertTriangle,
  Ban,
  DatabaseZap,
  RefreshCw,
  SearchX,
} from "lucide-react";
import type { WorkspaceStateOverride } from "@/lib/types";

export function LoadingRows() {
  return (
    <div className="state-panel skeleton-panel" aria-live="polite" aria-busy="true">
      <span className="sr-only">جارٍ تحميل الطلبات من قاعدة البيانات</span>
      {[1, 2, 3, 4].map((row) => (
        <div className="skeleton-row" key={row}>
          <span className="skeleton skeleton-lg" />
          <span className="skeleton skeleton-md" />
          <span className="skeleton skeleton-sm" />
        </div>
      ))}
    </div>
  );
}

export function SystemState({
  state,
  onRetry,
}: {
  state: Exclude<WorkspaceStateOverride, "none" | "loading">;
  onRetry?: () => void;
}) {
  const states = {
    empty: {
      icon: SearchX,
      title: "لا توجد طلبات مطابقة",
      body: "جرّب إزالة أحد الفلاتر أو استخدم رقم الطلب أو اسم العميل أو رقم الجوال.",
    },
    error: {
      icon: AlertTriangle,
      title: "تعذّر تحميل الطلبات",
      body: "لم تتغير أي بيانات. تحقق من الاتصال ثم أعد المحاولة.",
    },
    conflict: {
      icon: DatabaseZap,
      title: "توجد نسخة أحدث من الطلب",
      body: "جرى تعديل الطلب في جلسة أخرى. أعد القراءة قبل إرسال التعديل مجددًا.",
    },
    forbidden: {
      icon: Ban,
      title: "لا تملك صلاحية الوصول",
      body: "اطلب من مسؤول المتجر منحك الدور المناسب لهذه الشاشة.",
    },
  } as const;

  const config = states[state];
  const Icon = config.icon;

  return (
    <div className={`state-panel state-${state}`} role={state === "error" ? "alert" : "status"}>
      <span className="state-icon"><Icon size={23} aria-hidden="true" /></span>
      <h3>{config.title}</h3>
      <p>{config.body}</p>
      {onRetry && state !== "forbidden" && (
        <button className="button button-secondary button-small" onClick={onRetry} type="button">
          <RefreshCw size={16} aria-hidden="true" />
          إعادة المحاولة
        </button>
      )}
    </div>
  );
}
