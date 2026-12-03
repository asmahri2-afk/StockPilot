/* Verify generated StockPilot xlsx files: branding, KPI strip, header row, columns */
import ExcelJS from "exceljs";

async function inspect(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  console.log(`\n=== ${file} ===`);
  console.log("sheet:", ws.name, "| rows:", ws.rowCount, "| cols:", ws.columnCount);
  for (let r = 1; r <= Math.min(ws.rowCount, 7); r++) {
    const row = ws.getRow(r);
    const vals = [];
    row.eachCell({ includeEmpty: false }, (c, n) => {
      if (n <= 6) vals.push(String(c.value ?? "").replace(/\n/g, " ⏎ ").slice(0, 55));
    });
    console.log(`  R${r}:`, vals.join(" | "));
  }
  console.log("  creator:", wb.creator);
}

for (const f of process.argv.slice(2)) {
  try {
    await inspect(f);
  } catch (e) {
    console.error(f, "ERROR:", e.message);
  }
}
