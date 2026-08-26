import type { Metadata } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "AN Store — إدارة الطلبات",
  description: "نظام متجر آن لإدارة الطلبات والدفعات والدلفري بوضوح محاسبي.",
  openGraph: {
    title: "متجر آن — إدارة الطلبات بوضوح محاسبي",
    description: "المرحلة الأولى: App Shell ومساحة الطلبات المتجاوبة على Supabase staging.",
    url: "/",
    siteName: "AN Store — Staging",
    locale: "ar_PS",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "متجر آن — إدارة الطلبات بوضوح محاسبي" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "متجر آن — إدارة الطلبات بوضوح محاسبي",
    description: "App Shell ومساحة الطلبات على Supabase staging.",
    images: ["/og.png"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="antialiased">{children}</body>
    </html>
  );
}
