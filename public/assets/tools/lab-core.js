// Internal units: metres, seconds, km/h, beats/minute. Never round intermediate values.
export function number(raw, min = 0, max = 1e7) {
  const s = String(raw ?? '')
    .trim()
    .replace(',', '.');
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(s)) throw Error('Introduce un número válido.');
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max)
    throw Error(`El valor debe estar entre ${min} y ${max}.`);
  return n;
}
export function seconds(raw, allowZero = false) {
  const s = String(raw).trim();
  let t;
  if (/^\d{1,4}:[0-5]\d(?::[0-5]\d)?$/.test(s))
    t = s.split(':').reduce((a, b) => a * 60 + Number(b), 0);
  else t = number(s, 0, 1440) * 60;
  if (t < (allowZero ? 0 : 0.001) || t > 86400)
    throw Error('Introduce una duración positiva de hasta 24 horas.');
  return t;
}
export function clock(t) {
  if (!Number.isFinite(t) || t < 0) return '—';
  const n = Math.round(t),
    s = String(n % 60).padStart(2, '0'),
    m = Math.floor(n / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
export const speed = (d, t) => (positive(d) * 3.6) / positive(t);
export const pace = (v) => 3600 / positive(v);
export function positive(n) {
  if (!Number.isFinite(n) || n <= 0) throw Error('Se necesita un valor positivo.');
  return n;
}
export function atPercent(v, p) {
  return (positive(v) * positive(p)) / 100;
}
export function offset(v, delta) {
  return 3600 / positive(pace(v) + delta);
}
export function adjustment(v, type, value) {
  if (type === 'speed') return positive(value);
  if (type === 'pace') return 3600 / positive(value);
  return positive(v * (1 + value / 100));
}
export function heart(max, rest, fraction) {
  if (![max, rest, fraction].every(Number.isFinite))
    throw Error('Se necesitan valores cardíacos finitos.');
  if (max <= rest || rest <= 0 || fraction < 0 || fraction > 1)
    throw Error('FC máxima > FC de reposo; intensidad entre 0 y 100 %.');
  return rest + fraction * (max - rest);
}
export function recovery(end, points) {
  positive(end);
  return points.map(([t, hr]) => ({
    t,
    hr: positive(hr),
    drop: end - hr,
    percent: ((end - hr) / end) * 100,
  }));
}
export function sessionRpe(minutes, rpe) {
  positive(minutes);
  if (!Number.isFinite(rpe) || rpe < 0 || rpe > 10) throw Error('RPE entre 0 y 10.');
  return minutes * rpe;
}
export const ecoWeights = [1, 2, 3, 4, 6, 9, 15, 50];
export function cooper(distance, duration) {
  if (duration !== 720) throw Error('Cooper requiere exactamente doce minutos.');
  return positive((22.351 * positive(distance)) / 1000 - 11.288);
}
export function uth(max, rest) {
  heart(max, rest, 0.5);
  return (15.3 * max) / rest;
}
export function masFromPeak(v) {
  return positive(v) * 0.8348 + 2.308;
}
export function powerPrediction(d1, t1, d2, t2, target) {
  [d1, t1, d2, t2, target].forEach(positive);
  if (d1 === d2) throw Error('Las distancias de referencia deben ser distintas.');
  const exponent = Math.log(t2 / t1) / Math.log(d2 / d1);
  if (exponent <= 1 || exponent > 2)
    throw Error(
      'Las marcas no generan un modelo de resistencia coherente (exponente >1 y ≤2). Revisa las condiciones y resultados.',
    );
  return { time: t1 * (target / d1) ** exponent, exponent };
}
export function ecos(times, sport, transition = false) {
  let factor = { run: 1, swim: 0.75, bike: 0.5 }[sport];
  if (transition) {
    if (sport === 'swim')
      throw Error('No hay corrección publicada para natación en segundo segmento.');
    factor += sport === 'bike' ? 0.1 : 0.15;
  }
  if (!factor || times.length !== 8 || times.some((t) => !Number.isFinite(t) || t < 0))
    throw Error('Completa los ocho tiempos y la modalidad.');
  return times.reduce((a, t, i) => a + t * ecoWeights[i], 0) * factor;
}
export function edwards(times) {
  if (times.length !== 5 || times.some((t) => !Number.isFinite(t) || t < 0))
    throw Error('Completa cinco tiempos no negativos.');
  return times.reduce((a, t, i) => a + t * (i + 1), 0);
}
export function critical(points) {
  if (points.length < 3 || points.length > 10)
    throw Error('Introduce de tres a diez esfuerzos máximos.');
  if (points.some((p) => p.t < 180 || p.t > 900 || p.d <= 0))
    throw Error('Cada esfuerzo debe durar entre 3 y 15 minutos.');
  const sorted = [...points].sort((a, b) => a.t - b.t);
  if (
    sorted.some(
      (p, i) =>
        i &&
        (p.t === sorted[i - 1].t ||
          p.d <= sorted[i - 1].d ||
          p.d / p.t >= sorted[i - 1].d / sorted[i - 1].t),
    )
  )
    throw Error(
      'Se necesitan tiempos distintos, distancias crecientes y velocidades medias decrecientes.',
    );
  const n = points.length,
    mt = points.reduce((a, p) => a + p.t, 0) / n,
    md = points.reduce((a, p) => a + p.d, 0) / n;
  const xx = points.reduce((a, p) => a + (p.t - mt) ** 2, 0);
  const cs = points.reduce((a, p) => a + (p.t - mt) * (p.d - md), 0) / positive(xx),
    dp = md - cs * mt;
  if (cs <= 0 || dp <= 0)
    throw Error('El ajuste no produce velocidad crítica y D′ positivos. Revisa los esfuerzos.');
  const residuals = points.map((p) => p.d - (cs * p.t + dp));
  const sse = residuals.reduce((a, r) => a + r * r, 0),
    total = points.reduce((a, p) => a + (p.d - md) ** 2, 0);
  return {
    cs,
    dp,
    r2: 1 - sse / positive(total),
    error: Math.sqrt(sse / (n - 2)),
    residuals,
    minTime: sorted[0].t,
    maxTime: sorted.at(-1).t,
  };
}
export function threeZones(vt1, vt2) {
  if (!(vt1 > 0 && vt2 > vt1))
    throw Error('VT2 debe ser mayor que VT1. Introduce ambos umbrales medidos.');
  return [
    ['Z1 · por debajo de VT1', null, vt1],
    ['Z2 · entre VT1 y VT2', vt1, vt2],
    ['Z3 · por encima de VT2', vt2, null],
  ];
}
export function constantRace(distance, v) {
  return positive(distance) / (positive(v) / 3.6);
}
