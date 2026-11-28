#!/usr/bin/env python3
"""
Build scripts/herbal_monographs.json from the European Medicines Agency (EMA) herbal monographs
(Committee on Herbal Medicinal Products, HMPC).

For each herbal substance with a finalised assessment, download the EU herbal monograph PDF and
extract sections 4.1 (indications), 4.2 (posology), 4.3 (contraindications), 4.4 (warnings),
4.5 (interactions) and 4.6 (pregnancy/lactation).

Source: https://www.ema.europa.eu/en/medicines/download-medicine-data  (herbal medicines report)
EMA content may be reproduced provided the source is acknowledged.

Monographs change rarely, so this runs manually and its output is committed.
Usage:  pip install pypdf openpyxl
        python3 scripts/build_herbal.py
"""
import io
import json
import os
import re
import sys
import time
import urllib.request

import openpyxl
import pypdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "scripts", "herbal_monographs.json")
CACHE = os.path.join(ROOT, ".cache", "ema")
os.makedirs(CACHE, exist_ok=True)
UA = "Mozilla/5.0 (SubstanceInfoEdu/1.0; educational, non-commercial)"
BASE = "https://www.ema.europa.eu"


def get(url, binary=False):
    fn = os.path.join(CACHE, re.sub(r"[^A-Za-z0-9]+", "_", url)[-150:])
    if os.path.exists(fn):
        with open(fn, "rb") as f:
            data = f.read()
    else:
        for attempt in range(4):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=120) as r:
                    data = r.read()
                break
            except Exception as e:  # noqa
                if attempt == 3:
                    print("  ! failed", url, e, file=sys.stderr)
                    return None
                time.sleep(3 * (attempt + 1))
        with open(fn, "wb") as f:
            f.write(data)
        time.sleep(1.0)
    return data if binary else data.decode("utf-8", "replace")


NOISE = re.compile(r"^(European Union herbal monograph on|Community herbal monograph on|EMA/HMPC/|Page \d+/\d+|\s*\d+\s*$|"
                   r"Well-established use\s+Traditional use|Well-established use|Traditional use)", re.I)
FOOT = re.compile(r"^\s*\d+\s+(For guidance|See|The|In|According|Refer)", re.I)


def clean(text, limit=2600):
    out = []
    for ln in text.split("\n"):
        s = ln.strip()
        if not s or NOISE.match(s) or FOOT.match(s):
            continue
        out.append(s)
    t = " ".join(out)
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"(\w)- (\w)", r"\1\2", t)
    t = re.sub(r"\s+([,.;:])", r"\1", t)
    t = re.sub(r"^(Therapeutic indications|Posology and method of administration|Posology|Contraindications|"
               r"Special warnings and precautions for use|Interactions? with other medicinal products and other "
               r"forms of interaction|Interactions?|Fertility, pregnancy and lactation|Undesirable effects|Overdose)"
               r"\s*\d*\s*", "", t, flags=re.I)
    if len(t) > limit:
        t = t[:limit].rsplit(" ", 1)[0] + " …"
    return t.strip()


SECTIONS = [("indications", "4.1"), ("posology", "4.2"), ("contraindications", "4.3"),
            ("warnings", "4.4"), ("interactions", "4.5"), ("pregnancy", "4.6"), ("adverse", "4.8"), ("overdose", "4.9")]


def extract_sections(pdf_bytes):
    reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
    t = "\n".join((p.extract_text() or "") for p in reader.pages)
    # find the clinical particulars part (second occurrence after table of contents if any)
    res = {}
    for i, (key, num) in enumerate(SECTIONS):
        pat = re.compile(r"\n\s*" + re.escape(num) + r"\.?\s+[A-Z]")
        starts = [m.start() for m in pat.finditer(t)]
        if not starts:
            continue
        s = starts[-1] if len(starts) > 1 and key == "indications" else starts[0]
        # end = next section header
        nxt = None
        for _, n2 in SECTIONS[i + 1:] + [("x", "4.7"), ("x", "5.")]:
            m = re.compile(r"\n\s*" + re.escape(n2) + r"\.?\s+[A-Z]").search(t, s + 5)
            if m and (nxt is None or m.start() < nxt):
                nxt = m.start()
        body = t[s:nxt] if nxt else t[s:s + 4000]
        body = re.sub(r"^\s*" + re.escape(num) + r"\.?\s+[^\n]*\n", "", body)
        c = clean(body)
        if c and not re.fullmatch(r"(None reported\.?|Not applicable\.?|None\.?)", c, re.I) or (c and key in ("interactions", "contraindications")):
            res[key] = c
    return res


def main():
    xlsx = get(BASE + "/en/documents/report/medicines-output-herbal_medicines-report_en.xlsx", binary=True)
    wb = openpyxl.load_workbook(io.BytesIO(xlsx), read_only=True)
    rows = [r[:13] for r in wb.active.iter_rows(values_only=True)]
    hdr = next(i for i, r in enumerate(rows) if r and r[0] == "Latin name")
    data = [r for r in rows[hdr + 1:] if r[0] and r[5] and str(r[5]).startswith("F")]
    print(len(data), "finalised herbal assessments")
    out = []
    for n, r in enumerate(data):
        latin, combo, common, botanical, area, status, outcome, info = r[:8]
        url = r[12]
        page = get(url) if url else None
        mono = None
        if page:
            links = re.findall(r'href="(/en/documents/herbal-monograph/[^"]+_en\.pdf)"', page)
            links = [l for l in links if "superseded" not in l and "draft" not in l] or \
                    [l for l in links if "superseded" not in l]
            if links:
                mono = BASE + links[0]
        rec = {
            "latin": latin, "common": common, "botanical": botanical, "combination": combo,
            "area": [a.strip() for a in (area or "").split(";") if a.strip()],
            "outcome": outcome, "url": url, "monograph": mono,
        }
        if mono:
            pdf = get(mono, binary=True)
            if pdf:
                try:
                    rec.update(extract_sections(pdf))
                except Exception as e:  # noqa
                    print("  ! parse", mono, e, file=sys.stderr)
        out.append(rec)
        if n % 20 == 0:
            print(f"  {n}/{len(data)} {common}", flush=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"source": BASE + "/en/medicines/download-medicine-data",
                   "license": "© European Medicines Agency. Reproduction authorised provided the source is acknowledged.",
                   "items": out}, f, ensure_ascii=False, indent=1)
    print("written", len(out), "with posology:", sum(1 for x in out if x.get("posology")))


if __name__ == "__main__":
    main()
