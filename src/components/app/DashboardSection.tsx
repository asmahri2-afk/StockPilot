"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Package, Boxes, Wallet, ShoppingCart, AlertTriangle, Truck, TrendingUp, TrendingDown,
  ArrowDownLeft, ArrowUpRight, BarChart3, ListOrdered, Printer,
} from "lucide-react";
import ExportButtons from "./ExportButtons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { CATEGORY_EMOJI, CHART_COLORS, ORDER_STATUS, PRIORITY } from "@/lib/constants";
import InstallGuide from "./InstallGuide";
import { ClipboardList as ClipboardIcon } from "lucide-react";

type Stats = {
  materialsCount: number;
  totalUnits: number;
  inventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingOrders: number;
  ordersByStatus: Record<string, number>;
  purchasesThisMonth: number;
  purchasesLastMonth: number;
  purchasesGrowth: number | null;
  suppliersCount: number;
  pendingPOs: number;
  categories: { category: string; count: number; units: number; value: number }[];
  topConsumed: { name: string; unit: string; qty: number; value: number }[];
  budget: { allocated: number; consumed: number; pct: number; lines: { department: string; allocated: number; consumed: number }[] };
  alerts: { id: string; code: string; name: string; unit: string; quantity: number; minStock: number; type: string; needed: number; category: string }[];
  recentMovements: { id: string; type: string; quantity: number; date: string; reason: string | null; department: string | null; material: { name: string; unit: string } }[];
  recentOrders: { id: string; number: string; department: string; requester: string; status: string; priority: string; date: string; items: { material: { name: string }; quantity: number }[] }[];
};

export default function DashboardSection({ alertsOnly = false, inIframe = false }: { alertsOnly?: boolean; inIframe?: boolean }) {
  const { t, tv, fmt, lang } = useLang();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Stats>("/api/stats")
      .then((d) => {
        setStats(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  if (error)
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {error}
        <Button variant="outline" size="sm" className="ms-3" onClick={load}>{t("إعادة المحاولة")}</Button>
      </div>
    );

  if (!stats)
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    );

  const growthPositive = (stats.purchasesGrowth ?? 0) >= 0;

  const cards = [
    { title: t("المواد المسجلة"), value: fmt.num(stats.materialsCount), sub: t("{0} مورد", [stats.suppliersCount]), icon: Package, cls: "text-green-600 bg-green-100" },
    { title: t("الوحدات المخزنة"), value: fmt.num(stats.totalUnits), sub: t("وحدة إجمالاً"), icon: Boxes, cls: "text-teal-600 bg-teal-100" },
    { title: t("قيمة المخزون"), value: fmt.mad(stats.inventoryValue, 0), sub: t("بالثمن الوحدوي"), icon: Wallet, cls: "text-emerald-600 bg-emerald-100" },
    { title: t("مشتريات الشهر"), value: fmt.mad(stats.purchasesThisMonth, 2), icon: ShoppingCart, cls: "text-amber-600 bg-amber-100", sub: stats.purchasesGrowth !== null ? t("{0}٪ مقارنة بالشهر الماضي", [`${stats.purchasesGrowth >= 0 ? "+" : ""}${stats.purchasesGrowth.toLocaleString(lang === "fr" ? "fr-FR" : "fr-MA", { maximumFractionDigits: 1 })}`]) : "—" },
    { title: t("استهلاك الميزانية"), value: fmt.pct(stats.budget.pct), sub: t("{0} من {1}", [fmt.mad(stats.budget.consumed, 0), fmt.mad(stats.budget.allocated, 0)]), icon: TrendingUp, cls: "text-lime-600 bg-lime-100" },
    { title: t("طلبات معلقة"), value: fmt.num(stats.pendingOrders), sub: t("{0} أمر شراء مرسل", [stats.pendingPOs]), icon: ClipboardIcon, cls: "text-orange-600 bg-orange-100" },
    { title: t("نواقص المخزون"), value: fmt.num(stats.lowStockCount), sub: t("{0} نافد تماماً", [stats.outOfStockCount]), icon: AlertTriangle, cls: "text-red-600 bg-red-100" },
    { title: t("الموردون"), value: fmt.num(stats.suppliersCount), sub: t("{0} مورد نشط", [stats.suppliersCount]), icon: Truck, cls: "text-cyan-600 bg-cyan-100" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{alertsOnly ? t("تنبيهات النواقص") : t("لوحة القيادة")}</h1>
          <p className="text-sm text-muted-foreground" suppressHydrationWarning>
            {t("المركب التربوي الأمين — العيون · {0}", [fmt.longDate(new Date())])}
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <InstallGuide canPrompt={false} installed={false} standalone={false} platform="unknown" inIframe={inIframe} install={async () => "unavailable"} />
          <ExportButtons type="materials" label={t("Excel المواد")} />
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.print()}>
            <Printer className="size-4" /> {t("طباعة / PDF")}
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.title} className="py-0 gap-0">
            <CardContent className="flex items-center gap-3 p-4">
              <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", c.cls)}>
                <c.icon className="size-5.5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">{c.title}</div>
                <div className="text-lg font-bold leading-tight truncate" title={String(c.value)}>{c.value}</div>
                <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                  {c.title === t("مشتريات الشهر") && stats.purchasesGrowth !== null && (
                    growthPositive ? <TrendingUp className="size-3 text-red-500" /> : <TrendingDown className="size-3 text-green-600" />
                  )}
                  {c.sub}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {alertsOnly ? (
        <AlertsCard alerts={stats.alerts} showAll />
      ) : (
        <>
          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base"><BarChart3 className="size-4 text-primary" /> {t("قيمة المخزون حسب الفئة")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ChartBars
                  data={stats.categories.map((c) => ({ name: tv(c.category), value: Math.round(c.value) }))}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base"><Wallet className="size-4 text-primary" /> {t("الميزانية حسب القسم")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {stats.budget.lines.map((b) => {
                  const pct = b.allocated > 0 ? (b.consumed / b.allocated) * 100 : 0;
                  return (
                    <div key={b.department}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium">{tv(b.department)}</span>
                        <span className="text-muted-foreground">{fmt.mad(b.consumed, 0)} / {fmt.mad(b.allocated, 0)} ({fmt.pct(pct)})</span>
                      </div>
                      <Progress value={pct} className="h-2.5" />
                    </div>
                  );
                })}
                <div className="border-t pt-2 text-xs text-muted-foreground">
                  {t("الإجمالي: {0} مستهلكة من {1} ({2})", [fmt.mad(stats.budget.consumed, 2), fmt.mad(stats.budget.allocated, 2), fmt.pct(stats.budget.pct)])}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Alerts + top consumed */}
          <div className="grid gap-4 lg:grid-cols-2">
            <AlertsCard alerts={stats.alerts} />
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base"><ListOrdered className="size-4 text-primary" /> {t("الأكثر استهلاكاً هذا الشهر")}</CardTitle>
              </CardHeader>
              <CardContent>
                {stats.topConsumed.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">{t("لا توجد حركات صرف هذا الشهر بعد.")}</p>
                ) : (
                  <ol className="space-y-2">
                    {stats.topConsumed.slice(0, 8).map((ti, i) => (
                      <li key={ti.name} className="flex items-center gap-3 rounded-lg bg-secondary/40 px-3 py-2">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
                        <span className="flex-1 truncate text-sm">{ti.name}</span>
                        <span className="text-xs text-muted-foreground shrink-0">{fmt.num(ti.qty)} {tv(ti.unit)}</span>
                        <span className="text-xs font-semibold shrink-0">{fmt.mad(ti.value, 0)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent activity */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base"><ArrowLeftRight className="size-4 text-primary" /> {t("أحدث حركات المخزون")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("المادة")}</TableHead>
                      <TableHead>{t("النوع")}</TableHead>
                      <TableHead>{t("الكمية")}</TableHead>
                      <TableHead>{t("التاريخ")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.recentMovements.map((mv) => (
                      <TableRow key={mv.id}>
                        <TableCell className="font-medium truncate max-w-40">{mv.material.name}</TableCell>
                        <TableCell>
                          {mv.type === "IN" ? (
                            <Badge className="gap-1 bg-green-100 text-green-700 border-green-200 hover:bg-green-100" variant="outline"><ArrowDownLeft className="size-3" /> {t("دخول")}</Badge>
                          ) : (
                            <Badge className="gap-1 bg-red-100 text-red-700 border-red-200 hover:bg-red-100" variant="outline"><ArrowUpRight className="size-3" /> {t("إخراج")}</Badge>
                          )}
                        </TableCell>
                        <TableCell>{fmt.num(mv.quantity)} {tv(mv.material.unit)}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{fmt.date(mv.date)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base"><ClipboardIcon className="size-4 text-primary" /> {t("أحدث الطلبات")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("الرقم")}</TableHead>
                      <TableHead>{t("القسم")}</TableHead>
                      <TableHead>{t("الحالة")}</TableHead>
                      <TableHead>{t("التاريخ")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.recentOrders.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="font-mono text-xs">{o.number}</TableCell>
                        <TableCell className="font-medium">
                          {tv(o.department)}
                          {o.priority === "URGENT" && <Badge variant="outline" className={cn("ms-1 text-[10px]", PRIORITY.URGENT.cls)}>{t("عاجل")}</Badge>}
                        </TableCell>
                        <TableCell><Badge variant="outline" className={ORDER_STATUS[o.status]?.cls}>{tv(ORDER_STATUS[o.status]?.label ?? o.status)}</Badge></TableCell>
                        <TableCell className="text-muted-foreground text-xs">{fmt.date(o.date)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function AlertsCard({ alerts, showAll = false }: { alerts: Stats["alerts"]; showAll?: boolean }) {
  const { t, tv, fmt } = useLang();
  const list = showAll ? alerts : alerts.slice(0, 6);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="size-4 text-destructive" /> {t("تنبيهات المخزون")}
          <Badge variant="outline" className="border-destructive/30 text-destructive">{alerts.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">{t("لا توجد نواقص — المخزون في وضعية جيدة ✅")}</p>
        ) : (
          <div className={cn("space-y-2", showAll && "max-h-[60vh] overflow-y-auto scroll-thin")}>
            {list.map((a) => (
              <div key={a.id} className={cn("flex items-center gap-3 rounded-lg border px-3 py-2.5", a.type === "OUT" ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50")}>
                <span className="text-lg shrink-0" aria-hidden="true">{CATEGORY_EMOJI[a.category] ?? "📦"}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{a.name}</div>
                  <div className="text-[11px] text-muted-foreground">{a.code} · {t("الحد الأدنى {0} {1}", [fmt.num(a.minStock), tv(a.unit)])}</div>
                </div>
                {a.type === "OUT" ? (
                  <Badge className="bg-red-600 hover:bg-red-600">{t("نافد")}</Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-400 text-amber-700 shrink-0">{t("منخفض: {0} {1}", [fmt.num(a.quantity), tv(a.unit)])}</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Lazy chart import to keep bundle light
import { ArrowLeftRight } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from "recharts";

function ChartBars({ data }: { data: { name: string; value: number }[] }) {
  const { t, fmt } = useLang();
  return (
    <div className="h-72 w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 60, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-35} textAnchor="end" interval={0} />
          <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} width={38} />
          <Tooltip
            formatter={(v) => [fmt.mad(Number(v), 0), t("القيمة")]}
            contentStyle={{ borderRadius: 10, fontSize: 12 }}
          />
          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// hydration verification pass
