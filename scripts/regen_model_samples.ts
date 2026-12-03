/* Regenerate the older sample files with the new AL AMINE branded layout.
 * Run: bun scripts/regen_model_samples.ts */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildModel, type ExportType, type Lang } from "../src/lib/export-model";
import { buildExcel } from "../src/lib/export-excel";
import { buildPdf } from "../src/lib/export-pdf";

const OUT = path.join(process.cwd(), "download", "نماذج_التصدير");
mkdirSync(OUT, { recursive: true });

const jobs: { type: ExportType; lang: Lang; format: "xlsx" | "pdf"; name: string }[] = [
  { type: "materials", lang: "ar", format: "xlsx", name: "المواد_والمخزون.xlsx" },
  { type: "materials", lang: "ar", format: "pdf", name: "تقرير_المواد_والمخزون.pdf" },
  { type: "orders", lang: "fr", format: "pdf", name: "Demandes_internes_FR.pdf" },
  { type: "budget", lang: "ar", format: "pdf", name: "الميزانية.pdf" },
  { type: "report-daily", lang: "ar", format: "xlsx", name: "التقرير_اليومي_AR.xlsx" },
  { type: "report-daily", lang: "ar", format: "pdf", name: "التقرير_اليومي_AR.pdf" },
  { type: "report-daily", lang: "fr", format: "xlsx", name: "Rapport_quotidien_FR.xlsx" },
  { type: "report-daily", lang: "fr", format: "pdf", name: "Rapport_quotidien_FR.pdf" },
  { type: "report-monthly", lang: "ar", format: "pdf", name: "التقرير_الشهري_AR.pdf" },
  { type: "report-monthly", lang: "ar", format: "xlsx", name: "التقرير_الشهري_AR.xlsx" },
  { type: "report-yearly", lang: "fr", format: "pdf", name: "Rapport_annuel_FR.pdf" },
  { type: "report-yearly", lang: "fr", format: "xlsx", name: "Rapport_annuel_FR.xlsx" },
];

for (const j of jobs) {
  const model = await buildModel(j.type, j.lang);
  const buf = j.format === "xlsx" ? await buildExcel(model, j.lang) : await buildPdf(model, j.lang);
  writeFileSync(path.join(OUT, j.name), buf);
  console.log("ok:", j.name, buf.length, "bytes");
}
console.log("DONE");
