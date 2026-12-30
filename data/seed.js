// Templates die via de code in de app komen. Elke template komt één keer binnen op de telefoon,
// daarna is hij van de gebruiker (aanpassen en verwijderen blijft dus staan).
// Vorm: { id: 'uniek_id', name: 'Benen', items: [{ ex: 'barbell_squat', n: 2 }] }
export const SEED_TEMPLATES = [
  { id: 'rug_1', name: 'Rug', items: [
    { ex: 'x_machine_lat_pulldown', n: 2 },
    { ex: 'x_seated_machine_row', n: 2 },
    { ex: 'underhand_cable_pulldowns', n: 2 },
    { ex: 'reverse_machine_flyes', n: 2 },
    { ex: 'incline_dumbbell_curl', n: 2 },
  ] },
  { id: 'borst_1', name: 'Borst', items: [
    { ex: 'barbell_bench_press_medium_grip', n: 2 },
    { ex: 'butterfly', n: 2 },
    { ex: 'seated_dumbbell_press', n: 2 },
    { ex: 'x_machine_lateral_raise', n: 2 },
    { ex: 'machine_bench_press', n: 2 },
  ] },
  { id: 'benen_1', name: 'Benen', items: [
    { ex: 'leg_press', n: 2 },
    { ex: 'leg_extensions', n: 2 },
    { ex: 'seated_leg_curl', n: 2 },
    { ex: 'x_hip_thrust_machine', n: 2 },
    { ex: 'standing_calf_raises', n: 2 },
  ] },
];
// Extra oefeningen die nog niet in data/exercises.js staan.
// Vorm: { id: 'x_naam', n: 'Naam', m: 'Borst', s: [], e: 'Machine', t: 'wr', c: 1, p: 150 }
export const EXTRA_EXERCISES = [];
