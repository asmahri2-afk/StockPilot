"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Pencil, Trash2, FileUp, ImageIcon, X, ArrowLeftRight, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import ExportButtons from "./ExportButtons";
import ImportDialog from "./ImportDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { CATEGORIES, CATEGORY_EMOJI, UNITS, DEPARTMENTS, materialImageUrl } from "@/lib/constants";
import { useLang } from "@/lib/i18n";

type Material = {
  id: string; code: string; name: string; category: string; unit: string;
  quantity: number; minStock: number; unitPrice: number; location: string | null;
  supplierId: string | null; supplier?: { name: string } | null; imageVersion: number;
};
type Supplier = { id: string; name: string };

const emptyForm = { name: "", category: CATEGORIES[0] as string, unit: UNITS[0] as string, quantity: "0", minStock: "0", unitPrice: "0", location: "", supplierId: "" };

/** قراءة ملف صورة وضغطه إلى JPEG ≤256px (يبقى حجمه صغيراً في قاعدة البيانات) */
async function fileToShrunkDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(new Error("read error"));
    r.readAsDataURL(file);
  });
  return new Promise<string>((res) => {
    const img = new Image();
    img.onload = () => {
      const MAX = 256;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext("2d");
      if (!ctx) return res(dataUrl);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => res(dataUrl);
    img.src = dataUrl;
  });
}

export default function MaterialsSection() {
  const { toast } = useToast();
  const { t, tv, fmt } = useLang();
  const [list, setList] = useState<Material[] | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Material | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  // الصورة: undefined = بلا تغيير، null = حذف، string = بيانات جديدة
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // حركة سريعة للكمية من قائمة المواد — بدون الانتقال لشاشة الحركات
  const [qtyFor, setQtyFor] = useState<Material | null>(null);
  const [qtyForm, setQtyForm] = useState({ type: "IN", quantity: "1", reason: "", department: "" });
  const [qtySaving, setQtySaving] = useState(false);

  const load = useCallback(() => {
    const params = new URLSearchParams({ q, category: category === "all" ? "" : category, status });
    api<Material[]>(`/api/materials?${params}`).then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [q, category, status, t, toast]);

  useEffect(() => {
    const timeout = setTimeout(load, 250);
    return () => clearTimeout(timeout);
  }, [load]);

  useEffect(() => {
    api<Supplier[]>("/api/suppliers").then(setSuppliers).catch(() => {});
  }, []);

  const totals = useMemo(() => {
    const l = list ?? [];
    return {
      value: l.reduce((s, m) => s + m.quantity * m.unitPrice, 0),
      units: l.reduce((s, m) => s + m.quantity, 0),
    };
  }, [list]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setImage(undefined);
    setImagePreview(null);
    setDialogOpen(true);
  };
  const openEdit = (m: Material) => {
    setEditing(m);
    setForm({
      name: m.name, category: m.category, unit: m.unit, quantity: String(m.quantity),
      minStock: String(m.minStock), unitPrice: String(m.unitPrice), location: m.location ?? "", supplierId: m.supplierId ?? "",
    });
    setImage(undefined);
    setImagePreview(m.imageVersion ? materialImageUrl(m.id, m.imageVersion) : null);
    setDialogOpen(true);
  };

  const pickImage = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast({ title: t("تنبيه"), description: t("اختر ملف صورة صالحاً"), variant: "destructive" });
    try {
      const shrunk = await fileToShrunkDataUrl(f);
      setImage(shrunk);
      setImagePreview(shrunk);
    } catch {
      toast({ title: t("خطأ"), description: t("تعذّر قراءة الصورة"), variant: "destructive" });
    }
  };
  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = async () => {
    if (!form.name.trim()) return toast({ title: t("تنبيه"), description: t("اسم المادة مطلوب"), variant: "destructive" });
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(), category: form.category, unit: form.unit,
        quantity: Number(form.quantity), minStock: Number(form.minStock),
        unitPrice: Number(form.unitPrice), location: form.location.trim(), supplierId: form.supplierId || null,
      };
      if (image !== undefined) payload.image = image;
      if (editing) {
        await api(`/api/materials/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast({ title: t("تم التعديل ✅"), description: t("تحديث بيانات: {0}", [String(payload.name)]) });
      } else {
        await api("/api/materials", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: t("تمت الإضافة ✅"), description: t("إضافة المادة: {0}", [String(payload.name)]) });
      }
      setDialogOpen(false);
      window.dispatchEvent(new Event("stats-updated"));
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!deleting) return;
    try {
      await api(`/api/materials/${deleting.id}`, { method: "DELETE" });
      toast({ title: t("تم الحذف 🗑️"), description: deleting.name });
      setDeleting(null);
      window.dispatchEvent(new Event("stats-updated"));
      load();
    } catch (e) {
      toast({ title: t("تعذّر الحذف"), description: (e as Error).message, variant: "destructive" });
    }
  };

  const openQty = (m: Material) => {
    setQtyFor(m);
    setQtyForm({ type: "IN", quantity: "1", reason: "", department: "" });
  };

  const qtyValue = Number(qtyForm.quantity) || 0;
  const qtyNew = qtyFor ? (qtyForm.type === "IN" ? qtyFor.quantity + qtyValue : qtyFor.quantity - qtyValue) : 0;
  const qtyInsufficient = qtyFor ? qtyForm.type === "OUT" && qtyValue > qtyFor.quantity : false;

  const saveQty = async () => {
    if (!qtyFor) return;
    if (!qtyValue || qtyValue <= 0) return toast({ title: t("تنبيه"), description: t("أدخل كمية صحيحة"), variant: "destructive" });
    if (qtyInsufficient) return toast({ title: t("تنبيه"), description: t("المخزون غير كافٍ"), variant: "destructive" });
    setQtySaving(true);
    try {
      await api("/api/movements", {
        method: "POST",
        body: JSON.stringify({
          materialId: qtyFor.id, type: qtyForm.type, quantity: qtyValue,
          reason: qtyForm.reason.trim(), department: qtyForm.department || null,
        }),
      });
      toast({ title: qtyForm.type === "IN" ? t("تم إدخال البضاعة 🟢") : t("تم إخراج البضاعة 🔴"), description: `${qtyFor.name} — ${t("وسيُحدَّث المخزون فوراً")}` });
      setQtyFor(null);
      window.dispatchEvent(new Event("stats-updated"));
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setQtySaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("إدارة المواد")}</h1>
          <p className="text-sm text-muted-foreground">{list ? t("{0} مادة · {1} وحدة · قيمة {2}", [list.length, fmt.num(totals.units), fmt.mad(totals.value, 0)]) : t("جارٍ التحميل…")}</p>
        </div>
        <div className="no-print flex gap-2">
          <ExportButtons type="materials" />
          <Button variant="outline" size="sm" className="gap-1.5 border-green-600/40 text-green-700 hover:bg-green-50 hover:text-green-800" onClick={() => setImportOpen(true)}>
            <FileUp className="size-4" /> {t("استيراد")}
          </Button>
          <Button size="sm" className="gap-1.5" onClick={openAdd}><Plus className="size-4" /> {t("مادة جديدة")}</Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="py-0 gap-0">
        <CardContent className="no-print flex flex-wrap gap-2 p-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder={t("ابحث بالاسم أو الرمز أو الموقع…")} value={q} onChange={(e) => setQ(e.target.value)} className="ps-9" />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-44"><SelectValue placeholder={t("الفئة")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("كل الفئات")}</SelectItem>
              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_EMOJI[c]} {tv(c)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40"><SelectValue placeholder={t("الحالة")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("كل الحالات")}</SelectItem>
              <SelectItem value="ok">{t("متوفرة")}</SelectItem>
              <SelectItem value="low">{t("منخفضة")}</SelectItem>
              <SelectItem value="out">{t("نافدة")}</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="py-0 gap-0">
        <CardContent className="p-0">
          {!list ? (
            <div className="p-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("لا توجد نتائج مطابقة")}</p>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("الرمز")}</TableHead>
                    <TableHead>{t("المادة")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("الفئة")}</TableHead>
                    <TableHead>{t("الكمية")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("الحد الأدنى")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("الثمن")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("القيمة")}</TableHead>
                    <TableHead className="hidden xl:table-cell">{t("المورد")}</TableHead>
                    <TableHead className="no-print">{t("إجراءات")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((m) => {
                    const state = m.quantity === 0 ? "out" : m.quantity <= m.minStock ? "low" : "ok";
                    return (
                      <TableRow key={m.id} className={cn(state === "out" && "bg-red-50/60", state === "low" && "bg-amber-50/50")}>
                        <TableCell className="font-mono text-xs text-muted-foreground">{m.code}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {m.imageVersion ? (
                              <img
                                src={materialImageUrl(m.id, m.imageVersion)}
                                alt={m.name}
                                loading="lazy"
                                className="size-9 shrink-0 rounded-md border bg-white object-cover"
                              />
                            ) : (
                              <div className="grid size-9 shrink-0 place-items-center rounded-md border bg-secondary/40 text-base">
                                {CATEGORY_EMOJI[m.category] ?? "📦"}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-medium" title={m.name}>{m.name}</div>
                              <div className="text-[11px] text-muted-foreground md:hidden">{CATEGORY_EMOJI[m.category]} {tv(m.category)}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm">{CATEGORY_EMOJI[m.category]} {tv(m.category)}</TableCell>
                        <TableCell>
                          <span className={cn("font-semibold", state === "out" ? "text-red-600" : state === "low" ? "text-amber-600" : "")}>
                            {fmt.num(m.quantity)} <span className="text-xs font-normal text-muted-foreground">{tv(m.unit)}</span>
                          </span>
                          {state === "out" && <Badge className="ms-1 bg-red-600 hover:bg-red-600 text-[10px]">{t("نافد")}</Badge>}
                          {state === "low" && <Badge variant="outline" className="ms-1 border-amber-400 text-amber-700 text-[10px]">{t("منخفض")}</Badge>}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{fmt.num(m.minStock)}</TableCell>
                        <TableCell className="hidden lg:table-cell text-sm">{fmt.mad(m.unitPrice)}</TableCell>
                        <TableCell className="hidden lg:table-cell text-sm font-semibold">{fmt.mad(m.quantity * m.unitPrice, 0)}</TableCell>
                        <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">{m.supplier?.name ?? "—"}</TableCell>
                        <TableCell className="no-print">
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="size-8 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800" onClick={() => openQty(m)} aria-label={t("تغيير كمية {0}", [m.name])}>
                              <ArrowLeftRight className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(m)} aria-label={t("تعديل {0}", [m.name])}>
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={() => setDeleting(m)} aria-label={t("حذف {0}", [m.name])}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-lg max-h-[90vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle>{editing ? t("تعديل: {0}", [editing.name]) : t("مادة جديدة")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>{t("اسم المادة *")}</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("مثال: ورق طباعة A4")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("الفئة")}</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_EMOJI[c]} {tv(c)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("الوحدة")}</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{UNITS.map((u) => <SelectItem key={u} value={u}>{tv(u)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("الكمية")}</Label>
                <Input type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("الحد الأدنى")}</Label>
                <Input type="number" min="0" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("الثمن الوحدوي (درهم)")}</Label>
                <Input type="number" min="0" step="0.01" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("الموقع بالمخزن")}</Label>
                <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder={t("مثال: A1")} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("المورد")}</Label>
              <Select value={form.supplierId || "none"} onValueChange={(v) => setForm({ ...form, supplierId: v === "none" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder={t("اختر المورد")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("بدون مورد")}</SelectItem>
                  {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("صورة المنتوج")}</Label>
              <div className="flex items-center gap-3">
                {imagePreview ? (
                  <img src={imagePreview} alt="" className="size-16 rounded-lg border bg-white object-cover" />
                ) : (
                  <div className="grid size-16 place-items-center rounded-lg border border-dashed text-muted-foreground">
                    <ImageIcon className="size-6" />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => fileRef.current?.click()}>
                    <ImageIcon className="size-3.5" /> {imagePreview ? t("تغيير الصورة") : t("إضافة صورة")}
                  </Button>
                  {imagePreview && (
                    <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={removeImage}>
                      <X className="size-3.5" /> {t("إزالة الصورة")}
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">{t("تُضغط الصورة تلقائياً (256px) — jpg، png، webp")}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("إلغاء")}</Button>
            <Button onClick={save} disabled={saving}>{saving ? t("جارٍ الحفظ…") : t("حفظ")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick quantity movement */}
      <Dialog open={!!qtyFor} onOpenChange={(o) => !o && setQtyFor(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("تغيير كمية: {0}", [qtyFor?.name ?? ""])}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-secondary/40 px-3 py-2">
              <span className="text-sm text-muted-foreground">{t("المخزون الحالي: {0} {1}", [fmt.num(qtyFor?.quantity ?? 0), tv(qtyFor?.unit ?? "")])}</span>
              {qtyFor?.code && <span className="font-mono text-[10px] text-muted-foreground">{qtyFor.code}</span>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className={cn("gap-1.5", qtyForm.type === "IN" && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white")} onClick={() => setQtyForm({ ...qtyForm, type: "IN" })}>
                <ArrowDownLeft className="size-4" /> {t("دخول")}
              </Button>
              <Button type="button" variant="outline" className={cn("gap-1.5", qtyForm.type === "OUT" && "border-red-600 bg-red-600 text-white hover:bg-red-700 hover:text-white")} onClick={() => setQtyForm({ ...qtyForm, type: "OUT" })}>
                <ArrowUpRight className="size-4" /> {t("إخراج")}
              </Button>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("الكمية *")}</Label>
              <Input type="number" min="1" value={qtyForm.quantity} onChange={(e) => setQtyForm({ ...qtyForm, quantity: e.target.value })} />
            </div>
            <p className={cn("text-xs font-medium", qtyInsufficient ? "text-destructive" : "text-muted-foreground")}>
              {qtyInsufficient ? t("المخزون غير كافٍ") : t("بعد الحركة: {0} {1}", [fmt.num(Math.max(0, qtyNew)), tv(qtyFor?.unit ?? "")])}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("السبب / المرجع")}</Label>
                <Input value={qtyForm.reason} onChange={(e) => setQtyForm({ ...qtyForm, reason: e.target.value })} placeholder={t("مثال: صرف على قسم الابتدائي")} />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("القسم (اختياري)")}</Label>
                <Select value={qtyForm.department || "none"} onValueChange={(v) => setQtyForm({ ...qtyForm, department: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("بدون قسم")}</SelectItem>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{tv(d)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQtyFor(null)}>{t("إلغاء")}</Button>
            <Button onClick={saveQty} disabled={qtySaving}>{qtySaving ? t("جارٍ التسجيل…") : t("تسجيل الحركة")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent aria-describedby={undefined}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("حذف المادة؟")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("سيتم حذف «{0}» نهائياً. لا يمكن الحذف إذا كانت مرتبطة بحركات أو طلبات.", [deleting?.name ?? ""])}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("إلغاء")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={doDelete}>{t("تأكيد الحذف")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Excel import */}
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={load} />
    </div>
  );
}
