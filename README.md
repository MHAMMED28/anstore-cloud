# AN Store — Netlify Source Export

نسخة Source Code كاملة لنظام **AN Store** مبنية بـNext.js App Router وSupabase، ومهيأة للنشر على Netlify.

## التشغيل المحلي

المتطلبات:

- Node.js 22.13 أو أحدث.
- مشروع Supabase يحتوي Migrations النظام.

الخطوات:

1. انسخ ملف .env.example إلى .env.local.
2. ضع رابط Supabase والمفتاح العام Publishable Key فقط.
3. شغّل:

       npm install
       npm run build
       npm run dev

لا تضع service_role أو Database Password في أي متغير يبدأ بـNEXT_PUBLIC.

## متغيرات Netlify

أضف القيم التالية من **Site configuration → Environment variables**:

| المتغير | الاستخدام |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | رابط مشروع Supabase |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | المفتاح العام للمتصفح |
| NEXT_PUBLIC_SITE_URL | رابط موقع Netlify النهائي |

إعدادات البناء موجودة في netlify.toml. يتعرف Netlify على Next.js App Router ويستخدم المحول الرسمي تلقائيًا.

## قاعدة البيانات

- جميع Migrations موجودة تحت supabase/migrations.
- اختبارات SQL موجودة تحت supabase/tests.
- TypeScript types المولدة من Staging موجودة في lib/database.types.ts.
- الواجهة تقرأ القيم المحاسبية من Views/RPCs، والعمليات الحساسة تمر عبر RPCs فقط.

قبل تطبيق أي Migration على Production:

1. خذ Backup كاملًا.
2. نفّذ Reconciliation لبيانات النظام القديم.
3. اختبر الاستيراد على Staging.
4. لا تستخدم Service Role Key داخل الواجهة.

## النشر على Netlify

1. فك ضغط الملف وارفع المجلد إلى مستودع Git.
2. اربط المستودع بمشروع جديد في Netlify.
3. أضف متغيرات البيئة الثلاثة السابقة.
4. اترك Build command كما هو: npm run build.
5. انشر الموقع.

## ملاحظات

- زر **معاينة الواجهة بلا كتابات** يعمل دون حساب.
- العمليات الفعلية تتطلب مستخدم Supabase عضوًا فعالًا في store_members.
- STAGING_DATABASE_URL اختياري للاختبارات المحلية فقط، ولا يوضع على Netlify.
