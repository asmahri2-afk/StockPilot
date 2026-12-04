import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { TableModel, totalsLabel, Lang } from "./export-model";
import { db } from "@/lib/db";

/**
 * Styled Excel workbook generator — consistent brand look: green title band
 * "STOCKPILOT — ..." with the official AL AMINE school logo and the StockPilot
 * icon, subtitle strip with the school name, report date and "prepared by
 * GOUGLOU LAHCEN", colored header row, zebra rows, status colors, totals,
 * freeze panes, autofilter and print setup.
 */

const BRAND = {
  titleFill: "FF15803D", // deep green band
  headFill: "FF16A34A", // header row green
  subFill: "FFDCFCE7", // light green subtitle strip
  zebraFill: "FFF0FDF4", // alternating row tint
  totalFill: "FFBBF7D0", // totals row
  border: "FFA7C4B0",
  headBorder: "FF86EFAC",
  dark: "FF14532D",
  white: "FFFFFFFF",
};

const TONE_FILL: Record<string, string> = {
  green: "FFDCFCE7",
  amber: "FFFEF3C7",
  red: "FFFEE2E2",
  blue: "FFE0F2FE",
  gray: "FFF1F5F9",
};
const TONE_TEXT: Record<string, string> = {
  green: "FF166534",
  amber: "FF92400E",
  red: "FF991B1B",
  blue: "FF075985",
  gray: "FF475569",
};

function numFmt(type: string): string | undefined {
  if (type === "money") return "#,##0.00";
  if (type === "num") return "#,##0";
  if (type === "pct") return '0.0"%"';
  return undefined;
}

/* ------------------------------ brand logos ------------------------------- */

const SCHOOL_LOGO_AR = 468 / 343; // width/height ratio of al-amine-logo.png

async function brandImageIds(wb: ExcelJS.Workbook) {
  const school = await readFile(path.join(process.cwd(), "public", "branding", "al-amine-logo.png"));
  const app = await readFile(path.join(process.cwd(), "public", "icons", "icon-512.png"));
  return {
    school: wb.addImage({ base64: school.toString("base64"), extension: "png" }),
    app: wb.addImage({ base64: app.toString("base64"), extension: "png" }),
  };
}

/**
 * Float one image over the grid. xPx is measured from the reading-start edge
 * in column coordinates, so RTL sheets mirror it automatically (the school
 * logo always lands on the reading-start side, like the official template).
 */
function addLogo(
  ws: ExcelJS.Worksheet,
  imageId: number,
  widths: number[],
  xPx: number,
  rowIdx0: number,
  rowHeightPt: number,
  imgW: number,
  imgH: number,
) {
  const px = (u: number) => Math.round(u * 7 + 5); // excel width unit → pixels
  let acc = 0;
  let col = widths.length - 0.05;
  for (let i = 0; i < widths.length; i++) {
    const w = px(widths[i]);
    if (xPx < acc + w) {
      col = i + (xPx - acc) / w;
      break;
    }
    acc += w;
  }
  const rowPx = (rowHeightPt * 96) / 72;
  const row = rowIdx0 + Math.max(0.02, (rowPx - imgH) / 2 / rowPx);
  ws.addImage(imageId, { tl: { col, row }, ext: { width: imgW, height: imgH }, editAs: "oneCell" });
}

function totalWidthPx(widths: number[]): number {
  const px = (u: number) => Math.round(u * 7 + 5);
  return widths.reduce((s, w) => s + px(w), 0);
}

/* ------------------------- material image embedding ------------------------ */

/** حجم الصورة المعروضة داخل الخلية (بكسل) وارتفاع السطر (نقطة) */
const IMG_BOX = 60;
const IMG_ROW_H = 52;

/**
 * يجهّز صور المواد المطلوبة مسبقاً: تحويل لأقصر PNG مربّع عبر sharp مع الحفاظ
 * على النسب — إدخال فريد لكل مادة حتى لا تتكرر المعالجة.
 */
async function prepareMaterialImages(ids: string[]): Promise<Map<string, { buf: Buffer; w: number; h: number }>> {
  const map = new Map<string, { buf: Buffer; w: number; h: number }>();
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return map;
  const rows = await db.materialImage.findMany({
    where: { materialId: { in: unique } },
    select: { materialId: true, data: true },
  });
  await Promise.all(
    rows.map(async (r) => {
      try {
        const out = await sharp(Buffer.from(r.data), { failOn: "none" })
          .resize(160, 160, { fit: "inside", withoutEnlargement: true })
          .png()
          .toBuffer({ resolveWithObject: true });
        map.set(r.materialId, { buf: out.data, w: out.info.width, h: out.info.height });
      } catch (e) {
        console.error("material image resize failed:", r.materialId, e);
      }
    }),
  );
  return map;
}

/** يرسّخ الصورة في منتصف خليتها (فهارس 0-based جزئية) */
function anchorInCell(colIdx0: number, rowIdx0: number, colW: number, rowHpt: number, w: number, h: number) {
  const colPx = Math.round(colW * 7 + 5);
  const rowPx = (rowHpt * 96) / 72;
  const s = Math.min(IMG_BOX / w, IMG_BOX / h, 1);
  const dw = Math.max(12, Math.round(w * s));
  const dh = Math.max(12, Math.round(h * s));
  return {
    tl: {
      col: colIdx0 + (colPx - dw) / (2 * colPx),
      row: rowIdx0 + (rowPx - dh) / (2 * rowPx),
    },
    ext: { width: dw, height: dh },
    editAs: "oneCell" as const,
  };
}

export async function buildExcel(model: TableModel, lang: Lang): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "StockPilot — GOUGLOU LAHCEN";
  wb.lastModifiedBy = "GOUGLOU LAHCEN";
  wb.created = new Date();

  // KPI strip (periodic reports) adds one extra row above the header row
  const hasKpis = !!model.kpis && model.kpis.length > 0;
  const headRowIdx = hasKpis ? 7 : 6; // 1-based row of the colored header
  const kpiRowIdx = 6;
  const dataStart = headRowIdx + 1;

  const ws = wb.addWorksheet(lang === "fr" ? "Rapport" : "التقرير", {
    views: [{ rightToLeft: lang === "ar", showGridLines: false, state: "frozen", ySplit: headRowIdx }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: model.orientation === "landscape" ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 },
      horizontalCentered: true,
    },
  });
  ws.properties.tabColor = { argb: "FF16A34A" };

  const brandIds = await brandImageIds(wb);

  const nCols = model.columns.length;
  const colLetter = (i: number) => ws.getColumn(i).letter;

  /* ------------------------------ column widths ----------------------------- */
  model.columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.w;
  });

  /* --------------------- official letterhead (row 1) ------------------------ */
  // three bordered zones like the paper template: logo | organization | ref box
  const widths = model.columns.map((c) => c.w);
  const startW = nCols >= 8 ? 2 : 1;
  const endW = nCols >= 8 ? 3 : 2;
  const cFrom = startW + 1;
  const cTo = nCols - endW;

  ws.mergeCells(1, 1, 1, startW);
  ws.mergeCells(1, cFrom, 1, cTo);
  ws.mergeCells(1, cTo + 1, 1, nCols);

  const now = new Date();
  const dateStr = now.toLocaleDateString(lang === "fr" ? "fr-FR" : "fr-MA");
  const org = lang === "fr" ? "Complexe Éducatif Al Amine" : "المركب التربوي الأمين";
  const orgSub = lang === "fr"
    ? "Organisation documentaire de l’établissement d’enseignement et de formation"
    : "تنظيم الوثائق الخاصة بالمنشأة التعليمية والتكوينية";
  const appLine = lang === "fr"
    ? "Système intelligent de gestion des stocks — StockPilot"
    : "النظام الذكي لتدبير مخزون المركب التربوي الأمين — StockPilot";
  const prep = lang === "fr" ? "Préparé par GOUGLOU LAHCEN" : "إعداد: GOUGLOU LAHCEN";
  const rep = lang === "fr" ? "Rapport au" : "تقرير بتاريخ";

  const border = { style: "thin" as const, color: { argb: BRAND.border } };
  for (let ci = 1; ci <= nCols; ci++) {
    ws.getCell(1, ci).border = { top: border, bottom: border, left: border, right: border };
  }

  // center zone: green org name / red subtitle / app line (StockPilot)
  const cCell = ws.getCell(1, cFrom);
  cCell.value = {
    richText: [
      { text: `${org}\n`, font: { name: "Cairo", size: 13, bold: true, color: { argb: "FF15803D" } } },
      { text: `${orgSub}\n`, font: { name: "Cairo", size: 8.5, bold: true, color: { argb: "FFB91C1C" } } },
      { text: appLine, font: { name: "Cairo", size: 7.5, color: { argb: "FF6B7280" } } },
    ],
  };
  cCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

  // end zone: official reference box
  const refBox = lang === "fr"
    ? `Réf. : PS1-Pr05-F32\nÉdition : 1\nDate d’édition : 01/07/2025\n${"Date du rapport"} : ${dateStr}\n${prep}`
    : `المرجع : PS1-Pr05-F32\nالإصدار : 1\nتاريخ الإصدار : 01/07/2025\nتاريخ التقرير : ${dateStr}\n${prep}`;
  const mCell = ws.getCell(1, cTo + 1);
  mCell.value = refBox;
  mCell.font = { name: "Cairo", size: 7.5, bold: true, color: { argb: "FF1F2937" } };
  mCell.alignment = {
    vertical: "middle",
    horizontal: lang === "ar" ? "right" : "left",
    wrapText: true,
    readingOrder: lang === "ar" ? "rtl" : "ltr",
  };
  ws.getRow(1).height = 58;

  const SCHOOL_H = 50;
  addLogo(ws, brandIds.school, widths, 10, 0, 58, Math.round(SCHOOL_H * SCHOOL_LOGO_AR), SCHOOL_H);
  addLogo(ws, brandIds.app, widths, totalWidthPx(widths) - 34 - 10, 2, 24, 34, 34);

  /* ----------------- yellow date flag + report title (2-3) ------------------ */
  const PERIODIC = ["report-daily", "report-monthly", "report-yearly"];
  const repTitle = lang === "fr" ? model.titleFr : model.titleAr;
  const [baseTitle, periodInTitle] = repTitle.split(" — ");
  const domain = PERIODIC.includes(model.key) ? (lang === "fr" ? " de gestion des ressources" : " لإدارة الموارد") : "";
  const flagDate = periodInTitle ?? dateStr;

  ws.mergeCells(2, 1, 2, nCols);
  const fCell = ws.getCell(2, 1);
  fCell.value = flagDate;
  fCell.font = { name: "Cairo", size: 10.5, bold: true, color: { argb: "FF0F2B46" } };
  fCell.alignment = { vertical: "middle", horizontal: "center" };
  fCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF59E0B" } };
  ws.getRow(2).height = 18;

  ws.mergeCells(3, 1, 3, nCols);
  const rCell = ws.getCell(3, 1);
  rCell.value = `${baseTitle}${domain}`;
  rCell.font = { name: "Cairo", size: 13.5, bold: true, color: { argb: "FF0F2B46" } };
  rCell.alignment = { vertical: "middle", horizontal: "center" };
  for (let ci = 1; ci <= nCols; ci++) {
    ws.getCell(3, ci).border = { bottom: { style: "medium", color: { argb: "FFF59E0B" } } };
  }
  ws.getRow(3).height = 24;

  /* ---------------------------- subtitle strip ------------------------------ */
  ws.mergeCells(4, 1, 4, nCols);
  const sCell = ws.getCell(4, 1);
  sCell.value = `${org} — ${lang === "fr" ? "Laâyoune" : "العيون"}    •    ${rep} ${dateStr}    •    ${prep}`;
  sCell.font = { name: "Cairo", size: 10.5, bold: true, color: { argb: BRAND.dark } };
  sCell.alignment = { vertical: "middle", horizontal: "center" };
  sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.subFill } };
  ws.getRow(4).height = 20;

  ws.getRow(5).height = 6; // spacer

  /* ------------------------------- KPI strip -------------------------------- */
  if (hasKpis && model.kpis) {
    const kpis = model.kpis;
    // distribute the nCols columns evenly across the KPI cards
    const base = Math.floor(nCols / kpis.length);
    const extra = nCols % kpis.length;
    let cursor = 1;
    kpis.forEach((k, ki) => {
      const span = base + (ki < extra ? 1 : 0);
      const from = cursor;
      const to = cursor + span - 1;
      cursor = to + 1;
      ws.mergeCells(kpiRowIdx, from, kpiRowIdx, Math.min(nCols, to));
      const cell = ws.getCell(kpiRowIdx, from);
      const label = lang === "fr" ? k.fr : k.ar;
      cell.value = `${label}\n${k.value}`;
      cell.font = { name: "Cairo", size: 9.5, bold: true, color: { argb: TONE_TEXT[k.tone] } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TONE_FILL[k.tone] } };
      cell.border = {
        top: { style: "thin", color: { argb: TONE_TEXT[k.tone] } },
        bottom: { style: "thin", color: { argb: TONE_TEXT[k.tone] } },
        left: { style: "thin", color: { argb: TONE_TEXT[k.tone] } },
        right: { style: "thin", color: { argb: TONE_TEXT[k.tone] } },
      };
    });
    ws.getRow(kpiRowIdx).height = 30;
  }

  /* ------------------------------- header row ------------------------------- */
  const headRow = ws.getRow(headRowIdx);
  model.columns.forEach((c, i) => {
    const cell = headRow.getCell(i + 1);
    cell.value = lang === "fr" ? c.fr : c.ar;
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
  headRow.height = 26;

  /* -------------------------------- data rows ------------------------------- */
  // تجهيز صور المواد الموجودة في خلايا عمود الصورة (إن وُجدت)
  const imageMap = await prepareMaterialImages(
    model.rows.flatMap((r) => r.filter((c) => c.image).map((c) => c.image as string)),
  );

  model.rows.forEach((r, ri) => {
    const row = ws.getRow(dataStart + ri);
    const hasImg = r.some((c) => c.image && imageMap.has(c.image));
    row.height = hasImg ? IMG_ROW_H : 19;
    r.forEach((cell, ci) => {
      const c = row.getCell(ci + 1);
      c.value = cell.v;
      const colType = model.columns[ci].type;
      c.font = { name: "Cairo", size: 9.5, color: { argb: "FF1F2937" } };
      if (colType === "money" || colType === "num" || colType === "pct") {
        c.alignment = { vertical: "middle", horizontal: "center" };
        c.numFmt = numFmt(colType);
      } else {
        c.alignment = { vertical: "middle", horizontal: lang === "ar" ? "right" : "left", wrapText: true, readingOrder: lang === "ar" ? "rtl" : "ltr" };
      }
      const zebra = ri % 2 === 1 ? BRAND.zebraFill : BRAND.white;
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      c.border = {
        top: { style: "hair", color: { argb: BRAND.border } },
        bottom: { style: "hair", color: { argb: BRAND.border } },
        left: { style: "thin", color: { argb: BRAND.border } },
        right: { style: "thin", color: { argb: BRAND.border } },
      };
      if (cell.tone) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TONE_FILL[cell.tone] } };
        c.font = { name: "Cairo", size: 9.5, bold: true, color: { argb: TONE_TEXT[cell.tone] } };
      }
    });
    // تضمين صورة المادة في منتصف خليتها
    r.forEach((cell, ci) => {
      const img = cell.image ? imageMap.get(cell.image) : undefined;
      if (!img) return;
      const imgId = wb.addImage({ base64: img.buf.toString("base64"), extension: "png" });
      ws.addImage(imgId, anchorInCell(ci, dataStart + ri - 1, model.columns[ci].w, IMG_ROW_H, img.w, img.h));
    });
  });

  /* -------------------------------- totals row ------------------------------ */
  if (model.sumCols && model.sumCols.length > 0) {
    const tr = dataStart + model.rows.length;
    const row = ws.getRow(tr);
    row.height = 22;
    // label in the first column (spills over the adjacent empty cell)
    row.getCell(1).value = totalsLabel(lang);
    for (let ci = 1; ci <= nCols; ci++) {
      const c = row.getCell(ci);
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.totalFill } };
      c.font = { name: "Cairo", size: 10.5, bold: true, color: { argb: BRAND.dark } };
      c.alignment = { vertical: "middle", horizontal: "center" };
      c.border = {
        top: { style: "double", color: { argb: BRAND.dark } },
        bottom: { style: "thin", color: { argb: BRAND.dark } },
        left: { style: "thin", color: { argb: BRAND.border } },
        right: { style: "thin", color: { argb: BRAND.border } },
      };
    }
    for (const col of model.sumCols) {
      const colType = model.columns[col].type;
      const c = row.getCell(col + 1);
      // with no data rows the SUM range would be inverted (E8:E7) → #REF!/Err:522
      c.value =
        model.rows.length > 0
          ? { formula: `SUM(${colLetter(col + 1)}${dataStart}:${colLetter(col + 1)}${tr - 1})` }
          : 0;
      c.numFmt = numFmt(colType);
    }
    if (model.totalPctCol !== undefined) {
      const c = row.getCell(model.totalPctCol + 1);
      const allocCol = model.sumCols[0];
      const consCol = model.sumCols[1];
      if (allocCol !== undefined && consCol !== undefined) {
        c.value = {
          formula: `IF(${colLetter(allocCol + 1)}${tr}=0,0,${colLetter(consCol + 1)}${tr}/${colLetter(allocCol + 1)}${tr}*100)`,
        };
        c.numFmt = '0.0"%"';
      }
    }
  }

  /* ------------------------------ autofilter etc. --------------------------- */
  const lastRow = headRowIdx + model.rows.length;
  if (model.rows.length > 0) {
    ws.autoFilter = { from: { row: headRowIdx, column: 1 }, to: { row: lastRow, column: nCols } };
  }

  ws.headerFooter = {
    oddFooter: {
      left: { text: lang === "fr" ? "Complexe Éducatif Al Amine — Laâyoune" : "المركب التربوي الأمين — العيون" },
      center: { text: "StockPilot • GOUGLOU LAHCEN" },
      right: { text: "&P / &N" },
    },
  };

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/**
 * Styled import template for materials: green brand header, header row,
 * two example rows (grey, to be deleted) and an instructions note.
 * Column order matches the parser in /api/import.
 */
export async function buildImportTemplate(lang: Lang): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "StockPilot — GOUGLOU LAHCEN";
  wb.created = new Date();

  const fr = lang === "fr";
  const HEADERS = fr
    ? ["Code", "Désignation *", "Catégorie *", "Unité *", "Quantité", "Seuil min.", "Prix unitaire (DH)", "Emplacement", "Fournisseur"]
    : ["الرمز", "الاسم *", "الفئة *", "الوحدة *", "الكمية", "الحد الأدنى", "الثمن الوحدوي (درهم)", "الموقع", "المورد"];
  const WIDTHS = [14, 32, 16, 10, 11, 11, 16, 14, 18];
  const EXAMPLES: (string | number)[][] = fr
    ? [
        ["PAP-001", "Papier A4 80g", "Fournitures", "Rame", 50, 10, 42.5, "Magasin A", "Papeterie Atlas"],
        ["PED-001", "Craie blanche (boîte)", "Matériel pédagogique", "Boîte", 30, 12, 15, "Étagère B2", ""],
      ]
    : [
        ["PAP-001", "ورق A4 - 80غ", "مستلزمات", "رزمة", 50, 10, 42.5, "المخزن أ", "مكتبة أطلس"],
        ["PED-001", "طبشور أبيض (علبة)", "معدات بيداغوجية", "علبة", 30, 12, 15, "الرف B2", ""],
      ];
  const note = fr
    ? "⚠️ Supprimez les lignes d'exemple avant l'import. Le code suit la catégorie (PAP, INF, ELE…) ; s'il existe, l'article est mis à jour ; sinon il est créé avec le code de sa catégorie. Les colonnes marquées * sont obligatoires."
    : "⚠️ احذف سطري المثال قبل الاستيراد. الرمز يتبع الفئة (PAP، INF، ELE…)؛ إن وُجد جرى تحديث المادة، وإلا أُنشئت جديدة بكود فئتها. الحقول المميزة بـ * إلزامية.";

  const ws = wb.addWorksheet(fr ? "Modèle" : "قالب الاستيراد", {
    views: [{ rightToLeft: !fr, showGridLines: false, state: "frozen", ySplit: 4 }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true },
  });
  ws.properties.tabColor = { argb: "FF16A34A" };
  const brandIds = await brandImageIds(wb);
  WIDTHS.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  // title band
  ws.mergeCells(1, 1, 1, HEADERS.length);
  const tCell = ws.getCell(1, 1);
  tCell.value = `STOCKPILOT — ${fr ? "Import template — Articles" : "قالب الاستيراد — المواد"}`;
  tCell.font = { name: "Cairo", size: 14, bold: true, color: { argb: BRAND.white } };
  tCell.alignment = { vertical: "middle", horizontal: "center" };
  tCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.titleFill } };
  ws.getRow(1).height = 30;
  const IMPORT_SCHOOL_H = 34;
  addLogo(ws, brandIds.school, WIDTHS, 8, 0, 30, Math.round(IMPORT_SCHOOL_H * SCHOOL_LOGO_AR), IMPORT_SCHOOL_H);
  addLogo(ws, brandIds.app, WIDTHS, totalWidthPx(WIDTHS) - 32 - 8, 0, 30, 32, 32);

  // subtitle strip
  ws.mergeCells(2, 1, 2, HEADERS.length);
  const sCell = ws.getCell(2, 1);
  sCell.value = fr
    ? "Complexe Éducatif Al Amine — Laâyoune    •    Modèle d'import Excel    •    Préparé par GOUGLOU LAHCEN"
    : "المركب التربوي الأمين — العيون    •    قالب استيراد Excel    •    إعداد: GOUGLOU LAHCEN";
  sCell.font = { name: "Cairo", size: 10, bold: true, color: { argb: BRAND.dark } };
  sCell.alignment = { vertical: "middle", horizontal: "center" };
  sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.subFill } };
  ws.getRow(2).height = 20;

  // note row
  ws.mergeCells(3, 1, 3, HEADERS.length);
  const nCell = ws.getCell(3, 1);
  nCell.value = note;
  nCell.font = { name: "Cairo", size: 9, bold: true, color: { argb: TONE_TEXT.amber } };
  nCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  nCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TONE_FILL.amber } };
  ws.getRow(3).height = 34;

  // header row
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

  // example rows
  EXAMPLES.forEach((ex, ri) => {
    const row = ws.getRow(5 + ri);
    row.height = 19;
    ex.forEach((v, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = v;
      cell.font = { name: "Cairo", size: 9.5, italic: true, color: { argb: "FF64748B" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      cell.border = {
        top: { style: "hair", color: { argb: BRAND.border } },
        bottom: { style: "hair", color: { argb: BRAND.border } },
        left: { style: "thin", color: { argb: BRAND.border } },
        right: { style: "thin", color: { argb: BRAND.border } },
      };
    });
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
