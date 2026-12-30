import test from 'node:test';
import assert from 'node:assert/strict';
import { config, plan, muscleSets, odd, warmupCount, warmupSet, maskTime, parseTime, parseNum, fmtNum, fmtTime, weeks, weekStreak, records, toCSV, DAY, LB } from '../js/logic.js';
import { mapMuscles } from '../js/body.js';
const bench = { t: 'wr', c: 1, e: 'Barbell', m: 'Borst' }, lat = { t: 'wr', c: 0, e: 'Dumbbell', m: 'Schouders' };
const now = Date.now(), H = (...ses) => ses.map((s, i) => ({ date: now - (i + 1) * 7 * DAY, sets: s.map(([kg, reps]) => ({ t: 'n', kg, reps })) }));
const c = config(bench);
test('standaard uit het boek', () => { assert.deepEqual([c.lo, c.hi, c.rest, c.restW], [6, 10, 180, 90]); const d = config(lat); assert.deepEqual([d.lo, d.hi, d.rest], [8, 12, 120]); });
test('onder de top: elke set één rep erbij', () => { const p = plan(c, H([[80, 8], [80, 6]]), 2, now); assert.equal(p.kind, 'reps'); assert.deepEqual(p.sets, [{ kg: 80, reps: 9 }, { kg: 80, reps: 7 }]); });
test('10 reps compound: gewicht omhoog, 5 procent', () => { const p = plan(c, H([[100, 10], [100, 8]]), 2, now); assert.equal(p.kind, 'gewicht'); assert.equal(p.add, 5); assert.deepEqual(p.sets, [{ kg: 105, reps: 8 }, { kg: 105, reps: 7 }]); });
test('nooit meer dan 10 procent tenzij één stap', () => { for (let w = 25; w <= 200; w += 2.5) for (const r of [10, 11, 13, 20]) { const p = plan(c, H([[w, r]]), 1, now); assert.ok(p.kind === 'gewicht' && p.add / w <= 0.13, `${w} ${r} ${p.add}`); } });
test('grote stap: toch omhoog, met minder reps', () => { const d = config(lat), p = plan(d, H([[10, 12]]), 2, now); assert.equal(p.kind, 'gewicht'); assert.ok(p.big); assert.deepEqual(p.sets, [{ kg: 12, reps: 5 }, { kg: 12, reps: 5 }]); });
test('nooit een doel boven de grens', () => {
  for (const t of ['wr', 'bw', 'as', 'rp']) for (const k of [0, 1]) for (const m of ['Borst', 'Onderarmen']) for (const e of ['Barbell', 'Dumbbell', 'Machine', 'Kabel', 'Lichaamsgewicht']) {
    const d = config({ t, c: k, e, m }), max = k ? 10 : 12; assert.equal(d.hi, max);
    for (const kg of [0, 5, 12, 30, 100]) for (let r = 1; r <= 30; r++) for (const r2 of [1, max, 25]) for (const kg2 of [kg, kg / 2]) for (const days of [7, 40]) {
      const p = plan(d, [{ date: now - days * DAY, sets: [{ t: 'n', kg, reps: r }, { t: 'n', kg: kg2, reps: r2 }] }], 3, now), id = JSON.stringify([t, k, e, kg, r, kg2, r2, p]);
      assert.ok(p.sets.every((s) => s.reps >= 1 && s.reps <= max), id);
      if (t === 'wr' && days === 7 && kg > 0 && r >= max && kg2 < kg && r2 === 1) assert.ok(p.kind === 'gewicht' && p.sets.every((s) => s.kg > kg), id);
    }
  }
});
test('lichtere tweede set op de grens gaat ook omhoog', () => assert.deepEqual(plan(c, H([[80, 8], [60, 10]]), 2, now).sets, [{ kg: 80, reps: 9 }, { kg: 62.5, reps: 8 }]));
test('extra set krijgt doel van laatste set', () => assert.equal(plan(c, H([[80, 8]]), 3, now).sets.length, 3));
test('na pauze herhalen', () => { const p = plan(c, [{ date: now - 30 * DAY, sets: [{ t: 'n', kg: 80, reps: 10 }] }], 2, now); assert.equal(p.kind, 'herhaal'); assert.equal(p.sets[0].reps, 10); });
test('stilstand', () => { assert.ok(plan(c, H([[80, 8]], [[80, 8]], [[80, 8]]), 2, now).stall); assert.ok(!plan(c, H([[80, 9]], [[80, 8]], [[80, 8]]), 2, now).stall); assert.ok(!plan(c, H([[82.5, 7]], [[82.5, 6]], [[80, 10]]), 2, now).stall); });
test('warming up en drop sets tellen niet mee', () => { const p = plan(c, [{ date: now - 7 * DAY, sets: [{ t: 'w', kg: 40, reps: 10 }, { t: 'n', kg: 80, reps: 7 }, { t: 'd', kg: 60, reps: 12 }] }], 1, now); assert.deepEqual(p.sets, [{ kg: 80, reps: 8 }]); });
test('assisted: minder hulp is vooruitgang', () => { const a = config({ t: 'as', c: 1, e: 'Machine', m: 'Lats' }); const p = plan(a, H([[30, 10]]), 1, now); assert.equal(p.sets[0].kg, 27.5); });
test('machine: 2,5 kg erbij, warming up op hele schijven', () => { const e = { t: 'wr', c: 0, e: 'Machine', m: 'Schouders' }, d = config(e), p = plan(d, H([[15, 12], [15, 12]]), 2, now); assert.deepEqual(p.sets[0], { kg: 17.5, reps: 6 }); assert.equal(warmupSet(d, e, 57.5, 0).kg % 5, 0); });
test('farmers walk', () => { const a = config({ t: 'wd', c: 1, e: 'Dumbbell', m: 'Onderarmen' }); const h = (m) => [{ date: now - DAY, sets: [{ t: 'n', kg: 30, m }] }]; assert.deepEqual(plan(a, h(30), 1, now).sets, [{ kg: 30, m: 35 }]); assert.deepEqual(plan(a, h(40), 1, now).sets, [{ kg: 32, m: 20 }]); });
test('lbs blijft rond', () => { const l = config(bench, { unit: 'lb' }); const p = plan(l, H([[135 * LB, 10]]), 1, now); assert.equal(Math.round(p.sets[0].kg / LB * 100) / 100, 140); });
test('warming up sets', () => {
  assert.equal(warmupCount(c, 6), 3); assert.equal(warmupCount(c, 7), 3); assert.equal(warmupCount(c, 8), 2); assert.equal(warmupCount(config(lat), 12), 1); assert.equal(warmupCount({ ...c, warm: 'uit' }, 6), 0);
  assert.deepEqual([0, 1, 2].map((i) => warmupSet(c, bench, 100, i)).map((s) => [s.kg, s.reps]), [[40, 8], [65, 6], [75, 3]]);
  assert.equal(warmupSet(c, bench, 30, 0).kg, 20); assert.equal(warmupSet(c, bench, 20, 1).kg, 20);
});
test('invoer', () => { assert.equal(maskTime('130'), '1:30'); assert.equal(maskTime('0:05'), '0:05'); assert.equal(maskTime('90'), '0:90'); assert.equal(parseTime('0:90'), 90); assert.equal(maskTime('13000'), '1:30:00'); assert.equal(fmtTime(5400), '1:30:00'); assert.equal(parseNum('82,5'), 82.5); assert.equal(parseNum('abc'), null); assert.equal(fmtNum(82.5), '82,5'); });
test('weken', () => { const w = [0, 3, 8, 15].map((d) => ({ start: now - d * DAY })); assert.equal(weeks(w, 12, now).length, 12); assert.ok(weekStreak(w, now) >= 3); });
test('records', () => { const { r, hits } = records('wr', H([[85, 8]], [[80, 8]])); assert.equal(r.kg.v, 85); assert.ok(hits.get(now - 7 * DAY).has('e1')); });
test('csv', () => { const s = toCSV([{ start: now, end: now + 36e5, name: 'A;B', items: [{ ex: 'x', type: 'wr', note: '=1+1', sets: [{ t: 'n', kg: 82.5, reps: 8 }] }] }], () => 'Bench'); assert.match(s, /"A;B";60;Bench;1;Werkset;82,5;8;;;104,5;'=1\+1/); });
test('dead hang stopt bij de bovenkant', () => { const a = config({ t: 'wt', c: 0, e: 'Lichaamsgewicht', m: 'Onderarmen', cap: 1 }); const h = (sec) => [{ date: now - DAY, sets: [{ t: 'n', sec }] }]; assert.deepEqual([a.lo, a.hi], [30, 60]); assert.deepEqual(plan(a, h(40), 1, now).sets, [{ sec: 45 }]); assert.equal(plan(a, h(60), 1, now).kind, 'max'); assert.deepEqual(plan(a, h(75), 1, now).sets, [{ sec: 60 }]); });
test('zwaardere tweede set is het uitgangspunt', () => {
  const m = config({ t: 'wr', c: 1, e: 'Machine', m: 'Bovenrug' }), k = config({ t: 'wr', c: 1, e: 'Kabel', m: 'Lats' }), d = config({ t: 'wr', c: 0, e: 'Dumbbell', m: 'Biceps' });
  assert.deepEqual(plan(m, H([[50, 10], [55, 10]]), 2, now).sets, [{ kg: 57.5, reps: 8 }, { kg: 57.5, reps: 7 }]);
  assert.deepEqual(plan(k, H([[15, 12], [20, 12]]), 2, now).sets, [{ kg: 22.5, reps: 7 }, { kg: 22.5, reps: 6 }]);
  assert.deepEqual(plan(d, H([[8, 13], [10, 12]]), 2, now).sets, [{ kg: 12, reps: 5 }, { kg: 12, reps: 5 }]);
  assert.deepEqual(plan(m, H([[60, 8], [60, 8]]), 2, now).sets, [{ kg: 60, reps: 9 }, { kg: 60, reps: 9 }]);
  assert.deepEqual(plan(m, H([[60, 8], [50, 9]]), 2, now).sets, [{ kg: 60, reps: 9 }, { kg: 50, reps: 10 }]);
});
test('typefouten', () => {
  assert.equal(odd('wr', { kg: 60, reps: 108 }), 'reps'); assert.equal(odd('wr', { kg: 600, reps: 8 }), 'kg'); assert.equal(odd('wr', { kg: 130, reps: 8 }, 60), 'kg');
  assert.equal(odd('wr', { kg: 65, reps: 9 }, 60), null); assert.equal(odd('wr', { kg: 20, reps: 9 }, 8), 'kg'); assert.equal(odd('wr', { kg: 14, reps: 9 }, 6), null);
  assert.equal(odd('wr', { kg: 250, reps: 8 }, 0, [{ kg: 25 }, { kg: 30 }]), 'kg'); assert.equal(odd('wr', { kg: 60, reps: 8 }, 60, [{ kg: 25 }, { kg: 45 }]), null);
  assert.equal(odd('wt', { sec: 3600 }), 'sec'); assert.equal(odd('wt', { sec: 41 }), null); assert.equal(odd('cd', { m: 5000, sec: 1700 }), null); assert.equal(odd('cd', { m: 50000, sec: 1700 }), 'm');
});
test('sets per spier', () => {
  const E = { a: { m: 'Borst', s: ['Triceps', 'Schouders'] }, b: { m: 'Triceps', s: [] }, r: { m: 'Cardio', s: ['Kuiten'] } }, n = { t: 'n', kg: 1, reps: 1 };
  const m = muscleSets([{ items: [{ ex: 'a', type: 'wr', sets: [{ t: 'w' }, n, n, { t: 'd' }] }, { ex: 'b', type: 'wr', sets: [n] }, { ex: 'r', type: 'cd', sets: [n] }] }], (id) => E[id]);
  assert.equal(m.get('Borst').n, 2); assert.equal(m.get('Triceps').n, 2); assert.equal(m.get('Schouders').n, 1); assert.ok(!m.has('Kuiten')); assert.deepEqual(m.get('Triceps').ex.get('a'), { sets: 2, own: false });
});
test('schouders voor en achter', () => {
  const f = (m, n, s = [], id = '') => { const e = mapMuscles({ id, m, n, s }); return [e.m, ...e.s].filter((x) => x.startsWith('Schouders')).map((x) => x.slice(10)).join(); };
  for (const n of ['Reverse Pec Deck', 'Dumbbell Reverse Fly', 'Cable Face Pull', 'Lying Rear Delt Raise', 'Dumbbell Lying One-Arm Rear Lateral Raise', 'Cable Rope Rear-Delt Rows', 'Band Pull Apart']) assert.equal(f('Schouders', n), 'achterkant', n);
  for (const n of ['Machine Lateral Raise', 'Seated Dumbbell Shoulder Press', 'Front Plate Raise', 'Arnold Press', 'Barbell Upright Row']) assert.equal(f('Schouders', n), 'voorkant', n);
  assert.equal(f('Borst', 'Barbell Bench Press', ['Schouders', 'Triceps']), 'voorkant'); assert.equal(f('Bovenrug', 'Chest-Supported Machine Row', ['Lats']), 'achterkant'); assert.equal(f('Bovenrug', 'Bent Over Barbell Row', ['Schouders']), 'achterkant');
  assert.equal(f('Lats', 'Wide-Grip Lat Pulldown', ['Schouders']), 'achterkant'); assert.equal(f('Onderarmen', 'Dead Hang', ['Schouders'], 'x_dead_hang'), '');
});
