/**
 * Import material images from "Rapport_Stock_Actuel (4).xlsx"
 * (sheet "STOCK ACTUEL") into StockPilot — one image per article.
 *
 * The Excel embeds 315 images as oneCellAnchor drawings:
 *   - row0=0  : report banner (skipped)
 *   - row0>=4 : article photos — the anchor row maps to the SAME sheet row
 *     as the article (verified: first anchor row0=4 -> "Adapteur tv",
 *     last anchor row0=369 -> "Visiére de protection faciale").
 *
 * Processing per image (mirrors the UI upload pipeline):
 *   - jpeg -> sharp auto-orient + resize 256px inside, quality 82
 *   - png  -> sharp auto-orient + resize 256px inside (transparency kept)
 *   - upsert into MaterialImage (replaces wrong old images, e.g. the
 *     receipt photo currently stored for "Adapteur tv")
 *
 * Matching: exact trimmed name first, then normalized name (nameKey).
 *
 * Run:  bun scripts/import_material_images.ts          (dry-run)
 *       bun scripts/import_material_images.ts --apply  (write to DB)
 */
import { PrismaClient } from "@prisma/client";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const db = new PrismaClient();
const APPLY = process.argv.includes("--apply");
const SRC = "/home/z/my-project/upload/Rapport_Stock_Actuel (4).xlsx";
const EX = "/tmp/imgimport";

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

function nameKey(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

function pushIdx(idx: Map<string, string[]>, key: string, id: string) {
  const arr = idx.get(key) ?? [];
  arr.push(id);
  idx.set(key, arr);
}

/* --------------------- 1. unzip + parse drawing anchors -------------------- */
execSync(`rm -rf ${EX} && mkdir -p ${EX} && unzip -o -q "${SRC}" -d ${EX}`);

const draw = fs.readFileSync(path.join(EX, "xl/drawings/drawing1.xml"), "utf8");
const rels = fs.readFileSync(path.join(EX, "xl/drawings/_rels/drawing1.xml.rels"), "utf8");

const rid2file = new Map<string, string>();
for (const rel of rels.matchAll(/Id="(rId\d+)"[^>]*Target="\.\.\/media\/([^"]+)"/g)) {
  rid2file.set(rel[1], rel[2]);
}

type Anchor = { row0: number; col0: number; cx: number; cy: number; media: string };
const anchors: Anchor[] = [];
for (const block of draw.matchAll(/<xdr:oneCellAnchor>([\s\S]*?)<\/xdr:oneCellAnchor>/g)) {
  const blk = block[1];
  const row = /<xdr:row>(\d+)<\/xdr:row>/.exec(blk);
  const col = /<xdr:col>(\d+)<\/xdr:col>/.exec(blk);
  const ext = /<xdr:ext cx="(\d+)" cy="(\d+)"/.exec(blk);
  const rid = /r:embed="(rId\d+)"/.exec(blk);
  if (!row || !rid || !rid2file.has(rid[1])) continue;
  anchors.push({
    row0: Number(row[1]),
    col0: col ? Number(col[1]) : -1,
    cx: ext ? Number(ext[1]) : 0,
    cy: ext ? Number(ext[2]) : 0,
    media: rid2file.get(rid[1])!,
  });
}
console.log(`anchors: ${anchors.length} | media files: ${rid2file.size}`);

/* --------------------- 2. read article names per row ----------------------- */
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(SRC);
const ws = wb.getWorksheet("STOCK ACTUEL") ?? wb.worksheets[0];
console.log(`worksheet: "${ws.name}" rows: ${ws.rowCount}`);

const rowName = new Map<number, string>();
const rowCat = new Map<number, string>();
for (let r = 1; r <= ws.rowCount; r++) {
  const name = cellText(ws.getRow(r).getCell(2).value).trim();
  if (name) {
    rowName.set(r, name);
    rowCat.set(r, cellText(ws.getRow(r).getCell(3).value).trim());
  }
}
console.log(`rows with a name in column B: ${rowName.size} (first data rows: 5..${ws.rowCount})`);

/* ------------------------- 3. load DB + build index ------------------------ */
const dbMats = await db.material.findMany({ select: { id: true, code: true, name: true } });
const existingImgs = await db.materialImage.findMany({ select: { materialId: true } });
const existingSet = new Set(existingImgs.map((e) => e.materialId));

const byExact = new Map<string, string[]>();
const byKey = new Map<string, string[]>();
for (const mat of dbMats) {
  pushIdx(byExact, mat.name.trim(), mat.id);
  pushIdx(byKey, nameKey(mat.name), mat.id);
}
console.log(`DB materials: ${dbMats.length} | existing images: ${existingSet.size}`);

/* ------------------- 4. map every anchor to a material --------------------- */
type Mapping = { anchor: Anchor; row1: number; name: string; matId: string | null; via: "exact" | "key" | null; note?: string };
const usedIds = new Set<string>();
const mappings: Mapping[] = [];
const skippedBanner: Anchor[] = [];
const rowSeen = new Map<number, string>(); // detect duplicate anchors on one row

for (const a of anchors) {
  const row1 = a.row0 + 1;
  if (a.row0 === 0 || a.cx > 2_000_000) {
    skippedBanner.push(a);
    continue;
  }
  const name = rowName.get(row1) ?? "";
  if (!name) {
    mappings.push({ anchor: a, row1, name: "(no name)", matId: null, via: null, note: "row has no article name" });
    continue;
  }
  if (rowSeen.has(row1)) {
    mappings.push({ anchor: a, row1, name, matId: null, via: null, note: `duplicate anchor on row (first uses ${rowSeen.get(row1)})` });
    continue;
  }
  rowSeen.set(row1, a.media);

  // exact match first
  const exactCands = (byExact.get(name) ?? []).filter((id) => !usedIds.has(id));
  if (exactCands.length > 0) {
    usedIds.add(exactCands[0]);
    mappings.push({ anchor: a, row1, name, matId: exactCands[0], via: "exact" });
    continue;
  }
  const keyCands = (byKey.get(nameKey(name)) ?? []).filter((id) => !usedIds.has(id));
  if (keyCands.length > 0) {
    usedIds.add(keyCands[0]);
    mappings.push({ anchor: a, row1, name, matId: keyCands[0], via: "key" });
    continue;
  }
  mappings.push({ anchor: a, row1, name, matId: null, via: null, note: "no DB material matched" });
}

const matched = mappings.filter((mp) => mp.matId);
const unmatched = mappings.filter((mp) => !mp.matId);
console.log(`\nmapping: banner ${skippedBanner.length} | article anchors ${mappings.length} | matched ${matched.length} (exact ${matched.filter((mp) => mp.via === "exact").length}, normalized ${matched.filter((mp) => mp.via === "key").length}) | unmatched ${unmatched.length}`);
unmatched.forEach((mp) => console.log(`   unmatched row1=${mp.row1} "${mp.name}" — ${mp.note}`));
const replaced = matched.filter((mp) => existingSet.has(mp.matId!)).length;
console.log(`matched materials that already have an image (will be REPLACED): ${replaced}`);
const matById = new Map(dbMats.map((mm) => [mm.id, mm]));
console.log("\nsample mappings:");
matched.slice(0, 6).forEach((mp) => console.log(`   row1=${mp.row1} "${mp.name}" -> ${matById.get(mp.matId!)?.code} "${matById.get(mp.matId!)?.name}" (${mp.via})`));

/* media size stats (raw) */
let rawTotal = 0;
for (const mp of matched) rawTotal += fs.statSync(path.join(EX, "xl/media", mp.anchor.media)).size;
console.log(`\nraw media total: ${(rawTotal / 1024 / 1024).toFixed(1)} MB (avg ${(rawTotal / Math.max(1, matched.length) / 1024).toFixed(0)} KB)`);

/* ------------------------------ 5. apply ----------------------------------- */
if (!APPLY) {
  console.log("\n🔍 DRY RUN — rerun with --apply to write changes.");
  await db.$disconnect();
  process.exit(0);
}

let updated = 0;
let failed = 0;
let pngCount = 0;
let bytesTotal = 0;

for (const mp of matched) {
  try {
    const srcFile = path.join(EX, "xl/media", mp.anchor.media);
    const isPng = path.extname(mp.anchor.media).toLowerCase() === ".png";
    const pipe = sharp(srcFile, { failOn: "none" }).rotate();
    const out = isPng
      ? await pipe.resize(256, 256, { fit: "inside", withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true })
      : await pipe.resize(256, 256, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
    if (isPng) pngCount++;
    bytesTotal += out.data.length;
    await db.materialImage.upsert({
      where: { materialId: mp.matId! },
      update: { data: new Uint8Array(out.data), mime: isPng ? "image/png" : "image/jpeg" },
      create: { materialId: mp.matId!, data: new Uint8Array(out.data), mime: isPng ? "image/png" : "image/jpeg" },
    });
    updated++;
  } catch (e) {
    failed++;
    console.error(`   ❌ row1=${mp.row1} "${mp.name}": ${e instanceof Error ? e.message : e}`);
  }
}

await db.auditLog.create({
  data: {
    action: "IMPORT_IMAGES",
    entity: "MaterialImage",
    entityId: null,
    details: `استيراد صور المواد من "Rapport_Stock_Actuel (4).xlsx": ${updated} صورة رُبطت بمواد (${pngCount} PNG)، ${unmatched.length} بلا مطابقة، ${failed} فشلت`,
    userName: "محمد النحوي",
  },
});

const after = await db.materialImage.count();
console.log(`\n✅ applied: ${updated} images upserted (${pngCount} png), ${failed} failed`);
console.log(`compressed total: ${(bytesTotal / 1024 / 1024).toFixed(1)} MB`);
console.log(`MaterialImage rows now: ${after} | materials without image: ${dbMats.length - after}`);
await db.$disconnect();
