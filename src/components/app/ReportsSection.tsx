"use client";

import { useEffect, useState } from "react";
import { Printer, FileSpreadsheet, Package, Boxes, Wallet, TrendingUp, CalendarDays, Calendar, CalendarRange, FileUp } from "lucide-react";
import ExportButtons from "./ExportButtons";
import ImportDialog from "./ImportDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/client";
import { CATEGORY_EMOJI, CHART_COLORS } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from "recharts";

type Stats = {
  materialsCount: number;
  totalUnits: number;
  inventoryValue: number;
  lowStockCount: number;
  purchasesThisMonth: number;
  purchasesLastMonth: number;
  purchasesGrowth: number | null;
  budget: { allocated: number; consumed: number; pct: number };
  categories: { category: string; count: number; units: number; value: number }[];
  topConsumed: { name: string; unit: string; qty: number; value: number }[];
};

const EXPORTS = [
  { type: "materials", label: "المواد والمخزون" },
  { type: "orders", label: "الطلبات الداخلية" },
  { type: "purchase-orders", label: "أوامر الشراء" },
  { type: "movements", label: "حركات المخزون" },
  { type: "budget", label: "الميزانية" },
  { type: "audit", label: "سجل التدقيق" },
];

const YEARS = [2023, 2024, 2025, 2026, 2027, 2028];

export default function ReportsSection() {
  const { t, tv, fmt, lang } = useLang();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  // initialize the period pickers after mount (avoids SSR/client date mismatch)
  useEffect(() => {
    const now = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time date bootstrap after hydration
    setDay(`${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`);
    setMonth(`${now.getFullYear()}-${p(now.getMonth() + 1)}`);
    setYear(String(now.getFullYear()));
  }, []);

  useEffect(() => {
    api<Stats>("/api/stats").then(setStats).catch((e) => setError(e.message));
  }, []);

  const maxVal = Math.max(1, ...(stats?.topConsumed.map((tc) => tc.value) ?? [1]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("التقارير")}</h1>
          <p className="text-sm text-muted-foreground">{t("تقارير يومية وشهرية وسنوية بالألوان — تصدير واستيراد بمعايير جودة عالية.")}</p>
        </div>
        <div className="no-print flex gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.print()}>
            <Printer className="size-4" /> {t("طباعة / حفظ PDF")}
          </Button>
          <Button size="sm" className="gap-1.5 bg-green-700 hover:bg-green-800" onClick={() => setImportOpen(true)}>
            <FileUp className="size-4" /> {t("استيراد Excel")}
          </Button>
        </div>
      </div>

      {/* ══════════════════ PERIODIC REPORTS (daily / monthly / yearly) ══════════════════ */}
      <div className="no-print grid gap-3 md:grid-cols-3">
        {/* — daily — */}
        <div className="overflow-hidden rounded-xl border shadow-sm">
          <div className="flex items-center gap-2 bg-gradient-to-l from-green-700 to-green-600 px-3 py-2.5 text-white">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white/15"><CalendarDays className="size-4" /></span>
            <div>
              <div className="text-sm font-bold">{t("التقرير اليومي")}</div>
              <div className="text-[10px] opacity-85">{t("حركة اليوم: دخول، إخراج وطلبات")}</div>
            </div>
          </div>
          <div className="space-y-2.5 bg-card p-3">
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="h-8 text-xs" aria-label={t("اختر التاريخ")} />
            <ExportButtons type="report-daily" mini extra={day ? `date=${day}` : undefined} />
          </div>
        </div>

        {/* — monthly — */}
        <div className="overflow-hidden rounded-xl border shadow-sm">
          <div className="flex items-center gap-2 bg-gradient-to-l from-blue-700 to-blue-600 px-3 py-2.5 text-white">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white/15"><Calendar className="size-4" /></span>
            <div>
              <div className="text-sm font-bold">{t("التقرير الشهري")}</div>
              <div className="text-[10px] opacity-85">{t("حصيلة الشهر: حركة، مشتريات وميزانية")}</div>
            </div>
          </div>
          <div className="space-y-2.5 bg-card p-3">
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-8 text-xs" aria-label={t("اختر الشهر")} />
            <ExportButtons type="report-monthly" mini extra={month ? `month=${month}` : undefined} />
          </div>
        </div>

        {/* — yearly — */}
        <div className="overflow-hidden rounded-xl border shadow-sm">
          <div className="flex items-center gap-2 bg-gradient-to-l from-violet-700 to-violet-600 px-3 py-2.5 text-white">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white/15"><CalendarRange className="size-4" /></span>
            <div>
              <div className="text-sm font-bold">{t("التقرير السنوي")}</div>
              <div className="text-[10px] opacity-85">{t("السنة كاملة شهراً بشهر")}</div>
            </div>
          </div>
          <div className="space-y-2.5 bg-card p-3">
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              aria-label={t("اختر السنة")}
              className="h-8 w-full rounded-md border bg-background px-2 text-xs font-medium shadow-sm outline-none focus:ring-2 focus:ring-violet-500/40"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <ExportButtons type="report-yearly" mini extra={year ? `year=${year}` : undefined} />
          </div>
        </div>
      </div>

      {/* ══════════════════ IMPORT CARD ══════════════════ */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-green-600/40 bg-green-50/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-green-700 text-white shadow-sm"><FileUp className="size-5" /></span>
          <div>
            <div className="text-sm font-bold">{t("استيراد البيانات من Excel")}</div>
            <div className="text-[11px] text-muted-foreground">{t("استورد أو حدّث المواد دفعة واحدة — قالب جاهز بالألوان متوفر للتحميل.")}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a href={`/api/export?type=import-template&format=xlsx&lang=${lang}`} download>
            <Button variant="outline" size="sm" className="gap-1.5 border-green-600/40 text-green-700 hover:bg-green-50">{t("قالب الاستيراد")}</Button>
          </a>
          <Button size="sm" className="gap-1.5 bg-green-700 hover:bg-green-800" onClick={() => setImportOpen(true)}>
            <FileUp className="size-4" /> {t("استيراد")}
          </Button>
        </div>
      </div>

      {/* ══════════════════ DETAILED EXPORTS ══════════════════ */}
      <div className="no-print grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {EXPORTS.map((e) => (
          <div key={e.type} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 shadow-sm">
            <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
              <FileSpreadsheet className="size-4 shrink-0 text-green-600" aria-hidden="true" />
              <span className="truncate">{t(e.label)}</span>
            </div>
            <ExportButtons type={e.type} mini />
          </div>
        ))}
      </div>
      <p className="no-print text-[11px] text-muted-foreground">{t("تنسيق موحّد لكل الملفات: ترويسة خضراء باسم المؤسسة، صف إعداد GOUGLOU LAHCEN، ألوان للحالات ومجاميع تلقائية.")}</p>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      )}

      {!stats ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : (
        <div className="print-area space-y-4">
          <div className="rounded-xl border bg-card p-4 text-center">
            <div className="mb-2 flex items-center justify-center gap-2.5">
              <img src="/icons/icon-192.png" alt={t("أيقونة StockPilot")} className="size-11 rounded-xl shadow-sm" />
              <div className="text-start">
                <div className="text-base font-bold leading-tight">StockPilot</div>
                <div className="text-[10px] font-bold tracking-widest text-green-700">GOUGLOU LAHCEN</div>
              </div>
            </div>
            <div className="text-lg font-bold">{t("المركب التربوي الأمين — العيون")}</div>
            <div className="text-sm text-muted-foreground" suppressHydrationWarning>{t("تقرير تدبير المخزون — {0}", [fmt.monthYear(new Date())])}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">{t("إعداد: GOUGLOU LAHCEN")}</div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { title: t("عدد المواد"), v: fmt.num(stats.materialsCount), i: Package },
              { title: t("الوحدات المخزنة"), v: fmt.num(stats.totalUnits), i: Boxes },
              { title: t("قيمة المخزون"), v: fmt.mad(stats.inventoryValue, 0), i: Wallet },
              { title: t("نسبة استهلاك الميزانية"), v: fmt.pct(stats.budget.pct), i: TrendingUp },
            ].map((c) => (
              <Card key={c.title} className="py-0 gap-0"><CardContent className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1"><c.i className="size-4 text-primary" /> {c.title}</div>
                <div className="text-lg font-bold">{c.v}</div>
              </CardContent></Card>
            ))}
          </div>

          <Card className="py-0 gap-0">
            <CardContent className="p-0">
              <div className="p-4 pb-2 font-bold text-sm">{t("قيمة المخزون حسب الفئة")}</div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("الفئة")}</TableHead>
                    <TableHead>{t("عدد المواد")}</TableHead>
                    <TableHead>{t("الوحدات")}</TableHead>
                    <TableHead>{t("القيمة")}</TableHead>
                    <TableHead>{t("الحصة")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.categories.map((c, i) => {
                    const share = stats.inventoryValue > 0 ? (c.value / stats.inventoryValue) * 100 : 0;
                    return (
                      <TableRow key={c.category}>
                        <TableCell className="font-medium">{CATEGORY_EMOJI[c.category]} {tv(c.category)}</TableCell>
                        <TableCell>{fmt.num(c.count)}</TableCell>
                        <TableCell>{fmt.num(c.units)}</TableCell>
                        <TableCell className="font-semibold">{fmt.mad(c.value, 0)}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            <span className="h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length], minWidth: 8, width: `${Math.min(share * 2, 160)}px` }} />
                            {fmt.pct(share)}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="py-0 gap-0">
            <CardContent className="p-0">
              <div className="p-4 pb-2 font-bold text-sm">{t("أكثر 10 مواد استهلاكاً هذا الشهر (بالقيمة)")}</div>
              {stats.topConsumed.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">{t("لا توجد بيانات استهلاك هذا الشهر")}</p>
              ) : (
                <div className="p-4 pt-0">
                  <div className="h-80 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.topConsumed} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={130} />
                        <Tooltip formatter={(v) => [fmt.mad(Number(v), 0), t("قيمة الاستهلاك")]} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                        <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                          {stats.topConsumed.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="py-0 gap-0">
            <CardContent className="p-4 text-sm space-y-1.5">
              <div className="font-bold mb-1">{t("خلاصة")}</div>
              <p>{t("• مشتريات الشهر الحالي: ")}<b>{fmt.mad(stats.purchasesThisMonth)}</b>
                {stats.purchasesGrowth !== null && (
                  <> ({stats.purchasesGrowth >= 0 ? "+" : ""}{stats.purchasesGrowth.toLocaleString(lang === "fr" ? "fr-FR" : "fr-MA", { maximumFractionDigits: 1 })}{t("٪ مقارنة بالشهر الماضي: {0}", [fmt.mad(stats.purchasesLastMonth)])})</>
                )}
              </p>
              <p>{t("• المواد تحت الحد الأدنى: ")}<b className="text-amber-600">{fmt.num(stats.lowStockCount)}</b>{t(" مادة تستوجب إعادة التموين.")}</p>
              <p>{t("• الميزانية: مستهلك ")}<b>{fmt.mad(stats.budget.consumed, 0)}</b>{t(" من أصل ")}<b>{fmt.mad(stats.budget.allocated, 0)}</b> ({fmt.pct(stats.budget.pct)}).</p>
            </CardContent>
          </Card>

          <div className="no-print text-center text-xs text-muted-foreground" suppressHydrationWarning>
            {t("تقرير آلي من StockPilot v2.0 — {0}", [fmt.dateTime(new Date())])}
            {" — "}{t("إعداد: GOUGLOU LAHCEN")}
            <Badge variant="outline" className="ms-2 text-[10px]">{t("سري — للاستعمال الإداري")}</Badge>
          </div>
        </div>
      )}

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={() => api<Stats>("/api/stats").then(setStats).catch(() => {})} />
    </div>
  );
}
