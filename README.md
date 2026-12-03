# StockPilot — النظام الذكي لتدبير مخزون المركب التربوي الأمين (العيون)

**Système intelligent de gestion des stocks — Complexe Éducatif Al Amine (Laâyoune)**

هذه هي **النسخة القديمة** (حالة 14-11-2026) — بدون ميزة التقرير الشهري. قاعدة البيانات جاهزة ومعها كل البيانات (366 مادة، 35 حركة نوفمبر، 9 أوامر شراء) داخل `db/custom.db`.

## التشغيل (على أي جهاز)

المتطلبات: [Bun](https://bun.sh) (أو Node.js 20+ مع npm).

```bash
bun install          # تثبيت الحزم
bun run db:generate  # توليد عميل Prisma — خطوة ضرورية
bun run dev          # تشغيل التطبيق على http://localhost:3000
```

بـ npm بدل bun:

```bash
npm install
npx prisma generate
npm run dev
```

المسار النسبي في `.env` يُحلّ تلقائياً من جذر المشروع عبر `src/lib/db.ts` — لا تحتاج تعديل أي إعداد.

> **تصدير PDF** (زر الطباعة/التصدير): يحتاج متصفح Chromium. المسار الافتراضي
> `/home/z/.cache/ms-playwright/chromium-*/chrome-linux/chrome`، ويمكن تغييره بمتغير البيئة `CHROMIUM_PATH`.
> تثبيت المتصفح: `npx playwright install chromium`. بقيته Excel والواجهة تعملان بدونه.

## أوامر مفيدة

| الأمر | الوظيفة |
| --- | --- |
| `bun run dev` | تطوير على المنفذ 3000 |
| `bun run build` ثم `bun run start` | بناء إنتاجي وتشغيله |
| `bun run db:push` | تطبيق تغييرات المخطط على القاعدة |
| `bun run lint` | فحص ESLint |

# Running the project (English summary)

```bash
bun install && bun run db:generate && bun run dev   # → http://localhost:3000
```

Old version (2026-11-14 state) without the monthly-report feature. The SQLite database ships ready in `db/custom.db` (relative path auto-resolved from the project root). PDF export requires a Chromium binary (env `CHROMIUM_PATH` overrides the default path).
