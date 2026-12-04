"use client";

import { FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";

/**
 * Unified download buttons (Excel + PDF) with a consistent colored style:
 * green for Excel, red for PDF. Used across all sections so every
 * downloadable file shares the same branding and formatting.
 * `extra` carries period params (date/month/year) for periodic reports.
 */
export default function ExportButtons({ type, label, mini, extra }: { type: string; label?: string; mini?: boolean; extra?: string }) {
  const { t, lang } = useLang();
  const qs = `type=${type}&lang=${lang}${extra ? `&${extra}` : ""}`;
  return (
    <span className="inline-flex gap-1.5">
      <a href={`/api/export?${qs}&format=xlsx`} download title={t("ملف Excel منسّق بألوان وقيود جاهز للطباعة")}>
        <Button variant="outline" size="sm" className="gap-1.5 border-green-600/40 text-green-700 hover:bg-green-50 hover:text-green-800">
          <FileSpreadsheet className="size-4" aria-hidden="true" /> {mini ? "Excel" : (label ?? t("تحميل Excel"))}
        </Button>
      </a>
      <a href={`/api/export?${qs}&format=pdf`} download title={t("تقرير PDF رسمي بترويسة وتوقيعات")}>
        <Button variant="outline" size="sm" className="gap-1.5 border-red-600/30 text-red-700 hover:bg-red-50 hover:text-red-800">
          <FileText className="size-4" aria-hidden="true" /> PDF
        </Button>
      </a>
    </span>
  );
}
