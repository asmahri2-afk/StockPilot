"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Check, X, PackageCheck, Timer, CheckCircle2 } from "lucide-react";
import ExportButtons from "./ExportButtons";
import { ArticleFilterBar, useArticleFilter } from "./article-filter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { DEPARTMENTS, ORDER_STATUS, PRIORITY, CATEGORY_EMOJI, materialImageUrl } from "@/lib/constants";
import { useLang } from "@/lib/i18n";

type OrderItem = { id: string; materialId: string; quantity: number; deliveredAt: string | null; material: { id: string; name: string; unit: string; quantity: number; code: string; category?: string; imageVersion?: number } };
type Order = { id: string; number: string; department: string; requester: string; status: string; priority: string; notes: string | null; date: string; deliveredAt: string | null; items: OrderItem[] };
type Material = { id: string; name: string; unit: string; quantity: number; code: string; category: string };
type DeptStat = { department: string; deliveredCount: number; inFlightCount: number; rejectedCount: number; avgMs: number | null; minMs: number | null; maxMs: number | null; oldestInFlightMs: number | null; lastDeliveredAt: string | null };
type OrderStats = { departments: DeptStat[]; overall: { deliveredCount: number; inFlightCount: number; avgMs: number | null }; generatedAt: string };

const emptyForm = { department: DEPARTMENTS[0] as string, requester: "", priority: "NORMAL", notes: "" };

/* عداد حي بالثواني للطلبات قيد المعالجة (لم تُسلَّم بعد) */
function LiveCounter({ from, label }: { from: string; label: string }) {
  const { fmt } = useLang();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, now - new Date(from).getTime());
  return (
    <Badge variant="outline" className="gap-1 border-orange-300 bg-orange-50 text-orange-800" title={label}>
      <Timer className="size-3.5 animate-pulse" />
      {label}
      <span dir="ltr" className="font-mono tabular-nums font-semibold">{fmt.dur(ms, true)}</span>
    </Badge>
  );
}

/* شارة المدة النهائية للطلب المسلَّم */
function DeliveredBadge({ from, to }: { from: string; to: string }) {
  const { t, fmt } = useLang();
  const ms = Math.max(0, new Date(to).getTime() - new Date(from).getTime());
  return (
    <Badge variant="outline" className="gap-1 border-teal-300 bg-teal-50 text-teal-800" title={t("سُلِّم بتاريخ {0}", [fmt.dateTime(to)])}>
      <Timer className="size-3.5" />
      {t("تم التسليم خلال")}
      <span dir="ltr" className="font-mono tabular-nums font-semibold">{fmt.dur(ms, ms < 3600000)}</span>
    </Badge>
  );
}

export default function OrdersSection() {
  const { toast } = useToast();
  const { t, tv, fmt } = useLang();
  const [list, setList] = useState<Order[] | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [status, setStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [items, setItems] = useState<{ materialId: string; quantity: string }[]>([{ materialId: "", quantity: "1" }]);
  const [saving, setSaving] = useState(false);
  // خانتا اختيار الفئة والبحث عن المادة — تُصفّيان قوائم كل الأسطر
  const af = useArticleFilter(materials, items.map((it) => it.materialId));
  const [stats, setStats] = useState<OrderStats | null>(null);

  const loadStats = useCallback(() => {
    api<OrderStats>("/api/orders/stats").then(setStats).catch(() => {});
  }, []);

  const load = useCallback(() => {
    const params = new URLSearchParams(status === "all" ? {} : { status });
    api<Order[]>(`/api/orders?${params}`).then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [status, t, toast]);

  useEffect(load, [load]);
  useEffect(loadStats, [loadStats]);
  // تحديث إحصائيات الأسلاك دورياً حتى تبقى القيم حية
  useEffect(() => {
    const id = setInterval(loadStats, 30000);
    return () => clearInterval(id);
  }, [loadStats]);
  useEffect(() => {
    api<Material[]>("/api/materials").then(setMaterials).catch(() => {});
  }, []);

  const openNew = () => {
    setForm(emptyForm);
    setItems([{ materialId: "", quantity: "1" }]);
    setDialogOpen(true);
  };

  const addItem = () => setItems((p) => [...p, { materialId: "", quantity: "1" }]);
  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i));
  const setItem = (i: number, patch: Partial<{ materialId: string; quantity: string }>) =>
    setItems((p) => p.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const save = async () => {
    if (!form.requester.trim()) return toast({ title: t("تنبيه"), description: t("اسم مقدم الطلب مطلوب"), variant: "destructive" });
    const clean = items.filter((it) => it.materialId && Number(it.quantity) > 0);
    if (clean.length === 0) return toast({ title: t("تنبيه"), description: t("أضف مادة واحدة على الأقل مع كمية صحيحة"), variant: "destructive" });
    setSaving(true);
    try {
      await api("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          ...form, requester: form.requester.trim(),
          items: clean.map((it) => ({ materialId: it.materialId, quantity: Number(it.quantity) })),
        }),
      });
      toast({ title: t("تم إنشاء الطلب ✅"), description: t("الطلب الآن في انتظار الموافقة") });
      setDialogOpen(false);
      window.dispatchEvent(new Event("stats-updated"));
      load();
      loadStats();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const setStatusFor = async (o: Order, newStatus: string) => {
    try {
      await api(`/api/orders/${o.id}`, { method: "PUT", body: JSON.stringify({ status: newStatus }) });
      const labels: Record<string, string> = { APPROVED: "تمت الموافقة ✅", REJECTED: "تم رفض الطلب", DELIVERED: "تم التسليم وخصم المخزون 📦" };
      toast({ title: t(labels[newStatus] ?? "تم التحديث"), description: t("الطلب {0}", [o.number]) });
      window.dispatchEvent(new Event("stats-updated"));
      load();
      loadStats();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  const remove = async (o: Order) => {
    try {
      await api(`/api/orders/${o.id}`, { method: "DELETE" });
      toast({ title: t("تم الحذف 🗑️"), description: t("الطلب {0}", [o.number]) });
      window.dispatchEvent(new Event("stats-updated"));
      load();
      loadStats();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  /** تسليم مادة واحدة من الطلب (واحداً واحداً) */
  const deliverItem = async (o: Order, it: OrderItem) => {
    try {
      const updated = await api<Order>(`/api/orders/${o.id}/items/${it.id}/deliver`, { method: "POST" });
      const done = updated.items.filter((x) => x.deliveredAt).length;
      toast({
        title: t("تم تسليم المنتوج ✅"),
        description: updated.status === "DELIVERED" ? t("اكتمل تسليم الطلب {0} 🎉", [o.number]) : t("{0}: {1} — تم تسليم {2} من {3}", [it.material.name, fmt.num(it.quantity), fmt.num(done), fmt.num(updated.items.length)]),
      });
      window.dispatchEvent(new Event("stats-updated"));
      load();
      loadStats();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("الطلبات الداخلية")}</h1>
          <p className="text-sm text-muted-foreground">{t("طلبات التجهيز من الأقسام — الموافقة، الرفض، والتسليم مع خصم المخزون تلقائياً.")}</p>
        </div>
        <div className="no-print flex gap-2">
          <ExportButtons type="orders" />
          <Button size="sm" className="gap-1.5" onClick={openNew}><Plus className="size-4" /> {t("طلب جديد")}</Button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-1.5">
        {[["all", "الكل"], ["PENDING", "معلقة"], ["APPROVED", "موافق عليها"], ["DELIVERED", "مسلَّمة"], ["REJECTED", "مرفوضة"]].map(([v, l]) => (
          <Button key={v} size="sm" variant={status === v ? "default" : "outline"} className="h-8 rounded-full" onClick={() => setStatus(v)}>
            {t(l)}
          </Button>
        ))}
      </div>

      {/* عداد التسليم لكل سلك */}
      {stats && (stats.departments.length > 0 || stats.overall.inFlightCount > 0) && (
        <div>
          <div className="flex flex-wrap items-baseline gap-x-2 mb-2">
            <h2 className="text-sm font-semibold flex items-center gap-1.5"><Timer className="size-4 text-teal-600" /> {t("عداد التسليم لكل سلك")}</h2>
            <p className="text-xs text-muted-foreground">{t("المدة من إنشاء الطلب حتى تسليمه — عداد حي للطلبات قيد المعالجة.")}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
            <Card className="py-0 border-teal-300/60 bg-teal-50/50">
              <CardContent className="p-3">
                <div className="text-sm font-semibold mb-0.5">⏱️ {t("كل الأسلاك")}</div>
                <div dir="ltr" className="text-lg font-bold font-mono tabular-nums text-teal-700">
                  {stats.overall.avgMs !== null ? fmt.dur(stats.overall.avgMs) : "—"}
                </div>
                <div className="text-[11px] text-muted-foreground mb-1">{t("متوسط التسليم")}</div>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-teal-800">✅ {t("{0} مسلَّمة", [fmt.num(stats.overall.deliveredCount)])}</span>
                  <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">⏳ {t("{0} قيد المعالجة", [fmt.num(stats.overall.inFlightCount)])}</span>
                </div>
              </CardContent>
            </Card>
            {stats.departments.map((d) => (
              <Card key={d.department} className="py-0">
                <CardContent className="p-3">
                  <div className="text-sm font-semibold mb-0.5 truncate" title={tv(d.department)}>🏫 {tv(d.department)}</div>
                  <div dir="ltr" className={cn("text-lg font-bold font-mono tabular-nums", d.avgMs !== null ? "text-teal-700" : "text-muted-foreground/50")}>
                    {d.avgMs !== null ? fmt.dur(d.avgMs) : "—"}
                  </div>
                  <div className="text-[11px] text-muted-foreground mb-1">{t("متوسط التسليم")}</div>
                  <div className="flex flex-wrap gap-1 text-[11px]">
                    {d.deliveredCount > 0 && <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-teal-800">✅ {t("{0} مسلَّمة", [fmt.num(d.deliveredCount)])}</span>}
                    {d.inFlightCount > 0 && <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">⏳ {t("{0} قيد المعالجة", [fmt.num(d.inFlightCount)])}</span>}
                    {d.deliveredCount === 0 && d.inFlightCount === 0 && d.rejectedCount > 0 && <span className="text-muted-foreground">{t("{0} مرفوضة", [fmt.num(d.rejectedCount)])}</span>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {!list ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : list.length === 0 ? (
        <Card className="py-0"><CardContent className="py-10 text-center text-sm text-muted-foreground">{t("لا توجد طلبات في هذه الحالة")}</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {list.map((o) => (
            <Card key={o.id} className="py-0 gap-0">
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="font-mono text-xs bg-secondary rounded px-1.5 py-0.5">{o.number}</span>
                  <Badge variant="outline" className={ORDER_STATUS[o.status]?.cls}>{tv(ORDER_STATUS[o.status]?.label ?? o.status)}</Badge>
                  {o.priority === "URGENT" && <Badge variant="outline" className={PRIORITY.URGENT.cls}>{t("عاجل")}</Badge>}
                  <span className="text-sm font-semibold">{tv(o.department)}</span>
                  <span className="text-xs text-muted-foreground">— {o.requester} · {fmt.date(o.date)}</span>
                  {(o.status === "PENDING" || o.status === "APPROVED") && <LiveCounter from={o.date} label={t("قيد المعالجة منذ")} />}
                  {o.status === "DELIVERED" && o.deliveredAt && <DeliveredBadge from={o.date} to={o.deliveredAt} />}
                  <div className="flex-1" />
                  <div className="no-print flex flex-wrap gap-1.5">
                    {o.status === "PENDING" && (
                      <>
                        <Button size="sm" variant="outline" className="h-8 gap-1 border-green-300 text-green-700 hover:bg-green-50" onClick={() => setStatusFor(o, "APPROVED")}>
                          <Check className="size-3.5" /> {t("موافقة")}
                        </Button>
                        <Button size="sm" variant="outline" className="h-8 gap-1 border-red-300 text-red-600 hover:bg-red-50" onClick={() => setStatusFor(o, "REJECTED")}>
                          <X className="size-3.5" /> {t("رفض")}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 text-destructive hover:text-destructive" onClick={() => remove(o)} aria-label={t("حذف الطلب {0}", [o.number])}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </>
                    )}
                    {o.status === "APPROVED" && (
                      <Button size="sm" className="h-8 gap-1" onClick={() => setStatusFor(o, "DELIVERED")} title={t("تسليم كل المواد المتبقية في الطلب دفعة واحدة")}>
                        <PackageCheck className="size-3.5" /> {o.items.some((x) => x.deliveredAt) ? t("تسليم المواد المتبقية") : t("تسليم وخصم المخزون")}
                      </Button>
                    )}
                  </div>
                </div>
                {(() => {
                  const done = o.items.filter((x) => x.deliveredAt).length;
                  return (
                    <>
                      {o.status === "APPROVED" && done > 0 && done < o.items.length && (
                        <Badge variant="outline" className="mb-1.5 gap-1 border-teal-300 bg-teal-50 text-teal-800">
                          <CheckCircle2 className="size-3.5" /> {t("تم تسليم {0} من {1}", [fmt.num(done), fmt.num(o.items.length)])}
                        </Badge>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {o.items.map((it) => {
                          const isDelivered = !!it.deliveredAt;
                          const short = it.material.quantity < it.quantity && o.status === "APPROVED" && !isDelivered;
                          return (
                            <span
                              key={it.id}
                              className={cn(
                                "flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
                                isDelivered ? "border-teal-300 bg-teal-50 text-teal-900" : short ? "border-red-200 bg-red-50 text-red-700" : "bg-secondary/50"
                              )}
                            >
                              {it.material.imageVersion ? (
                                <img
                                  src={materialImageUrl(it.material.id, it.material.imageVersion)}
                                  alt=""
                                  loading="lazy"
                                  className={cn("size-6 shrink-0 rounded border bg-white object-cover", isDelivered && "opacity-70 grayscale")}
                                />
                              ) : (
                                <span className="grid size-6 shrink-0 place-items-center rounded border bg-background/70 text-[11px]">
                                  {CATEGORY_EMOJI[it.material.category ?? ""] ?? "📦"}
                                </span>
                              )}
                              <span className={cn(isDelivered && "line-through decoration-teal-600/50")}>
                                {it.material.name}: <b>{fmt.num(it.quantity)}</b> {tv(it.material.unit)}
                              </span>
                              {short && ` ⚠️ ${t("⚠️ المتوفر {0}", [fmt.num(it.material.quantity)])}`}
                              {isDelivered && <CheckCircle2 className="size-3.5 shrink-0 text-teal-600" aria-label={t("تم التسليم")} />}
                              {o.status === "APPROVED" && !isDelivered && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 gap-1 rounded-full border-teal-300 px-2 text-[11px] text-teal-700 hover:bg-teal-50"
                                  onClick={() => deliverItem(o, it)}
                                  title={t("تسليم هذه المادة وخصمها من المخزون")}
                                >
                                  <PackageCheck className="size-3" /> {t("تسليم")}
                                </Button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
                {o.notes && <p className="mt-2 text-xs text-muted-foreground">📝 {o.notes}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* New order dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-xl max-h-[90vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle>{t("طلب تجهيز جديد")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("القسم *")}</Label>
                <Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{tv(d)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("مقدم الطلب *")}</Label>
                <Input value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} placeholder={t("الاسم الكامل")} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("الأولوية")}</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">{t("منخفضة")}</SelectItem>
                  <SelectItem value="NORMAL">{t("عادية")}</SelectItem>
                  <SelectItem value="URGENT">{t("عاجل 🔴")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{t("المواد المطلوبة")}</Label>
              <ArticleFilterBar cat={af.cat} setCat={af.setCat} q={af.q} setQ={af.setQ} categories={af.categories} />
              {items.map((it, i) => (
                <div key={i} className="flex gap-2">
                  <Select value={it.materialId} onValueChange={(v) => setItem(i, { materialId: v })}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder={t("اختر المادة")} /></SelectTrigger>
                    <SelectContent className="max-h-72">
                      {af.filtered.length === 0 ? (
                        <SelectItem disabled value="__none__">{t("لا نتائج مطابقة")}</SelectItem>
                      ) : (
                        af.filtered.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {t("{0} — متوفر {1} {2}", [m.name, fmt.num(m.quantity), tv(m.unit)])}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <Input type="number" min="1" className="w-24" value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} aria-label={t("الكمية")} />
                  <Button variant="ghost" size="icon" className="size-9 shrink-0 text-destructive" onClick={() => removeItem(i)} disabled={items.length === 1} aria-label={t("إزالة السطر")}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="gap-1.5" onClick={addItem}><Plus className="size-3.5" /> {t("إضافة مادة")}</Button>
            </div>

            <div className="grid gap-1.5">
              <Label>{t("ملاحظات")}</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t("سبب الطلب أو تفاصيل إضافية…")} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("إلغاء")}</Button>
            <Button onClick={save} disabled={saving}>{saving ? t("جارٍ الحفظ…") : t("إرسال الطلب")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
