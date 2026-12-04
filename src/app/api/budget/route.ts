import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

export async function GET() {
  const lines = await db.budgetLine.findMany({ orderBy: { allocated: "desc" } });
  const allocated = lines.reduce((s, b) => s + b.allocated, 0);
  const consumed = lines.reduce((s, b) => s + b.consumed, 0);
  return ok({ lines, allocated, consumed, pct: allocated > 0 ? (consumed / allocated) * 100 : 0 });
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.id) return bad("معرّف السطر مطلوب");
  const line = await db.budgetLine.findUnique({ where: { id: body.id } });
  if (!line) return bad("السطر غير موجود", 404);

  const allocated = body.allocated !== undefined ? Number(body.allocated) : line.allocated;
  const consumed = body.consumed !== undefined ? Number(body.consumed) : line.consumed;
  if (allocated < 0 || consumed < 0) return bad("القيم يجب أن تكون موجبة");
  if (consumed > allocated) return bad("الاستهلاك لا يمكن أن يتجاوز المخصص");

  const updated = await db.budgetLine.update({ where: { id: body.id }, data: { allocated, consumed } });
  await writeAudit("تعديل", "ميزانية", line.department, `تحديث ميزانية ${line.department}: مخصص ${allocated} درهم / استهلاك ${consumed} درهم`, CURRENT_USER);
  return ok(updated);
}
