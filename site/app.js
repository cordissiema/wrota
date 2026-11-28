/* Wrota – static substance information app (no server, no tracking). */
(() => {
  "use strict";

  // ------------------------------------------------------------------ state
  const S = {
    lang: localStorage.getItem("lang") || ((navigator.language || "").toLowerCase().startsWith("pl") ? "pl" : "en"),
    index: null, combos: null, effects: null, meta: null,
    cache: new Map(),
    listLimit: 120,
    query: "", cls: "", onlyDose: false, kind: "",
  };
  const $main = document.getElementById("main");
  const t = () => window.I18N[S.lang];
  const PL = window.PL_DICT;

  // ------------------------------------------------------------------ utils
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").toLowerCase()
    .replace(/[αΑ]/g, "a").replace(/[βΒ]/g, "b").replace(/[µμ]/g, "u")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const fmt = (n) => {
    if (n == null || isNaN(n)) return "–";
    const r = Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100;
    return r.toLocaleString(S.lang === "pl" ? "pl" : "en");
  };
  async function getJSON(url) {
    if (S.cache.has(url)) return S.cache.get(url);
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    S.cache.set(url, p);
    return p;
  }
  const getSub = (id) => getJSON(`data/s/${encodeURIComponent(id)}.json`);

  // ------------------------------------------------------------------ dictionaries
  const CLASS_CANON = {
    psychedelic: "psychedelic", psychedelics: "psychedelic", stimulant: "stimulant", stimulants: "stimulant",
    depressant: "depressant", depressants: "depressant", entactogen: "entactogen", empathogen: "entactogen",
    dissociative: "dissociative", dissociatives: "dissociative", opioid: "opioid", opioids: "opioid",
    benzodiazepine: "benzodiazepine", nootropic: "nootropic", cannabinoid: "cannabinoid", deliriant: "deliriant",
    hallucinogens: "hallucinogen", hallucinogen: "hallucinogen", barbiturate: "barbiturate", supplement: "supplement",
    ssri: "ssri", eugeroics: "eugeroic", antipsychotic: "antipsychotic", oneirogen: "oneirogen",
    antidepressants: "antidepressant", hypnotic: "hypnotic", "habit-forming": "habit-forming",
    "research-chemical": "research-chemical", tentative: "tentative", inactive: "inactive",
  };
  const META_CLASSES = new Set(["habit-forming", "research-chemical", "tentative", "inactive"]);
  const canonClasses = (arr) => [...new Set((arr || []).map((c) => CLASS_CANON[c.toLowerCase()] || c.toLowerCase()))];
  const trClass = (c) => S.lang === "pl" ? (PL.classes[c] || c) : c.replace(/-/g, " ");
  const trRoa = (r) => S.lang === "pl" ? (PL.roa[r.toLowerCase()] || r) : r;
  const trGroup = (g) => S.lang === "pl" ? (PL.groups[g] || g) : g;

  // effects: clean names, group, translate
  const EFFECT_JUNK = /(effect\d*$|^talk:|states\d$|^physical effect$)/i;
  const CAT_ORDER = ["Physical", "Cognitive", "Visual", "Auditory", "Tactile", "Gustatory", "Olfactory", "Multisensory", "Disconnective", "Transpersonal"];
  function cleanEffect(name) {
    if (!name || EFFECT_JUNK.test(name)) return null;
    let n = name.replace(/#.*$/, "").replace(/^Talk:/, "").trim();
    const fixes = { "Increase d libido": "Increased libido", "Motor controll loss": "Motor control loss", "Perfection of bodily lightness": "Perception of bodily lightness", "Delusions": "Delusion", "Internal Hallucination": "Internal hallucination", "Time Distortion": "Time distortion", "Creativity Enhancement": "Creativity enhancement", "Trouble Urinating": "Difficulty urinating", "Restless Leg Syndrome": "Restless legs", "Ringing in ears": "Tinnitus", "Ear ringing": "Tinnitus", "Depression relief": "Depression reduction" };
    return fixes[n] || n;
  }
  function effectInfo(raw) {
    const meta = S.effects[raw] || {};
    const cats = meta.cats || [];
    let group = CAT_ORDER.find((c) => cats.includes(c));
    if (!group) group = cats.includes("Sensory") ? "Visual" : "Other";
    if (group === "Visual" && !cats.includes("Visual") && cats.includes("Sensory")) group = "Multisensory";
    const bad = cats.includes("Uncomfortable") || /psychosis|seizure|convulsion|respiratory depression|rhabdo|necrosis|neurotox|suicid|delirium|paranoia|anxiety|nausea|vasoconstriction|abnormal heart|black out|doom|dehydration|hppd|persisting/i.test(raw);
    return { group, bad, url: meta.url };
  }
  const trEffect = (n) => S.lang === "pl" ? (PL.effects[n.toLowerCase()] || n) : n;

  // ------------------------------------------------------------------ static chrome
  function renderChrome() {
    const T = t();
    document.documentElement.lang = S.lang;
    document.querySelectorAll("[data-i]").forEach((el) => { el.textContent = T[el.dataset.i]; });
    document.getElementById("langBtn").textContent = T.lang;
    document.getElementById("emergency").textContent = T.emergency;
    document.getElementById("attribution").textContent = T.attribution;
    document.getElementById("built").textContent = S.meta ? T.dataBuilt(S.meta.built) : "";
    document.title = `${T.appName}: ${T.tagline}`;
  }
  document.getElementById("langBtn").addEventListener("click", () => {
    S.lang = S.lang === "pl" ? "en" : "pl";
    localStorage.setItem("lang", S.lang);
    renderChrome();
    route();
  });

  // ------------------------------------------------------------------ router
  function setNav(key) {
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === key));
  }
  async function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [page, arg, arg2] = h.split("/").map(decodeURIComponent);
    try {
      if (page === "s" && arg) { setNav("home"); await renderSubstance(arg); }
      else if (page === "combo") { setNav("combo"); renderCombo(arg, arg2); }
      else if (page === "about") { setNav("about"); renderAbout(); }
      else if (page === "profile" && window.WrotaProfile) { setNav("profile"); window.WrotaProfile.renderPage($main); }
      else { setNav("home"); renderHome(); }
    } catch (e) {
      console.error(e);
      $main.innerHTML = `<div class="card"><p>Error: ${esc(e.message)}</p><p><a href="#/">${esc(t().back)}</a></p></div>`;
    }
  }
  window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });

  // ------------------------------------------------------------------ search
  function searchIndex(q, cls, onlyDose, kind) {
    const nq = norm(q);
    const res = [];
    for (const s of S.index) {
      if (onlyDose && !s.dose) continue;
      if (kind && !(kind === "c" ? (s.lg && s.lg.length && !s.lg[0].endsWith("NPS")) : s.k.includes(kind))) continue;
      if (cls && !canonClasses(s.classes).includes(cls)) continue;
      if (!nq) { res.push([0, s]); continue; }
      const nn = norm(s.name);
      let score = -1;
      if (nn === nq) score = 100;
      else if (nn.startsWith(nq)) score = 80;
      else if (s.aliases.some((a) => norm(a) === nq)) score = 70;
      else if (nn.includes(nq)) score = 50;
      else if (s.aliases.some((a) => norm(a).startsWith(nq))) score = 40;
      else if (nq.length >= 3 && s.aliases.some((a) => norm(a).includes(nq))) score = 20;
      if (score >= 0) res.push([score + (s.dose ? 2 : 0) + (s.k.includes("p") ? 3 : 0) + (s.src.length), s]);
    }
    if (nq) res.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name));
    return res.map((r) => r[1]);
  }

  function kindTags(s) {
    const T = t();
    const m = { m: "medicine", h: "herbal", c: "controlled" };
    return [...(s.k || "")].filter((k) => m[k]).map((k) => `<span class="tag kind-${k}">${esc(T.kindTag[m[k]])}</span>`).join("");
  }
  function legalTag(lg) {
    if (!lg || !lg.length) return "";
    const g = lg.find((x) => !x.endsWith("NPS")) || lg[0];
    const generic = g.endsWith("NPS");
    return `<span class="tag legal${generic ? " generic" : ""}" title="${esc(t().legalTitle)}">⚖ ${esc(generic ? "~" + g : lg.filter((x) => !x.endsWith("NPS")).join(", "))}</span>`;
  }

  function renderHome() {
    const T = t();
    const allCls = new Map();
    for (const s of S.index) for (const c of canonClasses(s.classes)) if (!META_CLASSES.has(c)) allCls.set(c, (allCls.get(c) || 0) + 1);
    const clsOpts = [...allCls.entries()].sort((a, b) => b[1] - a[1])
      .map(([c, n]) => `<option value="${esc(c)}" ${S.cls === c ? "selected" : ""}>${esc(cap(trClass(c)))} (${n})</option>`).join("");
    $main.innerHTML = `
      <h1>${esc(T.appName)}</h1>
      <p class="lede">${esc(T.tagline)}</p>
      ${S.meta ? `<p class="stats">${esc(T.statsLine(S.meta.counts))}</p>` : ""}
      <div class="notice" role="note"><strong>${esc(T.disclaimerTitle)}</strong>${esc(T.disclaimer)}</div>
      <div class="search-row">
        <input id="q" class="input" type="search" autocomplete="off" placeholder="${esc(T.searchPh)}" value="${esc(S.query)}" aria-label="${esc(T.searchPh)}">
        <select id="kind" aria-label="${esc(T.kindAll)}"><option value="">${esc(T.kindAll)}</option>${["p", "m", "h", "c"].map((k) => `<option value="${k}" ${S.kind === k ? "selected" : ""}>${esc(T.kind[k])}</option>`).join("")}</select>
        <select id="cls" aria-label="${esc(T.classes)}"><option value="">${esc(T.filterAll)}</option>${clsOpts}</select>
        <label class="check"><input id="od" type="checkbox" ${S.onlyDose ? "checked" : ""}> ${esc(T.onlyDose)}</label>
      </div>
      <div id="count" class="count" aria-live="polite"></div>
      <ul id="list" class="list"></ul>
      <div class="more" id="more"></div>`;
    const q = document.getElementById("q");
    const draw = () => {
      const res = searchIndex(S.query, S.cls, S.onlyDose, S.kind);
      document.getElementById("count").textContent = res.length ? T.results(res.length) : T.noResults;
      document.getElementById("list").innerHTML = res.slice(0, S.listLimit).map((s) => {
        const cls = canonClasses(s.classes).filter((c) => !META_CLASSES.has(c)).slice(0, 3);
        return `<li><a href="#/s/${encodeURIComponent(s.id)}"><div class="nm">${esc(s.name)}</div>
          ${s.aliases.length ? `<div class="al">${esc(s.aliases.slice(0, 4).join(", "))}</div>` : ""}
          <div class="tags">${kindTags(s)}${cls.map((c) => `<span class="tag">${esc(trClass(c))}</span>`).join("")}${!cls.length && s.acls && s.acls[0] ? `<span class="tag">${esc(trGroup(s.acls[0]))}</span>` : ""}${legalTag(s.lg)}</div></a></li>`;
      }).join("");
      document.getElementById("more").innerHTML = res.length > S.listLimit
        ? `<button class="btn ghost" id="moreBtn">${S.lang === "pl" ? "Pokaż więcej" : "Show more"} (${res.length - S.listLimit})</button>` : "";
      const mb = document.getElementById("moreBtn");
      if (mb) mb.onclick = () => { S.listLimit += 240; draw(); };
    };
    q.addEventListener("input", () => { S.query = q.value; S.listLimit = 120; draw(); });
    q.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const r = searchIndex(S.query, S.cls, S.onlyDose, S.kind); if (r[0]) location.hash = `#/s/${r[0].id}`; }
    });
    document.getElementById("cls").addEventListener("change", (e) => { S.cls = e.target.value; S.listLimit = 120; draw(); });
    document.getElementById("kind").addEventListener("change", (e) => { S.kind = e.target.value; S.listLimit = 120; draw(); });
    document.getElementById("od").addEventListener("change", (e) => { S.onlyDose = e.target.checked; draw(); });
    draw();
    q.focus();
  }

  // ------------------------------------------------------------------ dose logic
  const LEVELS = ["below", "threshold", "light", "common", "strong", "heavy", "extreme"];
  const LV_COLOR = (l) => `var(--lvl-${l})`;
  const MASS = { "µg": 0.001, "mg": 1, "g": 1000 };

  function classifyDose(d, x) {
    const th = d.threshold, L = d.light, C = d.common, St = d.strong, H = d.heavy;
    let gap = false;
    if (H != null && x >= 2 * H) return { level: "extreme" };
    if (H != null && x >= H) return { level: "heavy" };
    const inR = (r) => r && x >= r.min && x <= r.max;
    if (inR(St)) return { level: "strong" };
    if (inR(C)) return { level: "common" };
    if (inR(L)) return { level: "light" };
    if (St && x > St.max) return { level: H == null ? "heavy" : "strong", gap: true };
    if (St && x >= St.min) return { level: "strong" };
    if (C && x > C.max) { gap = true; return { level: "common", gap }; }
    if (L && x > L.max) { gap = true; return { level: "light", gap }; }
    if (th != null && x >= th) return { level: "threshold" };
    if (th == null && L && x < L.min) return { level: "below" };
    return { level: "below" };
  }

  function doseBoundaries(d) {
    // returns [{level, from, to}] for the scale
    const segs = [];
    const th = d.threshold ?? d.light?.min ?? null;
    if (th != null) segs.push({ level: "below", from: 0, to: th });
    if (d.light) segs.push({ level: "threshold", from: th ?? 0, to: d.light.min }, { level: "light", from: d.light.min, to: d.light.max });
    if (d.common) segs.push({ level: "common", from: d.common.min, to: d.common.max });
    if (d.strong) segs.push({ level: "strong", from: d.strong.min, to: d.strong.max });
    const topKnown = d.heavy ?? d.strong?.max ?? d.common?.max;
    if (topKnown != null) segs.push({ level: "heavy", from: topKnown, to: topKnown * 2 });
    if (topKnown != null && d.heavy != null) segs.push({ level: "extreme", from: d.heavy * 2, to: d.heavy * 2.6 });
    return segs.filter((s) => s.to > s.from);
  }

  function renderScale(d, value) {
    const segs = doseBoundaries(d);
    if (!segs.length) return "";
    const max = Math.max(segs[segs.length - 1].to, value != null ? value * 1.08 : 0);
    const T = t();
    let html = `<div class="scale" aria-hidden="true">`;
    let pos = 0;
    for (const s of segs) {
      const from = Math.max(s.from, pos);
      if (s.to <= from) continue;
      const w = ((s.to - from) / max) * 100;
      html += `<div class="seg" style="width:${w}%;background:${LV_COLOR(s.level)}"><span>${fmt(from)}</span>${w > 9 ? `<em>${esc(T.level[s.level].split(" ")[0])}</em>` : ""}</div>`;
      pos = s.to;
    }
    if (pos < max) html += `<div class="seg" style="width:${((max - pos) / max) * 100}%;background:var(--lvl-extreme)"><span>${fmt(pos)}</span></div>`;
    if (value != null) html += `<div class="marker" style="left:${Math.min(100, (value / max) * 100)}%"><b>${fmt(value)} ${esc(d.units)}</b></div>`;
    return html + `</div>`;
  }

  function doseTable(d) {
    const T = t();
    const rng = (r) => r ? `${fmt(r.min)}–${fmt(r.max)} ${esc(d.units)}` : "–";
    const rows = [
      ["threshold", d.threshold != null ? `${fmt(d.threshold)} ${esc(d.units)}` : "–"],
      ["light", rng(d.light)], ["common", rng(d.common)], ["strong", rng(d.strong)],
      ["heavy", d.heavy != null ? `${fmt(d.heavy)} ${esc(d.units)} +` : "–"],
    ];
    return `<table class="dose-table"><tbody>${rows.map(([l, v]) => `<tr><th><span class="swatch" style="background:${LV_COLOR(l)}"></span>${esc(T.level[l])}</th><td>${v}</td></tr>`).join("")}</tbody></table>`;
  }

  // ------------------------------------------------------------------ duration
  const toMin = (v, u) => v == null ? null : (/hour/.test(u || "") ? v * 60 : /day/.test(u || "") ? v * 1440 : /sec/.test(u || "") ? v / 60 : v);
  const fmtDur = (r) => {
    if (!r) return "–";
    const T = t();
    const unit = /hour/.test(r.units) ? T.hours : /min/.test(r.units) ? T.minutes : r.units;
    return r.min === r.max || r.max == null ? `${fmt(r.min)} ${unit}` : `${fmt(r.min)}–${fmt(r.max)} ${unit}`;
  };
  function renderTimeline(dur) {
    if (!dur) return "";
    const T = t();
    const phases = [["onset", "#9fc7b8"], ["comeup", "#5fae8f"], ["peak", "#2f8f6b"], ["offset", "#7a9e93"]];
    const mids = phases.map(([k]) => { const r = dur[k]; return r ? (toMin(r.min, r.units) + toMin(r.max ?? r.min, r.units)) / 2 : 0; });
    const sum = mids.reduce((a, b) => a + b, 0);
    let bar = "";
    if (sum > 0) {
      bar = `<div class="tl" role="img" aria-label="${esc(T.timeline)}">` + phases.map(([k, c], i) => mids[i] ? `<div style="flex:${mids[i]};background:${c}" title="${esc(T[k])}: ${esc(fmtDur(dur[k]))}">${esc(T[k])}</div>` : "").join("") + `</div>`;
    }
    const items = [...phases.map(([k, c]) => [k, c]), ["total", "transparent"], ["afterglow", "transparent"]]
      .filter(([k]) => dur[k]).map(([k, c]) => `<span><span class="swatch" style="background:${c};${c === "transparent" ? "border:1px solid var(--line)" : ""}"></span>${esc(T[k])}: <b>${esc(fmtDur(dur[k]))}</b></span>`).join("");
    return bar + `<div class="tl-legend">${items}</div>`;
  }

  // ------------------------------------------------------------------ interactions
  const TS_SEV = { "Dangerous": "dangerous", "Unsafe": "unsafe", "Caution": "caution", "Low Risk & Synergy": "low", "Low Risk & No Synergy": "low", "Low Risk & Decrease": "lowdec" };
  const SEV_RANK = { dangerous: 4, unsafe: 3, caution: 2, uncertain: 2, low: 1, lowdec: 1 };
  const sevBadge = (sev, label) => `<span class="sev sev-${sev}">${esc(label)}</span>`;

  // names by which a substance can be referred to in PW interaction lists
  function matchKeys(sub) {
    const keys = new Set();
    const add = (s) => { if (!s) return; const n = norm(s); if (n.length >= 2) { keys.add(n); keys.add(n.replace(/s$/, "")); keys.add(n + "s"); } };
    add(sub.name);
    (sub.aliases || []).forEach((a) => { if (norm(a).length >= 4) add(a); });
    const cls = sub.classes ? [...(sub.classes.psychoactive || []), ...(sub.classes.chemical || []), ...(sub.classes.atc || [])] : (sub.classesFlat || []);
    cls.forEach(add);
    if (sub.tripsitGroup && S.combos.labels[sub.tripsitGroup]) add(S.combos.labels[sub.tripsitGroup]);
    if (sub.tripsitGroup === "ssris") add("SSRIs");
    if (sub.tripsitGroup === "maois") add("MAOIs");
    // generic placeholders like 2C-T-x / 25x-NBOMe / DOx / 5-MeO-xxT
    return keys;
  }
  function pwHits(from, to) {
    const keys = matchKeys(to);
    const out = [];
    for (const sev of ["dangerous", "unsafe", "uncertain"]) {
      for (const label of (from.interactions?.[sev] || [])) {
        const n = norm(label);
        if (keys.has(n) || keys.has(n.replace(/s$/, ""))) out.push({ sev, label });
      }
    }
    return out;
  }
  function tsHit(a, b) {
    const ga = a.tripsitGroup, gb = b.tripsitGroup;
    if (!gb) return null;
    if (a.tripsitCombos && a.tripsitCombos[gb]) return { ...a.tripsitCombos[gb], ga, gb };
    if (ga && S.combos.combos[ga] && S.combos.combos[ga][gb]) return { ...S.combos.combos[ga][gb], ga, gb };
    if (ga && S.combos.combos[gb] && S.combos.combos[gb][ga]) return { ...S.combos.combos[gb][ga], ga, gb };
    return null;
  }

  function ddiHit(a, b) {
    if (!a.ddinter || !b.name) return null;
    const keys = new Set([norm(b.name), ...(b.aliases || []).slice(0, 8).map(norm)]);
    for (const [pn, lv, rid] of a.ddinter) {
      if ((rid && rid === b.id) || keys.has(norm(pn))) return { a: a.name, b: pn, lv };
    }
    return null;
  }

  // pseudo substances for medication groups (for the checker)
  function groupEntries() {
    return Object.entries(S.combos.labels).map(([k, label]) => ({
      id: "group:" + k, name: label, aliases: [], group: k, isGroup: true, classes: [], src: "",
    }));
  }
  async function loadForCheck(entry) {
    if (entry.isGroup) {
      return { name: entry.name, aliases: [], classes: { psychoactive: [entry.name], chemical: [] }, tripsitGroup: entry.group, interactions: {}, tripsitCombos: null, isGroup: true };
    }
    return getSub(entry.id);
  }

  function renderSources(sources) {
    if (!sources || !sources.length) return "";
    return `<div class="refs">${sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc((s.author || "").split(",")[0])} – ${esc(s.title)}</a>`).join("<br>")}</div>`;
  }

  function comboHits(a, b) {
    const T = t();
    const hits = [];
    const ts = tsHit(a, b) || tsHit(b, a);
    if (ts) hits.push({ src: "TripSit", sev: TS_SEV[ts.status] || "caution", label: T.tsStatus[ts.status] || ts.status, note: ts.note, sources: ts.sources, via: [ts.ga, ts.gb], a: a.name, b: b.name });
    const dd = ddiHit(a, b) || ddiHit(b, a);
    if (dd) hits.push({ src: "DDInter", sev: dd.lv === "Ma" ? "unsafe" : "caution", label: T.ddiLevel[dd.lv], note: `${dd.a} + ${dd.b}` });
    for (const h of pwHits(a, b)) hits.push({ src: "PsychonautWiki", sev: h.sev, label: T.sev[h.sev], note: `${a.name} → ${h.label}` });
    for (const h of pwHits(b, a)) hits.push({ src: "PsychonautWiki", sev: h.sev, label: T.sev[h.sev], note: `${b.name} → ${h.label}` });
    hits.sort((x, y) => SEV_RANK[y.sev] - SEV_RANK[x.sev]);
    return hits;
  }
  const SEV_COLOR = { dangerous: "var(--sev-dangerous)", unsafe: "var(--sev-unsafe)", caution: "var(--sev-caution)", uncertain: "var(--sev-caution)", low: "var(--sev-low)", lowdec: "var(--sev-lowdec)" };

  async function comboHTML(a, b) {
    const T = t();
    const hits = comboHits(a, b);
    if (!hits.length) return `<div class="verdict" style="background:var(--muted)">?</div><p>${esc(T.noComboData)}</p>`;
    const top = hits[0];
    const color = SEV_COLOR[top.sev];
    const viaTxt = (h) => {
      if (!h.via) return "";
      const own = new Set([norm(h.a), norm(h.b)]);
      const gl = h.via.filter(Boolean).map((g) => S.combos.labels[g] || g);
      if (gl.every((g) => own.has(norm(g)))) return "";
      const lbl = gl.map(trGroup).join(" + ");
      return lbl ? ` <span class="muted small">(${esc(T.viaGroup)}: ${esc(lbl)})</span>` : "";
    };
    const dn = (x) => x.isGroup ? trGroup(x.name) : x.name;
    return `<div class="verdict" style="background:${color}">${esc(dn(a))} + ${esc(dn(b))}: ${esc(top.label)}</div>
      <ul class="ix-list">${hits.map((h) => `<li><div>${sevBadge(h.sev, h.label)}<div class="muted small">${esc(h.src)}</div></div>
        <div class="ix-note">${h.note ? esc(h.note) + (h.src === "TripSit" && S.lang === "pl" ? ` <span class="tag grey">${T.enOnly}</span>` : "") : ""}${viaTxt(h)}
        ${h.sources && h.sources.length ? `<details><summary>${esc(T.tsRefs)} (${h.sources.length})</summary>${renderSources(h.sources)}</details>` : ""}</div></li>`).join("")}</ul>`;
  }

  // ------------------------------------------------------------------ picker widget
  function picker(el, { placeholder, includeGroups, onPick, initial }) {
    const pool = includeGroups ? [...groupEntries(), ...S.index] : S.index;
    el.innerHTML = `<input class="input" type="text" role="combobox" aria-expanded="false" autocomplete="off" placeholder="${esc(placeholder)}"><ul role="listbox" hidden></ul>`;
    const inp = el.querySelector("input"), ul = el.querySelector("ul");
    let items = [], sel = 0;
    if (initial) inp.value = initial.name;
    const close = () => { ul.hidden = true; inp.setAttribute("aria-expanded", "false"); };
    const show = () => {
      const nq = norm(inp.value);
      const groups = includeGroups ? groupEntries().filter((g) => !nq || norm(g.name).includes(nq) || norm(trGroup(g.name)).includes(nq)) : [];
      items = [...groups.slice(0, nq ? 6 : 8), ...searchIndex(inp.value, "", false).slice(0, 30)];
      sel = 0;
      ul.innerHTML = items.map((s, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${esc(s.isGroup ? trGroup(s.name) : s.name)}${s.isGroup ? `<small>${esc(t().groupEntry)}</small>` : (s.aliases[0] ? `<small>${esc(s.aliases.slice(0, 2).join(", "))}</small>` : "")}</li>`).join("");
      ul.hidden = !items.length; inp.setAttribute("aria-expanded", String(!!items.length));
    };
    const pick = (i) => { const s = items[i]; if (!s) return; inp.value = s.isGroup ? trGroup(s.name) : s.name; close(); onPick(s); };
    inp.addEventListener("input", show);
    inp.addEventListener("focus", show);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { sel = Math.min(items.length - 1, sel + 1); e.preventDefault(); }
      else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); e.preventDefault(); }
      else if (e.key === "Enter") { pick(sel); e.preventDefault(); return; }
      else if (e.key === "Escape") { close(); return; }
      else return;
      ul.querySelectorAll("li").forEach((li, i) => li.setAttribute("aria-selected", String(i === sel)));
      ul.children[sel]?.scrollIntoView({ block: "nearest" });
    });
    ul.addEventListener("mousedown", (e) => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
    inp.addEventListener("blur", () => setTimeout(close, 120));
    return pool;
  }

  // ------------------------------------------------------------------ substance page
  async function renderSubstance(id) {
    const T = t();
    $main.innerHTML = `<p class="muted">${esc(T.loading)}</p>`;
    const d = await getSub(id);
    if (decodeURIComponent(location.hash.replace(/^#\/?s\//, "")) !== id) return; // user navigated away meanwhile
    const cls = canonClasses([...(d.classes.psychoactive || []), ...(d.classes.tripsit || [])]);
    const mainCls = cls.filter((c) => !META_CLASSES.has(c));
    const metaCls = cls.filter((c) => META_CLASSES.has(c));
    const doseRoas = (d.roas || []).filter((r) => r.dose && (r.dose.common || r.dose.light || r.dose.strong));
    const durRoas = (d.roas || []).filter((r) => r.duration && Object.values(r.duration).some(Boolean));
    const hasRisks = d.toxicity?.length || d.addictionPotential || d.tolerance || d.crossTolerances?.length || d.doseNote || d.advice || d.detection || d.reagents;
    const ix = d.interactions || {};
    const hasPwIx = ["dangerous", "unsafe", "uncertain"].some((k) => ix[k]?.length);
    const tsCombos = d.tripsitCombos || (d.tripsitGroup && S.combos.combos[d.tripsitGroup]) || null;

    const sections = [
      ["overview", T.overview, true],
      ["legal", T.legalTitle, true],
      ["dose", T.doseTitle, true],
      ["timeline", T.timeline, durRoas.length || d.tripsitTiming],
      ["effects", T.effects, true],
      ["risks", T.risks, hasRisks],
      ["medical", T.medTitle, d.medical],
      ["herbal", T.herbTitle, d.herbal],
      ["interactions", T.interactions, true],
      ["chemistry", T.chemistry, d.pubchem],
      ["research", T.research, true],
      ["erowid", "Erowid", true],
      ["links", T.links, true],
    ].filter((s) => s[2]);

    // summaries
    const sums = [];
    const wiki = d.summary.wikipedia;
    if (wiki) {
      const w = S.lang === "pl" && wiki.pl ? wiki.pl : wiki.en;
      sums.push({ key: "wiki", label: T.summaryFromWiki, text: w.text, url: w.url, fallback: S.lang === "pl" && !wiki.pl });
    }
    if (d.summary.psychonautwiki) sums.push({ key: "pw", label: T.summaryFromPW, text: d.summary.psychonautwiki, url: d.links.psychonautwiki, fallback: S.lang === "pl" });
    if (d.summary.tripsit) sums.push({ key: "ts", label: T.summaryFromTS, text: d.summary.tripsit, url: d.links.tripsitFactsheet, fallback: S.lang === "pl" });
    if (S.lang !== "pl") sums.sort((a, b) => (a.key === "pw" ? -1 : 0) - (b.key === "pw" ? -1 : 0));

    $main.innerHTML = `
      <div class="subhead">
        <a class="back" href="#/">${esc(T.back)}</a>
        <h1>${esc(d.name)}</h1>
        <div class="tags">${(d.kinds || []).filter((k) => k !== "psychoactive").map((k) => `<span class="tag kind-${k[0]}">${esc(T.kindTag[k])}</span>`).join("")}${legalTag((d.legal && (d.legal.groups || [d.legal.generic])) || [])}</div>
        <dl class="meta-grid">
          ${d.aliases.length ? `<dt>${esc(T.aliases)}</dt><dd>${esc(d.aliases.slice(0, 18).join(", "))}</dd>` : ""}
          ${mainCls.length || metaCls.length ? `<dt>${esc(T.classes)}</dt><dd class="tags">${mainCls.map((c) => `<span class="tag">${esc(trClass(c))}</span>`).join("")}${metaCls.map((c) => `<span class="tag grey">${esc(trClass(c))}</span>`).join("")}</dd>` : ""}
          ${d.classes.chemical?.length ? `<dt>${esc(T.chemClass)}</dt><dd>${esc(d.classes.chemical.join(", "))}</dd>` : ""}
          ${d.atc?.length ? `<dt>${esc(T.atcLbl)}</dt><dd>${d.atc.map((a) => `<span title="${esc(atc1(a))}">${esc(a)}</span>`).join(", ")} <span class="muted small">· ${esc(atc1(d.atc[0]))}${d.classes.atc?.length ? " · " + esc(d.classes.atc.slice(0, 2).map(trGroup).join(", ")) : ""}</span></dd>` : ""}
          ${d.plChem ? `<dt>${esc(T.legalChem)}</dt><dd>${esc(d.plChem)}</dd>` : ""}
          <dt>${esc(T.sourcesAvail)}</dt><dd class="tags">${Object.entries(d.sources).filter(([, v]) => v).map(([k]) => `<span class="tag grey">${esc({ psychonautwiki: "PsychonautWiki", tripsit: "TripSit", wikipedia: "Wikipedia", erowid: "Erowid", pubchem: "PubChem", pubmed: "PubMed" }[k])}</span>`).join("")}</dd>
        </dl>
      </div>
      <div id="profilePanel"></div>
      <div class="layout">
        <nav class="toc" aria-label="${esc(T.sectionNav)}"><div class="label">${esc(T.sectionNav)}</div>${sections.map(([k, l]) => `<a href="javascript:void(0)" data-jump="${k}">${esc(l)}</a>`).join("")}</nav>
        <div>
          <section class="card" id="sec-overview"><h2>${esc(T.overview)}</h2>
            ${sums.length ? `<div class="tabs" role="tablist">${sums.map((s, i) => `<button role="tab" aria-selected="${i === 0}" data-sum="${i}">${esc(s.label)}</button>`).join("")}</div><div id="sumBody"></div>` : `<p class="muted">–</p>`}
          </section>

          <section class="card" id="sec-legal"><h2>${esc(T.legalTitle)}</h2>${legalHTML(d)}</section>

          <section class="card" id="sec-dose"><h2>${esc(T.doseTitle)}</h2>
            ${doseRoas.length ? `<p class="muted small">${esc(T.doseHelp)}</p>
              <form class="dose-form" id="doseForm">
                <label class="field">${esc(T.route)}<select id="roa">${doseRoas.map((r, i) => `<option value="${i}">${esc(cap(trRoa(r.name)))}</option>`).join("")}</select></label>
                <label class="field">${esc(T.dose)}<input class="input" id="doseVal" type="number" min="0" step="any" inputmode="decimal" required></label>
                <label class="field">${esc(T.unit)}<select id="doseUnit"></select></label>
                <label class="field" id="bwField" hidden>${esc(T.bodyWeight)}<input class="input" id="bw" type="number" min="20" max="250" value="70"></label>
                <button class="btn" type="submit">${esc(T.classify)}</button>
              </form>
              <div id="doseOut" class="dose-result" aria-live="polite"></div>
              <div id="doseTable"></div>
              <p class="src-line" id="doseSrc"></p>` : `<p>${esc(d.medical || d.herbal?.posology ? T.seeMedical : T.noDose)}</p>`}
            ${d.tolerance || (d.kinds || []).includes("psychoactive") ? `<div id="tolBox"></div>` : ""}
          </section>

          ${durRoas.length || d.tripsitTiming ? `<section class="card" id="sec-timeline"><h2>${esc(T.timeline)}</h2>
            ${durRoas.map((r) => `<h3>${esc(cap(trRoa(r.name)))}</h3>${renderTimeline(r.duration)}${r.bioavailability ? `<p class="small muted">${esc(T.bioavailability)}: ${fmt(r.bioavailability.min)}–${fmt(r.bioavailability.max)}%</p>` : ""}`).join("")}
            ${!durRoas.length && d.tripsitTiming ? `<dl class="kv">${[["onset", d.tripsitTiming.onset], ["total", d.tripsitTiming.duration], ["afterglow", d.tripsitTiming.afterEffects]].filter((x) => x[1]).map(([k, v]) => `<dt>${esc(T[k])}</dt><dd>${esc(v)}</dd>`).join("")}</dl><p class="src-line">TripSit</p>` : `<p class="src-line">PsychonautWiki</p>`}
          </section>` : ""}

          <section class="card" id="sec-effects"><h2>${esc(T.effects)}</h2>${effectsHTML(d)}</section>

          ${hasRisks ? `<section class="card" id="sec-risks"><h2>${esc(T.risks)}</h2>${risksHTML(d)}</section>` : ""}

          ${d.medical ? `<section class="card" id="sec-medical"><h2>${esc(T.medTitle)}</h2>${medicalHTML(d)}</section>` : ""}
          ${d.herbal ? `<section class="card" id="sec-herbal"><h2>${esc(T.herbTitle)}</h2>${herbalHTML(d)}</section>` : ""}

          <section class="card" id="sec-interactions"><h2>${esc(T.interactions)}</h2>
            <div class="search-row"><div class="picker" id="ixPick"></div></div>
            <div id="ixOut" class="combo-result"></div>
            ${hasPwIx ? `<h3>${esc(T.pwInteractions)}</h3><div class="pw-ix">${["dangerous", "unsafe", "uncertain"].filter((k) => ix[k]?.length).map((k) => `<div>${sevBadge(k, T.sev[k])}<ul class="refs-list" style="margin-top:6px">${ix[k].map((n) => `<li>${esc(trGroup(n))}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
            ${tsCombos ? `<h3>${esc(T.tsInteractions)}${d.tripsitCombos ? "" : ` <span class="muted small">(${esc(T.viaGroup)}: ${esc(trGroup(S.combos.labels[d.tripsitGroup]))})</span>`}</h3>${tsTableHTML(tsCombos)}` : ""}
            ${d.ddinter?.length ? `<h3>${esc(T.ddiTitle)}</h3><div id="ddiBox"></div>` : ""}
            ${!hasPwIx && !tsCombos && !d.ddinter?.length ? `<p class="muted">${esc(T.noInteractions)}</p>` : ""}
          </section>

          ${d.pubchem ? `<section class="card" id="sec-chemistry"><h2>${esc(T.chemistry)}</h2><dl class="kv">
            ${d.pubchem.formula ? `<dt>${esc(T.formula)}</dt><dd>${esc(d.pubchem.formula)}</dd>` : ""}
            ${d.pubchem.mw ? `<dt>${esc(T.mw)}</dt><dd>${esc(d.pubchem.mw)} g/mol</dd>` : ""}
            ${d.pubchem.iupac ? `<dt>${esc(T.iupac)}</dt><dd>${esc(d.pubchem.iupac)}</dd>` : ""}
            ${d.pubchem.xlogp != null ? `<dt>${esc(T.logp)}</dt><dd>${esc(d.pubchem.xlogp)}</dd>` : ""}
            <dt>PubChem CID</dt><dd><a href="${esc(d.links.pubchem)}" target="_blank" rel="noopener">${esc(d.pubchem.cid)}</a></dd></dl>
            <p class="src-line">PubChem (NIH). ${S.lang === "pl" ? "Dopasowanie po nazwie – zweryfikuj dla mieszanin i roślin." : "Matched by name – verify for mixtures and plants."}</p></section>` : ""}

          <section class="card" id="sec-research"><h2>${esc(T.research)}</h2>${researchHTML(d)}</section>

          <section class="card" id="sec-erowid"><h2>Erowid</h2>${erowidHTML(d)}</section>

          <section class="card" id="sec-links"><h2>${esc(T.links)}</h2><ul class="links">${linksHTML(d)}</ul></section>
        </div>
      </div>`;

    // wire: section nav
    $main.querySelectorAll("[data-jump]").forEach((a) => a.addEventListener("click", () => document.getElementById("sec-" + a.dataset.jump)?.scrollIntoView()));

    // wire: summaries
    if (sums.length) {
      const showSum = (i) => {
        const s = sums[i];
        $main.querySelectorAll("[data-sum]").forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.sum === i)));
        document.getElementById("sumBody").innerHTML = `${s.fallback ? `<p class="small muted">${esc(T.noPolish)}</p>` : ""}<p class="prose">${esc(s.text)}</p>${s.url ? `<p class="src-line"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)} ↗</a> · CC BY-SA 4.0</p>` : ""}`;
      };
      $main.querySelectorAll("[data-sum]").forEach((b) => b.addEventListener("click", () => showSum(+b.dataset.sum)));
      showSum(0);
    }

    // wire: dose
    if (doseRoas.length) {
      const roaSel = document.getElementById("roa"), unitSel = document.getElementById("doseUnit");
      const valIn = document.getElementById("doseVal"), out = document.getElementById("doseOut");
      const bwField = document.getElementById("bwField"), bwIn = document.getElementById("bw");
      const cur = () => doseRoas[+roaSel.value].dose;
      const isPerKg = () => /\/kg/.test(cur().units || "");
      const baseUnit = () => (cur().units || "").replace(/\s*of body weight/, "");
      const setupUnits = () => {
        const u = baseUnit();
        const mass = u.replace(/\/kg/, "");
        const opts = MASS[mass] ? Object.keys(MASS) : [u];
        unitSel.innerHTML = opts.map((o) => `<option ${o === mass || o === u ? "selected" : ""}>${esc(o)}</option>`).join("");
        bwField.hidden = !isPerKg();
        document.getElementById("doseTable").innerHTML = renderScale({ ...cur(), units: baseUnit() }, null) + doseTable({ ...cur(), units: baseUnit() });
        document.getElementById("doseSrc").textContent = T.doseSrc(doseRoas[+roaSel.value]._src === "tripsit" ? "TripSit" : "PsychonautWiki");
        out.innerHTML = "";
        S.curDose = null;
        document.dispatchEvent(new CustomEvent("wrota:dose"));
      };
      const run = () => {
        const raw = parseFloat(String(valIn.value).replace(",", "."));
        if (!(raw >= 0)) return;
        const u = baseUnit(), mass = u.replace(/\/kg/, "");
        let x = raw;
        if (MASS[mass] && MASS[unitSel.value]) x = raw * MASS[unitSel.value] / MASS[mass];
        if (isPerKg()) x = x / Math.max(1, parseFloat(bwIn.value) || 70);
        const d0 = { ...cur(), units: u };
        const r = classifyDose(d0, x);
        S.curDose = { x, units: u, dose: d0 };
        document.dispatchEvent(new CustomEvent("wrota:dose"));
        out.innerHTML = `<div><span class="level-badge" style="background:${LV_COLOR(r.level)}">${esc(T.level[r.level])}</span>
          <span class="muted small" style="margin-left:8px">${fmt(x)} ${esc(u)} · ${esc(cap(trRoa(doseRoas[+roaSel.value].name)))}</span></div>
          <p>${esc(T.levelDesc[r.level])}${r.gap ? ` <span class="muted small">${esc(T.gapNote)}</span>` : ""}</p>
          ${(r.level === "heavy" || r.level === "extreme") ? `<p class="small" style="color:var(--sev-dangerous);font-weight:600">${esc(T.emergency)}</p>` : ""}`;
        document.getElementById("doseTable").innerHTML = renderScale(d0, x) + doseTable(d0);
      };
      roaSel.addEventListener("change", setupUnits);
      document.getElementById("doseForm").addEventListener("submit", (e) => { e.preventDefault(); run(); });
      valIn.addEventListener("input", run); unitSel.addEventListener("change", run); bwIn.addEventListener("input", run);
      setupUnits();
    }

    if (d.ddinter?.length) renderDdi(d);
    if (window.WrotaProfile) window.WrotaProfile.renderPanel(d, document.getElementById("profilePanel"));
    S.curDose = null;
    if (window.WrotaTolerance) window.WrotaTolerance.render(d, document.getElementById("tolBox"));
    const pw = window.WrotaProfile?.get()?.weight;
    const bwIn0 = document.getElementById("bw");
    if (pw && bwIn0) bwIn0.value = pw;

    // wire: interaction picker
    picker(document.getElementById("ixPick"), {
      placeholder: T.checkWith, includeGroups: true,
      onPick: async (entry) => {
        const o = document.getElementById("ixOut");
        o.innerHTML = `<p class="muted">${esc(T.loading)}</p>`;
        const other = await loadForCheck(entry);
        o.innerHTML = await comboHTML(d, other) + `<p class="small"><a href="#/combo/${encodeURIComponent(d.id)}/${encodeURIComponent(entry.id)}">${esc(T.checker)} ↗</a></p>`;
      },
    });
  }

  function atc1(a) {
    const k = (a || "")[0];
    return S.lang === "pl" ? (PL.atc1[k] || "") : ({ A: "Alimentary tract & metabolism", B: "Blood", C: "Cardiovascular system", D: "Dermatologicals", G: "Genito-urinary system & sex hormones", H: "Systemic hormonal preparations", J: "Anti-infectives for systemic use", L: "Antineoplastic & immunomodulating agents", M: "Musculo-skeletal system", N: "Nervous system", P: "Antiparasitic products", R: "Respiratory system", S: "Sensory organs", V: "Various" }[k] || "");
  }

  function legalHTML(d) {
    const T = t(), L = d.legal;
    const actLink = (L && L.source) || null;
    if (!L) return `<p>${esc(T.legalNone)}</p><p class="src-line">${esc(T.legalDisclaimer)}</p>`;
    if (L.generic) {
      return `<p>${legalTag([L.generic])} <b>${esc(T.genericNames[L.generic] || L.generic)}</b></p><p>${esc(T.legalGeneric(L.generic))}</p>
        <p class="small">${esc(T.legalPossession)}</p>
        <p class="src-line">${esc(T.legalDisclaimer)}${actLink ? ` · <a href="${esc(actLink)}" target="_blank" rel="noopener">${esc(T.legalAct)} (${esc(L.act)}) ↗</a>` : ""}</p>`;
    }
    const rows = (L.groups || []).map((g) => `<li><span class="sev ${/^(I-P|IV-N|I-N)$/.test(g) ? "sev-dangerous" : g === "NSP" ? "sev-unsafe" : "sev-caution"}">${esc(g)}</span> <b>${esc(T.legalGroup(g))}</b><div class="muted small">${esc(T.legalGroupDesc[g] || "")}</div></li>`).join("");
    const names = (L.entries || []).map((e) => [e.inn, ...(e.names || [])].filter(Boolean).join(" / ")).filter(Boolean);
    return `<ul class="ix-list legal-list">${rows}</ul>
      ${names.length ? `<p class="small"><span class="muted">${esc(T.legalNameInAct)}:</span> ${esc([...new Set(names)].join("; "))}</p>` : ""}
      <p class="small">${esc(T.legalPossession)}</p>
      <p class="src-line">${esc(T.legalDisclaimer)} · <a href="${esc(actLink)}" target="_blank" rel="noopener">${esc(T.legalAct)} (${esc(L.act)}) ↗</a></p>`;
  }

  function medicalHTML(d) {
    const T = t(), M = d.medical;
    const en = S.lang === "pl" ? ` <span class="tag grey">${T.enOnly}</span>` : "";
    const order = ["boxed_warning", "indications_and_usage", "dosage_and_administration", "contraindications", "warnings_and_cautions", "warnings", "drug_interactions", "overdosage", "drug_abuse_and_dependence", "use_in_specific_populations", "pregnancy"];
    const block = (k, open) => M[k] ? `<details class="med-field${k === "boxed_warning" ? " boxed" : ""}" ${open ? "open" : ""}><summary>${esc(T.medFields[k])}${en}</summary><p>${esc(M[k])}</p></details>` : "";
    return `<p class="small muted">${esc(T.medNote)}</p>
      <dl class="kv">
        ${M.brands?.length ? `<dt>${esc(T.brands)}</dt><dd>${esc(M.brands.slice(0, 15).join(", "))}</dd>` : ""}
        ${M.routes?.length ? `<dt>${esc(T.routesLbl)}</dt><dd>${esc(M.routes.map((r) => trRoa(r.toLowerCase())).join(", "))}</dd>` : ""}
        ${M.csa ? `<dt>${esc(T.csa)}</dt><dd>${esc(M.csa)}</dd>` : ""}
      </dl>
      ${order.map((k) => block(k, k === "boxed_warning" || k === "dosage_and_administration")).join("")}
      <p class="src-line">openFDA / DailyMed (U.S. National Library of Medicine) · public domain${M.url ? ` · <a href="${esc(M.url)}" target="_blank" rel="noopener">${esc(T.labelLink)} ↗</a>` : ""}${M.updated ? ` · ${esc(M.updated.slice(0, 4))}-${esc(M.updated.slice(4, 6))}` : ""}</p>`;
  }

  function herbalHTML(d) {
    const T = t(), H = d.herbal;
    const en = S.lang === "pl" ? ` <span class="tag grey">${T.enOnly}</span>` : "";
    const order = ["indications", "posology", "contraindications", "warnings", "interactions", "pregnancy", "adverse", "overdose"];
    const any = order.some((k) => H[k]);
    return `<p class="small muted">${esc(T.herbNote)}</p>
      <dl class="kv"><dt>Latin</dt><dd><i>${esc(H.latin)}</i></dd>${H.botanical ? `<dt>${S.lang === "pl" ? "Roślina" : "Plant"}</dt><dd><i>${esc(H.botanical)}</i></dd>` : ""}
      ${H.area?.length ? `<dt>${S.lang === "pl" ? "Obszar terapeutyczny" : "Therapeutic area"}</dt><dd>${esc(H.area.join(", "))}${en}</dd>` : ""}
      ${H.outcome ? `<dt>${esc(T.herbOutcome)}</dt><dd>${esc(H.outcome)}${en}</dd>` : ""}</dl>
      ${any ? order.map((k) => H[k] ? `<details class="med-field" ${k === "posology" ? "open" : ""}><summary>${esc(T.herbFields[k])}${en}</summary><p>${esc(H[k])}</p></details>` : "").join("") : `<p class="muted">${esc(T.herbNoMono)}</p>`}
      <p class="src-line">© European Medicines Agency (HMPC) · ${H.url ? `<a href="${esc(H.url)}" target="_blank" rel="noopener">EMA ↗</a>` : ""}${H.monograph ? ` · <a href="${esc(H.monograph)}" target="_blank" rel="noopener">${esc(T.monographLink)} ↗</a>` : ""}</p>`;
  }

  function renderDdi(d) {
    const T = t(), box = document.getElementById("ddiBox");
    const all = d.ddinter;
    const maj = all.filter((x) => x[1] === "Ma").length, mod = all.length - maj;
    let limit = 40, q = "";
    box.innerHTML = `<p class="small muted">${esc(T.ddiNote(maj, mod, d.ddinterMinor || 0))}</p>
      <input class="input" id="ddiQ" type="search" placeholder="${esc(T.ddiFilter)}" style="width:100%;max-width:360px;margin-bottom:8px">
      <ul class="ddi-list" id="ddiList"></ul><div id="ddiMore"></div>`;
    const draw = () => {
      const nq = norm(q);
      const items = all.filter((x) => !nq || norm(x[0]).includes(nq));
      document.getElementById("ddiList").innerHTML = items.slice(0, limit).map(([pn, lv, rid]) =>
        `<li><span class="sev ${lv === "Ma" ? "sev-unsafe" : "sev-caution"}">${esc(T.ddiLevel[lv])}</span> ${rid ? `<a href="#/s/${encodeURIComponent(rid)}">${esc(pn)}</a>` : esc(pn)}</li>`).join("");
      document.getElementById("ddiMore").innerHTML = items.length > limit ? `<button class="btn ghost" id="ddiMoreBtn">${esc(T.showAll(items.length))}</button>` : "";
      const b = document.getElementById("ddiMoreBtn");
      if (b) b.onclick = () => { limit = 100000; draw(); };
    };
    document.getElementById("ddiQ").addEventListener("input", (e) => { q = e.target.value; limit = 40; draw(); });
    draw();
  }

  function effectsHTML(d) {
    const T = t();
    const seen = new Set(), groups = {};
    for (const e of d.effects || []) {
      const name = cleanEffect(e.name);
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const info = effectInfo(e.name);
      (groups[info.group] ||= []).push({ name, ...info });
    }
    const order = [...CAT_ORDER, "Other"].filter((g) => groups[g]);
    let html = "";
    if (order.length) {
      html += `<p class="small muted">${esc(T.effectsNote)}</p>`;
      html += order.map((g) => `<div class="eff-group"><h3>${esc(S.lang === "pl" ? PL.effectCat[g] : g)} (${groups[g].length})</h3><div class="chips">${groups[g]
        .sort((a, b) => (b.bad - a.bad) || trEffect(a.name).localeCompare(trEffect(b.name)))
        .map((e) => `<a class="chip${e.bad ? " bad" : ""}" href="${esc(e.url || "#")}" target="_blank" rel="noopener" title="PsychonautWiki: ${esc(e.name)}">${e.bad ? "⚠ " : ""}${esc(trEffect(e.name))}</a>`).join("")}</div></div>`).join("");
      html += `<p class="src-line">PsychonautWiki · CC BY-SA 4.0</p>`;
    }
    if (d.tripsitEffects) html += `<h3>TripSit${S.lang === "pl" ? ` <span class="tag grey">${T.enOnly}</span>` : ""}</h3><p>${esc(d.tripsitEffects)}</p>`;
    return html || `<p class="muted">${esc(T.noEffects)}</p>`;
  }

  function risksHTML(d) {
    const T = t();
    const en = S.lang === "pl" ? ` <span class="tag grey">${T.enOnly}</span>` : "";
    const rows = [];
    if (d.toxicity?.length) rows.push([T.toxicity, d.toxicity.map(esc).join("; ") + en]);
    if (d.addictionPotential) rows.push([T.addiction, esc(d.addictionPotential) + en]);
    const tol = d.tolerance;
    if (tol) {
      if (tol.text) rows.push([T.tolerance, esc(tol.text) + en]);
      else rows.push([T.tolerance, [tol.full && `${esc(T.tolFull)}: ${esc(tol.full)}`, tol.half && `${esc(T.tolHalf)}: ${esc(tol.half)}`, tol.zero && `${esc(T.tolZero)}: ${esc(tol.zero)}`].filter(Boolean).join("<br>") + en]);
    }
    if (d.crossTolerances?.length) rows.push([T.crossTol, d.crossTolerances.map((c) => esc(c)).join(", ")]);
    if (d.doseNote) rows.push([T.doseNote, esc(d.doseNote.trim()) + en]);
    if (d.advice) rows.push([T.advice, esc(d.advice) + en]);
    if (d.detection) rows.push([T.detection, esc(d.detection) + en]);
    if (d.reagents) rows.push([T.reagents, esc(d.reagents) + en]);
    return `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
  }

  function tsTableHTML(combos) {
    const T = t();
    const entries = Object.entries(combos).map(([g, v]) => ({ g, ...v, sev: TS_SEV[v.status] || "caution" }))
      .sort((a, b) => SEV_RANK[b.sev] - SEV_RANK[a.sev] || a.g.localeCompare(b.g));
    return `<ul class="ix-list">${entries.map((e) => `<li><div><div class="ix-name">${esc(trGroup(S.combos.labels[e.g] || e.g))}</div>${sevBadge(e.sev, T.tsStatus[e.status] || e.status)}</div>
      <div class="ix-note">${e.note ? esc(e.note) + (S.lang === "pl" ? ` <span class="tag grey">${T.enOnly}</span>` : "") : ""}
      ${e.sources?.length ? `<details><summary>${esc(T.tsRefs)} (${e.sources.length})</summary>${renderSources(e.sources)}</details>` : ""}</div></li>`).join("")}</ul>
      <p class="src-line">TripSit combo chart · <a href="https://combo.tripsit.me" target="_blank" rel="noopener">combo.tripsit.me</a></p>`;
  }

  function researchHTML(d) {
    const T = t();
    const pm = d.pubmed;
    let html = "";
    if (pm) {
      html += `<p>${esc(T.pubmedCount(pm.count))} <a href="${esc(pm.search)}" target="_blank" rel="noopener">${esc(T.pubmedSearch)} ↗</a></p>`;
      if (pm.reviews?.length) html += `<h3>${esc(T.topReviews)}</h3><ol class="refs-list">${pm.reviews.map((r) => `<li><a href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.id)}/" target="_blank" rel="noopener">${esc(r.title)}</a> <span class="muted small">${esc(r.authors)} · ${esc(r.journal)} · ${esc(r.year)}</span></li>`).join("")}</ol>`;
    } else {
      html += `<p class="muted">${esc(T.noResearch)} <a href="https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(d.name)}" target="_blank" rel="noopener">${esc(T.pubmedSearch)} ↗</a></p>`;
    }
    const gen = d.tripsitSources?._general;
    if (gen?.length) html += `<details><summary>${esc(T.tsRefs)} (${gen.length})</summary><ul class="refs-list">${gen.map((s) => {
      const m = String(s).match(/^(.*?)\s*-\s*(https?:\S+)$/);
      return m ? `<li><a href="${esc(m[2])}" target="_blank" rel="noopener">${esc(m[1])}</a></li>` : `<li>${esc(s)}</li>`;
    }).join("")}</ul></details>`;
    return html;
  }

  const EROWID_KIND = {
    en: { main: "Overview (vault)", basics: "Basics", effects: "Effects", dose: "Dosage", health: "Health & safety", law: "Legal status", chemistry: "Chemistry", images: "Images", faq: "FAQ", media: "Media", journal: "Journal articles", testing: "Drug testing", spirit: "Culture & spirituality", experiences: "Experience reports" },
    pl: { main: "Przegląd (vault)", basics: "Podstawy", effects: "Efekty", dose: "Dawkowanie", health: "Zdrowie i bezpieczeństwo", law: "Status prawny", chemistry: "Chemia", images: "Zdjęcia", faq: "FAQ", media: "Media", journal: "Artykuły naukowe", testing: "Testowanie", spirit: "Kultura i duchowość", experiences: "Relacje użytkowników" },
  };
  function erowidHTML(d) {
    const e = d.erowid;
    const K = EROWID_KIND[S.lang];
    const order = ["main", "basics", "effects", "dose", "health", "law", "chemistry", "faq", "images", "journal", "testing", "media", "spirit"];
    const items = [];
    if (e?.vault) for (const k of order) if (e.vault[k]) items.push([e.vault[k], K[k]]);
    const exp = e?.experiences || d.links.erowidExperiences;
    if (exp) items.push([exp, K.experiences]);
    if (d.links.erowidPihkal) items.push([d.links.erowidPihkal, t().pihkal]);
    if (d.links.erowidTihkal) items.push([d.links.erowidTihkal, t().tihkal]);
    items.push([d.links.erowidSearch, t().erowidSearch]);
    const note = S.lang === "pl"
      ? "Odnośniki do działów Erowid dla tej substancji (otwierają się na erowid.org). Treści Erowid nie są kopiowane – są chronione prawem autorskim; adresy ustalono na podstawie publicznego indeksu Internet Archive."
      : "Links to this substance's Erowid vault sections (open on erowid.org). Erowid content is copyrighted and not copied here; page addresses were identified from the Internet Archive's public index.";
    return `<p class="small muted">${esc(note)}</p><ul class="links">${items.map(([u, l]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a></li>`).join("")}</ul>`;
  }

  function linksHTML(d) {
    const T = t(), L = d.links, w = d.summary.wikipedia;
    const items = [
      [L.psychonautwiki, "PsychonautWiki"], [L.tripsitFactsheet, "TripSit factsheet"], [L.tripsit !== L.tripsitFactsheet ? L.tripsit : null, "TripSit wiki"],
      [w?.en?.url, "Wikipedia (EN)"], [w?.pl?.url, "Wikipedia (PL)"],
      [L.pubchem, "PubChem"], [d.pubmed?.search, "PubMed"],
    ];
    return items.filter(([u]) => u).map(([u, l]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a></li>`).join("");
  }

  // ------------------------------------------------------------------ combo page
  function renderCombo(aId, bId) {
    const T = t();
    $main.innerHTML = `<h1>${esc(T.checker)}</h1><p class="lede">${esc(T.checkerHelp)}</p>
      <div class="notice" role="note">${esc(T.noComboData)}</div>
      <div class="card"><div class="search-row">
        <label class="field" style="flex:1 1 260px">${esc(T.substA)}<div class="picker" id="pa"></div></label>
        <label class="field" style="flex:1 1 260px">${esc(T.substB)}<div class="picker" id="pb"></div></label>
      </div><div id="comboOut" class="combo-result" aria-live="polite"></div></div>`;
    const all = [...groupEntries(), ...S.index];
    const find = (id) => all.find((x) => x.id === id);
    let A = aId ? find(aId) : null, B = bId ? find(bId) : null;
    const run = async () => {
      if (!A || !B) return;
      history.replaceState(null, "", `#/combo/${encodeURIComponent(A.id)}/${encodeURIComponent(B.id)}`);
      const o = document.getElementById("comboOut");
      o.innerHTML = `<p class="muted">${esc(T.loading)}</p>`;
      const [a, b] = await Promise.all([loadForCheck(A), loadForCheck(B)]);
      o.innerHTML = await comboHTML(a, b);
    };
    const dispName = (e) => e && (e.isGroup ? { name: trGroup(e.name) } : e);
    picker(document.getElementById("pa"), { placeholder: T.pickPh, includeGroups: true, initial: dispName(A), onPick: (s) => { A = s; run(); } });
    picker(document.getElementById("pb"), { placeholder: T.pickPh, includeGroups: true, initial: dispName(B), onPick: (s) => { B = s; run(); } });
    run();
  }

  // ------------------------------------------------------------------ about
  function renderAbout() {
    const pl = S.lang === "pl";
    const c = S.meta?.counts || {};
    $main.innerHTML = `<div class="about">
      <h1>${esc(t().navAbout)}</h1>
      <div class="notice" role="note"><strong>${esc(t().disclaimerTitle)}</strong>${esc(t().disclaimer)}</div>
      <section class="card"><h2>${pl ? "Jak to działa" : "How it works"}</h2>
        <p>${pl
          ? "Aplikacja nie korzysta z AI. Skrypt w Pythonie pobiera dane z publicznych API, łączy rekordy tej samej substancji z różnych źródeł i zapisuje je jako statyczne pliki JSON. Strona działa w całości w przeglądarce, bez serwera i bez śledzenia. Dane są odświeżane automatycznie raz w tygodniu."
          : "The app uses no AI. A Python script downloads data from public APIs, merges records for the same substance across sources and writes static JSON files. The site runs entirely in your browser, with no server and no tracking. Data is refreshed automatically once a week."}</p>
        <p>${pl
          ? "Klasyfikator dawki porównuje wpisaną wartość z zakresami (próg / lekka / typowa / silna / bardzo silna) podanymi dla danej drogi podania. Nie uwzględnia masy ciała (chyba że źródło podaje dawkę na kg), tolerancji, stanu zdrowia, leków ani czystości substancji."
          : "The dose classifier compares the entered value with the ranges (threshold / light / common / strong / heavy) given for the selected route. It does not account for body weight (unless the source gives a per-kg dose), tolerance, health, medication or purity."}</p>
        <p>${pl
          ? "Sprawdzanie interakcji łączy tabelę TripSit (31 grup substancji) z listami PsychonautWiki. Substancje są przypisywane do grup automatycznie (np. wszystkie benzodiazepiny do grupy „Benzodiazepiny”), co jest uproszczeniem."
          : "The interaction checker combines the TripSit chart (31 substance groups) with PsychonautWiki lists. Substances are assigned to groups automatically (e.g. every benzodiazepine to “Benzodiazepines”), which is a simplification."}</p>
      </section>
      <section class="card"><h2>${pl ? "Źródła danych" : "Data sources"}</h2>
        <table><thead><tr><th>${pl ? "Źródło" : "Source"}</th><th>${pl ? "Zakres" : "Used for"}</th><th>${pl ? "Licencja" : "License"}</th></tr></thead><tbody>
          <tr><td><a href="https://psychonautwiki.org" target="_blank" rel="noopener">PsychonautWiki</a></td><td>${pl ? "dawki, czas działania, tolerancja, efekty, toksyczność, interakcje" : "doses, durations, tolerance, effects, toxicity, interactions"} (${c.psychonautwiki ?? "–"})</td><td>CC BY-SA 4.0</td></tr>
          <tr><td><a href="https://github.com/TripSit/drugs" target="_blank" rel="noopener">TripSit</a></td><td>${pl ? "dawki, tabela łączeń z przypisami, wykrywalność, odczynniki" : "doses, combo chart with citations, detection, reagents"} (${c.tripsit ?? "–"})</td><td>CC BY-SA 4.0</td></tr>
          <tr><td><a href="https://www.wikipedia.org" target="_blank" rel="noopener">Wikipedia</a> EN/PL</td><td>${pl ? "opisy encyklopedyczne, teksty po polsku" : "encyclopedic summaries, Polish text"} (${c.wikipedia ?? "–"})</td><td>CC BY-SA 4.0</td></tr>
          <tr><td><a href="https://pubchem.ncbi.nlm.nih.gov" target="_blank" rel="noopener">PubChem</a></td><td>${pl ? "wzór, masa molowa, nazwa IUPAC" : "formula, molar mass, IUPAC name"} (${c.pubchem ?? "–"})</td><td>${pl ? "domena publiczna" : "public domain"}</td></tr>
          <tr><td><a href="https://pubmed.ncbi.nlm.nih.gov" target="_blank" rel="noopener">PubMed</a></td><td>${pl ? "liczba publikacji, prace przeglądowe" : "publication counts, review articles"} (${c.pubmed ?? "–"})</td><td>${pl ? "metadane publiczne" : "public metadata"}</td></tr>
          <tr><td><a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a></td><td>${pl ? "katalog leków z kodami ATC, nazwy polskie" : "medicine catalogue with ATC codes, Polish names"} (${c.medicines ?? "–"})</td><td>CC0</td></tr>
          <tr><td><a href="https://open.fda.gov" target="_blank" rel="noopener">openFDA</a> / <a href="https://dailymed.nlm.nih.gov" target="_blank" rel="noopener">DailyMed</a></td><td>${pl ? "oficjalne ulotki: wskazania, dawkowanie, ostrzeżenia, interakcje, przedawkowanie" : "official labels: indications, dosing, warnings, interactions, overdose"} (${c.openfda ?? "–"})</td><td>${pl ? "domena publiczna" : "public domain"}</td></tr>
          <tr><td><a href="https://ddinter2.scbdd.com" target="_blank" rel="noopener">DDInter 2.0</a></td><td>${pl ? "interakcje lek–lek z oceną nasilenia" : "drug–drug interactions with severity"} (${c.ddinter ?? "–"})</td><td>CC BY-NC-SA 4.0</td></tr>
          <tr><td><a href="https://www.ema.europa.eu/en/human-regulatory-overview/herbal-medicinal-products" target="_blank" rel="noopener">EMA / HMPC</a></td><td>${pl ? "monografie ziołowe UE: dawkowanie, przeciwwskazania, interakcje" : "EU herbal monographs: posology, contraindications, interactions"} (${c.herbal ?? "–"})</td><td>© EMA, ${pl ? "z podaniem źródła" : "source acknowledged"}</td></tr>
          <tr><td><a href="https://api.sejm.gov.pl/eli/acts/${esc(c.plAct || "DU/2026/1419")}/text.pdf" target="_blank" rel="noopener">Dziennik Ustaw ${esc(c.plAct || "")}</a></td><td>${pl ? "wykaz substancji psychotropowych, środków odurzających i NSP (status prawny w Polsce)" : "Polish list of psychotropic substances, narcotic drugs and NPS (legal status in Poland)"} (${c.legalPL ?? "–"})</td><td>${pl ? "akt prawny (domena publiczna)" : "legal act (public domain)"}</td></tr>
          <tr><td><a href="https://www.erowid.org" target="_blank" rel="noopener">Erowid</a></td><td>${pl ? "odnośniki do działów vault (podstawy, efekty, dawkowanie, zdrowie, prawo, chemia), relacji użytkowników i PiHKAL/TiHKAL – treści Erowid nie są kopiowane" : "links to vault sections (basics, effects, dose, health, law, chemistry), experience reports and PiHKAL/TiHKAL – Erowid content is not copied"} (${c.erowid ?? "–"})</td><td>–</td></tr>
        </tbody></table>
      </section>
      <section class="card"><h2>${pl ? "Profil i szacowanie tolerancji" : "Profile and tolerance estimates"}</h2>
        <p>${pl
          ? "Profil (wiek, masa ciała, stan zdrowia, leki, opcjonalnie substancje) jest przechowywany wyłącznie w Twojej przeglądarce i może być zaszyfrowany hasłem (AES-GCM, klucz z PBKDF2). Na jego podstawie strona substancji pokazuje interakcje z Twoimi lekami i ostrzeżenia zależne od wieku, ciąży i chorób."
          : "Your profile (age, weight, health conditions, medicines, optionally substances) is stored only in your browser and can be encrypted with a password (AES-GCM, PBKDF2-derived key). Substance pages use it to show interactions with your medicines and warnings based on age, pregnancy and conditions."}</p>
        <p>${pl
          ? "Szacowanie tolerancji wykorzystuje czasy z PsychonautWiki (spadek o połowę i powrót do punktu wyjścia) oraz heurystyczną tolerancję początkową zależną od częstotliwości używania. Równoważnik dawki jest pokazywany wyłącznie dla klasycznych psychodelików i tylko w bezpiecznym zakresie. Dla opioidów, benzodiazepin, alkoholu, GHB i podobnych depresantów narzędzie nigdy nie sugeruje dawki – zamiast tego ostrzega przed utratą tolerancji."
          : "Tolerance estimates use PsychonautWiki timings (half-time and return to baseline) and a heuristic starting tolerance that depends on how often the substance was used. A dose equivalence is shown only for classic psychedelics and only within a safe range. For opioids, benzodiazepines, alcohol, GHB and similar depressants the tool never suggests a dose – it warns about loss of tolerance instead."}</p>
      </section>
      <section class="card"><h2>${pl ? "Ograniczenia" : "Limitations"}</h2><ul>
        <li>${pl ? "Dane społecznościowe (PsychonautWiki, TripSit) bywają niekompletne lub nieaktualne i nie są recenzowane naukowo." : "Community data (PsychonautWiki, TripSit) may be incomplete or outdated and is not peer reviewed."}</li>
        <li>${pl ? "Brak danych o interakcji nie oznacza bezpieczeństwa." : "Absence of interaction data does not mean safety."}</li>
        <li>${pl ? "Notatki źródłowe (np. opisy interakcji, toksyczność) są po angielsku; tłumaczone są interfejs, nazwy efektów, klas i dróg podania." : "Source notes (e.g. interaction descriptions, toxicity) are in English; the interface and names of effects, classes and routes are translated."}</li>
        <li>${pl ? "Dawkowanie leków pochodzi z ulotek amerykańskich (FDA); polskie ChPL mogą się różnić. Interakcje DDInter nie obejmują większości substancji rekreacyjnych." : "Medicine dosing comes from US (FDA) labels; Polish SmPCs may differ. DDInter interactions do not cover most recreational substances."}</li>
      </ul></section>
      <section class="card"><h2>${pl ? "Pomoc" : "Help"}</h2><ul>
        <li>${esc(t().emergency)}</li>
        <li>${pl ? "Telefon zaufania dla dzieci i młodzieży: 116 111 · Centrum Wsparcia (kryzys psychiczny): 800 70 2222 · Pomarańczowa Linia (alkohol, narkotyki): 801 140 068" : "Poland: youth helpline 116 111 · crisis line 800 70 2222 · drugs & alcohol line 801 140 068"}</li>
      </ul></section>
    </div>`;
  }

  // ------------------------------------------------------------------ API for profile.js / tolerance.js
  window.WrotaAPI = {
    S, t, esc, norm, cap, fmt, picker, getSub, loadForCheck, comboHits, sevBadge, SEV_COLOR, SEV_RANK,
    trGroup, trClass, trRoa, canonClasses, groupEntries, route: () => route(),
  };

  // ------------------------------------------------------------------ boot
  (async function boot() {
    renderChrome();
    $main.innerHTML = `<p class="muted">${esc(t().loading)}</p>`;
    try {
      [S.index, S.combos, S.effects, S.meta] = await Promise.all([
        getJSON("data/index.json"), getJSON("data/combos.json"), getJSON("data/effects.json"), getJSON("data/meta.json"),
      ]);
    } catch (e) {
      $main.innerHTML = `<div class="card"><p>Could not load data (${esc(e.message)}). If you opened index.html directly, run a local server: <code>python3 -m http.server -d site</code></p></div>`;
      return;
    }
    renderChrome();
    route();
  })();
})();
