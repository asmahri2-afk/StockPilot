import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");
  const existing = await db.supplier.findUnique({ where: { id } });
  if (!existing) return bad("المورد غير موجود", 404);

  const supplier = await db.supplier.update({
    where: { id },
    data: {
      name: body.name ?? existing.name,
      contactPerson: body.contactPerson !== undefined ? body.contactPerson : existing.contactPerson,
      phone: body.phone !== undefined ? body.phone : existing.phone,
      email: body.email !== undefined ? body.email : existing.email,
      city: body.city !== undefined ? body.city : existing.city,
      notes: body.notes !== undefined ? body.notes : existing.notes,
    },
  });
  await writeAudit("تعديل", "مورد", supplier.name, `تعديل بيانات المورد`, CURRENT_USER);
  return ok(supplier);
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const existing = await db.supplier.findUnique({
    where: { id },
    include: { _count: { select: { materials: true, purchaseOrders: true } } },
  });
  if (!existing) return bad("المورد غير موجود", 404);
  if (existing._count.materials > 0 || existing._count.purchaseOrders > 0) {
    return bad("لا يمكن حذف مورد مرتبط بمواد أو أوامر شراء.");
  }
  await db.supplier.delete({ where: { id } });
  await writeAudit("حذف", "مورد", existing.name, `حذف المورد`, CURRENT_USER);
  return ok({ success: true });
}
