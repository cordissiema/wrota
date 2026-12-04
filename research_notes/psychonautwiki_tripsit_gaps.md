# PsychonautWiki × TripSit × WROTA gap analysis

Date: 2026-11-29
Baseline: WROTA `site/data/index.json` (4,607 substances, build 2026-11-29)
Sources: PW GraphQL API, PW MediaWiki API (Category:Substance), TripSit drugs.json
Licenses: PW + TripSit are CC BY-SA 4.0 — compatible with WROTA.

## TL;DR

| Source | Count | Missing from WROTA |
|---|---|---|
| TripSit drugs.json | 555 | **0** — fully integrated |
| PW GraphQL API | 373 | **0** — fully integrated |
| PW wiki Category:Substance | 394 | **1 real substance: 7-OH (7-hydroxymitragynine)** — plus mitragynine, which is on no structured list |

WROTA's PW + TripSit intake is complete as of 2026-11-29. The only actionable gap found is the kratom-alkaloid pair: **mitragynine** and **7-OH (7-hydroxymitragynine)**. WROTA has *kratom* (the plant, oral gram doses from TripSit) but not its two actives as entries — the compounds that dominate current kratom harm-reduction and regulation coverage.

## 1. The "373 limit" is not a limit

Earlier assumption (server-side cap hiding more substances) is **disproven**:

- `substances(limit: 3000)` → 373
- `offset` works for slicing (offset 300 returns different substances, zero overlap with offset 0)
- walking offsets to exhaustion → exactly 373 unique
- `offset: 373` → empty

**373 is the complete GraphQL dataset.** No pagination bug, nothing hidden. WROTA's build (`limit: 3000` in `build_data.py`) already captures everything the API exposes.

Note: the API's sort order is not stable/alphabetical — pagination walks should dedupe by name, as done here.

## 2. PW wiki vs PW GraphQL: the API lags behind the wiki

PW uses Semantic MediaWiki. `action=query&list=categorymembers&cmtitle=Category:Substance` (with a proper User-Agent; a UA is mandatory — no UA → HTTP 418) returns **394 substance pages**, vs 373 in the GraphQL API.

The 22 wiki-only pages break down as:
- 15 class/concept pages (Acetylcholinesterase inhibitor, Alkaloid, Monoamine, Neurotransmitter, Hormone, Research chemicals, …), 3 experience-report pages, 3 endogenous compounds (Glutamate, Histamine, Substance P — arguable, not drugs of use)
- **1 real substance: 7-OH**

Implication: a weekly `Category:Substance` audit query catches new PW articles weeks/months before the GraphQL API indexes them. 7-OH proves this lag is real. Suggested audit (cheap, ~2 requests):

```
GET https://psychonautwiki.org/w/api.php?action=query&format=json
    &list=categorymembers&cmtitle=Category:Substance&cmlimit=max
User-Agent: <project UA>
```

Then diff normalized names against `index.json` (WROTA `norm()`).

## 3. The kratom-alkaloid gap (the actionable finding)

| Compound | PW GraphQL | PW wiki | TripSit | WROTA |
|---|---|---|---|---|
| kratom (plant) | — | — | ✅ oral grams: Light 0.5–1.5 g, Common 1.5–3 g, Strong 3–6 g | ✅ (has kratom / Mitragyna speciosa) |
| mitragynine | ❌ | ❌ | ❌ | ❌ |
| 7-hydroxymitragynine (7-OH) | ❌ | ✅ new article | ❌ | ❌ |

Why it matters: 7-OH is the potent mu-opioid partial agonist metabolite of mitragynine (CYP3A4), sold in concentrated derived products and under active FDA/state scheduling action — the exact profile where harm-reduction dose data is most needed and least available. Neither PW (no dose table on the 7-OH page yet — effects/interactions/warnings only) nor TripSit carries quantitative doses for either alkaloid.

Suggested additions to WROTA:
1. **7-OH entry** — source PW 7-OH article (CC BY-SA): effects, interaction warnings ("strictly avoid combining with other CNS depressants"), no-dose caveat. Mark `dose: false` until a sourced dose table exists.
2. **Mitragynine entry** — no PW/TripSit page; identity via PubChem (CID 17458), harm notes via published pharmacology reviews. Mark clearly as data-poor.
3. **Alias wiring**: add `7-OH`, `7-hydroxymitragynine`, `mitragynine` aliases cross-linked to/from the kratom entry so search surfaces them.

## 4. Data already flowing correctly

- 255 WROTA substances have dose data **exclusively** from TripSit (research chemicals not in PW's 373: 2-chloroephenidine, 2-MEC, 25T-2-NBOMe, 3-MeO-PCPy, …). No action needed — the TripSit channel is doing exactly its job.
- All 555 TripSit drugs matched WROTA via normalized name (key or `pretty_name` or any alias).

## Method / reproduction

- Script: `research_notes/research_gaps.py` (TripSit + GraphQL cross-ref)
- Data dumps: `pw_full_names.json` (373 API names), `pw_category_substance.json` (394 wiki names), `pw_wiki_not_api.json` (22 delta), `research_gaps.json` (summary)
- Normalization: WROTA `norm()` = lowercase, keep `[a-z0-9]` only
- MediaWiki API requires a User-Agent header; otherwise HTTP 418
