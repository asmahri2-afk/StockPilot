import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, parseImage, saveImage, CURRENT_USER } from "@/lib/api-helpers";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");

  const existing = await db.material.findUnique({ where: { id } });
  if (!existing) return bad("المادة غير موجودة", 404);

  const img = parseImage(body.image);
  if (typeof img === "string") return bad(img);

  const material = await db.material.update({
    where: { id },
    data: {
      name: body.name ?? existing.name,
      category: body.category ?? existing.category,
      unit: body.unit ?? existing.unit,
      quantity: body.quantity !== undefined ? Number(body.quantity) : existing.quantity,
      minStock: body.minStock !== undefined ? Number(body.minStock) : existing.minStock,
      unitPrice: body.unitPrice !== undefined ? Number(body.unitPrice) : existing.unitPrice,
      location: body.location !== undefined ? body.location : existing.location,
      supplierId: body.supplierId !== undefined ? body.supplierId || null : existing.supplierId,
    },
  });
  if (img) await saveImage(id, img);
  else if (body.image === null) await db.materialImage.deleteMany({ where: { materialId: id } });
  await writeAudit("تعديل", "مادة", existing.code, `تعديل بيانات المادة: ${material.name}${img ? " (تحديث الصورة)" : body.image === null ? " (حذف الصورة)" : ""}`, CURRENT_USER);
  return ok(material);
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const existing = await db.material.findUnique({ where: { id }, include: { _count: { select: { movements: true, orderItems: true, poItems: true } } } });
  if (!existing) return bad("المادة غير موجودة", 404);
  if (existing._count.movements > 0 || existing._count.orderItems > 0 || existing._count.poItems > 0) {
    return bad("لا يمكن حذف مادة لها حركات أو طلبات مسجلة. يمكنك تعديل بياناتها فقط.");
  }
  await db.material.delete({ where: { id } });
  await writeAudit("حذف", "مادة", existing.code, `حذف المادة: ${existing.name}`, CURRENT_USER);
  return ok({ success: true });
}
