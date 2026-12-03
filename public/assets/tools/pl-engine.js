export const version = '1.0.0';
export const checkpoints = [30, 60, 90, 120, 180, 300];
export const distances = [100, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 3000];
export const num = (v) =>
  typeof v === 'number'
    ? Number.isFinite(v)
      ? v
      : null
    : typeof v === 'string' && v.trim() && Number.isFinite(Number(v))
      ? Number(v)
      : null;
export const positive = (v) => (num(v) > 0 ? num(v) : null);
export const bpm = (v) => (num(v) >= 20 && num(v) <= 250 ? num(v) : null);
export const pace = (kmh) => (positive(kmh) ? 3600 / kmh : null);
export const split = (m, kmh) => (positive(m) && positive(kmh) ? (m * 3.6) / kmh : null);
export function clock(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const s = Math.round(Math.abs(seconds));
  return (seconds < 0 ? '−' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export const fieldVo = (v) => (positive(v) ? 1.353 + 3.163 * v + 0.0122586 * v * v : null);
export function evaluate(raw, profile = {}) {
  const m = positive(raw.distance),
    s = positive(raw.duration);
  if (!m || !s || (m * 3.6) / s > 45)
    throw new Error('Revisa la distancia y la duración. Velocidad de carrera fuera de rango.');
  const speed = (m * 3.6) / s;
  const peak = bpm(raw.peak),
    rest = bpm(raw.rest) ?? bpm(profile.rest),
    end = bpm(raw.end);
  const kind =
    ['lab', 'historical', 'provisional'].includes(profile.kind) && bpm(profile.max)
      ? profile.kind
      : 'unknown';
  const known = kind === 'unknown' ? null : bpm(profile.max);
  const historical = bpm(raw.historical);
  const reference =
    kind === 'lab' ? known : (historical ?? known ?? (raw.usePeak === 'on' ? peak : null));
  const state =
    kind === 'lab'
      ? kind
      : historical
        ? 'historical'
        : known
          ? kind
          : reference
            ? 'provisional'
            : 'unknown';
  const reserve = reference && rest && reference > rest ? reference - rest : null;
  const relative = (v) => (reference && bpm(v) ? (100 * bpm(v)) / reference : null);
  const relativeReserve = (v) => (reserve && bpm(v) ? (100 * (bpm(v) - rest)) / reserve : null);
  const recovery = Object.fromEntries(
    checkpoints.map((t) => {
      const heart = bpm(raw['hr' + t]);
      return [
        t,
        heart && end ? { delta: end - heart, percent: (100 * (end - heart)) / end } : null,
      ];
    }),
  );
  const vam = s === 300 && raw.protocol === 'on' ? speed : null;
  const vo = fieldVo(vam);
  return {
    version,
    speed,
    vam,
    vo,
    voDifference: vo && positive(raw.vo) ? vo - raw.vo : null,
    pace: pace(speed),
    ms: m / s,
    reference,
    state,
    reserve,
    recovery,
    meanPct: relative(raw.mean),
    peakPct: relative(peak),
    meanReserve: relativeReserve(raw.mean),
    peakReserve: relativeReserve(peak),
    warnings: [
      !vam &&
        'Velocidad media. Para estimar VAM se requieren 300 s y confirmación del protocolo máximo.',
      state === 'provisional' &&
        'FC de campo provisional. Puede infravalorar las zonas y está pendiente de validación.',
      peak &&
        reference &&
        peak > reference &&
        'El pico del test supera la referencia. Revisa sensor y contexto. La referencia se conserva.',
      rest &&
        reference &&
        rest >= reference &&
        'La FC en reposo debe ser inferior a la referencia para calcular la reserva.',
      peak &&
        [raw.mean, raw.end, raw.lastMinute].some((v) => bpm(v) > peak) &&
        'Una FC registrada supera el pico declarado. Revisa el registro.',
    ].filter(Boolean),
  };
}
export const ecs = [
  ['<AeT', 'Por debajo del umbral aeróbico', 1],
  ['AeT', 'Umbral aeróbico', 2],
  ['AeT–AnT', 'Entre umbrales', 3],
  ['AnT', 'Umbral anaeróbico', 4],
  ['>AnT', 'Entre AnT y potencia aeróbica máxima', 6],
  ['MAP', 'Potencia aeróbica máxima', 9],
  ['LAC Cap', 'Capacidad glucolítica', 15],
  ['LAC Pow', 'Potencia glucolítica', 50],
];
export const factors = { running: 1, swim: 0.75, bike: 0.5 };
export function loadScore(minutes, sport, transition = false) {
  if (
    !Object.hasOwn(factors, sport) ||
    minutes.length !== 8 ||
    minutes.some((v) => num(v) == null || num(v) < 0)
  )
    return null;
  return (
    minutes.reduce((sum, v, i) => sum + v * ecs[i][2], 0) *
    (factors[sport] + (transition ? ({ bike: 0.1, running: 0.15 }[sport] ?? 0) : 0))
  );
}
export const srpe = (minutes, effort) =>
  positive(minutes) && num(effort) != null && effort >= 0 && effort <= 10 ? minutes * effort : null;
export function critical(points) {
  if (
    points.length < 3 ||
    points.some((p) => !positive(p.m) || !positive(p.s)) ||
    new Set(points.map((p) => p.s)).size !== points.length
  )
    return null;
  const mx = points.reduce((a, p) => a + p.s, 0) / points.length,
    my = points.reduce((a, p) => a + p.m, 0) / points.length;
  const slope =
    points.reduce((a, p) => a + (p.s - mx) * (p.m - my), 0) /
    points.reduce((a, p) => a + (p.s - mx) ** 2, 0);
  const intercept = my - slope * mx;
  if (!(slope > 0 && intercept > 0)) return null;
  const rmse = Math.sqrt(
    points.reduce((a, p) => a + (p.m - slope * p.s - intercept) ** 2, 0) / points.length,
  );
  return { speed: slope * 3.6, dPrime: intercept, rmse, n: points.length };
}
export const cooper = (m) =>
  positive(m) && m >= 1609.344 && m <= 3862.4256 ? (m / 1609.344 - 0.3138) / 0.0278 : null;
export const drift = (v1, h1, v2, h2) =>
  [v1, h1, v2, h2].every(positive) ? 100 * (1 - v2 / h2 / (v1 / h1)) : null;
export const stations = [
  'SkiErg',
  'Sled Push',
  'Sled Pull',
  'Burpee Broad Jumps',
  'Row',
  'Farmers Carry',
  'Sandbag Lunges',
  'Wall Balls',
];
export function hyrox(runs, work, rox, goals, fresh) {
  if (
    runs.length !== 8 ||
    work.length !== 8 ||
    ![...runs, ...work].every(positive) ||
    num(rox) == null ||
    rox < 0
  )
    return null;
  const sum = (list) => list.reduce((a, v) => a + Number(v), 0);
  const run = sum(runs),
    station = sum(work),
    total = run + station + Number(rox);
  return {
    run,
    station,
    total,
    pace: run / 8,
    compromised: positive(fresh) ? runs.map((t) => t - fresh) : null,
    scenarios: goals.filter(positive).map((goal) => ({
      goal,
      margin: goal - total,
      pace: (goal - station - rox) / 8,
      stationBudget: goal - run - rox,
    })),
  };
}
export const change = (a, b) =>
  num(a) != null && num(b) != null ? { delta: b - a, pct: a ? (100 * (b - a)) / a : null } : null;
