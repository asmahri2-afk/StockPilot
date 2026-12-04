"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, PackageCheck, Send, Receipt, Paperclip, Download, RefreshCw, FileText, Filter, Search, X, Wand2 } from "lucide-react";
import ExportButtons from "./ExportButtons";
import { ArticleFilterBar, useArticleFilter, normAcc } from "./article-filter";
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
import { PO_STATUS } from "@/lib/constants";
import { useLang } from "@/lib/i18n";

type POInvoiceMeta = { fileName: string; mime: string; size: number; updatedAt: string };
type POItem = { id: string; quantity: number; unitPrice: number; material: { id: string; name: string; unit: string; code: string } };
type PO = { id: string; number: string; status: string; orderDate: string; expectedDate: string | null; total: number; notes: string | null; supplier: { id: string; name: string }; items: POItem[]; invoice: POInvoiceMeta | null };
type Material = { id: string; name: string; unit: string; code: string; category: string; quantity: number; supplierId: string | null };
type Supplier = { id: string; name: string };

const MAX_INVOICE_SIZE = 8 * 1024 * 1024;
const INVOICE_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const INVOICE_EXTS = ["pdf", "jpg", "jpeg", "png", "webp"];

/** رفع/تحيين الفاتورة عبر FormData (بدون ترويسة JSON) */
async function uploadInvoiceFile(poId: string, file: File): Promise<PO> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/purchase-orders/${poId}/invoice`, { method: "POST", body: fd, cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data as { error?: string })?.error || "حدث خطأ غير متوقع");
  return data as PO;
}

export default function PurchaseOrdersSection() {
  const { toast } = useToast();
  const { t, tv, fmt, lang } = useLang();
  const [list, setList] = useState<PO[] | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [status, setStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: "", expectedDate: "", notes: "", submit: "SENT" });
  const [items, setItems] = useState<{ materialId: string; quantity: string; unitPrice: string }[]>([{ materialId: "", quantity: "1", unitPrice: "0" }]);
  // خانتا اختيار الفئة والبحث عن المادة — تُصفّيان قوائم كل الأسطر
  const af = useArticleFilter(materials, items.map((it) => it.materialId));
  const [newInvoice, setNewInvoice] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  // بحث عن المورد داخل النافذة + آخر مورد عُبّئ تلقائياً (لتمييز الاختيار اليدوي)
  const [supQ, setSupQ] = useState("");
  const autoSupRef = useRef<string>("");

  /* ── تصفية الموردين تلقائياً حسب فئة المواد المختارة ─────────────
     الفئات الفعّالة = فئة خانة الفئة + فئات المواد المختارة في الأسطر،
     ويُعرض فقط الموردون المرتبطون بمواد في هذه الفئات
     (عبر supplierId الخاص بكل مادة). */
  const effectiveCats = useMemo(() => {
    const s = new Set<string>();
    if (af.cat !== "all") s.add(af.cat);
    for (const it of items) {
      if (!it.materialId) continue;
      const m = materials.find((x) => x.id === it.materialId);
      if (m) s.add(m.category);
    }
    return [...s].sort((a, b) => a.localeCompare(b, "fr"));
  }, [af.cat, items, materials]);

  const matchedSuppliers = useMemo(() => {
    if (effectiveCats.length === 0) return null; // لا تصفية — كل الموردين
    const cats = new Set(effectiveCats);
    const ok = suppliers.filter((sp) => materials.some((m) => m.supplierId === sp.id && cats.has(m.category)));
    return ok.length > 0 ? ok : null; // لا مورد مرتبط بالفئة — احتياطاً تُعرض الكل
  }, [effectiveCats, suppliers, materials]);

  // التصفية نشطة إذا وُجدت فئات فعّالة — حتى لو لم يطابقها أي مورد (احتياطاً تُعرض الكل مع تحذير)
  const supplierFilterActive = effectiveCats.length > 0;
  // إبقاء المورد المختار ظاهراً ولو خرج عن التصفية (نمط قوائم المواد نفسه)
  const shownSuppliers = useMemo(() => {
    if (!matchedSuppliers) return suppliers;
    const sel = suppliers.find((s) => s.id === form.supplierId);
    return sel && !matchedSuppliers.some((s) => s.id === sel.id) ? [sel, ...matchedSuppliers] : matchedSuppliers;
  }, [matchedSuppliers, suppliers, form.supplierId]);

  const supWord = (n: number) =>
    lang === "fr"
      ? `${n} fournisseur${n > 1 ? "s" : ""}`
      : n === 1 ? "مورد واحد" : n === 2 ? "موردان" : n <= 10 ? `${n} موردين` : `${n} مورد`;

  // بحث الموردين بالاسم فوق التصفية بالفئة — مع تثبيت المورد المختار إن لم يطابق
  const listedSuppliers = useMemo(() => {
    const nq = normAcc(supQ.trim());
    if (!nq) return shownSuppliers;
    const hits = shownSuppliers.filter((s) => normAcc(s.name).includes(nq));
    const sel = suppliers.find((s) => s.id === form.supplierId);
    return sel && !hits.some((s) => s.id === sel.id) ? [sel, ...hits] : hits;
  }, [shownSuppliers, supQ, suppliers, form.supplierId]);

  // المورد الحالي عُبّئ تلقائياً من المادة المختارة؟
  const autoFilled = !!form.supplierId && form.supplierId === autoSupRef.current;

  // حوار الفاتورة
  const [invPO, setInvPO] = useState<PO | null>(null);
  const [invBusy, setInvBusy] = useState(false);
  const replaceRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    const params = new URLSearchParams(status === "all" ? {} : { status });
    api<PO[]>(`/api/purchase-orders?${params}`).then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [status, t, toast]);

  useEffect(load, [load]);
  useEffect(() => {
    api<Supplier[]>("/api/suppliers").then(setSuppliers).catch(() => {});
    api<Material[]>("/api/materials").then(setMaterials).catch(() => {});
  }, []);

  const openNew = () => {
    setForm({ supplierId: "", expectedDate: "", notes: "", submit: "SENT" });
    setItems([{ materialId: "", quantity: "1", unitPrice: "0" }]);
    setNewInvoice(null);
    setSupQ("");
    autoSupRef.current = "";
    setDialogOpen(true);
  };

  const setItem = (i: number, patch: Partial<{ materialId: string; quantity: string; unitPrice: string }>) =>
    setItems((p) => p.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  /* اختيار مادة في سطر: إذا كان لها مورد مسجّل يُعبّأ المورد تلقائياً،
     شرط ألا يكون المورد الحالي اختياراً يدوياً (فارغ أو عُبّئ تلقائياً قبله). */
  const pickMaterial = (i: number, v: string) => {
    setItem(i, { materialId: v });
    const m = materials.find((x) => x.id === v);
    if (m?.supplierId && (form.supplierId === "" || form.supplierId === autoSupRef.current)) {
      autoSupRef.current = m.supplierId;
      const sid = m.supplierId;
      setForm((f) => (f.supplierId === sid ? f : { ...f, supplierId: sid }));
    }
  };
  const addItem = () => setItems((p) => [...p, { materialId: "", quantity: "1", unitPrice: "0" }]);
  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i));

  const total = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);

  const validateInvoiceFile = (file: File): string | null => {
    if (file.size > MAX_INVOICE_SIZE) return t("الملف كبير جداً (الحد 8 ميغابايت)");
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!INVOICE_ACCEPT.split(",").includes(file.type) && !INVOICE_EXTS.includes(ext)) return t("نوع الملف غير مدعوم");
    return null;
  };

  const applyPO = (updated: PO) => {
    setList((p) => (p ? p.map((x) => (x.id === updated.id ? updated : x)) : p));
    setInvPO((cur) => (cur && cur.id === updated.id ? updated : cur));
  };

  /** رفع فاتورة لأمر شراء (إرفاق أول أو استبدال) */
  const doUpload = async (poId: string, file: File, wasReplaced: boolean) => {
    setInvBusy(true);
    try {
      const updated = await uploadInvoiceFile(poId, file);
      applyPO(updated);
      toast({
        title: t(wasReplaced ? "تم تحيين الفاتورة ✅" : "تم إرفاق الفاتورة ✅"),
        description: t("أمر الشراء {0}", [updated.number]),
      });
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setInvBusy(false);
    }
  };

  const pickInvoiceFile = (file: File | null) => {
    if (!file || !invPO) return;
    const err = validateInvoiceFile(file);
    if (err) return toast({ title: t("تنبيه"), description: err, variant: "destructive" });
    doUpload(invPO.id, file, !!invPO.invoice);
  };

  const removeInvoice = async (po: PO) => {
    try {
      await api(`/api/purchase-orders/${po.id}/invoice`, { method: "DELETE" });
      const cleared = { ...po, invoice: null };
      applyPO(cleared);
      toast({ title: t("تم حذف الفاتورة 🗑️"), description: t("أمر الشراء {0}", [po.number]) });
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  const downloadInvoice = (po: PO) => {
    const a = document.createElement("a");
    a.href = `/api/purchase-orders/${po.id}/invoice?download=1`;
    a.download = po.invoice?.fileName || "facture";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const fmtSize = (n: number) =>
    n >= 1048576
      ? `${(n / 1048576).toFixed(1)} ${lang === "fr" ? "Mo" : "م.ب"}`
      : `${Math.max(1, Math.round(n / 1024))} ${lang === "fr" ? "Ko" : "ك.ب"}`;

  const save = async () => {
    if (!form.supplierId) return toast({ title: t("تنبيه"), description: t("اختر المورد"), variant: "destructive" });
    const clean = items.filter((it) => it.materialId && Number(it.quantity) > 0);
    if (clean.length === 0) return toast({ title: t("تنبيه"), description: t("أضف مادة واحدة على الأقل"), variant: "destructive" });
    if (newInvoice) {
      const err = validateInvoiceFile(newInvoice);
      if (err) return toast({ title: t("تنبيه"), description: err, variant: "destructive" });
    }
    setSaving(true);
    try {
      const created = await api<PO>("/api/purchase-orders", {
        method: "POST",
        body: JSON.stringify({
          supplierId: form.supplierId, status: form.submit,
          expectedDate: form.expectedDate || null, notes: form.notes.trim() || null,
          items: clean.map((it) => ({ materialId: it.materialId, quantity: Number(it.quantity), unitPrice: Number(it.unitPrice) || 0 })),
        }),
      });
      let invoiceFailed = false;
      if (newInvoice && created?.id) {
        try {
          const updated = await uploadInvoiceFile(created.id, newInvoice);
          setList((p) => (p ? p.map((x) => (x.id === updated.id ? updated : x)) : [updated, ...(p ?? [])]));
        } catch {
          invoiceFailed = true;
        }
      }
      toast({
        title: invoiceFailed ? t("تم إنشاء أمر الشراء لكن فشل إرفاق الفاتورة") : t("تم إنشاء أمر الشراء ✅"),
        description: invoiceFailed
          ? t("أمر الشراء {0}", [created.number])
          : newInvoice
            ? `${t("المجموع: {0}", [fmt.mad(total)])} — ${t("الفاتورة مرفقة ✓")}`
            : t("المجموع: {0}", [fmt.mad(total)]),
        variant: invoiceFailed ? "destructive" : undefined,
      });
      setDialogOpen(false);
      window.dispatchEvent(new Event("stats-updated"));
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const setStatusFor = async (po: PO, newStatus: string) => {
    try {
      const updated = await api<PO>(`/api/purchase-orders/${po.id}`, { method: "PUT", body: JSON.stringify({ status: newStatus }) });
      if (updated?.id) applyPO(updated);
      toast({
        title: newStatus === "RECEIVED" ? t("تم الاستلام — أُضيفت الكميات للمخزون 🟢") : t("تم التحديث ✅"),
        description: t("أمر الشراء {0}", [po.number]),
      });
      window.dispatchEvent(new Event("stats-updated"));
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  const remove = async (po: PO) => {
    try {
      await api(`/api/purchase-orders/${po.id}`, { method: "DELETE" });
      toast({ title: t("تم الحذف 🗑️"), description: t("أمر الشراء {0}", [po.number]) });
      window.dispatchEvent(new Event("stats-updated"));
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("أوامر الشراء")}</h1>
          <p className="text-sm text-muted-foreground">{t("توجيه الطلبات للموردين — عند الاستلام تُضاف الكميات للمخزون تلقائياً.")}</p>
        </div>
        <div className="no-print flex gap-2">
          <ExportButtons type="purchase-orders" />
          <Button size="sm" className="gap-1.5" onClick={openNew}><Plus className="size-4" /> {t("أمر شراء جديد")}</Button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-1.5">
        {[["all", "الكل"], ["SENT", "مُرسَلة"], ["RECEIVED", "مُستلَمة"], ["DRAFT", "مسودات"], ["CANCELLED", "ملغاة"]].map(([v, l]) => (
          <Button key={v} size="sm" variant={status === v ? "default" : "outline"} className="h-8 rounded-full" onClick={() => setStatus(v)}>{t(l)}</Button>
        ))}
      </div>

      <Card className="py-0 gap-0">
        <CardContent className="p-0">
          {!list ? (
            <div className="p-4 space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("لا توجد أوامر شراء في هذه الحالة")}</p>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("الرقم")}</TableHead>
                    <TableHead>{t("المورد")}</TableHead>
                    <TableHead>{t("التاريخ")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("التسليم المتوقع")}</TableHead>
                    <TableHead>{t("المواد")}</TableHead>
                    <TableHead>{t("المجموع")}</TableHead>
                    <TableHead>{t("الحالة")}</TableHead>
                    <TableHead>{t("الفاتورة")}</TableHead>
                    <TableHead className="no-print">{t("إجراءات")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((po) => (
                    <TableRow key={po.id}>
                      <TableCell className="font-mono text-xs">{po.number}</TableCell>
                      <TableCell className="font-medium">{po.supplier.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmt.date(po.orderDate)}</TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground">{po.expectedDate ? fmt.date(po.expectedDate) : "—"}</TableCell>
                      <TableCell className="max-w-52">
                        <div className="truncate text-xs" title={po.items.map((it) => `${it.material.name} (${it.quantity})`).join(" ، ")}>
                          {po.items.map((it) => `${it.material.name} (${fmt.num(it.quantity)})`).join(" ، ")}
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold whitespace-nowrap">{fmt.mad(po.total)}</TableCell>
                      <TableCell><Badge variant="outline" className={PO_STATUS[po.status]?.cls}>{tv(PO_STATUS[po.status]?.label ?? po.status)}</Badge></TableCell>
                      <TableCell>
                        {po.invoice ? (
                          <button
                            onClick={() => setInvPO(po)}
                            title={po.invoice.fileName}
                            className="inline-flex max-w-36 items-center gap-1 rounded-full border border-green-300 bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700 hover:bg-green-100"
                          >
                            <Receipt className="size-3 shrink-0" />
                            <span className="truncate" dir="auto">{po.invoice.fileName}</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => setInvPO(po)}
                            className="inline-flex items-center gap-1 rounded-full border border-dashed border-muted-foreground/40 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted"
                          >
                            <Paperclip className="size-3" /> {t("إرفاق")}
                          </button>
                        )}
                      </TableCell>
                      <TableCell className="no-print">
                        <div className="flex gap-1">
                          {po.status === "SENT" && (
                            <Button size="sm" variant="outline" className="h-8 gap-1 border-green-300 text-green-700 hover:bg-green-50" onClick={() => setStatusFor(po, "RECEIVED")}>
                              <PackageCheck className="size-3.5" /> {t("استلام")}
                            </Button>
                          )}
                          {po.status === "DRAFT" && (
                            <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setStatusFor(po, "SENT")}>
                              <Send className="size-3.5" /> {t("إرسال")}
                            </Button>
                          )}
                          {po.status !== "RECEIVED" && (
                            <Button size="sm" variant="ghost" className="h-8 text-destructive hover:text-destructive" onClick={() => remove(po)} aria-label={t("حذف {0}", [po.number])}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* New PO dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-xl max-h-[90vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle>{t("أمر شراء جديد")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("المورد *")}</Label>
                {/* بحث عن المورد بالاسم */}
                <div className="relative">
                  <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="h-9 ps-8 pe-7"
                    value={supQ}
                    onChange={(e) => setSupQ(e.target.value)}
                    placeholder={t("بحث عن مورد بالاسم…")}
                    aria-label={t("بحث عن مورد")}
                  />
                  {supQ && (
                    <button
                      type="button"
                      onClick={() => setSupQ("")}
                      className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                      aria-label={t("مسح البحث")}
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <Select value={form.supplierId} onValueChange={(v) => { autoSupRef.current = ""; setForm({ ...form, supplierId: v }); }}>
                  <SelectTrigger><SelectValue placeholder={t("اختر المورد")} /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {listedSuppliers.length === 0 ? (
                      <SelectItem disabled value="__none__">{t("لا نتائج مطابقة")}</SelectItem>
                    ) : (
                      listedSuppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)
                    )}
                  </SelectContent>
                </Select>
                {(supplierFilterActive || autoFilled) && (
                  <>
                    {supplierFilterActive && (
                      <p className="flex items-start gap-1 text-[11px] text-muted-foreground">
                        <Filter className="mt-0.5 size-3 shrink-0 text-emerald-600" />
                        {matchedSuppliers
                          ? <span>{t("الموردون مصفّون حسب الفئة: {0}", [effectiveCats.join("، ")])} · {supWord(matchedSuppliers.length)}</span>
                          : <span>{t("لا يوجد مورد مرتبط بهذه الفئة — تُعرض كل الموردين")}</span>}
                      </p>
                    )}
                    {autoFilled && (
                      <p className="flex items-start gap-1 text-[11px] text-emerald-700">
                        <Wand2 className="mt-0.5 size-3 shrink-0" />
                        <span>{t("تم تعبئة المورد تلقائياً من المادة المختارة")}</span>
                      </p>
                    )}
                  </>
                )}
              </div>
              <div className="grid gap-1.5">
                <Label>{t("تاريخ التسليم المتوقع")}</Label>
                <Input type="date" value={form.expectedDate} onChange={(e) => setForm({ ...form, expectedDate: e.target.value })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>{t("المواد")}</Label>
              <ArticleFilterBar cat={af.cat} setCat={af.setCat} q={af.q} setQ={af.setQ} categories={af.categories} />
              {items.map((it, i) => (
                <div key={i} className="flex gap-2">
                  <Select value={it.materialId} onValueChange={(v) => pickMaterial(i, v)}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder={t("المادة")} /></SelectTrigger>
                    <SelectContent className="max-h-72">
                      {af.filtered.length === 0 ? (
                        <SelectItem disabled value="__none__">{t("لا نتائج مطابقة")}</SelectItem>
                      ) : (
                        af.filtered.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)
                      )}
                    </SelectContent>
                  </Select>
                  <Input type="number" min="1" className="w-20" placeholder={t("الكمية")} value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} aria-label={t("الكمية")} />
                  <Input type="number" min="0" step="0.01" className="w-28" placeholder={t("الثمن")} value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: e.target.value })} aria-label={t("الثمن الوحدوي (درهم)")} />
                  <Button variant="ghost" size="icon" className="size-9 shrink-0 text-destructive" onClick={() => removeItem(i)} disabled={items.length === 1} aria-label={t("إزالة السطر")}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={addItem}><Plus className="size-3.5" /> {t("إضافة سطر")}</Button>
                <div className="text-sm font-bold">{t("المجموع: {0}", [fmt.mad(total)])}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("الحالة عند الإنشاء")}</Label>
                <Select value={form.submit} onValueChange={(v) => setForm({ ...form, submit: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SENT">{t("إرسال مباشرة للمورد")}</SelectItem>
                    <SelectItem value="DRAFT">{t("حفظ كمسودة")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("ملاحظات")}</Label>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t("اختياري")} />
              </div>
            </div>

            {/* فاتورة الشراء — إرفاق أثناء الشراء */}
            <div className="grid gap-1.5 rounded-lg border border-dashed p-3">
              <Label className="gap-1.5 flex items-center"><Receipt className="size-3.5 text-green-700" /> {t("فاتورة الشراء (اختياري)")}</Label>
              <Input
                type="file"
                accept={INVOICE_ACCEPT}
                className="cursor-pointer text-xs file:me-2 file:rounded-md file:border-0 file:bg-muted file:px-2 file:py-1 file:text-xs"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  e.target.value = "";
                  if (!f) { setNewInvoice(null); return; }
                  const err = validateInvoiceFile(f);
                  if (err) return toast({ title: t("تنبيه"), description: err, variant: "destructive" });
                  setNewInvoice(f);
                }}
              />
              <p className="text-[11px] text-muted-foreground">
                {newInvoice
                  ? <span className="font-medium text-green-700">✓ {newInvoice.name} ({fmtSize(newInvoice.size)})</span>
                  : t("أرفق الفاتورة أثناء الشراء — PDF أو صورة")}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("إلغاء")}</Button>
            <Button onClick={save} disabled={saving}>{saving ? t("جارٍ الحفظ…") : t("حفظ أمر الشراء")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invoice dialog — معاينة/تحميل/تحيين/حذف */}
      <Dialog open={!!invPO} onOpenChange={(o) => { if (!o) setInvPO(null); }}>
        <DialogContent aria-describedby={undefined} className="max-w-md max-h-[90vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle className="gap-1.5 flex items-center"><Receipt className="size-4 text-green-700" /> {t("فاتورة أمر الشراء {0}", [invPO?.number ?? ""])}</DialogTitle>
          </DialogHeader>
          {invPO && (
            <div className="grid gap-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium truncate">{invPO.supplier.name}</span>
                <Badge variant="outline" className={PO_STATUS[invPO.status]?.cls}>{tv(PO_STATUS[invPO.status]?.label ?? invPO.status)}</Badge>
              </div>

              {invPO.invoice ? (
                <>
                  {invPO.invoice.mime === "application/pdf" ? (
                    <a
                      href={`/api/purchase-orders/${invPO.id}/invoice`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-36 items-center justify-center gap-2 rounded-lg border bg-muted/40 text-muted-foreground hover:bg-muted"
                    >
                      <FileText className="size-8" />
                      <span className="text-sm font-medium">{t("ملف PDF")}</span>
                    </a>
                  ) : (
                    <img
                      src={`/api/purchase-orders/${invPO.id}/invoice?v=${new Date(invPO.invoice.updatedAt).getTime()}`}
                      alt={invPO.invoice.fileName}
                      className="max-h-64 w-full rounded-lg border bg-muted/20 object-contain"
                    />
                  )}
                  <div className="grid gap-1 rounded-lg border p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground shrink-0">{t("ملف الفاتورة")}</span>
                      <span className="truncate font-medium" dir="auto" title={invPO.invoice.fileName}>{invPO.invoice.fileName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">{t("الحجم")}</span>
                      <span className="font-medium">{fmtSize(invPO.invoice.size)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">{t("تاريخ الإرفاق")}</span>
                      <span className="font-medium whitespace-nowrap">{fmt.date(invPO.invoice.updatedAt)}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <Receipt className="mx-auto size-8 opacity-40" />
                  <p className="mt-2 text-sm text-muted-foreground">{t("لا توجد فاتورة مرفقة بهذا الأمر")}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {invPO.invoice && (
                  <Button size="sm" className="gap-1.5 bg-green-600 text-white hover:bg-green-700" onClick={() => downloadInvoice(invPO)} disabled={invBusy}>
                    <Download className="size-4" /> {t("تحميل الفاتورة")}
                  </Button>
                )}
                <Button size="sm" variant="outline" className="gap-1.5" disabled={invBusy} onClick={() => replaceRef.current?.click()}>
                  <RefreshCw className={`size-4 ${invBusy ? "animate-spin" : ""}`} /> {t(invPO.invoice ? "تحيين الفاتورة" : "إرفاق فاتورة")}
                </Button>
                {invPO.invoice && (
                  <Button size="sm" variant="ghost" className="gap-1.5 text-destructive hover:text-destructive" disabled={invBusy} onClick={() => removeInvoice(invPO)}>
                    <Trash2 className="size-4" /> {t("حذف الفاتورة")}
                  </Button>
                )}
              </div>

              <p className="text-[11px] text-muted-foreground">{t("الملفات المسموحة: PDF أو صورة — الحد 8 ميغابايت")}</p>
              <input
                ref={replaceRef}
                type="file"
                accept={INVOICE_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  e.target.value = "";
                  pickInvoiceFile(f);
                }}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
