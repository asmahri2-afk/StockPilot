import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  // 1. Find the test order
  const order = await db.order.findFirst({
    where: { requester: "أستاذ تجريبي" },
    include: { items: true },
  });
  if (!order) {
    console.log("no test order found");
    return;
  }

  // 2. Restore stock and remove the delivery movements
  for (const it of order.items) {
    await db.material.update({
      where: { id: it.materialId },
      data: { quantity: { increment: it.quantity } },
    });
    const del = await db.movement.deleteMany({
      where: { materialId: it.materialId, reason: `تسليم الطلب ${order.number}` },
    });
    console.log(`restored ${it.quantity} units, deleted ${del.count} movement(s)`);
  }

  // 3. Remove audit entries for this test order
  const audit = await db.auditLog.deleteMany({
    where: { entityId: order.number },
  });
  console.log(`deleted ${audit.count} audit entries`);

  // 4. Delete the order (cascade deletes items)
  await db.order.delete({ where: { id: order.id } });
  console.log(`deleted order ${order.number}`);
}

main()
  .then(() => db.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
