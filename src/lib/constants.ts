export const CATEGORIES = [
  "قرطاسية",
  "مطبخ",
  "رياضة",
  "تنظيف",
  "إعلاميات",
  "مواد تربوية",
  "هوية مؤسساتية",
  "مكتبية",
] as const;

export const CATEGORY_EMOJI: Record<string, string> = {
  "قرطاسية": "✏️",
  "مطبخ": "🍳",
  "رياضة": "⚽",
  "تنظيف": "🧼",
  "إعلاميات": "💻",
  "مواد تربوية": "📚",
  "هوية مؤسساتية": "🏫",
  "مكتبية": "🗂️",
};

export const UNITS = ["قطعة", "علبة", "رزمة", "قنينة", "كيلوغرام", "لفة", "صندوق", "متر"] as const;

export const DEPARTMENTS = [
  "التمهيدي",
  "الابتدائي",
  "الثانوي",
  "الإدارة",
  "اللوجستيك",
  "الموارد البشرية",
  "مخزن المطعم",
  "الرياضة",
] as const;

export const CHART_COLORS = ["#16a34a", "#0d9488", "#d97706", "#ea580c", "#65a30d", "#059669", "#b45309", "#0f766e"];

/** رابط صورة المنتوج — v = نسخة التحديث لكسر التخزين المؤقت */
export const materialImageUrl = (id: string, v: number | null | undefined) => `/api/materials/${id}/image?v=${v ?? 0}`;

export const fmtMAD = (n: number, dec = 2) =>
  `${n.toLocaleString("fr-MA", { minimumFractionDigits: dec, maximumFractionDigits: dec })} درهم`;

export const fmtNum = (n: number) => n.toLocaleString("fr-MA");

export const fmtPct = (n: number, dec = 1) =>
  `${n.toLocaleString("fr-MA", { minimumFractionDigits: dec, maximumFractionDigits: dec })}٪`;

export const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("ar-MA", { day: "2-digit", month: "2-digit", year: "numeric" });

export const fmtDateTime = (d: string | Date) =>
  new Date(d).toLocaleString("ar-MA", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const ORDER_STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "معلق", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  APPROVED: { label: "موافق عليه", cls: "bg-green-100 text-green-800 border-green-200" },
  DELIVERED: { label: "مسلَّم", cls: "bg-teal-100 text-teal-800 border-teal-200" },
  REJECTED: { label: "مرفوض", cls: "bg-red-100 text-red-700 border-red-200" },
};

export const PO_STATUS: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: "مسودة", cls: "bg-stone-100 text-stone-700 border-stone-200" },
  SENT: { label: "مُرسَل", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  RECEIVED: { label: "مُستلَم", cls: "bg-green-100 text-green-800 border-green-200" },
  CANCELLED: { label: "ملغى", cls: "bg-red-100 text-red-700 border-red-200" },
};

export const PRIORITY: Record<string, { label: string; cls: string }> = {
  URGENT: { label: "عاجل", cls: "bg-red-100 text-red-700 border-red-200" },
  NORMAL: { label: "عادية", cls: "bg-stone-100 text-stone-600 border-stone-200" },
  LOW: { label: "منخفضة", cls: "bg-stone-100 text-stone-500 border-stone-200" },
};

export const ROLE: Record<string, { label: string; cls: string }> = {
  ADMIN: { label: "مدير النظام", cls: "bg-green-100 text-green-800 border-green-200" },
  AGENT: { label: "أمين مخزن", cls: "bg-teal-100 text-teal-800 border-teal-200" },
  VIEWER: { label: "مستعرض", cls: "bg-stone-100 text-stone-600 border-stone-200" },
};
