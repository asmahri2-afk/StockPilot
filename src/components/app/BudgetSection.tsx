"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Wallet, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";

type BudgetLine = { id: string; department: string; allocated: number; consumed: number; year: number };
type BudgetData = { lines: BudgetLine[]; allocated: number; consumed: number; pct: number };

export default function BudgetSection() {
  const { toast } = useToast();
  const { t, tv, fmt } = useLang();
  const [data, setData] = useState<BudgetData | null>(null);
  const [editing, setEditing] = useState<BudgetLine | null>(null);
  const [form, setForm] = useState({ allocated: "", consumed: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<BudgetData>("/api/budget").then(setData).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [t, toast]);
  useEffect(load, [load]);

  const openEdit = (b: BudgetLine) => {
    setEditing(b);
    setForm({ allocated: String(b.allocated), consumed: String(b.consumed) });
  };

  const save = async () => {
    if (!editing) return;
    const allocated = Number(form.allocated);
    const consumed = Number(form.consumed);
    if (isNaN(allocated) || allocated < 0 || isNaN(consumed) || consumed < 0) {
      return toast({ title: t("تنبيه"), description: t("أدخل قيماً رقمية موجبة"), variant: "destructive" });
    }
    setSaving(true);
    try {
      await api("/api/budget", { method: "PUT", body: JSON.stringify({ id: editing.id, allocated, consumed }) });
      toast({ title: t("تم تحديث الميزانية ✅"), description: tv(editing.department) });
      setEditing(null);
      window.dispatchEvent(new Event("stats-updated"));
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">{t("الميزانية")}</h1>
        <p className="text-sm text-muted-foreground">{t("تتبع الاعتمادات المخصصة واستهلاكها حسب الأقسام.")}</p>
      </div>

      {!data ? (
        <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="py-0 gap-0"><CardContent className="p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1"><Wallet className="size-4 text-primary" /> {t("إجمالي المخصص")}</div>
              <div className="text-xl font-bold">{fmt.mad(data.allocated)}</div>
            </CardContent></Card>
            <Card className="py-0 gap-0"><CardContent className="p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1"><TrendingUp className="size-4 text-amber-500" /> {t("إجمالي المستهلك")}</div>
              <div className="text-xl font-bold text-amber-600">{fmt.mad(data.consumed)}</div>
            </CardContent></Card>
            <Card className="py-0 gap-0"><CardContent className="p-4">
              <div className="text-xs text-muted-foreground mb-1.5">{t("نسبة الاستهلاك")}</div>
              <div className="text-xl font-bold mb-1.5">{fmt.pct(data.pct)}</div>
              <Progress value={data.pct} className="h-2.5" />
            </CardContent></Card>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {data.lines.map((b) => {
              const pct = b.allocated > 0 ? (b.consumed / b.allocated) * 100 : 0;
              const remaining = b.allocated - b.consumed;
              return (
                <Card key={b.id} className="py-0 gap-0">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="font-bold">{tv(b.department)}</div>
                      <Button variant="ghost" size="icon" className="size-8 no-print" onClick={() => openEdit(b)} aria-label={t("تعديل ميزانية {0}", [tv(b.department)])}>
                        <Pencil className="size-3.5" />
                      </Button>
                    </div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-muted-foreground">{t("المستهلك: {0}", [fmt.mad(b.consumed, 0)])}</span>
                      <span className="text-muted-foreground">{t("من {0}", [fmt.mad(b.allocated, 0)])}</span>
                    </div>
                    <Progress value={pct} className={cn("h-3", pct > 80 && "[&>div]:bg-amber-500")} />
                    <div className="mt-2 flex justify-between text-[11px]">
                      <span className={cn("font-semibold", pct >= 80 ? "text-amber-600" : "text-green-600")}>{fmt.pct(pct)}</span>
                      <span className="text-muted-foreground">{t("المتبقي: {0}", [fmt.mad(remaining, 0)])}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("تعديل ميزانية: {0}", [editing ? tv(editing.department) : ""])}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>{t("المخصص السنوي (درهم)")}</Label>
              <Input type="number" min="0" value={form.allocated} onChange={(e) => setForm({ ...form, allocated: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>{t("المستهلك (درهم)")}</Label>
              <Input type="number" min="0" value={form.consumed} onChange={(e) => setForm({ ...form, consumed: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{t("إلغاء")}</Button>
            <Button onClick={save} disabled={saving}>{saving ? t("جارٍ الحفظ…") : t("حفظ")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
