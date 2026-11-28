# Wrota: substance information (educational)

Static web app that compiles public harm-reduction data on psychoactive substances:
dose ranges per route, duration timelines, reported effects, toxicity, tolerance,
interactions and research literature. Interface in **Polish and English**.

> Educational project for a biology course. Not medical advice; dose ranges describe
> what sources report, not what is safe.

## Sources
| Source | Data | License |
|---|---|---|
| PsychonautWiki (GraphQL + MediaWiki API) | doses, durations, tolerance, effects, toxicity, interactions | CC BY-SA 4.0 |
| TripSit drugs DB (GitHub) | doses, combo chart with citations, detection, reagents | CC BY-SA 4.0 |
| Wikipedia EN/PL | summaries, Polish text | CC BY-SA 4.0 |
| PubChem | formula, molar mass, IUPAC name | public domain |
| PubMed (E-utilities) | publication counts, review articles | public metadata |
| Erowid | links only (URL index via Internet Archive) | – |
| Wikidata | medicine catalogue (ATC codes, Polish names) | CC0 |
| openFDA / DailyMed | official drug labels: indications, dosing, warnings, interactions | public domain |
| DDInter 2.0 | drug–drug interaction severity | CC BY-NC-SA 4.0 |
| EMA / HMPC | EU herbal monographs (posology, contraindications, interactions) | © EMA, source acknowledged |
| Dziennik Ustaw (Sejm ELI API) | Polish lists of controlled substances (I–IV-N, I–IV-P, NSP) | legal act |

## Structure
```
scripts/build_data.py           downloads + merges all sources -> site/data/*.json (stdlib only, weekly in CI)
scripts/medlib.py               medicines, DDInter, ATC mapping, Polish legal status (used by build_data.py)
scripts/parse_pl_controlled.py  Polish controlled-substance list PDF -> pl_controlled.json (manual, needs pypdf)
scripts/build_herbal.py         EMA herbal monographs -> herbal_monographs.json (manual, needs pypdf, openpyxl)
site/                     static site: app.js (search, substance pages, checker), profile.js (browser-only
                          profile, optional AES-GCM encryption), tolerance.js (tolerance estimator), i18n.js
.github/workflows/        deploy to GitHub Pages + weekly data refresh
```

## Run locally
```bash
python3 scripts/build_data.py            # ~15 min first time, cached afterwards in .cache/
python3 -m http.server 8000 -d site      # open http://localhost:8000
```
Optional: `export NCBI_API_KEY=...` speeds up PubMed; `export OPENFDA_API_KEY=...` lifts the openFDA limit of
1,000 requests/day (both also usable as GitHub secrets).

When a new consolidated Polish list is published (search the Sejm ELI API for
"wykazu substancji psychotropowych"), run `python3 scripts/parse_pl_controlled.py DU/<year>/<pos>`.

## Deploy (free)
Push to GitHub, then Settings → Pages → Source: **GitHub Actions**. The workflow
deploys on every push and refreshes data every Monday.
