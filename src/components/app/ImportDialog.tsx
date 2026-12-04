"use client";

import { useRef, useState } from "react";
import { Download, FileUp, CheckCircle2, RefreshCw, AlertTriangle, XCircle, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useLang } from "@/lib/i18n";

/**
 * Excel import dialog for materials — downloads a styled template, uploads
 * the filled .xlsx and shows a colored summary (created / updated / skipped
 * / errors) consistent with the StockPilot export design.
 */

type ImportResult = {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
  file: string;
};

export default function ImportDialog({ open, onOpenChange, onImported }: { open: boolean; onOpenChange: (o: boolean) => void; onImported?: () => void }) {
  const { t, lang } = useLang();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState("");

  const upload = async (file: File) => {
    setBusy(true);
    setResult(null);
    setFileName(file.name);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/import?lang=${lang}`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || t("حدث خطأ غير متوقع"));
      setResult(data as ImportResult);
      toast({
        title: t("تم الاستيراد بنجاح ✅"),
        description: t("أُنشئت {0} وحُدّثت {1}", [String(data.created), String(data.updated)]),
      });
      onImported?.();
      window.dispatchEvent(new Event("stats-updated"));
    } catch (e) {
      toast({ title: t("خطأ"), description: e instanceof Error ? e.message : t("حدث خطأ غير متوقع"), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="size-5 text-green-600" /> {t("استيراد المواد من Excel")}
          </DialogTitle>
          <DialogDescription>{t("استورد أو حدّث المواد دفعة واحدة من ملف Excel — المواد الموجودة تُحدَّث والجديدة تُضاف تلقائياً.")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* template download */}
          <a
            href={`/api/export?type=import-template&format=xlsx&lang=${lang}`}
            download
            className="flex items-center justify-between gap-2 rounded-xl border border-green-600/30 bg-green-50 px-3 py-2.5 text-sm font-medium text-green-800 transition hover:bg-green-100"
          >
            <span className="flex items-center gap-2">
              <Download className="size-4" /> {t("تحميل قالب الاستيراد")}
            </span>
            <span className="text-[10px] font-bold text-green-600">.xlsx</span>
          </a>

          {/* file picker */}
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xlsm"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-green-600/40 bg-green-50/50 px-4 py-6 text-center transition hover:bg-green-50 disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="size-6 animate-spin text-green-600" />
                <span className="text-sm font-medium">{t("جارٍ الاستيراد…")}</span>
              </>
            ) : (
              <>
                <FileUp className="size-6 text-green-600" />
                <span className="text-sm font-medium">{t("اختر ملف Excel (.xlsx)")}</span>
                <span className="text-[11px] text-muted-foreground">{t("الأعمدة: الرمز، الاسم، الفئة، الوحدة، الكمية، الحد الأدنى، الثمن، الموقع، المورد")}</span>
              </>
            )}
          </button>

          {/* colored result summary */}
          {result && (
            <div className="space-y-2 rounded-xl border bg-card p-3">
              <div className="text-xs font-bold text-muted-foreground" dir={lang === "ar" ? "rtl" : "ltr"}>
                {t("ملف")}: {result.file}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-green-100 px-2 py-2">
                  <div className="text-lg font-extrabold text-green-700">{result.created}</div>
                  <div className="text-[10px] font-bold text-green-800">{t("أُنشئت")}</div>
                </div>
                <div className="rounded-lg bg-blue-100 px-2 py-2">
                  <div className="text-lg font-extrabold text-blue-700">{result.updated}</div>
                  <div className="text-[10px] font-bold text-blue-800">{t("حُدّثت")}</div>
                </div>
                <div className="rounded-lg bg-amber-100 px-2 py-2">
                  <div className="text-lg font-extrabold text-amber-700">{result.skipped}</div>
                  <div className="text-[10px] font-bold text-amber-800">{t("تم تجاهلها")}</div>
                </div>
              </div>
              {result.errors.length > 0 && (
                <div className="space-y-1 rounded-lg bg-red-50 p-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-red-700">
                    <AlertTriangle className="size-3.5" /> {t("أسطر بها مشاكل:")}
                  </div>
                  {result.errors.slice(0, 6).map((e, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-[11px] text-red-600">
                      <XCircle className="size-3 shrink-0" /> {t("سطر {0}", [String(e.row)])} — {e.message}
                    </div>
                  ))}
                  {result.errors.length > 6 && <div className="text-[11px] font-bold text-red-500">+{result.errors.length - 6} …</div>}
                </div>
              )}
              <div className="flex items-center gap-1.5 pt-1 text-[11px] text-green-700">
                <CheckCircle2 className="size-3.5" /> {t("سُجّلت العملية في سجل التدقيق")}
              </div>
            </div>
          )}

          {fileName && !result && !busy && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <RefreshCw className="size-3.5" /> {fileName}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
