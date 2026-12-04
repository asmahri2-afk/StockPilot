import { db } from "@/lib/db";

/**
 * Unified table model shared by the Excel (.xlsx) and PDF generators so both
 * download formats stay perfectly consistent (same titles, columns, colors
 * and status labels).
 */

export type CellType = "text" | "num" | "money" | "pct";
export type Tone = "green" | "amber" | "red" | "blue" | "gray";

export type Cell = {
  v: string | number;
  tone?: Tone;
  /** Excel فقط: مُعرّف المادة التي ستُضمَّن صورتها في هذه الخلية */
  image?: string;
};

export type Column = {
  ar: string;
  fr: string;
  type: CellType;
  /** relative width for Excel / PDF layout */
  w: number;
  /** العمود يظهر في Excel فقط (مثل عمود الصورة) ويُحذف من PDF */
  excelOnly?: boolean;
};

export type TableModel = {
  key: string;
  titleAr: string;
  titleFr: string;
  orientation: "portrait" | "landscape";
  columns: Column[];
  rows: Cell[][];
  /** column indexes to sum in the totals row */
  sumCols?: number[];
  /** overall percentage for the totals row (budget) */
  totalPctCol?: number;
  /** colored KPI cards rendered above the table (periodic reports) */
  kpis?: Kpi[];
};

export type Lang = "ar" | "fr";

/** colored KPI summary card (label + value) shared by Excel & PDF */
export type Kpi = {
  ar: string;
  fr: string;
  value: string;
  tone: Tone;
};

/** period selector sent from the UI (all values optional, ISO strings) */
export type Period = { date?: string; month?: string; year?: string };

const money = (n: number) => Math.round(n * 100) / 100;
const dt = (d: Date) => d.toLocaleDateString("fr-FR");
const dtt = (d: Date) => d.toLocaleDateString("fr-FR") + " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
/** delivery duration text: «2ي 04:30» (ar) / «2j 04:30» (fr) */
const dur = (lang: Lang, from: Date, to: Date) => {
  const t = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
  const p2 = (x: number) => String(x).padStart(2, "0");
  return `${d > 0 ? d + (lang === "fr" ? "j " : "ي ") : ""}${p2(h)}:${p2(m)}`;
};

const T = {
  materials: { ar: "جرد المواد والمخزون", fr: "Articles & stock" },
  orders: { ar: "الطلبات الداخلية", fr: "Demandes internes" },
  "purchase-orders": { ar: "أوامر الشراء", fr: "Bons de commande" },
  movements: { ar: "حركات المخزون", fr: "Mouvements de stock" },
  budget: { ar: "الميزانية حسب الأقسام", fr: "Budget par département" },
  audit: { ar: "سجل التدقيق", fr: "Journal d'audit" },
  "report-daily": { ar: "التقرير اليومي", fr: "Rapport quotidien" },
  "report-monthly": { ar: "التقرير الشهري", fr: "Rapport mensuel" },
  "report-yearly": { ar: "التقرير السنوي", fr: "Rapport annuel" },
} as const;

export type ExportType = keyof typeof T;
export const EXPORT_TYPES = Object.keys(T) as ExportType[];

export function isExportType(t: string): t is ExportType {
  return (EXPORT_TYPES as string[]).includes(t);
}

export function modelTitle(key: ExportType, lang: Lang): string {
  return lang === "fr" ? T[key].fr : T[key].ar;
}

/* ------------------------------ status helpers ----------------------------- */

const st = (lang: Lang, ar: string, fr: string, tone: Tone): Cell => ({
  v: lang === "fr" ? fr : ar,
  tone,
});

/* ----------------------------- period helpers ------------------------------ */

const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو", "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر"];
const MONTHS_FR = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export function periodLabel(lang: Lang, period?: Period): string {
  const fr = lang === "fr";
  if (period?.date && /^\d{4}-\d{2}-\d{2}$/.test(period.date)) return period.date.split("-").reverse().join("/");
  if (period?.month && /^\d{4}-\d{2}$/.test(period.month)) {
    const [y, m] = period.month.split("-").map(Number);
    return `${fr ? MONTHS_FR[m - 1] : MONTHS_AR[m - 1]} ${y}`;
  }
  if (period?.year && /^\d{4}$/.test(period.year)) return period.year;
  if (period?.date) return period.date;
  if (period?.month) return period.month;
  if (period?.year) return period.year;
  return fr ? "—" : "—";
}

export function periodFileName(period?: Period): string {
  if (period?.date && /^\d{4}-\d{2}-\d{2}$/.test(period.date)) return period.date;
  if (period?.month && /^\d{4}-\d{2}$/.test(period.month)) return period.month;
  if (period?.year && /^\d{4}$/.test(period.year)) return period.year;
  return "";
}

/** money string shared across KPI cards */
const madStr = (n: number, lang: Lang) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} ${lang === "fr" ? "DH" : "درهم"}`;

export async function buildModel(type: ExportType, lang: Lang, period?: Period): Promise<TableModel> {
  const fr = lang === "fr";

  if (type === "materials") {
    const mats = await db.material.findMany({ include: { supplier: true }, orderBy: { code: "asc" } });
    const rows: Cell[][] = mats.map((m) => [
      { v: m.code },
      { v: m.name },
      { v: "", image: m.id },
      { v: m.category },
      { v: m.unit },
      { v: m.quantity },
      { v: m.minStock },
      { v: money(m.unitPrice) },
      { v: money(m.quantity * m.unitPrice) },
      { v: m.location ?? "" },
      { v: m.supplier?.name ?? "" },
      m.quantity === 0
        ? st(lang, "نافد", "Épuisé", "red")
        : m.quantity <= m.minStock
          ? st(lang, "منخفض", "Bas", "amber")
          : st(lang, "متوفر", "Disponible", "green"),
    ]);
    return {
      key: type,
      titleAr: T.materials.ar,
      titleFr: T.materials.fr,
      orientation: "landscape",
      columns: [
        { ar: "الرمز", fr: "Code", type: "text", w: 12 },
        { ar: "الاسم", fr: "Désignation", type: "text", w: 30 },
        { ar: "الصورة", fr: "Photo", type: "text", w: 12, excelOnly: true },
        { ar: "الفئة", fr: "Catégorie", type: "text", w: 15 },
        { ar: "الوحدة", fr: "Unité", type: "text", w: 9 },
        { ar: "الكمية", fr: "Quantité", type: "num", w: 9 },
        { ar: "الحد الأدنى", fr: "Seuil min.", type: "num", w: 10 },
        { ar: "الثمن الوحدوي (درهم)", fr: "Prix unitaire (DH)", type: "money", w: 14 },
        { ar: "القيمة الإجمالية (درهم)", fr: "Valeur totale (DH)", type: "money", w: 15 },
        { ar: "الموقع", fr: "Emplacement", type: "text", w: 12 },
        { ar: "المورد", fr: "Fournisseur", type: "text", w: 16 },
        { ar: "الحالة", fr: "Statut", type: "text", w: 11 },
      ],
      rows,
      sumCols: [5, 8],
    };
  }

  if (type === "orders") {
    const orders = await db.order.findMany({ include: { items: { include: { material: true } } }, orderBy: { date: "desc" } });
    const rows: Cell[][] = orders.map((o) => [
      { v: o.number },
      { v: o.department },
      { v: o.requester },
      o.status === "PENDING"
        ? st(lang, "معلق", "En attente", "amber")
        : o.status === "APPROVED"
          ? st(lang, "موافق عليه", "Approuvée", "blue")
          : o.status === "DELIVERED"
            ? st(lang, "مسلَّم", "Livrée", "green")
            : st(lang, "مرفوض", "Refusée", "red"),
      o.priority === "URGENT"
        ? st(lang, "عاجل", "Urgent", "red")
        : o.priority === "LOW"
          ? st(lang, "منخفضة", "Basse", "gray")
          : st(lang, "عادية", "Normale", "blue"),
      { v: dt(o.date) },
      o.status === "DELIVERED" && o.deliveredAt
        ? { v: dur(lang, o.date, o.deliveredAt) }
        : { v: "—" },
      { v: o.items.map((it) => `${it.material.name} (${it.quantity})`).join(" ، ") },
      { v: o.items.length },
    ]);
    return {
      key: type,
      titleAr: T.orders.ar,
      titleFr: T.orders.fr,
      orientation: "landscape",
      columns: [
        { ar: "رقم الطلب", fr: "N° demande", type: "text", w: 13 },
        { ar: "القسم", fr: "Département", type: "text", w: 14 },
        { ar: "مقدم الطلب", fr: "Demandeur", type: "text", w: 16 },
        { ar: "الحالة", fr: "Statut", type: "text", w: 11 },
        { ar: "الأولوية", fr: "Priorité", type: "text", w: 10 },
        { ar: "التاريخ", fr: "Date", type: "text", w: 11 },
        { ar: "مدة التسليم", fr: "Délai de livraison", type: "text", w: 12 },
        { ar: "المواد", fr: "Articles", type: "text", w: 42 },
        { ar: "عدد المواد", fr: "Nb articles", type: "num", w: 10 },
      ],
      rows,
      sumCols: [8],
    };
  }

  if (type === "purchase-orders") {
    const pos = await db.purchaseOrder.findMany({ include: { supplier: true, items: { include: { material: true } }, invoice: { select: { fileName: true } } }, orderBy: { orderDate: "desc" } });
    const rows: Cell[][] = pos.map((p) => [
      { v: p.number },
      { v: p.supplier.name },
      p.status === "RECEIVED"
        ? st(lang, "مُستلَم", "Reçu", "green")
        : p.status === "SENT"
          ? st(lang, "مُرسَل", "Envoyé", "blue")
          : p.status === "CANCELLED"
            ? st(lang, "ملغى", "Annulé", "red")
            : st(lang, "مسودة", "Brouillon", "amber"),
      { v: dt(p.orderDate) },
      { v: p.expectedDate ? dt(p.expectedDate) : "" },
      { v: money(p.total) },
      p.invoice
        ? st(lang, "مرفقة ✓", "Jointe ✓", "green")
        : st(lang, "غير مرفقة", "Non jointe", "red"),
      { v: p.items.map((it) => `${it.material.name} (${it.quantity}×${money(it.unitPrice)})`).join(" ، ") },
    ]);
    return {
      key: type,
      titleAr: T["purchase-orders"].ar,
      titleFr: T["purchase-orders"].fr,
      orientation: "landscape",
      columns: [
        { ar: "رقم الأمر", fr: "N° bon", type: "text", w: 14 },
        { ar: "المورد", fr: "Fournisseur", type: "text", w: 18 },
        { ar: "الحالة", fr: "Statut", type: "text", w: 11 },
        { ar: "تاريخ الأمر", fr: "Date du bon", type: "text", w: 12 },
        { ar: "التسليم المتوقع", fr: "Livraison prévue", type: "text", w: 13 },
        { ar: "المجموع (درهم)", fr: "Total (DH)", type: "money", w: 13 },
        { ar: "الفاتورة", fr: "Facture", type: "text", w: 12 },
        { ar: "المواد", fr: "Articles", type: "text", w: 42 },
      ],
      rows,
      sumCols: [5],
    };
  }

  if (type === "movements") {
    const mvs = await db.movement.findMany({ include: { material: true }, orderBy: { date: "desc" } });
    const rows: Cell[][] = mvs.map((m) => [
      { v: dtt(m.date) },
      m.type === "IN" ? st(lang, "دخول", "Entrée", "green") : st(lang, "إخراج", "Sortie", "red"),
      { v: m.material.name },
      { v: m.material.code },
      { v: m.quantity },
      { v: m.material.unit },
      { v: money(m.quantity * m.material.unitPrice) },
      { v: m.reason ?? "" },
      { v: m.department ?? "" },
      { v: m.userName },
    ]);
    return {
      key: type,
      titleAr: T.movements.ar,
      titleFr: T.movements.fr,
      orientation: "landscape",
      columns: [
        { ar: "التاريخ", fr: "Date", type: "text", w: 16 },
        { ar: "النوع", fr: "Type", type: "text", w: 9 },
        { ar: "المادة", fr: "Article", type: "text", w: 28 },
        { ar: "الرمز", fr: "Code", type: "text", w: 11 },
        { ar: "الكمية", fr: "Quantité", type: "num", w: 9 },
        { ar: "الوحدة", fr: "Unité", type: "text", w: 9 },
        { ar: "القيمة (درهم)", fr: "Valeur (DH)", type: "money", w: 12 },
        { ar: "السبب", fr: "Motif", type: "text", w: 24 },
        { ar: "القسم", fr: "Département", type: "text", w: 13 },
        { ar: "المستخدم", fr: "Utilisateur", type: "text", w: 13 },
      ],
      rows,
      sumCols: [4, 6],
    };
  }

  if (type === "budget") {
    const lines = await db.budgetLine.findMany({ orderBy: { allocated: "desc" } });
    const alloc = lines.reduce((s, b) => s + b.allocated, 0);
    const cons = lines.reduce((s, b) => s + b.consumed, 0);
    const rows: Cell[][] = lines.map((b) => [
      { v: b.department },
      { v: money(b.allocated) },
      { v: money(b.consumed) },
      { v: money(b.allocated - b.consumed) },
      { v: Math.round((b.consumed / (b.allocated || 1)) * 1000) / 10 },
      { v: b.year },
    ]);
    return {
      key: type,
      titleAr: T.budget.ar,
      titleFr: T.budget.fr,
      orientation: "portrait",
      columns: [
        { ar: "القسم", fr: "Département", type: "text", w: 22 },
        { ar: "المخصص (درهم)", fr: "Alloué (DH)", type: "money", w: 16 },
        { ar: "المستهلك (درهم)", fr: "Consommé (DH)", type: "money", w: 16 },
        { ar: "المتبقي (درهم)", fr: "Restant (DH)", type: "money", w: 16 },
        { ar: "نسبة الاستهلاك %", fr: "Consommation %", type: "pct", w: 14 },
        { ar: "السنة", fr: "Année", type: "num", w: 9 },
      ],
      rows,
      sumCols: [1, 2, 3],
      totalPctCol: 4,
    };
  }

  /* ============================ PERIODIC REPORTS ============================ */

  if (type === "report-daily") {
    const base = period?.date && /^\d{4}-\d{2}-\d{2}$/.test(period.date) ? period.date : new Date().toISOString().slice(0, 10);
    const [yy, mm, dd] = base.split("-").map(Number);
    const start = new Date(yy, mm - 1, dd, 0, 0, 0);
    const end = new Date(yy, mm - 1, dd, 23, 59, 59);

    const [mvs, newOrders] = await Promise.all([
      db.movement.findMany({ where: { date: { gte: start, lte: end } }, include: { material: true }, orderBy: { date: "asc" } }),
      db.order.findMany({ where: { date: { gte: start, lte: end } } }),
    ]);

    const ins = mvs.filter((m) => m.type === "IN");
    const outs = mvs.filter((m) => m.type === "OUT");
    const inVal = ins.reduce((s, m) => s + m.quantity * m.material.unitPrice, 0);
    const outVal = outs.reduce((s, m) => s + m.quantity * m.material.unitPrice, 0);
    const touched = new Set(mvs.map((m) => m.materialId)).size;

    const rows: Cell[][] = mvs.map((m) => [
      { v: dtt(m.date) },
      m.type === "IN" ? st(lang, "دخول", "Entrée", "green") : st(lang, "إخراج", "Sortie", "red"),
      { v: m.material.name },
      { v: m.material.code },
      { v: m.quantity },
      { v: m.material.unit },
      { v: money(m.quantity * m.material.unitPrice) },
      { v: m.reason ?? "" },
      { v: m.department ?? "" },
      { v: m.userName },
    ]);

    const d = periodLabel(lang, { date: base });
    return {
      key: type,
      titleAr: `${T["report-daily"].ar} — ${d}`,
      titleFr: `${T["report-daily"].fr} — ${d}`,
      orientation: "landscape",
      columns: [
        { ar: "التاريخ والوقت", fr: "Date & heure", type: "text", w: 16 },
        { ar: "النوع", fr: "Type", type: "text", w: 9 },
        { ar: "المادة", fr: "Article", type: "text", w: 28 },
        { ar: "الرمز", fr: "Code", type: "text", w: 11 },
        { ar: "الكمية", fr: "Quantité", type: "num", w: 9 },
        { ar: "الوحدة", fr: "Unité", type: "text", w: 9 },
        { ar: "القيمة (درهم)", fr: "Valeur (DH)", type: "money", w: 12 },
        { ar: "السبب", fr: "Motif", type: "text", w: 22 },
        { ar: "القسم", fr: "Département", type: "text", w: 13 },
        { ar: "المستخدم", fr: "Utilisateur", type: "text", w: 13 },
      ],
      rows,
      sumCols: [4, 6],
      kpis: [
        { ar: "حركات الدخول", fr: "Entrées", value: `${ins.length} • ${madStr(inVal, lang)}`, tone: "green" },
        { ar: "حركات الإخراج", fr: "Sorties", value: `${outs.length} • ${madStr(outVal, lang)}`, tone: "red" },
        { ar: "مواد تم تحريكها", fr: "Articles concernés", value: String(touched), tone: "blue" },
        { ar: "طلبات جديدة", fr: "Nouvelles demandes", value: String(newOrders.length), tone: "amber" },
      ],
    };
  }

  if (type === "report-monthly") {
    const base = period?.month && /^\d{4}-\d{2}$/.test(period.month) ? period.month : new Date().toISOString().slice(0, 7);
    const [yy, mm] = base.split("-").map(Number);
    const start = new Date(yy, mm - 1, 1, 0, 0, 0);
    const end = new Date(yy, mm, 0, 23, 59, 59);

    const [mvs, pos, ords, mats, budget] = await Promise.all([
      db.movement.findMany({ where: { date: { gte: start, lte: end } }, include: { material: true } }),
      db.purchaseOrder.findMany({ where: { orderDate: { gte: start, lte: end } } }),
      db.order.findMany({ where: { date: { gte: start, lte: end } } }),
      db.material.findMany(),
      db.budgetLine.findMany(),
    ]);

    const inVal = mvs.filter((m) => m.type === "IN").reduce((s, m) => s + m.quantity * m.material.unitPrice, 0);
    const outVal = mvs.filter((m) => m.type === "OUT").reduce((s, m) => s + m.quantity * m.material.unitPrice, 0);
    const poTotal = pos.reduce((s, p) => s + p.total, 0);
    const lowStock = mats.filter((m) => m.quantity <= m.minStock).length;
    const alloc = budget.reduce((s, b) => s + b.allocated, 0);
    const cons = budget.reduce((s, b) => s + b.consumed, 0);

    // per-material aggregation for the month
    const agg = new Map<string, { inQ: number; inV: number; outQ: number; outV: number }>();
    for (const m of mvs) {
      const a = agg.get(m.materialId) ?? { inQ: 0, inV: 0, outQ: 0, outV: 0 };
      if (m.type === "IN") {
        a.inQ += m.quantity;
        a.inV += m.quantity * m.material.unitPrice;
      } else {
        a.outQ += m.quantity;
        a.outV += m.quantity * m.material.unitPrice;
      }
      agg.set(m.materialId, a);
    }
    const touched = mats.filter((m) => agg.has(m.id)).sort((a, b) => (agg.get(b.id)!.outV + agg.get(b.id)!.inV) - (agg.get(a.id)!.outV + agg.get(a.id)!.inV));

    const rows: Cell[][] = touched.map((m) => {
      const a = agg.get(m.id)!;
      return [
        { v: m.name },
        { v: m.code },
        { v: m.category },
        { v: m.unit },
        { v: a.inQ },
        { v: money(a.inV) },
        { v: a.outQ },
        { v: money(a.outV) },
        { v: m.quantity },
        m.quantity === 0 ? st(lang, "نافد", "Épuisé", "red") : m.quantity <= m.minStock ? st(lang, "منخفض", "Bas", "amber") : st(lang, "متوفر", "Disponible", "green"),
      ];
    });

    const lbl = periodLabel(lang, { month: base });
    return {
      key: type,
      titleAr: `${T["report-monthly"].ar} — ${lbl}`,
      titleFr: `${T["report-monthly"].fr} — ${lbl}`,
      orientation: "landscape",
      columns: [
        { ar: "المادة", fr: "Article", type: "text", w: 28 },
        { ar: "الرمز", fr: "Code", type: "text", w: 11 },
        { ar: "الفئة", fr: "Catégorie", type: "text", w: 14 },
        { ar: "الوحدة", fr: "Unité", type: "text", w: 9 },
        { ar: "كمية الدخول", fr: "Qté entrée", type: "num", w: 11 },
        { ar: "قيمة الدخول (درهم)", fr: "Valeur entrée (DH)", type: "money", w: 14 },
        { ar: "كمية الإخراج", fr: "Qté sortie", type: "num", w: 11 },
        { ar: "قيمة الإخراج (درهم)", fr: "Valeur sortie (DH)", type: "money", w: 14 },
        { ar: "الرصيد الحالي", fr: "Stock actuel", type: "num", w: 11 },
        { ar: "الحالة", fr: "Statut", type: "text", w: 11 },
      ],
      rows,
      sumCols: [4, 5, 6, 7],
      kpis: [
        { ar: "قيمة الدخول", fr: "Valeur des entrées", value: madStr(inVal, lang), tone: "green" },
        { ar: "قيمة الإخراج", fr: "Valeur des sorties", value: madStr(outVal, lang), tone: "red" },
        { ar: "مشتريات الشهر", fr: "Achats du mois", value: madStr(poTotal, lang), tone: "blue" },
        { ar: "استهلاك الميزانية", fr: "Budget consommé", value: alloc > 0 ? `${Math.round((cons / alloc) * 1000) / 10}%` : "—", tone: "amber" },
        { ar: "مواد تحت الحد", fr: "Sous le seuil", value: String(lowStock), tone: "red" },
        { ar: "طلبات جديدة", fr: "Nouvelles demandes", value: String(ords.length), tone: "gray" },
      ],
    };
  }

  if (type === "report-yearly") {
    const base = period?.year && /^\d{4}$/.test(period.year) ? Number(period.year) : new Date().getFullYear();
    const start = new Date(base, 0, 1, 0, 0, 0);
    const end = new Date(base, 11, 31, 23, 59, 59);

    const [mvs, pos, ords, budget, mats] = await Promise.all([
      db.movement.findMany({ where: { date: { gte: start, lte: end } }, include: { material: true } }),
      db.purchaseOrder.findMany({ where: { orderDate: { gte: start, lte: end } } }),
      db.order.findMany({ where: { date: { gte: start, lte: end } } }),
      db.budgetLine.findMany(),
      db.material.findMany(),
    ]);

    const alloc = budget.reduce((s, b) => s + b.allocated, 0);
    const cons = budget.reduce((s, b) => s + b.consumed, 0);
    const invValue = mats.reduce((s, m) => s + m.quantity * m.unitPrice, 0);

    // per-month aggregation
    const byMonth = Array.from({ length: 12 }, () => ({ inN: 0, inV: 0, outN: 0, outV: 0 }));
    for (const m of mvs) {
      const mi = m.date.getMonth();
      const b = byMonth[mi];
      if (m.type === "IN") {
        b.inN += 1;
        b.inV += m.quantity * m.material.unitPrice;
      } else {
        b.outN += 1;
        b.outV += m.quantity * m.material.unitPrice;
      }
    }
    const poByMonth = Array.from({ length: 12 }, () => ({ n: 0, total: 0 }));
    for (const p of pos) {
      const mi = p.orderDate.getMonth();
      poByMonth[mi].n += 1;
      poByMonth[mi].total += p.total;
    }
    const ordsByMonth = Array.from({ length: 12 }, () => 0);
    for (const o of ords) ordsByMonth[o.date.getMonth()] += 1;

    const rows: Cell[][] = byMonth.map((b, i) => [
      { v: lang === "fr" ? MONTHS_FR[i] : MONTHS_AR[i] },
      { v: b.inN },
      { v: money(b.inV) },
      { v: b.outN },
      { v: money(b.outV) },
      { v: poByMonth[i].n },
      { v: money(poByMonth[i].total) },
      { v: ordsByMonth[i] },
      { v: money(b.inV - b.outV) },
    ]);

    const yLabel = String(base);
    return {
      key: type,
      titleAr: `${T["report-yearly"].ar} — ${yLabel}`,
      titleFr: `${T["report-yearly"].fr} — ${yLabel}`,
      orientation: "landscape",
      columns: [
        { ar: "الشهر", fr: "Mois", type: "text", w: 12 },
        { ar: "عمليات الدخول", fr: "Opérations d'entrée", type: "num", w: 13 },
        { ar: "قيمة الدخول (درهم)", fr: "Valeur entrée (DH)", type: "money", w: 15 },
        { ar: "عمليات الإخراج", fr: "Opérations de sortie", type: "num", w: 13 },
        { ar: "قيمة الإخراج (درهم)", fr: "Valeur sortie (DH)", type: "money", w: 15 },
        { ar: "أوامر الشراء", fr: "Bons de commande", type: "num", w: 12 },
        { ar: "قيمة المشتريات (درهم)", fr: "Achats (DH)", type: "money", w: 16 },
        { ar: "الطلبات الداخلية", fr: "Demandes internes", type: "num", w: 12 },
        { ar: "الرصيد الصافي (درهم)", fr: "Solde net (DH)", type: "money", w: 15 },
      ],
      rows,
      sumCols: [1, 2, 3, 4, 5, 6, 7, 8],
      kpis: [
        { ar: "إجمالي المشتريات", fr: "Achats totaux", value: madStr(poByMonth.reduce((s, p) => s + p.total, 0), lang), tone: "blue" },
        { ar: "قيمة الدخول", fr: "Valeur des entrées", value: madStr(byMonth.reduce((s, b) => s + b.inV, 0), lang), tone: "green" },
        { ar: "قيمة الإخراج", fr: "Valeur des sorties", value: madStr(byMonth.reduce((s, b) => s + b.outV, 0), lang), tone: "red" },
        { ar: "استهلاك الميزانية", fr: "Budget consommé", value: alloc > 0 ? `${Math.round((cons / alloc) * 1000) / 10}%` : "—", tone: "amber" },
        { ar: "قيمة المخزون", fr: "Valeur du stock", value: madStr(invValue, lang), tone: "gray" },
      ],
    };
  }

  // audit
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  const rows: Cell[][] = logs.map((l) => [
    { v: dtt(l.createdAt) },
    { v: l.action },
    { v: l.entity },
    { v: l.entityId ?? "" },
    { v: l.details ?? "" },
    { v: l.userName },
  ]);
  return {
    key: "audit",
    titleAr: T.audit.ar,
    titleFr: T.audit.fr,
    orientation: "landscape",
    columns: [
      { ar: "التاريخ", fr: "Date", type: "text", w: 16 },
      { ar: "الإجراء", fr: "Action", type: "text", w: 12 },
      { ar: "الكيان", fr: "Entité", type: "text", w: 14 },
      { ar: "المعرّف", fr: "ID", type: "text", w: 10 },
      { ar: "التفاصيل", fr: "Détails", type: "text", w: 48 },
      { ar: "المستخدم", fr: "Utilisateur", type: "text", w: 14 },
    ],
    rows,
  };
}

/** Total row label */
export function totalsLabel(lang: Lang): string {
  return lang === "fr" ? "TOTAL" : "المجموع";
}
