"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import { DEPARTMENTS, ROLE } from "@/lib/constants";
import { useLang } from "@/lib/i18n";

type AppUser = { id: string; name: string; role: string; department: string | null; phone: string | null; active: boolean; createdAt: string };

const emptyForm = { name: "", role: "VIEWER", department: "", phone: "", active: true };

export default function UsersSection() {
  const { toast } = useToast();
  const { t, tv, fmt } = useLang();
  const [list, setList] = useState<AppUser[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AppUser | null>(null);

  const load = useCallback(() => {
    api<AppUser[]>("/api/users").then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [t, toast]);
  useEffect(load, [load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true); };
  const openEdit = (u: AppUser) => {
    setEditing(u);
    setForm({ name: u.name, role: u.role, department: u.department ?? "", phone: u.phone ?? "", active: u.active });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) return toast({ title: t("تنبيه"), description: t("الاسم مطلوب"), variant: "destructive" });
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), department: form.department || null, phone: form.phone || null };
      if (editing) {
        await api(`/api/users/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast({ title: t("تم التعديل ✅") });
      } else {
        await api("/api/users", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: t("تمت إضافة المستخدم ✅") });
      }
      setDialogOpen(false);
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: AppUser, active: boolean) => {
    try {
      await api(`/api/users/${u.id}`, { method: "PUT", body: JSON.stringify({ active }) });
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  const doDelete = async () => {
    if (!deleting) return;
    try {
      await api(`/api/users/${deleting.id}`, { method: "DELETE" });
      toast({ title: t("تم الحذف 🗑️"), description: deleting.name });
      setDeleting(null);
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("المستخدمون والصلاحيات")}</h1>
          <p className="text-sm text-muted-foreground">{t("إدارة حسابات العاملين وأدوارهم في النظام.")}</p>
        </div>
        <Button size="sm" className="no-print gap-1.5" onClick={openAdd}><Plus className="size-4" /> {t("مستخدم جديد")}</Button>
      </div>

      <Card className="py-0 gap-0">
        <CardContent className="p-0">
          {!list ? (
            <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-11" />)}</div>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("الاسم")}</TableHead>
                    <TableHead>{t("الدور")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("القسم")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("الهاتف")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("تاريخ الإضافة")}</TableHead>
                    <TableHead>{t("نشط")}</TableHead>
                    <TableHead className="no-print">{t("إجراءات")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((u) => (
                    <TableRow key={u.id} className={cn(!u.active && "opacity-50")}>
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell><Badge variant="outline" className={ROLE[u.role]?.cls}>{tv(ROLE[u.role]?.label ?? u.role)}</Badge></TableCell>
                      <TableCell className="hidden md:table-cell text-sm">{u.department ? tv(u.department) : "—"}</TableCell>
                      <TableCell className="hidden lg:table-cell text-sm" dir="ltr">{u.phone ?? "—"}</TableCell>
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">{fmt.date(u.createdAt)}</TableCell>
                      <TableCell>
                        <Switch checked={u.active} onCheckedChange={(v) => toggleActive(u, v)} aria-label={t("تفعيل {0}", [u.name])} />
                      </TableCell>
                      <TableCell className="no-print">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(u)} aria-label={t("تعديل {0}", [u.name])}><Pencil className="size-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={() => setDeleting(u)} aria-label={t("حذف {0}", [u.name])}><Trash2 className="size-3.5" /></Button>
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

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-sm max-h-[90vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle>{editing ? t("تعديل: {0}", [editing.name]) : t("مستخدم جديد")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5"><Label>{t("الاسم الكامل *")}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("الدور")}</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">{tv("مدير النظام")}</SelectItem>
                    <SelectItem value="AGENT">{tv("أمين مخزن")}</SelectItem>
                    <SelectItem value="VIEWER">{tv("مستعرض")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("القسم")}</Label>
                <Select value={form.department || "none"} onValueChange={(v) => setForm({ ...form, department: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("بدون قسم")}</SelectItem>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{tv(d)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5"><Label>{t("الهاتف")}</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" /></div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              {t("حساب نشط")}
            </label>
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
            <AlertDialogTitle>{t("حذف المستخدم؟")}</AlertDialogTitle>
            <AlertDialogDescription>{t("سيتم حذف حساب «{0}» نهائياً.", [deleting?.name ?? ""])}</AlertDialogDescription>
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
