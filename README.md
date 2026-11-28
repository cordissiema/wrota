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
| Erowid | links only | – |

## Structure
```
scripts/build_data.py     downloads + merges all sources -> site/data/*.json (stdlib only)
site/                     static site (index.html, app.js, i18n.js, style.css, data/)
.github/workflows/        deploy to GitHub Pages + weekly data refresh
```

## Run locally
```bash
python3 scripts/build_data.py            # ~15 min first time, cached afterwards in .cache/
python3 -m http.server 8000 -d site      # open http://localhost:8000
```
Optional: `export NCBI_API_KEY=...` speeds up PubMed requests (also usable as a GitHub secret).

## Deploy (free)
Push to GitHub, then Settings → Pages → Source: **GitHub Actions**. The workflow
deploys on every push and refreshes data every Monday.
