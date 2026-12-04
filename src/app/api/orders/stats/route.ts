import { db } from "@/lib/db";
import { ok } from "@/lib/api-helpers";
import { DEPARTMENTS } from "@/lib/constants";

type Acc = { delivered: number[]; inFlight: number; rejected: number; oldestInFlightMs: number; lastDeliveredAt: Date | null };

export type DeptStat = {
  department: string;
  deliveredCount: number;
  inFlightCount: number;
  rejectedCount: number;
  avgMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  oldestInFlightMs: number | null;
  lastDeliveredAt: string | null;
};

const emptyStat = (department: string): DeptStat => ({ department, deliveredCount: 0, inFlightCount: 0, rejectedCount: 0, avgMs: null, minMs: null, maxMs: null, oldestInFlightMs: null, lastDeliveredAt: null });

// Delivery time statistics per department (سلك):
// - duration = deliveredAt - date (order creation → delivery)
// - in-flight = PENDING + APPROVED (counter still running)
export async function GET() {
  const orders = await db.order.findMany({
    select: { department: true, status: true, date: true, deliveredAt: true },
  });

  const acc = new Map<string, Acc>();
  for (const o of orders) {
    const a = acc.get(o.department) ?? { delivered: [], inFlight: 0, rejected: 0, oldestInFlightMs: 0, lastDeliveredAt: null };
    if (o.status === "DELIVERED" && o.deliveredAt) {
      a.delivered.push(o.deliveredAt.getTime() - o.date.getTime());
      if (!a.lastDeliveredAt || o.deliveredAt > a.lastDeliveredAt) a.lastDeliveredAt = o.deliveredAt;
    } else if (o.status === "PENDING" || o.status === "APPROVED") {
      a.inFlight++;
      a.oldestInFlightMs = Math.max(a.oldestInFlightMs, Date.now() - o.date.getTime());
    } else if (o.status === "REJECTED") {
      a.rejected++;
    }
    acc.set(o.department, a);
  }

  const build = (department: string, a: Acc | undefined): DeptStat => {
    if (!a) return emptyStat(department);
    const avg = a.delivered.length ? Math.round(a.delivered.reduce((s, x) => s + x, 0) / a.delivered.length) : null;
    return {
      ...emptyStat(department),
      deliveredCount: a.delivered.length,
      inFlightCount: a.inFlight,
      rejectedCount: a.rejected,
      avgMs: avg,
      minMs: a.delivered.length ? Math.min(...a.delivered) : null,
      maxMs: a.delivered.length ? Math.max(...a.delivered) : null,
      oldestInFlightMs: a.inFlight ? a.oldestInFlightMs : null,
      lastDeliveredAt: a.lastDeliveredAt ? a.lastDeliveredAt.toISOString() : null,
    };
  };

  // Known departments first (form order), then any legacy/unknown ones by name.
  const known = DEPARTMENTS.filter((d) => acc.has(d)).map((d) => build(d, acc.get(d)));
  const extra = [...acc.keys()].filter((d) => !(DEPARTMENTS as readonly string[]).includes(d)).sort().map((d) => build(d, acc.get(d)));
  const departments = [...known, ...extra];

  const allDurations = orders.filter((o) => o.status === "DELIVERED" && o.deliveredAt).map((o) => (o.deliveredAt as Date).getTime() - o.date.getTime());
  const overall = {
    deliveredCount: departments.reduce((s, d) => s + d.deliveredCount, 0),
    inFlightCount: departments.reduce((s, d) => s + d.inFlightCount, 0),
    avgMs: allDurations.length ? Math.round(allDurations.reduce((s, x) => s + x, 0) / allDurations.length) : null,
  };

  return ok({ departments, overall, generatedAt: new Date().toISOString() });
}
