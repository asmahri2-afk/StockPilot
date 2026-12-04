import { db } from "@/lib/db";
import { ok } from "@/lib/api-helpers";

/**
 * Lightweight endpoint for the sound watcher (polled ~every 20s):
 * current stock alerts + pending order ids — no heavy joins.
 */
export async function GET() {
  const [materials, pendingOrders] = await Promise.all([
    db.material.findMany({
      select: { id: true, name: true, quantity: true, minStock: true, unit: true },
      orderBy: { code: "asc" },
    }),
    db.order.findMany({ where: { status: "PENDING" }, select: { id: true }, orderBy: { date: "desc" } }),
  ]);

  const alerts = materials
    .filter((m) => m.quantity <= m.minStock)
    .map((m) => ({
      id: m.id,
      name: m.name,
      unit: m.unit,
      quantity: m.quantity,
      minStock: m.minStock,
      type: m.quantity === 0 ? "OUT" : "LOW",
    }));

  return ok({ alerts, pendingOrders: pendingOrders.map((o) => o.id) });
}
