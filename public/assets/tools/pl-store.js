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
  return data;
}
