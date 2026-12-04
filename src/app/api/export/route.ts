import { NextRequest } from "next/server";
import { buildModel, isExportType, modelTitle, periodFileName, type Lang, type Period } from "@/lib/export-model";
import { buildExcel, buildImportTemplate } from "@/lib/export-excel";
import { buildPdf } from "@/lib/export-pdf";

type Format = "xlsx" | "pdf" | "csv";

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(model: Awaited<ReturnType<typeof buildModel>>, lang: Lang): string {
  const vis = model.columns.map((c, i) => ({ c, i })).filter(({ c }) => !c.excelOnly);
  const headers = vis.map(({ c }) => (lang === "fr" ? c.fr : c.ar));
  const lines = [headers.map(csvEscape).join(";")];
  for (const r of model.rows) {
    lines.push(vis.map(({ i }) => csvEscape(r[i].v)).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n");
}

const disposition = (name: string) => `attachment; filename*=UTF-8''${encodeURIComponent(name)}`;

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const type = params.get("type") ?? "materials";
  const lang: Lang = params.get("lang") === "fr" ? "fr" : "ar";
  const format: Format = params.get("format") === "pdf" ? "pdf" : params.get("format") === "csv" ? "csv" : "xlsx";

  /* --------------------- import template (special type) --------------------- */
  if (type === "import-template") {
    if (format === "xlsx") {
      const buf = await buildImportTemplate(lang);
      const name = lang === "fr" ? "Modele_import_articles.xlsx" : "قالب_استيراد_المواد.xlsx";
      return new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": disposition(name),
        },
      });
    }
    return Response.json({ error: lang === "fr" ? "Format non pris en charge pour le modèle" : "صيغة غير مدعومة للقالب" }, { status: 400 });
  }

  if (!isExportType(type)) {
    return Response.json({ error: lang === "fr" ? "Type d'export inconnu" : "نوع تصدير غير معروف" }, { status: 400 });
  }

  const period: Period = {
    date: params.get("date") ?? undefined,
    month: params.get("month") ?? undefined,
    year: params.get("year") ?? undefined,
  };

  try {
    const model = await buildModel(type, lang, period);
    const baseName = lang === "fr" ? model.titleFr : model.titleAr;
    const suffix = periodFileName(period);
    const fileTitle = suffix ? `${baseName} ${suffix}` : baseName;

    if (format === "pdf") {
      const buf = await buildPdf(model, lang);
      return new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": disposition(`${fileTitle}.pdf`),
        },
      });
    }

    if (format === "csv") {
      return new Response(toCsv(model, lang), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": disposition(`${fileTitle}.csv`),
        },
      });
    }

    const buf = await buildExcel(model, lang);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": disposition(`${fileTitle}.xlsx`),
      },
    });
  } catch (err) {
    console.error("export failed:", err);
    return Response.json({ error: lang === "fr" ? "Échec de la génération du fichier" : "فشل توليد الملف" }, { status: 500 });
  }
}
