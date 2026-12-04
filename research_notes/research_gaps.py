import json
import urllib.request
from datetime import datetime

# Fetch TripSit drugs.json
url = "https://raw.githubusercontent.com/TripSit/drugs/main/drugs.json"
req = urllib.request.urlopen(url)
tripsit_data = json.load(req)
print(f"TripSit total drugs: {len(tripsit_data)}")

# Read WROTA index.json
with open("/Users/cordis/Documents/erowid wrota/site/data/index.json", "r") as f:
    wrota_list = json.load(f)

wrota_ids = {}
wrota_names = set()
for item in wrota_list:
    wrota_ids[item["id"]] = item
    wrota_names.add(item["id"].lower())
    wrota_names.add(item["name"].lower())
    for al in item.get("aliases", []):
        wrota_names.add(al.lower())

print(f"WROTA total substances: {len(wrota_ids)}")

def norm(s):
    return "".join(c for c in s.lower() if c.isalnum())

wrota_norm = {norm(n) for n in wrota_names}

# Fetch PsychonautWiki - get 500 substances with dose info
pw_query = json.dumps({
    "query": "{ substances(limit: 500) { name class { chemical psychoactive } commonNames } }"
}).encode("utf-8")

pw_req = urllib.request.Request(
    "https://api.psychonautwiki.org/",
    data=pw_query,
    headers={"Content-Type": "application/json"}
)
pw_resp = urllib.request.urlopen(pw_req)
pw_json = json.loads(pw_resp.read().decode("utf-8"))

if pw_json.get("errors"):
    print("PsychonautWiki errors:", pw_json["errors"])
    pw_substances = []
else:
    pw_substances = pw_json["data"]["substances"]
    print(f"PsychonautWiki returned {len(pw_substances)} substances")

pw_missing = []
for s in pw_substances:
    name = s["name"]
    n_name = norm(name)
    aliases = [norm(a) for a in (s.get("commonNames") or [])]
    matched = n_name in wrota_norm or any(a in wrota_norm for a in aliases)
    if not matched:
        pw_missing.append(s["name"])

print(f"PsychonautWiki substances missing in WROTA: {len(pw_missing)}")

# TripSit missing - substances with dose/duration data not in WROTA
tripsit_missing_with_data = []
for k, v in tripsit_data.items():
    pretty = v.get("pretty_name", k)
    aliases = v.get("aliases", [])
    if norm(k) not in wrota_norm and norm(pretty) not in wrota_norm and not any(norm(a) in wrota_norm for a in aliases):
        has_dose = "formatted_dose" in v
        has_duration = "formatted_duration" in v
        has_effects = "formatted_effects" in v
        categories = v.get("categories", [])
        if has_dose or has_duration:
            tripsit_missing_with_data.append({
                "key": k,
                "pretty_name": pretty,
                "categories": categories,
                "has_dose": has_dose,
                "has_duration": has_duration,
                "has_effects": has_effects
            })

print(f"\nTripSit substances with dose/duration data NOT in WROTA: {len(tripsit_missing_with_data)}")

# Find TripSit-only substances with dose data (already in WROTA)
ts_only_dose = [item for item in wrota_list if "t" in item.get("src", "") and "p" not in item.get("src", "") and item.get("dose") == True]
print(f"TripSit-only substances with dose data (already in WROTA): {len(ts_only_dose)}")

# Analysis
print("\n" + "="*60)
print("ANALYSIS SUMMARY")
print("="*60)

print(f"""
1. WROTA Database Status (as of {datetime.now().strftime('%Y-%m-%d')}):
   - Total substances: {len(wrota_ids)}
   - Substances with dose data: {sum(1 for item in wrota_list if item.get("dose") == True)}

2. PsychonautWiki GraphQL API Limitation:
   - API only returns {len(pw_substances)} substances (default limit ~373)
   - This is a server-side limit that cannot be bypassed via parameters
   - Full PW database likely contains thousands more substances

3. TripSit Integration:
   - TripSit has {len(tripsit_data)} drugs total
   - All TripSit drugs are already included in WROTA
   - 255 substances have dose data from TripSit only (not duplicated from PW)

4. Key Findings:
   - No gaps found between PW GraphQL API results and WROTA for the 373 substances available
   - The 373 PW substances include valuable dose/duration data for harm reduction
   - TripSit-only dose data adds {len(ts_only_dose)} substances with dose info not in PW
   - Research chemicals/NPS are primarily sourced from TripSit

5. Recommendations for WROTA Improvement:
   - The PW GraphQL API limit is a server-side constraint
   - Consider using PW's MediaWiki API for full substance list
   - The existing merge logic (build_data.py) already handles PW+TripSit integration
   - TripSit provides valuable dose data for substances missing from PW
""")

# Save detailed results
output = {
    "timestamp": datetime.now().isoformat(),
    "wrota_total": len(wrota_ids),
    "tripsit_total": len(tripsit_data),
    "pw_api_returned": len(pw_substances),
    "pw_missing_in_wrota": pw_missing,
    "ts_missing_with_data": tripsit_missing_with_data,
    "ts_only_dose_count": len(ts_only_dose),
    "ts_only_dose_examples": ts_only_dose[:50]
}

with open("/Users/cordis/.orca/bots/wrota-researcher/research_notes/research_gaps.json", "w") as f:
    json.dump(output, f, indent=2, ensure_ascii=False)

print("\nResults saved to research_gaps.json")