# WROTA Database Improvement Research: Reagent Testing Color Chart Data

**Research Date:** 2026-11-29/30  
**Researcher:** WROTA Researcher  
**Target:** Identify authoritative, license-compatible sources for reagent testing color data (Marquis, Mecke, Mandelin, Froehde, Simon's A/B, Ehrlich, Hofmann, Liebermann, Prothio, etc.) to populate WROTA's `reagents` field for ~4,600 substances.

---

## Executive Summary (Takeaway)

**Only 41 of 4,661 WROTA substances currently have any reagent data.**  
**Critical licensing finding:** TripSit's `drugs.json` (primary current source for 25 substances) uses **PolyForm Noncommercial 1.0.0**, NOT CC BY-SA 4.0 — **incompatible** with WROTA's licensing requirements.  
**Three license-compatible sources identified:**
1. **NIJ Standard 0604.01** (US Government, public domain) — 97 substance-reagent pairs with Munsell/ISCC-NIST colors
2. **Wikipedia reagent articles** (CC BY-SA 4.0) — structured tables for Marquis, Mecke, Mandelin, Froehde, Liebermann
3. **PsychonautWiki substance pages** (CC BY-SA 4.0) — comprehensive per-substance reagent tables (9 reagents each)

**Recommended path:** Build WROTA's reagent dataset primarily from NIJ 0604.01 (public domain, authoritative, standardized colors) + Wikipedia/ PsychonautWiki (CC BY-SA 4.0, broader substance coverage). Do **not** use TripSit data directly.

---

## Cited Findings

### 1. Current WROTA State (4661 substances)

| Metric | Count |
|--------|-------|
| Total substances | 4,661 |
| With reagent data (any) | 41 |
| — Structured dict (multi-reagent) | 25 (from TripSit enrichment) |
| — Marquis-only strings | 16 (from TripSit `properties.marquis` single field) |
| Empty `{}` dict artifacts | 52 |
| No reagents field / `null` | 4,568 |

**Substances with structured reagent data (25):**
1,4-butanediol, 1p-lsd, 2-ai, 25b-nbome, 25c-nbome, 25d-nbome, 25e-nbome, 25h-nbome, 25i-nbf, 25i-nbome, 25ip-nbome, 25n-nbome, 2c-b, 2c-b-fly, 2c-c, 2c-d, 2c-e, 2c-i, 2c-ip, 2c-p, 2c-t-2, 2c-t-21, 2c-t-4, 2c-t-7, plus 1-4-butanediol (duplicate ID)

**Substances with Marquis-only strings (16):**
2-fma, cocaine, codeine, dmt, dob, heroin, lsd, mda, mdma, mdpv, mescaline, methamphetamine, methylone, methylphenidate, opium, oxycodone

### 2. TripSit `drugs.json` License Analysis

- **Repository:** https://github.com/TripSit/drugs
- **Actual license file:** PolyForm Noncommercial License 1.0.0 (https://polyformproject.org/licenses/noncommercial/1.0.0)
- **Key restriction:** "Any noncommercial purpose is a permitted purpose" — commercial use prohibited; educational/research/charitable use permitted
- **WROTA incompatibility:** WROTA is an educational harm-reduction project; however, PolyForm NC 1.0.0 is a **non-standard, non-CC license** that restricts downstream redistribution and derivative works more narrowly than CC BY-SA 4.0. The WROTA README incorrectly claims "CC BY-SA 4.0" for TripSit data.
- **24 substances** in TripSit have `properties['test-kits']` field with multi-reagent data (Marquis, Mecke, Mandelin, Froehde, Liebermann, Simon's, Ehrlich, Gallic Acid)

### 3. NIJ Standard 0604.01 — **Public Domain** ✓

- **Title:** "Color Test Reagents/Kits for Preliminary Identification of Drugs of Abuse"
- **Standard:** NIJ Standard–0604.01 (Law Enforcement and Corrections Standards and Testing Program)
- **Source:** https://www.ojp.gov/pdffiles1/nij/183258.pdf (US DOJ, Office of Justice Programs)
- **License:** U.S. Government work — **public domain** (17 USC § 105)
- **Reagents defined (A.1–A.12):**
  - A.1: Cobalt Thiocyanate (Scott test)
  - A.2: Dille-Koppanyi (barbiturates)
  - A.3: Duquenois-Levine (cannabis)
  - A.4: Mandelin
  - A.5: Marquis
  - A.6: Nitric Acid
  - A.7: Para-DAB (Ehrlich's reagent)
  - A.8: Ferric Ferricyanide
  - A.9: Froehde
  - A.10: Mecke
  - A.11: Simon's
  - A.12: Zwikker
- **Data extracted:** 97 substance-reagent-color triples with ISCC-NIST color names + Munsell notations
- **Coverage:** Cocaine, heroin, amphetamine, methamphetamine, MDMA, MDA, ketamine, barbiturates, benzodiazepines, opioids, cathinones, PCP, LSD (partial), cannabinoids
- **Format:** Standardized color names (e.g., "Strong greenish blue 5B 5/10", "Deep bluish green 2.5BG 3/8") — machine-parseable, interoperable

### 4. Wikipedia Reagent Articles — **CC BY-SA 4.0** ✓

| Article | URL | Reagents Covered | Table Format |
|---------|-----|------------------|--------------|
| Marquis reagent | https://en.wikipedia.org/wiki/Marquis_reagent | MDMA/MDA, amphetamine/methamphetamine, 2C-B, DXM, 25x-NBOMe, 2C-x, βk-2C-B, DOB, 2-FMA, 4F-MPH, 5-EAPB, 5-MeO-MiPT | Substance \| Color \| Time (s) \| Notes |
| Mecke reagent | https://en.wikipedia.org/wiki/Mecke_reagent | Chlorpromazine, codeine, heroin, DMMA, doxepin, LSD, MDA, mescaline, morphine, opium, oxycodone, propoxyphene, PMMA/PMA, sugar | Substance \| Color |
| Mandelin reagent | https://en.wikipedia.org/wiki/Mandelin_reagent | 2C-T-7, acetaminophen, benzphetamine, chlorpromazine, cocaine, codeine, amphetamine, methamphetamine, heroin, MDMA, MDA, ketamine, mescaline, methadone, methylphenidate, morphine, opium, oxycodone, procaine, propoxyphene, psilocybin, PMMA/PMA | Substance \| Color |
| Froehde reagent | https://en.wikipedia.org/wiki/Froehde_reagent | Amphetamine, cathinone, methcathinone, 4-MMC, 3-FMC, MDMA, methylone, MDPV, butylone, 3,4-DMMC, naphyrone, PMA, PMMA, 4-MeO-PCP | Substance \| Color |
| Liebermann reagent | https://en.wikipedia.org/wiki/Liebermann_reagent | Alprazolam, cocaine, morphine, atropine, yohimbine, PMA/PMMA, MDMA, amphetamine, methamphetamine, 4-FA, cathinone, methcathinone, 4-MMC | Substance \| Color |
| Ehrlich's reagent | https://en.wikipedia.org/wiki/Ehrlich%27s_reagent | (table not found in scrape) | — |
| Simon's reagent | https://en.wikipedia.org/wiki/Simon%27s_reagent | (table not found in scrape) | — |
| Zwikker reagent | https://en.wikipedia.org/wiki/Zwikker_reagent | (table not found in scrape) | — |

**Note:** Wikipedia tables are human-curated, citation-backed, and cover the most common recreational substances.

### 5. PsychonautWiki — **CC BY-SA 4.0** ✓

- **License confirmation:** https://psychonautwiki.org/wiki/Copyrights → "Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)"
- **Data structure:** Each substance page has a comprehensive reagent table with 9 columns:
  - Marquis, Mecke, Mandelin, Liebermann, Froehde, Robadope, Ehrlich, Hofmann, Simon's
- **Example (LSD):** No reaction (Marquis/Mecke/Mandelin/Liebermann/Froehde/Robadope), **Pink–Purple–Blueish (slow)** (Ehrlich), **Blue** (Hofmann), No reaction (Simon's)
- **Coverage:** ~300+ substance pages, each with full 9-reagent panel
- **Access:** HTML scraping required (no public API with reagent data); Semantic MediaWiki backend potentially queryable
- **Advantage:** Broadest substance coverage for novel psychoactive substances (NPS), research chemicals, and psychedelics

### 6. Other Sources Investigated

| Source | Status | License | Notes |
|--------|--------|---------|-------|
| DanceSafe reagent charts | PDF only, no machine-readable data | Nonprofit educational | US harm-reduction org; charts in PDF format only |
| Erowid reagent testing pages | Archived only, sparse coverage | Erowid terms (non-commercial) | Many substance pages not archived; `*_testing.shtml` often 404 |
| LSD.no | Domain redirects to Norwegian electrician | N/A | Not the harm-reduction database |
| Netherlands Forensic Institute (RIVM) drug checking | Data portal exists, no open reagent CSV found | Dutch government | `data.rivm.nl` search API returned no reagent datasets |
| UK NPIS (National Poisons Information Service) | No public reagent database found | NHS Crown copyright | Clinical tox guidelines only, not color charts |
| Reddit r/TheMassiveGlassShelf | No public data dump found | User content | Community-sourced, no license clarity |
| PubChem | No reagent color data | Public domain | Chemical properties only |
| UNODC Recommended Methods | PDF documents | UN copyright | Lab methods (GC/MS, IR), not field reagent colors |
| ProReagent.net | Site unresponsive | Unknown | Previously a community reagent DB |

---

## Inferences

### 1. NIJ 0604.01 is the **gold standard** for license-compatible foundational data
- Public domain, government-published, forensically validated
- Standardized Munsell/ISCC-NIST colors enable computational comparison and UI rendering
- Covers core drugs of abuse (cocaine, heroin, amphetamines, MDMA, ketamine, opioids, barbiturates, cannabinoids)
- **Gap:** Limited coverage of novel psychedelics (2C-x, NBOMe, tryptamines), dissociatives (3-MeO-PCP analogs), and newer NPS

### 2. Wikipedia + PsychonautWiki fill the NPS/psychedelic gap under CC BY-SA 4.0
- Wikipedia: well-curated tables for common recreational drugs, citation-traceable
- PsychonautWiki: only source with systematic 9-reagent panels for hundreds of NPS/RCs
- Both are CC BY-SA 4.0 → compatible with WROTA's licensing

### 3. Current WROTA pipeline incorrectly imports TripSit data
- `scripts/build_data.py:1120` maps `ts_props.get("marquis")` (single string) → `reagents` field
- This produces the 16 Marquis-only string entries
- The structured 25-substance enrichment in `tripsit_reagents_2026.json` was a one-off manual import
- **Action needed:** Replace TripSit-derived data with NIJ + Wikipedia + PsychonautWiki pipeline

### 4. Reagent data model in WROTA needs normalization
- Current: mixed `string` (Marquis-only) and `dict` (multi-reagent) and `null` and `{}` empty
- Target: consistent `dict` with keys for each reagent (Marquis, Mecke, Mandelin, Froehde, Liebermann, Simon's, Ehrlich, Hofmann, Robadope, Zwikker, Cobalt Thiocyanate, Dille-Koppanyi, Duquenois-Levine)
- Missing reagents → `"Not tested"` or omit key (not `"No reaction"` unless confirmed)

### 5. Color representation strategy
- NIJ provides Munsell notations (e.g., `5B 5/10`) → convertible to sRGB/HEX for UI
- Wikipedia/PsychonautWiki use descriptive names ("Yellow > Green", "Orange to black") → map to standardized palette
- Recommendation: Store both `raw_text` (source string) and `munsell`/`hex` where available

---

## Gaps & Missing Data

### Substances in WROTA with **zero reagent data** (priority targets)
Top 50 by clinical/epidemiological relevance:
- **Classical psychedelics:** psilocybin, psilocin, 4-AcO-DMT, 4-HO-MET, 4-HO-DET, 5-MeO-DMT, 5-MeO-MiPT, DPT, MiPT, ETH-LAD, AL-LAD, PRO-LAD, LSZ, ALD-52
- **Dissociatives:** 3-MeO-PCP, 3-MeO-PCE, 3-HO-PCP, 3-HO-PCE, DCK, 2-FDCK, O-PCE, DMXE, MXPr, MXiPr, 3-MeO-PCMo
- **Empathogens/entactogens:** 5-MAPB, 6-APB, 5-APB, 5-APDB, 4-FA, 3-FA, 2-FA, MDAI, MMAI
- **Stimulants (cathinones):** 3-MMC, 4-MMC, 4-CMC, 3-CMC, 4-FMC, α-PVP, α-PHP, α-PiHP, MDPV, hexen, NEP, eutylone
- **NBOMe series:** 25B-NBOMe, 25C-NBOMe, 25D-NBOMe, 25E-NBOMe, 25H-NBOMe, 25I-NBOMe (some in TripSit but not WROTA)
- **2C-x series:** 2C-B-FLY, 2C-C, 2C-D, 2C-E, 2C-I, 2C-P, 2C-T-2, 2C-T-4, 2C-T-7 (some in TripSit)
- **Benzodiazepines (RC):** etizolam, flualprazolam, flubromazolam, clonazolam, diclazepam, bromazolam
- **Opioids (RC):** isotonitazene, metonitazene, protonitazene, brorphine, U-47700, AH-7921
- **Cannabinoids (synthetic):** MDMB-4en-PINACA, ADB-BUTINACA, 4F-MDMB-BINACA, 5F-MDMB-PICA

### Reagents with **no coverage** in current WROTA
- **Hofmann reagent** (specific for indoles/tryptamines — blue/green for psilocin, LSD)
- **Robadope reagent** (secondary amine test)
- **Cobalt Thiocyanate (Scott)** (cocaine, PCP, ketamine)
- **Dille-Koppanyi** (barbiturates)
- **Duquenois-Levine** (cannabis)
- **Zwikker** (barbiturates, some opioids)
- **Nitric Acid** (broad screening)
- **Ferric Ferricyanide** (specific opioids)

### Licensing gaps
- **TripSit data cannot be used** (PolyForm NC 1.0.0)
- **DanceSafe PDFs** — no machine-readable license statement found; assume restrictive
- **Erowid data** — non-commercial terms, not CC-licensed
- **Reddit community data** — no clear license, likely incompatible

---

## Recommended Implementation Plan

### Phase 1: NIJ 0604.01 Import (Week 1)
1. Parse the 97 substance-reagent pairs from extracted `nij183258.txt`
2. Map NIJ substance names → WROTA `id` (fuzzy match on systematic names, CAS, PubChem CID)
3. Convert Munsell → sRGB/HEX for UI display (use `coloraide` or similar)
4. Populate `reagents` dict with keys: `Marquis`, `Mandelin`, `Mecke`, `Froehde`, `Simon's`, `Ehrlich`, `Zwikker`, `Cobalt Thiocyanate`, `Dille-Koppanyi`, `Duquenois-Levine`, `Nitric Acid`
5. Add `source: "NIJ 0604.01"` and `munsell` fields per reagent

### Phase 2: Wikipedia Tables Import (Week 1-2)
1. Scrape 5 reagent article tables (Marquis, Mecke, Mandelin, Froehde, Liebermann)
2. Normalize substance names → WROTA IDs
3. Merge with Phase 1 data (Wikipedia supplements NIJ for substances not in NIJ)
4. Add `source: "Wikipedia (CC BY-SA 4.0)"` per reagent entry

### Phase 3: PsychonautWiki Import (Week 2-3)
1. Build list of WROTA substances missing reagent data
2. Scrape PsychonautWiki substance pages for those IDs (rate-limited, respectful)
3. Extract 9-reagent table per substance
4. Merge, preferring NIJ for overlapping substances (authoritative standard), PsychonautWiki for NPS/RCs
5. Add `source: "PsychonautWiki (CC BY-SA 4.0)"`

### Phase 4: Normalization & Validation (Week 3)
1. Unify `reagents` field to consistent dict schema
2. Add `reagent_sources` metadata object tracking provenance per reagent per substance
3. Generate color swatches (HEX) from Munsell/descriptive names
4. QA: spot-check 50 substances against published charts

### Phase 5: Ongoing Maintenance
- Monthly: check NIJ for updates (rare), Wikipedia/PsychonautWiki for new substance pages
- Add `last_reagent_update` timestamp to substance records
- Document imputation rules for "No reaction" vs "Not tested"

---

## Appendix: NIJ 0604.01 Reagent Mapping to WROTA Keys

| NIJ Code | NIJ Name | WROTA Key | Notes |
|----------|----------|-----------|-------|
| A.1 | Cobalt Thiocyanate | `cobalt_thiocyanate` | Scott test; cocaine, opioids, PCP |
| A.2 | Dille-Koppanyi | `dille_koppanyi` | Barbiturates |
| A.3 | Duquenois-Levine | `duquenois_levine` | Cannabis |
| A.4 | Mandelin | `mandelin` | Broad |
| A.5 | Marquis | `marquis` | Broad (primary screen) |
| A.6 | Nitric Acid | `nitric_acid` | Broad |
| A.7 | Para-DAB (Ehrlich) | `ehrlich` | Indoles (LSD, psilocin, DMT) |
| A.8 | Ferric Ferricyanide | `ferric_ferricyanide` | Specific opioids |
| A.9 | Froehde | `froehde` | Broad, good for cathinones |
| A.10 | Mecke | `mecke` | Broad, good for opioids |
| A.11 | Simon's | `simons` | Secondary amines (MDMA vs MDA) |
| A.12 | Zwikker | `zwikker` | Barbiturates, some opioids |

---

## Appendix: License Compatibility Matrix

| Source | License | WROTA Compatible? | Attribution Required? | Commercial Use? |
|--------|---------|-------------------|----------------------|-----------------|
| NIJ 0604.01 | Public Domain (US Gov) | ✅ Yes | No (courtesy: "Source: NIJ 0604.01") | ✅ Yes |
| Wikipedia reagent tables | CC BY-SA 4.0 | ✅ Yes | Yes (link to article) | ✅ Yes (with ShareAlike) |
| PsychonautWiki | CC BY-SA 4.0 | ✅ Yes | Yes (link to page) | ✅ Yes (with ShareAlike) |
| TripSit drugs.json | PolyForm NC 1.0.0 | ❌ No | N/A | ❌ No |
| DanceSafe PDFs | Unclear/Nonprofit | ❌ Unknown | N/A | ❌ Likely no |
| Erowid | Custom non-commercial | ❌ No | N/A | ❌ No |
| Reddit r/TheMassiveGlassShelf | User content / none | ❌ No | N/A | ❌ Unknown |

---

## Files Generated During Research

- `/tmp/nij183258.pdf` — Original NIJ standard PDF
- `/tmp/nij183258.txt` — Full text extraction
- `/tmp/tripsit_testkits.json` — TripSit test-kits data (24 substances)
- `/Users/cordis/Documents/erowid wrota/scripts/tripsit_reagents_2026.json` — Prior manual enrichment (24 substances, mislabeled CC BY-SA 4.0)
- WROTA substance JSONs: `/Users/cordis/Documents/erowid wrota/site/data/s/*.json` (4661 files)

---

*End of research document. Ready for implementation handoff to WROTA data pipeline.*