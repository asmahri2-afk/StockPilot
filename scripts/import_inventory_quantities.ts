/**
 * Import stock quantities from the uploaded official inventory
 * "Articles & stock nv.xlsx" (sheet "Rapport") into StockPilot.
 *
 * Context: the 366 articles already exist in the DB (created by a previous
 * import) but ALL have quantity = 0 and minStock = 0, because the importer
 * did not recognize the French headers "Quantité" / "Seuil min.".
 * This script brings in the quantity of every article.
 *
 * Matching strategy:
 *   1. rows WITH a code (IMP-001, MAT-001..050) → match by code (unique).
 *   2. rows WITHOUT a code → match by normalized name (lowercase, collapsed
 *      whitespace, diacritics stripped) — the DB names came from this same
 *      file, so every row should match its IMP-### material.
 *
 * Update rules (per matched material):
 *   - quantity : always set from Excel (empty cell → 0 = rupture/نافد)
 *   - minStock / unit / category / location : set only when Excel provides
 *     a non-empty value (never erase existing data with blanks)
 *   - supplier : matched or created by name when Excel provides one
 *
 * Run:  bun scripts/import_inventory_quantities.ts          (dry-run report)
 *       bun scripts/import_inventory_quantities.ts --apply  (write to DB)
 */
import { PrismaClient } from "@prisma/client";
import ExcelJS from "exceljs";

const db = new PrismaClient();
const APPLY = process.argv.includes("--apply");
const SRC = "/home/z/my-project/upload/Articles & stock nv.xlsx";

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
  const s = cellText(v)
    .replace(/[\s,\u00a0]/g, "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

/** normalize a material name for robust matching */
function nameKey(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics é→e
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/* --------------------------- 1. read the workbook -------------------------- */
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(SRC);
console.log("worksheets:", wb.worksheets.map((w) => w.name).join(" | "));
const ws = wb.worksheets[0];

/* ---------------------- 2. locate header row & map columns ----------------- */
type ColKey = "code" | "name" | "category" | "unit" | "quantity" | "minStock" | "unitPrice" | "location" | "supplier";
const HEAD_ALIASES: { key: ColKey; re: RegExp }[] = [
  { key: "code", re: /^(code|الرمز|المرجع|réf)/i },
  { key: "name", re: /^(designation|désignation|name|الاسم|اسم الماده|اسم المادة)/i },
  { key: "category", re: /^(cat[ée]gor|فئه|الفئة)/i },
  { key: "unit", re: /^(unit|unite|unité|الوحده|الوحدة)/i },
  { key: "quantity", re: /^(quantit|qt[ée]?|qty|الكميه|الكمية)/i },
  { key: "minStock", re: /^(seuil|min(imum)? ?stock|الحد الادني|الحد الأدنى)/i },
  { key: "unitPrice", re: /^(prix|prix unitaire|الثمن)/i },
  { key: "location", re: /^(emplacement|location|الموقع)/i },
  { key: "supplier", re: /^(fournisseur|supplier|المورد)/i },
];

let headerRow = -1;
const colMap = new Map<number, ColKey>();
for (let r = 1; r <= Math.min(ws.rowCount, 15); r++) {
  const map = new Map<number, ColKey>();
  ws.getRow(r).eachCell({ includeEmpty: false }, (cell, c) => {
    const txt = cellText(cell.value).trim();
    if (!txt) return;
    for (const { key, re } of HEAD_ALIASES) {
      if (re.test(txt) && ![...map.values()].includes(key)) {
        map.set(c, key);
        return;
      }
    }
  });
  const has = (k: ColKey) => [...map.values()].includes(k);
  if (has("name") && (has("code") || has("quantity") || has("category"))) {
    headerRow = r;
    for (const [c, k] of map) colMap.set(c, k);
    break;
  }
}
if (headerRow === -1) {
  console.error("❌ header row not found");
  process.exit(1);
}
console.log(`header row: ${headerRow}, columns:`, [...colMap].map(([c, k]) => `${c}→${k}`).join(", "));

/* ------------------------------ 3. parse rows ------------------------------ */
type Art = {
  row: number;
  code: string;
  name: string;
  category: string;
  unit: string;
  qty: number;
  min: number;
  location: string;
  supplier: string;
};
const arts: Art[] = [];
for (let r = headerRow + 1; r <= ws.rowCount; r++) {
  const row = ws.getRow(r);
  const get = (k: ColKey): ExcelJS.CellValue => {
    for (const [c, key] of colMap) if (key === k) return row.getCell(c).value;
    return null;
  };
  const name = cellText(get("name")).trim();
  const code = cellText(get("code")).trim();
  const qtyCell = get("quantity");
  const qty = Math.max(0, Math.round(toNumber(qtyCell)));
  if (!name && !code && qtyCell === null) continue; // blank line
  if (!name) continue;
  arts.push({
    row: r,
    code,
    name,
    category: cellText(get("category")).trim(),
    unit: cellText(get("unit")).trim(),
    qty,
    min: Math.max(0, Math.round(toNumber(get("minStock")))),
    location: cellText(get("location")).trim(),
    supplier: cellText(get("supplier")).trim(),
  });
}

const coded = arts.filter((a) => a.code);
const uncoded = arts.filter((a) => !a.code);
console.log(`\nparsed articles: ${arts.length} (coded ${coded.length}, uncoded ${uncoded.length})`);
console.log(`excel qty>0: ${arts.filter((a) => a.qty > 0).length} | qty=0 (rupture): ${arts.filter((a) => a.qty === 0).length} | total units: ${arts.reduce((s, a) => s + a.qty, 0)}`);

/* duplicates inside the Excel (uncoded, same normalized name) */
const dupMap = new Map<string, number>();
for (const a of uncoded) dupMap.set(nameKey(a.name), (dupMap.get(nameKey(a.name)) ?? 0) + 1);
const dups = [...dupMap].filter(([, n]) => n > 1);
if (dups.length) {
  console.log(`\n⚠ duplicate names in Excel: ${dups.length}`);
  dups.forEach(([k, n]) => console.log(`   "${k}" ×${n}`));
}

/* ------------------------- 4. load DB + match ------------------------------ */
const [dbMats, dbSups] = await Promise.all([db.material.findMany({ include: { supplier: { select: { name: true } } } }), db.supplier.findMany()]);
const byCode = new Map(dbMats.map((m) => [m.code.toLowerCase(), m]));

// normalized-name index over DB materials WITHOUT an Excel code match target —
// we only use it for uncoded rows; IMP-### rows are the natural targets.
const dbUncoded = dbMats.filter((m) => !/^MAT-\d+$/i.test(m.code));
const nameIndex = new Map<string, typeof dbUncoded>();
for (const m of dbUncoded) {
  const k = nameKey(m.name);
  const arr = nameIndex.get(k) ?? [];
  arr.push(m);
  nameIndex.set(k, arr);
}

type Match = { art: Art; mat: (typeof dbMats)[number] | null; via: "code" | "name" | "NEW" };
const matches: Match[] = [];
const usedIds = new Set<string>();

for (const a of arts) {
  if (a.code) {
    const m = byCode.get(a.code.toLowerCase());
    if (m && !usedIds.has(m.id)) {
      usedIds.add(m.id);
      matches.push({ art: a, mat: m, via: "code" });
      continue;
    }
    if (m && usedIds.has(m.id)) {
      console.log(`⚠ row ${a.row} code ${a.code} maps to an already-used material — treating as name match`);
    }
    // fall through to name matching
  }
  const cands = nameIndex.get(nameKey(a.name)) ?? [];
  const free = cands.find((m) => !usedIds.has(m.id));
  if (free) {
    usedIds.add(free.id);
    matches.push({ art: a, mat: free, via: "name" });
  } else {
    matches.push({ art: a, mat: null, via: "NEW" });
  }
}

const matched = matches.filter((m) => m.mat);
const news = matches.filter((m) => !m.mat);
const dbUnmatched = dbMats.filter((m) => !usedIds.has(m.id));
console.log(`\nmatch: byCode ${matched.filter((m) => m.via === "code").length} | byName ${matched.filter((m) => m.via === "name").length} | NEW ${news.length}`);
console.log(`DB materials never matched: ${dbUnmatched.length}`);
dbUnmatched.slice(0, 10).forEach((m) => console.log(`   unused DB: ${m.code} "${m.name}"`));
news.forEach((m) => console.log(`   NEW excel row ${m.art.row}: "${m.art.name}" qty=${m.art.qty}`));

/* projected stock statuses after import */
const proj = matched.map((m) => {
  const q = m.art.qty;
  const min = m.art.min > 0 ? m.art.min : (m.mat as { minStock: number }).minStock;
  return q === 0 ? "OUT" : q <= min ? "LOW" : "OK";
});
console.log(`\nprojected statuses: OUT ${proj.filter((s) => s === "OUT").length} | LOW ${proj.filter((s) => s === "LOW").length} | OK ${proj.filter((s) => s === "OK").length}`);

/* sample of what will change */
console.log("\nsample updates:");
matched.slice(0, 8).forEach((m) =>
  console.log(`   ${m.mat!.code} "${m.art.name}" qty ${(m.mat as { quantity: number }).quantity}→${m.art.qty}, min ${(m.mat as { minStock: number }).minStock}→${m.art.min || (m.mat as { minStock: number }).minStock} (via ${m.via})`),
);

/* ------------------------------ 5. apply ----------------------------------- */
if (!APPLY) {
  console.log("\n🔍 DRY RUN — rerun with --apply to write changes.");
  await db.$disconnect();
  process.exit(0);
}

const supByName = new Map(dbSups.map((s) => [s.name.trim().toLowerCase(), s]));
let impNext = dbMats.reduce((mx, m) => {
  const n = /^IMP-(\d+)$/i.exec(m.code);
  return n ? Math.max(mx, Number(n[1])) : mx;
}, 0) + 1;

let updated = 0;
let created = 0;
let failed = 0;

for (const m of matches) {
  const a = m.art;
  try {
    let supplierId: string | undefined;
    if (a.supplier) {
      let sup = supByName.get(a.supplier.toLowerCase());
      if (!sup) {
        sup = await db.supplier.create({ data: { name: a.supplier } });
        supByName.set(sup.name.toLowerCase(), sup);
      }
      supplierId = sup.id;
    }

    if (m.mat) {
      await db.material.update({
        where: { id: m.mat.id },
        data: {
          quantity: a.qty, // always — this is the point of the import
          ...(a.min > 0 ? { minStock: a.min } : {}),
          ...(a.unit ? { unit: a.unit } : {}),
          ...(a.category ? { category: a.category } : {}),
          ...(a.location ? { location: a.location } : {}),
          ...(supplierId ? { supplierId } : {}),
        },
      });
      updated++;
    } else {
      const code = a.code || `IMP-${String(impNext++).padStart(3, "0")}`;
      await db.material.create({
        data: {
          code,
          name: a.name,
          category: a.category || "متنوع",
          unit: a.unit || "وحدة",
          quantity: a.qty,
          minStock: a.min,
          location: a.location || null,
          supplierId: supplierId ?? null,
        },
      });
      created++;
    }
  } catch (e) {
    failed++;
    console.error(`   ❌ row ${a.row} "${a.name}": ${e instanceof Error ? e.message : e}`);
  }
}

await db.auditLog.create({
  data: {
    action: "IMPORT",
    entity: "Material",
    entityId: null,
    details: `استيراد كميات الجرد من "Articles & stock nv.xlsx": ${updated} مادة حُدّثت، ${created} أُنشئت، ${failed} فشلت`,
    userName: "محمد النحوي",
  },
});

console.log(`\n✅ applied: ${updated} updated, ${created} created, ${failed} failed`);
await db.$disconnect();
