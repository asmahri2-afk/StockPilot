import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

export async function GET() {
  const users = await db.appUser.findMany({ orderBy: { createdAt: "asc" } });
  return ok(users);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.name) return bad("اسم المستخدم مطلوب");
  const role = ["ADMIN", "AGENT", "VIEWER"].includes(body.role) ? body.role : "VIEWER";
  const user = await db.appUser.create({
    data: { name: body.name, role, department: body.department || null, phone: body.phone || null, active: body.active !== false },
  });
  await writeAudit("إنشاء", "مستخدم", user.name, `إضافة مستخدم بدور ${role}`, CURRENT_USER);
  return ok(user, 201);
}
