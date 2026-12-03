#!/usr/bin/env python3
"""Analyze image anchors in Excel: row->media map + material names per row."""
import re, json, os, sqlite3
import xml.etree.ElementTree as ET

BASE = "/tmp/xlsx_extract"
NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "xdr": "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}

# --- workbook: find the sheet named STOCK ACTUEL ---
wb_tree = ET.parse(f"{BASE}/xl/workbook.xml")
sheets = []
for sh in wb_tree.getroot().findall("main:sheets/main:sheet", NS):
    sheets.append((sh.get("name"), sh.get("{%s}id" % NS["r"])))
print("sheets:", sheets)
wb_rels = ET.parse(f"{BASE}/xl/_rels/workbook.xml.rels").getroot()
rid2target = {rel.get("Id"): rel.get("Target") for rel in wb_rels.findall("rel:Relationship", NS)}
target = None
for name, rid in sheets:
    if "STOCK" in name.upper():
        target = rid2target[rid]
sheet_path = f"{BASE}/xl/" + target.lstrip("/").replace("xl/", "") if target else None
print("target sheet:", target, "->", sheet_path)

# --- shared strings ---
ss_root = ET.parse(f"{BASE}/xl/sharedStrings.xml").getroot()
shared = []
for si in ss_root.findall("main:si", NS):
    shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["main"])))
print("shared strings:", len(shared))

# --- rows: column B (name) and C (category) ---
tree = ET.parse(sheet_path)
row_names = {}
for row in tree.getroot().iter("{%s}row" % NS["main"]):
    rn = int(row.get("r"))
    cells = {}
    for c in row.findall("main:c", NS):
        ref = c.get("r")
        colL = re.match(r"([A-Z]+)", ref).group(1)
        t = c.get("t")
        v = c.find("main:v", NS)
        val = ""
        if t == "s" and v is not None:
            val = shared[int(v.text)]
        elif t == "inlineStr":
            is_el = c.find("main:is", NS)
            val = "".join(tt.text or "" for tt in is_el.iter("{%s}t" % NS["main"])) if is_el is not None else ""
        elif v is not None:
            val = v.text or ""
        cells[colL] = val
    row_names[rn] = (cells.get("B", ""), cells.get("C", ""))
print("rows parsed:", len(row_names))

# --- anchors ---
draw = ET.parse(f"{BASE}/xl/drawings/drawing1.xml").getroot()
rels_root = ET.parse(f"{BASE}/xl/drawings/_rels/drawing1.xml.rels").getroot()
rid2file = {rel.get("Id"): rel.get("Target").split("/")[-1] for rel in rels_root.findall("rel:Relationship", NS)}
anchors = []
for anc in draw:
    fr = anc.find("xdr:from", NS)
    if fr is None:
        continue
    row0 = int(fr.find("xdr:row", NS).text)
    col0 = int(fr.find("xdr:col", NS).text)
    pic = anc.find("xdr:pic", NS)
    if pic is None:
        continue
    blip = pic.find(".//a:blip", NS)
    rid = blip.get("{%s}embed" % NS["r"]) if blip is not None else None
    ext = anc.find("xdr:ext", NS)
    anchors.append({"row": row0, "col": col0, "rid": rid,
                    "media": rid2file.get(rid, "??"),
                    "cx": int(ext.get("cx")) if ext is not None else 0,
                    "cy": int(ext.get("cy")) if ext is not None else 0})
print("anchors:", len(anchors), "| rels:", len(rid2file))

print("\n=== FIRST 12 ANCHORS ===")
for a in sorted(anchors, key=lambda x: x["row"])[:12]:
    rn = a["row"] + 1
    nm = row_names.get(rn, ("", ""))[0]
    nm_prev = row_names.get(rn - 1, ("", ""))[0]
    print(f"row0={a['row']:>3} | sameRow: '{nm[:45]}' | prevRow: '{nm_prev[:45]}' | {a['media']} | {a['cx']}x{a['cy']}")

print("\n=== LAST 5 ANCHORS ===")
for a in sorted(anchors, key=lambda x: x["row"])[-5:]:
    rn = a["row"] + 1
    nm = row_names.get(rn, ("", ""))[0]
    nm_prev = row_names.get(rn - 1, ("", ""))[0]
    print(f"row0={a['row']:>3} | sameRow: '{nm[:45]}' | prevRow: '{nm_prev[:45]}'")

mat_rows = sorted(rn for rn, (nm, _) in row_names.items() if nm and rn >= 3)
if mat_rows:
    print(f"\nmaterial rows: {len(mat_rows)} | first: {mat_rows[0]} '{row_names[mat_rows[0]][0][:40]}' | last: {mat_rows[-1]} '{row_names[mat_rows[-1]][0][:40]}'")
else:
    print("\nNO material rows found!")
max_anchor = max(a["row"] for a in anchors) if anchors else -1
print(f"max anchor row0={max_anchor}")
r3 = [a for a in anchors if a["row"] == 3]
print(f"anchors at row0=3: {len(r3)}")
bad = [a for a in anchors if a["row"] + 1 not in mat_rows]
print(f"anchors outside material rows: {len(bad)} -> row0s: {[a['row'] for a in bad][:10]}")

os.makedirs("/tmp/render", exist_ok=True)
with open("/tmp/xlsx_extract/anchors_map.json", "w", encoding="utf-8") as f:
    json.dump({"anchors": anchors, "row_names": {str(k): v for k, v in row_names.items()}}, f, ensure_ascii=False, indent=1)
print("\nsaved: /tmp/xlsx_extract/anchors_map.json")

a4 = [a for a in anchors if a["row"] == 4]
if a4:
    src = f"{BASE}/xl/media/{a4[0]['media']}"
    dst = "/tmp/render/anchor_row4" + os.path.splitext(a4[0]["media"])[1]
    open(dst, "wb").write(open(src, "rb").read())
    print("anchor row4 media ->", dst)
con = sqlite3.connect("/home/z/my-project/db/custom.db")
data = con.execute("SELECT data FROM MaterialImage").fetchone()[0]
open("/tmp/render/db_adapteur.jpg", "wb").write(data)
print("db image -> /tmp/render/db_adapteur.jpg")
