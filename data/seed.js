// Templates die via de code in de app komen. Elke versie komt één keer binnen op de telefoon,
// daarna is hij van de gebruiker (aanpassen en verwijderen blijft dus staan).
// Verander je een template hier, verhoog dan rev en zet de vorige items in was.
// Heeft de gebruiker hem niet aangepast, dan wordt hij vervangen. Anders komt de nieuwe ernaast te staan.
const x = (ex, n = 2) => ({ ex, n });
export const SEED_TEMPLATES = [
  { id: 'rug_1', rev: 2, name: 'Rug',
    note: 'Doe de dead hang vandaag als laatste, anders is je grip al moe. 30 tot 60 seconden ontspannen hangen.',
    items: [x('x_machine_lat_pulldown'), x('x_chest_supported_machine_row'), x('straight_arm_pulldown'), x('reverse_machine_flyes'), x('incline_dumbbell_curl'), x('cable_crunch'), x('x_dead_hang', 1)],
    was: [x('x_machine_lat_pulldown'), x('x_seated_machine_row'), x('underhand_cable_pulldowns'), x('reverse_machine_flyes'), x('incline_dumbbell_curl')] },
  { id: 'borst_1', rev: 2, name: 'Borst',
    items: [x('x_dead_hang', 1), x('barbell_bench_press_medium_grip'), x('butterfly'), x('seated_dumbbell_press'), x('x_machine_lateral_raise'), x('machine_bench_press'), x('x_dumbbell_farmers_walk')],
    was: [x('barbell_bench_press_medium_grip'), x('butterfly'), x('seated_dumbbell_press'), x('x_machine_lateral_raise'), x('machine_bench_press')] },
  { id: 'benen_1', rev: 2, name: 'Benen',
    items: [x('x_dead_hang', 1), x('leg_press'), x('leg_extensions'), x('seated_leg_curl'), x('smith_machine_stiff_legged_deadlift'), x('standing_calf_raises'), x('reverse_crunch')],
    was: [x('leg_press'), x('leg_extensions'), x('seated_leg_curl'), x('x_hip_thrust_machine'), x('standing_calf_raises')] },
  { id: 'rennen_rustig', name: 'Rennen rustig',
    note: 'Begin met 15 tot 20 minuten, zo rustig dat je nog net kunt praten. Elke week een paar minuten erbij, richting 45 minuten.',
    items: [x('running_outdoor', 1)] },
  { id: 'rennen_vlot', name: 'Rennen vlot',
    note: 'Pas na 4 tot 6 weken rustig rennen. 5 minuten inlopen, daarna 25 minuten stevig doorlopen zonder te hoeven stoppen.',
    items: [x('running_outdoor', 1)] },
  { id: 'rennen_hard', name: 'Rennen kort en hard',
    note: 'Pas na 4 tot 6 weken rustig rennen, en niet op de dag na benen. 5 tot 10 minuten inlopen, dan 6 keer 30 seconden hard en 60 seconden rustig.',
    items: [x('running_outdoor', 1)] },
];
// Extra oefeningen die nog niet in data/exercises.js staan.
// Vorm: { id: 'x_naam', n: 'Naam', m: 'Borst', s: [], e: 'Machine', t: 'wr', c: 1, p: 150 }
export const EXTRA_EXERCISES = [
  { id: 'x_wide_grip_row', n: 'Wide-Grip Seated Cable Row', m: 'Bovenrug', s: ['Lats', 'Biceps', 'Schouders'], e: 'Kabel', t: 'wr', c: 1, p: 49 },
];
// Rug A en Rug B wisselen elkaar af. A is de rugdag zoals hij was, in B is één oefening vervangen.
// Templates met dezelfde rot staan als één kaart op het startscherm, met de versie die aan de beurt is.
export const RUG_AB = {
  key: 'rug_ab', rot: 'Rug', from: 'x_single_arm_lat_pulldown', to: x('x_wide_grip_row', 3),
  a: [x('x_machine_lat_pulldown'), x('x_chest_supported_machine_row'), x('x_single_arm_lat_pulldown'), x('reverse_machine_flyes'), x('incline_dumbbell_curl'), x('standing_rope_crunch'), x('x_dead_hang', 1)],
};
// Eigenschappen die alleen in deze app bestaan. cap: niet verder opbouwen dan de bovenkant van het doel.
export const TWEAKS = { x_dead_hang: { cap: 1 } };
