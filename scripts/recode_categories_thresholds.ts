/**
 * عملية جماعية على المخزون:
 *
 *   1) Seuil min. لكل المواد التي بلا عتبة (minStock = 0) — قيمة بين 10 و20
 *      حسب الوضع الحالي:
 *         qty = 0 (نافد)        → 20   (أولوية إعادة التوريد القصوى)
 *         1 ≤ qty ≤ 9 (شحيح)   → 15
 *         qty ≥ 10 (متوفر)     → 10
 *      المواد التي لها عتبة أصلية (51 مادة من ملف الجرد) تبقى كما هي.
 *
 *   2) إعادة ترميز كل المواد باختصار مشتق من فئتها (PAP-, INF-, ELE-…)
 *      الترقيم داخل كل فئة أبجدي حسب الاسم.
 *      آمن بدون مرحلة مؤقتة: الأكواد الجديدة (PREFIX-###) لا تتصادم مع
 *      الأكواد الحالية (MAT-### / IMP-###) لأن البادئات مختلفة تماماً.
 *
 * Run:  bun scripts/recode_categories_thresholds.ts          (dry-run)
 *       bun scripts/recode_categories_thresholds.ts --apply
 */
import { PrismaClient } from "@prisma/client";
import { prefixFor, codeFor, parseCode, CATEGORY_PREFIXES } from "../src/lib/category-codes";

const db = new PrismaClient();
const APPLY = process.argv.includes("--apply");

const coll = new Intl.Collator("fr", { sensitivity: "base", numeric: true });

/* ------------------------------ load data --------------------------------- */
const mats = await db.material.findMany({ orderBy: { code: "asc" } });
console.log(`materials: ${mats.length}`);

/* -------------------- 1. unknown categories safety check ------------------- */
const known = new Set(Object.keys(CATEGORY_PREFIXES));
const unknown = [...new Set(mats.map((m) => m.category))].filter((c) => !known.has(c));
if (unknown.length) {
  console.error("❌ فئات غير معروفة — أضف بادئاتها أولاً:", unknown);
  process.exit(1);
}

/* --------------------------- 2. seuil min plan ----------------------------- */
const seuilFor = (qty: number) => (qty === 0 ? 20 : qty <= 9 ? 15 : 10);
const needSeuil = mats.filter((m) => m.minStock === 0);
const seuilPlan = needSeuil.map((m) => ({ m, min: seuilFor(m.quantity) }));
const dist = { 10: 0, 15: 0, 20: 0 } as Record<number, number>;
seuilPlan.forEach((p) => dist[p.min]++);
console.log(`\nseuil min → ${needSeuil.length} مادة بلا عتبة ستُعبّأ: 10 → ${dist[10]} | 15 → ${dist[15]} | 20 → ${dist[20]}`);
console.log(`seuil min → ${mats.length - needSeuil.length} مادة لها عتبة أصلية تبقى كما هي`);

/* --------------------------- 3. code plan --------------------------------- */
const byCat = new Map<string, typeof mats>();
for (const m of mats) {
  const arr = byCat.get(m.category) ?? [];
  arr.push(m);
  byCat.set(m.category, arr);
}

type Plan = { id: string; oldCode: string; newCode: string; min: number | null };
const plan: Plan[] = [];
const usedCodes = new Set<string>();

for (const [cat, arr] of [...byCat].sort((a, b) => coll.compare(prefixFor(a[0]), prefixFor(b[0])))) {
  const prefix = prefixFor(cat);
  const sorted = [...arr].sort((a, b) => coll.compare(a.name, b.name));
  sorted.forEach((m, i) => {
    const newCode = codeFor(prefix, i + 1);
    if (usedCodes.has(newCode)) {
      console.error(`❌ تصادم كود متوقع: ${newCode}`);
      process.exit(1);
    }
    usedCodes.add(newCode);
    const sp = seuilPlan.find((p) => p.m.id === m.id);
    plan.push({ id: m.id, oldCode: m.code, newCode, min: sp ? sp.min : null });
  });
}

/* per-category report */
console.log("\ncodes per category:");
for (const [cat, arr] of [...byCat].sort((a, b) => coll.compare(prefixFor(a[0]), prefixFor(b[0])))) {
  const p = prefixFor(cat);
  console.log(`   ${p}-  ${arr.length}\t${cat}`);
}

/* sample */
console.log("\nsample recodes:");
const pick = (c: string) => plan.find((x) => x.oldCode === c);
["MAT-001", "MAT-004", "MAT-020", "IMP-001", "IMP-002"].forEach((c) => {
  const x = pick(c);
  if (x) console.log(`   ${x.oldCode} → ${x.newCode}${x.min !== null ? `  (seuil → ${x.min})` : ""}`);
});

/* sanity: no current code looks like the new pattern */
const clash = mats.filter((m) => parseCode(m.code) && plan.some((p) => p.newCode === m.code));
if (clash.length) {
  console.error("❌ أكواد حالية تتطابق مع الجديدة:", clash.map((m) => m.code));
  process.exit(1);
}

/* ------------------------------ 4. apply ---------------------------------- */
if (!APPLY) {
  console.log("\n🔍 DRY RUN — أعد التشغيل مع --apply للكتابة.");
  await db.$disconnect();
  process.exit(0);
}

let done = 0;
for (const p of plan) {
  await db.material.update({
    where: { id: p.id },
    data: { code: p.newCode, ...(p.min !== null ? { minStock: p.min } : {}) },
  });
  done++;
}

await db.auditLog.create({
  data: {
    action: "تحديث",
    entity: "مادة",
    entityId: null,
    details: `إعادة ترميز ${plan.length} مادة ببادئة الفئة (PAP/INF/ELE/…) + تعبئة الحد الأدنى بين 10 و20 لـ ${seuilPlan.length} مادة بلا عتبة`,
    userName: "محمد النحوي",
  },
});

console.log(`\n✅ applied: ${done} مادة (كود جديد${seuilPlan.length ? " + حد أدنى" : ""})`);
await db.$disconnect();
