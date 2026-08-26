import {
  Ban,
  Check,
  CircleDashed,
  Clock3,
  CreditCard,
  PackageCheck,
  PackageOpen,
  Sparkles,
  Truck,
  WalletCards,
} from "lucide-react";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

const orderStatusMap = {
  draft: { label: "مسودة", icon: CircleDashed, tone: "neutral" },
  new: { label: "جديد", icon: Sparkles, tone: "info" },
  preparing: { label: "قيد التجهيز", icon: PackageOpen, tone: "warning" },
  ready: { label: "جاهز", icon: PackageCheck, tone: "success" },
  out_for_delivery: { label: "خرج للتوصيل", icon: Truck, tone: "violet" },
  delivered: { label: "تم التسليم", icon: Check, tone: "success" },
  cancelled: { label: "ملغي", icon: Ban, tone: "danger" },
} as const;

const paymentStatusMap = {
  not_due: { label: "غير مستحق", icon: Clock3, tone: "neutral" },
  unpaid: { label: "غير مدفوع", icon: WalletCards, tone: "danger" },
  partial: { label: "مدفوع جزئيًا", icon: CreditCard, tone: "warning" },
  paid: { label: "مدفوع", icon: Check, tone: "success" },
  customer_credit: { label: "رصيد دائن", icon: WalletCards, tone: "credit" },
} as const;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config = orderStatusMap[status];
  const Icon = config.icon;
  return (
    <span className={`status-badge tone-${config.tone}`}>
      <Icon aria-hidden="true" size={14} strokeWidth={2.2} />
      <span>{config.label}</span>
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const config = paymentStatusMap[status];
  const Icon = config.icon;
  return (
    <span className={`status-badge tone-${config.tone}`}>
      <Icon aria-hidden="true" size={14} strokeWidth={2.2} />
      <span>{config.label}</span>
    </span>
  );
}

export const orderStatusOptions = Object.entries(orderStatusMap).map(
  ([value, config]) => ({ value: value as OrderStatus, label: config.label }),
);

export const paymentStatusOptions = Object.entries(paymentStatusMap).map(
  ([value, config]) => ({ value: value as PaymentStatus, label: config.label }),
);
