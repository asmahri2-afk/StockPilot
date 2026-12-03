/* Load the test file exactly like the API does (xlsx.load + arrayBuffer) */
import ExcelJS from "exceljs";
import { readFile } from "node:fs/promises";

const wb = new ExcelJS.Workbook();
const buf = await readFile("/tmp/exp/test-import.xlsx");
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
await wb.xlsx.load(ab);
const ws = wb.worksheets[0];
console.log("load() sheets:", wb.worksheets.map((w) => w.name), "rowCount:", ws.rowCount);
const row = ws.getRow(4);
const cells = [];
row.eachCell({ includeEmpty: false }, (cell, c) => cells.push(`${c}:${cell.value}`));
console.log("R4:", cells.join(" | "));
