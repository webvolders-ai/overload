// Rekenregels van de app. Geen schermcode, zodat alles los te testen is.
// Gewicht staat altijd in kg opgeslagen, tijd in seconden, afstand in meters.

export const LB = 0.45359237;
export const DAY = 864e5;

// Welke velden vul je per type in
export const TYPES = {
  wr: { label: 'Gewicht en reps', fields: ['kg', 'reps'] },
  bw: { label: 'Lichaamsgewicht en reps', fields: ['kg', 'reps'] },
  as: { label: 'Met hulpgewicht en reps', fields: ['kg', 'reps'] },
  rp: { label: 'Alleen reps', fields: ['reps'] },
  tm: { label: 'Tijd', fields: ['sec'] },
  wt: { label: 'Gewicht en tijd', fields: ['kg', 'sec'] },
  wd: { label: 'Gewicht en afstand', fields: ['kg', 'm', 'sec'] },
  cd: { label: 'Afstand en tijd', fields: ['m', 'sec'] },
};
// Zonder deze velden is een set niet compleet
export const REQUIRED = { wr: ['kg', 'reps'], bw: ['reps'], as: ['reps'], rp: ['reps'], tm: ['sec'], wt: ['sec'], wd: ['kg', 'm'], cd: ['sec'] };

const STEPS = { Barbell: 2.5, 'EZ bar': 2.5, 'Smith machine': 2.5, Dumbbell: 2, Kabel: 2.5, Machine: 5, Kettlebell: 4 };
const STEPS_LB = { Barbell: 5, 'EZ bar': 5, 'Smith machine': 5, Dumbbell: 5, Kabel: 5, Machine: 10, Kettlebell: 10 };

// Standaardwaarden per oefening. ov = wat de gebruiker zelf heeft ingesteld.
export function config(ex, ov = {}, settings = {}) {
  const type = ov.type || ex.t;
  const unit = ov.unit || settings.unit || 'kg';
  const c = !!ex.c;
  let lo = c ? 6 : 8, hi = c ? 10 : 15;
  if (ex.m === 'Onderarmen' && !c) { lo = 12; hi = 30; }
  if (type === 'tm' || type === 'wt') { lo = 30; hi = 60; }
  if (type === 'wd') { lo = 20; hi = 40; }
  const step = (unit === 'lb' ? STEPS_LB : STEPS)[ex.e] || (unit === 'lb' ? 5 : 2.5);
  const r = settings.rest || {};
  const d = {
    type, unit, lo, hi, step, compound: c,
    rest: c ? r.compound ?? 180 : r.isolation ?? 120,
    restW: r.warmup ?? 90,
    warm: 'auto', cap: !!ex.cap,
  };
  if (ex.cap) d.rest = 60;
  for (const k of ['lo', 'hi', 'step', 'rest', 'restW', 'warm']) if (ov[k] != null) d[k] = ov[k];
  if (d.hi < d.lo) d.hi = d.lo;
  return d;
}

export const toUnit = (kg, unit) => (kg == null ? null : unit === 'lb' ? kg / LB : kg);
export const fromUnit = (v, unit) => (v == null ? null : unit === 'lb' ? v * LB : v);
const r2 = (x) => Math.round(x * 100) / 100;
const roundTo = (x, step) => r2(Math.round(x / step) * step);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : 0);
export const isWork = (s) => s.t === 'n' || s.t === 'f';
export const workSets = (item) => item.sets.filter((s) => isWork(s) && s.done !== false);

// Eén getal per set om sessies met elkaar te vergelijken
export function score(type, s) {
  if (type === 'wr') return e1rm(s.kg, s.reps) || s.reps || 0;
  if (type === 'bw') return (s.reps || 0) + (s.kg || 0) * 1.5;
  if (type === 'as') return (s.reps || 0) - (s.kg || 0) * 1.5;
  if (type === 'rp') return s.reps || 0;
  if (type === 'tm') return s.sec || 0;
  if (type === 'wt') return (s.sec || 0) + (s.kg || 0) * 10;
  if (type === 'wd') return (s.kg || 0) * 10 + (s.m || 0);
  return s.sec || 0;
}
export const best = (type, sets) => sets.reduce((m, s) => (!m || score(type, s) > score(type, m) ? s : m), null);
export function volume(type, sets) {
  if (type !== 'wr' && type !== 'bw') return 0;
  return sets.reduce((a, s) => a + (s.t === 'w' ? 0 : (s.kg || 0) * (s.reps || 0)), 0);
}

/* Progressive overload.
   history: eerdere sessies van deze oefening, nieuwste eerst: [{date, sets}]
   Geeft per werkset een doel terug, plus waarom.
   kind: nieuw | reps | gewicht | herhaal | cardio */
export function plan(cfg, history, nSets, now = Date.now()) {
  const hist = history.map((h) => ({ date: h.date, sets: h.sets.filter(isWork) })).filter((h) => h.sets.length);
  const n = Math.max(1, nSets);
  if (!hist.length) return { kind: 'nieuw', sets: Array.from({ length: n }, () => ({})), stall: false };
  // Uitgangspunt is je beste set. Ging je in set 2 zwaarder, dan was set 1 te licht en telt set 2.
  const last = hist[0].sets, first = cfg.type === 'cd' ? last[0] : best(cfg.type, last), firstAt = last.indexOf(first);
  const at = (i) => last[i] || last[last.length - 1];
  const make = (f) => Array.from({ length: n }, (_, i) => f(at(i), i));
  const stall = stalled(cfg.type, hist);
  const copy = (s) => { const o = {}; for (const k of TYPES[cfg.type].fields) if (s[k] != null) o[k] = s[k]; return o; };

  if (cfg.type === 'cd') return { kind: 'cardio', sets: make(copy), stall: false };
  // Na drie weken of langer pauze eerst terug naar je oude niveau
  if (now - hist[0].date > 21 * DAY) return { kind: 'herhaal', sets: make(copy), stall: false, days: Math.floor((now - hist[0].date) / DAY) };

  const { lo, hi, step, unit } = cfg;
  const U = (kg) => toUnit(kg || 0, unit), K = (v) => fromUnit(r2(v), unit);

  if (cfg.type === 'wr') {
    const w = U(first.kg), reps = first.reps || 0;
    const far = reps >= hi + 3;
    // ongeveer 5 procent erbij, 10 procent als je ruim boven je doel zat, altijd minstens één stap
    const inc = Math.max(step, far ? r2(Math.floor((w * 0.1) / step + 1e-9) * step) : roundTo(w * 0.05, step));
    const bigStep = w > 0 && inc / w > 0.101;
    if (w > 0 && reps >= hi && (!bigStep || far)) {
      const nw = r2(w + inc);
      const pred = Math.floor(30 * (e1rm(w, reps) / nw - 1) + 1e-9);
      return { kind: 'gewicht', add: inc, stall, sets: make((_, i) => ({ kg: K(nw), reps: clamp(pred - i, lo, hi) })) };
    }
    return { kind: 'reps', stall, bigStep: bigStep && reps >= hi, sets: make((s, i) => (i < firstAt && (s.kg || 0) < (first.kg || 0) ? { kg: first.kg, reps: reps + 1 } : { kg: s.kg, reps: (s.reps || 0) + 1 })) };
  }
  if (cfg.type === 'bw') {
    if ((first.reps || 0) >= hi) { const nw = K(U(first.kg) + step); return { kind: 'gewicht', add: step, stall, sets: make((_, i) => ({ kg: nw, reps: Math.max(lo, hi - 2 - i) })) }; }
    return { kind: 'reps', stall, sets: make((s) => ({ ...(s.kg ? { kg: s.kg } : {}), reps: (s.reps || 0) + 1 })) };
  }
  if (cfg.type === 'as') {
    if ((first.reps || 0) >= hi && first.kg > 0) { const nw = K(Math.max(0, U(first.kg) - step)); return { kind: 'gewicht', add: r2(U(nw) - U(first.kg)), stall, sets: make((_, i) => ({ kg: nw, reps: Math.max(lo, hi - 2 - i) })) }; }
    return { kind: 'reps', stall, sets: make((s) => ({ kg: s.kg || 0, reps: (s.reps || 0) + 1 })) };
  }
  if (cfg.type === 'rp') return { kind: 'reps', stall, sets: make((s) => ({ reps: (s.reps || 0) + 1 })) };
  const plusSec = (x) => x + (x < 60 ? 5 : 10);
  if (cfg.type === 'tm') return { kind: 'tijd', stall, sets: make((s) => ({ sec: plusSec(s.sec || 0) })) };
  if (cfg.type === 'wt' && cfg.cap) return { kind: (first.sec || 0) >= hi ? 'max' : 'tijd', stall: false, sets: make((s) => ({ ...(s.kg ? { kg: s.kg } : {}), sec: Math.min(hi, plusSec(s.sec || 0)) })) };
  if (cfg.type === 'wt') {
    if ((first.sec || 0) >= hi) { const nw = K(U(first.kg) + step); return { kind: 'gewicht', add: step, stall, sets: make(() => ({ kg: nw, sec: lo })) }; }
    return { kind: 'tijd', stall, sets: make((s) => ({ ...(s.kg ? { kg: s.kg } : {}), sec: plusSec(s.sec || 0) })) };
  }
  // wd: farmers walk en andere carries
  if ((first.m || 0) >= hi) { const nw = K(U(first.kg) + step); return { kind: 'gewicht', add: step, stall, sets: make(() => ({ kg: nw, m: lo })) }; }
  return { kind: 'afstand', stall, sets: make((s) => ({ kg: s.kg || 0, m: (s.m || 0) + 5 })) };
}

// Twee sessies op rij niet beter dan de sessie daarvoor
export function stalled(type, hist) {
  if (hist.length < 3 || type === 'cd') return false;
  const b = hist.slice(0, 3).map((h) => best(type, h.sets));
  const s = b.map((x) => score(type, x));
  if (type === 'wr' && (b[0].kg > b[2].kg || b[1].kg > b[2].kg)) return false;
  return s[0] <= s[2] && s[1] <= s[2];
}

/* Warming up sets volgens hoofdstuk 2 van Protocols.
   Percentages gelden voor het gewicht van je eerste werkset, niet voor je 1RM.
   40% x 6 tot 10, 65% x 4 tot 8 en bij zware sets (7 reps of minder) nog 75% x 2 tot 4. */
export function warmupCount(cfg, targetReps) {
  if (cfg.type !== 'wr' || cfg.warm === 'uit') return 0;
  if (cfg.warm !== 'auto') return clamp(+cfg.warm, 0, 3);
  if (!cfg.compound) return 1;
  return targetReps && targetReps <= 7 ? 3 : 2;
}
const WARM = [{ p: 0.4, reps: 8 }, { p: 0.65, reps: 6 }, { p: 0.75, reps: 3 }];
export function warmupSet(cfg, ex, workKg, i) {
  const w = WARM[Math.min(i, 2)];
  if (!workKg) return { reps: w.reps, pct: w.p };
  const u = toUnit(workKg, cfg.unit);
  const min = ex.e === 'Barbell' ? (cfg.unit === 'lb' ? 45 : 20) : cfg.step;
  let kg = Math.max(min, roundTo(u * w.p, cfg.step));
  if (kg >= u) kg = u;
  return { kg: fromUnit(kg, cfg.unit), reps: w.reps, pct: w.p };
}

// Waardes die bijna zeker een typefout zijn. prevKg = zwaarste gewicht dat je eerder op deze oefening deed.
export function odd(type, s, prevKg = 0, others = []) {
  if (s.reps > 100) return 'reps';
  if (s.kg != null && type !== 'as') {
    if (s.kg > 500) return 'kg';
    if (prevKg >= 5 && s.kg > prevKg * 2 && s.kg - prevKg > 10) return 'kg';
    const o = others.map((x) => x.kg).filter((x) => x > 0).sort((a, b) => a - b), mid = o[Math.floor(o.length / 2)];
    if (mid >= 5 && s.kg > mid * 3 && s.kg - mid > 10) return 'kg';
  }
  if (type === 'as' && s.kg > 200) return 'kg';
  if ((type === 'tm' || type === 'wt') && s.sec > 1800) return 'sec';
  if (type === 'wd' && s.m > 500) return 'm';
  if (type === 'cd') {
    if (s.sec > 6 * 3600) return 'sec';
    if (s.m > 200000) return 'm';
    if (s.m > 0 && s.sec > 0 && s.m / s.sec > 20) return 'm';
  }
  return null;
}

// Maandag 00:00 van de week waarin t valt
export function weekStart(t) {
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
const addWeeks = (ws, n) => { const d = new Date(ws); d.setDate(d.getDate() + 7 * n); return d.getTime(); };
export function weeks(workouts, n, now = Date.now()) {
  const cur = weekStart(now), out = [];
  for (let i = n - 1; i >= 0; i--) { const a = addWeeks(cur, -i), b = addWeeks(a, 1); out.push({ start: a, count: workouts.filter((w) => w.start >= a && w.start < b).length }); }
  return out;
}
// Aantal weken op rij met minstens één training, huidige week telt mee als er al getraind is
export function weekStreak(workouts, now = Date.now()) {
  const set = new Set(workouts.map((w) => weekStart(w.start)));
  let t = weekStart(now), n = 0;
  if (!set.has(t)) t = addWeeks(t, -1);
  while (set.has(t)) { n++; t = addWeeks(t, -1); }
  return n;
}

/* Records. Loopt van oud naar nieuw en geeft per sessie terug welke records er vielen. */
export function records(type, history) {
  const asc = [...history].sort((a, b) => a.date - b.date);
  const r = { e1: null, kg: null, reps: null, vol: null, sec: null, m: null }, hits = new Map();
  const seen = (k, v, h, s, low) => {
    if (v == null || (v <= 0 && !low)) return;
    if (!r[k] || (low ? v < r[k].v : v > r[k].v + 1e-9)) {
      if (r[k]) { if (!hits.has(h.date)) hits.set(h.date, new Set()); hits.get(h.date).add(k); }
      r[k] = { v, date: h.date, set: s };
    }
  };
  for (const h of asc) {
    const sets = h.sets.filter((s) => s.t !== 'w');
    for (const s of sets) {
      if (type === 'wr') { seen('e1', e1rm(s.kg, s.reps), h, s); seen('kg', s.kg, h, s); }
      if (type === 'bw') { if (s.kg) seen('kg', s.kg, h, s); seen('reps', s.reps, h, s); }
      if (type === 'as') { if (s.reps) seen('kg', s.kg || 0, h, s, true); seen('reps', s.reps, h, s); }
      if (type === 'rp') seen('reps', s.reps, h, s);
      if (type === 'tm' || type === 'wt' || type === 'cd') seen('sec', s.sec, h, s);
      if (type === 'wt' || type === 'wd') seen('kg', s.kg, h, s);
      if (type === 'wd' || type === 'cd') seen('m', s.m, h, s);
    }
    if (type === 'wr') seen('vol', volume(type, sets), h, null);
  }
  return { r, hits };
}

/* Invoer en weergave */
export function parseNum(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return null;
  return parseFloat(s);
}
export const fmtNum = (x, d = 2) => (x == null || isNaN(x) ? '' : String(+(+x).toFixed(d)).replace('.', ','));
// Tijd typ je van rechts naar links: 130 wordt 1:30
export function maskTime(v) {
  const d = String(v).replace(/\D/g, '').replace(/^0+/, '').slice(-6);
  if (!d) return '';
  const p = d.padStart(3, '0');
  const s = p.slice(-2), m = p.slice(-4, -2), h = p.slice(0, -4);
  return h ? `${+h}:${m.padStart(2, '0')}:${s}` : `${+m}:${s}`;
}
export function parseTime(v) {
  if (!v) return null;
  const p = String(v).split(':').map((x) => parseInt(x || '0', 10));
  if (p.some(isNaN)) return null;
  return p.reduce((a, b) => a * 60 + b, 0);
}
export function fmtTime(sec) {
  if (sec == null) return '';
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/* CSV voor Nederlandse Excel: puntkomma als scheiding, komma als decimaal */
export function toCSV(workouts, nameOf) {
  const q = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const T = { n: 'Werkset', w: 'Warming up', f: 'Failure', d: 'Drop set' };
  const p2 = (x) => String(x).padStart(2, '0');
  const rows = [['Datum', 'Tijd', 'Workout', 'Duur (min)', 'Oefening', 'Set', 'Soort', 'Gewicht (kg)', 'Reps', 'Tijd (sec)', 'Afstand (m)', 'Geschatte 1RM (kg)', 'Notitie oefening', 'Notitie workout']];
  for (const w of [...workouts].sort((a, b) => a.start - b.start)) {
    const d = new Date(w.start);
    const base = [`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, `${p2(d.getHours())}:${p2(d.getMinutes())}`, w.name, Math.round((w.end - w.start) / 6e4)];
    for (const it of w.items) it.sets.forEach((s, i) => rows.push([...base, nameOf(it.ex), i + 1, T[s.t], fmtNum(s.kg), s.reps ?? '', s.sec ?? '', fmtNum(s.m), it.type === 'wr' && s.t !== 'w' ? fmtNum(e1rm(s.kg, s.reps) || null, 1) : '', it.note || '', w.note || '']));
  }
  return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}
