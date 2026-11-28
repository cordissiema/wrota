/* Wrota – user profile stored ONLY in this browser (localStorage), optional passphrase encryption.
   Nothing is ever sent to a server. */
(() => {
  "use strict";
  const A = () => window.WrotaAPI;
  const KEY = "wrota.profile.v1";
  let profile = null;      // decrypted profile in memory
  let passphrase = null;   // kept in memory only while the tab is open
  let locked = false;

  // ------------------------------------------------------------------ strings
  const STR = {
    en: {
      title: "My profile", sticker: "Private · this device only",
      privacy: "Your profile is stored only in this browser on this device (localStorage). It is never sent anywhere – there is no server. Anyone using this browser can read it unless you set a password. On a shared computer, delete the profile when you finish. Use Export to move it to another device.",
      basics: "Basic information", age: "Age", weight: "Body weight (kg)", height: "Height (cm)", sex: "Sex",
      sexOpts: { "": "—", f: "Female", m: "Male", x: "Other / prefer not to say" },
      pregnant: "Pregnant", breastfeeding: "Breastfeeding",
      conditions: "Health conditions",
      cond: {
        heart: "Heart disease or arrhythmia", hypertension: "High blood pressure", epilepsy: "Epilepsy / seizures",
        psychosis: "Psychosis, schizophrenia or bipolar disorder (personal or family history)",
        mood: "Depression or anxiety disorder", liver: "Liver disease", kidney: "Kidney disease",
        respiratory: "Asthma, COPD or sleep apnoea", diabetes: "Diabetes",
      },
      meds: "Medicines I take regularly", medsHelp: "Add prescription and over-the-counter medicines, supplements and herbal products.",
      subs: "Substances I use regularly (optional)", subsHelp: "Optional. Used only for interaction warnings and tolerance estimates on this device.",
      showSubs: "Include substances I use regularly",
      add: "Add", remove: "Remove", dose: "Dose", unit: "Unit", freq: "How often", lastUse: "Last use",
      freqOpts: { daily: "Daily", multi: "Several times a day", multiweek: "Several times a week", weekly: "Weekly", monthly: "Monthly", prn: "As needed / occasionally", once: "Once / rarely" },
      weeks: "For how many weeks", unlockLink: "Unlock profile",
      pickMed: "Search medicine or herb…", pickSub: "Search substance…",
      saved: "Saved in this browser", notSaved: "Not saved yet",
      security: "Password & backup", setPass: "Set password (encrypt profile)", changePass: "Change password",
      removePass: "Remove password", passPh: "Password (min. 8 characters)", passHelp: "The profile is encrypted with AES-GCM using a key derived from your password (PBKDF2). If you forget the password, the profile cannot be recovered.",
      unlockTitle: "Profile locked", unlock: "Unlock", wrongPass: "Wrong password.",
      exportBtn: "Export to file", importBtn: "Import from file", deleteBtn: "Delete profile",
      confirmDelete: "Delete your profile from this browser? This cannot be undone.",
      importOk: "Profile imported.", importBad: "This file is not a valid Wrota profile.",
      panelTitle: "Your profile", panelEdit: "Edit profile", panelNone: "Create a profile to see warnings based on your medicines, health and regular substances.",
      panelCreate: "Create profile", panelLocked: "Your profile is locked.",
      noIx: (n) => `No documented interaction with your ${n} listed item(s). This does not mean the combination is safe.`,
      ixWith: "Interactions with your profile",
      already: "This substance is already on your profile list.",
      personal: "Personal factors",
      w: {
        minor: "Under 18: most dosing data comes from adults. The developing brain is more vulnerable (e.g. cannabis is linked to higher psychosis risk in adolescents).",
        elderly: "65 or older: sensitivity is usually higher (slower metabolism, falls, confusion). Many medicines start at lower doses in older adults.",
        elderlyDep: "Sedating substances are a leading cause of falls and confusion in older adults (Beers criteria).",
        pregnant: "Pregnancy: most psychoactive substances and many medicines cross the placenta. Do not start or stop medicines without your doctor.",
        breastfeeding: "Breastfeeding: many substances pass into breast milk.",
        heart: "Heart disease: this substance can raise heart rate and blood pressure or affect heart rhythm.",
        epilepsy: "Epilepsy: this substance may lower the seizure threshold.",
        epilepsyDep: "Epilepsy: stopping depressants (alcohol, benzodiazepines, GHB) abruptly can cause seizures.",
        psychosis: "Psychosis/bipolar history: this substance can trigger psychosis or mania.",
        mood: "Depression/anxiety: comedown, withdrawal or interactions with antidepressants may worsen symptoms.",
        liver: "Liver disease: most substances are processed by the liver; impaired function can raise blood levels.",
        liverStrong: "Liver disease: this substance is associated with liver toxicity.",
        kidney: "Kidney disease: elimination can be slower, raising blood levels.",
        respiratory: "Breathing disorder: this substance depresses breathing; risk is higher with asthma, COPD or sleep apnoea.",
        diabetes: "Diabetes: this substance can affect blood sugar and appetite, and may mask low blood sugar.",
      },
      weightNote: "Body weight from your profile was filled in where a source gives per-kg doses.",
    },
    pl: {
      title: "Mój profil", sticker: "Prywatnie · tylko to urządzenie",
      privacy: "Profil jest zapisywany wyłącznie w tej przeglądarce na tym urządzeniu (localStorage). Nigdy nie jest nigdzie wysyłany – nie ma serwera. Każdy, kto korzysta z tej przeglądarki, może go odczytać, chyba że ustawisz hasło. Na wspólnym komputerze usuń profil po skończeniu. Aby przenieść profil na inne urządzenie, użyj eksportu.",
      basics: "Podstawowe informacje", age: "Wiek", weight: "Masa ciała (kg)", height: "Wzrost (cm)", sex: "Płeć",
      sexOpts: { "": "—", f: "Kobieta", m: "Mężczyzna", x: "Inna / wolę nie podawać" },
      pregnant: "Ciąża", breastfeeding: "Karmienie piersią",
      conditions: "Stan zdrowia",
      cond: {
        heart: "Choroba serca lub zaburzenia rytmu", hypertension: "Nadciśnienie", epilepsy: "Padaczka / napady drgawkowe",
        psychosis: "Psychoza, schizofrenia lub choroba afektywna dwubiegunowa (u Ciebie lub w rodzinie)",
        mood: "Depresja lub zaburzenia lękowe", liver: "Choroba wątroby", kidney: "Choroba nerek",
        respiratory: "Astma, POChP lub bezdech senny", diabetes: "Cukrzyca",
      },
      meds: "Leki przyjmowane regularnie", medsHelp: "Dodaj leki na receptę i bez recepty, suplementy oraz preparaty ziołowe.",
      subs: "Substancje używane regularnie (opcjonalnie)", subsHelp: "Opcjonalne. Służy wyłącznie do ostrzeżeń o interakcjach i szacowania tolerancji na tym urządzeniu.",
      showSubs: "Uwzględnij substancje używane regularnie",
      add: "Dodaj", remove: "Usuń", dose: "Dawka", unit: "Jednostka", freq: "Jak często", lastUse: "Ostatnie użycie",
      freqOpts: { daily: "Codziennie", multi: "Kilka razy dziennie", multiweek: "Kilka razy w tygodniu", weekly: "Co tydzień", monthly: "Co miesiąc", prn: "Doraźnie / okazjonalnie", once: "Jednorazowo / rzadko" },
      weeks: "Od ilu tygodni", unlockLink: "Odblokuj profil",
      pickMed: "Szukaj leku lub zioła…", pickSub: "Szukaj substancji…",
      saved: "Zapisano w tej przeglądarce", notSaved: "Jeszcze nie zapisano",
      security: "Hasło i kopia zapasowa", setPass: "Ustaw hasło (zaszyfruj profil)", changePass: "Zmień hasło",
      removePass: "Usuń hasło", passPh: "Hasło (min. 8 znaków)", passHelp: "Profil jest szyfrowany algorytmem AES-GCM kluczem wyprowadzonym z hasła (PBKDF2). Jeśli zapomnisz hasła, profilu nie da się odzyskać.",
      unlockTitle: "Profil zablokowany", unlock: "Odblokuj", wrongPass: "Nieprawidłowe hasło.",
      exportBtn: "Eksportuj do pliku", importBtn: "Importuj z pliku", deleteBtn: "Usuń profil",
      confirmDelete: "Usunąć profil z tej przeglądarki? Tej operacji nie można cofnąć.",
      importOk: "Zaimportowano profil.", importBad: "Ten plik nie jest prawidłowym profilem Wrota.",
      panelTitle: "Twój profil", panelEdit: "Edytuj profil", panelNone: "Utwórz profil, aby zobaczyć ostrzeżenia uwzględniające Twoje leki, stan zdrowia i regularnie używane substancje.",
      panelCreate: "Utwórz profil", panelLocked: "Twój profil jest zablokowany.",
      noIx: (n) => `Brak udokumentowanych interakcji z ${n} pozycjami z Twojego profilu. To nie oznacza, że połączenie jest bezpieczne.`,
      ixWith: "Interakcje z Twoim profilem",
      already: "Ta substancja jest już na liście w Twoim profilu.",
      personal: "Czynniki osobiste",
      w: {
        minor: "Poniżej 18 lat: większość danych o dawkach dotyczy dorosłych. Rozwijający się mózg jest bardziej podatny (np. konopie wiążą się z wyższym ryzykiem psychozy u nastolatków).",
        elderly: "65 lat lub więcej: wrażliwość jest zwykle większa (wolniejszy metabolizm, upadki, splątanie). Wiele leków u osób starszych zaczyna się od mniejszych dawek.",
        elderlyDep: "Substancje uspokajające są częstą przyczyną upadków i splątania u osób starszych (kryteria Beersa).",
        pregnant: "Ciąża: większość substancji psychoaktywnych i wiele leków przenika przez łożysko. Nie zaczynaj ani nie odstawiaj leków bez lekarza.",
        breastfeeding: "Karmienie piersią: wiele substancji przenika do mleka.",
        heart: "Choroba serca: ta substancja może podnosić tętno i ciśnienie lub wpływać na rytm serca.",
        epilepsy: "Padaczka: ta substancja może obniżać próg drgawkowy.",
        epilepsyDep: "Padaczka: nagłe odstawienie depresantów (alkohol, benzodiazepiny, GHB) może wywołać napad.",
        psychosis: "Psychoza / ChAD w wywiadzie: ta substancja może wywołać psychozę lub manię.",
        mood: "Depresja / lęk: zjazd, odstawienie lub interakcje z lekami przeciwdepresyjnymi mogą nasilić objawy.",
        liver: "Choroba wątroby: większość substancji jest metabolizowana w wątrobie; jej niewydolność może podnosić stężenie we krwi.",
        liverStrong: "Choroba wątroby: ta substancja wiąże się z toksycznym działaniem na wątrobę.",
        kidney: "Choroba nerek: wydalanie może być wolniejsze, co podnosi stężenie we krwi.",
        respiratory: "Choroba układu oddechowego: ta substancja hamuje oddychanie; ryzyko jest większe przy astmie, POChP lub bezdechu.",
        diabetes: "Cukrzyca: ta substancja może wpływać na poziom cukru i apetyt oraz maskować hipoglikemię.",
      },
      weightNote: "Masa ciała z profilu została wpisana tam, gdzie źródło podaje dawki na kg.",
    },
  };
  const P = () => STR[A().S.lang];

  // ------------------------------------------------------------------ crypto
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function deriveKey(pass, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, base,
      { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function encrypt(obj, pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pass, salt);
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { app: "wrota", v: 1, enc: true, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  }
  async function decrypt(stored, pass) {
    const key = await deriveKey(pass, unb64(stored.salt));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(stored.iv) }, key, unb64(stored.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }

  // ------------------------------------------------------------------ storage
  const empty = () => ({ age: "", weight: "", height: "", sex: "", pregnant: false, breastfeeding: false, conditions: [], meds: [], subs: [], showSubs: false, uses: {} });
  function readStored() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } }
  function init() {
    const st = readStored();
    if (!st) { profile = null; locked = false; return; }
    if (st.enc) { locked = !profile; return; }
    profile = Object.assign(empty(), st.data || {});
  }
  async function save() {
    if (!profile) return;
    profile.updated = new Date().toISOString();
    const st = passphrase ? await encrypt(profile, passphrase) : { app: "wrota", v: 1, enc: false, data: profile };
    localStorage.setItem(KEY, JSON.stringify(st));
    document.dispatchEvent(new CustomEvent("wrota:profile"));
    const el = document.getElementById("pfStatus");
    if (el) el.textContent = `✓ ${P().saved}`;
  }
  let saveTimer = null;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 300); };

  // ------------------------------------------------------------------ profile page
  function renderPage(main) {
    init();
    const T = P(), esc = A().esc;
    if (locked) return renderUnlock(main, () => renderPage(main));
    const p = profile || empty();
    const condBoxes = Object.entries(T.cond).map(([k, l]) => `<label class="check-row"><input type="checkbox" data-cond="${k}" ${p.conditions.includes(k) ? "checked" : ""}> ${esc(l)}</label>`).join("");
    main.innerHTML = `<header class="substance-header page-header"><span class="sticker sticker--blue substance-header__class">${esc(STR[A().S.lang].sticker)}</span><h1 class="substance-header__title">${esc(T.title)}</h1></header>
      <article class="card card--blue notice" role="note"><p>🔒 ${esc(T.privacy)}</p></article>
      <p class="small muted" id="pfStatus">${profile ? `✓ ${esc(T.saved)}` : esc(T.notSaved)}</p>
      <section class="section"><h2 class="section__title">${esc(T.basics)}</h2><div class="card">
        <div class="dose-form">
          <label class="field"><span class="field__label">${esc(T.age)}</span><input class="input" type="number" min="1" max="120" id="pfAge" value="${esc(p.age)}"></label>
          <label class="field"><span class="field__label">${esc(T.weight)}</span><input class="input" type="number" min="20" max="300" step="0.1" id="pfWeight" value="${esc(p.weight)}"></label>
          <label class="field"><span class="field__label">${esc(T.height)}</span><input class="input" type="number" min="80" max="250" id="pfHeight" value="${esc(p.height)}"></label>
          <label class="field"><span class="field__label">${esc(T.sex)}</span><select class="select" id="pfSex">${Object.entries(T.sexOpts).map(([k, l]) => `<option value="${k}" ${p.sex === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
        </div>
        <div id="pfPreg" style="margin-top:10px" ${p.sex === "m" ? "hidden" : ""}>
          <label class="check-row"><input type="checkbox" id="pfPregnant" ${p.pregnant ? "checked" : ""}> ${esc(T.pregnant)}</label>
          <label class="check-row"><input type="checkbox" id="pfBreast" ${p.breastfeeding ? "checked" : ""}> ${esc(T.breastfeeding)}</label>
        </div>
      </div></section>
      <section class="section"><h2 class="section__title">${esc(T.conditions)}</h2><div class="card"><div class="cond-grid">${condBoxes}</div></div></section>
      <section class="section"><h2 class="section__title">${esc(T.meds)}</h2><div class="card"><p class="small muted">${esc(T.medsHelp)}</p>
        <div id="pfMeds"></div>
        <div class="search-row"><div class="picker" id="pfMedPick"></div></div>
      </div></section>
      <section class="section"><h2 class="section__title">${esc(T.subs)}</h2><div class="card"><p class="small muted">${esc(T.subsHelp)}</p>
        <label class="check-row"><input type="checkbox" id="pfShowSubs" ${p.showSubs ? "checked" : ""}> ${esc(T.showSubs)}</label>
        <div id="pfSubsBox" ${p.showSubs ? "" : "hidden"}><div id="pfSubs"></div><div class="search-row"><div class="picker" id="pfSubPick"></div></div></div>
      </div></section>
      <section class="section"><h2 class="section__title">${esc(T.security)}</h2><div class="card">
        <p class="small muted">${esc(T.passHelp)}</p>
        <div class="dose-form">
          <input class="input" type="password" id="pfPass" autocomplete="new-password" placeholder="${esc(T.passPh)}">
          <button class="btn" type="button" id="pfSetPass">${esc(passphrase ? T.changePass : T.setPass)}</button>
          ${passphrase ? `<button class="btn btn--blue" type="button" id="pfRmPass">${esc(T.removePass)}</button>` : ""}
        </div>
        <div class="dose-form" style="margin-top:14px">
          <button class="btn btn--blue" type="button" id="pfExport">${esc(T.exportBtn)}</button>
          <label class="btn btn--blue">${esc(T.importBtn)}<input type="file" id="pfImport" accept="application/json,.json" hidden></label>
          <button class="btn" type="button" id="pfDelete">${esc(T.deleteBtn)}</button>
        </div>
        <p id="pfMsg" class="small" aria-live="polite"></p>
      </div></section>`;

    const ensure = () => { if (!profile) profile = empty(); return profile; };
    const bind = (id, key, num) => document.getElementById(id).addEventListener("input", (e) => { ensure()[key] = num ? e.target.value : e.target.value; saveSoon(); });
    bind("pfAge", "age", true); bind("pfWeight", "weight", true); bind("pfHeight", "height", true);
    document.getElementById("pfSex").addEventListener("change", (e) => { ensure().sex = e.target.value; document.getElementById("pfPreg").hidden = e.target.value === "m"; if (e.target.value === "m") { profile.pregnant = profile.breastfeeding = false; } saveSoon(); });
    document.getElementById("pfPregnant").addEventListener("change", (e) => { ensure().pregnant = e.target.checked; saveSoon(); });
    document.getElementById("pfBreast").addEventListener("change", (e) => { ensure().breastfeeding = e.target.checked; saveSoon(); });
    main.querySelectorAll("[data-cond]").forEach((cb) => cb.addEventListener("change", () => {
      const c = ensure().conditions; const k = cb.dataset.cond;
      if (cb.checked && !c.includes(k)) c.push(k); if (!cb.checked) profile.conditions = c.filter((x) => x !== k);
      saveSoon();
    }));
    document.getElementById("pfShowSubs").addEventListener("change", (e) => { ensure().showSubs = e.target.checked; document.getElementById("pfSubsBox").hidden = !e.target.checked; saveSoon(); });

    const listUI = (boxId, key, withLast) => {
      const box = document.getElementById(boxId);
      const items = (profile || empty())[key];
      box.innerHTML = items.length ? `<ul class="pf-list">${items.map((it, i) => `<li>
        <div class="pf-name">${it.id && !it.id.startsWith("group:") ? `<a href="#/s/${encodeURIComponent(it.id)}">${esc(it.name)}</a>` : esc(it.name)}</div>
        <label class="field"><span class="field__label">${esc(T.dose)}</span><input class="input" type="number" min="0" step="any" data-i="${i}" data-k="dose" value="${esc(it.dose ?? "")}"></label>
        <label class="field"><span class="field__label">${esc(T.unit)}</span><select class="select" data-i="${i}" data-k="unit">${["mg", "µg", "g", "mL", "IU", "tabl."].map((u) => `<option ${it.unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></label>
        <label class="field"><span class="field__label">${esc(T.freq)}</span><select class="select" data-i="${i}" data-k="freq">${Object.entries(T.freqOpts).map(([k, l]) => `<option value="${k}" ${it.freq === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
        ${withLast ? `<label class="field"><span class="field__label">${esc(T.weeks)}</span><input class="input" type="number" min="0" max="520" data-i="${i}" data-k="weeks" value="${esc(it.weeks ?? "")}"></label>` : ""}
        ${withLast ? `<label class="field"><span class="field__label">${esc(T.lastUse)}</span><input class="input" type="date" data-i="${i}" data-k="last" value="${esc(it.last || "")}" max="${new Date().toISOString().slice(0, 10)}"></label>` : ""}
        <button class="btn btn--blue small-btn" type="button" data-rm="${i}" aria-label="${esc(T.remove)} ${esc(it.name)}">✕</button></li>`).join("")}</ul>` : "";
      box.querySelectorAll("[data-k]").forEach((el) => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { profile[key][+el.dataset.i][el.dataset.k] = el.value; saveSoon(); }));
      box.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { profile[key].splice(+b.dataset.rm, 1); saveSoon(); listUI(boxId, key, withLast); }));
    };
    const addItem = (key, boxId, withLast) => (entry) => {
      const pr = ensure();
      if (!pr[key].some((x) => x.id === entry.id)) pr[key].push({ id: entry.id, name: entry.isGroup ? A().trGroup(entry.name) : entry.name, dose: "", unit: "mg", freq: key === "meds" ? "daily" : "weekly", last: "" });
      saveSoon(); listUI(boxId, key, withLast);
      const inp = document.querySelector(`#${key === "meds" ? "pfMedPick" : "pfSubPick"} input`); if (inp) inp.value = "";
    };
    listUI("pfMeds", "meds", false); listUI("pfSubs", "subs", true);
    A().picker(document.getElementById("pfMedPick"), { placeholder: T.pickMed, includeGroups: true, onPick: addItem("meds", "pfMeds", false) });
    A().picker(document.getElementById("pfSubPick"), { placeholder: T.pickSub, includeGroups: false, onPick: addItem("subs", "pfSubs", true) });

    const msg = (m) => { document.getElementById("pfMsg").textContent = m; };
    document.getElementById("pfSetPass").addEventListener("click", async () => {
      const v = document.getElementById("pfPass").value;
      if (v.length < 8) return msg(T.passPh);
      ensure(); passphrase = v; await save(); renderPage(main); document.getElementById("pfMsg").textContent = "🔒 ✓";
    });
    document.getElementById("pfRmPass")?.addEventListener("click", async () => { passphrase = null; await save(); renderPage(main); });
    document.getElementById("pfExport").addEventListener("click", () => {
      const st = readStored(); if (!st) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: "application/json" }));
      a.download = `wrota-profile-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
    });
    document.getElementById("pfImport").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const st = JSON.parse(await f.text());
        if (st.app !== "wrota" || (!st.enc && !st.data)) throw new Error("bad");
        if (st.enc) {
          const pass = prompt(T.unlockTitle + " – " + T.passPh);
          if (!pass) return;
          profile = Object.assign(empty(), await decrypt(st, pass)); passphrase = pass;
        } else { profile = Object.assign(empty(), st.data); passphrase = null; }
        await save(); renderPage(main); msg(T.importOk);
      } catch { msg(T.importBad); }
    });
    document.getElementById("pfDelete").addEventListener("click", () => {
      if (!confirm(T.confirmDelete)) return;
      localStorage.removeItem(KEY); profile = null; passphrase = null; locked = false;
      document.dispatchEvent(new CustomEvent("wrota:profile"));
      renderPage(main);
    });
  }

  function renderUnlock(container, after) {
    const T = P(), esc = A().esc;
    container.innerHTML = `<section class="card"><h2 class="card__title">🔒 ${esc(T.unlockTitle)}</h2>
      <form class="dose-form" id="pfUnlock"><input class="input" type="password" id="pfUnPass" autocomplete="current-password" placeholder="${esc(T.passPh)}">
      <button class="btn" type="submit">${esc(T.unlock)}</button></form><p class="small" id="pfUnMsg" aria-live="polite"></p></section>`;
    document.getElementById("pfUnlock").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pass = document.getElementById("pfUnPass").value;
      try { profile = Object.assign(empty(), await decrypt(readStored(), pass)); passphrase = pass; locked = false; after(); }
      catch { document.getElementById("pfUnMsg").textContent = T.wrongPass; }
    });
  }

  // ------------------------------------------------------------------ substance page panel
  function hasCls(d, ...names) {
    const all = new Set([...(d.classes?.psychoactive || []), ...(d.classes?.tripsit || []), ...(d.classes?.atc || []), ...(d.classes?.chemical || [])].map((x) => x.toLowerCase()));
    const canon = new Set(A().canonClasses([...all]));
    return names.some((n) => all.has(n.toLowerCase()) || canon.has(n.toLowerCase()));
  }
  function personalWarnings(d, p) {
    const W = P().w, out = [];
    const stim = hasCls(d, "stimulant", "entactogen") || ["cocaine", "mdma", "amphetamines", "mephedrone", "caffeine"].includes(d.tripsitGroup);
    const dep = hasCls(d, "depressant", "opioid", "benzodiazepine", "barbiturate", "depressants", "opioids", "benzodiazepines", "gabapentinoids") || ["alcohol", "ghb/gbl", "opioids", "benzodiazepines", "pregabalin", "tramadol"].includes(d.tripsitGroup);
    const psy = hasCls(d, "psychedelic", "dissociative", "deliriant", "cannabinoid", "hallucinogen") || ["cannabis", "ketamine", "lsd", "mushrooms", "dmt", "pcp", "mxe"].includes(d.tripsitGroup);
    const opioidOrDep = dep;
    const age = +p.age;
    if (age && age < 18) out.push(["unsafe", W.minor]);
    if (age >= 65) { out.push(["caution", W.elderly]); if (dep || hasCls(d, "antihistamines")) out.push(["unsafe", W.elderlyDep]); }
    if (p.pregnant) out.push(["dangerous", W.pregnant + (d.herbal?.pregnancy ? " — EMA: " + d.herbal.pregnancy.slice(0, 220) + "…" : "")]);
    if (p.breastfeeding) out.push(["unsafe", W.breastfeeding]);
    const c = new Set(p.conditions || []);
    if ((c.has("heart") || c.has("hypertension")) && (stim || d.tripsitGroup === "ketamine" || /nicotine|ephedr|yohimb/i.test(d.name))) out.push(["dangerous", W.heart]);
    if (c.has("epilepsy")) {
      if (stim || d.tripsitGroup === "tramadol" || /bupropion|tramadol/i.test(d.name) || hasCls(d, "deliriant") || d.legal?.generic === "III-NPS") out.push(["dangerous", W.epilepsy]);
      else if (dep) out.push(["caution", W.epilepsyDep]);
    }
    if (c.has("psychosis") && (psy || stim)) out.push(["dangerous", W.psychosis]);
    if (c.has("mood") && (stim || dep || psy)) out.push(["caution", W.mood]);
    if (c.has("liver")) out.push(/kava|paracetamol|acetaminophen|valproi|ketoconazol/i.test(d.name + " " + (d.aliases || []).join(" ")) ? ["dangerous", W.liverStrong] : ["caution", W.liver]);
    if (c.has("kidney")) out.push(["caution", W.kidney]);
    if (c.has("respiratory") && opioidOrDep) out.push(["dangerous", W.respiratory]);
    if (c.has("diabetes") && (stim || d.tripsitGroup === "alcohol" || d.tripsitGroup === "cannabis")) out.push(["caution", W.diabetes]);
    return out;
  }

  async function renderPanel(d, el) {
    if (!el) return;
    init();
    const T = P(), esc = A().esc, api = A();
    if (locked) {
      el.innerHTML = `<section class="card profile-panel"><h2 class="card__title">👤 ${esc(T.panelTitle)}</h2><p>${esc(T.panelLocked)}</p><div id="pfPanelUnlock"></div></section>`;
      renderUnlock(document.getElementById("pfPanelUnlock"), () => renderPanel(d, el));
      return;
    }
    if (!profile) {
      el.innerHTML = `<div class="profile-cta"><span>👤 ${esc(T.panelNone)}</span> <a class="btn btn--blue" href="#/profile">${esc(T.panelCreate)}</a></div>`;
      return;
    }
    const items = [...profile.meds, ...(profile.showSubs ? profile.subs : [])].filter((x) => x.id);
    const already = items.some((x) => x.id === d.id);
    const results = await Promise.all(items.filter((x) => x.id !== d.id).map(async (it) => {
      const entry = it.id.startsWith("group:") ? api.groupEntries().find((g) => g.id === it.id) : { id: it.id };
      if (!entry) return null;
      try {
        const other = await api.loadForCheck(entry);
        const hits = api.comboHits(d, other);
        return hits.length ? { it, top: hits[0], hits } : null;
      } catch { return null; }
    }));
    const found = results.filter(Boolean).sort((a, b) => api.SEV_RANK[b.top.sev] - api.SEV_RANK[a.top.sev]);
    const personal = personalWarnings(d, profile);
    const worst = [...found.map((f) => f.top.sev), ...personal.map((p) => p[0])].sort((a, b) => api.SEV_RANK[b] - api.SEV_RANK[a])[0];
    const wc = worst ? (["dangerous", "unsafe"].includes(worst) ? "danger" : ["caution", "uncertain"].includes(worst) ? "caution" : "low") : "low";
    el.innerHTML = `<section class="card profile-panel profile-panel--${wc}">
      <h2 class="card__title">👤 ${esc(T.panelTitle)} <a class="panel-edit" href="#/profile">${esc(T.panelEdit)}</a></h2>
      ${already ? `<p><b>${esc(T.already)}</b></p>` : ""}
      ${items.length ? `<h3>${esc(T.ixWith)}</h3>${found.length ? `<ul class="interactions">${found.map((f) => `<li class="interaction"><span class="interaction__name">${esc(f.it.name)}${f.it.dose ? ` <span class="card__meta">${esc(f.it.dose)} ${esc(f.it.unit || "")}</span>` : ""}</span>${api.sevBadge(f.top.sev, f.top.label)}
        <p class="interaction__note">${f.hits.map((h) => `${esc(h.src)}: ${esc(h.label)}${h.note ? " – " + esc(h.note.length > 220 ? h.note.slice(0, 220) + "…" : h.note) : ""}`).join("<br>")}</p></li>`).join("")}</ul>` : `<p class="muted">${esc(T.noIx(items.length))}</p>`}` : ""}
      ${personal.length ? `<h3>${esc(T.personal)}</h3><ul class="interactions">${personal.map(([sev, txt]) => `<li class="interaction"><p class="interaction__note interaction__note--main">${esc(txt)}</p>${api.sevBadge(sev === "dangerous" ? "dangerous" : sev === "unsafe" ? "unsafe" : "caution", api.t().sev[sev === "caution" ? "uncertain" : sev] || "")}</li>`).join("")}</ul>` : ""}
      ${(d.roas || []).some((r) => /\/kg/.test(r.dose?.units || "")) && profile.weight ? `<p class="small muted">${esc(T.weightNote)}</p>` : ""}
    </section>`;
  }

  async function upsertSub(entry) {
    init();
    if (!profile || locked) return false;
    const i = profile.subs.findIndex((x) => x.id === entry.id);
    if (i >= 0) profile.subs[i] = Object.assign(profile.subs[i], entry); else profile.subs.push(entry);
    profile.showSubs = true;
    await save();
    return true;
  }
  window.WrotaProfile = { renderPage, renderPanel, renderUnlock, upsertSub, strings: P, get: () => { init(); return locked ? null : profile; }, save, isLocked: () => { init(); return locked; } };
})();
