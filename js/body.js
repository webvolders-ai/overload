// De spierkaart: een lichaam van voren en van achteren, zelf getekend. Elke vorm is de rechterhelft en wordt gespiegeld.
const OUT = 'M0,2C12,2 17,12 17,25C17,36 12,46 8,51L9,62C14,68 28,70 38,73C50,76 57,86 58,99C60,112 63,122 65,134C71,148 76,168 80,192L82,205C87,213 87,225 83,231C79,235 75,231 74,223L71,206C66,188 57,172 53,152C49,138 46,124 43.5,109C42,124 38,141 34,156C32,168 34,180 38,194C43,214 43,240 38,268C35,284 34,292 35,304C38,322 37,340 31,362C29,374 29,380 31,388C35,394 34,399 28,400L14,400C11,398 12,390 13,384C14,364 10,344 11,322C11,308 12,300 11,290C9,266 4,238 1.5,214L0,212Z';
const ARM = ['M52.5,148C57,150 61,149 64.5,143C70,154 75,174 78,197L72.5,201C67,185 57,169 52.5,148Z'];
const DELT = ['M37,75C50,77 56.5,87 57.5,99C58,106 59,110 59,113C52,109 46,101 43.5,93C41.5,86 38,80 34,77Z'];
const FRONT = {
  Traps: ['M10,63C16,69 26,71 34,74C26,75.500 16,76.500 9,75Z'],
  'Schouders voorkant': DELT,
  Borst: ['M1.200,81C10,77 23,77 32,79.500C38,84 41.500,93 42.500,101C38,112 25,116.500 13,114C6,112 1.200,108 1.200,104Z'],
  Biceps: ['M45,102C50,109 56,113 59.500,116C62,126 63,136 61,144C57,147 53,143 51,136C48,126 45,114 45,102Z'],
  Onderarmen: ARM,
  Buik: ['M1.200,115.500C6,117 11,118 15,118C16,122 16,126 15.500,129L1.200,129Z', 'M1.200,131L15.500,131C16,135 16,140 15.500,144L1.200,144Z', 'M1.200,146L15.500,146C16,150 16,155 15.500,159L1.200,159Z', 'M1.200,161L15.500,161C16,176 9,196 1.200,207Z', 'M18,119C27,118.500 36,115 41.500,109C40.500,124 37,141 33,155.500C31,166 33,177 36,189C28,185 20,176 18,167C17.500,150 18.500,134 18,119Z'],
  Adductoren: ['M3,215C9,212 15,220 17,231C15,244 13,254 11,264C7.500,247 5,231 3,215Z'],
  Quadriceps: ['M37,197C42,216 42,243 37,267C35,278 32,285 30,283C33,258 33,226 33,205Z', 'M31,203C32,226 31,256 27,279C20,277 17,262 17.500,242C18,224 22,210 31,203Z', 'M15.500,250C16,264 19,277 24,284C23,291 16,293 13.500,287C11.500,276 12,262 15.500,250Z'],
  Kuiten: ['M34.500,308C37.500,322 36,342 30.500,360C28.500,346 29.500,322 34.500,308Z', 'M12.500,314C16,326 17,342 15.500,358C12.500,346 10.500,330 12.500,314Z'],
};
const BACK = {
  Traps: ['M1.200,52L8,54L9,63C15,69 25,71.500 34,75C26,80 18,87 14.500,97C11,109 6,121 1.200,131Z'],
  'Schouders achterkant': DELT,
  Bovenrug: ['M33,79C38.500,85 42,93 43,101C38,107 28,109 17,107C14.500,104 16,98 18.500,93C22,87 27,82 33,79Z'],
  Lats: ['M15.500,109.500C27,112.500 37,110.500 42.500,105.500C41.500,123 37.500,140 33,154C27,158.500 20,161 15,160.500C14,148 10,136 7.500,126C10.500,120 13.500,115 15.500,109.500Z'],
  Onderrug: ['M1.200,136L6,129C9.500,141 12.500,152 13,163C12,173 8,180 1.200,184Z'],
  Buik: ['M32.500,157.500C31,166 32,174 34.500,182C28,178.500 20,173 15.500,163.500C21.500,163 28,161 32.500,157.500Z'],
  Triceps: ['M44.500,104C50,110 56,113.500 59.500,116C63,126 65,138 62.500,145C57,147 53,143 51,136C47.500,126 44.500,115 44.500,104Z'],
  Onderarmen: ARM,
  Abductoren: ['M15,168C20,176 28,181.500 35,184.500C37.500,191 38.500,195 39.500,200C31,193 20,187 8.500,185.500C12,180 14.500,174 15,168Z'],
  Billen: ['M1.200,187C13,187 30,193 39.500,203C41.500,215 38,225 30,228C18,230.500 6,227 1.200,219Z'],
  Hamstrings: ['M40,226C41,242 38.500,263 33.500,285C29,287 26,281 25,271C24,255 24,242 25,232C31,232 36,230 40,226Z', 'M3.500,228C10,231.500 17,232.500 22.500,232C22.500,251 22,269 19,285C15.500,289 12.500,285 11.500,277C9.500,259 6,243 3.500,228Z'],
  Kuiten: ['M34,299C38.500,316 37.500,334 31.500,347C26,345 24,333 24,317C26,308 30,301 34,299Z', 'M12.500,299C18,302 21,309 22,317C22,335 20,347 16,349C11,337 10,318 12.500,299Z', 'M30.500,350C29.500,362 28,370 27.500,378L17,378C16.500,368 16,360 16.500,351.500C20,349 22,344 23,338C24.500,344 27,349 30.500,350Z'],
};
// Alleen op de kaart zijn schouders in tweeën: drukken en zijwaarts heffen is voor, trekken en reverse flyes is achter.
const VOOR = 'Schouders voorkant', ACHTER = 'Schouders achterkant';
const REAR = /\brear|reverse (fly|pec|tabletop)|sled reverse|face pull|pull apart|back flyes|external rotation|bent over low-pulley|row to neck/i;
export function mapMuscles(e) {
  if (e.m === 'Schouders') { const a = REAR.test(e.n) ? ACHTER : VOOR; return { ...e, m: a, s: (e.s || []).filter((x) => x !== 'Schouders') }; }
  const s = (e.s || []).filter((x) => x !== 'Schouders'), pull = ['Bovenrug', 'Lats', 'Onderrug'].includes(e.m);
  // Elke row pakt je achterste schouder mee. Bij een dead hang hangen je schouders alleen mee.
  if (e.m === 'Bovenrug' && /\brows?\b/i.test(e.n)) s.push(ACHTER);
  else if (e.s?.includes('Schouders') && e.id !== 'x_dead_hang') s.push(pull ? ACHTER : VOOR);
  return { ...e, s };
}
export const LEVELS = [['n1', 'Minder dan 4 sets'], ['n2', '4 tot 9'], ['n3', 'Meer dan 9']];
export const level = (n) => (!n ? 'n0' : n < 4 ? 'n1' : n <= 9 ? 'n2' : 'n3');
export function bodyMap(count, sel) {
  const half = (shapes) => `<path class="romp" d="${OUT}"/>${Object.entries(shapes).map(([m, ds]) => `<g class="spier ${level(count(m))}${m === sel ? ' kies' : ''}" data-m="${m}">${ds.map((d) => `<path d="${d}"/>`).join('')}</g>`).join('')}`;
  const body = (shapes, x) => `<g transform="translate(${x} 0)">${half(shapes)}<g transform="scale(-1 1)">${half(shapes)}</g></g>`;
  return `<svg class="lijf" viewBox="0 0 372 404" aria-hidden="true">${body(FRONT, 90)}${body(BACK, 282)}</svg>`;
}
// Spieren zijn klein voor een vinger. Zit je ernaast, dan telt de dichtstbijzijnde.
export function muscleAt(x, y) {
  for (let r = 0; r <= 18; r += 6) for (let a = 0; a < (r ? 8 : 1); a++) {
    const m = document.elementFromPoint(x + r * Math.cos(a * Math.PI / 4), y + r * Math.sin(a * Math.PI / 4))?.closest?.('.spier'); if (m) return m.dataset.m;
  }
  return null;
}
