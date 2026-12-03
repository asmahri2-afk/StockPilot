/** Exact replica of /api/import header detection (no DB), run on the converted file. */
import ExcelJS from "exceljs";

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
  code: "code", "الرمز": "code", "المرجع": "code",
  name: "name", designation: "name", "désignation": "name", "الاسم": "name", "اسم الماده": "name", "اسم المادة": "name",
  category: "category", categorie: "category", "catégorie": "category", "الفئه": "category", "الفئة": "category",
  unit: "unit", unite: "unit", "unité": "unit", "الوحده": "unit", "الوحدة": "unit",
  quantity: "quantity", qte: "quantity", "qté": "quantity", qty: "quantity", "الكميه": "quantity", "الكمية": "quantity",
  "min stock": "minStock", "seuil min": "minStock", "seuil minimal": "minStock", minimum: "minStock", "الحد الادني": "minStock", "الحد الأدنى": "minStock",
  "prix unitaire": "unitPrice", prix: "unitPrice", "الثمن الوحدوي": "unitPrice", "الثمن": "unitPrice",
  location: "location", emplacement: "location", "الموقع": "location",
  supplier: "supplier", fournisseur: "supplier", "المورد": "supplier",
};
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

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile("/home/z/my-project/download/قالب_الاستيراد_جرد_المخزون.xlsx");
const ws = wb.worksheets[0];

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

console.log("headerRow =", headerRow);
console.log("colMap =", Object.fromEntries(colMap));
if (headerRow > 0) {
  const row = ws.getRow(headerRow + 1);
  const get = (k: ColKey) => {
    for (const [c, key] of colMap) if (key === k) return row.getCell(c).value;
    return null;
  };
  console.log("first data row →", {
    name: cellText(get("name")),
    category: cellText(get("category")),
    unit: cellText(get("unit")),
    quantity: get("quantity"),
    minStock: get("minStock"),
  });
  const last = ws.getRow(ws.rowCount);
  console.log("last data row  →", {
    name: cellText(last.getCell([...colMap].find(([, k]) => k === "name")![0])),
    quantity: last.getCell([...colMap].find(([, k]) => k === "quantity")![0]).value,
  });
  console.log("VERDICT: IMPORTABLE ✓");
} else {
  console.log("VERDICT: FAIL ✗");
}
