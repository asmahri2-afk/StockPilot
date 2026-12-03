import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  // ── Restore DEM-2026-039: my stray click delivered it. Undo. ──
  const po = await db.order.findFirst({
    where: { number: "DEM-2026-039" },
    include: { items: true },
  });
  if (po && po.status === "DELIVERED") {
    for (const it of po.items) {
      await db.material.update({
        where: { id: it.materialId },
        data: { quantity: { increment: it.quantity } },
      });
      const del = await db.movement.deleteMany({
        where: { materialId: it.materialId, reason: `تسليم الطلب DEM-2026-039` },
      });
      console.log(`039: restored ${it.quantity} units, removed ${del.count} movement(s)`);
    }
    await db.order.update({ where: { id: po.id }, data: { status: "APPROVED" } });
    console.log("039 status -> APPROVED (original seed state)");
  }

  // ── Restore DEM-2026-041: my stray click rejected it. Undo. ──
  const o41 = await db.order.findFirst({ where: { number: "DEM-2026-041" } });
  if (o41 && o41.status === "REJECTED") {
    await db.order.update({ where: { id: o41.id }, data: { status: "PENDING" } });
    console.log("041 status -> PENDING (original seed state)");
  }

  // ── Remove the audit entries my testing created (real-time today 22:28-22:30) ──
  const audit = await db.auditLog.deleteMany({
    where: {
      OR: [
        { entityId: "DEM-2026-039", action: "تحديث" },
        { entityId: "DEM-2026-041", action: "تحديث" },
      ],
    },
  });
  console.log(`removed ${audit.count} test audit entries`);

  // ── Final verification ──
  const sum = await db.material.aggregate({ _sum: { quantity: true } });
  console.log("final total units:", sum._sum.quantity, "(expected 7979)");
  const orders = await db.order.findMany({ select: { number: true, status: true } });
  for (const o of orders) console.log(o.number, o.status);
}

main()
  .then(() => db.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
