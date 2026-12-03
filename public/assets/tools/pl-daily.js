import { bpm, change, num } from './pl-engine.js';
export function compareTests(a, b) {
  const normalize = (v) =>
    String(v ?? '')
      .trim()
      .toLocaleLowerCase('es');
  const fields = [
    ['surface', 'Superficie'],
    ['sensor', 'Sensor'],
    ['temperature', 'Temperatura · °C'],
    ['elevation', 'Desnivel · m'],
    ['recoveryType', 'Tipo de recuperación'],
    ['position', 'Postura en recuperación'],
  ];
  const conditions = fields.map(([key, label]) => {
    const x = normalize(a.raw[key]),
      y = normalize(b.raw[key]);
    return {
      label,
      initial: x ? a.raw[key] : 'Sin registrar',
      final: y ? b.raw[key] : 'Sin registrar',
      status: !x || !y ? 'Faltan datos' : x === y ? 'Coinciden' : 'Diferentes',
    };
  });
  conditions.unshift({
    label: 'Duración · s',
    initial: a.raw.duration ?? 'Sin registrar',
    final: b.raw.duration ?? 'Sin registrar',
    status:
      num(a.raw.duration) == null || num(b.raw.duration) == null
        ? 'Faltan datos'
        : num(a.raw.duration) === num(b.raw.duration)
          ? 'Coinciden'
          : 'Diferentes',
  });
  const recoveryComparable = conditions
    .filter((c) => ['Tipo de recuperación', 'Postura en recuperación'].includes(c.label))
    .every((c) => c.status === 'Coinciden');
  return {
    sameRecord: a.id === b.id,
    paceClose: Math.abs(a.result.pace - b.result.pace) <= 5,
    recoveryComparable,
    conditions,
    metrics: [
      { label: 'VAM', unit: 'km/h', ...change(a.result.vam, b.result.vam) },
      { label: 'FC media', unit: 'lpm', ...change(bpm(a.raw.mean), bpm(b.raw.mean)) },
      {
        label: 'Recuperación a 60 s',
        unit: 'lpm',
        ...change(a.result.recovery?.[60]?.delta, b.result.recovery?.[60]?.delta),
      },
    ],
  };
}
