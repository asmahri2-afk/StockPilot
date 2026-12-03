/* Generate sample daily-report exports (Excel + PDF, AR & FR) to verify
 * the new official AL AMINE logo branding. Run: bun scripts/gen_samples.ts */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildExcel } from "../src/lib/export-excel";
import { buildPdf } from "../src/lib/export-pdf";
import type { TableModel, Cell } from "../src/lib/export-model";

const OUT = path.join(process.cwd(), "download", "نماذج_التصدير");
mkdirSync(OUT, { recursive: true });

const st = (v: string, tone: Cell extends { tone?: infer T } ? T : never): Cell => ({ v, tone });

const model: TableModel = {
  key: "report-daily",
  titleAr: "التقرير اليومي — 09/11/2026",
  titleFr: "Rapport quotidien — 09/11/2026",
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
  rows: [
    [{ v: "09/11/2026 08:15" }, st("دخول", "green"), { v: "ورق A4 - 80غ" }, { v: "MAT-001" }, { v: 50 }, { v: "رزمة" }, { v: 2125 }, { v: "توريد بداية الأسبوع" }, { v: "المخزن أ" }, { v: "GOUGLOU LAHCEN" }],
    [{ v: "09/11/2026 09:40" }, st("إخراج", "red"), { v: "طبشور أبيض (علبة)" }, { v: "MAT-002" }, { v: 6 }, { v: "علبة" }, { v: 90 }, { v: "تجهيز قاعة المحاضرات" }, { v: "الابتدائي" }, { v: "GOUGLOU LAHCEN" }],
    [{ v: "09/11/2026 10:22" }, st("دخول", "green"), { v: "أقلام جافة (علبة)" }, { v: "MAT-003" }, { v: 20 }, { v: "علبة" }, { v: 340 }, { v: "توريدات مكتبية" }, { v: "الإدارة" }, { v: "GOUGLOU LAHCEN" }],
    [{ v: "09/11/2026 11:05" }, st("إخراج", "red"), { v: "ورق A4 - 80غ" }, { v: "MAT-001" }, { v: 8 }, { v: "رزمة" }, { v: 340 }, { v: "امتحانات المراقبة المستمرة" }, { v: "الثانوي" }, { v: "GOUGLOU LAHCEN" }],
    [{ v: "09/11/2026 12:30" }, st("إخراج", "red"), { v: "حبر طابعة أسود" }, { v: "MAT-004" }, { v: 2 }, { v: "خرطوشة" }, { v: 1150 }, { v: "طباعة وثائق التدبير" }, { v: "الإدارة" }, { v: "GOUGLOU LAHCEN" }],
  ],
  sumCols: [4, 6],
  kpis: [
    { ar: "حركات الدخول", fr: "Entrées", value: "2 • 2 465 درهم", tone: "green" },
    { ar: "حركات الإخراج", fr: "Sorties", value: "3 • 1 580 درهم", tone: "red" },
    { ar: "مواد تم تحريكها", fr: "Articles concernés", value: "4", tone: "blue" },
    { ar: "طلبات جديدة", fr: "Nouvelles demandes", value: "1", tone: "amber" },
  ],
};

for (const lang of ["ar", "fr"] as const) {
  const xlsx = await buildExcel(model, lang);
  const name = lang === "ar" ? "التقرير_اليومي" : "Rapport_quotidien";
  writeFileSync(path.join(OUT, `${name}_${lang.toUpperCase()}.xlsx`), xlsx);
  console.log("xlsx ok:", lang, xlsx.length, "bytes");
  const pdf = await buildPdf(model, lang);
  writeFileSync(path.join(OUT, `${name}_${lang.toUpperCase()}.pdf`), pdf);
  console.log("pdf ok:", lang, pdf.length, "bytes");
}
console.log("DONE");
