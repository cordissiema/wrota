"""
Medicines, herbal monographs, interactions and Polish legal status for build_data.py.

Sources:
  - Wikidata (CC0): every medicine with an ATC code – names EN/PL, ATC, PubChem CID, Wikipedia links
  - openFDA drug labels (public domain): indications, dosing, boxed warning, contraindications,
    interactions, overdose, abuse/dependence, brand names
  - DDInter 2 (CC BY-NC-SA 4.0): drug–drug interaction severity (Major/Moderate/Minor)
  - scripts/pl_controlled.json: Polish controlled-substance lists (parse_pl_controlled.py)
  - scripts/herbal_monographs.json: EMA/HMPC herbal monographs (build_herbal.py)
"""
import csv
import io
import json
import os
import re
import urllib.parse


def setup(ctx):
    """ctx provides fetch_json, fetch_text, norm, log, ROOT, CACHE."""
    globals().update(ctx)


# ----------------------------------------------------------------------------- ATC knowledge

# ATC prefix -> TripSit combo group
ATC_TS_GROUP = [
    ("N02AX02", "tramadol"), ("N06AB", "ssris"), ("N06AF", "maois"), ("N06AG", "maois"),
    ("N02A", "opioids"), ("N07BC", "opioids"), ("R05DA09", "dextromethorphan"), ("R05DA", "opioids"),
    ("N05BA", "benzodiazepines"), ("N05CD", "benzodiazepines"), ("N03AE", "benzodiazepines"),
    ("N03AX12", "pregabalin"), ("N03AX16", "pregabalin"), ("N05AN", "lithium"),
    ("N06BA01", "amphetamines"), ("N06BA02", "amphetamines"), ("N06BA03", "amphetamines"), ("N06BA12", "amphetamines"),
    ("N01AX03", "ketamine"), ("N01AX14", "ketamine"), ("R06AA02", "diphenhydramine"), ("N07XX04", "ghb/gbl"),
    ("N01AX13", "nitrous"),
]
# ATC prefix -> class labels used by PsychonautWiki interaction lists (for matching)
ATC_CLASSES = [
    ("N06AB", ["SSRIs", "Antidepressants", "Serotonergic"]),
    ("N06AX16", ["SNRIs", "Antidepressants"]), ("N06AX21", ["SNRIs", "Antidepressants"]),
    ("N06AX17", ["SNRIs", "Antidepressants"]), ("N06AX23", ["SNRIs", "Antidepressants"]),
    ("N06AA", ["Tricyclic antidepressants", "Antidepressants"]),
    ("N06AF", ["MAOIs", "Antidepressants"]), ("N06AG", ["MAOIs", "Antidepressants"]),
    ("N06AX", ["Antidepressants"]),
    ("N05A", ["Antipsychotics", "Antipsychotic"]), ("N03A", ["Anticonvulsants"]),
    ("N05BA", ["Benzodiazepines", "Depressants"]), ("N05CD", ["Benzodiazepines", "Depressants"]),
    ("N05CA", ["Barbiturates", "Depressants"]), ("N05CF", ["Depressants", "Z-drugs"]),
    ("N02A", ["Opioids", "Depressants"]), ("N07BC", ["Opioids", "Depressants"]),
    ("N03AX12", ["Gabapentinoids", "Depressants"]), ("N03AX16", ["Gabapentinoids", "Depressants"]),
    ("N06BA", ["Stimulants"]), ("R06A", ["Antihistamines"]), ("C07", ["Beta blockers"]),
    ("J05AE", ["Protease Inhibitors"]), ("J05AR", ["Protease Inhibitors"]),
    ("N05AN", ["Lithium"]), ("N07XX04", ["GHB", "Depressants"]),
]
# ATC prefixes for which we request full openFDA labels (priority set: psychoactive + key interactors)
DETAIL_ATC = ("N", "R05DA", "R06A", "A08", "M03B", "J05AE", "J05AR", "C02AC", "G04BE", "C01DA", "A07DA",
              "A04AD", "R03DA", "C07AA", "J04AB", "J02AC", "J01FA")

ATC_L1_EN = {"A": "Alimentary tract & metabolism", "B": "Blood", "C": "Cardiovascular system", "D": "Dermatologicals",
             "G": "Genito-urinary system & sex hormones", "H": "Systemic hormonal preparations", "J": "Anti-infectives",
             "L": "Antineoplastic & immunomodulating", "M": "Musculo-skeletal system", "N": "Nervous system",
             "P": "Antiparasitic products", "R": "Respiratory system", "S": "Sensory organs", "V": "Various"}


def atc_ts_group(atcs):
    for a in atcs:
        for pre, g in ATC_TS_GROUP:
            if a.startswith(pre):
                return g
    return None


def atc_classes(atcs):
    out = []
    for a in atcs:
        for pre, cls in ATC_CLASSES:
            if a.startswith(pre):
                out += cls
    return list(dict.fromkeys(out))


# ----------------------------------------------------------------------------- Wikidata

WD_QUERY = """
SELECT ?d ?en ?pl (GROUP_CONCAT(DISTINCT ?atc;separator="|") AS ?atcs) (SAMPLE(?cid) AS ?pubchem)
       (SAMPLE(?enw) AS ?enwiki) (SAMPLE(?plw) AS ?plwiki)
       (GROUP_CONCAT(DISTINCT ?alias;separator="|") AS ?aliases)
WHERE {
  ?d wdt:P267 ?atc .
  OPTIONAL { ?d rdfs:label ?en FILTER(lang(?en)="en") }
  OPTIONAL { ?d rdfs:label ?pl FILTER(lang(?pl)="pl") }
  OPTIONAL { ?d wdt:P662 ?cid }
  OPTIONAL { ?enw schema:about ?d; schema:isPartOf <https://en.wikipedia.org/> }
  OPTIONAL { ?plw schema:about ?d; schema:isPartOf <https://pl.wikipedia.org/> }
  OPTIONAL { ?d skos:altLabel ?alias FILTER(lang(?alias)="en" || lang(?alias)="pl") }
} GROUP BY ?d ?en ?pl
"""


def _wiki_title(url):
    return urllib.parse.unquote(url.rsplit("/wiki/", 1)[-1]).replace("_", " ") if url else None


WD_SNAPSHOT = None  # set in setup()


def _wd_query():
    import time
    import urllib.request
    body = urllib.parse.urlencode({"query": WD_QUERY}).encode()
    for attempt in range(4):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=body, headers={
                "Accept": "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": "SubstanceInfoEdu/1.0 (educational harm-reduction project; non-commercial)"})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa
            log(f"  Wikidata retry {attempt + 1}: {e}")
            time.sleep(20 * (attempt + 1))
    return None


def load_wikidata_meds():
    log("Wikidata: medicines with ATC codes …")
    snap = os.path.join(ROOT, "scripts", "wikidata_meds.json")
    import sys
    r = None if "--wikidata-snapshot-only" in sys.argv else _wd_query()
    if r and r.get("results", {}).get("bindings"):
        with open(snap, "w", encoding="utf-8") as f:
            json.dump(r, f, ensure_ascii=False, separators=(",", ":"))
    elif os.path.exists(snap):
        log("  ! Wikidata unavailable – using snapshot")
        with open(snap, encoding="utf-8") as f:
            r = json.load(f)
    out = []
    for b in (r or {}).get("results", {}).get("bindings", []):
        v = {k: x["value"] for k, x in b.items()}
        en = v.get("en")
        enw = _wiki_title(v.get("enwiki"))
        if not en and not enw:
            continue
        name = enw if enw and norm(enw) == norm(en or "") else (en or enw)
        name = re.sub(r"\s*\((drug|medication|pharmaceutical|medicine)\)$", "", name)
        name = name[:1].upper() + name[1:]
        plw = _wiki_title(v.get("plwiki"))
        pl = re.sub(r"\s*\(.*\)$", "", plw) if plw else v.get("pl")
        aliases = [a for a in (v.get("aliases") or "").split("|") if a and len(a) <= 32 and not re.search(r"[\[\]]|\d,\d", a)]
        out.append({
            "qid": v["d"].rsplit("/", 1)[-1], "name": name, "en": en, "pl": pl,
            "atc": sorted(set(a for a in v.get("atcs", "").split("|") if a)),
            "cid": int(v["pubchem"]) if v.get("pubchem", "").isdigit() else None,
            "enwiki": enw, "plwiki": plw, "aliases": aliases[:12],
        })
    log(f"  {len(out)} medicines")
    return out


# ----------------------------------------------------------------------------- openFDA

FDA_FIELDS = ["indications_and_usage", "dosage_and_administration", "boxed_warning", "contraindications",
              "warnings_and_cautions", "warnings", "drug_interactions", "overdosage", "drug_abuse_and_dependence",
              "use_in_specific_populations", "pregnancy"]
_fda_budget = {"left": int(os.environ.get("OPENFDA_BUDGET", "900"))}


def _fda_clean(t, limit=2400):
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"^(\d+(\.\d+)*\s*)?[A-Z][A-Z &/,\-]{6,}(\s+SECTION)?\s*", "", t)  # leading section title
    t = re.sub(r"\[\s*see [^\]]*\]", "", t, flags=re.I)
    t = re.sub(r"\(\s*\d+(\.\d+)*\s*\)", "", t)
    t = re.sub(r"\s{2,}", " ", t)
    if len(t) > limit:
        t = t[:limit].rsplit(" ", 1)[0] + " …"
    return t


def load_openfda(name):
    key = os.environ.get("OPENFDA_API_KEY")
    q = f'openfda.generic_name:"{name}"+OR+openfda.substance_name:"{name}"'
    url = "https://api.fda.gov/drug/label.json?search=" + urllib.parse.quote(q, safe=':+"') + "&limit=5"
    cp_exists = os.path.exists(_cache_path_fn(url))
    if not cp_exists:
        if _fda_budget["left"] <= 0:
            return None
        _fda_budget["left"] -= 1
    r = fetch_json(url + (f"&api_key={key}" if key and not cp_exists else ""), delay=0.3, cache_key=url)
    res = (r or {}).get("results") or []
    if not res:
        return None
    brands, routes = set(), set()
    for x in res:
        of = x.get("openfda") or {}
        brands.update(b.title() for b in of.get("brand_name", []) if len(b) < 40)
        routes.update(of.get("route", []))
    best = max(res, key=lambda x: (bool(x.get("dosage_and_administration")), sum(1 for f in FDA_FIELDS if x.get(f)),
                                   x.get("effective_time", "")))
    out = {f: _fda_clean(best[f][0]) for f in FDA_FIELDS if best.get(f)}
    if "warnings_and_cautions" in out and "warnings" in out:
        del out["warnings"]
    of = best.get("openfda") or {}
    out.update({
        "brands": sorted(brands)[:25], "routes": sorted(routes),
        "setid": best.get("set_id"),
        "url": f"https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid={best.get('set_id')}" if best.get("set_id") else None,
        "csa": (of.get("dea_schedule") or best.get("controlled_substance") or [None])[0],
        "updated": best.get("effective_time"),
    })
    if out.get("csa") and len(out["csa"]) > 40:
        out["csa"] = _fda_clean(out["csa"], 300)
    return out


# ----------------------------------------------------------------------------- DDInter

DDI_FILES = "ABCDGHJLMNPRSV"


def load_ddinter():
    log("DDInter: interaction tables …")
    pairs = {}  # norm(drug) -> {norm(partner): (partnerName, level)}
    names = {}
    rank = {"Major": 3, "Moderate": 2, "Minor": 1, "Unknown": 0}
    for c in DDI_FILES:
        url = f"https://ddinter2.scbdd.com/static/media/download/ddinter_downloads_code_{c}.csv"
        txt = fetch_text(url)
        if not txt:
            log(f"  ! DDInter {c} unavailable")
            continue
        for row in csv.DictReader(io.StringIO(txt)):
            a, b, lv = row["Drug_A"], row["Drug_B"], row["Level"]
            na, nb = norm(a), norm(b)
            names[na], names[nb] = a, b
            for x, y, yn in ((na, nb, b), (nb, na, a)):
                d = pairs.setdefault(x, {})
                if y not in d or rank[lv] > rank[d[y][1]]:
                    d[y] = (yn, lv)
    log(f"  {len(names)} drugs, {sum(len(v) for v in pairs.values()) // 2} pairs")
    return pairs, names


# ----------------------------------------------------------------------------- Polish legal status

PL_TRANSLIT = [
    ("metylenodioksy", "methylenedioxy"), ("metylo", "methyl"), ("etylo", "ethyl"), ("propylo", "propyl"),
    ("butylo", "butyl"), ("fenylo", "phenyl"), ("fenetylo", "phenethyl"), ("fenyl", "phenyl"), ("fen", "phen"),
    ("amfetamin", "amphetamin"), ("katynon", "cathinon"), ("tryptamin", "tryptamin"), ("morfin", "morphin"),
    ("kodein", "codein"), ("kokain", "cocain"), ("ekgonin", "ecgonin"), ("dioksy", "dioxy"), ("metoksy", "methoxy"),
    ("hydroksy", "hydroxy"), ("tio", "thio"), ("cyklo", "cyclo"), ("kwas", "acid"), ("acetylo", "acetyl"),
    ("benzylo", "benzyl"), ("akrylo", "acryl"), ("ks", "x"), ("ylo", "yl"),
]


# First word of a Polish list entry -> English record names (plants and preparations)
PL_MANUAL = {
    "KONOPI": ["Cannabis"], "KOKA": ["Coca"], "MITRAGYNA": ["Kratom"], "SALVIA": ["Salvia divinorum"],
    "CATHA": ["Khat"], "ARGYREIA": ["Hawaiian baby woodrose", "Argyreia nervosa"], "CALEA": ["Calea zacatechichi"],
    "LEONOTIS": ["Leonotis leonurus"], "OPIUM": ["Opium"], "MAKOWEJ": ["Opium"], "PSYLOCYBINA": ["Psilocybin", "Psilocybin mushrooms"],
    "PSYLOCYNA": ["Psilocin", "Psilocybin mushrooms"], "Psylocyna": ["Psilocin", "Psilocybin mushrooms"],
    "MESKALINA": ["Mescaline"], "Meskalina": ["Mescaline"], "KATYNON": ["Cathinone"], "KATYNA": ["Cathine"],
    "TETRAHYDROKANNABINOLE": ["THC", "Delta-9-THC", "Tetrahydrocannabinol"], "DELTA-9-TETRAHYDROKANNABINOL": ["THC", "Tetrahydrocannabinol"],
    "KWAS": ["GHB"],
}


def display_name(e):
    """Readable name for a list entry without an English match."""
    inn = e.get("inn")
    if inn:
        toks = inn.split(" ")
        first = " ".join(toks[:2]) if len(toks) > 1 and re.match(r"^[\d,]+$", toks[1]) else toks[0]
        if re.search(r"[\d\-]", first):
            return first
        return first[:1] + first[1:].lower()
    n = (e.get("names") or ["?"])[0]
    toks = n.split(" ")
    return " ".join(toks[:2]) if len(toks) > 1 and re.match(r"^[\d,]+$", toks[1]) else toks[0]


def pl_to_en_guess(name):
    s = name.lower()
    for a, b in PL_TRANSLIT:
        s = s.replace(a, b)
    s = re.sub(r"yd$", "ide", s)
    s = re.sub(r"yna$", "ine", s)
    s = re.sub(r"ina$", "ine", s)
    s = re.sub(r"on$", "one", s)
    return s


GENERIC_NPS = [
    ("I-NPS", lambda ch, ps, n: any(c in ch for c in ("Substituted phenethylamines",)) or n.upper().startswith(("2C-", "25"))),
    ("II-NPS", lambda ch, ps, n: any("athinone" in c for c in ch)),
    ("III-NPS", lambda ch, ps, n: any(c in ch for c in ("Indazolecarboxamide", "Indolecarboxamide", "Naphthoylindole",
                                                          "Naphthoylindazole")) or ("Cannabinoid" in ps and "research-chemical" in ps)),
    ("IV-NPS", lambda ch, ps, n: "fentanyl" in n.lower() or "Anilidopiperidine" in ch),
    ("V-NPS", lambda ch, ps, n: any(c in ch for c in ("Benzodiazepines", "Thienodiazepines"))),
    ("VI-NPS", lambda ch, ps, n: "Substituted tryptamines" in ch),
    ("VII-NPS", lambda ch, ps, n: "Arylcyclohexylamines" in ch),
]

PL_GROUP_INFO = {
    "I-N": "środek odurzający grupy I-N", "II-N": "środek odurzający grupy II-N", "III-N": "preparat grupy III-N",
    "IV-N": "środek odurzający grupy IV-N", "I-P": "substancja psychotropowa grupy I-P",
    "II-P": "substancja psychotropowa grupy II-P", "III-P": "substancja psychotropowa grupy III-P",
    "IV-P": "substancja psychotropowa grupy IV-P", "NSP": "nowa substancja psychoaktywna",
}


def load_pl_controlled():
    p = os.path.join(ROOT, "scripts", "pl_controlled.json")
    if not os.path.exists(p):
        return None
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def pl_entry_candidates(e):
    """All name strings an entry may be known by."""
    c = []
    if e.get("inn"):
        c.append(e["inn"])
        c += e["inn"].split(" ")
    for n in e.get("names") or []:
        c.append(n)
        c += re.split(r"[ ,]+", n)
    out = []
    for x in c:
        x = x.strip(" ,;")
        if len(norm(x)) >= 3 and not re.fullmatch(r"(czyli|oraz|kwas|ester|sól|i)", x.lower()):
            out.append(x)
    return list(dict.fromkeys(out))


# ----------------------------------------------------------------------------- herbs

def load_herbal():
    p = os.path.join(ROOT, "scripts", "herbal_monographs.json")
    if not os.path.exists(p):
        return []
    with open(p, encoding="utf-8") as f:
        return json.load(f).get("items", [])


HERB_ALIASES = {  # EMA common name -> names used in recreational datasets
    "Kava-kava": ["Kava"], "St. John's Wort": ["St John's wort", "Hypericum"], "Valerian Root": ["Valerian"],
    "Hop strobile": ["Hops"], "Passion Flower": ["Passionflower"], "Ginkgo leaf": ["Ginkgo"],
    "Melissa leaf": ["Lemon balm"], "Lavender flower": ["Lavender"], "Cannabis flos": ["Cannabis"],
}
