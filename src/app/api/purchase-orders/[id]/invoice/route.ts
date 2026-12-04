import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bad, ok, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

type Ctx = { params: Promise<{ id: string }> };

const MAX_SIZE = 8 * 1024 * 1024; // 8 ميغابايت
const ALLOWED = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** ترميز اسم الملف في الترويسة — ASCII + UTF-8 (RFC 5987) للأسماء العربية */
function contentDisposition(kind: "inline" | "attachment", fileName: string) {
  const ascii = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** GET — تحميل/عرض الفاتورة (؟download=1 يجبر التنزيل باسم الملف الأصلي) */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const inv = await db.pOInvoice.findUnique({
    where: { purchaseOrderId: id },
    include: { purchaseOrder: { select: { number: true } } },
  });
  if (!inv) return bad("لا توجد فاتورة مرفقة بهذا الأمر", 404);
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new Response(new Uint8Array(inv.data), {
    headers: {
      "Content-Type": inv.mime,
      "Content-Length": String(inv.size || inv.data.byteLength),
      "Content-Disposition": contentDisposition(download ? "attachment" : "inline", inv.fileName),
      "Cache-Control": "no-store",
    },
  });
}

/** POST — إرفاق الفاتورة أو تحيينها (استبدال الملف) */
export async function POST(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const po = await db.purchaseOrder.findUnique({ where: { id } });
  if (!po) return bad("أمر الشراء غير موجود", 404);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) return bad("اختر ملف الفاتورة");

  let mime = file.type || "";
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!mime && EXT_MIME[ext]) mime = EXT_MIME[ext];
  if (!ALLOWED.has(mime)) return bad("نوع الملف غير مدعوم (المسموح: PDF، JPG، PNG، WEBP)");
  if (file.size > MAX_SIZE) return bad("الملف كبير جداً (الحد 8 ميغابايت)");
  if (file.size === 0) return bad("الملف فارغ");

  const buf = Buffer.from(await file.arrayBuffer());
  const data = new Uint8Array(buf.byteLength);
  data.set(buf);

  const inv = await db.pOInvoice.upsert({
    where: { purchaseOrderId: id },
    create: {
      purchaseOrderId: id,
      fileName: file.name || `facture-${po.number}`,
      mime,
      size: file.size,
      data,
      uploadedBy: CURRENT_USER,
    },
    update: {
      fileName: file.name || `facture-${po.number}`,
      mime,
      size: file.size,
      data,
      uploadedBy: CURRENT_USER,
    },
  });

  const replaced = inv.createdAt.getTime() !== inv.updatedAt.getTime();
  await writeAudit(
    replaced ? "تحيين" : "إرفاق",
    "فاتورة أمر شراء",
    po.number,
    `${replaced ? "استبدال ملف الفاتورة" : "إرفاق فاتورة أمر الشراء"}: ${inv.fileName} (${Math.max(1, Math.round(inv.size / 1024))} ك.ب)`,
    CURRENT_USER
  );

  const updated = await db.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true,
      items: { include: { material: true } },
      invoice: { select: { fileName: true, mime: true, size: true, updatedAt: true } },
    },
  });
  return ok(updated, replaced ? 200 : 201);
}

/** DELETE — إزالة الفاتورة (يُسمح بإعادة إرفاقها لاحقاً) */
export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { invoice: true } });
  if (!po) return bad("أمر الشراء غير موجود", 404);
  if (!po.invoice) return bad("لا توجد فاتورة مرفقة بهذا الأمر", 404);
  await db.pOInvoice.delete({ where: { purchaseOrderId: id } });
  await writeAudit("حذف", "فاتورة أمر شراء", po.number, `حذف ملف الفاتورة: ${po.invoice.fileName}`, CURRENT_USER);
  return ok({ success: true });
}
