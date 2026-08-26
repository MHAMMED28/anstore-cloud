import {
  BadgeDollarSign,
  CircleDollarSign,
  HandCoins,
  Landmark,
  Truck,
} from "lucide-react";
import type { ReportSummary } from "@/lib/types";

function money(value: string | number | undefined) {
  return new Intl.NumberFormat("ar-PS", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

export function FinancialStrip({ summary }: { summary: ReportSummary }) {
  const items = [
    {
      key: "sales",
      label: "مبيعات المتجر",
      value: summary.store_sales,
      hint: "عند التأكيد فقط",
      icon: Landmark,
    },
    {
      key: "collected",
      label: "المبالغ المحصلة",
      value: summary.store_receipts,
      hint: "دفعات مستلمة فعليًا",
      icon: HandCoins,
    },
    {
      key: "remaining",
      label: "متبقي المتجر",
      value: summary.store_outstanding,
      hint: "رصيد المبيعات المفتوح",
      icon: CircleDollarSign,
    },
    {
      key: "credit",
      label: "الرصيد الدائن",
      value: summary.customer_credit,
      hint: "مبلغ مستحق للعميل",
      icon: BadgeDollarSign,
    },
    {
      key: "delivery",
      label: "أجرة الدلفري",
      value: summary.delivery_fees,
      hint: "خارج مبيعات المتجر",
      icon: Truck,
    },
  ];

  return (
    <section className="financial-strip" aria-label="المؤشرات المالية المنفصلة">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <article className={`financial-card financial-${item.key}`} key={item.key}>
            <div className="financial-heading">
              <span className="financial-icon"><Icon size={18} aria-hidden="true" /></span>
              <span>{item.label}</span>
            </div>
            <strong>{money(item.value)} <small>₪</small></strong>
            <p>{item.hint}</p>
          </article>
        );
      })}
    </section>
  );
}
