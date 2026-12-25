#!/usr/bin/env python3
"""
TSBR Zero-Dependency Office Document (.docx, .xlsx, .pptx) to Structured Markdown Converter.
Uses Python 3 standard library only (zipfile + xml.etree.ElementTree).
"""

import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path


def _text(el):
    return "".join(el.itertext()).strip()


def docx_to_markdown(fp: Path) -> str:
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    out = [f"# {fp.stem}", ""]
    with zipfile.ZipFile(fp) as zf:
        root = ET.fromstring(zf.read("word/document.xml"))
        body = root.find("w:body", ns)
        if body is None:
            return ""
        for child in body:
            tag = child.tag.split("}")[-1]
            if tag == "p":
                txt = _text(child)
                if not txt:
                    continue
                pstyle = child.find("./w:pPr/w:pStyle", ns)
                sname = (pstyle.attrib.get(f"{{{ns['w']}}}val", "") if pstyle is not None else "").lower()
                if "heading1" in sname or sname == "title":
                    out.append(f"## {txt}")
                elif "heading2" in sname:
                    out.append(f"### {txt}")
                else:
                    out.append(txt)
            elif tag == "tbl":
                rows = []
                for tr in child.findall("w:tr", ns):
                    cells = [_text(tc).replace("\n", " ").replace("|", "\\|") for tc in tr.findall("w:tc", ns)]
                    if any(cells):
                        rows.append(cells)
                if rows:
                    width = max(len(r) for r in rows)
                    padded = [r + [""] * (width - len(r)) for r in rows]
                    out.append("")
                    out.append("| " + " | ".join(padded[0]) + " |")
                    out.append("|" + "|".join(["---"] * width) + "|")
                    for r in padded[1:]:
                        out.append("| " + " | ".join(r) + " |")
                    out.append("")
    return "\n".join(out).strip()


def xlsx_to_markdown(fp: Path) -> str:
    ns = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    out = [f"# {fp.stem}", ""]
    with zipfile.ZipFile(fp) as zf:
        shared = []
        if "xl/sharedStrings.xml" in zf.namelist():
            sroot = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in sroot.findall("x:si", ns):
                shared.append(_text(si))
        sheet_names = sorted(n for n in zf.namelist() if n.startswith("xl/worksheets/sheet") and n.endswith(".xml"))
        for idx, sfile in enumerate(sheet_names, 1):
            root = ET.fromstring(zf.read(sfile))
            rows = []
            for row in root.findall(".//x:sheetData/x:row", ns):
                vals = []
                for c in row.findall("x:c", ns):
                    t = c.attrib.get("t", "")
                    v_el = c.find("x:v", ns)
                    is_el = c.find("x:is", ns)
                    if t == "s" and v_el is not None and v_el.text and v_el.text.isdigit():
                        val = shared[int(v_el.text)] if int(v_el.text) < len(shared) else ""
                    elif is_el is not None:
                        val = _text(is_el)
                    elif v_el is not None and v_el.text:
                        val = v_el.text
                    else:
                        val = ""
                    vals.append(val.replace("\n", " ").replace("|", "\\|").strip())
                if any(vals):
                    rows.append(vals)
            if rows:
                width = max(len(r) for r in rows)
                padded = [r + [""] * (width - len(r)) for r in rows]
                out.append(f"## Sheet {idx}")
                out.append("| " + " | ".join(padded[0]) + " |")
                out.append("|" + "|".join(["---"] * width) + "|")
                for r in padded[1:]:
                    out.append("| " + " | ".join(r) + " |")
                out.append("")
    return "\n".join(out).strip()


def pptx_to_markdown(fp: Path) -> str:
    out = [f"# {fp.stem}", ""]
    with zipfile.ZipFile(fp) as zf:
        slides = sorted(n for n in zf.namelist() if n.startswith("ppt/slides/slide") and n.endswith(".xml"))
        for idx, sf in enumerate(slides, 1):
            root = ET.fromstring(zf.read(sf))
            texts = [el.text.strip() for el in root.iter() if el.tag.endswith("}t") and el.text and el.text.strip()]
            if texts:
                out.append(f"## Slide {idx}")
                for t in texts:
                    out.append(f"- {t}")
                out.append("")
    return "\n".join(out).strip()


def convert(path_str: str) -> str:
    fp = Path(path_str)
    ext = fp.suffix.lower()
    if ext == ".docx":
        return docx_to_markdown(fp)
    if ext == ".xlsx":
        return xlsx_to_markdown(fp)
    if ext == ".pptx":
        return pptx_to_markdown(fp)
    return fp.read_text(encoding="utf-8", errors="replace")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Usage: python scripts/extract-office-md.py <file.docx|file.xlsx|file.pptx>")
    sys.stdout.reconfigure(encoding="utf-8")
    print(convert(sys.argv[1]))
