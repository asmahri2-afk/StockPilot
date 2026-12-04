import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const CURRENT_USER = "محمد النحوي";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function writeAudit(
  action: string,
  entity: string,
  entityId?: string | null,
  details?: string | null,
  userName: string = CURRENT_USER
) {
  try {
    await db.auditLog.create({
      data: { action, entity, entityId: entityId ?? null, details: details ?? null, userName },
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}

export function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** فك رابط بيانات الصورة (data URL) — jpeg/png/webp فقط، بحجم معقول */
export function parseImage(dataUrl: unknown): { data: Uint8Array<ArrayBuffer>; mime: string } | string | null {
  if (dataUrl === undefined || dataUrl === null) return null;
  if (typeof dataUrl !== "string") return "صورة غير صالحة";
  if (dataUrl.length > 1_500_000) return "الصورة كبيرة جداً (الحد 1 ميغابايت)";
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return "صورة غير صالحة (المسموح: jpg، png، webp)";
  const bin = Buffer.from(m[2], "base64");
  const data = new Uint8Array(bin.byteLength);
  data.set(bin);
  return { mime: m[1], data };
}

export async function saveImage(materialId: string, parsed: { data: Uint8Array<ArrayBuffer>; mime: string }) {
  const { db } = await import("@/lib/db");
  await db.materialImage.upsert({
    where: { materialId },
    create: { materialId, data: parsed.data, mime: parsed.mime },
    update: { data: parsed.data, mime: parsed.mime },
  });
}

export function startOfLastMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() - 1, 1);
}

export function endOfLastMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59);
}

export function pad3(n: number) {
  return String(n).padStart(3, "0");
}
