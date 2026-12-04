import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

function durLabel(from: Date, to: Date | null): string {
  if (!to) return "—";
  const t = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
  return `${d > 0 ? d + "ي " : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const status = body?.status;
  const VALID = ["PENDING", "APPROVED", "REJECTED", "DELIVERED"];
  if (!status || !VALID.includes(status)) return bad("حالة غير صالحة");

  const order = await db.order.findUnique({ where: { id }, include: { items: { include: { material: true } } } });
  if (!order) return bad("الطلب غير موجود", 404);
  if (order.status === "DELIVERED") return bad("تم تسليم هذا الطلب مسبقاً");

  if (status === "DELIVERED") {
    // تسليم المواد المتبقية فقط (المواد المسلَّمة فردياً لها deliveredAt)
    const remaining = order.items.filter((it) => !it.deliveredAt);
    if (remaining.length === 0) return bad("جميع مواد هذا الطلب مسلَّمة مسبقاً");
    // Check stock then deduct in a transaction
    for (const it of remaining) {
      if (it.material.quantity < it.quantity) {
        return bad(`المخزون غير كافٍ من: ${it.material.name} (المتوفر ${it.material.quantity} ${it.material.unit})`);
      }
    }
    const now = new Date();
    await db.$transaction(async (tx) => {
      for (const it of remaining) {
        await tx.material.update({ where: { id: it.materialId }, data: { quantity: { decrement: it.quantity } } });
        await tx.movement.create({
          data: {
            materialId: it.materialId, type: "OUT", quantity: it.quantity,
            reason: `تسليم الطلب ${order.number}`, department: order.department, userName: CURRENT_USER,
          },
        });
      }
      await tx.orderItem.updateMany({ where: { id: { in: remaining.map((r) => r.id) } }, data: { deliveredAt: now } });
      await tx.order.update({ where: { id }, data: { status, deliveredAt: now } });
    });
  } else {
    await db.order.update({ where: { id }, data: { status } });
  }

  const updated = await db.order.findUnique({ where: { id }, include: { items: { include: { material: true } } } });
  const durNote = status === "DELIVERED" && updated ? ` — مدة التسليم: ${durLabel(updated.date, updated.deliveredAt)}` : "";
  await writeAudit("تحديث", "طلب", order.number, `تغيير حالة الطلب إلى: ${status === "APPROVED" ? "موافق عليه" : status === "REJECTED" ? "مرفوض" : status === "DELIVERED" ? "مسلَّم" : "معلق"}${durNote}`, CURRENT_USER);
  return ok(updated);
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const order = await db.order.findUnique({ where: { id } });
  if (!order) return bad("الطلب غير موجود", 404);
  if (order.status !== "PENDING") return bad("يمكن حذف الطلبات المعلقة فقط");
  await db.order.delete({ where: { id } });
  await writeAudit("حذف", "طلب", order.number, `حذف الطلب`, CURRENT_USER);
  return ok({ success: true });
}
