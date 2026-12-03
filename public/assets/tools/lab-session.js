import { positive, number, seconds, pace, offset, atPercent } from './lab-core.js';
const words = {
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  treinta: 30,
  sesenta: 60,
  noventa: 90,
};
export function parseSession(raw) {
  if (!raw.trim() || raw.length > 10000)
    throw Error('Escribe una sesión de hasta 10 000 caracteres.');
  let text = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  text = text.replace(/[−–]/g, '-');
  text = text.replace(
    /\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|treinta|sesenta|noventa)\b/g,
    (w) => words[w],
  );
  text = text.replace(/(\d)\.(\d)/g, '$1,$2');
  const clauses = text
    .split(/[.\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return clauses.map((clause) => {
    let repeat = 1,
      body = clause;
    const r = /^(\d+)\s+(?:rondas|repeticiones)\s+de\s+(.+)$/.exec(body);
    if (r) {
      repeat = number(r[1], 1, 100);
      body = r[2];
    }
    const passive =
      /^recuperacion(?:\s+pasiva)?\s+de\s+(\d+(?:[.,]\d+)?)\s+(minutos?|segundos?)$/.exec(body);
    if (passive)
      return {
        repeat,
        children: [
          {
            kind: 'rest',
            duration:
              Number(passive[1].replace(',', '.')) * (passive[2].startsWith('min') ? 60 : 1),
          },
        ],
      };
    const parts = body.split(/,\s+|\s+y\s+/);
    const children = parts.map((part) => {
      let role = '';
      part = part.replace(
        /^(calentamiento|activacion|series|intervalos|fartlek|cambios de ritmo|recuperacion activa|vuelta a la calma)\s*:?\s*/,
        (_, name) => {
          role = name;
          return '';
        },
      );
      const target =
        /^(\d+(?:[.,]\d+)?)\s+(minutos?|segundos?)\s+a\s+(?:fc\s+(\d+)(?:\s*lpm)?|zona\s+([123]))$/.exec(
          part.trim(),
        );
      if (target)
        return {
          kind: 'run',
          role,
          duration: number(target[1], 0.001) * (target[2].startsWith('min') ? 60 : 1),
          mode: target[3] ? 'heart' : 'zone',
          value: number(target[3] || target[4], 1, target[3] ? 300 : 3),
        };
      const m =
        /^(\d+(?:[.,]\d+)?)\s+(minutos?|segundos?|metros?)\s+a\s+(?:vam\s*([+-])\s*(\d+)\s*(?:segundos?)?|(\d+(?:[.,]\d+)?)\s*%\s*(?:de\s*)?vam|ritmo\s+(\d+:[0-5]\d))$/.exec(
          part.trim(),
        );
      if (!m)
        throw Error(
          `No se puede interpretar «${part}». Usa tiempo o metros a VAM +segundos, % VAM o ritmo m:ss. Separa bloques con punto; repeticiones: «4 rondas de … y …».`,
        );
      const amount = number(m[1], 0.001),
        unit = m[2];
      return {
        kind: 'run',
        role,
        ...(unit.startsWith('metro')
          ? { distance: amount }
          : { duration: amount * (unit.startsWith('min') ? 60 : 1) }),
        mode: m[3] ? 'offset' : m[5] ? 'percent' : 'pace',
        value: m[3]
          ? Number(m[4]) * (m[3] === '-' ? -1 : 1)
          : m[5]
            ? number(m[5], 1, 300)
            : seconds(m[6]),
      };
    });
    return { repeat, children };
  });
}
export function evaluateSession(tree, vam, thresholds = null) {
  const blocks = [];
  let visited = 0;
  function walk(nodes, depth = 0) {
    if (depth > 5) throw Error('Como máximo cinco niveles de bloques.');
    for (const node of nodes) {
      if (++visited > 5000) throw Error('La estructura contiene demasiados bloques.');
      if (!node || typeof node !== 'object') throw Error('Bloque no válido.');
      if (node.children) {
        const n = number(node.repeat, 1, 100);
        if (!Number.isInteger(n)) throw Error('Repeticiones enteras.');
        for (let i = 0; i < n; i++) walk(node.children, depth + 1);
      } else {
        if (blocks.length >= 1000) throw Error('Como máximo 1000 tramos.');
        if (node.kind === 'rest')
          blocks.push({ kind: 'rest', duration: positive(node.duration), distance: 0, v: 0 });
        else {
          if (node.kind !== 'run') throw Error('El tipo de bloque debe ser run o rest.');
          if (!['pace', 'offset', 'percent', 'heart', 'zone'].includes(node.mode))
            throw Error('Selecciona ritmo, % VAM, segundos VAM, FC o zona.');
          if (node.mode === 'heart' || node.mode === 'zone') {
            const value = number(node.value, 1, node.mode === 'heart' ? 300 : 3);
            if (node.distance !== undefined)
              throw Error(
                'Una FC o zona sin ritmo permite calcular duración, pero no convertir una distancia a tiempo. Define el bloque por segundos.',
              );
            if (node.mode === 'zone' && (!thresholds || !Number.isInteger(value)))
              throw Error('Las zonas 1–3 requieren VT1 y VT2 válidos.');
            blocks.push({
              kind: 'run',
              role: node.role || '',
              duration: positive(node.duration),
              distance: null,
              v: null,
              percent: null,
              hr: node.mode === 'heart' ? value : null,
              zone: node.mode === 'zone' ? value - 1 : null,
              ecoZone: node.ecoZone,
            });
            continue;
          }
          const v =
            node.mode === 'pace'
              ? 3600 / positive(node.value)
              : node.mode === 'offset'
                ? offset(vam, node.value)
                : atPercent(vam, node.value);
          const duration = node.distance
            ? positive(node.distance) / (v / 3.6)
            : positive(node.duration);
          blocks.push({
            kind: 'run',
            role: node.role || '',
            duration,
            distance: (duration * v) / 3.6,
            v,
            percent: vam ? (v / vam) * 100 : null,
            ecoZone: node.ecoZone,
            zone: thresholds ? (v < thresholds[0] ? 0 : v <= thresholds[1] ? 1 : 2) : null,
          });
        }
      }
    }
  }
  walk(tree);
  if (!blocks.length) throw Error('Añade al menos un tramo con sus datos.');
  const duration = blocks.reduce((a, b) => a + b.duration, 0),
    knownDistance = blocks.reduce((a, b) => a + (b.distance ?? 0), 0),
    distance = blocks.some((b) => b.distance === null) ? null : knownDistance,
    rest = blocks.filter((b) => b.kind === 'rest').reduce((a, b) => a + b.duration, 0);
  if (duration > 86400) throw Error('La sesión supera 24 horas.');
  return {
    blocks,
    duration,
    distance,
    knownDistance,
    unassigned: blocks
      .filter((b) => b.kind === 'run' && b.zone === null)
      .reduce((a, b) => a + b.duration, 0),
    meanIntensity: blocks.some((b) => b.kind === 'run' && b.percent === null)
      ? null
      : blocks.filter((b) => b.kind === 'run').reduce((a, b) => a + b.duration * b.percent, 0) /
        (duration - rest || 1),
    ecoTimes: blocks
      .filter((b) => b.kind === 'run')
      .every((b) => Number.isInteger(b.ecoZone) && b.ecoZone >= 0 && b.ecoZone < 8)
      ? Array.from({ length: 8 }, (_, z) =>
          blocks
            .filter((b) => b.kind === 'run' && b.ecoZone === z)
            .reduce((a, b) => a + b.duration / 60, 0),
        )
      : null,
    rest,
    run: duration - rest,
    effectivePace: distance ? pace(distance / 1000 / ((duration - rest) / 3600)) : null,
    overallPace: distance ? duration / (distance / 1000) : null,
    zones: thresholds
      ? [0, 1, 2].map((z) => blocks.filter((b) => b.zone === z).reduce((a, b) => a + b.duration, 0))
      : null,
  };
}
