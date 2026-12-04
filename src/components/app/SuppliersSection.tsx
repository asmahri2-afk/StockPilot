"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Phone, Mail, MapPin, User } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n";

type Supplier = {
  id: string; name: string; contactPerson: string | null; phone: string | null;
  email: string | null; city: string | null; notes: string | null;
  _count?: { materials: number; purchaseOrders: number };
};

const emptyForm = { name: "", contactPerson: "", phone: "", email: "", city: "", notes: "" };

export default function SuppliersSection() {
  const { toast } = useToast();
  const { t } = useLang();
  const [list, setList] = useState<Supplier[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Supplier | null>(null);

  const load = useCallback(() => {
    api<Supplier[]>("/api/suppliers").then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [t, toast]);
  useEffect(load, [load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true); };
  const openEdit = (s: Supplier) => {
    setEditing(s);
    setForm({ name: s.name, contactPerson: s.contactPerson ?? "", phone: s.phone ?? "", email: s.email ?? "", city: s.city ?? "", notes: s.notes ?? "" });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) return toast({ title: t("تنبيه"), description: t("اسم المورد مطلوب"), variant: "destructive" });
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim() };
      if (editing) {
        await api(`/api/suppliers/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast({ title: t("تم التعديل ✅"), description: payload.name });
      } else {
        await api("/api/suppliers", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: t("تمت الإضافة ✅"), description: payload.name });
      }
      setDialogOpen(false);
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
      await api(`/api/suppliers/${deleting.id}`, { method: "DELETE" });
      toast({ title: t("تم الحذف 🗑️"), description: deleting.name });
      setDeleting(null);
      load();
    } catch (e) {
      toast({ title: t("تعذّر الحذف"), description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("الموردون")}</h1>
          <p className="text-sm text-muted-foreground">{list ? t("{0} مورد مسجل", [list.length]) : t("جارٍ التحميل…")}</p>
        </div>
        <Button size="sm" className="no-print gap-1.5" onClick={openAdd}><Plus className="size-4" /> {t("مورد جديد")}</Button>
      </div>

      {!list ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}</div>
      ) : list.length === 0 ? (
        <Card className="py-0"><CardContent className="py-10 text-center text-sm text-muted-foreground">{t("لا يوجد موردون بعد")}</CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <Card key={s.id} className="py-0 gap-0">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{s.name}</div>
                    <div className="text-xs text-muted-foreground">{t("{0} مادة · {1} أمر شراء", [s._count?.materials ?? 0, s._count?.purchaseOrders ?? 0])}</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(s)} aria-label={t("تعديل {0}", [s.name])}><Pencil className="size-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={() => setDeleting(s)} aria-label={t("حذف {0}", [s.name])}><Trash2 className="size-3.5" /></Button>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  {s.contactPerson && <div className="flex items-center gap-1.5"><User className="size-3" /> {s.contactPerson}</div>}
                  {s.phone && <div className="flex items-center gap-1.5" dir="ltr"><Phone className="size-3" /> {s.phone}</div>}
                  {s.email && <div className="flex items-center gap-1.5 truncate"><Mail className="size-3" /> {s.email}</div>}
                  {s.city && <div className="flex items-center gap-1.5"><MapPin className="size-3" /> {s.city}</div>}
                </div>
                {s.notes && <p className="mt-2 rounded bg-secondary/50 p-2 text-xs">{s.notes}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-md max-h-[90vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle>{editing ? t("تعديل: {0}", [editing.name]) : t("مورد جديد")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5"><Label>{t("اسم المورد *")}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>{t("الشخص المسؤول")}</Label><Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label>{t("الهاتف")}</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" /></div>
              <div className="grid gap-1.5"><Label>{t("البريد الإلكتروني")}</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} dir="ltr" /></div>
              <div className="grid gap-1.5"><Label>{t("المدينة")}</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            </div>
            <div className="grid gap-1.5"><Label>{t("ملاحظات")}</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("إلغاء")}</Button>
            <Button onClick={save} disabled={saving}>{saving ? t("جارٍ الحفظ…") : t("حفظ")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent aria-describedby={undefined}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("حذف المورد؟")}</AlertDialogTitle>
            <AlertDialogDescription>{t("سيتم حذف «{0}». لا يمكن الحذف إذا كان مرتبطاً بمواد أو أوامر شراء.", [deleting?.name ?? ""])}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("إلغاء")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={doDelete}>{t("تأكيد الحذف")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
