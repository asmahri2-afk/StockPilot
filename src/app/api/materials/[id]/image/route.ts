import { NextRequest } from "next/server";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** خدمة صورة المنتوج — تخزين مؤقت طويل مع نسخة ?v= للتحديث */
export async function GET(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const img = await db.materialImage.findUnique({ where: { materialId: id } });
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.mime,
      "Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
    },
  });
}
