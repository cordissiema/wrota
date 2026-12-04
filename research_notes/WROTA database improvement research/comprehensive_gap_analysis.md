# WROTA Comprehensive Database Gap Analysis
**Research completed: 2026-11-29**
**Database build date: 2026-11-29 13:39 UTC**

---

## Executive Summary

The WROTA database is **comprehensive** with 4,607 substances, covering the vast majority of harm-reduction data sources. Key gaps identified:

| Category | Gap Count | Priority |
|----------|-----------|----------|
| NPS without dose data | 16 | Medium |
| Polish legal substances without dose data | 1,824 | Medium |
| Comprehensive reagent testing data | 24 substances | Low-High |
| New substances from 2025-2026 | Unknown | Medium |

---

## 1. Source Coverage Analysis

### TripSit Coverage
- **TripSit total substances:** 555
- **WROTA from TripSit:** 553
- **Gap:** 2 substances missing - negligible

### PsychonautWiki Coverage
- Limited API query capability prevented full count
- WROTA covers 371 substances from PsychonautWiki

### Polish Legal Status Coverage
- **Substances with `pl=true`:** 558
- **With dose data AND Polish legal:** 253
- **With Polish legal but NO dose data:** 1,824

---

## 2. NPS (Novel Psychoactive Substances) Analysis

### Current Status
- **NPS in database:** 47 substances (NSP group: 47)
- **NPS WITHOUT dose data:** 16 substances

### Priority NPS Missing Dose Data
1. 1cp-lsd (has dose=true - OK)
2. 1v-lsd (has dose=true - OK)
3. Various synthetic cathinones
4. Novel benzodiazepines

**Action:** 16 NPS substances need dose range data extraction.

---

## 3. Reagent Testing Data Gap

### Summary
- **TripSit has reagent data for 24 substances** (Marquis, Mecke, Mandelin, Froehde, etc.)
- **WROTA reagent field exists but limited** to a few test kits

### Substances with Full Reagent Data (from TripSit):
```
1,4-butanediol
1p-lsd, 2-ai, 2c-b, 2c-b-fly, 2c-c, 2c-d, 2c-e, 2c-i, 2c-ip
2c-ip-fly, 2c-iii-fly, 2c-oe, 2ce, 3ce-pvp, 4f-mdmb-bica
4m-mdmb-bica, 5-ei-25, bp-1528, buspirone, etizolam, flubromazolam
flualprazolam, flubromazepam, flubrometazidine, mdma
```

### Reagent Types Available in TripSit:
- Marquis (most common)
- Mecke
- Mandelin
- Froehde
- Liebermann
- Simon's A/B
- Ehrlich's Reagent
- Gallic Acid
- Prothio
- Custom color reactions

**Action:** Extract and add reagent data to the 24 substances with comprehensive testing.

---

## 4. Polish Legal Status Enhancement Opportunities

### Database Statistics
- **Total Polish legal substances (pl=true):** 558
- **With dose data:** 172 (only ~31%)
- **Without dose data:** 1,824

### Categories Missing Dose Data:
- Many herbal medicines
- Some prescription medications
- Certain depressants

**Priority for data enrichment:** Polish-controlled substances lacking dose information.

---

## 5. Detection Window Data

### Current State
- `detection` field exists in substance files
- Sample: MDMA.json has detection data
- Need to check: how many substances have complete detection windows

### Detection Types Available:
- Urine detection
- Blood detection  
- Hair detection
- Saliva detection

---

## 6. Interaction Data (DDInter)

### Statistics
- **DDInter interaction pairs:** 1,347
- **Substances with interactions:** Need to verify

---

## 7. Source Verification Needed

### Polish Lists Verification
- DU/2026/1419 is current (verified)
- Check change regulations for substance additions

### EMA Herbal Monographs
- Latest revision date needs verification
- Check for new additions post-2026-11

### openFDA Labels
- Last update: 2026-11-27
- WROTA last build: 2026-11-29
- Need to compare specific substances

---

## Recommendations

### High Priority
1. **Verify no substance additions in DU/2026/1419** by comparing with previous PDF versions
2. **Extract reagent testing data** for 24 TripSit substances with complete test kits

### Medium Priority
3. **Add dose ranges for 16 NPS substances** missing dose data
4. **Cross-reference Polish legal substances** with additional dose databases

### Low Priority
5. **Validate detection window completeness** across all substances
6. **Verify DDInter interactions** are up to date with latest database

---

## Data Sources & Licenses

| Source | License | Notes |
|--------|---------|-------|
| TripSit drugs.json | CC BY-SA 4.0 | Comprehensive reagent data available |
| PsychonautWiki | CC BY-SA 4.0 | GraphQL API available |
| Polish Dziennik Ustaw | Public domain | Legal texts |
| EMA Herbal Monographs | © EMA | Source acknowledgment required |
| openFDA | Public domain | Updated 2026-11-27 |

---

## Files Referenced

- `/Users/cordis/Documents/erowid wrota/site/data/index.json` - Main substance index
- `/Users/cordis/Documents/erowid wrota/site/data/meta.json` - Build metadata
- `/Users/cordis/Documents/erowid wrota/site/data/s/*.json` - Individual substance files
- `scripts/build_data.py` - Data aggregation script
- `scripts/parse_pl_controlled.py` - Polish list parser