/**
 * بادئات أكواد المواد حسب الفئة — المصدر الوحيد للاتفاقية في كل التطبيق
 * (الإنشاء اليدوي، الاستيراد من Excel، وإعادة الترميز الجماعي).
 *
 * أمثلة:  Papeterie → PAP-001   |   Informatique & Audiovisuel → INF-001
 */
export const CATEGORY_PREFIXES: Record<string, string> = {
  "Papeterie & Fournitures de bureau": "PAP",
  "Informatique & Audiovisuel": "INF",
  "Électricité & Maintenance": "ELE",
  "Cuisine & Restauration": "CUI",
  "Nettoyage & Hygiène": "NET",
  "Pharmacie & Premiers secours": "PHA",
  "Matériel de sport": "SPO",
  "Matériel pédagogique & artistique": "PED",
  "Identité institutionnelle & Décoration": "IDE",
  "Administration & Logistique": "ADM",
  Menuiserie: "MEN",
  "Plomberie & Sanitaire": "PLO",
  Vêtements: "VET",
  "Activité scolaire": "ACT",
  Divers: "DIV",
  متنوع: "DIV",
};

/** بادئة الفئة — أي فئة غير معروفة تحصل على DIV */
export function prefixFor(category: string): string {
  return CATEGORY_PREFIXES[category] ?? "DIV";
}

/** كود كامل مُصفّف: PAP-007 */
export function codeFor(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(3, "0")}`;
}

/** استخراج (بادئة، رقم) من كود مثل PAP-007 — null إن لم يطابق النمط */
export function parseCode(code: string): { prefix: string; n: number } | null {
  const m = /^([A-Z]{2,5})-(\d+)$/.exec(code);
  return m ? { prefix: m[1], n: Number(m[2]) } : null;
}
