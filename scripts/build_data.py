#!/usr/bin/env python3
"""
Build the static dataset for the substance information app.

Sources (all free / public):
  - PsychonautWiki GraphQL API     (doses, durations, tolerance, interactions)   CC BY-SA 4.0
  - PsychonautWiki MediaWiki API   (effects lists, article intros)              CC BY-SA 4.0
  - TripSit drugs database (GitHub)(doses, combos/interaction chart, notes)      CC BY-SA 4.0 / see repo
  - Wikipedia EN + PL REST/API     (encyclopedic summaries, Polish text)         CC BY-SA 4.0
  - PubChem PUG REST               (chemical identity)                           public domain
  - NCBI PubMed E-utilities        (research paper counts + top reviews)         public

Output: site/data/index.json, site/data/s/<id>.json, site/data/combos.json,
        site/data/effects.json, site/data/meta.json

Usage:  python3 scripts/build_data.py [--no-cache] [--skip-pubmed] [--skip-pubchem] [--skip-wiki]
Only uses the Python standard library.
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data")
CACHE = os.path.join(ROOT, ".cache")
UA = "SubstanceInfoEdu/1.0 (educational harm-reduction project; non-commercial)"
ARGS = set(sys.argv[1:])
USE_CACHE = "--no-cache" not in ARGS

os.makedirs(os.path.join(OUT, "s"), exist_ok=True)
os.makedirs(CACHE, exist_ok=True)


# ----------------------------------------------------------------------------- HTTP

def _cache_path(key):
    safe = re.sub(r"[^A-Za-z0-9]+", "_", key)[:120]
    import hashlib
    return os.path.join(CACHE, safe + "_" + hashlib.md5(key.encode()).hexdigest()[:10] + ".json")


def fetch_json(url, data=None, delay=0.0, retries=6):
    key = url + (json.dumps(data, sort_keys=True) if data else "")
    cp = _cache_path(key)
    if USE_CACHE and os.path.exists(cp):
        with open(cp, encoding="utf-8") as f:
            return json.load(f)
    body = json.dumps(data).encode() if data is not None else None
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if body:
        headers["Content-Type"] = "application/json"
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=body, headers=headers)
            with urllib.request.urlopen(req, timeout=120) as r:
                res = json.loads(r.read().decode("utf-8"))
            with open(cp, "w", encoding="utf-8") as f:
                json.dump(res, f)
            if delay:
                time.sleep(delay)
            return res
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404:
                with open(cp, "w", encoding="utf-8") as f:
                    json.dump(None, f)
                return None
            if e.code == 429:
                wait = int(e.headers.get("Retry-After") or 0) or 15 * (attempt + 1)
                time.sleep(min(wait, 120))
                continue
            time.sleep(2 ** attempt)
        except Exception as e:  # noqa
            last = e
            time.sleep(2 ** attempt)
    print(f"  ! failed {url[:120]}: {last}", file=sys.stderr)
    return None


def log(*a):
    print(*a, flush=True)


# ----------------------------------------------------------------------------- helpers

GREEK = {"α": "a", "Α": "a", "β": "b", "Β": "b", "γ": "g", "δ": "d", "μ": "u", "µ": "u"}


def norm(s):
    if not s:
        return ""
    s = "".join(GREEK.get(ch, ch) for ch in s)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def slugify(s):
    s = "".join(GREEK.get(ch, ch) for ch in s)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "x"


def chunks(lst, n):
    for i in range(0, len(lst), n):
        yield lst[i:i + n]


def clean_text(t, limit=1600):
    if not t:
        return None
    t = re.sub(r"\[\d+\]", "", t)
    t = re.sub(r"\n{2,}", "\n", t).strip()
    if len(t) > limit:
        cut = t[:limit]
        dot = cut.rfind(". ")
        t = cut[:dot + 1] if dot > limit * 0.5 else cut + "…"
    return t


# ----------------------------------------------------------------------------- PsychonautWiki

PW_QUERY = """{ substances(limit: 3000) { name url addictionPotential toxicity crossTolerances commonNames systematicName
 class { chemical psychoactive } tolerance { full half zero }
 roas { name dose { units threshold light { min max } common { min max } strong { min max } heavy }
   duration { onset { min max units } comeup { min max units } peak { min max units } offset { min max units }
              afterglow { min max units } total { min max units } } bioavailability { min max } }
 uncertainInteractions { name } unsafeInteractions { name } dangerousInteractions { name } } }"""

PW_API = "https://psychonautwiki.org/w/api.php"


def pw_title(sub):
    return urllib.parse.unquote(sub["url"].rsplit("/wiki/", 1)[-1]).replace("_", " ")


def load_psychonautwiki():
    log("PsychonautWiki: GraphQL …")
    res = fetch_json("https://api.psychonautwiki.org/", {"query": PW_QUERY})
    subs = res["data"]["substances"]
    log(f"  {len(subs)} substances")

    titles = [pw_title(s) for s in subs]

    log("PsychonautWiki: effects (SMW) …")
    effects = {}
    for batch in chunks(titles, 15):
        q = " OR ".join(f"[[{t}]]" for t in batch) + "|?Effect|limit=100"
        url = PW_API + "?" + urllib.parse.urlencode({"action": "ask", "query": q, "format": "json"})
        r = fetch_json(url, delay=0.3)
        for title, v in ((r or {}).get("query", {}).get("results") or {}).items():
            effects[title] = [e["fulltext"] for e in v["printouts"].get("Effect", [])]

    log("PsychonautWiki: intros …")
    intros = {}
    for batch in chunks(titles, 20):
        url = PW_API + "?" + urllib.parse.urlencode({
            "action": "query", "prop": "extracts", "exintro": 1, "explaintext": 1,
            "exlimit": 20, "redirects": 1, "titles": "|".join(batch), "format": "json"})
        r = fetch_json(url, delay=0.3)
        q = (r or {}).get("query", {})
        redir = {x["to"]: x["from"] for x in q.get("redirects", [])}
        normd = {x["to"]: x["from"] for x in q.get("normalized", [])}
        for p in q.get("pages", {}).values():
            t = p.get("title")
            t = redir.get(t, t)
            t = normd.get(t, t)
            intros[t] = clean_text(p.get("extract"))

    # effect categories
    all_eff = sorted({e for v in effects.values() for e in v})
    log(f"PsychonautWiki: categories for {len(all_eff)} effects …")
    eff_meta = {}
    for batch in chunks(all_eff, 40):
        url = PW_API + "?" + urllib.parse.urlencode({
            "action": "query", "prop": "categories", "cllimit": "max", "clshow": "!hidden",
            "redirects": 1, "titles": "|".join(batch), "format": "json"})
        r = fetch_json(url, delay=0.3)
        q = (r or {}).get("query", {})
        redir = {x["to"]: x["from"] for x in q.get("redirects", [])}
        normd = {x["to"]: x["from"] for x in q.get("normalized", [])}
        for p in q.get("pages", {}).values():
            t = p.get("title")
            orig = normd.get(redir.get(t, t), redir.get(t, t))
            cats = [c["title"].split(":", 1)[1] for c in p.get("categories", [])]
            cats = [c for c in cats if c != "Effect"]
            eff_meta[orig] = {
                "cats": cats,
                "url": "https://psychonautwiki.org/wiki/" + urllib.parse.quote(t.replace(" ", "_")),
            }
    for e in all_eff:
        eff_meta.setdefault(e, {"cats": [], "url": "https://psychonautwiki.org/wiki/" + urllib.parse.quote(e.replace(" ", "_"))})

    for s in subs:
        t = pw_title(s)
        s["_title"] = t
        s["_effects"] = effects.get(t, [])
        s["_intro"] = intros.get(t)
    return subs, eff_meta


# ----------------------------------------------------------------------------- TripSit

def load_tripsit():
    log("TripSit: drugs.json + combos.json …")
    drugs = fetch_json("https://raw.githubusercontent.com/TripSit/drugs/main/drugs.json")
    combos = fetch_json("https://raw.githubusercontent.com/TripSit/drugs/main/combos.json")
    log(f"  {len(drugs)} drugs, {len(combos)} combo groups")
    return drugs, combos


TS_GROUP_LABELS = {
    "2c-t-x": "2C-T-x", "2c-x": "2C-x", "5-meo-xxt": "5-MeO-xxT", "alcohol": "Alcohol",
    "amphetamines": "Amphetamines", "amt": "aMT", "benzodiazepines": "Benzodiazepines",
    "caffeine": "Caffeine", "cannabis": "Cannabis", "cocaine": "Cocaine",
    "dextromethorphan": "DXM", "diphenhydramine": "Diphenhydramine", "dmt": "DMT", "dox": "DOx",
    "ghb/gbl": "GHB/GBL", "ketamine": "Ketamine", "lithium": "Lithium", "lsd": "LSD",
    "maois": "MAOIs", "mdma": "MDMA", "mephedrone": "Mephedrone", "mescaline": "Mescaline",
    "mushrooms": "Psilocybin mushrooms", "mxe": "MXE", "nbomes": "25x-NBOMe", "nitrous": "Nitrous oxide",
    "opioids": "Opioids", "pcp": "PCP", "pregabalin": "Gabapentinoids", "ssris": "SSRIs", "tramadol": "Tramadol",
}

TS_DIRECT = {
    "alcohol": "alcohol", "caffeine": "caffeine", "cannabis": "cannabis", "cocaine": "cocaine",
    "dxm": "dextromethorphan", "dextromethorphan": "dextromethorphan", "diphenhydramine": "diphenhydramine",
    "dmt": "dmt", "ghb": "ghb/gbl", "gbl": "ghb/gbl", "ketamine": "ketamine", "lithium": "lithium",
    "lsd": "lsd", "mdma": "mdma", "mephedrone": "mephedrone", "mescaline": "mescaline",
    "psilocybinmushrooms": "mushrooms", "mushrooms": "mushrooms", "psilocybin": "mushrooms", "psilocin": "mushrooms",
    "mxe": "mxe", "methoxetamine": "mxe", "nitrousoxide": "nitrous", "nitrous": "nitrous", "pcp": "pcp",
    "pregabalin": "pregabalin", "gabapentin": "pregabalin", "phenibut": None, "tramadol": "tramadol",
    "amt": "amt", "amphetamine": "amphetamines", "methamphetamine": "amphetamines",
    "dextroamphetamine": "amphetamines", "lisdexamfetamine": "amphetamines", "4mmc": "mephedrone",
}


def tripsit_group(name, pw=None, ts=None):
    """Return the TripSit combo-chart group key for a substance, or None."""
    n = norm(name)
    if n in TS_DIRECT:
        return TS_DIRECT[n]
    up = name.upper()
    if "NBOME" in up:
        return "nbomes"
    if up.startswith("2C-T-") or up.startswith("2C-T"):
        return "2c-t-x"
    if up.startswith("2C-"):
        return "2c-x"
    if up.startswith("5-MEO-") and "DMT" not in up and "MALT" not in up and "DALT" not in up:
        return "5-meo-xxt"
    if up.startswith("5-MEO-"):
        return "5-meo-xxt"
    if re.match(r"^DO[A-Z]{1,3}$", up):
        return "dox"
    cls = (pw or {}).get("class") or {}
    cls_ps = set(cls.get("psychoactive") or [])
    cls_ch = set(cls.get("chemical") or [])
    if "Benzodiazepines" in cls_ch or "Thienodiazepines" in cls_ch:
        return "benzodiazepines"
    if "Opioids" in cls_ps:
        return "opioids"
    if ts:
        cats = set(ts.get("categories") or [])
        if "benzodiazepine" in cats:
            return "benzodiazepines"
        if "opioid" in cats:
            return "opioids"
        if "ssri" in cats:
            return "ssris"
        if "maoi" in cats:
            return "maois"
    return None


TS_DOSE_RE = re.compile(r"([\d.]+)\s*(?:-\s*([\d.]+))?\s*(\+)?\s*([a-zA-Zµμ/]+)?")


def parse_ts_doses(fd):
    """Convert TripSit formatted_dose into PW-like roas list."""
    out = []
    if not isinstance(fd, dict):
        return out
    for roa, levels in fd.items():
        if not isinstance(levels, dict):
            continue
        d = {"units": None, "threshold": None, "light": None, "common": None, "strong": None, "heavy": None}
        ok = False
        for lvl, txt in levels.items():
            key = lvl.strip().lower()
            if key not in d or not isinstance(txt, str):
                continue
            m = TS_DOSE_RE.search(txt.replace(",", ""))
            if not m:
                continue
            a = float(m.group(1))
            b = float(m.group(2)) if m.group(2) else None
            unit = (m.group(4) or "").replace("μ", "µ") or None
            if unit and not d["units"]:
                d["units"] = unit
            if key in ("threshold", "heavy"):
                d[key] = a
            else:
                d[key] = {"min": a, "max": b if b is not None else a}
            ok = True
        if ok and d["units"]:
            out.append({"name": roa.strip().lower(), "dose": d, "duration": None, "bioavailability": None, "_src": "tripsit"})
    return out


# ----------------------------------------------------------------------------- Wikipedia

WIKI_OVERRIDES = {
    "alcohol": "Alcohol (drug)", "cannabis": "Cannabis (drug)", "psilocybinmushrooms": "Psilocybin mushroom",
    "nitrousoxide": "Nitrous oxide", "caffeine": "Caffeine", "nicotine": "Nicotine", "kratom": "Mitragyna speciosa",
    "salvia": "Salvia divinorum", "salviadivinorum": "Salvia divinorum", "ayahuasca": "Ayahuasca",
    "morningglory": "Ipomoea tricolor", "dxm": "Dextromethorphan", "ghb": "γ-Hydroxybutyric acid",
    "lsd": "LSD", "mdma": "MDMA", "dmt": "N,N-Dimethyltryptamine", "pcp": "Phencyclidine",
    "mxe": "Methoxetamine", "datura": "Datura", "kava": "Kava", "khat": "Khat", "betel": "Areca nut",
    "tobacco": "Tobacco",
}


def wiki_batch(lang, titles, with_pl=False):
    params = {
        "action": "query", "prop": "extracts|pageprops" + ("|langlinks" if with_pl else ""),
        "exintro": 1, "explaintext": 1, "exlimit": 20, "redirects": 1, "ppprop": "disambiguation",
        "titles": "|".join(titles), "format": "json",
    }
    if with_pl:
        params.update({"lllang": "pl", "lllimit": "max"})
    url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
    r = fetch_json(url, delay=1.0)
    q = (r or {}).get("query", {})
    back = {}
    for x in q.get("normalized", []):
        back[x["to"]] = x["from"]
    for x in q.get("redirects", []):
        back[x["to"]] = back.get(x["from"], x["from"])
    res = {}
    for p in q.get("pages", {}).values():
        if "missing" in p or "disambiguation" in (p.get("pageprops") or {}):
            continue
        t = p["title"]
        orig = back.get(t, t)
        pl = None
        for ll in p.get("langlinks", []) or []:
            if ll.get("lang") == "pl":
                pl = ll.get("*")
        res[orig] = {"title": t, "extract": clean_text(p.get("extract"), 1400), "pl": pl}
    return res


def load_wikipedia(names):
    log(f"Wikipedia: EN for {len(names)} names …")
    req = {}
    for n in names:
        req[n] = WIKI_OVERRIDES.get(norm(n), n)
    en = {}
    for batch in chunks(sorted(set(req.values())), 20):
        en.update(wiki_batch("en", batch, with_pl=True))
    pl_titles = sorted({v["pl"] for v in en.values() if v.get("pl")})
    log(f"Wikipedia: PL for {len(pl_titles)} pages …")
    pl = {}
    for batch in chunks(pl_titles, 20):
        pl.update(wiki_batch("pl", batch))
    out = {}
    for n, t in req.items():
        e = en.get(t)
        if not e or not e.get("extract") or len(e["extract"]) < 80:
            continue
        rec = {"en": {"title": e["title"], "text": e["extract"],
                      "url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(e["title"].replace(" ", "_"))}}
        if e.get("pl") and pl.get(e["pl"]) and pl[e["pl"]].get("extract"):
            p = pl[e["pl"]]
            rec["pl"] = {"title": p["title"], "text": p["extract"],
                         "url": "https://pl.wikipedia.org/wiki/" + urllib.parse.quote(p["title"].replace(" ", "_"))}
        out[n] = rec
    return out


# ----------------------------------------------------------------------------- PubChem

def load_pubchem(names):
    log(f"PubChem: {len(names)} names …")
    out = {}
    for i, n in enumerate(names):
        q = urllib.parse.quote(n, safe="")
        url = (f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/{q}/property/"
               f"MolecularFormula,MolecularWeight,IUPACName,XLogP/JSON")
        r = fetch_json(url, delay=0.22, retries=2)
        try:
            p = r["PropertyTable"]["Properties"][0]
            out[n] = {"cid": p["CID"], "formula": p.get("MolecularFormula"),
                      "mw": p.get("MolecularWeight"), "iupac": p.get("IUPACName"), "xlogp": p.get("XLogP")}
        except Exception:  # noqa
            pass
        if i % 100 == 0:
            log(f"  {i}/{len(names)}")
    return out


# ----------------------------------------------------------------------------- PubMed

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
NCBI_KEY = os.environ.get("NCBI_API_KEY")  # optional: raises limit from 3 to 10 req/s
NCBI_DELAY = 0.12 if NCBI_KEY else 0.36


def _eutils(endpoint, params):
    if NCBI_KEY:
        params = dict(params, api_key=NCBI_KEY)
    url = EUTILS + endpoint + "?" + urllib.parse.urlencode(params)
    # cache key must not contain the API key
    cache_url = url.replace(f"&api_key={NCBI_KEY}", "") if NCBI_KEY else url
    cp = _cache_path(cache_url)
    if USE_CACHE and os.path.exists(cp):
        with open(cp, encoding="utf-8") as f:
            return json.load(f)
    res = fetch_json(url, delay=NCBI_DELAY)
    if res is not None:
        with open(cp, "w", encoding="utf-8") as f:
            json.dump(res, f)
        if NCBI_KEY and cp != _cache_path(url) and os.path.exists(_cache_path(url)):
            os.remove(_cache_path(url))
    return res


def load_pubmed(names):
    log(f"PubMed: {len(names)} names …")
    found = {}
    for i, n in enumerate(names):
        term = f'"{n}"[tiab]'
        r = _eutils("esearch.fcgi", {"db": "pubmed", "term": term, "retmax": 0, "retmode": "json"})
        total = int(((r or {}).get("esearchresult") or {}).get("count", 0) or 0)
        if total == 0:
            continue
        r = _eutils("esearch.fcgi", {"db": "pubmed", "term": term + " AND (review[pt] OR systematic[sb])",
                                     "retmax": 6, "sort": "relevance", "retmode": "json"})
        ids = ((r or {}).get("esearchresult") or {}).get("idlist", [])
        found[n] = {"count": total, "ids": ids, "term": term}
        if i % 50 == 0:
            log(f"  {i}/{len(names)}")
    all_ids = sorted({x for v in found.values() for x in v["ids"]})
    log(f"PubMed: summaries for {len(all_ids)} papers …")
    summ = {}
    for batch in chunks(all_ids, 150):
        r = _eutils("esummary.fcgi", {"db": "pubmed", "id": ",".join(batch), "retmode": "json"})
        res = (r or {}).get("result", {})
        for pid in batch:
            d = res.get(pid)
            if not d:
                continue
            authors = d.get("authors") or []
            summ[pid] = {
                "id": pid, "title": d.get("title"), "journal": d.get("source"),
                "year": (d.get("pubdate") or "")[:4],
                "authors": (authors[0]["name"] + (" et al." if len(authors) > 1 else "")) if authors else "",
            }
    out = {}
    for n, v in found.items():
        out[n] = {"count": v["count"],
                  "search": "https://pubmed.ncbi.nlm.nih.gov/?term=" + urllib.parse.quote(v["term"]),
                  "reviews": [summ[x] for x in v["ids"] if x in summ]}
    return out


# ----------------------------------------------------------------------------- Erowid (links only)
# Erowid's robots.txt allows search-style use (hyperlinks + short excerpts) and the site is behind a
# bot challenge, so we never fetch Erowid pages. Instead we read the Internet Archive's public URL
# index (CDX API) to learn which Erowid vault pages exist, and link to them.

EROWID_SECTIONS = ["chemicals", "plants", "pharms", "smarts", "herbs"]
EROWID_PAGES = {"": "main", "basics": "basics", "effects": "effects", "dose": "dose", "health": "health",
                "law": "law", "chemistry": "chemistry", "images": "images", "info1": "faq", "faq": "faq",
                "media": "media", "journal": "journal", "testing": "testing", "spirit": "spirit"}
EROWID_RE = re.compile(r"^https?://(?:www\.)?erowid\.org(?::80)?/(chemicals|plants|pharms|smarts|herbs)/"
                       r"([a-z0-9_]+)/\2(?:_([a-z0-9]+))?\.shtml$", re.I)
EROWID_EXP_RE = re.compile(r"^https?://(?:www\.)?erowid\.org(?::80)?/experiences/subs/(exp_[A-Za-z0-9_\-]+)\.shtml$")


def _cdx_lines(prefix, extra=""):
    url = ("https://web.archive.org/cdx/search/cdx?" + urllib.parse.urlencode({
        "url": prefix, "matchType": "prefix", "fl": "original", "collapse": "urlkey",
        "filter": "statuscode:200", "output": "json"}) + extra)
    cp = _cache_path(url)
    if USE_CACHE and os.path.exists(cp):
        with open(cp, encoding="utf-8") as f:
            return json.load(f)
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=300) as r:
                rows = json.loads(r.read().decode("utf-8"))
            lines = [x[0] for x in rows[1:]]
            with open(cp, "w", encoding="utf-8") as f:
                json.dump(lines, f)
            return lines
        except Exception as e:  # noqa
            log(f"  CDX retry {attempt + 1} for {prefix}: {e}")
            time.sleep(5)
            if attempt >= 1:
                break
    return None


EROWID_SNAPSHOT = os.path.join(ROOT, "scripts", "erowid_index.json")


def parse_erowid_urls(lines_by_sec, exp_lines):
    vaults = {}  # folder -> {"section", "pages": {kind: url}}
    for sec, lines in lines_by_sec.items():
        for u in lines:
            m = EROWID_RE.match(u)
            if not m:
                continue
            section, folder, suffix = m.group(1).lower(), m.group(2).lower(), (m.group(3) or "").lower()
            kind = EROWID_PAGES.get(suffix)
            if not kind:
                continue
            v = vaults.setdefault(folder, {"section": section, "pages": {}})
            v["pages"][kind] = f"https://www.erowid.org/{section}/{folder}/{folder}{'_' + suffix if suffix else ''}.shtml"
    exps = {}
    for u in exp_lines or []:
        m = EROWID_EXP_RE.match(u)
        if m:
            key = m.group(1)
            exps.setdefault(norm(key[4:]), f"https://www.erowid.org/experiences/subs/{key}.shtml")
    vaults = {k: v for k, v in vaults.items() if "main" in v["pages"] or len(v["pages"]) >= 2}
    return vaults, exps


def load_erowid_index():
    """Fetch the Erowid URL index from the Internet Archive. Results are merged into a snapshot
    committed to the repo (scripts/erowid_index.json), used whenever the Archive is unavailable."""
    log("Erowid: URL index via Internet Archive CDX …")
    snap = {"vaults": {}, "exps": {}}
    if os.path.exists(EROWID_SNAPSHOT):
        with open(EROWID_SNAPSHOT, encoding="utf-8") as f:
            snap = json.load(f)
    by_sec, fails = {}, 0
    vault_filter = "&filter=original:.*/[a-z]+/[a-z0-9_]+/[a-z0-9_]+\\.shtml$"
    for sec in EROWID_SECTIONS:
        for ch in "abcdefghijklmnopqrstuvwxyz0123456789":
            if fails >= 3:
                break
            lines = _cdx_lines(f"erowid.org/{sec}/{ch}", vault_filter)
            if lines is None:
                fails += 1
            else:
                fails = 0
                by_sec.setdefault(sec, []).extend(lines)
    if fails >= 3:
        log("  ! Internet Archive unavailable – keeping existing snapshot for the rest")
    exp_lines = _cdx_lines("erowid.org/experiences/subs/") if fails < 3 else None
    vaults, exps = parse_erowid_urls(by_sec, exp_lines)
    for k, v in vaults.items():
        old = snap["vaults"].get(k)
        if old:
            old["pages"].update(v["pages"])
        else:
            snap["vaults"][k] = v
    snap["exps"].update(exps)
    with open(EROWID_SNAPSHOT, "w", encoding="utf-8") as f:
        json.dump(snap, f, ensure_ascii=False, indent=0, sort_keys=True)
    log(f"  {len(snap['vaults'])} vaults, {len(snap['exps'])} experience indexes")
    return snap["vaults"], snap["exps"]


EROWID_FOLDER_OVERRIDES = {
    "psilocybinmushrooms": "mushrooms", "cannabis": "cannabis", "alcohol": "alcohol", "nitrousoxide": "nitrous",
    "dxm": "dxm", "ghb": "ghb", "salviadivinorum": "salvia", "morningglory": "morning_glory",
    "ayahuasca": "ayahuasca", "peyote": "peyote", "kratom": "kratom", "datura": "datura", "nicotine": "nicotine",
    "tobacco": "tobacco", "amanitamuscaria": "amanitas", "caffeine": "caffeine", "kava": "kava", "khat": "khat",
}


def match_erowid(name, aliases, vaults, exps):
    cands = [name] + [a for a in aliases if len(norm(a)) >= 3]
    by_norm = {norm(k): k for k in vaults}
    folder = EROWID_FOLDER_OVERRIDES.get(norm(name))
    if folder not in vaults:
        folder = None
        for c in cands[:1] + cands[1:6]:
            if norm(c) in by_norm:
                folder = by_norm[norm(c)]
                break
    out = {}
    if folder:
        out["vault"] = vaults[folder]["pages"]
    exp = None
    for c in [name] + ([folder] if folder else []) + cands[1:6]:
        if c and norm(c) in exps:
            exp = exps[norm(c)]
            break
    if exp:
        out["experiences"] = exp
    return out or None


# ----------------------------------------------------------------------------- merge

SRC_LETTER = {"psychonautwiki": "p", "tripsit": "t", "wikipedia": "w", "erowid": "e", "pubchem": "c", "pubmed": "m"}


def merge():
    pw_subs, eff_meta = load_psychonautwiki()
    ts_drugs, ts_combos = load_tripsit()

    # index PW by normalized name and by normalized common names (low priority)
    by_name = {norm(s["name"]): s for s in pw_subs}
    by_alias = {}
    for s in pw_subs:
        for c in s.get("commonNames") or []:
            if len(norm(c)) >= 3:
                by_alias.setdefault(norm(c), s)

    records = {}  # id -> record

    def new_record(name):
        rid = slugify(name)
        base, k = rid, 2
        while rid in records:
            rid = f"{base}-{k}"
            k += 1
        return rid

    for s in pw_subs:
        rid = new_record(s["name"])
        records[rid] = {"id": rid, "name": s["name"], "pw": s, "ts": None}

    pw_to_rid = {r["pw"]["name"]: rid for rid, r in records.items()}
    unmatched_ts = []
    for key, d in ts_drugs.items():
        cands = [d.get("pretty_name") or key, key] + list(d.get("aliases") or [])
        hit = None
        for c in cands[:2]:
            if norm(c) in by_name:
                hit = by_name[norm(c)]
                break
        if not hit:
            for c in cands:
                if norm(c) in by_name:
                    hit = by_name[norm(c)]
                    break
        if not hit:
            for c in cands[:2]:
                if norm(c) in by_alias:
                    hit = by_alias[norm(c)]
                    break
        if hit and records[pw_to_rid[hit["name"]]]["ts"] is None:
            records[pw_to_rid[hit["name"]]]["ts"] = d
        else:
            unmatched_ts.append(d)
    for d in unmatched_ts:
        name = d.get("pretty_name") or d.get("name")
        rid = new_record(name)
        records[rid] = {"id": rid, "name": name, "pw": None, "ts": d}
    log(f"Merged: {len(records)} substances ({len(pw_subs)} PW, {len(unmatched_ts)} TripSit-only)")

    names = [r["name"] for r in records.values()]
    wiki = {} if "--skip-wiki" in ARGS else load_wikipedia(names)
    pubchem = {} if "--skip-pubchem" in ARGS else load_pubchem(names)
    pubmed = {} if "--skip-pubmed" in ARGS else load_pubmed(names)
    er_vaults, er_exps = ({}, {}) if "--skip-erowid" in ARGS else load_erowid_index()

    index = []
    for rid, r in sorted(records.items(), key=lambda kv: kv[1]["name"].lower()):
        pw, ts = r["pw"], r["ts"]
        name = r["name"]
        aliases = []
        for a in (pw or {}).get("commonNames") or []:
            aliases.append(a)
        if ts:
            aliases += [ts.get("pretty_name") or "", ts.get("name") or ""] + list(ts.get("aliases") or [])
        seen, al = {norm(name)}, []
        for a in aliases:
            if a and norm(a) not in seen:
                seen.add(norm(a))
                al.append(a)

        roas = []
        if pw:
            for ro in pw.get("roas") or []:
                ro = dict(ro)
                if ro.get("dose") and ro["dose"].get("units"):
                    ro["dose"]["units"] = ro["dose"]["units"].replace("μ", "µ")
                ro["_src"] = "psychonautwiki"
                roas.append(ro)
        has_pw_dose = any(ro.get("dose") and (ro["dose"].get("common") or ro["dose"].get("light")) for ro in roas)
        if ts and not has_pw_dose:
            ts_roas = parse_ts_doses(ts.get("formatted_dose"))
            have = {ro["name"] for ro in roas if ro.get("dose") and ro["dose"].get("common")}
            roas = [ro for ro in roas if ro.get("duration") or ro["name"] not in {t["name"] for t in ts_roas}] + \
                   [t for t in ts_roas if t["name"] not in have]

        ts_props = (ts or {}).get("properties") or {}
        classes = {
            "psychoactive": ((pw or {}).get("class") or {}).get("psychoactive") or [],
            "chemical": ((pw or {}).get("class") or {}).get("chemical") or [],
            "tripsit": [c for c in (ts or {}).get("categories") or [] if c != "common"],
        }
        group = tripsit_group(name, pw, ts)
        ts_combos_own = None
        if ts and ts.get("combos"):
            ts_combos_own = ts["combos"]

        detail = {
            "id": rid, "name": name, "aliases": al,
            "systematicName": (pw or {}).get("systematicName"),
            "classes": classes,
            "tripsitGroup": group,
            "summary": {
                "psychonautwiki": (pw or {}).get("_intro"),
                "tripsit": ts_props.get("summary"),
                "wikipedia": wiki.get(name),
            },
            "roas": roas,
            "tripsitTiming": {
                "onset": ts_props.get("onset"), "duration": ts_props.get("duration"),
                "afterEffects": ts_props.get("after-effects"),
            } if ts else None,
            "doseNote": (ts or {}).get("dose_note") or ts_props.get("dose_note"),
            "tolerance": (pw or {}).get("tolerance") or (({"text": ts_props.get("tolerance")}) if ts_props.get("tolerance") else None),
            "crossTolerances": (pw or {}).get("crossTolerances") or [],
            "addictionPotential": (pw or {}).get("addictionPotential"),
            "toxicity": (pw or {}).get("toxicity") or [],
            "effects": [{"name": e} for e in (pw or {}).get("_effects") or []],
            "tripsitEffects": ts_props.get("effects"),
            "interactions": {
                "dangerous": [x["name"] for x in (pw or {}).get("dangerousInteractions") or []],
                "unsafe": [x["name"] for x in (pw or {}).get("unsafeInteractions") or []],
                "uncertain": [x["name"] for x in (pw or {}).get("uncertainInteractions") or []],
            },
            "tripsitCombos": ts_combos_own,
            "advice": ts_props.get("general-advice"),
            "avoid": ts_props.get("avoid"),
            "detection": ts_props.get("detection"),
            "reagents": ts_props.get("marquis"),
            "pubchem": pubchem.get(name),
            "pubmed": pubmed.get(name),
            "erowid": match_erowid(name, al, er_vaults, er_exps),
            "links": {
                "psychonautwiki": (pw or {}).get("url"),
                "tripsit": ts_props.get("wiki") or (f"https://drugs.tripsit.me/{ts['name']}" if ts else None),
                "tripsitFactsheet": f"https://drugs.tripsit.me/{ts['name']}" if ts else None,
                "erowidExperiences": ((ts or {}).get("links") or {}).get("experiences"),
                "erowidPihkal": ((ts or {}).get("links") or {}).get("pihkal"),
                "erowidTihkal": ((ts or {}).get("links") or {}).get("tihkal"),
                "erowidSearch": "https://www.erowid.org/search.php?q=" + urllib.parse.quote(name),
                "pubchem": f"https://pubchem.ncbi.nlm.nih.gov/compound/{pubchem[name]['cid']}" if name in pubchem else None,
            },
            "sources": {"psychonautwiki": bool(pw), "tripsit": bool(ts), "wikipedia": name in wiki,
                        "erowid": bool(match_erowid(name, al, er_vaults, er_exps)),
                        "pubchem": name in pubchem, "pubmed": name in pubmed},
        }
        if ts and ts.get("sources"):
            detail["tripsitSources"] = ts["sources"]

        with open(os.path.join(OUT, "s", rid + ".json"), "w", encoding="utf-8") as f:
            json.dump(detail, f, ensure_ascii=False, separators=(",", ":"))

        pl_title = ((wiki.get(name) or {}).get("pl") or {}).get("title")
        idx_aliases = al[:25]
        if pl_title and norm(pl_title) != norm(name) and len(pl_title) < 60:
            idx_aliases = [re.sub(r"\s*\(.*\)$", "", pl_title)] + idx_aliases
        index.append({
            "id": rid, "name": name, "aliases": idx_aliases,
            "classes": sorted(set(classes["psychoactive"] + classes["tripsit"])),
            "chem": classes["chemical"],
            "group": group,
            "dose": any(ro.get("dose") and (ro["dose"].get("common") or ro["dose"].get("light")) for ro in roas),
            "pl": bool((wiki.get(name) or {}).get("pl")),
            "src": "".join(SRC_LETTER[k] for k, v in detail["sources"].items() if v),
        })

    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "combos.json"), "w", encoding="utf-8") as f:
        json.dump({"labels": TS_GROUP_LABELS, "combos": ts_combos}, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "effects.json"), "w", encoding="utf-8") as f:
        json.dump(eff_meta, f, ensure_ascii=False, separators=(",", ":"))
    meta = {
        "built": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "counts": {
            "substances": len(index),
            "withDose": sum(1 for x in index if x["dose"]),
            "psychonautwiki": sum(1 for x in index if "p" in x["src"]),
            "tripsit": sum(1 for x in index if "t" in x["src"]),
            "wikipedia": len(wiki), "pubchem": len(pubchem), "pubmed": len(pubmed),
            "erowid": sum(1 for x in index if "e" in x["src"]),
            "effects": len(eff_meta),
        },
    }
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    log("Done:", json.dumps(meta["counts"]))


if __name__ == "__main__":
    merge()
