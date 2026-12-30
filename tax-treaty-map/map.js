// Tax Treaty Map – one script for both languages; the page's <html lang> decides which texts are used
// LOGIC (no document access; used by tests/logic.test.js)
const TEXT = {
  en: {
    payments: ["Dividends", "Interest", "Royalties", "Technical fees"], choose: "Choose a country", and: "and",
    empty: ["Choose Two Countries", "Click them on the map or pick them from the lists."],
    next: "Now choose a second country.", withholds: "Paid from", national: "National", treaty: "Treaty",
    nationalYear: "National rates", treatyYear: "Treaty rates",
    noNational: c => `The OECD data contain no national rates for ${c}.`,
    oneWay: c => `The OECD data contain treaty rates only for payments from ${c}.`,
    noTreaty: "The OECD data contain no treaty rates for these two countries. This does not necessarily mean that there is no treaty.",
    old: y => `Some treaty rates come from older data and are missing in ${y}. The treaty may have been terminated or suspended.`,
    suspended: "Several treaties with Russia and Belarus are fully or partly suspended. The data do not show this reliably.",
    gap: "–: no entry in the OECD data.",
    bold: "Bold: the lower of the two rates.",
    dividends: "Treaties often have several dividend rates. The OECD reports only one, apparently often the lower rate for substantial holdings.",
    eu: "Both countries are in the EU: between associated companies, the Parent-Subsidiary Directive or the Interest and Royalties Directive can reduce the tax to zero.",
    toDark: "Switch to dark mode", toLight: "Switch to light mode",
    legend: { partner: c => `Treaty rates with ${c}`, land: "No treaty rates in the data", off: "Not in the OECD data" }
  },
  de: {
    payments: ["Dividenden", "Zinsen", "Lizenzen", "Technische Leistungen"], choose: "Land wählen", and: "und",
    empty: ["Zwei Länder wählen", "Auf der Karte anklicken oder aus den Listen auswählen."],
    next: "Jetzt ein zweites Land wählen.", withholds: "Zahlung aus", national: "National", treaty: "DBA",
    nationalYear: "Nationale Sätze", treatyYear: "DBA-Sätze",
    noNational: c => `Nationale Sätze fehlen in den OECD-Daten für: ${c}.`,
    oneWay: c => `DBA-Sätze enthalten die OECD-Daten nur für Zahlungen aus: ${c}.`,
    noTreaty: "Für diese beiden Länder enthalten die OECD-Daten keine DBA-Sätze. Das heißt nicht zwingend, dass kein DBA besteht.",
    old: y => `Einige DBA-Sätze stammen aus älteren Daten und fehlen im Jahrgang ${y}. Das Abkommen kann inzwischen beendet oder ausgesetzt sein.`,
    suspended: "Mehrere Abkommen mit Russland und Belarus sind ganz oder teilweise ausgesetzt. Die Daten zeigen das nicht zuverlässig.",
    gap: "–: kein Eintrag in den OECD-Daten.",
    bold: "Fett: der niedrigere der beiden Sätze.",
    dividends: "Abkommen sehen für Dividenden oft mehrere Sätze vor. Die OECD nennt nur einen, offenbar häufig den niedrigeren für wesentliche Beteiligungen.",
    eu: "Beide Länder sind in der EU: Zwischen verbundenen Unternehmen kann die Steuer nach der Mutter-Tochter- oder der Zins- und Lizenzrichtlinie ganz entfallen.",
    toDark: "Zum dunklen Design wechseln", toLight: "Zum hellen Design wechseln",
    legend: { partner: c => `DBA-Sätze mit: ${c}`, land: "Keine DBA-Sätze in den Daten", off: "Nicht in den OECD-Daten" }
  }
};
const NEWEST = Math.max(...Object.values(DATA.treaty).map(t => t[0]));
const EU = new Set("AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split(" "));
const pct = (v, lang) => v == null ? "–" : lang === "de" ? String(v).replace(".", ",") + "\u00a0%" : v + "%";

function partners(c) {
  return Object.keys(DATA.names.en).filter(x => x !== c && (DATA.treaty[c + x] || DATA.treaty[x + c]));
}
// One side of a pair: what the payer country withholds on payments to the other country (or, without one, its national rates)
function side(from, to) {
  const t = DATA.treaty[from + to], s = DATA.standard[from];
  return { from, treatyYear: t ? t[0] : null, nationalYear: s ? s[0] : null,
    rows: [1, 2, 3, 4].map(i => {
      const national = s ? s[i] : null, treaty = t ? t[i] : null;
      return { national, treaty, low: national == null || treaty == null || treaty === national ? null : treaty < national ? "treaty" : "national" };
    }) };
}
// Everything the panel shows for two countries. Neither has priority: the order is alphabetical, not the order of the clicks.
function pair(a, b, lang) {
  const T = TEXT[lang], name = c => DATA.names[lang][c];
  [a, b] = [a, b].sort((x, y) => name(x).localeCompare(name(y), lang));
  const sides = [side(a, b), side(b, a)], withTreaty = sides.filter(s => s.treatyYear), warnings = [], notes = [];
  if (!withTreaty.length) warnings.push(T.noTreaty);
  if (withTreaty.some(s => s.treatyYear < NEWEST)) warnings.push(T.old(NEWEST));
  if (withTreaty.length && [a, b].some(c => c === "RUS" || c === "BLR")) warnings.push(T.suspended);
  notes.push(...years(sides, lang));
  for (const s of sides) if (!s.nationalYear) notes.push(T.noNational(name(s.from)));
  if (withTreaty.length === 1) notes.push(T.oneWay(name(withTreaty[0].from)));
  if (withTreaty.some(s => s.rows.some(r => r.treaty == null))) notes.push(T.gap);
  if (withTreaty.length) notes.push((sides.some(s => s.rows.some(r => r.low)) ? T.bold + " " : "") + T.dividends);
  if (EU.has(a) && EU.has(b)) notes.push(T.eu);
  return { sides, treaty: withTreaty.length > 0, warnings, notes };
}
function years(sides, lang) {
  const T = TEXT[lang], out = [];
  for (const [label, key] of [[T.nationalYear, "nationalYear"], [T.treatyYear, "treatyYear"]]) {
    const has = sides.filter(s => s[key]);
    if (has.length) out.push(label + ": " + (new Set(has.map(s => s[key])).size === 1 ? has[0][key] : has.map(s => `${DATA.names[lang][s.from]} ${s[key]}`).join(", ")));
  }
  return out.length ? [out.join(" • ")] : [];
}
// END LOGIC

const LANG = document.documentElement.lang.slice(0, 2), T = TEXT[LANG];
const $ = id => document.getElementById(id), NS = "http://www.w3.org/2000/svg";
const name = c => DATA.names[LANG][c];
const codes = Object.keys(DATA.names[LANG]).filter(c => DATA.standard[c] || partners(c).length).sort((x, y) => name(x).localeCompare(name(y), LANG));
const covered = new Set(codes);
let A = null, B = null;

// MAP
for (const [c, d] of Object.entries(DATA.paths)) {
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", d); p.setAttribute("class", "c"); p.dataset.c = c; $("land").append(p);
}
for (const [c, [x, y]] of Object.entries(DATA.dots)) {
  const o = document.createElementNS(NS, "circle");
  o.setAttribute("cx", x); o.setAttribute("cy", y); o.setAttribute("class", "c dot"); o.dataset.c = c; $("dots").append(o);
}
const HOME = { x: 0, y: 0, w: 10000 }, RATIO = .5;
let view = { ...HOME };
function drawView() {
  view.w = Math.min(HOME.w, Math.max(350, view.w));
  view.x = Math.min(HOME.w - view.w, Math.max(0, view.x));
  view.y = Math.min((HOME.w - view.w) * RATIO, Math.max(0, view.y));
  $("svg").setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.w * RATIO}`);
  const r = ($("svg").clientWidth < 500 ? 2.5 : 4) * view.w / $("svg").clientWidth;   // dots keep their size on screen
  document.querySelectorAll(".dot").forEach(o => o.setAttribute("r", r));
}
function toMap(px, py) {
  const m = $("svg").getScreenCTM().inverse();
  return new DOMPoint(px, py).matrixTransform(m);
}
function zoomAt(factor, px, py) {
  const box = $("svg").getBoundingClientRect();
  const p = toMap(px ?? box.x + box.width / 2, py ?? box.y + box.height / 2);
  const w = Math.min(HOME.w, Math.max(350, view.w * factor)), k = w / view.w;
  view = { x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k, w };
  drawView();
}
$("in").onclick = () => zoomAt(.6);
$("out").onclick = () => zoomAt(1 / .6);
$("svg").addEventListener("wheel", e => { e.preventDefault(); zoomAt(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .006), e.clientX, e.clientY); }, { passive: false });

const fingers = new Map(); let moved = 0;
$("svg").addEventListener("pointerdown", e => { if (!fingers.size) moved = 0; fingers.set(e.pointerId, e); });
window.addEventListener("pointermove", e => {
  const old = fingers.get(e.pointerId);
  if (!old) return;
  const other = [...fingers.values()].find(f => f.pointerId !== e.pointerId);
  if (other) {
    const dist = f => Math.hypot(f.clientX - other.clientX, f.clientY - other.clientY);
    zoomAt(dist(old) / Math.max(1, dist(e)), other.clientX, other.clientY); moved = 99;
  } else {
    moved += Math.hypot(e.clientX - old.clientX, e.clientY - old.clientY);
    if (moved < 5) return;
    const p = toMap(old.clientX, old.clientY), q = toMap(e.clientX, e.clientY);
    view.x -= q.x - p.x; view.y -= q.y - p.y; drawView(); $("svg").classList.add("drag");
  }
  fingers.set(e.pointerId, e);
});
for (const t of ["pointerup", "pointercancel"]) window.addEventListener(t, e => { fingers.delete(e.pointerId); $("svg").classList.remove("drag"); });
$("svg").addEventListener("click", e => {
  const c = e.target.dataset.c;
  if (moved >= 5 || !covered.has(c)) return;
  if (c === A) { A = B; B = null; } else if (c === B) B = null;
  else if (!A || B) { A = c; B = null; }   // a third country starts a new pair
  else B = c;
  update();
});
$("svg").addEventListener("pointerover", e => {
  const c = e.target.dataset.c;
  $("tip").textContent = covered.has(c) ? name(c) : c ? (name(c) ? name(c) + " • " : "") + T.legend.off : "";
});
$("svg").addEventListener("pointerleave", () => $("tip").textContent = "");

// LANGUAGE SWITCH: the pill glides over when the reader comes from the other language
{
  const seg = $("langs"), pill = seg.querySelector(".pill"), here = seg.querySelector("[aria-current]"), other = $("lang");
  const spot = e => ({ width: e.offsetWidth + "px", transform: `translateX(${e.offsetLeft}px)` });
  Object.assign(pill.style, spot(here));
  if (document.referrer.split(/[?#]/)[0] === other.href.split(/[?#]/)[0] && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    pill.animate([spot(other), spot(here)], { duration: 260, easing: "cubic-bezier(.3,.7,.3,1)" });
}

// LIGHT/DARK: light is the default whatever the device setting; only a chosen dark mode is stored (applied by the script in the head)
const root = document.documentElement, KEY = "tax-treaty-map-theme", isDark = () => root.dataset.theme === "dark";
const labelTheme = () => { $("theme").title = isDark() ? T.toLight : T.toDark; $("theme").setAttribute("aria-label", $("theme").title); };
$("theme").onclick = () => {
  if (isDark()) delete root.dataset.theme; else root.dataset.theme = "dark";
  try { if (isDark()) localStorage.setItem(KEY, "dark"); else localStorage.removeItem(KEY); } catch (e) { /* storage unavailable: applies until the page is closed */ }
  labelTheme();
};
labelTheme();
window.addEventListener("pageshow", e => {   // the back button can show a page as it was left
  if (!e.persisted) return;
  try { if (localStorage.getItem(KEY) === "dark") root.dataset.theme = "dark"; else delete root.dataset.theme; } catch (err) { /* storage unavailable */ }
  labelTheme();
});

// SELECTION
for (const s of [$("selA"), $("selB")]) s.innerHTML = `<option value="">${T.choose}</option>` + codes.map(c => `<option value="${c}">${name(c)}</option>`).join("");
$("selA").onchange = e => { A = e.target.value || null; if (A === B) B = null; if (!A) { A = B; B = null; } update(); };
$("selB").onchange = e => { B = e.target.value || null; if (!A) { A = B; B = null; } else if (A === B) B = null; update(); };
$("reset").onclick = () => { A = B = null; view = { ...HOME }; drawView(); update(); };

const note = t => `<p class="note">${t}</p>`;
function table(sides, treaty) {
  const cell = (s, r, key) => `<td class="${key === "national" ? "first" : ""}${r.low === key ? " low" : ""}">${pct(r[key], LANG)}</td>`;
  return `<table><thead><tr class="payer"><th scope="col">${T.withholds}</th>` + sides.map(s => `<th scope="colgroup" class="first"${treaty ? ' colspan="2"' : ""}>${name(s.from)}</th>`).join("") + "</tr>" +
    "<tr><th></th>" + sides.map(() => `<th scope="col" class="first">${T.national}</th>${treaty ? `<th scope="col">${T.treaty}</th>` : ""}`).join("") + "</tr></thead><tbody>" +
    T.payments.map((p, i) => `<tr><th scope="row">${p}</th>` + sides.map(s => cell(s, s.rows[i], "national") + (treaty ? cell(s, s.rows[i], "treaty") : "")).join("") + "</tr>").join("") + "</tbody></table>";
}
function panel() {
  if (!A) return `<h2>${T.empty[0]}</h2><p>${T.empty[1]}</p>`;
  if (!B) {
    const s = side(A);
    return `<h2>${name(A)}</h2><p>${T.next}</p>` + (s.nationalYear ? table([s], false) + note(years([s], LANG)[0]) : note(T.noNational(name(A))));
  }
  const p = pair(A, B, LANG);
  return `<h2>${name(p.sides[0].from)} ${T.and} ${name(p.sides[1].from)}</h2>` + p.warnings.map(w => `<p class="warn">${w}</p>`).join("") +
    table(p.sides, p.treaty) + p.notes.map(note).join("");
}
function update() {
  const p = new Set(A && !B ? partners(A) : []);
  document.querySelectorAll(".c").forEach(e => {
    const c = e.dataset.c;
    e.setAttribute("class", "c" + (e.tagName === "circle" ? " dot" : "") + (!covered.has(c) ? " off" : c === A || c === B ? " on" : p.has(c) ? " partner" : ""));
  });
  $("selA").value = A || ""; $("selB").value = B || ""; $("reset").disabled = !A;
  $("side").innerHTML = panel();
  $("legend").innerHTML = (A && !B ? [["--partner", T.legend.partner(name(A))], ["--land", T.legend.land]] : []).concat([["--none", T.legend.off]])
    .map(([v, t]) => `<span><span class="key" style="background:var(${v})"></span>${t}</span>`).join("");
  const hash = A ? "#" + A + (B ? "-" + B : "") : "";
  history.replaceState(null, "", hash || location.pathname + location.search);
  $("lang").hash = hash;   // the other language opens with the same countries
}
function fromHash() {
  const [a, b] = location.hash.slice(1).split("-");
  A = covered.has(a) ? a : null; B = A && b !== A && covered.has(b) ? b : null;
  update();
}
window.addEventListener("hashchange", fromHash);
window.addEventListener("resize", drawView);
drawView(); fromHash();
