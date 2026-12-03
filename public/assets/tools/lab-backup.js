export function validateArchive(value, allowed) {
  if (!Array.isArray(value) || value.length > 100)
    throw Error('Archivo incompatible: máximo 100 registros.');
  let visited = 0;
  function safe(x, depth = 0) {
    if (depth > 18 || ++visited > 100000) throw Error('Archivo demasiado complejo.');
    if (typeof x === 'number' && !Number.isFinite(x))
      throw Error('El archivo contiene valores no finitos.');
    if (x && typeof x === 'object')
      for (const [k, v] of Object.entries(x)) {
        if (['__proto__', 'constructor', 'prototype'].includes(k))
          throw Error('Clave no permitida.');
        safe(v, depth + 1);
      }
  }
  safe(value);
  return value.map((record) => {
    if (
      !record ||
      record.version !== 1 ||
      typeof record.date !== 'string' ||
      !Number.isFinite(Date.parse(record.date)) ||
      !record.fields ||
      typeof record.fields !== 'object' ||
      Array.isArray(record.fields)
    )
      throw Error('Registro incompatible. No se ha modificado el archivo.');
    const fields = {};
    for (const [key, value] of Object.entries(record.fields)) {
      if (!allowed.has(key) || typeof value !== 'string' || value.length > 50000)
        throw Error('Campo no válido en el archivo.');
      fields[key] = value;
    }
    if (
      record.reference &&
      (!Number.isFinite(record.reference.v) || record.reference.v <= 0 || record.reference.v > 100)
    )
      throw Error('Referencia no válida.');
    if (
      record.working !== null &&
      record.working !== undefined &&
      (!Number.isFinite(record.working) || record.working <= 0 || record.working > 100)
    )
      throw Error('VAM de trabajo no válida.');
    return { ...record, fields };
  });
}
export function parseBackup(text, allowed) {
  if (typeof text !== 'string' || text.length > 2000000)
    throw Error('El archivo debe ser JSON de hasta 2 MB.');
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw Error('El archivo no contiene JSON válido.');
  }
  const rows = Array.isArray(raw)
    ? raw
    : raw.history?.length
      ? raw.history
      : raw.current
        ? [raw.current]
        : null;
  return validateArchive(rows, allowed).map((r) => ({
    ...r,
    imported: true,
    notice:
      'Registro recuperado de un archivo. Revisa las entradas y recalcula antes de interpretar los resultados incluidos.',
  }));
}
