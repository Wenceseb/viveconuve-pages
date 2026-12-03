const bound = (min, max, exclusive = false) => ({ min, max, exclusive });
const below = (n) => bound(null, n, true);
const above = (n) => bound(n, null, true);
const p = (id, label, v, hr, res, lactate, method) => ({
  id,
  label,
  v,
  hr,
  res,
  vo: res,
  lactate,
  method,
});
export const pallares = [
  p('R0', 'Regeneración', below(65), below(65), below(65), '—', 'Continuo extensivo'),
  p(
    'R1',
    'Umbral aeróbico',
    bound(65, 75),
    bound(70, 80),
    bound(65, 75),
    '1–2',
    'Continuo uniforme o variable 1',
  ),
  p(
    'R2',
    'Umbral anaeróbico',
    bound(75, 85),
    bound(80, 90),
    bound(75, 85),
    '2–4',
    'Continuo variable o interválico extensivo largo',
  ),
  p(
    'R3',
    'Potencia aeróbica',
    bound(90, 95),
    bound(95, 98),
    bound(90, 95),
    '4–6',
    'Interválico extensivo largo o medio',
  ),
  p(
    'R3+',
    'Consumo máximo de oxígeno',
    bound(100, 100),
    bound(100, 100),
    bound(100, 100),
    '6–8',
    'Interválico extensivo medio o intensivo corto',
  ),
  p(
    'R4',
    'Capacidad anaeróbica',
    bound(105, 120),
    null,
    null,
    '8–14',
    'Intervalos o repeticiones largas',
  ),
  p(
    'R5',
    'Potencia anaeróbica',
    bound(120, 140),
    null,
    null,
    'Máx.',
    'Repeticiones medias o cortas',
  ),
  p(
    'R6',
    'Potencia aláctica',
    above(160),
    null,
    null,
    '—',
    'Interválico intensivo muy corto o repeticiones cortas',
  ),
];
const c = (id, label, v, hr, res, rpe, vpeak) => ({ id, label, v, hr, res, rpe, vpeak });
export const cerezuela = [
  c('R0', '70–90 % VT1 / LT', bound(43, 56), bound(55, 70), bound(50, 64), '8–10', bound(40, 52)),
  c('R1', '90–110 % VT1 / LT', bound(57, 68), bound(71, 83), bound(65, 77), '11–12', bound(53, 64)),
  c(
    'R2',
    '95–105 % MLSS / LT+1',
    bound(69, 79),
    bound(84, 88),
    bound(78, 84),
    '13–14',
    bound(65, 75),
  ),
  c(
    'R3',
    '95–105 % VT2 / LT+3',
    bound(80, 93),
    bound(89, 94),
    bound(85, 93),
    '15–16',
    bound(76, 89),
  ),
  c('R3+', '95–105 % VO₂max', bound(94, 105), above(95), above(94), '>17', bound(90, 100)),
];
export const population = { VT1: [59, 65], MLSS: [72, 74], VT2: [84, 87] };
export const scale = (range, base, offset = 0) =>
  range && base > 0
    ? {
        min: range.min == null ? null : offset + (base * range.min) / 100,
        max: range.max == null ? null : offset + (base * range.max) / 100,
        exclusive: range.exclusive,
      }
    : null;
export function rangeText(range, format = String, inverse = false) {
  if (!range) return '—';
  const { min, max, exclusive } = range;
  if (min == null) return (inverse ? '>' : '<') + format(max);
  if (max == null) return (inverse ? '<' : '>') + format(min);
  if (min === max) return format(min);
  return inverse ? format(max) + '–' + format(min) : format(min) + '–' + format(max);
}
