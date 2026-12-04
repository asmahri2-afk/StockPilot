import { NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/api-helpers";
import { prefixFor, codeFor, parseCode } from "@/lib/category-codes";

/**
 * Excel import endpoint — upserts materials from a styled (or plain) xlsx.
 * Flexible header matching in Arabic and French; rows without a code are
 * matched by name, otherwise created with a category-prefix code (PAP-### …).
 * Returns a colored-summary payload consumed by the ImportDialog UI.
 */

export const runtime = "nodejs";

type Lang = "ar" | "fr";

const NORM = (s: string) =>
  s
    .toLowerCase()
    .replace(/\*/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ًٌٍَُِّْ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

type ColKey = "code" | "name" | "category" | "unit" | "quantity" | "minStock" | "unitPrice" | "location" | "supplier";

const HEADER_MAP_RAW: Record<string, ColKey> = {
  code: "code",
  "الرمز": "code",
  "المرجع": "code",
  name: "name",
  designation: "name",
  "désignation": "name",
  "الاسم": "name",
  "اسم الماده": "name",
  "اسم المادة": "name",
  category: "category",
  "categorie": "category",
  "catégorie": "category",
  "الفئه": "category",
  "الفئة": "category",
  unit: "unit",
  unite: "unit",
  "unité": "unit",
  "الوحده": "unit",
  "الوحدة": "unit",
  quantity: "quantity",
  "qte": "quantity",
  "qté": "quantity",
  qty: "quantity",
  "الكميه": "quantity",
  "الكمية": "quantity",
  "quantité": "quantity",
  "quantite": "quantity",
  "min stock": "minStock",
  "seuil min": "minStock",
  "seuil min.": "minStock",
  "seuil minimum": "minStock",
  "seuil minimal": "minStock",
  minimum: "minStock",
  "الحد الادني": "minStock",
  "الحد الأدنى": "minStock",
  "prix unitaire": "unitPrice",
  prix: "unitPrice",
  "الثمن الوحدوي": "unitPrice",
  "الثمن": "unitPrice",
  location: "location",
  emplacement: "location",
  "الموقع": "location",
  supplier: "supplier",
  fournisseur: "supplier",
  "المورد": "supplier",
};

// normalize every alias once at startup so lookups always match NORM(input)
const HEADER_MAP: Record<string, ColKey> = {};
for (const [k, v] of Object.entries(HEADER_MAP_RAW)) HEADER_MAP[NORM(k)] = v;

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

export async function POST(request: NextRequest) {
  const lang: Lang = new URL(request.url).searchParams.get("lang") === "fr" ? "fr" : "ar";
  const fr = lang === "fr";

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: fr ? "Aucun fichier reçu" : "لم يتم إرسال أي ملف" }, { status: 400 });
    }
    if (!/\.(xlsx|xlsm)$/i.test(file.name)) {
      return Response.json({ error: fr ? "Merci de fournir un fichier .xlsx" : "المرجو تمرير ملف بصيغة .xlsx" }, { status: 400 });
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    if (!ws) return Response.json({ error: fr ? "Feuille vide" : "ورقة فارغة" }, { status: 400 });

    /* ------------------------ locate header row & map ----------------------- */
    let headerRow = -1;
    let colMap = new Map<number, ColKey>();
    for (let r = 1; r <= Math.min(ws.rowCount, 15); r++) {
      const row = ws.getRow(r);
      const map = new Map<number, ColKey>();
      row.eachCell({ includeEmpty: false }, (cell, c) => {
        const key = HEADER_MAP[NORM(cellText(cell.value))];
        if (key && ![...map.values()].includes(key)) map.set(c, key);
      });
      const has = (k: ColKey) => [...map.values()].includes(k);
      if (has("name") && (has("code") || has("category") || has("quantity"))) {
        headerRow = r;
        colMap = map;
        break;
      }
    }
    if (headerRow === -1) {
      return Response.json(
        { error: fr ? "En-têtes introuvables — utilisez le modèle d'import" : "لم يتم العثور على رؤوس الأعمدة — استعمل قالب الاستيراد" },
        { status: 400 },
      );
    }

    /* ------------------------------ load data ------------------------------- */
    const [existingMats, existingSuppliers] = await Promise.all([db.material.findMany(), db.supplier.findMany()]);
    // collapse inner whitespace so names with double spaces still match
    const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    const byCode = new Map(existingMats.map((m) => [m.code.toLowerCase(), m]));
    const byName = new Map(existingMats.map((m) => [normName(m.name), m]));
    const supByName = new Map(existingSuppliers.map((s) => [normName(s.name), s]));

    // عدّاد لكل بادئة فئة (PAP/INF/…) من أكواد موجودة — الأكواد الجديدة تُكمل الترقيم
    const prefixMax = new Map<string, number>();
    for (const m of existingMats) {
      const p = parseCode(m.code);
      if (p) prefixMax.set(p.prefix, Math.max(prefixMax.get(p.prefix) ?? 0, p.n));
    }
    const nextCode = (category: string) => {
      const p = prefixFor(category);
      const n = (prefixMax.get(p) ?? 0) + 1;
      prefixMax.set(p, n);
      return codeFor(p, n);
    };

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: { row: number; message: string }[] = [];
    let total = 0;

    for (let r = headerRow + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const get = (k: ColKey): ExcelJS.CellValue => {
        for (const [c, key] of colMap) if (key === k) return row.getCell(c).value;
        return null;
      };

      const name = cellText(get("name")).trim();
      const code = cellText(get("code")).trim();
      const category = cellText(get("category")).trim() || (fr ? "Divers" : "متنوع");
      const unit = cellText(get("unit")).trim() || (fr ? "Unité" : "وحدة");
      // empty cells never erase existing values on update (safety on re-import)
      const qtyRaw = get("quantity");
      const qtyGiven = qtyRaw !== null && qtyRaw !== undefined && cellText(qtyRaw).trim() !== "";
      const quantity = Math.max(0, Math.round(toNumber(qtyRaw)));
      const minRaw = get("minStock");
      const minGiven = minRaw !== null && minRaw !== undefined && cellText(minRaw).trim() !== "";
      const minStock = Math.max(0, Math.round(toNumber(minRaw)));
      const unitPrice = Math.max(0, toNumber(get("unitPrice")));
      const location = cellText(get("location")).trim() || null;
      const supplierName = cellText(get("supplier")).trim();

      if (!name && !code && quantity === 0 && unitPrice === 0) continue; // empty line
      total++;
      if (!name) {
        skipped++;
        errors.push({ row: r, message: fr ? "Désignation manquante" : "الاسم مفقود" });
        continue;
      }

      // supplier: match or create
      let supplierId: string | null = null;
      if (supplierName) {
        let sup = supByName.get(normName(supplierName));
        if (!sup) {
          sup = await db.supplier.create({ data: { name: supplierName } });
          supByName.set(normName(sup.name), sup);
        }
        supplierId = sup.id;
      }

      const data = {
        name,
        category,
        unit,
        unitPrice,
        location,
        supplierId,
        ...(qtyGiven ? { quantity } : {}),
        ...(minGiven ? { minStock } : {}),
      };
      // الكود غير موجود في القاعدة → جرّب مطابقة الاسم قبل الإنشاء
      // (يمنع تكرار المواد عندما تغيّرت اتفاقية الأكواد، مثلاً MAT-001 ← PAP-001)
      const found = (code ? byCode.get(code.toLowerCase()) : undefined) ?? byName.get(normName(name));

      try {
        if (found) {
          await db.material.update({ where: { id: found.id }, data });
          updated++;
          byCode.set(found.code.toLowerCase(), { ...found, ...data });
          byName.set(normName(name), { ...found, ...data });
        } else {
          const newCode = code || nextCode(category);
          const m = await db.material.create({
            data: { ...data, code: newCode, quantity: qtyGiven ? quantity : 0, minStock: minGiven ? minStock : 0 },
          });
          created++;
          byCode.set(newCode.toLowerCase(), m);
          byName.set(normName(name), m);
        }
      } catch (e) {
        skipped++;
        errors.push({ row: r, message: e instanceof Error ? e.message : fr ? "Erreur inconnue" : "خطأ غير معروف" });
      }
    }

    await writeAudit(
      "IMPORT",
      "Material",
      null,
      `import xlsx: ${created} created, ${updated} updated, ${skipped} skipped (${file.name})`,
    );

    return Response.json({ total, created, updated, skipped, errors: errors.slice(0, 50), file: file.name });
  } catch (err) {
    console.error("import failed:", err);
    return Response.json(
      { error: fr ? "Impossible de lire le fichier — vérifiez le format .xlsx" : "تعذّر قراءة الملف — تحقق من صيغة .xlsx" },
      { status: 500 },
    );
  }
}
