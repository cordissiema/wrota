/* Wrota – tolerance estimator ("I've used it before").
   Hybrid policy (agreed design):
   - all substances: estimated remaining tolerance (%) and days until baseline
   - classic psychedelics only (lysergamides, psilocybin/4-substituted tryptamines, mescaline): dose-equivalence
     estimate, shown only when tolerance <= 50 % and the result stays within the documented "strong" range
   - opioids, benzodiazepines, alcohol, GHB/GBL, barbiturates, gabapentinoids, Z-drugs: never a dose suggestion;
     loss-of-tolerance warning instead
   Model: tolerance level T0 after the reported pattern (heuristic), exponential decay with the half-time from
   PsychonautWiki, reaching ~0 at the documented "back to baseline" time. */
(() => {
  "use strict";
  const A = () => window.WrotaAPI;

  const STR = {
    en: {
      used: "I've used it before",
      needProfile: "The estimate is based on your profile: when you last used this substance and how often. Your profile stays in this browser only.",
      goProfile: "Open my profile", notInProfile: "This substance is not on your profile list yet. Add it to estimate your tolerance.",
      lastUseDate: "Last use", freq: "How often", addToProfile: "Add to my profile",
      addHint: "You can add the dose and other details later in",
      editInProfile: "edit", needLastUse: "Add the date of last use in your profile to see an estimate.",
      lockedHint: "Unlock your profile to see the tolerance estimate.",
      when: "Last use", whenN: "How long ago", hours: "hours ago", days: "days ago", weeks: "weeks ago",
      lastDose: "Last dose", pattern: "Pattern of use before that",
      pat: { once: "Only once", consec: "Several days in a row", monthly: "A few times in the last month", weekly: "About weekly", multiweek: "Several times a week", daily: "Daily" },
      howLong: "For how many weeks (regular use)",
      title: "Estimated tolerance",
      remaining: (p) => `Estimated remaining tolerance: ~${p}%`,
      baseline: (d) => d <= 0 ? "Tolerance has most likely returned to baseline." : `Estimated time until baseline: ~${d} more day${d === 1 ? "" : "s"}.`,
      noData: "There is no tolerance data for this substance in the sources, so no estimate can be made.",
      noTol: "According to PsychonautWiki, tolerance to this substance does not appear to develop in the usual way.",
      eqTitle: "Dose equivalence (classic psychedelics only)",
      eq: (x, y, u) => `To feel roughly like ${x} ${u} would at baseline, an estimated ~${y} ${u} may be needed now.`,
      eqNoDose: "Enter the dose you are considering in the classifier above to see an equivalence estimate.",
      eqTooHigh: (d) => `Tolerance is still too high for a meaningful estimate. Raising the dose makes the experience longer and less predictable rather than restoring it. Waiting ~${d} day${d === 1 ? "" : "s"} is the reliable way to reset tolerance.`,
      eqOverStrong: "The estimate would exceed the documented strong range for this route, so it is not shown. Waiting is the safer way to reset tolerance.",
      eqCaveat: "Psychedelic tolerance is well documented (LSD: partial tolerance on day 2, near-complete by day 3 of daily use; it disappears within days) and LSD, psilocybin and mescaline are cross-tolerant. The numbers here are a rough model, not a measurement.",
      depTitle: "No dose suggestion for this substance",
      depText: "For opioids, benzodiazepines, alcohol, GHB/GBL, barbiturates and similar depressants, tolerance to the desired effect develops faster than tolerance to the dangerous ones (sedation, breathing). Increasing the dose to compensate for tolerance is a common path to overdose, so this tool never suggests a higher dose.",
      lossTitle: "⚠ Loss of tolerance",
      loss: (p, d) => `After ${d} day${d === 1 ? "" : "s"} without use, an estimated ~${p}% of your tolerance is gone. A dose you used to take regularly can now cause an overdose.`,
      lossOpioid: "The risk of fatal opioid overdose is 3–8 times higher in the first two weeks after release from prison, largely due to lost tolerance.",
      lossAdvice: "If you use again after a break: start far lower than before, never use alone and avoid mixing depressants.",
      lossNaloxone: "Keep naloxone available – it reverses opioid overdose.",
      withdrawal: "Stopping benzodiazepines, alcohol, GHB/GBL or barbiturates abruptly after regular use can cause dangerous withdrawal, including seizures. Reducing the dose gradually with a doctor is much safer.",
      mdma: "MDMA: redosing does not restore the original effect, while blood levels keep rising because MDMA inhibits its own metabolism (CYP2D6). Higher or repeated doses mainly add toxicity (overheating, hyponatraemia, neurotoxicity). Long intervals between uses (often recommended: 1–3 months) reduce harm.",
      stim: "Stimulants: compensating for tolerance with higher doses increases strain on the heart and blood vessels and the risk of psychosis, without fully restoring the effect.",
      generic: "Compensating for tolerance with higher doses increases the risk of side effects. Waiting until baseline is the safer option.",
      cross: (list) => `Cross-tolerance with: ${list}. Recent use of related substances also counts.`,
      model: "How this is calculated",
      modelText: (h, z, t0) => `Starting tolerance after the reported pattern: ~${t0}% (heuristic). Decay: halves every ~${h} day${h === 1 ? "" : "s"}, back to baseline after ~${z} days (PsychonautWiki). Individual tolerance varies a lot – treat this as a rough illustration for education.`,
      refs: "Sources",
      fromProfile: "From your profile:",
    },
    pl: {
      used: "Używałem/am tego wcześniej",
      needProfile: "Szacowanie opiera się na Twoim profilu: kiedy ostatnio używałeś/aś tej substancji i jak często. Profil zostaje wyłącznie w tej przeglądarce.",
      goProfile: "Otwórz mój profil", notInProfile: "Tej substancji nie ma jeszcze na liście w Twoim profilu. Dodaj ją, aby oszacować tolerancję.",
      lastUseDate: "Ostatnie użycie", freq: "Jak często", addToProfile: "Dodaj do mojego profilu",
      addHint: "Dawkę i inne szczegóły możesz uzupełnić później w",
      editInProfile: "edytuj", needLastUse: "Uzupełnij datę ostatniego użycia w profilu, aby zobaczyć szacunek.",
      lockedHint: "Odblokuj profil, aby zobaczyć szacowanie tolerancji.",
      when: "Ostatnie użycie", whenN: "Ile czasu temu", hours: "godzin temu", days: "dni temu", weeks: "tygodni temu",
      lastDose: "Ostatnia dawka", pattern: "Wcześniejszy sposób używania",
      pat: { once: "Tylko raz", consec: "Kilka dni z rzędu", monthly: "Kilka razy w ostatnim miesiącu", weekly: "Mniej więcej co tydzień", multiweek: "Kilka razy w tygodniu", daily: "Codziennie" },
      howLong: "Przez ile tygodni (regularne używanie)",
      title: "Szacowana tolerancja",
      remaining: (p) => `Szacowana pozostała tolerancja: ~${p}%`,
      baseline: (d) => d <= 0 ? "Tolerancja najprawdopodobniej wróciła do punktu wyjścia." : `Szacowany czas do powrotu do punktu wyjścia: jeszcze ~${d} ${d === 1 ? "dzień" : "dni"}.`,
      noData: "Źródła nie zawierają danych o tolerancji na tę substancję, więc nie można jej oszacować.",
      noTol: "Według PsychonautWiki tolerancja na tę substancję nie rozwija się w typowy sposób.",
      eqTitle: "Równoważnik dawki (tylko klasyczne psychodeliki)",
      eq: (x, y, u) => `Aby odczuć mniej więcej to, co ${x} ${u} dałoby bez tolerancji, teraz może być potrzebne ok. ${y} ${u}.`,
      eqNoDose: "Wpisz rozważaną dawkę w klasyfikatorze powyżej, aby zobaczyć szacunkowy równoważnik.",
      eqTooHigh: (d) => `Tolerancja jest wciąż zbyt wysoka na sensowne oszacowanie. Większa dawka wydłuża doświadczenie i czyni je mniej przewidywalnym, zamiast je przywrócić. Odczekanie ok. ${d} ${d === 1 ? "dnia" : "dni"} to pewny sposób na zresetowanie tolerancji.`,
      eqOverStrong: "Wynik przekroczyłby udokumentowany zakres dawki silnej dla tej drogi podania, więc nie jest pokazywany. Bezpieczniej jest odczekać.",
      eqCaveat: "Tolerancja na psychodeliki jest dobrze udokumentowana (LSD: częściowa tolerancja drugiego dnia, niemal całkowita trzeciego dnia codziennego przyjmowania; znika w ciągu kilku dni), a LSD, psylocybina i meskalina wykazują tolerancję krzyżową. Liczby to przybliżony model, nie pomiar.",
      depTitle: "Brak sugestii dawki dla tej substancji",
      depText: "W przypadku opioidów, benzodiazepin, alkoholu, GHB/GBL, barbituranów i podobnych depresantów tolerancja na pożądane działanie rozwija się szybciej niż na działania groźne (sedacja, oddychanie). Zwiększanie dawki, by „przebić” tolerancję, to częsta droga do przedawkowania, dlatego to narzędzie nigdy nie sugeruje większej dawki.",
      lossTitle: "⚠ Utrata tolerancji",
      loss: (p, d) => `Po ${d} ${d === 1 ? "dniu" : "dniach"} bez używania zniknęło szacunkowo ok. ${p}% Twojej tolerancji. Dawka, którą wcześniej przyjmowałeś/aś regularnie, może teraz spowodować przedawkowanie.`,
      lossOpioid: "Ryzyko śmiertelnego przedawkowania opioidów jest 3–8 razy wyższe w pierwszych dwóch tygodniach po wyjściu z więzienia, głównie z powodu utraty tolerancji.",
      lossAdvice: "Jeśli wracasz po przerwie: zacznij od znacznie mniejszej dawki niż wcześniej, nigdy nie używaj w samotności i nie łącz depresantów.",
      lossNaloxone: "Miej przy sobie nalokson – odwraca skutki przedawkowania opioidów.",
      withdrawal: "Nagłe odstawienie benzodiazepin, alkoholu, GHB/GBL lub barbituranów po regularnym używaniu może wywołać groźny zespół odstawienny, w tym napady drgawkowe. Stopniowe zmniejszanie dawki pod opieką lekarza jest znacznie bezpieczniejsze.",
      mdma: "MDMA: ponowna dawka nie przywraca pierwotnego działania, a stężenie we krwi dalej rośnie, bo MDMA hamuje własny metabolizm (CYP2D6). Większe lub powtarzane dawki głównie zwiększają toksyczność (przegrzanie, hiponatremia, neurotoksyczność). Długie przerwy między użyciami (często zalecane: 1–3 miesiące) zmniejszają szkody.",
      stim: "Stymulanty: „przebijanie” tolerancji większymi dawkami zwiększa obciążenie serca i naczyń oraz ryzyko psychozy, nie przywracając w pełni działania.",
      generic: "„Przebijanie” tolerancji większymi dawkami zwiększa ryzyko działań niepożądanych. Bezpieczniej jest odczekać do powrotu do punktu wyjścia.",
      cross: (list) => `Tolerancja krzyżowa z: ${list}. Liczy się też niedawne użycie pokrewnych substancji.`,
      model: "Jak to jest liczone",
      modelText: (h, z, t0) => `Tolerancja początkowa po podanym sposobie używania: ok. ${t0}% (heurystyka). Spadek: o połowę co ok. ${h} ${h === 1 ? "dzień" : "dni"}, powrót do punktu wyjścia po ok. ${z} dniach (PsychonautWiki). Tolerancja jest bardzo indywidualna – traktuj to jako przybliżoną ilustrację edukacyjną.`,
      refs: "Źródła",
      fromProfile: "Z Twojego profilu:",
    },
  };
  const L = () => STR[A().S.lang];

  const REFS = [
    ["Isbell H. et al. (1956). Studies on lysergic acid diethylamide (LSD-25). Effects in former morphine addicts and development of tolerance during chronic intoxication. Arch Neurol Psychiatry 76:468–478.",
      "https://pubmed.ncbi.nlm.nih.gov/?term=Isbell+1956+lysergic+acid+diethylamide+tolerance+chronic+intoxication"],
    ["Isbell H., Wolbach A.B., Wikler A., Miner E.J. (1961). Cross tolerance between LSD and psilocybin. Psychopharmacologia 2:147–159.",
      "https://pubmed.ncbi.nlm.nih.gov/?term=Cross+tolerance+between+LSD+and+psilocybin"],
    ["Farré M. et al. (2015). Human pharmacology of 3,4-methylenedioxymethamphetamine (MDMA, ecstasy) after repeated doses taken 4 h apart. Eur Neuropsychopharmacol 25(10):1637–1649.",
      "https://pubmed.ncbi.nlm.nih.gov/?term=MDMA+repeated+doses+taken+4+h+apart+Farre"],
    ["Merrall E.L.C. et al. (2010). Meta-analysis of drug-related deaths soon after release from prison. Addiction 105(9):1545–1554.",
      "https://pubmed.ncbi.nlm.nih.gov/?term=Meta-analysis+of+drug-related+deaths+soon+after+release+from+prison"],
    ["PsychonautWiki – tolerance data per substance (CC BY-SA 4.0).", "https://psychonautwiki.org/wiki/Tolerance"],
  ];

  // ------------------------------------------------------------------ parsing PW tolerance text
  function toDays(txt) {
    if (!txt) return null;
    const m = String(txt).toLowerCase().match(/([\d.]+)\s*(?:-\s*([\d.]+))?\s*(hour|day|week|month)/);
    if (!m) return null;
    const a = parseFloat(m[1]), b = m[2] ? parseFloat(m[2]) : a;
    const mult = { hour: 1 / 24, day: 1, week: 7, month: 30 }[m[3]];
    return { min: a * mult, max: b * mult, mid: ((a + b) / 2) * mult };
  }
  function speed(full) {
    const f = String(full || "").toLowerCase();
    if (!f) return "slow";
    if (/does not appear/.test(f)) return "none";
    if (/immediately|after ingestion$/.test(f)) return "rapid";
    if (/couple of days|several days|3-4 days|within a week|multiple days/.test(f)) return "fast";
    return "slow";
  }
  // Heuristic starting tolerance (fraction of effect lost) by speed x pattern
  const T0 = {
    rapid: { once: 0.7, consec: 0.95, monthly: 0.7, weekly: 0.7, multiweek: 0.85, daily: 0.95 },
    fast: { once: 0.2, consec: 0.6, monthly: 0.25, weekly: 0.35, multiweek: 0.6, daily: 0.85 },
    slow: { once: 0.1, consec: 0.3, monthly: 0.25, weekly: 0.4, multiweek: 0.55, daily: 0.75 },
  };
  const REGULAR = new Set(["consec", "weekly", "multiweek", "daily"]);

  function category(d) {
    const api = A();
    const ch = (d.classes?.chemical || []).map((x) => x.toLowerCase());
    const cls = new Set(api.canonClasses([...(d.classes?.psychoactive || []), ...(d.classes?.tripsit || []), ...(d.classes?.atc || [])]));
    const n = d.name.toLowerCase();
    const dep = ["opioids", "benzodiazepines", "alcohol", "ghb/gbl", "pregabalin", "tramadol"].includes(d.tripsitGroup) ||
      ["opioid", "benzodiazepine", "barbiturate", "depressant", "depressants", "z-drugs", "gabapentinoids", "opioids", "benzodiazepines", "barbiturates"].some((c) => cls.has(c)) ||
      /kratom|phenibut|gbl|ghb|1,4-butanediol|zolpidem|zopiclone|methaqualone/.test(n);
    if (dep) return "dep";
    const psychedelic = cls.has("psychedelic");
    const classic = psychedelic && !/nbome|nboh|^do[a-z]|bromo-dragonfly|5-meo|dmt|ayahuasca|2c-|25[a-z]/i.test(n) &&
      (ch.includes("lysergamides") || /psilocy|^4-(aco|ho)-|mescal|peyote|san pedro|lsd/.test(n));
    if (classic) return "psy";
    if (d.tripsitGroup === "mdma" || /^mda$|mdma|mdea|entactogen/.test(n) || cls.has("entactogen")) return "mdma";
    if (cls.has("stimulant")) return "stim";
    return "other";
  }

  function estimate(d, pattern, daysAgo, weeks) {
    const tol = d.tolerance || {};
    const sp = speed(tol.full || tol.text);
    if (sp === "none") return { none: true };
    let half = toDays(tol.half)?.mid, zero = toDays(tol.zero)?.max;
    if (!half && !zero) return null;
    if (!half) half = zero / 3.3;
    if (!zero) zero = half * 3.3;
    let t0 = T0[sp][pattern] ?? 0.3;
    if (REGULAR.has(pattern) && pattern !== "consec" && weeks >= 8) t0 = Math.min(0.95, t0 + 0.1);
    // after long regular use, tolerance takes longer to fade
    const longUse = REGULAR.has(pattern) && weeks >= 4 && sp !== "rapid";
    const z = longUse ? zero * 1.5 : zero, h = longUse ? half * 1.5 : half;
    const T = daysAgo >= z ? 0 : t0 * Math.pow(0.5, daysAgo / h);
    return { t0, T, half: h, zero: z, left: Math.max(0, Math.ceil(z - daysAgo)), sp };
  }

  // ------------------------------------------------------------------ UI
  let currentCalc = null, currentDraw = null;
  document.addEventListener("wrota:dose", () => { if (currentCalc && document.getElementById("tolOut")) currentCalc(); });
  document.addEventListener("wrota:profile", () => { if (currentDraw && document.getElementById("tolBox")) currentDraw(); });

  const FREQ_PAT = { daily: "daily", multi: "daily", multiweek: "multiweek", weekly: "weekly", monthly: "monthly", prn: "monthly", once: "once" };

  function render(d, box) {
    if (!box) return;
    const api = A(), T = L(), esc = api.esc;
    const PR = window.WrotaProfile;
    const draw = () => {
      if (PR?.isLocked()) {
        box.innerHTML = `<section class="tol"><h3>${esc(T.title)}</h3><p>${esc(T.lockedHint)}</p><div id="tolUnlock"></div></section>`;
        PR.renderUnlock(document.getElementById("tolUnlock"), draw);
        return;
      }
      const prof = PR?.get();
      if (!prof) {
        box.innerHTML = `<section class="tol tol--cta"><h3>${esc(T.title)}</h3>
          <p>${esc(T.needProfile)}</p>
          <p><a class="btn btn--blue" href="#/profile">${esc(T.goProfile)}</a></p></section>`;
        return;
      }
      const sub = (prof.subs || []).find((x) => x.id === d.id);
      if (!sub) {
        box.innerHTML = `<section class="tol tol--cta"><h3>${esc(T.title)}</h3>
          <p>${esc(T.notInProfile)}</p>
          <form class="dose-form" id="tolAdd">
            <label class="field"><span class="field__label">${esc(T.lastUseDate)}</span><input class="input" type="date" id="tolLast" max="${new Date().toISOString().slice(0, 10)}" required></label>
            <label class="field"><span class="field__label">${esc(T.freq)}</span><select class="select" id="tolFreq">${Object.entries(PR.strings().freqOpts).map(([k, l]) => `<option value="${k}" ${k === "monthly" ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
            <button class="btn" type="submit">${esc(T.addToProfile)}</button>
          </form>
          <p class="small">${esc(T.addHint)} <a href="#/profile">${esc(T.goProfile)}</a></p></section>`;
        document.getElementById("tolAdd").addEventListener("submit", async (e) => {
          e.preventDefault();
          const ok = await PR.upsertSub({ id: d.id, name: d.name, dose: "", unit: "mg", freq: document.getElementById("tolFreq").value, last: document.getElementById("tolLast").value, weeks: "" });
          if (ok) draw();
        });
        return;
      }
      // we have a profile entry: estimate from it
      const days = sub.last ? Math.max(0, (Date.now() - new Date(sub.last).getTime()) / 86400000) : null;
      const pat = FREQ_PAT[sub.freq] || "monthly";
      const weeks = parseFloat(sub.weeks) || 8;
      const since = sub.last ? new Date(sub.last).toLocaleDateString(api.S.lang === "pl" ? "pl" : "en") : null;
      box.innerHTML = `<section class="tol"><h3>${esc(T.title)}</h3>
        <p class="card__meta">${esc(T.fromProfile)} ${esc(PR.strings().freqOpts[sub.freq] || "")}${since ? ` · ${esc(T.lastUseDate)}: ${esc(since)}` : ""}${sub.dose ? ` · ${esc(sub.dose)} ${esc(sub.unit || "")}` : ""} · <a href="#/profile">${esc(T.editInProfile)}</a></p>
        ${days == null ? `<p>${esc(T.needLastUse)} <a href="#/profile">${esc(T.goProfile)}</a></p>` : `<div id="tolOut" aria-live="polite"></div>`}</section>`;
      if (days == null) { currentCalc = null; return; }
      const calc = () => { const o = document.getElementById("tolOut"); if (o) o.innerHTML = resultHTML(d, pat, days, weeks); };
      currentCalc = calc;
      calc();
    };
    currentCalc = null;
    currentDraw = draw;
    draw();
  }

  function resultHTML(d, pat, days, weeks) {
    const api = A(), T = L(), esc = api.esc;
    const cat = category(d);
    const est = estimate(d, pat, days, weeks);
    let html = `<div class="tol-result">`;
    if (!est) html += `<p>${esc(T.noData)}</p>`;
    else if (est.none) html += `<p>${esc(T.noTol)}</p>`;
    else {
      const pct = Math.round(est.T * 100);
      html += `<div class="tol-meter" role="img" aria-label="${esc(T.remaining(pct))}"><div style="width:${pct}%"></div></div>
        <p><b>${esc(T.remaining(pct))}</b><br>${esc(T.baseline(est.left))}</p>`;
      // class-specific part
      if (cat === "psy") {
        const cur = api.S.curDose; // set by the dose classifier
        html += `<h4>${esc(T.eqTitle)}</h4>`;
        if (est.T > 0.5) html += `<p>${esc(T.eqTooHigh(est.left))}</p>`;
        else if (!cur || !(cur.x > 0)) html += `<p class="muted">${esc(T.eqNoDose)}</p>`;
        else {
          const y = cur.x / (1 - est.T);
          const strongMax = cur.dose?.strong?.max ?? cur.dose?.heavy ?? null;
          if (strongMax != null && y > strongMax) html += `<p>${esc(T.eqOverStrong)}</p>`;
          else html += `<p class="tol-eq">${esc(T.eq(api.fmt(cur.x), api.fmt(Math.round(y * 10) / 10), cur.units))}</p>`;
        }
        html += `<p class="small muted">${esc(T.eqCaveat)}</p>`;
      } else if (cat === "dep") {
        const lost = est.t0 > 0 ? Math.round((1 - est.T / est.t0) * 100) : 0;
        const opioid = ["opioids", "tramadol"].includes(d.tripsitGroup) || /kratom|mitragyn/i.test(d.name) ||
          (d.classes?.psychoactive || []).concat(d.classes?.atc || []).some((c) => /opioid/i.test(c));
        if (REGULAR.has(pat) && days >= 2) {
          html += `<div class="tol-loss"><b>${esc(T.lossTitle)}</b><p>${esc(T.loss(lost, Math.round(days)))}${opioid ? " " + esc(T.lossOpioid) : ""}</p><p>${esc(T.lossAdvice)}${opioid ? " " + esc(T.lossNaloxone) : ""}</p></div>`;
        }
        if (!opioid && REGULAR.has(pat) && pat !== "consec") html += `<p class="small"><b>${esc(T.withdrawal)}</b></p>`;
        html += `<h4>${esc(T.depTitle)}</h4><p class="small">${esc(T.depText)}</p>`;
      } else if (cat === "mdma") html += `<p class="small">${esc(T.mdma)}</p>`;
      else if (cat === "stim") html += `<p class="small">${esc(T.stim)}</p>`;
      else html += `<p class="small">${esc(T.generic)}</p>`;
      if (d.crossTolerances?.length) html += `<p class="small muted">${esc(T.cross(d.crossTolerances.join(", ")))}</p>`;
      html += `<details><summary>${esc(T.model)}</summary><p class="small">${esc(T.modelText(Math.round(est.half * 10) / 10, Math.round(est.zero), Math.round(est.t0 * 100)))}</p></details>`;
    }
    html += `<details><summary>${esc(T.refs)}</summary><ul class="refs-list small">${REFS.map(([txt, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(txt)}</a></li>`).join("")}</ul></details></div>`;
    return html;
  }

  window.WrotaTolerance = { render, estimate, category };
})();
