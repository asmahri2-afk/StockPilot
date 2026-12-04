import { PrismaClient } from '@prisma/client'
import fs from "node:fs";
import path from "node:path";

/**
 * جعل مسار SQLite النسبي (file:./db/custom.db) يعمل من أي جهاز ومن أي مجلد تشغيل.
 * Prisma يحل المسارات النسبية بالنسبة لمجلد schema (prisma/) وليس جذر المشروع،
 * لذا نحوّل المسار النسبي إلى مطلق هنا قبل إنشاء العميل. المسار المطلق يمر كما هو.
 */
function resolveDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url || !url.startsWith("file:")) return url ?? "";
  const p = url.slice("file:".length);
  if (!p || path.isAbsolute(p)) return url;
  const clean = p.replace(/^\.\//, "");
  const candidates = [
    path.resolve(process.cwd(), clean),           // من جذر المشروع: bun run dev / bun run start
    path.resolve(process.cwd(), "prisma", clean), // دلالة Prisma السابقة (بالنسبة لمجلد schema)
  ];
  const found = candidates.find((c) => fs.existsSync(c));
  return found ? `file:${found}` : url;
}

process.env.DATABASE_URL = resolveDatabaseUrl();

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
