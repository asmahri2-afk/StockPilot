import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, pad3, CURRENT_USER } from "@/lib/api-helpers";

const ORDER_INCLUDE = {
  items: { include: { material: { include: { image: { select: { updatedAt: true } } } } } },
} satisfies Prisma.OrderInclude;

type OrderWithImage = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

/** نسخة الصورة فقط (بدون بيانات الصورة) لتغذية الصور المصغرة في الشارات */
function serializeOrder(o: OrderWithImage) {
  return {
    ...o,
    items: o.items.map((it) => {
      const { image, ...material } = it.material;
      return { ...it, material: { ...material, imageVersion: image?.updatedAt ? image.updatedAt.getTime() : 0 } };
    }),
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "";
  const orders = await db.order.findMany({
    include: ORDER_INCLUDE,
    orderBy: { date: "desc" },
  });
  let list = orders.map(serializeOrder);
  if (status) list = list.filter((o) => o.status === status);
  return ok(list);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");
  const { department, requester, priority, notes, items } = body;
  if (!department || !requester) return bad("القسم ومقدم الطلب مطلوبان");
  if (!Array.isArray(items) || items.length === 0) return bad("أضف مادة واحدة على الأقل إلى الطلب");
  for (const it of items) {
    if (!it.materialId || !Number(it.quantity) || Number(it.quantity) <= 0) return bad("الكميات يجب أن تكون أرقاماً موجبة");
  }

  const year = new Date().getFullYear();
  const count = await db.order.count();
  const number = `DEM-${year}-${pad3(count + 1)}`;

  const order = await db.order.create({
    data: {
      number,
      department,
      requester,
      priority: priority || "NORMAL",
      notes: notes || null,
      status: "PENDING",
      items: { create: items.map((it: { materialId: string; quantity: number }) => ({ materialId: it.materialId, quantity: Number(it.quantity) })) },
    },
    include: ORDER_INCLUDE,
  });
  await writeAudit("إنشاء", "طلب", number, `طلب جديد من ${department} (${items.length} مادة)`, requester);
  return ok(serializeOrder(order), 201);
}
