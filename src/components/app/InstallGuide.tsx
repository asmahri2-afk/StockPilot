"use client";

import { useState } from "react";
import {
  Smartphone, Share2, Plus, MonitorSmartphone, CheckCircle2, Square, Download,
  ExternalLink, Info, Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useLang } from "@/lib/i18n";
import type { Platform } from "./pwa";

type Props = {
  canPrompt: boolean;
  installed: boolean;
  standalone: boolean;
  platform: Platform;
  /** True when the app runs inside an embedded preview frame — shows the
   *  "open in a standalone tab" banner. Optional for compact embeds. */
  inIframe?: boolean;
  install: () => Promise<"accepted" | "dismissed" | "unavailable">;
  full?: boolean;
};

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
        {n}
      </span>
      <div className="space-y-0.5 text-sm">
        <div className="font-semibold">{title}</div>
        <div className="text-muted-foreground">{children}</div>
      </div>
    </li>
  );
}

export default function InstallGuide({ canPrompt, installed, standalone, platform, inIframe, install, full }: Props) {
  const { t } = useLang();
  const [state, setState] = useState<"idle" | "accepted" | "dismissed" | "unavailable">("idle");

  const doInstall = async () => {
    const r = await install();
    setState(r);
  };

  const iframeBox = inIframe && (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
      <div className="flex items-center gap-2 font-bold text-amber-900">
        <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
        {t("أنت تستعرض التطبيق داخل إطار معاينة مدمج")}
      </div>
      <p className="mt-1 leading-relaxed text-amber-800">
        {t("التثبيت لا يعمل داخل الإطار — هذا قيد في المتصفحات نفسها. افتح التطبيق في تبويب مستقل أولاً (زر «فتح في تبويب جديد» أدناه)، ثم من هذا التبويب الجديد طبّق خطوات التثبيت.")}
      </p>
      <Button size="sm" className="mt-3 gap-1.5" onClick={() => window.open(window.location.href, "_blank", "noopener,noreferrer")}>
        <ExternalLink className="size-4" aria-hidden="true" />
        {t("فتح في تبويب جديد")}
      </Button>
    </div>
  );

  const statusBox =
    installed || standalone ? (
      <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
        <CheckCircle2 className="size-5 shrink-0" />
        {t("التطبيق مثبَّت بالفعل على هذا الجهاز ✅ — يمكنك استعماله من الشاشة الرئيسية كسائر التطبيقات.")}
      </div>
    ) : state === "accepted" ? (
      <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
        <CheckCircle2 className="size-5 shrink-0" />
        {t("تم قبول التثبيت! أكمل التثبيت من نافذة النظام إن ظهرت، ثم ابحث عن أيقونة StockPilot في شاشتك الرئيسية.")}
      </div>
    ) : state === "dismissed" ? (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        {t("أُلغيت نافذة التثبيت. يمكنك المحاولة مجدداً في أي وقت من هذا الزر أو من قائمة المتصفح.")}
      </div>
    ) : state === "unavailable" && !inIframe ? (
      <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
        <div className="flex items-center gap-2 font-bold">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          {t("لم يتفاعل المتصفح مع زر التثبيت المباشر")}
        </div>
        <p className="mt-1 leading-relaxed text-sky-800">
          {t("التثبيت يبقى ممكناً يدوياً ببضع نقرات فقط: اتبع خطوات متصفحك أدناه (كروم/إيدج على الحاسوب، أو Safari على iPhone/Mac).")}
        </p>
      </div>
    ) : null;

  const installBtn = !standalone && !installed && (
    <div className="space-y-1.5">
      <Button size="lg" className="gap-2 w-full sm:w-auto" onClick={doInstall} disabled={state === "accepted"}>
        <Download className="size-5" />
        {t("تثبيت StockPilot على هذا الجهاز")}
      </Button>
      {state !== "accepted" && (
        <p className="text-xs text-muted-foreground">
          {canPrompt
            ? t("سيُفتح مربع حوار التثبيت الرسمي للمتصفح.")
            : inIframe
              ? t("ملاحظة: أنت داخل إطار معاينة — افتح التطبيق في تبويب مستقل أولاً (صندوق أصفر أعلاه).")
              : t("إن لم يظهر مربع حوار التثبيت بعد الضغط، استعمل الخطوات اليدوية حسب متصفحك أدناه.")}
        </p>
      )}
    </div>
  );

  const content = (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <img src="/icons/icon-192.png" alt={t("أيقونة StockPilot")} className="size-14 rounded-2xl shadow" />
        <div>
          <div className="text-lg font-bold">{t("تثبيت تطبيق StockPilot")}</div>
          <div className="text-sm text-muted-foreground">{t("يعمل كتطبيق مستقل على الهاتف والحاسوب — دون متجر التطبيقات.")}</div>
        </div>
      </div>

      {iframeBox}
      {statusBox}
      {installBtn}

      <div className="grid gap-4 md:grid-cols-3">
        {/* Android */}
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center gap-2 font-bold text-sm">
            <Smartphone className="size-4 text-primary" /> {t("هواتف Android")}
          </div>
          <ol className="space-y-2.5">
            <Step n={1} title={t("افتح الرابط في كروم")}>
              {t("تظهر أيقونة")} <Square className="inline size-3" /> {t("أو زر «تثبيت التطبيق» أعلى الصفحة.")}
            </Step>
            <Step n={2} title={t("اضغط «تثبيت»")}>
              {t("إما من الزر الأخضر أعلى الصفحة، أو من قائمة ⋮ ثم «تثبيت التطبيق / إضافة إلى الشاشة الرئيسية».")}
            </Step>
            <Step n={3} title={t("تظهر الأيقونة")}>
              {t("تظهر أيقونة StockPilot الخضراء في الشاشة الرئيسية مثل باقي التطبيقات، وتفتح بنافذة مستقلة ودون شريط المتصفح.")}
            </Step>
          </ol>
        </div>

        {/* iOS */}
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center gap-2 font-bold text-sm">
            <Share2 className="size-4 text-primary" /> iPhone / iPad (Safari)
          </div>
          <ol className="space-y-2.5">
            <Step n={1} title={t("افتح الرابط في Safari")}>
              {t("مهم: يجب استعمال متصفح Safari لهذه الخطوة.")}
            </Step>
            <Step n={2} title={t("اضغط زر المشاركة")}>
              {t("أيقونة")} <Share2 className="inline size-3.5" /> {t("أسفل الشاشة (أو أعلاها على iPad).")}
            </Step>
            <Step n={3} title={t("«إضافة إلى الشاشة الرئيسية»")}>
              {t("مرّر للأسفل واختر")} <Plus className="inline size-3.5" /> {t("«إضافة إلى الشاشة الرئيسية» ثم «إضافة».")}
            </Step>
          </ol>
        </div>

        {/* Desktop */}
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center gap-2 font-bold text-sm">
            <MonitorSmartphone className="size-4 text-primary" /> {t("الحاسوب (Windows / Mac / Linux)")}
          </div>
          <ol className="space-y-2.5">
            <Step n={1} title={t("افتح الرابط في كروم أو إيدج")}>
              {t("مهم: في تبويب مستقل — وليس داخل إطار معاينة مدمج.")}
            </Step>
            <Step n={2} title={t("اضغط أيقونة التثبيت")}>
              {t("أيقونة")} <Download className="inline size-3.5" /> {t("تظهر في شريط العنوان — أو من القائمة ⋮ ثم «تثبيت StockPilot» (كروم) أو «تطبيقات ← تثبيت هذا الموقع كتطبيق» (إيدج).")}
            </Step>
            <Step n={3} title={t("أكّد بـ«تثبيت»")}>
              {t("يظهر StockPilot في قائمة ابدأ / Launchpad ويفتح بنافذته الخاصة مع أيقونته في شريط المهام.")}
            </Step>
          </ol>
          <div className="mt-3 rounded-lg bg-secondary/60 p-2.5 text-xs leading-relaxed text-muted-foreground">
            {t("Safari على Mac: بدل الخطوات أعلاه استعمل قائمة «ملف ← إضافة إلى Dock». أما فايرفوكس فلا يدعم تثبيت التطبيقات — استعمل كروم أو إيدج.")}
          </div>
        </div>
      </div>

      {/* Troubleshooting */}
      <div className="rounded-xl border border-primary/20 bg-secondary/50 p-4 text-sm">
        <div className="mb-1.5 flex items-center gap-2 font-bold">
          <Wrench className="size-4 text-primary" aria-hidden="true" />
          {t("لم تظهر أيقونة التثبيت في شريط العنوان؟ — تحقق من التالي")}
        </div>
        <ul className="list-disc ps-5 space-y-1 text-muted-foreground">
          <li>{t("افتح الرابط في تبويب مستقل بالمتصفح نفسه — التثبيت مستحيل داخل إطار معاينة مدمج (مثل لوحة المعاينة هنا).")}</li>
          <li>{t("استعمل كروم أو إيدج على الحاسوب — هما المتصفحان المدعومان للتثبيت على Windows / Mac / Linux.")}</li>
          <li>{t("تأكد أن الرابط يبدأ بـ https 🔒 وأن اتصالك بالشبكة يعمل.")}</li>
          <li>{t("أعد تحميل الصفحة (F5) وانتظر بضع ثوانٍ حتى يجهز المتصفح، ثم ابحث عن الأيقونة في شريط العنوان من جديد.")}</li>
          <li>{t("إن كنت مثبّتاً التطبيق سابقاً على هذا الحاسوب فسيفتح مباشرة من قائمة ابدأ / Launchpad دون إعادة تثبيت.")}</li>
        </ul>
      </div>

      <div className="rounded-xl border border-primary/20 bg-secondary/50 p-4 text-sm">
        <div className="font-bold mb-1.5">{t("ماذا يعني تثبيت التطبيق؟")}</div>
        <ul className="list-disc ps-5 space-y-1 text-muted-foreground">
          <li>{t("وصول فوري بأيقونة واحدة من الشاشة الرئيسية أو سطح المكتب — دون كتابة الرابط كل مرة.")}</li>
          <li>{t("نافذة مستقلة دون شريط عنوان، بواجهة مكيفة مع شاشة الهاتف.")}</li>
          <li>{t("العمل دون اتصال (وضع محدود): تُعرض آخر الصفحات المخزنة عند انقطاع الشبكة.")}</li>
          <li>{t("اختصارات سريعة بالضغط المطوّل على الأيقونة: النواقص، المساعد الذكي، طلب جديد.")}</li>
        </ul>
      </div>

      {full && (
        <p className="text-xs text-muted-foreground text-center">
          {t("الجهاز الحالي: {0}", [platform === "ios" ? "iPhone/iPad" : platform === "android" ? t("هاتف Android") : platform === "desktop" ? t("حاسوب") : t("غير محدد")])}
          {" — "}
          {canPrompt
            ? t("التثبيت المباشر متاح ✅")
            : inIframe
              ? t("أنت داخل إطار معاينة — افتح التطبيق في تبويب مستقل أولاً ⚠️")
              : t("اتبع الخطوات اليدوية أعلاه")}
        </p>
      )}
    </div>
  );

  if (!full) {
    return (
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5">
            <Smartphone className="size-4" />
            {t("كيف أثبّت التطبيق؟")}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto scroll-thin">
          <DialogHeader>
            <DialogTitle className="sr-only">{t("تثبيت التطبيق")}</DialogTitle>
            <DialogDescription className="sr-only">{t("خطوات تثبيت StockPilot على الهاتف والحاسوب")}</DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  return <section aria-label={t("تثبيت التطبيق")}>{content}</section>;
}
