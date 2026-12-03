export let temporary = false;
let memory;
const db = new Promise((resolve, reject) => {
  const request = indexedDB.open('viveconuve-performance-lab', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('data');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
}).catch(() => {
  temporary = true;
  return null;
});
export async function read() {
  const connection = await db;
  if (!connection) return structuredClone(memory);
  return new Promise((resolve, reject) => {
    const request = connection.transaction('data').objectStore('data').get('state');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function write(value) {
  const connection = await db;
  if (!connection) {
    memory = structuredClone(value);
    return;
  }
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction('data', 'readwrite');
    transaction.objectStore('data').put(value, 'state');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}
export const blank = () => ({
  schema: 1,
  profile: {
    name: '',
    age: '',
    height: '',
    weight: '',
    sport: '',
    device: '',
    sensor: '',
    race: '',
    raceDate: '',
    goal: '',
    rest: '',
    max: '',
    vo: '',
    kind: 'unknown',
    theme: 'light',
  },
  tests: [],
  field: [],
  loads: [],
  races: [],
  zones: [],
  activities: [],
  extras: [],
  reference: null,
});
export function parseBackup(input) {
  if (typeof input !== 'string' || input.length > 64 * 1024 * 1024)
    throw Error('Copia demasiado grande (máximo 64 MiB).');
  const data = JSON.parse(input, (key, value) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('Copia incompatible.');
    return value;
  });
  if (data && typeof data === 'object' && data.extras === undefined) data.extras = [];
  if (
    data?.schema !== 1 ||
    !data.profile ||
    typeof data.profile !== 'object' ||
    Array.isArray(data.profile)
  )
    throw new Error('Copia incompatible.');
  for (const key of ['tests', 'field', 'loads', 'races', 'zones', 'activities', 'extras']) {
    if (
      !Array.isArray(data[key]) ||
      data[key].some((item) => !item || typeof item !== 'object' || Array.isArray(item))
    )
      throw new Error('Copia incompleta.');
  }
  if (
    data.tests.some(
      (t) =>
        typeof t.id !== 'string' ||
        !t.raw ||
        typeof t.raw.date !== 'string' ||
        !Number.isFinite(t.result?.speed) ||
        !Array.isArray(t.result.warnings) ||
        !t.result.recovery,
    ) ||
    data.loads.some(
      (t) =>
        !t.raw ||
        !Array.isArray(t.minutes) ||
        t.minutes.length !== 8 ||
        t.minutes.some((n) => !Number.isFinite(n) || n < 0),
    ) ||
    data.field.some((t) => !t.raw || !t.result || typeof t.raw.date !== 'string') ||
    data.races.some((t) => !t.result) ||
    data.activities.some((t) => !Array.isArray(t.points))
  )
    throw new Error('Registros incompatibles.');
  if (data.extras.some((r) => !r.fields || !r.results || typeof r.date !== 'string'))
    throw Error('Herramientas incompatibles.');
  if (data.reference != null) {
    const r = data.reference;
    if (
      !Number.isFinite(r.original) ||
      r.original <= 0 ||
      r.original > 45 ||
      typeof r.adjustment !== 'string' ||
      !['speed', 'minsec', 'percent'].includes(r.adjustMode) ||
      (r.testId != null && typeof r.testId !== 'string')
    )
      throw Error('Referencia de trabajo incompatible.');
  }
  const object = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const date = (v) =>
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v.slice(0, 10) + 'T12:00:00Z').toISOString().slice(0, 10) === v.slice(0, 10);
  if (
    data.tests.some(
      (t) =>
        !date(t.raw.date) ||
        !object(t.result.recovery) ||
        t.result.warnings.some((w) => typeof w !== 'string'),
    ) ||
    data.field.some((t) => !object(t.result) || !date(t.raw.date)) ||
    data.loads.some((t) => !date(t.raw.date)) ||
    data.races.some(
      (t) => !object(t.raw) || !date(t.raw.date) || !Number.isFinite(t.result.total),
    ) ||
    data.zones.some((t) => typeof t.name !== 'string') ||
    data.activities.some(
      (t) =>
        typeof t.name !== 'string' ||
        !Array.isArray(t.laps) ||
        !Array.isArray(t.notes) ||
        t.points.some((p) => !object(p) || !Number.isFinite(p.t)),
    ) ||
    data.extras.some((t) => !object(t.fields) || !object(t.results) || !date(t.date))
  )
    throw Error('Registros incompatibles.');
  if (
    !['unknown', 'provisional', 'historical', 'lab'].includes(data.profile.kind) ||
    !['light', 'dark'].includes(data.profile.theme)
  )
    throw Error('Perfil incompatible.');
  return data;
}
