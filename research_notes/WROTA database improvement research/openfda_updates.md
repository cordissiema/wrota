# WROTA openFDA Research Updates - 2026-11-29

## Takeaway
Systematic sampling of priority psychoactive substances against the openFDA label API (updated 2026-11-27) reveals significant boxed warning updates across core opioid and stimulant drug classes (e.g., Codeine, Oxycodone, Morphine, Methylphenidate) occurring in late 2025. Many substances mapped to WROTA priority ATC codes are now monitored by the FDA with heightened safety warnings.

## Cited Findings
The following table summarizes recent major label changes for select priority substances:

| Substance | Boxed Warning | Recent Major Changes (Date) |
| --- | --- | --- |
| Codeine | Yes | Boxed Warning (12/2025) |
| Oxycodone | Yes | Boxed Warning (12/2025) |
| Morphine | Yes | Boxed Warning (12/2025) |
| Methylphenidate | Yes | Warnings & Precautions (09/2025) |
| Dextroamphetamine | Yes | Warnings & Precautions (09/2025) |
| Hydromorphone | Yes | Boxed Warning (12/2023) |
| Tramadol | Yes | Boxed Warning (10/2025) |
| Tizanidine | No | Indications/Dosage (11/2024) |

## Inferences, Gaps, and Next Steps
- **Inferences**: The FDA significantly updated core opioid and stimulant labels in Q4 2025. WROTA's current safety warnings likely need re-validation against these late-2025 standards to ensure users have access to current safety profiles.
- **Gaps**:
  - The search method relied on `generic_name`. Some substances (e.g., *phencyclidine*, *propoxyphene*) returned 404s, indicating either limited market availability or different openFDA naming conventions.
  - Systematic mapping of ATC codes to the full 4,600-substance database remains the primary bottleneck.
- **Next Steps**:
  1. Define a script to cross-reference WROTA's internal substance ID list against openFDA's mapping for better coverage.
  2. Review the specific textual content of the "Boxed Warning" updates from the late 2025 labels for the priority substances listed above.
  3. Determine the exact "last build date" for the WROTA database to filter for truly "new" vs "historical" safety updates.

---
*Research conducted via openFDA Drug Label API (https://api.fda.gov/drug/label.json). API limit: 1,000 requests/day. Data source last updated: 2026-11-27.*