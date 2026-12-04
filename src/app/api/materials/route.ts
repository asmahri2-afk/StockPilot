import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, writeAudit, parseImage, saveImage, CURRENT_USER } from "@/lib/api-helpers";
import { prefixFor, codeFor, parseCode } from "@/lib/category-codes";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const category = searchParams.get("category") ?? "";
  const status = searchParams.get("status") ?? "all";

  const materials = await db.material.findMany({
    include: { supplier: { select: { name: true } }, image: { select: { updatedAt: true } } },
    orderBy: { code: "asc" },
  });
  // نسخة الصورة فقط (وليس البيانات) — تُخدم الصورة عبر /api/materials/[id]/image
  let list = materials.map(({ image, ...m }) => ({ ...m, imageVersion: image?.updatedAt ? new Date(image.updatedAt).getTime() : 0 }));
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter(
      (m) => m.name.toLowerCase().includes(needle) || m.code.toLowerCase().includes(needle) || (m.location ?? "").toLowerCase().includes(needle)
    );
  }
  if (category) list = list.filter((m) => m.category === category);
  if (status === "low") list = list.filter((m) => m.quantity <= m.minStock && m.quantity > 0);
  else if (status === "out") list = list.filter((m) => m.quantity === 0);
  else if (status === "ok") list = list.filter((m) => m.quantity > m.minStock);

  return ok(list);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return bad("بيانات غير صالحة");
  const { name, category, unit, quantity, minStock, unitPrice, location, supplierId } = body;
  if (!name || !category || !unit) return bad("الاسم والفئة والوحدة مطلوبة");

  // كود جديد يتبع فئة المادة: PAP-001، INF-005، … (أعلى رقم موجود في الفئة + 1)
  const prefix = prefixFor(category);
  const sameCat = await db.material.findMany({ where: { code: { startsWith: `${prefix}-` } }, select: { code: true } });
  const maxN = sameCat.reduce((mx, m) => {
    const p = parseCode(m.code);
    return p ? Math.max(mx, p.n) : mx;
  }, 0);
  const code = codeFor(prefix, maxN + 1);
  const img = parseImage(body.image);
  if (typeof img === "string") return bad(img);
  const material = await db.material.create({
    data: {
      code,
      name,
      category,
      unit,
      quantity: Number(quantity) || 0,
      minStock: Number(minStock) || 0,
      unitPrice: Number(unitPrice) || 0,
      location: location || null,
      supplierId: supplierId || null,
    },
  });
  if (img) await saveImage(material.id, img);
  await writeAudit("إنشاء", "مادة", code, `إضافة المادة: ${name}${img ? " (مع صورة)" : ""}`, CURRENT_USER);
  return ok(material, 201);
}
