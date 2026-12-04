"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import ExportButtons from "./ExportButtons";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n";

type Log = { id: string; action: string; entity: string; entityId: string | null; details: string | null; userName: string; createdAt: string };

const ACTION_CLS: Record<string, string> = {
  "إنشاء": "bg-green-100 text-green-800 border-green-200",
  "تعديل": "bg-amber-100 text-amber-800 border-amber-200",
  "تحديث": "bg-teal-100 text-teal-800 border-teal-200",
  "حذف": "bg-red-100 text-red-700 border-red-200",
  "إدخال": "bg-green-100 text-green-800 border-green-200",
  "إخراج": "bg-red-100 text-red-700 border-red-200",
};

export default function AuditSection() {
  const { toast } = useToast();
  const { t, tv, fmt } = useLang();
  const [list, setList] = useState<Log[] | null>(null);

  const load = useCallback(() => {
    api<Log[]>("/api/audit?limit=200").then(setList).catch((e) => toast({ title: t("خطأ"), description: e.message, variant: "destructive" }));
  }, [t, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const clearAll = async () => {
    try {
      await api("/api/audit", { method: "DELETE" });
      toast({ title: t("تم تفريغ السجل 🗑️") });
      load();
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("سجل التدقيق")}</h1>
          <p className="text-sm text-muted-foreground">{t("كل الإجراءات تُسجَّل تلقائياً: من فعل ماذا ومتى.")}</p>
        </div>
        <div className="no-print flex gap-2">
          <ExportButtons type="audit" />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive border-destructive/30">
                <Trash2 className="size-4" /> {t("تفريغ السجل")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent aria-describedby={undefined}>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("تفريغ سجل التدقيق؟")}</AlertDialogTitle>
                <AlertDialogDescription>{t("سيتم حذف جميع السجلات نهائياً. هذا الإجراء لا يمكن التراجع عنه.")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("إلغاء")}</AlertDialogCancel>
                <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={clearAll}>{t("تأكيد التفريغ")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <Card className="py-0 gap-0">
        <CardContent className="p-0">
          {!list ? (
            <div className="p-4 space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("السجل فارغ")}</p>
          ) : (
            <div className="max-h-[65vh] overflow-y-auto scroll-thin">
              <Table>
                <TableHeader className="sticky top-0 bg-card">
                  <TableRow>
                    <TableHead>{t("التاريخ والوقت")}</TableHead>
                    <TableHead>{t("الإجراء")}</TableHead>
                    <TableHead>{t("الكيان")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("التفاصيل")}</TableHead>
                    <TableHead>{t("المستخدم")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmt.dateTime(l.createdAt)}</TableCell>
                      <TableCell><Badge variant="outline" className={ACTION_CLS[l.action] ?? ""}>{tv(l.action)}</Badge></TableCell>
                      <TableCell className="text-sm">
                        {tv(l.entity)}
                        {l.entityId && <span className="ms-1 font-mono text-[10px] text-muted-foreground">{l.entityId}</span>}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground max-w-80 truncate">{l.details ?? "—"}</TableCell>
                      <TableCell className="text-sm">{l.userName}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
