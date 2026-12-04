import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");
  const existing = await db.appUser.findUnique({ where: { id } });
  if (!existing) return bad("المستخدم غير موجود", 404);

  const user = await db.appUser.update({
    where: { id },
    data: {
      name: body.name ?? existing.name,
      role: ["ADMIN", "AGENT", "VIEWER"].includes(body.role) ? body.role : existing.role,
      department: body.department !== undefined ? body.department : existing.department,
      phone: body.phone !== undefined ? body.phone : existing.phone,
      active: body.active !== undefined ? Boolean(body.active) : existing.active,
    },
  });
  await writeAudit("تعديل", "مستخدم", user.name, `تعديل بيانات المستخدم`, CURRENT_USER);
  return ok(user);
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const existing = await db.appUser.findUnique({ where: { id } });
  if (!existing) return bad("المستخدم غير موجود", 404);
  await db.appUser.delete({ where: { id } });
  await writeAudit("حذف", "مستخدم", existing.name, `حذف المستخدم`, CURRENT_USER);
  return ok({ success: true });
}
