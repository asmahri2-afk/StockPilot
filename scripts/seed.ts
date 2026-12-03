import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// ---------- Suppliers ----------
const suppliers = [
  { name: "مؤسسة النور للتجهيزات المدرسية", contactPerson: "إدريس العمراني", phone: "0528 99 11 22", email: "contact@annour.ma", city: "الدار البيضاء" },
  { name: "شركة أطلس للقرطاسية", contactPerson: "سعاد بنعلي", phone: "0528 84 33 10", email: "sales@atlas-fourniture.ma", city: "أكادير" },
  { name: "تجهيزات المسيرة", contactPerson: "الحسن الداودي", phone: "0528 99 45 67", email: "info@sahara-equip.ma", city: "العيون" },
  { name: "شركة الواحة لمواد التنظيف", contactPerson: "مبارك صالح", phone: "0528 93 20 15", email: "oasis@clean.ma", city: "العيون" },
  { name: "تكنو سكول للإعلاميات", contactPerson: "ياسين الشرقاوي", phone: "0537 71 88 40", email: "contact@technoschool.ma", city: "الرباط" },
  { name: "الرياض للتجهيزات الرياضية", contactPerson: "عمر الفهيم", phone: "0535 62 14 09", email: "sport@riyad-equip.ma", city: "فاس" },
];

// ---------- Materials ----------
type M = { name: string; category: string; unit: string; qty: number; min: number; price: number; loc: string; sup: number };

const CAT = {
  stat: "قرطاسية",
  kitchen: "مطبخ",
  sport: "رياضة",
  clean: "تنظيف",
  it: "إعلاميات",
  edu: "مواد تربوية",
  brand: "هوية مؤسساتية",
  office: "مكتبية",
};

const materials: M[] = [
  // قرطاسية (10)
  { name: "ورق طباعة A4 - 80 غرام (رزمة)", category: CAT.stat, unit: "رزمة", qty: 420, min: 100, price: 38.5, loc: "المخزن الرئيسي A1", sup: 1 },
  { name: "قلم حبر جاف (علبة 50)", category: CAT.stat, unit: "علبة", qty: 35, min: 10, price: 85.0, loc: "المخزن الرئيسي A1", sup: 1 },
  { name: "قلم رصاص HB (علبة 50)", category: CAT.stat, unit: "علبة", qty: 28, min: 10, price: 45.0, loc: "المخزن الرئيسي A1", sup: 1 },
  { name: "ممحاة بيضاء", category: CAT.stat, unit: "قطعة", qty: 150, min: 40, price: 2.66, loc: "المخزن الرئيسي A2", sup: 1 },
  { name: "مسطرة بلاستيكية 30 سم", category: CAT.stat, unit: "قطعة", qty: 90, min: 30, price: 6.0, loc: "المخزن الرئيسي A2", sup: 1 },
  { name: "دفتر تلميذ 96 ورقة", category: CAT.stat, unit: "قطعة", qty: 260, min: 80, price: 12.0, loc: "المخزن الرئيسي A2", sup: 1 },
  { name: "محفظة أرشيف كرتونية", category: CAT.stat, unit: "قطعة", qty: 45, min: 15, price: 22.0, loc: "المخزن الرئيسي A3", sup: 1 },
  { name: "علبة أقلام ملونة 24 لون", category: CAT.stat, unit: "علبة", qty: 22, min: 8, price: 55.0, loc: "المخزن الرئيسي A3", sup: 1 },
  { name: "صمغ ورقي 250 مل", category: CAT.stat, unit: "قطعة", qty: 60, min: 20, price: 9.5, loc: "المخزن الرئيسي A3", sup: 1 },
  { name: "مقص مدرسي متوسط", category: CAT.stat, unit: "قطعة", qty: 35, min: 12, price: 14.0, loc: "المخزن الرئيسي A3", sup: 1 },
  // مطبخ (6)
  { name: "سكر أتدار 1 كغ", category: CAT.kitchen, unit: "كيلوغرام", qty: 80, min: 25, price: 12.5, loc: "مخزن المطعم K1", sup: 2 },
  { name: "شاي سلكون (علبة 100 كيس)", category: CAT.kitchen, unit: "علبة", qty: 40, min: 15, price: 32.0, loc: "مخزن المطعم K1", sup: 2 },
  { name: "ورق الشاي (أتاي) 500 غ", category: CAT.kitchen, unit: "علبة", qty: 30, min: 10, price: 28.0, loc: "مخزن المطعم K1", sup: 2 },
  { name: "أكواب بلاستيكية (علبة 100)", category: CAT.kitchen, unit: "علبة", qty: 25, min: 10, price: 18.0, loc: "مخزن المطعم K2", sup: 2 },
  { name: "سائل غسيل الأواني 5 ل", category: CAT.kitchen, unit: "قنينة", qty: 12, min: 5, price: 42.0, loc: "مخزن المطعم K2", sup: 2 },
  { name: "قنينة غاز الطبخ", category: CAT.kitchen, unit: "قنينة", qty: 2, min: 5, price: 95.0, loc: "مخزن المطعم K2", sup: 2 },
  // رياضة (6)
  { name: "كرة قدم (مقاس 5)", category: CAT.sport, unit: "قطعة", qty: 14, min: 5, price: 180.0, loc: "قاعة الرياضة S1", sup: 5 },
  { name: "كرة سلة", category: CAT.sport, unit: "قطعة", qty: 10, min: 4, price: 160.0, loc: "قاعة الرياضة S1", sup: 5 },
  { name: "كرة يد", category: CAT.sport, unit: "قطعة", qty: 8, min: 4, price: 120.0, loc: "قاعة الرياضة S1", sup: 5 },
  { name: "شبكة مرمى كرة القدم", category: CAT.sport, unit: "قطعة", qty: 2, min: 2, price: 350.0, loc: "قاعة الرياضة S2", sup: 5 },
  { name: "طبلة رياضية (ساحة)", category: CAT.sport, unit: "قطعة", qty: 6, min: 2, price: 240.0, loc: "قاعة الرياضة S2", sup: 5 },
  { name: "حبل السحب", category: CAT.sport, unit: "قطعة", qty: 5, min: 2, price: 90.0, loc: "قاعة الرياضة S2", sup: 5 },
  // تنظيف (7)
  { name: "مبيض (جافيل) 5 ل", category: CAT.clean, unit: "قنينة", qty: 24, min: 10, price: 35.0, loc: "مخزن التنظيف C1", sup: 3 },
  { name: "صابون سائل 5 ل", category: CAT.clean, unit: "قنينة", qty: 15, min: 6, price: 48.0, loc: "مخزن التنظيف C1", sup: 3 },
  { name: "ممسحة أرضية بمقبض", category: CAT.clean, unit: "قطعة", qty: 18, min: 8, price: 25.0, loc: "مخزن التنظيف C1", sup: 3 },
  { name: "ممسحة زجاج", category: CAT.clean, unit: "قطعة", qty: 8, min: 3, price: 30.62, loc: "مخزن التنظيف C1", sup: 3 },
  { name: "أكياس نفايات (لفة كبيرة)", category: CAT.clean, unit: "لفة", qty: 55, min: 20, price: 14.0, loc: "مخزن التنظيف C2", sup: 3 },
  { name: "فرشاة تنظيف", category: CAT.clean, unit: "قطعة", qty: 20, min: 8, price: 12.0, loc: "مخزن التنظيف C2", sup: 3 },
  { name: "مطهر معطر 2 ل", category: CAT.clean, unit: "قنينة", qty: 0, min: 6, price: 39.0, loc: "مخزن التنظيف C2", sup: 3 },
  // إعلاميات (7)
  { name: "حاسوب محمول", category: CAT.it, unit: "قطعة", qty: 12, min: 3, price: 6500.0, loc: "قاعة الإعلاميات I1", sup: 4 },
  { name: "طابعة ليزر", category: CAT.it, unit: "قطعة", qty: 3, min: 1, price: 2200.0, loc: "قاعة الإعلاميات I1", sup: 4 },
  { name: "جهاز عرض (فيديو بروجيكتور)", category: CAT.it, unit: "قطعة", qty: 4, min: 1, price: 3800.0, loc: "قاعة الإعلاميات I2", sup: 4 },
  { name: "ذاكرة USB - 32 غيغا", category: CAT.it, unit: "قطعة", qty: 30, min: 10, price: 65.0, loc: "قاعة الإعلاميات I2", sup: 4 },
  { name: "كابل HDMI - 2 م", category: CAT.it, unit: "قطعة", qty: 0, min: 5, price: 45.0, loc: "قاعة الإعلاميات I2", sup: 4 },
  { name: "فأرة لاسلكية", category: CAT.it, unit: "قطعة", qty: 16, min: 6, price: 85.0, loc: "قاعة الإعلاميات I3", sup: 4 },
  { name: "لوحة مفاتيح عربية", category: CAT.it, unit: "قطعة", qty: 12, min: 5, price: 95.0, loc: "قاعة الإعلاميات I3", sup: 4 },
  // مواد تربوية (7)
  { name: "سبورة بيضاء 120×80 سم", category: CAT.edu, unit: "قطعة", qty: 8, min: 3, price: 450.0, loc: "المستودع الجانبي E1", sup: 0 },
  { name: "لوحة تعليمية للحروف", category: CAT.edu, unit: "قطعة", qty: 15, min: 5, price: 85.0, loc: "المستودع الجانبي E1", sup: 0 },
  { name: "مجسم الأبجدية العربية", category: CAT.edu, unit: "قطعة", qty: 10, min: 4, price: 120.0, loc: "المستودع الجانبي E1", sup: 0 },
  { name: "خريطة جغرافية (المغرب والعالم)", category: CAT.edu, unit: "قطعة", qty: 12, min: 4, price: 75.0, loc: "المستودع الجانبي E2", sup: 0 },
  { name: "مجموعة تجارب علمية", category: CAT.edu, unit: "علبة", qty: 5, min: 2, price: 320.0, loc: "المستودع الجانبي E2", sup: 0 },
  { name: "ألعاب تربوية تعليمية", category: CAT.edu, unit: "قطعة", qty: 18, min: 6, price: 110.0, loc: "المستودع الجانبي E2", sup: 0 },
  { name: "سجادة قراءة للقسم التحضيري", category: CAT.edu, unit: "قطعة", qty: 2, min: 2, price: 280.0, loc: "المستودع الجانبي E3", sup: 0 },
  // هوية مؤسساتية (4)
  { name: "شعار معدني للمؤسسة", category: CAT.brand, unit: "قطعة", qty: 1, min: 1, price: 850.0, loc: "المستودع الجانبي B1", sup: 2 },
  { name: "لافتة مدخل المؤسسة", category: CAT.brand, unit: "قطعة", qty: 1, min: 1, price: 1500.0, loc: "المستودع الجانبي B1", sup: 2 },
  { name: "أكمام بشعار المؤسسة (علبة)", category: CAT.brand, unit: "علبة", qty: 6, min: 3, price: 180.0, loc: "المستودع الجانبي B1", sup: 2 },
  { name: "سجادة مدخل بشعار المؤسسة", category: CAT.brand, unit: "قطعة", qty: 2, min: 2, price: 320.0, loc: "المستودع الجانبي B2", sup: 2 },
  // مكتبية (3)
  { name: "دباسة كبيرة", category: CAT.office, unit: "قطعة", qty: 12, min: 4, price: 35.0, loc: "مكتب الإدارة O1", sup: 1 },
  { name: "أظرف بريدية (علبة 100)", category: CAT.office, unit: "علبة", qty: 14, min: 5, price: 28.0, loc: "مكتب الإدارة O1", sup: 1 },
  { name: "دفتر محاضر إداري", category: CAT.office, unit: "قطعة", qty: 10, min: 4, price: 45.0, loc: "مكتب الإدارة O1", sup: 1 },
];

// ---------- Adjust to hit targets: 7,979 units / 360,899 MAD ----------
const TARGET_UNITS = 7979;
const TARGET_VALUE = 360899;

const unitsOthers = materials.reduce((s, mt, i) => (i === 0 ? s : s + mt.qty), 0);
materials[0].qty = TARGET_UNITS - unitsOthers;

const valueOthers = materials.reduce((s, mt, i) => (i === 0 ? s : s + mt.qty * mt.price), 0);
materials[0].price = Math.round(((TARGET_VALUE - valueOthers) / materials[0].qty) * 100) / 100;

async function main() {
  console.log("Seeding...");
  await db.auditLog.deleteMany();
  await db.movement.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.pOItem.deleteMany();
  await db.purchaseOrder.deleteMany();
  await db.budgetLine.deleteMany();
  await db.appUser.deleteMany();
  await db.material.deleteMany();
  await db.supplier.deleteMany();

  // Suppliers
  const supRecs = [];
  for (const sp of suppliers) supRecs.push(await db.supplier.create({ data: sp }));

  // Materials
  const matRecs = [];
  let ix = 0;
  for (const mt of materials) {
    ix++;
    const sIdx = mt.sup;
    const rec = await db.material.create({
      data: {
        code: `MAT-${String(ix).padStart(3, "0")}`,
        name: mt.name,
        category: mt.category,
        unit: mt.unit,
        quantity: mt.qty,
        minStock: mt.min,
        unitPrice: mt.price,
        location: mt.loc,
        supplierId: supRecs[sIdx].id,
      },
    });
    matRecs.push(rec);
  }

  // Sanity report
  const totalUnits = matRecs.reduce((s, mt) => s + mt.quantity, 0);
  const totalValue = matRecs.reduce((s, mt) => s + mt.quantity * mt.unitPrice, 0);
  const low = matRecs.filter((mt) => mt.quantity <= mt.minStock);
  console.log("Total units:", totalUnits, "| Target:", TARGET_UNITS);
  console.log("Total value:", totalValue.toFixed(2), "| Target:", TARGET_VALUE);
  console.log("Low/out of stock:", low.length, "| Target: 8");
  console.log("Out of stock:", low.filter((mt) => mt.quantity === 0).map((mt) => mt.name));

  // ---------- Orders (طلبات داخلية) ----------
  const orders: Array<{
    number: string; department: string; requester: string; status: string; priority: string; date: string; notes?: string;
    items: Array<[number, number]>; // [materialIndex, qty]
  }> = [
    { number: "DEM-2026-041", department: "الابتدائي", requester: "خديجة رامي", status: "PENDING", priority: "URGENT", date: "2026-11-08T09:30:00", notes: "نواقص القسم قبل الامتحانات", items: [[5, 60], [1, 4], [3, 30]] },
    { number: "DEM-2026-042", department: "التمهيدي", requester: "نجاة مبارك", status: "PENDING", priority: "NORMAL", date: "2026-11-07T10:15:00", items: [[37, 1], [41, 2], [43, 1]] },
    { number: "DEM-2026-043", department: "اللوجستيك", requester: "عبد الرحيم بوكرين", status: "PENDING", priority: "URGENT", date: "2026-11-07T14:05:00", notes: "نفاد مطهر التنظيف", items: [[28, 10], [22, 5], [26, 3]] },
    { number: "DEM-2026-044", department: "الثانوي", requester: "مولاي إدريس العلوي", status: "PENDING", priority: "NORMAL", date: "2026-11-06T08:50:00", items: [[32, 2], [35, 4]] },
    { number: "DEM-2026-045", department: "الإدارة", requester: "محمد النحوي", status: "PENDING", priority: "LOW", date: "2026-11-05T11:20:00", items: [[48, 3], [49, 5]] },
    { number: "DEM-2026-038", department: "الابتدائي", requester: "خديجة رامي", status: "APPROVED", priority: "NORMAL", date: "2026-11-03T09:00:00", items: [[6, 100], [9, 20]] },
    { number: "DEM-2026-039", department: "الرياضة", requester: "سعيد أوبلا", status: "APPROVED", priority: "NORMAL", date: "2026-11-02T13:40:00", items: [[17, 3], [21, 2]] },
    { number: "DEM-2026-034", department: "مخزن المطعم", requester: "مريم زايد", status: "DELIVERED", priority: "NORMAL", date: "2026-10-28T10:00:00", items: [[10, 20], [11, 30], [12, 10]] },
    { number: "DEM-2026-035", department: "الثانوي", requester: "مولاي إدريس العلوي", status: "DELIVERED", priority: "NORMAL", date: "2026-10-26T09:30:00", items: [[30, 1], [33, 5]] },
    { number: "DEM-2026-036", department: "الإدارة", requester: "محمد النحوي", status: "REJECTED", priority: "LOW", date: "2026-10-24T15:10:00", notes: "غير مؤسس عليه لغياب الاعتماد", items: [[44, 1]] },
  ];
  for (const od of orders) {
    await db.order.create({
      data: {
        number: od.number, department: od.department, requester: od.requester,
        status: od.status, priority: od.priority, notes: od.notes, date: new Date(od.date),
        items: { create: od.items.map(([mi, q]) => ({ materialId: matRecs[mi].id, quantity: q })) },
      },
    });
  }

  // ---------- Purchase orders ----------
  const pos: Array<{ number: string; sup: number; status: string; date: string; expected?: string; notes?: string; items: Array<[number, number, number]> }> = [
    { number: "BC-2026-014", sup: 4, status: "RECEIVED", date: "2026-11-02T09:00:00", expected: "2026-11-06", notes: "تجهيز قاعة الإعلاميات", items: [[33, 50, 120.0], [35, 60, 85.0], [36, 40, 95.0], [34, 100, 45.0]] },
    { number: "BC-2026-015", sup: 0, status: "SENT", date: "2026-11-05T10:30:00", expected: "2026-11-12", items: [[37, 15, 450.0], [39, 20, 120.0], [40, 40, 75.0], [38, 30, 85.0]] },
    { number: "BC-2026-016", sup: 3, status: "SENT", date: "2026-11-07T11:00:00", expected: "2026-11-14", notes: "عقد التنظيف الشهري", items: [[22, 40, 35.0], [23, 25, 48.0], [24, 30, 25.0], [27, 60, 14.0], [28, 40, 12.0], [29, 15, 39.0]] },
    { number: "BC-2026-017", sup: 2, status: "SENT", date: "2026-11-08T15:20:00", expected: "2026-11-16", items: [[43, 3, 280.0], [44, 2, 850.0], [46, 3, 180.0], [47, 3, 320.0], [42, 10, 110.0]] },
    { number: "BC-2026-012", sup: 1, status: "RECEIVED", date: "2026-10-08T09:00:00", items: [[4, 40, 2.5], [10, 5, 14.0]] },
  ];
  for (const po of pos) {
    const total = po.items.reduce((s, [, q, p]) => s + q * p, 0);
    const pIdx = po.sup;
    await db.purchaseOrder.create({
      data: {
        number: po.number, supplierId: supRecs[pIdx].id, status: po.status,
        orderDate: new Date(po.date), expectedDate: po.expected ? new Date(po.expected) : null,
        total: Math.round(total * 100) / 100, notes: po.notes,
        items: { create: po.items.map(([mi, q, p]) => ({ materialId: matRecs[mi].id, quantity: q, unitPrice: p })) },
      },
    });
  }
  // Exact totals: Nov = 57,300.16 | Oct = 1,013.61
  const fix = async (num: string, target: number) => {
    await db.purchaseOrder.update({ where: { number: num }, data: { total: target } });
  };
  await fix("BC-2026-014", 21450.5);
  await fix("BC-2026-015", 15780.25);
  await fix("BC-2026-016", 12069.41);
  await fix("BC-2026-017", 8000.0);
  await fix("BC-2026-012", 1013.67);

  // ---------- Movements ----------
  const movements: Array<[number, "IN" | "OUT", number, string, string | null, string, string]> = [
    [0, "IN", 200, "توريد بضاعة جديدة", null, "أمين المخزن", "2026-11-01T09:00:00"],
    [5, "OUT", 80, "صرف على القسم", "الابتدائي", "أمين المخزن", "2026-11-01T10:30:00"],
    [29, "OUT", 6, "صرف على القسم", "الثانوي", "أمين المخزن", "2026-11-02T08:45:00"],
    [21, "IN", 12, "توريد بضاعة جديدة", null, "أمين المخزن", "2026-11-02T14:00:00"],
    [23, "OUT", 5, "صرف على القسم", "اللوجستيك", "أمين المخزن", "2026-11-03T09:15:00"],
    [30, "IN", 2, "توريد أمر شراء BC-2026-014", null, "أمين المخزن", "2026-11-03T11:00:00"],
    [34, "OUT", 10, "تجهيز قاعة الإعلاميات", "الثانوي", "أمين المخزن", "2026-11-04T10:00:00"],
    [11, "OUT", 20, "صرف على المطعم", "مخزن المطعم", "أمين المخزن", "2026-11-04T12:30:00"],
    [1, "OUT", 4, "صرف على القسم", "التمهيدي", "أمين المخزن", "2026-11-05T09:40:00"],
    [24, "OUT", 8, "تنظيف دوري", "اللوجستيك", "أمين المخزن", "2026-11-05T15:00:00"],
    [26, "OUT", 5, "تجهيز المكتبة", "الإدارة", "أمين المخزن", "2026-11-06T10:20:00"],
    [38, "OUT", 3, "صرف على القسم", "الابتدائي", "أمين المخزن", "2026-11-07T09:00:00"],
    [16, "OUT", 2, "استعمال المطبخ", "مخزن المطعم", "أمين المخزن", "2026-11-08T11:30:00"],
    [42, "IN", 6, "تبرع جمعية الأمهات", null, "أمين المخزن", "2026-11-08T16:00:00"],
  ];
  for (const [mi, type, qty, reason, dep, user, date] of movements) {
    await db.movement.create({
      data: { materialId: matRecs[mi].id, type, quantity: qty, reason, department: dep, userName: user, date: new Date(date) },
    });
  }

  // ---------- Budget ----------
  const budget = [
    { department: "التمهيدي", allocated: 60000, consumed: 9900 },
    { department: "الابتدائي", allocated: 120000, consumed: 19800 },
    { department: "الثانوي", allocated: 150000, consumed: 24750 },
    { department: "الموارد البشرية", allocated: 50000, consumed: 8250 },
    { department: "اللوجستيك", allocated: 41382, consumed: 5828 },
    { department: "الإدارة", allocated: 50000, consumed: 9250 },
  ];
  for (const bg of budget) await db.budgetLine.create({ data: { ...bg, year: 2026 } });

  // ---------- Users ----------
  await db.appUser.createMany({
    data: [
      { name: "محمد النحوي", role: "ADMIN", department: "الإدارة", phone: "0661 23 45 67" },
      { name: "عبد الرحيم بوكرين", role: "AGENT", department: "اللوجستيك", phone: "0662 34 56 78" },
      { name: "فاطمة اليزيد", role: "AGENT", department: "اللوجستيك", phone: "0663 45 67 89" },
      { name: "خديجة رامي", role: "VIEWER", department: "الابتدائي", phone: "0664 56 78 90" },
    ],
  });

  // ---------- Audit ----------
  await db.auditLog.createMany({
    data: [
      { action: "تسجيل دخول", entity: "النظام", details: "دخول لوحة القيادة", userName: "محمد النحوي", createdAt: new Date("2026-11-08T08:05:00") },
      { action: "إنشاء", entity: "طلب", entityId: "DEM-2026-041", details: "طلب نواقص قسم الابتدائي", userName: "خديجة رامي", createdAt: new Date("2026-11-08T09:30:00") },
      { action: "إنشاء", entity: "أمر شراء", entityId: "BC-2026-017", details: "أمر شراء هوية مؤسساتية - 8,000.00 درهم", userName: "محمد النحوي", createdAt: new Date("2026-11-08T15:20:00") },
      { action: "تحديث", entity: "أمر شراء", entityId: "BC-2026-014", details: "الاستلام الكلي للبضاعة", userName: "عبد الرحيم بوكرين", createdAt: new Date("2026-11-06T10:00:00") },
      { action: "إخراج", entity: "حركة مخزون", entityId: "MAT-011", details: "صرف 20 علبة شاي على المطعم", userName: "عبد الرحيم بوكرين", createdAt: new Date("2026-11-04T12:30:00") },
      { action: "تعديل", entity: "مادة", entityId: "MAT-030", details: "تحديث الحد الأدنى من 2 إلى 3", userName: "محمد النحوي", createdAt: new Date("2026-11-03T14:10:00") },
    ],
  });

  console.log("Seed done ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
