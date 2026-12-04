import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, pad3, CURRENT_USER } from "@/lib/api-helpers";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "";
  const pos = await db.purchaseOrder.findMany({
    include: {
      supplier: true,
      items: { include: { material: true } },
      invoice: { select: { fileName: true, mime: true, size: true, updatedAt: true } },
    },
    orderBy: { orderDate: "desc" },
  });
  let list = pos;
  if (status) list = list.filter((p) => p.status === status);
  return ok(list);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");
  const { supplierId, status, expectedDate, notes, items } = body;
  if (!supplierId) return bad("المورد مطلوب");
  if (!Array.isArray(items) || items.length === 0) return bad("أضف مادة واحدة على الأقل");
  for (const it of items) {
    if (!it.materialId || !Number(it.quantity) || Number(it.quantity) <= 0) return bad("الكميات يجب أن تكون أرقاماً موجبة");
    if (Number(it.unitPrice) === undefined || Number(it.unitPrice) < 0) return bad("الثمن الوحدوي غير صالح");
  }

  const year = new Date().getFullYear();
  const count = await db.purchaseOrder.count();
  const number = `BC-${year}-${pad3(count + 1)}`;
  const total = items.reduce((s: number, it: { quantity: number; unitPrice: number }) => s + Number(it.quantity) * Number(it.unitPrice), 0);

  const po = await db.purchaseOrder.create({
    data: {
      number,
      supplierId,
      status: status === "DRAFT" ? "DRAFT" : "SENT",
      expectedDate: expectedDate ? new Date(expectedDate) : null,
      notes: notes || null,
      total: Math.round(total * 100) / 100,
      items: {
        create: items.map((it: { materialId: string; quantity: number; unitPrice: number }) => ({
          materialId: it.materialId,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
        })),
      },
    },
    include: { supplier: true, items: { include: { material: true } } },
  });
  await writeAudit("إنشاء", "أمر شراء", number, `أمر شراء بمجموع ${total.toFixed(2)} درهم`, CURRENT_USER);
  return ok(po, 201);
}
