import * as S from './store.js';
import { db, exOf, EX, ov, setOv, historyOf, uid } from './store.js';
import * as L from './logic.js';
import { fmtNum, fmtTime, TYPES } from './logic.js';
import { line, bars, bindCharts } from './charts.js';
import { bodyMap, muscleAt, mapMuscles, LEVELS } from './body.js';
import { unlockAudio, beep, keepAwake, shareFile } from './device.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DB = () => S.db;
const set = () => DB().settings;
const cfgOf = (id) => L.config(exOf(id), ov(id), set());
const icon = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const dateLong = (t) => new Date(t).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const dateShort = (t) => { const d = new Date(t); return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
const ago = (t) => { const a = new Date(t), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const n = Math.round((b - a) / L.DAY); return n <= 0 ? 'vandaag' : n === 1 ? 'gisteren' : `${n} dagen geleden`; };
const big = (n) => Math.round(n).toLocaleString('nl-NL');

/* ── gewicht en velden ── */
const kgOut = (kg, unit) => fmtNum(L.toUnit(kg, unit), 2);
const val = (f, v, cfg) => (v == null ? '' : f === 'kg' ? kgOut(v, cfg.unit) : f === 'sec' ? fmtTime(v) : f === 'm' ? (cfg.type === 'cd' ? fmtNum(v / 1000, 2) : fmtNum(v, 1)) : String(v));
const parse = (f, v, cfg) => { if (f === 'sec') return L.parseTime(v); const n = L.parseNum(v); if (n == null) return null; return f === 'kg' ? L.fromUnit(n, cfg.unit) : f === 'reps' ? Math.round(n) : cfg.type === 'cd' ? n * 1000 : n; };
const head = (f, cfg) => (f === 'kg' ? (cfg.type === 'bw' ? '+' : cfg.type === 'as' ? 'hulp ' : '') + cfg.unit : f === 'reps' ? 'reps' : f === 'sec' ? 'tijd' : cfg.type === 'cd' ? 'km' : 'meter');
function setText(s, cfg, type = cfg.type) {
  if (!s) return '';
  const c = { ...cfg, type }, k = (x) => `${val('kg', x, c)} ${c.unit}`;
  if (type === 'wr') return `${s.kg != null ? k(s.kg) : '?'} x ${s.reps ?? '?'}`;
  if (type === 'bw') return `${s.kg ? `+${k(s.kg)} x ` : ''}${s.reps ?? '?'}${s.kg ? '' : ' reps'}`;
  if (type === 'as') return `${s.kg ? `${k(s.kg)} hulp x ` : ''}${s.reps ?? '?'}${s.kg ? '' : ' reps'}`;
  if (type === 'rp') return `${s.reps ?? '?'} reps`;
  if (type === 'tm') return fmtTime(s.sec);
  if (type === 'wt') return `${s.kg ? `${k(s.kg)}, ` : ''}${fmtTime(s.sec)}`;
  if (type === 'wd') return `${s.kg != null ? `${k(s.kg)}, ` : ''}${s.m != null ? `${val('m', s.m, c)} m` : ''}${s.sec ? ` in ${fmtTime(s.sec)}` : ''}`;
  return [s.m ? `${val('m', s.m, c)} km` : '', s.sec ? fmtTime(s.sec) : ''].filter(Boolean).join(' in ');
}

/* ── lagen, sheets, meldingen ── */
let tab = 'train';
const layers = []; // schermen boven de tabs
let sheet = null;
const stage = $('#lagen'), main = $('#main');

function push(l) { layers.push(l); drawLayers(); const el = stage.lastElementChild; el?.classList.add('open-anim'); el?.focus({ preventScroll: true }); }
function pop() { layers.pop(); drawLayers(); if (!layers.length) drawTab(); }
function drawLayers() {
  while (stage.children.length > layers.length) stage.lastElementChild.remove();
  layers.forEach((l, i) => {
    let el = stage.children[i];
    if (el && el._l !== l) { el.remove(); el = null; }
    if (!el) { el = document.createElement('section'); el.className = 'laag'; el.tabIndex = -1; el._l = l; stage.insertBefore(el, stage.children[i] || null); l.el = el; drawLayer(l); }
    else if (i === layers.length - 1) drawLayer(l);
    el.inert = i < layers.length - 1;
  });
  main.inert = $('#tabs').inert = layers.length > 0;
  chrome();
}
function drawLayer(l) {
  const y = l.el.scrollTop; l.el.innerHTML = l.html(); l.el.scrollTop = y;
  bindCharts(l.el); l.after?.(l.el);
}
const top = () => layers[layers.length - 1];
const redraw = () => (layers.length ? drawLayer(top()) : drawTab());

let lastFocus = null;
function openSheet(title, html, o = {}) {
  if (!sheet) lastFocus = document.activeElement;
  sheet = o; const d = $('#sheet');
  d.innerHTML = `<div class="sheet-kop"><h2>${title}</h2><button class="rond" data-a="sheetClose" aria-label="Sluiten">${icon('x')}</button></div><div class="sheet-lijf">${html}</div>`;
  if (!d.open) d.showModal();
  o.after?.(d);
}
function closeSheet() { const o = sheet; sheet = null; const d = $('#sheet'); if (d.open) d.close(); o?.onClose?.(); lastFocus?.isConnected && lastFocus.focus({ preventScroll: true }); }
$('#sheet').addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
$('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });
function ask(title, text, yes, fn, danger = true) {
  openSheet(esc(title), `<p>${esc(text)}</p><div class="knoppen"><button class="knop ${danger ? 'gevaar' : 'hoofd'}" data-a="askYes">${esc(yes)}</button><button class="knop" data-a="sheetClose">Annuleren</button></div>`, { yes: fn });
}
let toastT;
function toast(msg, cls = '') { const t = $('#toast'); t.textContent = msg; t.className = `zichtbaar ${cls}`; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200); }

/* ════ tab: trainen ════ */
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
// Templates die elkaar afwisselen (zelfde rot). Aan de beurt is de versie na degene die je het laatst afrondde.
const rotOf = (t) => (t.rot ? DB().templates.filter((x) => x.rot === t.rot) : [t]);
const lastOf = (g) => { for (const w of DB().workouts) { const t = g.find((x) => x.id === w.tpl); if (t) return { t, at: w.start }; } return null; };
const nextOf = (t) => { const g = rotOf(t), l = lastOf(g); return l ? g[(g.indexOf(l.t) + 1) % g.length] : g[0]; };
const lastUse = (t) => DB().workouts.find((w) => w.tpl === t.id)?.start;
function tips() {
  const out = [], now = Date.now(), wk = L.weekStreak(DB().workouts.filter((w) => w.items.some((i) => i.type !== 'cd'))), dis = DB().dismissed;
  if (window.PROEF) out.push(['', 'Dit is een voorproefje', 'Kijk rustig rond. Wat je hier invult gaat niet mee naar de echte app en backups werken hier niet.']);
  if (S.saveFailed) out.push(['', 'Opslaan lukt niet', 'De opslag van deze app is vol of staat uit. Maak nu een backup via Instellingen.', 'settings', 'Naar instellingen']);
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && !standalone() && !dis.install && !window.PROEF) out.push(['install', 'Zet de app eerst op je beginscherm', 'Tik in Safari op Deel en kies Zet op beginscherm. Doe dit voordat je gaat loggen, want de app op je beginscherm heeft een eigen opslag.']);
  if (wk >= 12 && (dis.rest || 0) < now - 28 * L.DAY) out.push(['rest', 'Tijd voor een rustweek?', `Je traint nu ${wk} weken achter elkaar. Het boek raadt elke 12 tot 16 weken een hele week zonder krachttraining aan.`]);
  const m = DB().measures[0];
  if (set().measure && DB().workouts.length && (!m || now - m.date > 7 * L.DAY) && (dis.measure || 0) < now - 2 * L.DAY) out.push(['measure', 'Weekmeting', m ? `Je laatste meting was ${ago(m.date)}.` : 'Alleen gewicht en buikomvang. Klaar in een minuut.', 'measure', 'Meten']);
  const since = DB().workouts.filter((w) => w.start > DB().lastBackup).length;
  if (since >= 10 && (dis.backup || 0) < now - 7 * L.DAY) out.push(['backup', 'Maak een backup', `Je hebt ${since} workouts die alleen op deze telefoon staan.`, 'backup', 'Backup maken']);
  return out.slice(0, 2).map(([k, h, p, a, b]) => `<aside class="tip"><div><h3>${h}</h3><p>${p}</p></div>${a ? `<button class="knop klein" data-a="${a}">${b}</button>` : ''}${k ? `<button class="rond stil" data-a="dismiss" data-k="${k}" aria-label="Melding sluiten">${icon('x')}</button>` : ''}</aside>`).join('');
}
function pageTrain() {
  const t = DB().templates, a = S.active;
  return `<header class="kop"><h1>Trainen</h1><button class="rond" data-a="settings" aria-label="Instellingen">${icon('gear')}</button></header>
  ${tips()}
  ${a ? '' : `<button class="knop hoofd breed" data-a="startEmpty">Lege workout starten</button>`}
  <section><div class="tussenkop"><h2>Templates</h2><button class="tekstknop" data-a="tplNew">Nieuwe template</button></div>
  ${t.length ? `<ul class="lijst">${t.filter((x) => rotOf(x)[0] === x).map((y) => { const g = rotOf(y), x = nextOf(y), v = lastOf(g); return `<li><button class="rij" data-a="tplOpen" data-id="${x.id}"><span class="rij-tekst"><b>${esc(x.name)}</b><span>${esc(x.items.map((i) => exOf(i.ex).n).join(', ')) || 'Nog geen oefeningen'}</span><span class="klein">${g.length > 1 ? (v ? `Aan de beurt. Vorige keer: ${esc(v.t.name)}, ${ago(v.at)}` : 'Aan de beurt') : lastUse(x) ? `Laatst gedaan: ${ago(lastUse(x))}` : 'Nog niet gedaan'}</span></span>${icon('chev')}</button></li>`; }).join('')}</ul>`
    : `<p class="leeg">Nog geen templates. Maak er één, of start een lege workout en bewaar die na afloop als template.</p>`}</section>`;
}
function tplSheet(id) {
  const t = DB().templates.find((x) => x.id === id);
  const g = rotOf(t), nx = nextOf(t);
  openSheet(esc(t.name), `${g.length > 1 ? `<div class="tabjes twee-tabs" role="tablist">${g.map((x) => `<button role="tab" data-a="tplOpen" data-id="${x.id}" aria-selected="${x === t}">${esc(x.name)}</button>`).join('')}</div><p>${esc(nx.name)} is aan de beurt. Ze wisselen elkaar elke keer af.</p>` : ''}${t.note ? `<p>${esc(t.note)}</p>` : ''}<ul class="opsom">${t.items.map((i) => { const c = cfgOf(i.ex), p = goalFor(i.ex, i.n); return `<li><b>${esc(exOf(i.ex).n)}</b><span>${cfgOf(i.ex).type === 'cd' ? 'Cardio' : plural(i.n, 'werkset', 'werksets')}${p.sets[0] && Object.keys(p.sets[0]).length ? `, doel ${setText(p.sets[0], c)}` : ', eerste keer'}</span></li>`; }).join('') || '<li>Nog geen oefeningen</li>'}</ul>
  <div class="knoppen"><button class="knop hoofd" data-a="tplStart" data-id="${id}">Workout starten</button><button class="knop" data-a="tplEdit" data-id="${id}">Aanpassen</button></div>
  <div class="knoppen klein-rij"><button class="tekstknop" data-a="tplCopy" data-id="${id}">Kopie maken</button><button class="tekstknop rood" data-a="tplDel" data-id="${id}">Verwijderen</button></div>`);
}

/* ── template maken en aanpassen ── */
function tplLayer(t, isNew) {
  const d = structuredClone(t);
  return {
    kind: 'tpl', d, isNew,
    html: () => `<header class="laagkop"><button class="tekstknop" data-a="back">Annuleren</button><h1>${isNew ? 'Nieuwe template' : 'Template'}</h1><button class="tekstknop sterk" data-a="tplSave">Bewaren</button></header>
    <div class="inhoud"><label class="veld"><span>Naam</span><input type="text" id="tplName" value="${esc(d.name)}" placeholder="Bijvoorbeeld Benen" maxlength="60" autocomplete="off"></label>
    <ul class="lijst">${d.items.map((i, n) => { const c = cfgOf(i.ex); return `<li class="tplrij"><div class="tplkop"><b>${esc(exOf(i.ex).n)}</b><button class="rond stil" data-a="tplItemDel" data-i="${n}" aria-label="${esc(exOf(i.ex).n)} verwijderen">${icon('x')}</button></div>
      <div class="tplinst"><span>Werksets</span><div class="stap"><button data-a="tplN" data-i="${n}" data-d="-1" aria-label="Eén set minder">${icon('min')}</button><b>${i.n}</b><button data-a="tplN" data-i="${n}" data-d="1" aria-label="Eén set meer">${icon('plus')}</button></div><button class="chip" data-a="rest" data-ex="${i.ex}">${icon('klok')}${fmtTime(c.rest)}</button></div></li>`; }).join('')}</ul>
    ${d.items.length ? '' : '<p class="leeg">Voeg je oefeningen toe in de volgorde waarin je ze doet.</p>'}
    <div class="knoppen"><button class="knop hoofd" data-a="tplAdd">Oefening toevoegen</button>${d.items.length > 1 ? `<button class="knop" data-a="order">Volgorde</button>` : ''}</div>
    <p class="uitleg">Het boek gaat uit van 2 of 3 werksets per oefening, 2 of 3 oefeningen per spiergroep en een sessie van ongeveer een uur. Warming up sets komen er vanzelf bij.</p></div>`,
  };
}

/* ════ workout ════ */
const WARMUPS = [['Fiets', 'Rustig doorfietsen tot je licht zweet.'], ['Loopband', 'Stevig wandelen.'], ['Crosstrainer', ''], ['Traploper', ''], ['Touwtje springen', 'Rustig tempo, kleine sprongen.'], ['Jumping jacks', 'Wissel af met windmills als je kuiten vol lopen.'], ['Box jumps', 'Lage box en rustig aan. Stap naar beneden in plaats van springen.'], ['Shadow boxing', 'Blijf bewegen op je voeten.'], ['Circuit', '25 air squats, 5 lunges per been en 1 minuut joggen op de plaats. Herhaal tot de tijd om is.']];
const goalFor = (id, n, before = Infinity, skip = null) => L.plan(cfgOf(id), historyOf(id, before, skip), n, before === Infinity ? Date.now() : before);
const nWork = (it) => it.sets.filter(L.isWork).length;
function newItem(id, n = 2) {
  const c = cfgOf(id), g = goalFor(id, n), wn = L.warmupCount(c, g.sets[0]?.reps);
  return { ex: id, type: c.type, sets: [...Array.from({ length: wn }, () => ({ t: 'w' })), ...Array.from({ length: n }, () => ({ t: 'n' }))] };
}
function startWorkout(name, items = [], tpl = null, uitleg = '') {
  const cardio = items.length && items.every((i) => cfgOf(i.ex).type === 'cd');
  unlockAudio(); closeSheetQuiet();
  S.setActive({ id: uid(), name, tpl, start: Date.now(), note: '', items: items.map((i) => newItem(i.ex, i.n)), uitleg, warm: { what: null, state: cardio ? 'weg' : 'open' }, rest: null });
  openActive();
}
const closeSheetQuiet = () => { if (sheet) { sheet.onClose = null; closeSheet(); } };
function openActive() { if (!layers.some((l) => l.kind === 'live')) push(editLayer(S.active, 'live')); keepAwake(true); }
const saveW = (l) => { if (l.mode === 'live') S.saveActive(); };
const editor = () => [...layers].reverse().find((l) => l.kind === 'live' || l.kind === 'past');

// Wat staat er grijs in een leeg veld: het doel van vandaag
function hints(it, w, mode) {
  const c = { ...cfgOf(it.ex), type: it.type }, ex = exOf(it.ex), hist = historyOf(it.ex, w.start, w.id);
  const g = L.plan(c, hist, nWork(it), w.start), out = [];
  const prev = hist[0]?.sets || [], pw = prev.filter(L.isWork), pwu = prev.filter((s) => s.t === 'w'), pd = prev.filter((s) => s.t === 'd');
  let wi = 0, ui = 0, di = 0, over = null, up = null; // up: de grens is vandaag gehaald, de volgende sets gaan omhoog
  const firstWork = it.sets.find(L.isWork), workKg = firstWork?.kg ?? g.sets[0]?.kg;
  for (const s of it.sets) {
    if (s.t === 'w') { out.push({ h: mode === 'live' ? L.warmupSet(c, ex, workKg, ui) : {}, p: pwu[ui] }); ui++; }
    else if (s.t === 'd') { out.push({ h: {}, p: pd[di] }); di++; }
    else {
      const goal = g.sets[wi] || {}, h = { ...goal };
      if (over != null && h.kg !== over && it.type === 'wr') h.kg = over;
      if (up) { h.kg = up.kg; h.reps = up.reps = Math.max(up.min, up.reps - 1); }
      if (s.kg != null && s.kg !== goal.kg) over = s.kg;
      if (s.done && s.reps >= c.hi) up = L.raise(c, s); else if (up && s.kg != null && s.kg !== up.kg) up = null;
      out.push({ h: mode === 'live' ? h : {}, p: pw[wi], goal }); wi++;
    }
  }
  return { g, c, out, hist };
}
function goalBand(g, c, it) {
  const s = g.sets[0], u = c.unit, first = s && Object.keys(s).length ? setText(s, c, it.type) : '';
  let t = first, w = '';
  if (g.kind === 'nieuw') {
    t = c.type === 'cd' ? 'Eerste keer' : c.type === 'rp' || c.type === 'bw' ? `Eerste keer: hooguit ${c.hi} reps` : `Eerste keer: ${c.lo} tot ${c.hi} ${{ tm: 'sec', wt: 'sec', wd: 'meter' }[c.type] || 'reps'}`;
    w = c.type === 'tm' || c.type === 'wt' ? `Kies iets wat je ${c.lo} tot ${c.hi} seconden volhoudt.` : c.type === 'wd' ? `Kies een gewicht waarmee je ${c.lo} tot ${c.hi} meter haalt.` : c.type === 'cd' ? 'Vul in wat je doet. De volgende keer zie je dit als vergelijking.' : c.type === 'rp' || c.type === 'bw' ? `Doe zoveel reps als netjes lukt en stop bij ${c.hi}.` : `Kies een gewicht waarmee je ${c.lo} tot ${c.hi} reps haalt, tot het echt niet meer netjes gaat.`;
  } else if (g.kind === 'gewicht') w = it.type === 'as' ? `${fmtNum(-g.add)} ${u} minder hulp dan vorige keer` : `${fmtNum(g.add)} ${u} erbij, want je haalde ${c.hi} reps.${g.big ? ' Dat is een grote stap, dus minder reps is normaal. Kan het op dit apparaat met een kleinere stap? Vul die dan in bij Instellen van deze oefening.' : it.type === 'bw' ? ' Lukt extra gewicht niet bij deze oefening? Kies dan een zwaardere variant.' : ''}`;
  else if (g.kind === 'reps') w = `Eén rep meer per set dan vorige keer. Bij ${c.hi} reps gaat ${it.type === 'as' ? 'de hulp omlaag' : it.type === 'rp' ? 'het doel niet verder omhoog' : 'het gewicht omhoog'}.`;
  else if (g.kind === 'max') w = it.type === 'as' ? `Je haalt ${c.hi} reps zonder hulp. Ga over op de gewone versie van deze oefening.` : it.type === 'rp' ? `Je zit op ${c.hi} reps. Meer hoeft niet. Kies een zwaardere variant als het te makkelijk wordt.` : `Je zit op ${fmtTime(c.hi)}. Langer hoeft niet.`;
  else if (g.kind === 'tijd') w = 'Iets langer volhouden dan vorige keer';
  else if (g.kind === 'afstand') w = '5 meter verder dan vorige keer';
  else if (g.kind === 'herhaal') w = `${g.days} dagen geleden. Pak eerst je oude niveau weer op.`;
  else if (g.kind === 'cardio') w = 'Zo deed je het vorige keer. Probeer iets verder of iets sneller.';
  return `<details class="doel${g.kind === 'nieuw' ? ' nieuw' : ''}"><summary><strong>${t}</strong><span class="vraagteken" aria-label="Uitleg">${g.stall ? '!' : '?'}</span></summary><p>${w}</p>${g.stall ? '<p>Al twee sessies geen vooruitgang. Probeer een set minder of plan een rustweek.</p>' : ''}</details>`;
}
const TNAME = { n: 'Werkset', w: 'Warming up', f: 'Failure', d: 'Drop set' };
function setRows(it, n, w, mode, H) {
  const f = TYPES[it.type].fields; let k = 0;
  return it.sets.map((s, i) => {
    const o = H.out[i]; if (L.isWork(s)) k++;
    const lab = s.t === 'n' ? k : { w: 'W', f: 'F', d: 'D' }[s.t];
    const hit = mode === 'live' && s.done && L.isWork(s) && o.goal && Object.keys(o.goal).length && it.type !== 'cd' && L.score(it.type, s) >= L.score(it.type, o.goal) - 1e-6;
    return `<div class="set t-${s.t}${s.done && mode === 'live' ? ' af' : ''}${hit ? ' raak' : ''}" data-i="${n}" data-s="${i}"><div class="veeg">
    <button class="schijf" data-a="setMenu" data-i="${n}" data-s="${i}" aria-label="Set ${i + 1}, ${TNAME[s.t]}. Soort wijzigen">${lab}</button>
    <span class="vorige">${o.p ? (it.type === 'wr' ? `${val('kg', o.p.kg, H.c) || '?'} x ${o.p.reps ?? '?'}` : setText(o.p, H.c, it.type)) : ''}</span>
    ${f.map((x) => `<input ${x === 'sec' ? 'inputmode="numeric" data-time' : `inputmode="${x === 'reps' ? 'numeric' : 'decimal'}"`} type="text" autocomplete="off" enterkeyhint="done" data-f="${x}" value="${val(x, s[x], H.c)}" placeholder="${val(x, o.h[x], H.c)}" aria-label="${head(x, H.c)} set ${i + 1}">`).join('')}
    ${mode === 'live' ? `<button class="vink" data-a="tick" data-i="${n}" data-s="${i}" aria-pressed="${!!s.done}" aria-label="Set ${i + 1} afvinken">${icon('check')}</button>` : `<button class="vink weg" data-a="setDel" data-i="${n}" data-s="${i}" aria-label="Set ${i + 1} verwijderen">${icon('x')}</button>`}
    </div></div>`;
  }).join('');
}
function itemHtml(it, n, w, mode) {
  const H = hints(it, w, mode), f = TYPES[it.type].fields, o = ov(it.ex), live = mode === 'live', klaar = live && isDone(it);
  if (klaar && it.folded) return `<article class="oef afgerond dicht" data-i="${n}"><button class="dichtknop" data-a="unfold" data-i="${n}" aria-expanded="false"><span class="groenvink">${icon('check')}</span><span class="rij-tekst"><b>${esc(exOf(it.ex).n)}</b><span>${sumLine(it, H.c)}</span></span>${icon('down')}</button></article>`;
  const watch = live && !klaar && (it.type === 'tm' || it.type === 'wt') && it.sets.some((s) => !s.done);
  return `<article class="oef v${f.length}${klaar ? ' afgerond' : ''}" data-i="${n}"><div class="oefkop"><span class="volgnr" aria-hidden="true">${klaar ? icon('check') : n + 1}</span><button class="oefnaam" data-a="exOpen" data-id="${it.ex}">${esc(exOf(it.ex).n)}</button>${mode === 'live' ? `<button class="chip" data-a="rest" data-ex="${it.ex}" aria-label="Rusttijd ${fmtTime(H.c.rest)}, aanpassen">${icon('klok')}${fmtTime(H.c.rest)}</button>` : ''}<button class="rond stil" data-a="itemMenu" data-i="${n}" aria-label="Meer opties">${icon('dots')}</button></div>
  ${o.note ? `<button class="notitie" data-a="exNote" data-ex="${it.ex}">${esc(o.note)}</button>` : ''}
  ${mode === 'live' ? goalBand(H.g, H.c, it) : ''}
  <div class="set kopjes" aria-hidden="true"><div class="veeg"><span>set</span><span class="vorige">vorige</span>${f.map((x) => `<span${x === 'kg' || H.c.type === 'cd' && x === 'm' ? ' class="eenheid"' : ''}>${head(x, H.c)}</span>`).join('')}<span></span></div></div>
  ${setRows(it, n, w, mode, H)}
  <div class="oefvoet">${watch ? `<button class="knop zacht" data-a="watchStart" data-i="${n}">${icon('klok')}Stopwatch</button>` : ''}<button class="knop" data-a="setAdd" data-i="${n}">${icon('plus')}Set toevoegen</button></div></article>`;
}
// Afgerond: alle werksets zijn afgevinkt, een overgeslagen warming up set telt niet mee
const isDone = (it) => { const w = it.sets.filter((s) => s.t !== 'w'); return w.length > 0 && w.every((s) => s.done); };
function sumLine(it, c) {
  const s = it.sets.filter((x) => x.done && x.t !== 'w'), b = L.best(it.type, s.filter(L.isWork).length ? s.filter(L.isWork) : s);
  return `${plural(s.length, 'set', 'sets')}${b ? `, beste ${setText(b, c, it.type)}` : ''}`;
}
// Elke aanraking van een oefening zet de 30 seconden tot het inklappen opnieuw
function touch(it) { it.touch = Date.now(); if (!isDone(it)) it.folded = false; }
const FOLD = 30000;
function foldDone() {
  const l = top(); if (l?.kind !== 'live' || sheet || !$('#timer').hidden || !$('#watch').hidden) return;
  l.w.items.forEach((it, n) => {
    if (it.folded || !isDone(it) || Date.now() - (it.touch || 0) < FOLD) return;
    const a = l.el.querySelector(`.oef[data-i="${n}"]`); if (!a || a.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    // Wat eronder staat blijft op zijn plek, zodat je niet ineens op de verkeerde knop tikt
    const h = a.offsetHeight; it.folded = true; redrawItem(l, n);
    const b = l.el.querySelector(`.oef[data-i="${n}"]`); l.el.scrollTop -= h - b.offsetHeight; S.saveActive();
  });
}
function warmCard(w) {
  const c = w.warm; if (!c || c.state === 'weg') return '';
  if (c.state === 'klaar') return `<p class="warmklaar">${icon('check')} Full body warming up gedaan${c.what ? `: ${esc(c.what)}` : ''}</p>`;
  const tip = WARMUPS.find((x) => x[0] === c.what)?.[1];
  const run = c.state === 'loopt', left = run ? (c.ends - Date.now()) / 1000 : c.left ?? 300;
  return `<section class="warm"><div class="warmkop"><h2>Full body warming up</h2><button class="tekstknop" data-a="warmSkip">Overslaan</button></div>
  <div class="keuzes" role="group" aria-label="Soort warming up">${WARMUPS.map(([x]) => `<button class="keuze" data-a="warmPick" data-w="${x}" aria-pressed="${c.what === x}">${x}</button>`).join('')}</div>
  ${tip ? `<p>${tip}</p>` : ''}
  <div class="warmtijd"><span class="tijd" id="warmTijd">${fmtTime(Math.ceil(left))}</span><button class="knop hoofd" data-a="warmToggle">${run ? 'Pauze' : c.left != null && c.left < 300 ? 'Verder' : 'Start'}</button><button class="knop" data-a="warmDone">Klaar</button></div></section>`;
}
function editLayer(w, mode) {
  return {
    kind: mode, mode, w,
    html() {
      const live = mode === 'live', w = this.w;
      return `<header class="laagkop ${live ? 'live' : ''}">${live ? `<button class="rond" data-a="minimize" aria-label="Workout verkleinen">${icon('down')}</button><div class="klok"><span class="tijd" id="duur">${fmtTime((Date.now() - w.start) / 1000)}</span></div><button class="knop groen klein" data-a="finish">Afronden</button>` : `<button class="tekstknop" data-a="back">Annuleren</button><h1>Workout</h1><button class="tekstknop sterk" data-a="pastSave">Bewaren</button>`}</header>
      <div class="inhoud"><input class="wnaam" id="wName" type="text" value="${esc(w.name)}" aria-label="Naam van de workout" maxlength="60" autocomplete="off">
      ${live ? `<p class="lang" id="lang" hidden>Je zit op 80 minuten. Volgens het boek is dit het moment om af te ronden.</p>${w.uitleg ? (w.items.every((i) => i.type === 'cd') ? `<p class="notitie">${esc(w.uitleg)}</p>` : `<details class="hint"><summary>Tip bij deze workout</summary><p>${esc(w.uitleg)}</p></details>`) : ''}${warmCard(w)}` : pastFields(w)}
      ${w.items.map((it, n) => itemHtml(it, n, w, mode)).join('')}
      <button class="knop zacht breed" data-a="itemAdd">Oefening toevoegen</button>
      <label class="veld"><span>Notitie bij deze workout</span><textarea id="wNote" rows="2">${esc(w.note)}</textarea></label>
      ${live ? `<button class="knop gevaar breed" data-a="cancelW">Workout weggooien</button>` : ''}</div>`;
    },
    after(el) { bindSwipe(el); if (mode === 'live') tick(); },
  };
}
const p2 = (n) => String(n).padStart(2, '0');
function pastFields(w) {
  const d = new Date(w.start);
  return `<div class="drie"><label class="veld"><span>Datum</span><input type="date" id="pDate" value="${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}"></label><label class="veld"><span>Begintijd</span><input type="time" id="pTime" value="${p2(d.getHours())}:${p2(d.getMinutes())}"></label><label class="veld"><span>Minuten</span><input type="text" inputmode="numeric" id="pDur" value="${Math.round((w.end - w.start) / 6e4)}"></label></div>`;
}
// Alleen de grijze waardes verversen, zodat het toetsenbord open blijft
function refreshHints(l, n) {
  const it = l.w.items[n], H = hints(it, l.w, l.mode);
  l.el.querySelectorAll(`.oef[data-i="${n}"] .set[data-s]`).forEach((r) => { const o = H.out[+r.dataset.s]; r.querySelectorAll('input').forEach((x) => { x.placeholder = val(x.dataset.f, o.h[x.dataset.f], H.c); }); });
}
function redrawItem(l, n) {
  const a = l.el.querySelector(`.oef[data-i="${n}"]`); if (!a) return drawLayer(l);
  const t = document.createElement('template'); t.innerHTML = itemHtml(l.w.items[n], n, l.w, l.mode).trim();
  a.replaceWith(t.content.firstElementChild); bindSwipe(l.el);
}

/* ── set afvinken ── */
function tickSet(n, i, btn) {
  unlockAudio();
  const l = editor(), it = l.w.items[n], s = it.sets[i];
  touch(it);
  if (s.done) { s.done = false; it.folded = false; S.saveActive(); redrawItem(l, n); return; }
  const H = hints(it, l.w, 'live'), o = H.out[i];
  for (const f of TYPES[it.type].fields) if (s[f] == null && o.h[f] != null) s[f] = o.h[f];
  const miss = L.REQUIRED[it.type].find((f) => s[f] == null || (f !== 'kg' && s[f] <= 0));
  if (miss) { toast(`Vul eerst ${{ kg: 'je gewicht', reps: 'je reps', sec: 'de tijd', m: 'de afstand' }[miss]} in`); S.saveActive(); btn.closest('.set').querySelector(`[data-f="${miss}"]`).focus(); return; }
  s.done = true;
  // Grens gehaald: meteen zeggen dat het zwaarder moet
  const top12 = L.isWork(s) && s.reps >= H.c.hi && s.reps <= 100 ? L.raise(H.c, s) : null, more = it.sets.slice(i + 1).some((x) => L.isWork(x) && !x.done);
  const upText = top12 ? `${more ? 'Volgende set' : 'Volgende keer'} ${it.type === 'as' ? `${kgOut(top12.kg, H.c.unit)} ${H.c.unit} hulp` : `${it.type === 'bw' ? '+' : ''}${kgOut(top12.kg, H.c.unit)} ${H.c.unit}`}` : '';
  if (upText) toast(`${s.reps} reps gehaald. ${upText}.`);
  if (L.isWork(s) && it.type === 'wr' && H.hist.length) {
    const e = L.e1rm(s.kg, s.reps), old = Math.max(...H.hist.flatMap((h) => h.sets.filter((x) => x.t !== 'w').map((x) => L.e1rm(x.kg, x.reps)))), here = Math.max(0, ...it.sets.filter((x) => x !== s && x.done && x.t !== 'w').map((x) => L.e1rm(x.kg, x.reps)));
    if (e > old + 0.01 && e > here && !L.odd(it.type, s, Math.max(0, ...H.hist.flatMap((h) => h.sets.map((x) => x.kg || 0))))) toast(`Nieuw record: geschatte 1RM van ${kgOut(+e.toFixed(1), H.c.unit)} ${H.c.unit}${upText ? `. ${upText}` : ''}`, 'record');
  }
  const next = it.sets[i + 1];
  if (l.w.items.every(isDone)) S.active.rest = null; // laatste set van de workout: geen rust meer nodig
  else if (it.type !== 'cd' && next?.t !== 'd') startRest(s.t === 'w' ? H.c.restW : H.c.rest, exOf(it.ex).n);
  S.saveActive(); redrawItem(l, n); chrome();
}

/* ── timers ── */
function startRest(sec, label) { if (!sec) { S.active.rest = null; chrome(); return; } S.active.rest = { ends: Date.now() + sec * 1000, total: sec, label }; S.saveActive(); if (set().fullTimer) openTimer(); chrome(); tick(); }
function shiftRest(d) { const r = S.active?.rest; if (!r) return; r.ends = Math.max(Date.now(), r.ends + d * 1000); r.total = Math.max(1, r.total + d); S.saveActive(); tick(); }
function endRest(sound) { if (S.active) { S.active.rest = null; S.saveActive(); } $('#timer').hidden = true; if (sound) { if (set().sound) beep(); toast('Rust voorbij, volgende set', 'record'); } chrome(); }
function openTimer() { const t = $('#timer'); t.hidden = false; t.innerHTML = `<button class="rond" data-a="timerClose" aria-label="Timer verkleinen">${icon('down')}</button><div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88"/><circle class="over" id="ring" cx="100" cy="100" r="88" pathLength="1"/></svg><span class="tijd" id="grootTijd"></span></div><p>${esc(S.active.rest?.label || '')}</p><div class="knoppen"><button class="knop" data-a="rest-15">15 sec eraf</button><button class="knop" data-a="rest+15">15 sec erbij</button></div><button class="knop hoofd breed" data-a="restSkip">Rust overslaan</button>`; tick(); t.querySelector('button').focus(); }
function chrome() {
  const a = S.active, open = layers.some((l) => l.kind === 'live'), r = a?.rest;
  $('#rust').hidden = !(r && open && top()?.kind === 'live');
  $('#mini').hidden = !(a && !open && !layers.length);
  document.body.classList.toggle('met-mini', !!a && !open);
}
function tick() {
  const a = S.active; if (!a) return;
  tickWatch();
  const now = Date.now(), el = Math.floor((now - a.start) / 1000);
  const d = $('#duur'); if (d) { d.textContent = fmtTime(el); const lg = $('#lang'); if (lg) lg.hidden = el < 4800; }
  const m = $('#miniTijd'); if (m) m.textContent = fmtTime(el);
  $('#miniNaam').textContent = a.name;
  if (a.rest) {
    const left = (a.rest.ends - now) / 1000;
    if (left <= 0) endRest(left > -5);
    else { const t = fmtTime(Math.ceil(left)); $('#rustTijd').textContent = t; $('#rustBalk').style.transform = `scaleX(${Math.min(1, left / a.rest.total)})`; if (!$('#timer').hidden) { $('#grootTijd').textContent = t; $('#ring').style.strokeDashoffset = 1 - Math.min(1, left / a.rest.total); } $('#miniRust').textContent = `Rust ${t}`; }
  }
  $('#miniRust').hidden = !a.rest;
  if (a.warm?.state === 'loopt') {
    const left = (a.warm.ends - now) / 1000;
    if (left <= 0) { a.warm.state = 'klaar'; S.saveActive(); if (set().sound && left > -5) beep(); toast('Warming up klaar. Tijd voor je eerste oefening.', 'record'); if (top()?.kind === 'live') drawLayer(top()); }
    else { const w = $('#warmTijd'); if (w) w.textContent = fmtTime(Math.ceil(left)); }
  }
}
setInterval(() => { tick(); foldDone(); }, 250);

/* ── stopwatch voor oefeningen op tijd ── */
const LEAD = 5000;
function startWatch(n) {
  unlockAudio(); const it = S.active.items[n], i = it.sets.findIndex((s) => !s.done && s.t !== 'w'), k = i >= 0 ? i : it.sets.findIndex((s) => !s.done);
  if (k < 0) return;
  const goal = hints(it, S.active, 'live').out[k].h.sec || null;
  S.active.rest = null; S.active.watch = { n, i: k, at: Date.now() + LEAD, goal, hit: false }; touch(it); S.saveActive(); chrome(); openWatch();
}
let lastBeep = null;
function openWatch() {
  const w = S.active?.watch; if (!w) return; const it = S.active.items[w.n], el = $('#watch'); if (!it?.sets[w.i]) { S.active.watch = null; return; }
  el.hidden = false; el.innerHTML = `<h2>${esc(exOf(it.ex).n)}</h2><p id="watchTekst"></p><span class="tijd" id="watchTijd"></span><p id="watchDoel">${w.goal ? `Doel ${fmtTime(w.goal)}` : ''}</p><button class="knop hoofd breed stop" data-a="watchStop">Stop</button><button class="knop" data-a="watchCancel">Annuleren</button>`;
  lastBeep = null; tickWatch(); el.querySelector('.stop').focus({ preventScroll: true });
}
function tickWatch() {
  const w = S.active?.watch; if (!w || $('#watch').hidden) return;
  const ms = Date.now() - w.at, el = $('#watch');
  if (ms < 0) { const n = Math.ceil(-ms / 1000); $('#watchTekst').textContent = it0(w).ex === 'x_dead_hang' ? 'Pak de stang' : 'Klaar voor de start'; $('#watchTijd').textContent = n; el.className = 'telaf'; if (n <= 3 && lastBeep !== n) { lastBeep = n; if (set().sound) beep('kort'); } return; }
  if (lastBeep !== 'go') { lastBeep = 'go'; if (ms < 1000 && set().sound) beep('start'); }
  const s = Math.floor(ms / 1000), hit = w.goal && s >= w.goal;
  $('#watchTekst').textContent = hit ? 'Doel gehaald, ga door' : 'Loopt'; $('#watchTijd').textContent = fmtTime(s); el.className = hit ? 'gehaald' : 'loopt';
  if (hit && !w.hit) { w.hit = true; S.saveActive(); if (set().sound) beep(); }
}
const it0 = (w) => S.active.items[w.n];
function stopWatch(keep) {
  const w = S.active?.watch; if (!w) return; const sec = Math.floor((Date.now() - w.at) / 1000), it = it0(w), s = it?.sets[w.i];
  S.active.watch = null; $('#watch').hidden = true; S.saveActive();
  if (!keep || sec < 1 || !s) return;
  s.sec = sec; touch(it); S.saveActive(); const l = editor(); redrawItem(l, w.n);
  tickSet(w.n, w.i, l.el.querySelector(`.set[data-i="${w.n}"][data-s="${w.i}"] .vink`)); toast(`${fmtTime(sec)} ingevuld`);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); } });

/* ── afronden ── */
const structure = (items) => JSON.stringify(items.map((i) => [i.ex, i.n]));
const asTpl = (items) => items.map((i) => ({ ex: i.ex, n: Math.max(1, i.sets.filter(L.isWork).length) }));
function finishSheet() {
  const a = S.active, done = a.items.reduce((n, i) => n + i.sets.filter((s) => s.done).length, 0), open = a.items.reduce((n, i) => n + i.sets.filter((s) => !s.done).length, 0);
  if (!done) { ask('Nog geen sets afgevinkt', 'Er is niets om te bewaren. Wil je deze workout weggooien?', 'Weggooien', discard); return; }
  openSheet('Workout afronden?', `<p>${plural(done, 'set', 'sets')} in ${plural(Math.max(1, Math.round((Date.now() - a.start) / 6e4)), 'minuut', 'minuten')}.${open ? ` ${plural(open, 'set is', 'sets zijn')} niet afgevinkt en ${open === 1 ? 'wordt' : 'worden'} niet bewaard.` : ''}</p><div class="knoppen"><button class="knop hoofd" data-a="finishCheck">Afronden</button><button class="knop" data-a="sheetClose">Verder trainen</button></div>`);
}
function oddSets() {
  const out = [];
  S.active.items.forEach((it, n) => {
    const prev = Math.max(0, ...historyOf(it.ex, S.active.start, S.active.id).flatMap((h) => h.sets.map((s) => s.kg || 0)));
    it.sets.forEach((s, i) => { if (!s.done) return; const f = L.odd(it.type, s, prev, it.sets.filter((x) => x !== s && x.done && L.isWork(x))); if (f) out.push({ n, i, f, it, s }); });
  });
  return out;
}
function finishCheck() {
  const o = oddSets(); if (!o.length) return finish();
  openSheet('Klopt dit wel?', `<p>${o.length === 1 ? 'Deze waarde lijkt' : 'Deze waardes lijken'} op een typefout.</p><ul class="opsom">${o.map((x) => `<li class="metrij"><span><b>${esc(exOf(x.it.ex).n)}</b><span>${x.s.t === 'w' ? 'Warming up set' : `Set ${x.it.sets.slice(0, x.i + 1).filter((y) => y.t !== 'w').length}`}: ${setText(x.s, cfgOf(x.it.ex), x.it.type)}</span></span><button class="knop klein" data-a="oddFix" data-i="${x.n}" data-s="${x.i}" data-veld="${x.f}">Aanpassen</button></li>`).join('')}</ul><button class="knop hoofd breed" data-a="finishYes">Klopt, afronden</button>`);
}
function clean(w) {
  return w.items.map((i) => { const sets = i.sets.filter((s) => s.done).map(({ done, ...s }) => s); const note = ov(i.ex).note; return { ex: i.ex, type: i.type, sets, ...(note ? { note } : {}) }; }).filter((i) => i.sets.length);
}
function finish() {
  const a = S.active, items = clean(a), planned = asTpl(a.items);
  const done = a.items.map((it) => { const w = it.sets.filter((s) => s.t !== 'w'); return { ex: it.ex, all: isDone(it), n: w.filter((s) => s.done).length, of: w.length, line: sumLine(it, { ...cfgOf(it.ex), type: it.type }) }; }), warm = a.warm?.state === 'klaar' ? a.warm.what || '' : null;
  const w = { id: a.id, name: a.name.trim() || 'Workout', tpl: a.tpl, start: a.start, end: Date.now(), note: a.note.trim(), items, ...(a.warm?.state === 'klaar' ? { warm: a.warm.what || 'Gedaan' } : {}) };
  const tpl = DB().templates.find((t) => t.id === a.tpl);
  S.putWorkout(w); S.setActive(null); keepAwake(false); closeSheetQuiet(); $('#timer').hidden = true;
  navigator.storage?.persist?.().catch(() => {});
  layers.length = 0; drawLayers(); drawTab();
  push(summaryLayer(w, tpl, planned, done, warm, tpl ? structure(tpl.items) !== structure(planned) : true));
}
function discard() { S.setActive(null); keepAwake(false); $('#timer').hidden = true; layers.length = 0; drawLayers(); drawTab(); }
const RNAME = { e1: 'Geschatte 1RM', kg: 'Zwaarste gewicht', reps: 'Meeste reps', vol: 'Meeste volume', sec: 'Langste tijd', m: 'Verste afstand' };
function recFmt(k, v, c, type) { return k === 'reps' ? `${v} reps` : k === 'sec' ? fmtTime(v) : k === 'm' ? (type === 'cd' ? `${fmtNum(v / 1000)} km` : `${fmtNum(v)} m`) : k === 'vol' ? `${big(L.toUnit(v, c.unit))} ${c.unit}` : `${fmtNum(L.toUnit(v, c.unit), 1)} ${c.unit}`; }
function prs(w) {
  const out = [];
  for (const id of new Set(w.items.map((i) => i.ex))) { const type = w.items.find((i) => i.ex === id).type, { hits, r } = L.records(type, historyOf(id, w.start + 1)); const h = hits.get(w.start); if (h) for (const k of h) if (k !== 'vol') out.push({ id, k, v: r[k].v, type }); }
  return out;
}
const vol = (w) => w.items.reduce((a, i) => a + L.volume(i.type, i.sets), 0);
const nSets = (w) => w.items.reduce((a, i) => a + i.sets.filter((s) => s.t !== 'w').length, 0);
const mins = (w) => Math.max(1, Math.round((w.end - w.start) / 6e4));
const facts = (w) => `<dl class="feiten"><div><dt>Duur</dt><dd>${mins(w)} min</dd></div><div><dt>Sets</dt><dd>${nSets(w)}</dd></div>${vol(w) ? `<div><dt>Volume</dt><dd>${big(L.toUnit(vol(w), set().unit))} ${set().unit}</dd></div>` : ''}</dl>`;
function prList(w) { const p = prs(w); return p.length ? `<section><h2>${plural(p.length, 'record', 'records')}</h2><ul class="opsom">${p.map((x) => `<li><b>${esc(exOf(x.id).n)}</b><span>${RNAME[x.k]}: ${recFmt(x.k, x.v, cfgOf(x.id), x.type)}</span></li>`).join('')}</ul></section>` : ''; }
function doneList(w, done, warm) {
  const rec = new Set(prs(w).map((p) => p.id)), row = (ok, half, b, t, r) => `<li class="${ok ? 'ok' : half ? 'half' : 'niet'}"><span class="groenvink">${ok ? icon('check') : half ? icon('min') : ''}</span><span class="rij-tekst"><b>${b}</b><span>${t}</span></span>${r ? '<span class="recordlabel">Record</span>' : ''}</li>`;
  return `<ul class="checks">${warm != null ? row(true, false, 'Full body warming up', esc(warm) || '5 minuten') : ''}${done.map((x) => row(x.all, x.n > 0, esc(exOf(x.ex).n), x.n ? (x.all ? x.line : `${x.n} van ${x.of} sets, ${x.line.split(', ').slice(1).join(', ')}`) : 'Overgeslagen', rec.has(x.ex))).join('')}</ul>`;
}
function summaryLayer(w, tpl, planned, done, warm, changed) {
  return { kind: 'sum', w, planned, tpl, html: () => `<header class="laagkop"><span></span><h1>Klaar</h1><button class="tekstknop sterk" data-a="back">Sluiten</button></header><div class="inhoud"><p class="groot">${esc(w.name)}</p>${facts(w)}${doneList(w, done, warm)}${prList(w)}
  ${changed ? (tpl ? `<section class="vraag"><h2>Template bijwerken?</h2><p>Je trainde anders dan je template ${esc(tpl.name)}. Wil je de oefeningen, volgorde en sets van vandaag overnemen?</p><div class="knoppen"><button class="knop hoofd" data-a="sumUpdate">Bijwerken</button><button class="knop" data-a="sumKeep">Zo laten</button></div></section>` : `<section class="vraag"><h2>Bewaren als template?</h2><p>Dan start je deze workout de volgende keer met één tik.</p><button class="knop hoofd" data-a="sumSave">Bewaren als template</button></section>`) : ''}</div>` };
}

/* ════ tab: geschiedenis ════ */
let histN = 30, calM = null; // calM: eerste dag van de getoonde maand, null is de huidige maand
const month1 = (t, n = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, 1); };
const onDay = (key) => DB().workouts.filter((w) => new Date(w.start).toDateString() === key).sort((a, b) => a.start - b.start);
function calendar(ws) {
  const first = calM || month1(Date.now()), y = first.getFullYear(), mo = first.getMonth(), skip = (first.getDay() + 6) % 7, today = new Date().toDateString();
  const days = new Map(); for (const w of ws) { const k = new Date(w.start).toDateString(); days.set(k, [...(days.get(k) || []), w]); }
  const n = ws.filter((w) => +month1(w.start) === +first).length, oldest = Math.min(...ws.map((w) => w.start));
  const cell = (i) => {
    const d = new Date(y, mo, 1 - skip + i), k = d.toDateString(), l = days.get(k), c = `dag${d.getMonth() !== mo ? ' buiten' : ''}${k === today ? ' nu' : ''}`;
    return l ? `<button class="${c} getraind" data-a="calDay" data-d="${k}" aria-label="${dateLong(d)}, ${esc(l.map((w) => w.name).join(' en '))}">${d.getDate()}</button>` : `<span class="${c}">${d.getDate()}</span>`;
  };
  return `<section class="kalender"><div class="kalkop"><h2>${first.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })}</h2><button class="rond" data-a="calGo" data-n="-1" aria-label="Vorige maand"${+first <= +month1(oldest) ? ' disabled' : ''}>${icon('back')}</button><button class="rond" data-a="calGo" data-n="1" aria-label="Volgende maand"${+first >= +month1(Date.now()) ? ' disabled' : ''}>${icon('chev')}</button></div>
  <div class="dagen">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((x) => `<span class="dagnaam">${x}</span>`).join('')}${Array.from({ length: 42 }, (_, i) => cell(i)).join('')}</div><p class="uitleg">${n ? `${plural(n, 'workout', 'workouts')} in deze maand` : 'Geen workouts in deze maand'}</p></section>`;
}
function pageHistory() {
  const ws = DB().workouts, cal = set().histView === 'kalender'; let m = '';
  return `<header class="kop"><h1>Geschiedenis</h1><button class="tekstknop" data-a="pastNew">Toevoegen</button></header>
  ${ws.length ? `<div class="tabjes twee-tabs" role="tablist">${[['lijst', 'Lijst'], ['kalender', 'Kalender']].map(([k, t]) => `<button role="tab" data-a="histView" data-v="${k}" aria-selected="${cal === (k === 'kalender')}">${t}</button>`).join('')}</div>` : ''}
  ${ws.length && cal ? calendar(ws) : ws.length ? `<ul class="lijst">${ws.slice(0, histN).map((w) => { const mm = new Date(w.start).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }), h = mm !== m ? `<li class="maand"><h2>${mm}</h2></li>` : ''; m = mm; return `${h}<li><button class="rij" data-a="wOpen" data-id="${w.id}"><span class="rij-tekst"><b>${esc(w.name)}</b><span class="klein">${dateLong(w.start)}, ${mins(w)} min${prs(w).length ? `, ${plural(prs(w).length, 'record', 'records')}` : ''}</span><span>${esc(w.items.map((i) => `${exOf(i.ex).n} ${setText(L.best(i.type, i.sets.filter((s) => s.t !== 'w')) || i.sets[0], cfgOf(i.ex), i.type)}`).join(', '))}</span></span>${icon('chev')}</button></li>`; }).join('')}</ul>${ws.length > histN ? `<button class="knop breed" data-a="histMore">Oudere workouts tonen</button>` : ''}` : `<p class="leeg">Hier komen je workouts te staan. Vergeten te loggen? Dan voer je hem achteraf in.</p>`}`;
}
function workoutLayer(id) {
  return { kind: 'w', html: () => { const w = DB().workouts.find((x) => x.id === id); if (!w) return ''; return `<header class="laagkop"><button class="rond" data-a="back" aria-label="Terug">${icon('back')}</button><h1>${dateShort(w.start)}</h1><button class="tekstknop sterk" data-a="pastEdit" data-id="${id}">Aanpassen</button></header>
  <div class="inhoud"><p class="groot">${esc(w.name)}</p>${facts(w)}${w.warm ? `<p class="uitleg">Warming up: ${esc(w.warm)}</p>` : ''}${w.note ? `<p class="notitie">${esc(w.note)}</p>` : ''}
  ${w.items.map((i) => { let k = 0; const c = cfgOf(i.ex); return `<section class="blok"><h2><button class="oefnaam" data-a="exOpen" data-id="${i.ex}">${esc(exOf(i.ex).n)}</button></h2>${i.note ? `<p class="uitleg">${esc(i.note)}</p>` : ''}<ol class="sets">${i.sets.map((s) => `<li class="t-${s.t}"><span class="schijf">${s.t === 'n' ? ++k : (L.isWork(s) && k++, { w: 'W', f: 'F', d: 'D' }[s.t])}</span>${setText(s, c, i.type)}</li>`).join('')}</ol></section>`; }).join('')}
  ${prList(w)}<div class="knoppen"><button class="knop" data-a="wToTpl" data-id="${id}">Bewaren als template</button><button class="knop gevaar" data-a="wDel" data-id="${id}">Verwijderen</button></div></div>`; } };
}

/* ════ tab: oefeningen ════ */
const MUSC = [...new Set(EX.map((e) => e.m))].sort(), EQP = [...new Set(EX.map((e) => e.e))].sort();
const filt = { q: '', m: '', e: '', hidden: false, n: 60 };
function useCount() { const c = new Map(); for (const w of DB().workouts) for (const i of w.items) c.set(i.ex, (c.get(i.ex) || 0) + 1); return c; }
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ');
const NICK = { rdl: 'romanian deadlift', ohp: 'overhead press', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', pushup: 'push up', pushups: 'push up', ez: 'ez', bss: 'bulgarian split squat', skullcrusher: 'skull crusher', farmer: 'farmers', touwtjespringen: 'jump rope', fiets: 'bike', loopband: 'treadmill', bankdrukken: 'bench press', kniebuiging: 'squat', optrekken: 'pull up', opdrukken: 'push up' };
let idx = null; const IDX = { get: (id) => (idx ||= new Map(EX.map((e) => [e.id, norm(`${e.n} ${e.m} ${e.e} ${(e.s || []).join(' ')} ${e.m2 || ''}`)]))).get(id) };
function findEx() {
  const words = norm(filt.q).trim().split(' ').filter(Boolean).flatMap((w) => (NICK[w] || w).split(' ')), use = useCount();
  const r = EX.filter((e) => (filt.hidden ? ov(e.id).hidden : !ov(e.id).hidden || use.has(e.id) && words.length) && (!filt.m || e.m === filt.m) && (!filt.e || e.e === filt.e) && words.every((w) => IDX.get(e.id).includes(w)));
  // Eerst treffers in de naam, dan in hoofdspier of materiaal. Daarbinnen: wat je zelf doet, bekende oefeningen, de rest.
  const all = (x) => words.every((w) => x.includes(w));
  const rank = new Map(r.map((e) => [e.id, !words.length ? 0 : all(norm(e.n)) ? 0 : all(norm(`${e.n} ${e.m} ${e.e}`)) ? 1 : 2]));
  const first = (e) => (words.length && norm(e.n).startsWith(words[0]) ? 0 : 1);
  return r.sort((a, b) => rank.get(a.id) - rank.get(b.id) || (use.get(b.id) || 0) - (use.get(a.id) || 0) || (a.p ? 0 : 1) - (b.p ? 0 : 1) || first(a) - first(b) || a.n.localeCompare(b.n));
}
function filters() {
  return `<div class="filters"><label class="zoek">${icon('zoek')}<input type="search" id="q" placeholder="Zoek op naam of spier" value="${esc(filt.q)}" autocomplete="off" autocorrect="off" aria-label="Zoek een oefening"></label><div class="twee"><select id="fm" aria-label="Spiergroep"><option value="">Alle spieren</option>${MUSC.map((x) => `<option${filt.m === x ? ' selected' : ''}>${x}</option>`).join('')}</select><select id="fe" aria-label="Materiaal"><option value="">Alle materialen</option>${EQP.map((x) => `<option${filt.e === x ? ' selected' : ''}>${x}</option>`).join('')}</select></div></div>`;
}
function exList(pick) {
  const r = findEx(), use = useCount();
  return `${r.length ? `<ul class="lijst">${r.slice(0, filt.n).map((e) => `<li><button class="rij${pick?.includes(e.id) ? ' gekozen' : ''}" data-a="${pick ? 'pick' : 'exOpen'}" data-id="${e.id}"${pick ? ` aria-pressed="${pick.includes(e.id)}"` : ''}><span class="rij-tekst"><b>${esc(e.n)}</b><span class="klein">${e.m}${e.m2 ? ` ${e.m2}` : ''}, ${e.e}${use.get(e.id) ? `, ${use.get(e.id)} keer gedaan` : ''}</span></span>${pick?.includes(e.id) ? `<span class="nummer">${pick.indexOf(e.id) + 1}</span>` : pick ? icon('plus') : icon('chev')}</button></li>`).join('')}</ul>${r.length > filt.n ? `<button class="knop breed" data-a="exMore">Meer tonen, nog ${r.length - filt.n}</button>` : ''}` : `<p class="leeg">${filt.hidden ? 'Je hebt geen verborgen oefeningen.' : 'Niets gevonden. Mis je een oefening? Vraag Claude om hem toe te voegen.'}</p>`}`;
}
function pageEx() {
  const nh = Object.values(DB().ex).filter((o) => o.hidden).length;
  return `<header class="kop"><h1>Oefeningen</h1>${nh || filt.hidden ? `<button class="tekstknop" data-a="showHidden">${filt.hidden ? 'Terug naar alles' : `${nh} verborgen`}</button>` : ''}</header>${filters()}<div id="exlijst">${exList()}</div>`;
}
function pickLayer(title, onDone, single) {
  filt.q = ''; filt.m = ''; filt.e = ''; filt.hidden = false; filt.n = 60;
  return { kind: 'pick', pick: [], single, onDone, html() { return `<header class="laagkop"><button class="tekstknop" data-a="back">Annuleren</button><h1>${title}</h1>${single ? '<span></span>' : `<button class="tekstknop sterk" data-a="pickDone"${this.pick.length ? '' : ' disabled'}>Toevoegen${this.pick.length ? ` (${this.pick.length})` : ''}</button>`}</header><div class="inhoud">${filters()}<div id="exlijst">${exList(this.pick)}</div></div>`; } };
}
function refreshList() { const l = top(), box = (l?.el || main).querySelector('#exlijst'); if (box) box.innerHTML = exList(l?.kind === 'pick' ? l.pick : null); }

/* ── details van een oefening ── */
const METRICS = { wr: ['e1', 'kg', 'vol', 'reps'], bw: ['reps', 'kg'], as: ['reps', 'kg'], rp: ['reps'], tm: ['sec'], wt: ['sec', 'kg'], wd: ['kg', 'm'], cd: ['sec', 'm'] };
const MNAME = { e1: 'Geschatte 1RM', kg: 'Zwaarste set', vol: 'Volume', reps: 'Meeste reps', sec: 'Tijd', m: 'Afstand' };
function points(id, k, type) {
  return historyOf(id).reverse().map((h) => { const s = h.sets.filter((x) => x.t !== 'w'), v = k === 'vol' ? L.volume(type, s) : k === 'e1' ? Math.max(0, ...s.map((x) => L.e1rm(x.kg, x.reps))) : k === 'kg' && type === 'as' ? Math.min(...s.map((x) => x.kg || 0)) : Math.max(0, ...s.map((x) => x[k] || 0)); return { x: h.date, y: v }; }).filter((p) => isFinite(p.y) && (p.y > 0 || type === 'as'));
}
function chartBox(id, k) {
  const c = cfgOf(id), pts = points(id, k, c.type).map((p) => ({ x: p.x, y: k === 'e1' || k === 'kg' || k === 'vol' ? L.toUnit(p.y, c.unit) : p.y }));
  const f = (v) => (k === 'sec' ? fmtTime(v) : k === 'm' && c.type === 'cd' ? fmtNum(v / 1000, 1) : v >= 1000 ? big(v) : fmtNum(v, 1)), u = k === 'sec' ? '' : k === 'reps' ? ' reps' : k === 'm' ? (c.type === 'cd' ? ' km' : ' m') : ` ${c.unit}`;
  const lp = pts[pts.length - 1];
  return `<div class="grafiekvak">${lp ? `<p class="aflezen"><b>${f(lp.y)}${u}</b> <span>${dateShort(lp.x)}</span></p>` : ''}${line(pts, f, MNAME[k])}</div>`;
}
function exLayer(id) {
  return { kind: 'ex', id, t: 'rec', m: null, html() {
    const e = exOf(id), c = cfgOf(id), h = historyOf(id), T = [['rec', 'Records'], ['his', 'Sessies'], ['gra', 'Grafiek'], ['ins', 'Instellen']];
    let b = '';
    if (this.t === 'rec') {
      const { r } = L.records(c.type, h), ks = (c.type === 'wr' ? ['e1', 'kg', 'vol'] : METRICS[c.type]).filter((k) => r[k]);
      b = ks.length ? `<dl class="records">${ks.map((k) => `<div><dt>${RNAME[k]}</dt><dd>${recFmt(k, r[k].v, c, c.type)}</dd><dd class="klein">${r[k].set && k !== 'reps' ? `${setText(r[k].set, c)}, ` : ''}${dateShort(r[k].date)}</dd></div>`).join('')}</dl>${c.type === 'wr' ? '<p class="uitleg">De 1RM is een schatting uit je reps. Het boek raadt af om een echte 1RM te testen, omdat de kans op een blessure te groot is.</p>' : ''}` : '<p class="leeg">Nog geen records. Die komen vanzelf na je eerste sessie.</p>';
    } else if (this.t === 'his') b = h.length ? h.slice(0, 60).map((x) => { let k = 0; return `<section class="blok"><h2><button class="oefnaam" data-a="wOpen" data-id="${x.w.id}">${dateLong(x.date)}</button></h2><ol class="sets">${x.sets.map((s) => `<li class="t-${s.t}"><span class="schijf">${s.t === 'n' ? ++k : (L.isWork(s) && k++, { w: 'W', f: 'F', d: 'D' }[s.t])}</span>${setText(s, c)}</li>`).join('')}</ol></section>`; }).join('') : '<p class="leeg">Je hebt deze oefening nog niet gedaan.</p>';
    else if (this.t === 'gra') { const ms = METRICS[c.type], k = ms.includes(this.m) ? this.m : ms[0], pin = DB().pinned.includes(id); b = `<div class="keuzes">${ms.map((x) => `<button class="keuze" data-a="metric" data-m="${x}" aria-pressed="${x === k}">${MNAME[x]}</button>`).join('')}</div>${chartBox(id, k)}<button class="knop breed" data-a="pin" data-id="${id}">${pin ? 'Van Voortgang afhalen' : 'Op Voortgang zetten'}</button>`; }
    else b = exSettings(id, e, c, h);
    return `<header class="laagkop"><button class="rond" data-a="back" aria-label="Terug">${icon('back')}</button><span></span><span></span></header><div class="inhoud"><h1 class="groot">${esc(e.n)}</h1><p class="uitleg">${e.m}${e.m2 ? ` ${e.m2}` : ''}${e.s?.length ? `, helpt mee: ${e.s.join(', ').toLowerCase()}` : ''}. ${e.e}. ${c.compound ? 'Compound' : 'Isolatie'}.</p><div class="tabjes" role="tablist">${T.map(([k, n]) => `<button role="tab" data-a="exTab" data-t="${k}" aria-selected="${this.t === k}">${n}</button>`).join('')}</div>${b}</div>`;
  } };
}
function exSettings(id, e, c, h) {
  const o = ov(id), rng = !['cd', 'rp'].includes(c.type), u = c.type === 'tm' || c.type === 'wt' ? 'seconden' : c.type === 'wd' ? 'meter' : 'reps';
  return `<div class="form" data-ex="${id}"><label class="veld"><span>Vaste notitie</span><textarea data-o="note" rows="2" placeholder="Bijvoorbeeld stoel op stand 4">${esc(o.note)}</textarea></label>
  <div class="twee"><label class="veld"><span>Rust na werkset</span><input type="text" inputmode="numeric" data-time data-o="rest" value="${fmtTime(c.rest)}"></label><label class="veld"><span>Rust na warming up set</span><input type="text" inputmode="numeric" data-time data-o="restW" value="${fmtTime(c.restW)}"></label></div>
  ${rng ? `<div class="twee"><label class="veld"><span>Doel vanaf, in ${u}</span><input type="text" inputmode="numeric" data-o="lo" value="${c.lo}"></label><label class="veld"><span>Gewicht omhoog bij</span><input type="text" inputmode="numeric" data-o="hi" value="${c.hi}"></label></div>` : ''}
  <div class="twee">${TYPES[c.type].fields.includes('kg') ? `<label class="veld"><span>Kleinste stap in ${c.unit}</span><input type="text" inputmode="decimal" data-o="step" value="${fmtNum(c.step)}"></label><label class="veld"><span>Eenheid</span><select data-o="unit"><option value="kg"${c.unit === 'kg' ? ' selected' : ''}>kg</option><option value="lb"${c.unit === 'lb' ? ' selected' : ''}>lb</option></select></label>` : ''}</div>
  ${c.type === 'wr' ? `<label class="veld"><span>Warming up sets</span><select data-o="warm">${[['auto', 'Automatisch, volgens het boek'], ['uit', 'Geen'], ['1', '1 set'], ['2', '2 sets'], ['3', '3 sets']].map(([v, n]) => `<option value="${v}"${String(c.warm) === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
  <label class="veld"><span>Wat vul je in</span><select data-o="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${c.type === k ? ' selected' : ''}>${v.label}</option>`).join('')}</select></label>
  <div class="knoppen"><button class="knop" data-a="hide" data-id="${id}">${o.hidden ? 'Weer tonen' : 'Verbergen'}</button>${h.length ? `<button class="knop" data-a="mergeEx" data-id="${id}">Sessies verplaatsen</button>` : ''}</div>
  ${h.length ? '<p class="uitleg">Met Sessies verplaatsen voeg je alles wat je hier hebt gelogd samen met een andere oefening.</p>' : ''}</div>`;
}

/* ════ tab: voortgang ════ */
// Spierkaart: werksets per spier in een week. Is deze week nog leeg, dan begint hij bij de vorige.
const MAIN = ['Borst', 'Schouders voorkant', 'Schouders achterkant', 'Biceps', 'Triceps', 'Buik', 'Lats', 'Bovenrug', 'Billen', 'Quadriceps', 'Hamstrings', 'Kuiten'];
let mapW = null, mapM = null; // hoeveel weken terug, en de aangetikte spier
function muscleCard() {
  const ws = DB().workouts; if (!ws.length) return '';
  const cur = L.weekStart(Date.now()), inWeek = (n) => { const a = L.addWeeks(cur, -n), b = L.addWeeks(a, 1); return ws.filter((w) => w.start >= a && w.start < b); };
  const back = mapW ?? (inWeek(0).length ? 0 : inWeek(1).length ? 1 : 0), start = L.addWeeks(cur, -back), sets = L.muscleSets(inWeek(back), (id) => mapMuscles(exOf(id))), count = (m) => sets.get(m)?.n || 0;
  const oldest = L.weekStart(Math.min(...ws.map((w) => w.start))), miss = MAIN.filter((m) => !count(m)), num = (n) => `${fmtNum(n)} ${n === 1 ? 'set' : 'sets'}`;
  const d = mapM && sets.get(mapM), who = d ? [...d.ex].sort((a, b) => b[1].own - a[1].own || b[1].sets - a[1].sets).map(([id, e]) => `<li><span>${esc(exOf(id).n)}</span><span>${plural(e.sets, 'set', 'sets')}${e.own ? '' : ', telt half'}</span></li>`).join('') : '';
  return `<section class="vlak spierkaart"><div class="kalkop"><div><h2>Je spieren</h2><p class="uitleg">${back === 0 ? 'Deze week' : back === 1 ? 'Vorige week' : `${dateShort(start)} tot en met ${dateShort(L.addWeeks(start, 1) - L.DAY / 2)}`}</p></div><button class="rond" data-a="mapGo" data-n="${back + 1}" aria-label="Week eerder"${start <= oldest ? ' disabled' : ''}>${icon('back')}</button><button class="rond" data-a="mapGo" data-n="${back - 1}" aria-label="Week later"${back ? '' : ' disabled'}>${icon('chev')}</button></div>
  <div data-a="mapTap">${bodyMap(count, mapM)}</div>
  <ul class="legenda" aria-label="Kleuren, in werksets">${LEVELS.map(([c, t]) => `<li><span class="stip ${c}"></span>${t}</li>`).join('')}</ul>
  <div class="spierinfo" aria-live="polite">${mapM ? `<p><b>${mapM}</b><b>${count(mapM) ? num(count(mapM)) : 'Geen sets'}</b></p>${who ? `<ul>${who}</ul>` : ''}` : `<p class="uitleg">Tik op een spier om te zien welke oefeningen meetellen.</p>`}</div>
  ${sets.size && miss.length ? `<p class="uitleg">${back ? 'Niet getraind' : 'Nog niet getraind'}: ${miss.join(', ').toLowerCase()}.</p>` : sets.size ? '<p class="uitleg">Alle grote spiergroepen gehad.</p>' : '<p class="uitleg">Geen krachttraining in deze week.</p>'}</section>`;
}
function pageProgress() {
  const ws = DB().workouts, w12 = L.weeks(ws, 12), st = L.weekStreak(ws), use = useCount(), goal = set().weekGoal;
  const ids = (DB().pinned.length ? DB().pinned : [...use].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]).filter((id) => historyOf(id).length > 1));
  const now = w12[11].count;
  return `<header class="kop"><h1>Voortgang</h1><button class="rond" data-a="settings" aria-label="Instellingen">${icon('gear')}</button></header>
  <section class="vlak"><h2>${now >= goal ? 'Weekdoel gehaald' : `Deze week ${now} van ${goal}`}</h2><p class="uitleg">${st ? `${plural(st, 'week', 'weken')} op rij getraind, ${plural(ws.length, 'workout', 'workouts')} in totaal.` : ws.length ? `${plural(ws.length, 'workout', 'workouts')} in totaal. Met je volgende workout begint een nieuwe reeks.` : 'Je eerste workout zet de teller aan.'}</p>${bars(w12, goal)}</section>
  ${muscleCard()}
  ${set().measure ? measureCard() : ''}
  ${ids.map((id) => `<section class="vlak"><h2><button class="oefnaam" data-a="exOpen" data-id="${id}">${esc(exOf(id).n)}</button></h2><p class="uitleg">${MNAME[METRICS[cfgOf(id).type][0]]}</p>${chartBox(id, METRICS[cfgOf(id).type][0])}</section>`).join('')}
  ${ids.length ? '' : `<p class="leeg">Grafieken van je oefeningen verschijnen hier zodra je iets twee keer hebt gedaan.</p>`}`;
}
function measureCard() {
  const m = DB().measures, u = set().unit, series = (k, f, unit, name) => { const p = m.filter((x) => x[k] != null).map((x) => ({ x: x.date, y: f(x[k]) })).reverse(); if (!p.length) return ''; const l = p[p.length - 1], d = p.length > 1 ? l.y - p[0].y : 0; return `<div class="grafiekvak"><p class="aflezen"><b>${fmtNum(l.y, 1)} ${unit}</b> <span>${name}${p.length > 1 ? `, ${d === 0 ? 'gelijk' : `${fmtNum(Math.abs(d), 1)} ${unit} ${d > 0 ? 'erbij' : 'eraf'}`} sinds ${dateShort(p[0].x)}` : ''}</span></p>${p.length > 1 ? line(p, (v) => fmtNum(v, 1), name) : ''}</div>`; };
  return `<section class="vlak"><div class="tussenkop"><h2>Weekmeting</h2><button class="tekstknop" data-a="measure">Meten</button></div>${m.length ? series('kg', (v) => L.toUnit(v, u), u, 'Gewicht') + series('waist', (v) => v, 'cm', 'Buikomvang') : '<p class="uitleg">Eén keer per week je gewicht en buikomvang, meer niet.</p>'}${m.length ? `<button class="tekstknop" data-a="measureList">Metingen bekijken</button>` : ''}</section>`;
}
function measureSheet() {
  const u = set().unit, t = DB().measures.find((x) => new Date(x.date).toDateString() === new Date().toDateString());
  openSheet('Weekmeting', `<p>Meet op hetzelfde moment van de week, het liefst in de ochtend voor het ontbijt. Buikomvang meet je ter hoogte van je navel.</p><div class="twee"><label class="veld"><span>Gewicht in ${u}</span><input id="mKg" type="text" inputmode="decimal" value="${t?.kg ? kgOut(t.kg, u) : ''}"></label><label class="veld"><span>Buikomvang in cm</span><input id="mWaist" type="text" inputmode="decimal" value="${fmtNum(t?.waist)}"></label></div><p class="fout" id="mErr" role="alert"></p><button class="knop hoofd breed" data-a="measureSave">Meting bewaren</button>`);
}

/* ════ instellingen ════ */
function settingsLayer() {
  return { kind: 'set', html: () => { const s = set(), sw = (k, n, d = '') => `<label class="schakel"><span><b>${n}</b>${d ? `<span class="klein">${d}</span>` : ''}</span><input type="checkbox" role="switch" data-set="${k}"${s[k] ? ' checked' : ''}></label>`, tm = (k, n) => `<label class="veld"><span>${n}</span><input type="text" inputmode="numeric" data-time data-rest="${k}" value="${fmtTime(s.rest[k])}"></label>`; return `<header class="laagkop"><button class="rond" data-a="back" aria-label="Terug">${icon('back')}</button><h1>Instellingen</h1><span></span></header><div class="inhoud">
  <section class="vlak"><h2>Algemeen</h2><div class="twee"><label class="veld"><span>Thema</span><select data-set="theme"><option value="licht"${s.theme === 'licht' ? ' selected' : ''}>Licht</option><option value="donker"${s.theme === 'donker' ? ' selected' : ''}>Donker</option></select></label><label class="veld"><span>Gewicht in</span><select data-set="unit"><option value="kg"${s.unit === 'kg' ? ' selected' : ''}>kg</option><option value="lb"${s.unit === 'lb' ? ' selected' : ''}>lb</option></select></label></div><label class="veld"><span>Trainingen per week</span><select data-set="weekGoal">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option${s.weekGoal === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>${sw('measure', 'Weekmeting', 'Herinnering op het startscherm en grafiek bij Voortgang')}</section>
  <section class="vlak"><h2>Rusttimer</h2><div class="twee">${tm('compound', 'Compound')}${tm('isolation', 'Isolatie')}</div>${tm('warmup', 'Na een warming up set')}<p class="uitleg">Dit zijn de standaardtijden. Per oefening kun je een eigen tijd invullen.</p>${sw('fullTimer', 'Timer meteen schermvullend')}${sw('sound', 'Piep als de rust voorbij is', 'Werkt alleen als de app open is')}</section>
  <section class="vlak"><h2>Je gegevens</h2><p class="uitleg">Alles staat alleen op deze telefoon. Verwijder je de app, dan ben je het kwijt. Bewaar daarom af en toe een backup, bijvoorbeeld in iCloud Drive.${DB().lastBackup ? ` Laatste backup: ${ago(DB().lastBackup)}.` : ''}</p><div class="knoppen"><button class="knop hoofd" data-a="backup">Backup maken</button><button class="knop" data-a="restore">Backup terugzetten</button></div><button class="knop breed" data-a="csv">Workouts exporteren als CSV</button><input type="file" id="file" accept=".json,application/json" hidden></section>
  <section class="vlak tekst"><h2>Zo rekent de app</h2>
  <h3>Uit hoofdstuk 2 van Protocols</h3><ul><li>Eerst 5 minuten full body warming up.</li><li>Warming up sets op 40 procent (8 reps), 65 procent (6 reps) en bij zware sets ook 75 procent (3 reps) van je eerste werkset.</li><li>Compound: 6 tot 10 reps, 3 minuten rust. Isolatie: 8 tot 12 reps, 2 minuten rust.</li><li>Haal je in een werkset de bovenkant, dan gaat het gewicht ongeveer 5 procent omhoog. Zat je er ruim boven, dan tot 10 procent.</li><li>Haal je de bovenkant niet, dan is het doel één rep erbij.</li><li>Ga op elke werkset door tot het netjes niet meer lukt. Een drop set of hulp daarna hooguit 2 of 3 keer per workout.</li><li>Een sessie duurt ongeveer een uur, liever niet langer dan 80 minuten.</li><li>Elke 12 tot 16 weken een week rust.</li></ul>
  <h3>Eigen aanvullingen</h3><ul><li>De spierkaart telt werksets per week. Het boek gaat uit van 4 tot 9 werksets per spiergroep. Een spier die alleen meehelpt telt half. Drukken en zijwaarts heffen tellen voor de voorkant van je schouders, rows en reverse flyes voor de achterkant.</li><li>Je krijgt nooit een doel boven 12 reps, en bij compound nooit boven 10. Haal je die grens, dan gaat het gewicht altijd omhoog, ook als de kleinste stap groot is. Je doel zakt dan mee in reps.</li><li>Je doel rekent op je beste set van de vorige keer. Ging je in set 2 zwaarder, dan begin je de volgende keer meteen op dat gewicht.</li><li>Isolatie krijgt één warming up set.</li><li>Na drie weken pauze herhaal je eerst je laatste niveau.</li><li>Carries gaan per 5 meter omhoog tot 40 meter, daarna komt er gewicht bij. Oefeningen op tijd gaan per 5 of 10 seconden.</li></ul>
  <p class="uitleg">Het boek is algemeen advies. Gewrichtspijn is geen onderdeel van trainen: stop dan met die oefening en kies een andere. Ga bij squats en bankdrukken alleen tot falen met een spotter of veiligheidspinnen.</p></section></div>`; } };
}
function applyTheme() { document.documentElement.dataset.theme = set().theme; $('meta[name=theme-color]').content = set().theme === 'donker' ? '#101114' : '#ffffff'; }

/* ════ slepen en vegen ════ */
function orderSheet() {
  const l = top(), items = l.kind === 'tpl' ? l.d.items : l.w.items;
  const html = () => `<p class="uitleg">Sleep aan de streepjes, of gebruik de pijltjes.</p><ul class="sleep" id="sleep">${items.map((i, n) => `<li data-n="${n}"><span class="greep" aria-hidden="true">${icon('greep')}</span><b>${esc(exOf(i.ex).n)}</b><button class="rond stil" data-a="move" data-n="${n}" data-d="-1" aria-label="Omhoog"${n ? '' : ' disabled'}>${icon('up')}</button><button class="rond stil" data-a="move" data-n="${n}" data-d="1" aria-label="Omlaag"${n < items.length - 1 ? '' : ' disabled'}>${icon('down')}</button></li>`).join('')}</ul><button class="knop hoofd breed" data-a="sheetClose">Klaar</button>`;
  const show = () => openSheet('Volgorde', html(), { items, show, after: bindDrag, onClose: () => { saveW(l); drawLayer(l); } });
  show();
}
function bindDrag(d) {
  const ul = $('#sleep', d); if (!ul) return;
  ul.querySelectorAll('.greep').forEach((g) => g.addEventListener('pointerdown', (e) => {
    e.preventDefault(); g.setPointerCapture(e.pointerId);
    const li = g.closest('li'), rows = [...ul.children], from = rows.indexOf(li), h = li.offsetHeight + 6, y0 = e.clientY; let to = from; li.classList.add('vast');
    const mv = (ev) => { const dy = ev.clientY - y0; li.style.transform = `translateY(${dy}px)`; to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h))); rows.forEach((r, i) => { if (r !== li) r.style.transform = i > from && i <= to ? `translateY(${-h}px)` : i < from && i >= to ? `translateY(${h}px)` : ''; }); };
    const up = () => { g.removeEventListener('pointermove', mv); const it = sheet.items; it.splice(to, 0, it.splice(from, 1)[0]); sheet.show(); };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up, { once: true }); g.addEventListener('pointercancel', () => sheet.show(), { once: true });
  }));
}
function bindSwipe(root) {
  root.querySelectorAll('.set[data-s]').forEach((r) => {
    if (r._b) return; r._b = 1; const v = r.firstElementChild; let x0, y0, on = false, dx = 0;
    r.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.target.tagName === 'INPUT') return; x0 = e.clientX; y0 = e.clientY; on = false; dx = 0; });
    r.addEventListener('pointermove', (e) => { if (x0 == null) return; dx = e.clientX - x0; if (!on && dx < -12 && Math.abs(dx) > 2 * Math.abs(e.clientY - y0)) { on = true; r.setPointerCapture(e.pointerId); r.classList.add('veegt'); } if (on) v.style.transform = `translateX(${Math.min(0, dx)}px)`; });
    const end = (e) => { if (on && e.type === 'pointerup' && dx < -r.offsetWidth * 0.35) { swiped = Date.now(); delSet(+r.dataset.i, +r.dataset.s); } else if (on) { swiped = Date.now(); v.style.transform = ''; r.classList.remove('veegt'); } x0 = null; on = false; };
    r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end);
  });
}
let swiped = 0;
function delSet(n, i) { const l = editor(); l.w.items[n].sets.splice(i, 1); touch(l.w.items[n]); saveW(l); redrawItem(l, n); }

/* ════ acties ════ */
function restSheet(id) {
  const c = cfgOf(id), row = (k, n, v) => `<div class="veld"><label for="r_${k}">${n}</label><div class="stap breedstap"><button data-a="restStep" data-k="${k}" data-d="-15" aria-label="15 seconden minder">${icon('min')}</button><input id="r_${k}" type="text" inputmode="numeric" data-time value="${fmtTime(v)}"><button data-a="restStep" data-k="${k}" data-d="15" aria-label="15 seconden meer">${icon('plus')}</button></div></div>`;
  openSheet('Rusttijd', `<p>${esc(exOf(id).n)}. Typ bijvoorbeeld 230 voor 2:30.</p>${row('rest', 'Na een werkset', c.rest)}${c.type === 'wr' ? row('restW', 'Na een warming up set', c.restW) : ''}<button class="knop hoofd breed" data-a="restSave" data-ex="${id}">Bewaren</button>`);
}
function noteSheet(id) { openSheet('Notitie', `<p>${esc(exOf(id).n)}. Deze notitie zie je elke keer dat je de oefening doet.</p><textarea id="nText" rows="3" placeholder="Bijvoorbeeld stoel op stand 4" aria-label="Notitie">${esc(ov(id).note)}</textarea><button class="knop hoofd breed" data-a="noteSave" data-ex="${id}">Bewaren</button>`); }
const draft = (w) => { const d = structuredClone(w); d.items.forEach((i) => i.sets.forEach((s) => { s.done = true; })); return d; };
const nameTpl = (n) => { const all = DB().templates.map((t) => t.name); let x = n, i = 2; while (all.includes(x)) x = `${n} ${i++}`; return x; };
function rebuildWarm(it) {
  if (it.sets.some((s) => s.t === 'w' && s.done)) return;
  const work = it.sets.filter((s) => s.t !== 'w'), c = { ...cfgOf(it.ex), type: it.type }, g = goalFor(it.ex, nWork(it));
  it.sets = [...Array.from({ length: L.warmupCount(c, g.sets[0]?.reps) }, () => ({ t: 'w' })), ...work];
}

const A = {
  tab: (d) => { tab = d.t; if (tab === 'ex') { filt.n = 60; filt.hidden = false; } drawTab(); window.scrollTo(0, 0); },
  back: pop, sheetClose: closeSheet, askYes: () => { const f = sheet.yes; closeSheetQuiet(); f(); },
  settings: () => push(settingsLayer()), dismiss: (d) => { DB().dismissed[d.k] = Date.now(); S.save(); drawTab(); },
  startEmpty: () => startWorkout(new Date().getHours() < 12 ? 'Ochtendtraining' : new Date().getHours() < 18 ? 'Middagtraining' : 'Avondtraining'),
  // templates
  tplNew: () => push(tplLayer({ id: uid(), name: '', items: [] }, true)), tplOpen: (d) => tplSheet(d.id),
  tplStart: (d) => { const t = DB().templates.find((x) => x.id === d.id); if (S.active) { closeSheetQuiet(); toast('Rond eerst je lopende workout af'); return; } startWorkout(t.name, t.items, t.id, t.note || ''); },
  tplEdit: (d) => { closeSheetQuiet(); push(tplLayer(DB().templates.find((x) => x.id === d.id), false)); },
  tplCopy: (d) => { const t = structuredClone(DB().templates.find((x) => x.id === d.id)); t.id = uid(); delete t.rot; t.name = nameTpl(t.name); DB().templates.push(t); S.save(); closeSheetQuiet(); drawTab(); },
  tplDel: (d) => ask('Template verwijderen?', 'Je workouts in de geschiedenis blijven gewoon staan.', 'Verwijderen', () => { DB().templates = DB().templates.filter((x) => x.id !== d.id); S.save(); drawTab(); }),
  tplAdd: () => { const l = top(); push(pickLayer('Oefeningen', (ids) => l.d.items.push(...ids.map((ex) => ({ ex, n: 2 }))))); },
  tplN: (d) => { const i = top().d.items[d.i]; i.n = Math.max(1, Math.min(10, i.n + +d.d)); redraw(); }, tplItemDel: (d) => { top().d.items.splice(d.i, 1); redraw(); },
  tplSave: () => { const l = top(); if (!l.d.items.length) return toast('Voeg eerst een oefening toe'); l.d.name = l.d.name.trim() || nameTpl('Template'); const i = DB().templates.findIndex((t) => t.id === l.d.id); if (i >= 0) DB().templates[i] = l.d; else DB().templates.push(l.d); S.save(); pop(); toast('Template bewaard'); },
  order: orderSheet, move: (d) => { const it = sheet.items, n = +d.n; it.splice(n + +d.d, 0, it.splice(n, 1)[0]); sheet.show(); },
  // workout
  openActive, minimize: pop, finish: finishSheet, finishCheck, finishYes: finish,
  oddFix: (d) => { const l = editor(), it = l.w.items[d.i]; closeSheetQuiet(); touch(it); it.folded = false; redrawItem(l, +d.i); const x = l.el.querySelector(`.set[data-i="${d.i}"][data-s="${d.s}"] [data-f="${d.veld}"]`); x.scrollIntoView({ block: 'center' }); x.focus({ preventScroll: true }); x.select(); },
  cancelW: () => ask('Workout weggooien?', 'Alles wat je in deze workout hebt ingevuld gaat weg. Dit kun je niet terugdraaien.', 'Weggooien', discard),
  itemAdd: () => { const l = editor(); push(pickLayer('Oefeningen', (ids) => { l.w.items.push(...ids.map((id) => (l.mode === 'live' ? newItem(id) : { ex: id, type: cfgOf(id).type, sets: [{ t: 'n', done: true }, { t: 'n', done: true }] }))); saveW(l); })); },
  unfold: (d) => { const l = editor(), it = l.w.items[d.i]; touch(it); it.folded = false; S.saveActive(); redrawItem(l, +d.i); },
  watchStart: (d) => startWatch(+d.i), watchStop: () => stopWatch(true), watchCancel: () => stopWatch(false),
  setAdd: (d) => { const l = editor(); touch(l.w.items[d.i]); l.w.items[d.i].sets.push({ t: 'n', ...(l.mode === 'past' ? { done: true } : {}) }); saveW(l); redrawItem(l, +d.i); },
  setDel: (d) => { closeSheetQuiet(); delSet(+d.i, +d.s); }, tick: (d, el) => tickSet(+d.i, +d.s, el),
  setMenu: (d) => { const s = editor().w.items[d.i].sets[d.s], I = { w: 'Telt niet mee in je doelen en records', n: 'Een gewone zware set', f: 'Doorgegaan nadat het netjes niet meer lukte', d: 'Direct door met minder gewicht, zonder rust' }; openSheet('Soort set', `<ul class="lijst">${['n', 'w', 'f', 'd'].map((t) => `<li><button class="rij t-${t}${s.t === t ? ' gekozen' : ''}" data-a="setType" data-i="${d.i}" data-s="${d.s}" data-t="${t}" aria-pressed="${s.t === t}"><span class="schijf">${{ n: '1', w: 'W', f: 'F', d: 'D' }[t]}</span><span class="rij-tekst"><b>${TNAME[t]}</b><span class="klein">${I[t]}</span></span></button></li>`).join('')}</ul><button class="tekstknop rood" data-a="setDel" data-i="${d.i}" data-s="${d.s}">Set verwijderen</button>`); },
  setType: (d) => { const l = editor(); l.w.items[d.i].sets[d.s].t = d.t; touch(l.w.items[d.i]); saveW(l); closeSheetQuiet(); redrawItem(l, +d.i); if ('fd'.includes(d.t) && l.w.items.flatMap((i) => i.sets).filter((s) => s.t === 'f' || s.t === 'd').length === 4) toast('Dit is de vierde set voorbij falen. Het boek houdt het op 2 of 3 per workout.'); },
  itemMenu: (d) => { const l = editor(), it = l.w.items[d.i]; openSheet(esc(exOf(it.ex).n), `<ul class="menu"><li><button data-a="exNote" data-ex="${it.ex}">Vaste notitie</button></li>${l.mode === 'live' ? `<li><button data-a="rest" data-ex="${it.ex}">Rusttijd</button></li>` : ''}<li><button data-a="exOpen" data-id="${it.ex}" data-t="ins">Doel, stapgrootte en warming up</button></li><li><button data-a="exOpen" data-id="${it.ex}" data-t="his">Eerdere sessies</button></li>${l.w.items.length > 1 ? '<li><button data-a="orderM">Volgorde aanpassen</button></li>' : ''}<li><button class="rood" data-a="itemDel" data-i="${d.i}">Oefening verwijderen</button></li></ul>`); },
  orderM: () => { closeSheetQuiet(); orderSheet(); },
  itemDel: (d) => { const l = editor(), go = () => { l.w.items.splice(d.i, 1); saveW(l); closeSheetQuiet(); drawLayer(l); }; if (l.w.items[d.i].sets.some((s) => s.done)) ask('Oefening verwijderen?', 'De sets die je hier hebt gedaan gaan ook weg.', 'Verwijderen', go); else go(); },
  warmPick: (d) => { const w = S.active.warm; w.what = w.what === d.w ? null : d.w; S.saveActive(); drawLayer(top()); },
  warmToggle: () => { unlockAudio(); const w = S.active.warm; if (w.state === 'loopt') { w.left = Math.max(1, (w.ends - Date.now()) / 1000); w.state = 'open'; } else { w.ends = Date.now() + (w.left ?? 300) * 1000; w.state = 'loopt'; } S.saveActive(); drawLayer(top()); },
  warmDone: () => { S.active.warm.state = 'klaar'; S.saveActive(); drawLayer(top()); }, warmSkip: () => { S.active.warm.state = 'weg'; S.saveActive(); drawLayer(top()); },
  // rust
  rest: (d) => restSheet(d.ex), restStep: (d) => { const i = $(`#r_${d.k}`); i.value = fmtTime(Math.max(0, Math.min(1800, (L.parseTime(i.value) || 0) + +d.d))); },
  restSave: (d) => { const p = {}; for (const k of ['rest', 'restW']) { const i = $(`#r_${k}`); if (i) p[k] = L.parseTime(i.value) ?? 0; } setOv(d.ex, p); closeSheetQuiet(); redraw(); toast('Rusttijd bewaard'); },
  'rest-15': () => shiftRest(-15), 'rest+15': () => shiftRest(15), restSkip: () => endRest(false), timerOpen: openTimer, timerClose: () => { $('#timer').hidden = true; },
  exNote: (d) => noteSheet(d.ex), noteSave: (d) => { setOv(d.ex, { note: $('#nText').value.trim() }); closeSheetQuiet(); redraw(); },
  // na afloop
  sumUpdate: () => { const l = top(), t = DB().templates.find((x) => x.id === l.tpl.id); if (t) t.items = l.planned; S.save(); pop(); toast('Template bijgewerkt'); }, sumKeep: pop,
  sumSave: () => { const l = top(), id = uid(); DB().templates.push({ id, name: nameTpl(l.w.name), items: l.planned }); const w = DB().workouts.find((x) => x.id === l.w.id); if (w) w.tpl = id; S.save(); pop(); toast('Bewaard als template'); },
  // geschiedenis
  histView: (d) => { set().histView = d.v; calM = null; S.save(); drawTab(); },
  calGo: (d) => { const to = month1(calM || Date.now(), +d.n); calM = +to >= +month1(Date.now()) ? null : to; drawTab(); },
  calDay: (d) => { const l = onDay(d.d); if (l.length === 1) return A.wOpen({ id: l[0].id }); if (l.length) openSheet(dateLong(l[0].start), `<ul class="menu">${l.map((w) => `<li><button data-a="wOpen" data-id="${w.id}">${esc(w.name)}, ${new Date(w.start).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}</button></li>`).join('')}</ul>`); },
  histMore: () => { histN += 30; drawTab(); }, wOpen: (d) => { closeSheetQuiet(); push(workoutLayer(d.id)); },
  pastNew: () => { const d = new Date(); d.setHours(d.getHours() - 1, 0, 0, 0); push(editLayer({ id: uid(), name: 'Workout', start: +d, end: +d + 36e5, note: '', items: [] }, 'past')); },
  pastEdit: (d) => push(editLayer(draft(DB().workouts.find((x) => x.id === d.id)), 'past')),
  pastSave: () => {
    const w = top().w, dt = new Date(`${$('#pDate').value}T${$('#pTime').value || '12:00'}`), dur = L.parseNum($('#pDur').value) || 1;
    if (isNaN(dt)) return toast('Vul een datum in'); if (+dt > Date.now()) return toast('Deze datum ligt in de toekomst');
    w.items.forEach((i) => { i.sets = i.sets.filter((s) => L.REQUIRED[i.type].every((f) => s[f] != null)); i.sets.forEach((s) => { s.done = true; }); });
    const notes = new Map(w.items.map((i) => [i.ex, i.note])), items = w.items.filter((i) => i.sets.length).map((i) => ({ ex: i.ex, type: i.type, sets: i.sets.map(({ done, ...s }) => s), ...(notes.get(i.ex) ? { note: notes.get(i.ex) } : {}) }));
    if (!items.length) { toast('Vul minstens één set in'); return redraw(); }
    S.putWorkout({ ...w, name: w.name.trim() || 'Workout', start: +dt, end: +dt + dur * 6e4, items }); pop(); toast('Workout bewaard');
  },
  wToTpl: (d) => { const w = DB().workouts.find((x) => x.id === d.id); DB().templates.push({ id: uid(), name: nameTpl(w.name), items: asTpl(w.items) }); S.save(); toast('Bewaard als template'); },
  wDel: (d) => ask('Workout verwijderen?', 'Deze workout telt dan ook niet meer mee in je doelen en records.', 'Verwijderen', () => { DB().workouts = DB().workouts.filter((x) => x.id !== d.id); S.save(); pop(); }),
  // oefeningen
  exOpen: (d) => { closeSheetQuiet(); const l = exLayer(d.id); if (d.t) l.t = d.t; push(l); }, exTab: (d) => { top().t = d.t; redraw(); }, metric: (d) => { top().m = d.m; redraw(); },
  exMore: () => { filt.n += 120; refreshList(); }, showHidden: () => { filt.hidden = !filt.hidden; drawTab(); },
  pin: (d) => { const p = DB().pinned, i = p.indexOf(d.id); i >= 0 ? p.splice(i, 1) : p.push(d.id); S.save(); redraw(); },
  hide: (d) => { setOv(d.id, { hidden: ov(d.id).hidden ? null : true }); redraw(); toast(ov(d.id).hidden ? 'Verborgen in je lijst' : 'Staat weer in je lijst'); },
  mergeEx: (d) => push(pickLayer('Verplaatsen naar', ([to]) => { const a = exOf(d.id), b = exOf(to); if (to === d.id) return; if (cfgOf(d.id).type !== cfgOf(to).type) return toast('Dat kan alleen met een oefening waar je hetzelfde invult'); ask('Sessies verplaatsen?', `Alle sessies van ${a.n} komen bij ${b.n} te staan. Ook in je templates. Dit kun je niet terugdraaien.`, 'Verplaatsen', () => { S.mergeExercise(d.id, to); if (S.active) { S.active.items.forEach((i) => { if (i.ex === d.id) i.ex = to; }); S.saveActive(); } redraw(); toast('Sessies verplaatst'); }); }, true)),
  pick: (d) => { const l = top(); if (l.single) { pop(); l.onDone([d.id]); return; } const i = l.pick.indexOf(d.id); i >= 0 ? l.pick.splice(i, 1) : l.pick.push(d.id); refreshList(); const b = $('[data-a=pickDone]', l.el); b.disabled = !l.pick.length; b.textContent = `Toevoegen${l.pick.length ? ` (${l.pick.length})` : ''}`; },
  pickDone: () => { const l = top(); l.onDone(l.pick); pop(); },
  // spierkaart
  mapGo: (d) => { mapW = +d.n; drawTab(); }, mapTap: (d, b, e) => { const m = muscleAt(e.clientX, e.clientY); mapM = m === mapM ? null : m; drawTab(); },
  // metingen
  measure: measureSheet,
  measureSave: () => { const kg = L.fromUnit(L.parseNum($('#mKg').value), set().unit), waist = L.parseNum($('#mWaist').value), bad = kg != null && (kg < 30 || kg > 300) || waist != null && (waist < 40 || waist > 200); if (kg == null && waist == null || bad) { $('#mErr').textContent = bad ? 'Dit getal kan niet kloppen. Controleer het even.' : 'Vul minstens één getal in.'; return; } const t = new Date().toDateString(); DB().measures = [{ date: Date.now(), kg, waist }, ...DB().measures.filter((x) => new Date(x.date).toDateString() !== t)]; S.save(); closeSheetQuiet(); drawTab(); toast('Meting bewaard'); },
  measureList: () => openSheet('Metingen', `<ul class="opsom">${DB().measures.map((m) => `<li class="metrij"><span><b>${dateShort(m.date)}</b><span>${[m.kg != null ? `${kgOut(m.kg, set().unit)} ${set().unit}` : '', m.waist != null ? `${fmtNum(m.waist)} cm` : ''].filter(Boolean).join(', ')}</span></span><button class="tekstknop rood" data-a="measureDel" data-d="${m.date}">Verwijderen</button></li>`).join('')}</ul>`),
  measureDel: (d) => { DB().measures = DB().measures.filter((m) => m.date !== +d.d); S.save(); DB().measures.length ? A.measureList() : closeSheetQuiet(); drawTab(); },
  // gegevens
  csv: async () => { if (!DB().workouts.length) return toast('Je hebt nog geen workouts'); await shareFile(`overload_${stamp()}.csv`, L.toCSV(DB().workouts, (id) => exOf(id).n), 'text/csv'); },
  backup: async () => { const at = Date.now(); if (await shareFile(`overload_backup_${stamp()}.json`, JSON.stringify({ app: 'overload', ...DB(), lastBackup: at }), 'application/json')) { DB().lastBackup = at; S.save(); redraw(); } },
  restore: () => $('#file').click(),
  update: () => { waiting?.postMessage('nu'); },
};
const stamp = () => { const d = new Date(); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`; };

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || Date.now() - swiped < 60) return;
  A[b.dataset.a]?.(b.dataset, b, e);
});
document.addEventListener('input', (e) => {
  const x = e.target, d = x.dataset;
  if (d.time !== undefined) { x.value = L.maskTime(x.value); x.setSelectionRange?.(x.value.length, x.value.length); }
  if (d.f) { const r = x.closest('.set'), l = editor(), it = l.w.items[+r.dataset.i], s = it.sets[+r.dataset.s], v = parse(d.f, x.value, { ...cfgOf(it.ex), type: it.type }); if (v == null) delete s[d.f]; else s[d.f] = v; touch(it); saveW(l); if (d.f === 'kg') refreshHints(l, +r.dataset.i); return; }
  if (x.id === 'q') { filt.q = x.value; filt.n = 60; refreshList(); }
  if (x.id === 'tplName') top().d.name = x.value;
  if (x.id === 'wName') { const l = editor(); l.w.name = x.value; saveW(l); }
  if (x.id === 'wNote') { const l = editor(); l.w.note = x.value; saveW(l); }
});
document.addEventListener('change', async (e) => {
  const x = e.target, d = x.dataset;
  if (d.f) { const r = x.closest('.set'), l = editor(), it = l.w.items[+r.dataset.i], s = it.sets[+r.dataset.s]; x.value = val(d.f, s[d.f], { ...cfgOf(it.ex), type: it.type }); if (s.done && l.mode === 'live') { if (L.REQUIRED[it.type].some((f) => s[f] == null || (f !== 'kg' && s[f] <= 0))) { s.done = false; saveW(l); } const n = +r.dataset.i; setTimeout(() => { if (!document.activeElement?.closest?.(`.oef[data-i="${n}"]`)) redrawItem(l, n); }, 0); } return; }
  if (x.id === 'fm') { filt.m = x.value; filt.n = 60; refreshList(); }
  if (x.id === 'fe') { filt.e = x.value; filt.n = 60; refreshList(); }
  if (d.set) { set()[d.set] = x.type === 'checkbox' ? x.checked : d.set === 'weekGoal' ? +x.value : x.value; S.save(); applyTheme(); if (d.set === 'unit') redraw(); }
  if (d.rest) { const v = L.parseTime(x.value); if (v != null) set().rest[d.rest] = v; S.save(); x.value = fmtTime(set().rest[d.rest]); }
  if (d.o) {
    const id = x.closest('[data-ex]').dataset.ex, k = d.o; let v = x.value;
    if (k === 'rest' || k === 'restW') v = L.parseTime(v); else if (k === 'lo' || k === 'hi' || k === 'step') { v = L.parseNum(v); if (!v || v <= 0) v = null; else if (k !== 'step') v = Math.round(v); } else if (k === 'note') v = v.trim(); else if (k === 'warm' && v === 'auto') v = null; else if (k === 'type' && v === exOf(id).t) v = null;
    setOv(id, { [k]: v, ...(k === 'type' ? { lo: null, hi: null, step: null } : k === 'unit' ? { step: null } : {}) });
    if (S.active && (k === 'type' || k === 'warm')) { S.active.items.filter((i) => i.ex === id && !i.sets.some((s) => s.done)).forEach((i) => { i.type = cfgOf(id).type; rebuildWarm(i); }); S.saveActive(); }
    if (k !== 'note') redraw();
  }
  if (x.id === 'file' && x.files[0]) {
    let data = null; try { data = JSON.parse(await x.files[0].text()); } catch { /* geen geldig bestand */ } x.value = '';
    if (!data || data.app !== 'overload') return toast('Dit is geen backup van deze app');
    ask('Backup terugzetten?', `De backup heeft ${plural((data.workouts || []).length, 'workout', 'workouts')}. Alles wat nu in de app staat wordt vervangen.`, 'Vervangen', () => { if (S.restore(data)) { applyTheme(); layers.length = 0; drawLayers(); drawTab(); toast('Backup teruggezet'); } else toast('Deze backup is beschadigd. Er is niets veranderd.'); });
  }
});
document.addEventListener('focusin', (e) => { if (e.target.matches('.set input, .stap input, [data-time]')) setTimeout(() => e.target.select?.(), 0); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); if (e.key === 'Escape' && !sheet && !$('#timer').hidden) $('#timer').hidden = true; });

/* ════ tabs ════ */
function drawTab() {
  main.innerHTML = { train: pageTrain, hist: pageHistory, ex: pageEx, prog: pageProgress }[tab](); bindCharts(main);
  document.querySelectorAll('#tabs [data-t]').forEach((b) => b.setAttribute('aria-current', b.dataset.t === tab ? 'page' : 'false'));
  chrome();
}

/* ════ offline en updates ════ */
let waiting = null;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const had = !!navigator.serviceWorker.controller; let re = false;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const show = (w) => { waiting = w; $('#update').hidden = false; };
    if (reg.waiting && had) show(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); }); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re) { re = true; location.reload(); } });
}

applyTheme();
if (S.active) {
  // Na het weggooien door iOS meteen terug naar waar je was, zonder eerst het startscherm te tekenen
  const l = editLayer(S.active, 'live'); layers.push(l); drawLayers(); keepAwake(true);
  try { l.el.scrollTop = +localStorage.getItem('overload.scroll') || 0; } catch { /* geen opslag */ }
  if (S.active.watch) openWatch();
  setTimeout(drawTab, 60);
} else drawTab();
const keepScroll = () => { const l = layers.find((x) => x.kind === 'live'); if (l) try { localStorage.setItem('overload.scroll', Math.round(l.el.scrollTop)); } catch { /* geen opslag */ } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepScroll(); });
addEventListener('pagehide', keepScroll);
