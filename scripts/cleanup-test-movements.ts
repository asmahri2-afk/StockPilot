import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const a = await db.movement.deleteMany({ where: { reason: { contains: "اختبار آلي" } } });
  console.log(`deleted ${a.count} test movement(s)`);
  const m2 = await db.material.findFirst({ where: { code: "MAT-002" }, select: { quantity: true } });
  console.log("MAT-002 qty:", m2?.quantity);
}

main()
  .then(() => db.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
