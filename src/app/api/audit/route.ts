import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, writeAudit, CURRENT_USER } from "@/lib/api-helpers";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(Number(searchParams.get("limit")) || 150, 500);
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: limit });
  return ok(logs);
}

export async function DELETE() {
  await db.auditLog.deleteMany({});
  await writeAudit("تفريغ", "سجل التدقيق", null, "تم تفريغ سجل التدقيق بالكامل", CURRENT_USER);
  return ok({ success: true });
}
