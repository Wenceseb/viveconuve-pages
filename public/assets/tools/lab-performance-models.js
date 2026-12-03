import { positive } from './lab-core.js';
// Daniels & Gilbert, Oxygen Power (1979), appendices A/B. v: metres/min; t: minutes.
export function vdot(distance, duration) {
  positive(distance);
  positive(duration);
  const t = duration / 60,
    v = distance / t;
  const cost = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const fraction = 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  return positive(cost / fraction);
}
export function vdotTime(distance, index) {
  positive(distance);
  positive(index);
  if (distance < 1500 || distance > 42195)
    throw Error('Equivalencias VDOT entre 1500 m y maratón; fuera de ese alcance no se proyecta.');
  let lo = 30,
    hi = 86400;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    let current;
    try {
      current = vdot(distance, mid);
    } catch {
      current = -Infinity;
    }
    if (current > index) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const resistanceZones = [
  [
    'R0',
    null,
    65,
    'Recuperación y regeneración',
    'Continuo extensivo / recuperación activa',
    null,
    65,
  ],
  ['R1', 65, 75, 'Eficiencia aeróbica', 'Continuo extensivo, intensivo o variable', 70, 80],
  [
    'R2',
    75,
    85,
    'Resistencia aeróbica en umbral',
    'Variable e intervalos extensivos largos',
    80,
    90,
  ],
  ['R3', 90, 95, 'Trabajo próximo al VO₂máx', 'Intervalos extensivos largos y medios', 95, 98],
  ['R3+', 100, 100, 'Potencia aeróbica', 'Intervalos medios e intensivos cortos', 100, 100],
  [
    'R4',
    105,
    120,
    'Capacidad glucolítica',
    'Intervalos medios/cortos y repeticiones largas',
    null,
    null,
  ],
  ['R5', 120, 140, 'Potencia glucolítica', 'Repeticiones medias y cortas', null, null],
  [
    'R6',
    160,
    null,
    'Fosfágenos y velocidad máxima',
    'Intervalos muy cortos y repeticiones cortas',
    null,
    null,
  ],
];
