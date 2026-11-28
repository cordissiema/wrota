#!/usr/bin/env python3
"""
Parse the Polish list of controlled substances (Rozporządzenie Ministra Zdrowia w sprawie wykazu
substancji psychotropowych, środków odurzających oraz nowych substancji psychoaktywnych) from the
official consolidated text PDF into scripts/pl_controlled.json.

The list changes a few times a year, so this is run manually when a new consolidated text
(obwieszczenie) is published. Find the current act with:
  https://api.sejm.gov.pl/eli/acts/search?title=wykazu%20substancji%20psychotropowych

Usage:  pip install pypdf
        python3 scripts/parse_pl_controlled.py DU/2026/1419
"""
import json
import os
import re
import sys
import urllib.request

import pypdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "scripts", "pl_controlled.json")

SECTION_RE = re.compile(r"^\s*\d\.\s+(SUBSTANCJE PSYCHOTROPOWE|ŚRODKI ODURZAJĄCE) GRUPY ([IV]+-[PN])\s*$")
NSP_START = re.compile(r"^\s*WYKAZ NOWYCH SUBSTANCJI PSYCHOAKTYWNYCH")
NSP_GENERIC = re.compile(r"^\s*\d\.\s+.*–\s*grupa\s+([IV]+-NPS)")
NOISE = re.compile(r"^(Dziennik Ustaw|\s*–\s*\d+\s*–\s*$|Lp\.|Międzynarodowe|zalecane|Inne nazwy|\s*1 2 3|\s*\d+\)\s*Przez)")
ENTRY = re.compile(r"^\s*(\d{1,3})\s+(.*)$")

# words that start the chemical-name column (Polish IUPAC-ish)
CHEM_HINT = re.compile(r"(kwas |[a-ząęłńóśźż]{3,}(amina|anon|anol|ylo|yl\)|ina,|on$|an$|uje)|\[|\(\d|^\d+-\(|^\d,\d)", re.I)


def fetch_pdf(eli):
    url = f"https://api.sejm.gov.pl/eli/acts/{eli}/text.pdf"
    path = f"/tmp/{eli.replace('/', '_')}.pdf"
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    return path


def split_name(text):
    """Return (names, chem) from an entry's text: names = INN + other names, chem = chemical name."""
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"([A-ZĄĆĘŁŃÓŚŹŻ])- ([A-ZĄĆĘŁŃÓŚŹŻ])", r"\1\2", text)  # "TIAMBU- TEN" -> "TIAMBUTEN"
    text = re.sub(r"- -", "-", text)
    text = re.sub(r"\*\)|\d+\)$", "", text)
    tokens = text.split(" ")
    names, rest = [], []
    i = 0
    # leading UPPERCASE INN (may be multi-word, e.g. "KWAS GAMMA-HYDROKSYMASŁOWY")
    while i < len(tokens) and re.match(r"^[A-ZĄĆĘŁŃÓŚŹŻ0-9\-,()]{3,}$", tokens[i]) and not re.match(r"^\d+-?$", tokens[i]):
        names.append(tokens[i].strip(","))
        i += 1
    inn = " ".join(names) if names else None
    # other names: tokens until chemical name hint
    others = []
    cur = []
    while i < len(tokens):
        tok = tokens[i]
        if CHEM_HINT.search(tok) and not re.match(r"^[0-9A-Za-z]{1,6}-[A-Za-z0-9\-]+,?$", tok):
            break
        cur.append(tok)
        if tok.endswith(","):
            others.append(" ".join(cur).strip(","))
            cur = []
        i += 1
    if cur:
        others.append(" ".join(cur).strip(","))
    chem = " ".join(tokens[i:]).strip()
    others = [o.strip() for o in others if o.strip() and o.strip() not in ("czyli",)]
    return inn, others, chem


def parse(path):
    reader = pypdf.PdfReader(path)
    lines = []
    for p in reader.pages:
        lines += (p.extract_text() or "").split("\n")

    # skip the cover pages (obwieszczenie); the annex text appears twice (header + body) – parse body
    entries, generic = [], []
    group, kind, in_nsp, expect = None, None, False, 1
    buf = None

    def flush():
        nonlocal buf
        if buf and "(uchylona)" not in buf["raw"]:
            inn, others, chem = split_name(buf["raw"])
            if inn or others:
                entries.append({"group": buf["group"], "kind": buf["kind"], "lp": buf["lp"],
                                "inn": inn, "names": others, "chem": chem})
        buf = None

    for ln in lines:
        m = SECTION_RE.match(ln)
        if m:
            flush()
            kind = "psychotropic" if m.group(1).startswith("SUBST") else "narcotic"
            group, expect, in_nsp = m.group(2), 1, False
            continue
        if NSP_START.match(ln):
            if in_nsp:
                continue  # repeated page header
            flush()
            group, kind, in_nsp, expect = "NSP", "nps", True, 1
            continue
        g = NSP_GENERIC.match(ln)
        if g and in_nsp:
            flush()
            generic.append(g.group(1))
            group = None  # generic definitions are not item lists
            continue
        if group is None or NOISE.match(ln):
            continue
        if ln.strip().startswith("oraz:"):
            flush()
            group = None if not in_nsp else group
            continue
        m = ENTRY.match(ln)
        if m and int(m.group(1)) == expect:
            flush()
            buf = {"group": group, "kind": kind, "lp": expect, "raw": m.group(2)}
            expect += 1
            continue
        if buf is not None:
            buf["raw"] += " " + ln.strip()
    flush()
    return entries, sorted(set(generic))


def main():
    eli = sys.argv[1] if len(sys.argv) > 1 else "DU/2026/1419"
    entries, generic = parse(fetch_pdf(eli))
    notes = {"III-N": "Grupa III-N obejmuje preparaty: kodeina ≤50 mg/dawkę (≤1,5%), acetylodihydrokodeina, dihydrokodeina, etylomorfina, norkodeina, nikodykodyna, nikokodyna ≤100 mg/dawkę (≤2,5%), difenoksylat ≤2,5 mg z atropiną, difenoksyna ≤0,5 mg z atropiną."}
    out = {
        "groupNotes": notes,
        "source": f"https://api.sejm.gov.pl/eli/acts/{eli}/text.pdf",
        "act": eli,
        "title": "Rozporządzenie Ministra Zdrowia w sprawie wykazu substancji psychotropowych, środków odurzających oraz nowych substancji psychoaktywnych (tekst jednolity)",
        "genericGroups": generic,
        "entries": entries,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    from collections import Counter
    print(len(entries), "entries", Counter(e["group"] for e in entries), "generic:", generic)


if __name__ == "__main__":
    main()
