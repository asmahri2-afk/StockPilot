import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "playwright-core";
import { TableModel, totalsLabel, Lang } from "./export-model";

/**
 * Official-looking PDF generator (Chromium print engine via playwright-core).
 * Layout mirrors the school's official report template (PS1-Pr05-F32):
 * official AL AMINE school logo + entity header, green title band, info strip
 * "prepared by GOUGLOU LAHCEN", colored KPI cards (periodic reports), colored
 * table with status pills and totals, page footer with numbering.
 */

type GlobalWithBrowser = typeof globalThis & { __stockPilotBrowser?: Browser | null };

const TONE_BG: Record<string, string> = {
  green: "#dcfce7",
  amber: "#fef3c7",
  red: "#fee2e2",
  blue: "#e0f2fe",
  gray: "#f1f5f9",
};
const TONE_FG: Record<string, string> = {
  green: "#166534",
  amber: "#92400e",
  red: "#991b1b",
  blue: "#075985",
  gray: "#475569",
};

async function fileDataUri(rel: string): Promise<string> {
  const buf = await readFile(path.join(process.cwd(), rel));
  return `data:image/png;base64,${buf.toString("base64")}`;
}

/** official AL AMINE school logo (from the administration letterhead) */
function schoolLogoDataUri(): Promise<string> {
  return fileDataUri(path.join("public", "branding", "al-amine-logo.png"));
}

/** StockPilot application icon */
function appLogoDataUri(): Promise<string> {
  return fileDataUri(path.join("public", "icons", "icon-512.png"));
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function fmtMoney(n: number): string {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtNum(n: number): string {
  return n.toLocaleString("fr-FR");
}

export function buildReportHtml(model: TableModel, lang: Lang): string {
  const fr = lang === "fr";
  const rtl = !fr;
  const org = fr ? "Complexe Éducatif Al Amine" : "المركب التربوي الأمين";
  const orgSub = fr
    ? "Organisation documentaire de l’établissement d’enseignement et de formation"
    : "تنظيم الوثائق الخاصة بالمنشأة التعليمية والتكوينية";
  const appLine = fr
    ? "Système intelligent de gestion des stocks — StockPilot"
    : "النظام الذكي لتدبير مخزون المركب التربوي الأمين — StockPilot";
  const title = fr ? model.titleFr : model.titleAr;
  const now = new Date();
  const dateStr = now.toLocaleDateString(fr ? "fr-FR" : "fr-MA");
  const timeStr = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const prepared = fr ? "Préparé par" : "إعداد";
  const dateLabel = fr ? "Date du rapport" : "تاريخ التقرير";
  /* official document reference (administration template PS1-Pr05-F32) */
  const docRef = "PS1-Pr05-F32";
  const refLabel = fr ? "Réf." : "المرجع";
  const verLabel = fr ? "Édition" : "الإصدار";
  const verValue = "1";
  const releaseLabel = fr ? "Date d’édition" : "تاريخ الإصدار";
  const releaseValue = "01/07/2025";
  const countLabel = fr ? "Enregistrements" : "عدد السجلات";
  const confidential = fr ? "Confidentiel — usage administratif" : "سري — للاستعمال الإداري";

  /* ribbon: clean report title + period date (from the title suffix " — x") */
  const PERIODIC = ["report-daily", "report-monthly", "report-yearly"];
  const [baseTitle, periodInTitle] = title.split(" — ");
  const domain = PERIODIC.includes(model.key) ? (fr ? " de gestion des ressources" : " لإدارة الموارد") : "";
  const ribbonTitle = `${baseTitle}${domain}`;
  const flagDate = periodInTitle ?? dateStr;

  // الأعمدة الظاهرة في PDF — تُستبعد أعمدة Excel فقط (مثل عمود الصورة)
  const visCols = model.columns
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => !c.excelOnly);

  const headCells = visCols
    .map(({ c }) => `<th style="width:${c.w * 1.6}px">${esc(fr ? c.fr : c.ar)}</th>`)
    .join("");

  const bodyRows = model.rows
    .map((r, ri) => {
      const zebra = ri % 2 === 1 ? ' style="background:#f0fdf4"' : "";
      const tds = visCols
        .map(({ i: ci }) => {
          const cell = r[ci];
          const type = model.columns[ci].type;
          let text: string;
          if (type === "money") text = fmtMoney(Number(cell.v));
          else if (type === "num") text = fmtNum(Number(cell.v));
          else if (type === "pct") text = `${Number(cell.v).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
          else text = String(cell.v);
          const cls = type === "money" || type === "num" || type === "pct" ? "td-num" : "";
          if (cell.tone) {
            return `<td class="${cls}"><span class="pill" style="background:${TONE_BG[cell.tone]};color:${TONE_FG[cell.tone]}">${esc(text)}</span></td>`;
          }
          return `<td class="${cls}"${zebra ? "" : ""}>${esc(text)}</td>`;
        })
        .join("");
      return `<tr${zebra}>${tds}</tr>`;
    })
    .join("");

  const totalsRow =
    model.sumCols && model.sumCols.length > 0
      ? (() => {
          const sums = new Map<number, number>();
          for (const col of model.sumCols) {
            sums.set(col, model.rows.reduce((s, r) => s + Number(r[col].v || 0), 0));
          }
          const tds = visCols
            .map(({ i: ci }, vi) => {
              if (vi === 0) return `<td class="td-total">${esc(totalsLabel(lang))}</td>`;
              if (sums.has(ci)) {
                const v = sums.get(ci)!;
                const type = model.columns[ci].type;
                const txt = type === "money" ? fmtMoney(v) : fmtNum(v);
                return `<td class="td-num td-total">${txt}</td>`;
              }
              if (model.totalPctCol === ci) {
                const alloc = model.sumCols![0];
                const cons = model.sumCols![1];
                const pct = sums.get(alloc) ? (sums.get(cons)! / sums.get(alloc)!) * 100 : 0;
                return `<td class="td-num td-total">${pct.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</td>`;
              }
              return `<td></td>`;
            })
            .join("");
          return `<tr class="tr-total">${tds}</tr>`;
        })()
      : "";

  const emptyState =
    model.rows.length === 0
      ? `<tr><td colspan="${visCols.length}" style="text-align:center;padding:32px;color:#94a3b8">${fr ? "Aucune donnée" : "لا توجد بيانات"}</td></tr>`
      : "";

  const kpiCards =
    model.kpis && model.kpis.length > 0
      ? `<div class="kpis">${model.kpis
          .map(
            (k) =>
              `<div class="kpi" style="background:${TONE_BG[k.tone]};border-color:${TONE_FG[k.tone]}33"><div class="kpi-label" style="color:${TONE_FG[k.tone]}">${esc(fr ? k.fr : k.ar)}</div><div class="kpi-value" style="color:${TONE_FG[k.tone]}">${esc(k.value)}</div></div>`,
          )
          .join("")}</div>`
      : "";

  return `<!DOCTYPE html>
<html lang="${fr ? "fr" : "ar"}" dir="${rtl ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    font-family: "Cairo", "DejaVu Sans", sans-serif;
    font-size: 10.5px;
    color: #1f2937;
  }
  .sheet { padding: 4px 2px; }

  /* -------- official letterhead (template PS1-Pr05-F32) -------- */
  table.lh { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .lh td { border: 1.4px solid #16a34a; vertical-align: middle; background: #ffffff; padding: 6px 10px; }
  .lh-logo-cell { width: 80px; text-align: center; padding: 4px 6px !important; }
  .lh-logo-img { width: 64px; height: auto; }
  .lh-center { text-align: center; padding: 5px 8px !important; }
  .lh-org { font-size: 15.5px; font-weight: 800; color: #15803d; line-height: 1.4; }
  .lh-min { font-size: 9.3px; font-weight: 700; color: #b91c1c; margin-top: 1px; }
  .lh-app { font-size: 8.8px; color: #4b5563; margin-top: 2px; display: flex; align-items: center; justify-content: center; gap: 4px; }
  .lh-app-ico { width: 13px; height: 13px; border-radius: 3px; box-shadow: 0 0 0 1px #e2e8f0; }
  .lh-meta-cell { width: 205px; padding: 5px 10px !important; }
  .lh-meta { font-size: 8.8px; color: #1f2937; line-height: 1.85; }
  .lh-meta .row { display: flex; justify-content: space-between; gap: 10px; }
  .lh-meta b { color: #111827; }

  /* -------- official ribbon (yellow date flag + report title) -------- */
  .ribbon { text-align: center; margin: 2px 0 8px; }
  .r-flag {
    display: inline-block; background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
    color: #0f2b46; font-weight: 800; font-size: 11.5px; letter-spacing: .4px;
    padding: 2px 36px; border-radius: 3px; box-shadow: 0 1px 3px rgba(15,43,70,.35);
  }
  .r-title {
    margin-top: 1px; display: inline-block; font-size: 16.5px; font-weight: 800;
    color: #0f2b46; padding: 0 28px 3px; border-bottom: 2.6px solid #f59e0b;
  }

  /* -------- info strip -------- */
  .strip {
    display: flex; flex-wrap: wrap; gap: 8px; justify-content: ${rtl ? "flex-start" : "flex-start"};
    margin-bottom: 10px;
  }
  .chip {
    background: #dcfce7; color: #14532d; border: 1px solid #86efac; border-radius: 999px;
    font-size: 9.5px; font-weight: 700; padding: 3px 12px;
  }
  .chip.author { background: #14532d; color: #ffffff; border-color: #14532d; }

  /* -------- KPI cards (periodic reports) -------- */
  .kpis { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 10px; }
  .kpi {
    flex: 1 1 0; min-width: 110px; border: 1.2px solid; border-radius: 9px;
    padding: 7px 10px; text-align: center;
  }
  .kpi-label { font-size: 8.6px; font-weight: 700; opacity: .85; margin-bottom: 2px; }
  .kpi-value { font-size: 12.5px; font-weight: 800; }

  /* -------- table -------- */
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead th {
    background: #16a34a; color: #ffffff; font-weight: 800; font-size: 10px;
    padding: 7px 6px; border: 1px solid #86efac; text-align: center;
  }
  tbody td {
    border: 1px solid #d7e5dc; padding: 5px 7px; font-size: 9.6px;
    vertical-align: middle; word-wrap: break-word;
  }
  .td-num { text-align: center; font-variant-numeric: tabular-nums; }
  tbody tr:nth-child(even) { background: #f0fdf4; }
  .pill {
    display: inline-block; border-radius: 999px; padding: 1.5px 10px;
    font-size: 9px; font-weight: 800; white-space: nowrap;
  }
  .tr-total td {
    background: #bbf7d0 !important; color: #14532d; font-weight: 800; font-size: 10.2px;
    border-top: 2.4px double #14532d;
  }

  /* -------- signature / footer -------- */
  .sig { display: flex; justify-content: space-between; margin-top: 26px; gap: 16px; }
  .sig-box { text-align: center; font-size: 9.5px; color: #374151; min-width: 180px; }
  .sig-box .cap { font-weight: 800; color: #14532d; margin-bottom: 34px; }
  .sig-box .who { font-size: 9px; color: #6b7280; }
  .foot {
    margin-top: 18px; padding-top: 6px; border-top: 1.2px solid #86efac;
    display: flex; justify-content: space-between; font-size: 8.6px; color: #6b7280;
  }
  .foot b { color: #166534; }
</style>
</head>
<body>
<div class="sheet">
  <table class="lh">
    <tr>
      <td class="lh-logo-cell"><img class="lh-logo-img" src="__SCHOOL_LOGO__" alt="Al Amine" /></td>
      <td class="lh-center">
        <div class="lh-org">${esc(org)}</div>
        <div class="lh-min">${esc(orgSub)}</div>
        <div class="lh-app"><img class="lh-app-ico" src="__APP_LOGO__" alt="StockPilot" />${esc(appLine)}</div>
      </td>
      <td class="lh-meta-cell">
        <div class="lh-meta">
          <div class="row"><span>${esc(refLabel)}:</span><b>${esc(docRef)}</b></div>
          <div class="row"><span>${esc(verLabel)}:</span><b>${esc(verValue)}</b></div>
          <div class="row"><span>${esc(releaseLabel)}:</span><b>${esc(releaseValue)}</b></div>
          <div class="row"><span>${esc(dateLabel)}:</span><b>${esc(dateStr)} — ${esc(timeStr)}</b></div>
          <div class="row"><span>${esc(prepared)}:</span><b>GOUGLOU LAHCEN</b></div>
        </div>
      </td>
    </tr>
  </table>

  <div class="ribbon">
    <span class="r-flag">${esc(flagDate)}</span>
    <div class="r-title">${esc(ribbonTitle)}</div>
  </div>

  <div class="strip">
    <span class="chip">${esc(dateLabel)}: ${esc(dateStr)}</span>
    <span class="chip">${esc(countLabel)}: ${esc(fmtNum(model.rows.length))}</span>
    <span class="chip author">StockPilot • GOUGLOU LAHCEN</span>
  </div>

  ${kpiCards}

  <table>
    <thead><tr>${headCells}</tr></thead>
    <tbody>
      ${bodyRows}
      ${totalsRow}
      ${emptyState}
    </tbody>
  </table>

  <div class="sig">
    <div class="sig-box"><div class="cap">${fr ? "Le magasinier" : "أمين المخزن"}</div><div class="who">GOUGLOU LAHCEN</div></div>
    <div class="sig-box"><div class="cap">${fr ? "Le Directeur" : "مدير المركب"}</div><div class="who">—</div></div>
  </div>

  <div class="foot">
    <span>${esc(confidential)}</span>
    <span><b>StockPilot v2.0</b> • ${esc(dateStr)} • GOUGLOU LAHCEN</span>
  </div>
</div>
</body>
</html>`;
}

async function getBrowser(): Promise<Browser> {
  const g = globalThis as GlobalWithBrowser;
  if (g.__stockPilotBrowser && g.__stockPilotBrowser.isConnected()) return g.__stockPilotBrowser;
  const { chromium } = await import("playwright-core");
  const executablePath = process.env.CHROMIUM_PATH || "/home/z/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome";
  const browser = await chromium.launch({
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
  });
  g.__stockPilotBrowser = browser;
  return browser;
}

export async function buildPdf(model: TableModel, lang: Lang): Promise<Buffer> {
  const html = buildReportHtml(model, lang)
    .replace("__SCHOOL_LOGO__", await schoolLogoDataUri())
    .replace("__APP_LOGO__", await appLogoDataUri());
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    const footer = `<div style="width:100%;font-family:Cairo,DejaVu Sans,sans-serif;font-size:8px;color:#6b7280;padding:0 24px;display:flex;justify-content:space-between;direction:${lang === "ar" ? "rtl" : "ltr"}">
      <span>المركب التربوي الأمين — العيون • Complexe Éducatif Al Amine</span>
      <span style="font-weight:700">StockPilot • GOUGLOU LAHCEN</span>
      <span>${lang === "ar" ? "صفحة" : "Page"} <span class="pageNumber"></span> / <span class="totalPages"></span></span>
    </div>`;
    const buf = await page.pdf({
      format: "A4",
      landscape: model.orientation === "landscape",
      printBackground: true,
      margin: { top: "10mm", bottom: "16mm", left: "9mm", right: "9mm" },
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: footer,
    });
    return Buffer.from(buf);
  } finally {
    await page.close();
  }
}
