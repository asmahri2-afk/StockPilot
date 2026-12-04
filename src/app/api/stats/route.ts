import { db } from "@/lib/db";
import { ok, startOfMonth, startOfLastMonth, endOfLastMonth } from "@/lib/api-helpers";

export async function GET() {
  const now = new Date();
  const mStart = startOfMonth(now);
  const lmStart = startOfLastMonth(now);
  const lmEnd = endOfLastMonth(now);

  const [materials, orders, movementsMonth, posAll, budget, movementsRecent, ordersRecent] = await Promise.all([
    db.material.findMany({ include: { supplier: { select: { name: true } } }, orderBy: { code: "asc" } }),
    db.order.findMany({ include: { items: { include: { material: true } } }, orderBy: { date: "desc" } }),
    db.movement.findMany({ where: { date: { gte: mStart } }, include: { material: true }, orderBy: { date: "desc" } }),
    db.purchaseOrder.findMany({ include: { supplier: true, items: { include: { material: true } } }, orderBy: { orderDate: "desc" } }),
    db.budgetLine.findMany({ orderBy: { allocated: "desc" } }),
    db.movement.findMany({ include: { material: true }, orderBy: { date: "desc" }, take: 6 }),
    db.order.findMany({ include: { items: { include: { material: true } } }, orderBy: { date: "desc" }, take: 6 }),
  ]);

  // Inventory
  const totalUnits = materials.reduce((s, m) => s + m.quantity, 0);
  const inventoryValue = materials.reduce((s, m) => s + m.quantity * m.unitPrice, 0);
  const lowStock = materials.filter((m) => m.quantity <= m.minStock);
  const alerts = lowStock
    .map((m) => ({
      id: m.id, code: m.code, name: m.name, category: m.category, unit: m.unit,
      quantity: m.quantity, minStock: m.minStock,
      type: m.quantity === 0 ? "OUT" : "LOW",
      needed: Math.max(m.minStock * 2 - m.quantity, m.minStock),
    }))
    .sort((a, b) => a.quantity - b.quantity);

  // Orders
  const ordersByStatus = {
    PENDING: orders.filter((o) => o.status === "PENDING").length,
    APPROVED: orders.filter((o) => o.status === "APPROVED").length,
    DELIVERED: orders.filter((o) => o.status === "DELIVERED").length,
    REJECTED: orders.filter((o) => o.status === "REJECTED").length,
  };

  // Purchases
  const active = posAll.filter((p) => p.status !== "CANCELLED");
  const purchasesThisMonth = active.filter((p) => p.orderDate >= mStart).reduce((s, p) => s + p.total, 0);
  const purchasesLastMonth = active.filter((p) => p.orderDate >= lmStart && p.orderDate <= lmEnd).reduce((s, p) => s + p.total, 0);
  const purchasesGrowth = purchasesLastMonth > 0 ? ((purchasesThisMonth - purchasesLastMonth) / purchasesLastMonth) * 100 : null;

  // Categories
  const catMap = new Map<string, { category: string; count: number; units: number; value: number }>();
  for (const m of materials) {
    const c = catMap.get(m.category) ?? { category: m.category, count: 0, units: 0, value: 0 };
    c.count++; c.units += m.quantity; c.value += m.quantity * m.unitPrice;
    catMap.set(m.category, c);
  }
  const categories = [...catMap.values()].sort((a, b) => b.value - a.value);

  // Top consumed (OUT movements this month by value)
  const consMap = new Map<string, { name: string; unit: string; qty: number; value: number }>();
  for (const mv of movementsMonth) {
    if (mv.type !== "OUT") continue;
    const key = mv.materialId;
    const c = consMap.get(key) ?? { name: mv.material.name, unit: mv.material.unit, qty: 0, value: 0 };
    c.qty += mv.quantity;
    c.value += mv.quantity * mv.material.unitPrice;
    consMap.set(key, c);
  }
  const topConsumed = [...consMap.values()].sort((a, b) => b.value - a.value).slice(0, 10);

  // Budget
  const allocated = budget.reduce((s, b) => s + b.allocated, 0);
  const consumed = budget.reduce((s, b) => s + b.consumed, 0);

  return ok({
    materialsCount: materials.length,
    totalUnits,
    inventoryValue,
    lowStockCount: lowStock.length,
    outOfStockCount: lowStock.filter((m) => m.quantity === 0).length,
    alerts,
    pendingOrders: ordersByStatus.PENDING,
    ordersByStatus,
    purchasesThisMonth,
    purchasesLastMonth,
    purchasesGrowth,
    suppliersCount: await db.supplier.count(),
    pendingPOs: posAll.filter((p) => p.status === "SENT").length,
    categories,
    topConsumed,
    budget: { allocated, consumed, pct: allocated > 0 ? (consumed / allocated) * 100 : 0, lines: budget },
    recentMovements: movementsRecent,
    recentOrders: ordersRecent,
  });
}
