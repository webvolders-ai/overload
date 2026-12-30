// Alles staat in de opslag van de app op de telefoon. Er gaat niets naar een server.
import { EXERCISES } from '../data/exercises.js';
import { SEED_TEMPLATES, EXTRA_EXERCISES, TWEAKS, RUG_AB } from '../data/seed.js';

const KEY = 'overload.data', ACTIVE = 'overload.active';
const fresh = () => ({
  v: 1,
  settings: { theme: 'licht', unit: 'kg', sound: true, fullTimer: false, weekGoal: 3, measure: true, histView: 'lijst', rest: { compound: 180, isolation: 120, warmup: 90 } },
  ex: {}, templates: [], workouts: [], measures: [], seeded: [], pinned: [], lastBackup: 0, dismissed: {},
});
function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function merge(d) {
  const f = fresh();
  if (!d || typeof d !== 'object') return f;
  const o = { ...f, ...d };
  o.settings = { ...f.settings, ...(d.settings || {}) };
  o.settings.rest = { ...f.settings.rest, ...((d.settings || {}).rest || {}) };
  for (const k of ['templates', 'workouts', 'measures', 'seeded', 'pinned']) if (!Array.isArray(o[k])) o[k] = [];
  return o;
}

export const EX = [...EXERCISES, ...EXTRA_EXERCISES].map((e) => (TWEAKS[e.id] ? { ...e, ...TWEAKS[e.id] } : e));
export const exMap = new Map(EX.map((e) => [e.id, e]));
export const exOf = (id) => exMap.get(id) || { id, n: 'Onbekende oefening', m: 'Overig', s: [], e: 'Overig', t: 'wr', c: 0 };

export let db = merge(read(KEY));
export let active = read(ACTIVE);
export let saveFailed = false;

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch { saveFailed = true; }
}
export function setActive(a) { active = a; saveActive(); }
export function saveActive() {
  try { active ? localStorage.setItem(ACTIVE, JSON.stringify(active)) : localStorage.removeItem(ACTIVE); saveFailed = false; } catch { saveFailed = true; }
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

for (const { rev, was, ...t } of structuredClone(SEED_TEMPLATES)) {
  const key = rev ? `${t.id}@${rev}` : t.id;
  if (db.seeded.includes(key)) continue;
  const cur = db.templates.find((c) => c.id === t.id);
  if (!cur) db.templates.push(t);
  else if (JSON.stringify(cur.items) === JSON.stringify(was)) { cur.items = t.items; if (t.note) cur.note = t.note; }
  else db.templates.push({ ...t, id: `${t.id}_${rev}`, name: `${t.name} nieuw` });
  db.seeded.push(key); save();
}

// Eenmalig: de rugtemplate wordt Rug A en krijgt een Rug B naast zich
if (!db.seeded.includes(RUG_AB.key)) {
  const { key, rot, from, to, a } = RUG_AB, std = SEED_TEMPLATES.find((t) => t.id === 'rug_1'), c = db.templates.filter((t) => t.id.startsWith('rug_1'));
  let A = c.find((t) => t.id === db.workouts.find((w) => c.some((y) => y.id === w.tpl))?.tpl) || c.find((t) => t.items.some((i) => i.ex === from)) || c[0];
  if (!A) { A = { id: 'rug_1', note: std.note, items: structuredClone(a) }; db.templates.unshift(A); }
  // Nog de standaard template? Dan nemen we over wat er echt gedaan wordt. Een zelf aangepaste blijft zoals hij is.
  if (JSON.stringify(A.items) === JSON.stringify(std.items)) A.items = structuredClone(a);
  const items = structuredClone(A.items.some((i) => i.ex === from) ? A.items : a).map((i) => (i.ex === from ? { ...to } : i));
  A.name = `${rot} A`; A.rot = rot;
  db.templates.splice(db.templates.indexOf(A) + 1, 0, { id: 'rug_b', name: `${rot} B`, rot, ...(A.note ? { note: A.note } : {}), items });
  for (const w of db.workouts) if (/^rug\b/i.test(w.name) && !db.templates.some((t) => t.id === w.tpl)) w.tpl = A.id;
  db.seeded.push(key); save();
}

export const ov = (id) => db.ex[id] || {};
export function setOv(id, patch) {
  const o = { ...ov(id), ...patch };
  for (const k in o) if (o[k] == null || o[k] === '') delete o[k];
  if (Object.keys(o).length) db.ex[id] = o; else delete db.ex[id];
  save();
}
// Eerdere sessies van een oefening, nieuwste eerst
export function historyOf(id, before = Infinity, skip = null) {
  const out = [];
  for (const w of db.workouts) {
    if (w.start >= before || w.id === skip) continue;
    const sets = w.items.filter((i) => i.ex === id).flatMap((i) => i.sets);
    if (sets.length) out.push({ date: w.start, sets, w });
  }
  return out.sort((a, b) => b.date - a.date);
}
export function putWorkout(w) {
  const i = db.workouts.findIndex((x) => x.id === w.id);
  if (i >= 0) db.workouts[i] = w; else db.workouts.push(w);
  db.workouts.sort((a, b) => b.start - a.start);
  save();
}
export function mergeExercise(from, to) {
  for (const w of db.workouts) for (const i of w.items) if (i.ex === from) i.ex = to;
  for (const t of db.templates) for (const i of t.items) if (i.ex === from) i.ex = to;
  db.pinned = [...new Set(db.pinned.map((p) => (p === from ? to : p)))];
  save();
}
export function restore(d) {
  const ok = d && Array.isArray(d.workouts) && Array.isArray(d.templates)
    && d.workouts.every((w) => w && w.id && Number.isFinite(w.start) && Number.isFinite(w.end) && Array.isArray(w.items) && w.items.every((i) => i && i.ex && Array.isArray(i.sets)))
    && d.templates.every((t) => t && t.id && Array.isArray(t.items));
  if (!ok) return false;
  db = merge(d); save(); return true;
}
