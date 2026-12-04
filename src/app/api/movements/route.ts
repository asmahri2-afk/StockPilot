import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "";
  const limit = Math.min(Number(searchParams.get("limit")) || 200, 500);
  const movements = await db.movement.findMany({
    include: { material: true },
    orderBy: { date: "desc" },
    take: limit,
  });
  let list = movements;
  if (type === "IN" || type === "OUT") list = list.filter((m) => m.type === type);
  return ok(list);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");
  const { materialId, type, quantity, reason, department } = body;
  if (!materialId || (type !== "IN" && type !== "OUT")) return bad("المادة ونوع الحركة مطلوبان");
  const qty = Number(quantity);
  if (!qty || qty <= 0) return bad("الكمية يجب أن تكون رقماً موجباً");

  const material = await db.material.findUnique({ where: { id: materialId } });
  if (!material) return bad("المادة غير موجودة", 404);
  if (type === "OUT" && material.quantity < qty) {
    return bad(`المخزون غير كافٍ (المتوفر ${material.quantity} ${material.unit})`);
  }

  const [movement] = await db.$transaction([
    db.movement.create({
      data: { materialId, type, quantity: qty, reason: reason || null, department: department || null, userName: CURRENT_USER },
    }),
    db.material.update({
      where: { id: materialId },
      data: { quantity: type === "IN" ? { increment: qty } : { decrement: qty } },
    }),
  ]);

  await writeAudit(
    type === "IN" ? "إدخال" : "إخراج",
    "حركة مخزون",
    material.code,
    `${type === "IN" ? "إدخال" : "إخراج"} ${qty} ${material.unit} — ${material.name}${reason ? ` (${reason})` : ""}`,
    CURRENT_USER
  );

  const full = await db.movement.findUnique({ where: { id: movement.id }, include: { material: true } });
  return ok(full, 201);
}
