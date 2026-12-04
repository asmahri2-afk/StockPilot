"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import ExportButtons from "./ExportButtons";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { DEPARTMENTS } from "@/lib/constants";
import { useLang } from "@/lib/i18n";

type Movement = {
  id: string; type: "IN" | "OUT"; quantity: number; reason: string | null; department: string | null;
  userName: string; date: string;
  material: { id: string; name: string; unit: string; code: string; quantity: number };
};

export default function MovementsSection() {
  const { toast } = useToast();
  const { t, tv, fmt } = useLang();
  const [list, setList] = useState<Movement[] | null>(null);
  const [materials, setMaterials] = useState<Movement["material"][]>([]);
  const [type, setType] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ materialId: "", type: "OUT", quantity: "1", reason: "", department: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    const params = new URLSearchParams(type === "all" ? {} : { type });
    api<Movement[]>(`/api/movements?${params}`).then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [type, t, toast]);

  useEffect(load, [load]);
  useEffect(() => {
    api<Movement["material"][]>("/api/materials").then(setMaterials).catch(() => {});
  }, []);

  const save = async () => {
    if (!form.materialId) return toast({ title: t("تنبيه"), description: t("اختر المادة"), variant: "destructive" });
    if (!Number(form.quantity) || Number(form.quantity) <= 0) return toast({ title: t("تنبيه"), description: t("أدخل كمية صحيحة"), variant: "destructive" });
    setSaving(true);
    try {
      await api("/api/movements", {
        method: "POST",
        body: JSON.stringify({
          materialId: form.materialId, type: form.type, quantity: Number(form.quantity),
          reason: form.reason.trim(), department: form.department || null,
        }),
      });
      toast({ title: form.type === "IN" ? t("تم إدخال البضاعة 🟢") : t("تم إخراج البضاعة 🔴"), description: t("وسيُحدَّث المخزون فوراً") });
      setDialogOpen(false);
      setForm({ materialId: "", type: "OUT", quantity: "1", reason: "", department: "" });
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("حركة المخزون")}</h1>
          <p className="text-sm text-muted-foreground">{t("إدخال وإخراج البضائع — يُحدَّث المخزون وينشأ سجل التدقيق تلقائياً.")}</p>
        </div>
        <div className="no-print flex gap-2">
          <ExportButtons type="movements" />
          <Button size="sm" className="gap-1.5" onClick={() => setDialogOpen(true)}><Plus className="size-4" /> {t("حركة جديدة")}</Button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-1.5">
        {[["all", "الكل"], ["IN", "دخول"], ["OUT", "إخراج"]].map(([v, l]) => (
          <Button key={v} size="sm" variant={type === v ? "default" : "outline"} className="h-8 rounded-full" onClick={() => setType(v)}>{t(l)}</Button>
        ))}
      </div>

      <Card className="py-0 gap-0">
        <CardContent className="p-0">
          {!list ? (
            <div className="p-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("لا توجد حركات مسجلة")}</p>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("التاريخ")}</TableHead>
                    <TableHead>{t("النوع")}</TableHead>
                    <TableHead>{t("المادة")}</TableHead>
                    <TableHead>{t("الكمية")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("السبب")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("القسم")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("المستخدم")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((mv) => (
                    <TableRow key={mv.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmt.dateTime(mv.date)}</TableCell>
                      <TableCell>
                        {mv.type === "IN" ? (
                          <Badge variant="outline" className="gap-1 bg-green-100 text-green-700 border-green-200"><ArrowDownLeft className="size-3" /> {t("دخول")}</Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 bg-red-100 text-red-700 border-red-200"><ArrowUpRight className="size-3" /> {t("إخراج")}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{mv.material.name} <span className="font-mono text-[10px] text-muted-foreground">{mv.material.code}</span></TableCell>
                      <TableCell className="font-semibold">{fmt.num(mv.quantity)} <span className="text-xs font-normal text-muted-foreground">{tv(mv.material.unit)}</span></TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground max-w-44 truncate">{mv.reason ?? "—"}</TableCell>
                      <TableCell className="hidden lg:table-cell text-xs">{mv.department ? tv(mv.department) : "—"}</TableCell>
                      <TableCell className="hidden lg:table-cell text-xs">{mv.userName}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* New movement dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("تسجيل حركة مخزون")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>{t("نوع الحركة")}</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN">{t("🟢 دخول (توريد / إرجاع)")}</SelectItem>
                  <SelectItem value="OUT">{t("🔴 إخراج (صرف)")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("المادة *")}</Label>
              <Select value={form.materialId} onValueChange={(v) => setForm({ ...form, materialId: v })}>
                <SelectTrigger><SelectValue placeholder={t("اختر المادة")} /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {materials.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{t("{0} — متوفر {1} {2}", [m.name, fmt.num(m.quantity), tv(m.unit)])}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("الكمية *")}</Label>
                <Input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("القسم (اختياري)")}</Label>
                <Select value={form.department || "none"} onValueChange={(v) => setForm({ ...form, department: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("بدون قسم")}</SelectItem>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{tv(d)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("السبب / المرجع")}</Label>
              <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder={t("مثال: صرف على قسم الابتدائي")} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("إلغاء")}</Button>
            <Button onClick={save} disabled={saving}>{saving ? t("جارٍ التسجيل…") : t("تسجيل الحركة")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
