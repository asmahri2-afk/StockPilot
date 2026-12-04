import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

export async function GET() {
  const suppliers = await db.supplier.findMany({
    include: { _count: { select: { materials: true, purchaseOrders: true } } },
    orderBy: { name: "asc" },
  });
  return ok(suppliers);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.name) return bad("اسم المورد مطلوب");
  const supplier = await db.supplier.create({
    data: {
      name: body.name,
      contactPerson: body.contactPerson || null,
      phone: body.phone || null,
      email: body.email || null,
      city: body.city || null,
      notes: body.notes || null,
    },
  });
  await writeAudit("إنشاء", "مورد", supplier.name, `إضافة المورد: ${supplier.name}`, CURRENT_USER);
  return ok(supplier, 201);
}
