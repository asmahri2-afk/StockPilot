import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const status = body?.status;
  const VALID = ["DRAFT", "SENT", "RECEIVED", "CANCELLED"];
  if (!status || !VALID.includes(status)) return bad("حالة غير صالحة");

  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { items: { include: { material: true } } } });
  if (!po) return bad("أمر الشراء غير موجود", 404);
  if (po.status === "RECEIVED" && status !== "RECEIVED") return bad("تم استلام هذا الأمر مسبقاً");

  if (status === "RECEIVED") {
    await db.$transaction(async (tx) => {
      for (const it of po.items) {
        await tx.material.update({ where: { id: it.materialId }, data: { quantity: { increment: it.quantity } } });
        await tx.movement.create({
          data: {
            materialId: it.materialId, type: "IN", quantity: it.quantity,
            reason: `استلام أمر الشراء ${po.number}`, department: null, userName: CURRENT_USER,
          },
        });
      }
      await tx.purchaseOrder.update({ where: { id }, data: { status } });
    });
  } else {
    await db.purchaseOrder.update({ where: { id }, data: { status } });
  }

  const updated = await db.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true,
      items: { include: { material: true } },
      invoice: { select: { fileName: true, mime: true, size: true, updatedAt: true } },
    },
  });
  await writeAudit("تحديث", "أمر شراء", po.number, `تغيير الحالة إلى: ${status === "RECEIVED" ? "مُستلَم" : status === "SENT" ? "مُرسَل" : status === "CANCELLED" ? "ملغى" : "مسودة"}`, CURRENT_USER);
  return ok(updated);
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const po = await db.purchaseOrder.findUnique({ where: { id } });
  if (!po) return bad("أمر الشراء غير موجود", 404);
  if (po.status === "RECEIVED") return bad("لا يمكن حذف أمر شراء مُستلَم");
  await db.purchaseOrder.delete({ where: { id } });
  await writeAudit("حذف", "أمر شراء", po.number, `حذف أمر الشراء`, CURRENT_USER);
  return ok({ success: true });
}
