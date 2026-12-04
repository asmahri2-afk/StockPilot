import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

type Ctx = { params: Promise<{ id: string; itemId: string }> };

function durLabel(from: Date, to: Date): string {
  const t = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
  return `${d > 0 ? d + "ي " : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** تسليم مادة واحدة من الطلب (واحداً واحداً) — خصم المخزون + حركة + أيقونة ✅ */
export async function POST(_request: NextRequest, ctx: Ctx) {
  const { id, itemId } = await ctx.params;

  const order = await db.order.findUnique({ where: { id }, include: { items: { include: { material: true } } } });
  if (!order) return bad("الطلب غير موجود", 404);
  if (order.status === "DELIVERED") return bad("تم تسليم هذا الطلب مسبقاً");
  if (order.status !== "APPROVED") return bad("يجب الموافقة على الطلب قبل التسليم");

  const item = order.items.find((it) => it.id === itemId);
  if (!item) return bad("المادة غير موجودة في هذا الطلب", 404);
  if (item.deliveredAt) return bad("تم تسليم هذه المادة مسبقاً");
  if (item.material.quantity < item.quantity) {
    return bad(`المخزون غير كافٍ من: ${item.material.name} (المتوفر ${item.material.quantity} ${item.material.unit})`);
  }

  const now = new Date();
  const rest = order.items.filter((it) => it.id !== itemId && !it.deliveredAt);
  const completesOrder = rest.length === 0;

  await db.$transaction(async (tx) => {
    await tx.material.update({ where: { id: item.materialId }, data: { quantity: { decrement: item.quantity } } });
    await tx.movement.create({
      data: {
        materialId: item.materialId, type: "OUT", quantity: item.quantity,
        reason: `تسليم ${item.material.name} من الطلب ${order.number}`, department: order.department, userName: CURRENT_USER,
      },
    });
    await tx.orderItem.update({ where: { id: itemId }, data: { deliveredAt: now } });
    if (completesOrder) {
      await tx.order.update({ where: { id }, data: { status: "DELIVERED", deliveredAt: now } });
    }
  });

  const updated = await db.order.findUnique({ where: { id }, include: { items: { include: { material: true } } } });
  await writeAudit(
    "تسليم", "طلب", order.number,
    completesOrder
      ? `اكتمل تسليم الطلب (${order.items.length} مادة) — مدة التسليم: ${durLabel(order.date, now)}`
      : `تسليم مادة: ${item.material.name} × ${item.quantity} (بقيت ${rest.length} مادة)`,
    CURRENT_USER
  );
  return ok(updated);
}
