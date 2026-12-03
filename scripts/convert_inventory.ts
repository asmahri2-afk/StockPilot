/**
 * Convert the uploaded "Rapport_Stock_Actuel (3).xlsx" (no header row, data
 * starts at row 5) into StockPilot's official styled import template so the
 * /api/import parser recognizes الاسم (name) and الكمية (quantity) correctly.
 *
 * Source layout:  A=(empty) B=name C=category D=approval E=quantity F=unit
 *                 G=type H=status I=minStock J=(noise)
 * Target columns: الرمز | الاسم | الفئة | الوحدة | الكمية | الحد الأدنى |
 *                 الثمن الوحدوي | الموقع | المورد   (9 cols, same order
 *                 as buildImportTemplate — Code left empty so the importer
 *                 matches existing articles by NAME and updates quantities)
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";

const SRC = "/home/z/my-project/upload/Rapport_Stock_Actuel (3).xlsx";
const OUT = "/home/z/my-project/download/قالب_الاستيراد_جرد_المخزون.xlsx";

/* ----------------------------- brand constants ---------------------------- */
const BRAND = {
  titleFill: "FF15803D",
  headFill: "FF16A34A",
  subFill: "FFDCFCE7",
  zebraFill: "FFF0FDF4",
  border: "FFA7C4B0",
  headBorder: "FF86EFAC",
  dark: "FF14532D",
  white: "FFFFFFFF",
};
const TONE_FILL: Record<string, string> = { green: "FFDCFCE7", amber: "FFFEF3C7", red: "FFFEE2E2" };
const TONE_TEXT: Record<string, string> = { green: "FF166534", amber: "FF92400E", red: "FF991B1B" };
const SCHOOL_LOGO_AR = 468 / 343;

const HEADERS = ["الرمز", "الاسم *", "الفئة *", "الوحدة *", "الكمية", "الحد الأدنى", "الثمن الوحدوي (درهم)", "الموقع", "المورد"];
const WIDTHS = [14, 32, 16, 10, 11, 11, 16, 14, 18];

/* ------------------------------- helpers ---------------------------------- */
function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (Array.isArray(o.richText)) return o.richText.map((t) => t.text).join("");
    if (typeof o.text === "string") return o.text;
    if (o.result !== undefined && o.result !== null) return String(o.result);
  }
  return String(v);
}
function toNumber(v: ExcelJS.CellValue): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = cellText(v).replace(/[\s,]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function totalWidthPx(widths: number[]): number {
  const px = (u: number) => Math.round(u * 7 + 5);
  return widths.reduce((s, w) => s + px(w), 0);
}
function addLogo(
  ws: ExcelJS.Worksheet, imageId: number, widths: number[],
  xPx: number, rowIdx0: number, rowHeightPt: number, imgW: number, imgH: number,
) {
  const px = (u: number) => Math.round(u * 7 + 5);
  let acc = 0;
  let col = widths.length - 0.05;
  for (let i = 0; i < widths.length; i++) {
    const w = px(widths[i]);
    if (xPx < acc + w) { col = i + (xPx - acc) / w; break; }
    acc += w;
  }
  const rowPx = (rowHeightPt * 96) / 72;
  const row = rowIdx0 + Math.max(0.02, (rowPx - imgH) / 2 / rowPx);
  ws.addImage(imageId, { tl: { col, row }, ext: { width: imgW, height: imgH }, editAs: "oneCell" });
}

/* ------------------------------ 1. read source ---------------------------- */
const srcWb = new ExcelJS.Workbook();
await srcWb.xlsx.readFile(SRC);
const src = srcWb.worksheets[0];

type Art = { name: string; category: string; unit: string; qty: number; min: number; declared: string };
const arts: Art[] = [];
const seen = new Map<string, number>();
let dupRows = 0;

for (let r = 5; r <= src.rowCount; r++) {
  const row = src.getRow(r);
  const name = cellText(row.getCell(2).value).trim();
  const category = cellText(row.getCell(3).value).trim();
  const qtyRaw = row.getCell(5).value;
  const unitRaw = cellText(row.getCell(6).value).trim().toLowerCase();
  const declared = cellText(row.getCell(8).value).trim();
  const minRaw = row.getCell(9).value;
  if (!name && !category && qtyRaw === null && qtyRaw === undefined) continue;
  if (!name) continue;

  // normalize unit: "unit" → "unité" (same meaning, unifies 107/257 split)
  const unit = unitRaw === "unit" ? "unité" : unitRaw === "unite" ? "unité" : cellText(row.getCell(6).value).trim();
  const qty = Math.max(0, Math.round(toNumber(qtyRaw)));
  const min = Math.max(0, Math.round(toNumber(minRaw)));
  const key = name.toLowerCase();
  if (seen.has(key)) {
    dupRows++;
    // merge duplicate inventory lines by summing quantities
    const prev = arts[seen.get(key)!];
    prev.qty += qty;
    continue;
  }
  seen.set(key, arts.length);
  arts.push({ name, category, unit, qty, min, declared });
}

/* ------------------- consistency report (declared vs computed) ------------- */
const computed = (a: { qty: number; min: number }) => (a.qty === 0 ? "Rupture de stock" : a.qty <= a.min ? "Stock faible" : "En stock");
const mismatches = arts.filter((a) => a.declared && computed(a) !== a.declared);
const nRupture = arts.filter((a) => a.qty === 0).length;
const nFaible = arts.filter((a) => a.qty > 0 && a.qty <= a.min).length;
const nOk = arts.length - nRupture - nFaible;
const totalQty = arts.reduce((s, a) => s + a.qty, 0);

console.log(`source rows parsed : ${arts.length}`);
console.log(`duplicate names    : ${dupRows} (merged by summing quantities)`);
console.log(`rupture / faible / en stock : ${nRupture} / ${nFaible} / ${nOk}`);
console.log(`total quantity     : ${totalQty}`);
console.log(`status mismatches  : ${mismatches.length}`);
mismatches.slice(0, 10).forEach((m) =>
  console.log(`   row "${m.name}" qty=${m.qty} min=${m.min} declared="${m.declared}" computed="${computed(m)}" → keeping quantity`),
);

/* --------------------- 2. build the styled template ----------------------- */
const wb = new ExcelJS.Workbook();
wb.creator = "StockPilot — GOUGLOU LAHCEN";
wb.lastModifiedBy = "GOUGLOU LAHCEN";
wb.created = new Date();

const ws = wb.addWorksheet("قالب الاستيراد", {
  views: [{ rightToLeft: true, showGridLines: false, state: "frozen", ySplit: 4 }],
  pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true },
});
ws.properties.tabColor = { argb: "FF16A34A" };

const school = await readFile(path.join(process.cwd(), "public", "branding", "al-amine-logo.png"));
const app = await readFile(path.join(process.cwd(), "public", "icons", "icon-512.png"));
const brandIds = {
  school: wb.addImage({ base64: school.toString("base64"), extension: "png" }),
  app: wb.addImage({ base64: app.toString("base64"), extension: "png" }),
};

WIDTHS.forEach((w, i) => (ws.getColumn(i + 1).width = w));

/* title band + logos (identical to buildImportTemplate) */
ws.mergeCells(1, 1, 1, HEADERS.length);
const tCell = ws.getCell(1, 1);
tCell.value = "STOCKPILOT — قالب الاستيراد — المواد";
tCell.font = { name: "Cairo", size: 14, bold: true, color: { argb: BRAND.white } };
tCell.alignment = { vertical: "middle", horizontal: "center" };
tCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.titleFill } };
ws.getRow(1).height = 30;
const IMPORT_SCHOOL_H = 34;
addLogo(ws, brandIds.school, WIDTHS, 8, 0, 30, Math.round(IMPORT_SCHOOL_H * SCHOOL_LOGO_AR), IMPORT_SCHOOL_H);
addLogo(ws, brandIds.app, WIDTHS, totalWidthPx(WIDTHS) - 32 - 8, 0, 30, 32, 32);

/* subtitle strip */
ws.mergeCells(2, 1, 2, HEADERS.length);
const sCell = ws.getCell(2, 1);
sCell.value = "المركب التربوي الأمين — العيون    •    جرد المخزون المحوَّل (inventaire de stock)    •    إعداد: GOUGLOU LAHCEN";
sCell.font = { name: "Cairo", size: 10, bold: true, color: { argb: BRAND.dark } };
sCell.alignment = { vertical: "middle", horizontal: "center" };
sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.subFill } };
ws.getRow(2).height = 20;

/* note row */
ws.mergeCells(3, 1, 3, HEADERS.length);
const nCell = ws.getCell(3, 1);
nCell.value = `✅ ملف جاهز للاستيراد — ${arts.length} مادة • بدون رمز: تتم مطابقة المواد بالاسم (تحديث الكمية والحد الأدنى تلقائياً) وتُنشأ المواد الجديدة برمز IMP • المصدر: Rapport_Stock_Actuel بتاريخ 09/11/2026`;
nCell.font = { name: "Cairo", size: 9, bold: true, color: { argb: TONE_TEXT.green } };
nCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
nCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TONE_FILL.green } };
ws.getRow(3).height = 34;

/* header row (exactly the labels the /api/import parser expects) */
const head = ws.getRow(4);
HEADERS.forEach((h, i) => {
  const cell = head.getCell(i + 1);
  cell.value = h;
  cell.font = { name: "Cairo", size: 10.5, bold: true, color: { argb: BRAND.white } };
  cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.headFill } };
  cell.border = {
    top: { style: "thin", color: { argb: BRAND.headBorder } },
    bottom: { style: "thin", color: { argb: BRAND.headBorder } },
    left: { style: "thin", color: { argb: BRAND.headBorder } },
    right: { style: "thin", color: { argb: BRAND.headBorder } },
  };
});
head.height = 26;

/* data rows — zebra fill + status tint on the quantity cell */
arts.forEach((a, ri) => {
  const row = ws.getRow(5 + ri);
  row.height = 19;
  const zebra = ri % 2 === 1 ? BRAND.zebraFill : undefined;
  const tone = a.qty === 0 ? "red" : a.qty <= a.min ? "amber" : "green";
  const values: (string | number)[] = ["", a.name, a.category, a.unit, a.qty, a.min, "", "", ""];
  values.forEach((v, ci) => {
    const cell = row.getCell(ci + 1);
    cell.value = v === "" ? null : v;
    const isQty = ci === 4 || ci === 5;
    cell.font = {
      name: "Cairo",
      size: 9.5,
      bold: isQty,
      color: { argb: isQty ? TONE_TEXT[tone] : "FF1F2937" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: ci === 1 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isQty ? TONE_FILL[tone] : zebra ?? "FFFFFFFF" } };
    cell.border = {
      top: { style: "hair", color: { argb: BRAND.border } },
      bottom: { style: "hair", color: { argb: BRAND.border } },
      left: { style: "thin", color: { argb: BRAND.border } },
      right: { style: "thin", color: { argb: BRAND.border } },
    };
  });
});

const buf = await wb.xlsx.writeBuffer();
await writeFile(OUT, Buffer.from(buf));
console.log(`\nsaved → ${OUT} (${Math.round(Buffer.from(buf).length / 1024)} KB)`);
