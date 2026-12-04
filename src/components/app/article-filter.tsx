"use client";

/**
 * خانتا تصفية اختيار المواد داخل نموذجَي الطلبات وأوامر الشراء:
 * قائمة اختيار الفئة + خانة بحث بالاسم أو الرمز — تُصفّيان قوائم
 * المواد في كل أسطر المواد دفعة واحدة.
 */
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLang } from "@/lib/i18n";

export type PickerMaterial = { id: string; code: string; name: string; category: string; quantity: number; unit: string };

/** تطبيع للبحث: lowercase + إزالة التشكيل الفرنسي é→e — مشترك بين فلاتر المواد والموردين */
export function normAcc(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** حالة التصفية المشتركة لكل أسطر المواد في النافذة */
export function useArticleFilter(materials: PickerMaterial[], selectedIds: string[]) {
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const categories = useMemo(
    () => [...new Set(materials.map((m) => m.category))].sort((a, b) => a.localeCompare(b, "fr")),
    [materials],
  );
  const selKey = selectedIds.join("|");
  const filtered = useMemo(() => {
    const query = q.trim();
    const nq = normAcc(query);
    const codeQ = query.toLowerCase();
    const base = materials.filter((m) => {
      if (cat !== "all" && m.category !== cat) return false;
      if (!nq) return true;
      return normAcc(m.name).includes(nq) || m.code.toLowerCase().includes(codeQ);
    });
    // إبقاء المواد المختارة ظاهرة ولو خرجت عن التصفية حتى لا تفقد قائمة الاختيار تسميتها
    const extra = selKey
      .split("|")
      .filter(Boolean)
      .filter((id) => !base.some((m) => m.id === id))
      .map((id) => materials.find((m) => m.id === id))
      .filter((m): m is PickerMaterial => !!m);
    return [...extra, ...base];
  }, [materials, cat, q, selKey]);
  return { cat, setCat, q, setQ, categories, filtered };
}

/** الشريط الظاهر: قائمة الفئات + خانة البحث مع زر مسح */
export function ArticleFilterBar(props: {
  cat: string;
  setCat: (v: string) => void;
  q: string;
  setQ: (v: string) => void;
  categories: string[];
}) {
  const { t } = useLang();
  const { cat, setCat, q, setQ, categories } = props;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Select value={cat} onValueChange={setCat}>
        <SelectTrigger className="h-9" aria-label={t("اختيار الفئة")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="all">{t("كل الفئات")}</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="relative">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="h-9 ps-8 pe-7"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("بحث عن مادة بالاسم أو الرمز…")}
          aria-label={t("بحث عن مادة")}
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={t("مسح البحث")}
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
