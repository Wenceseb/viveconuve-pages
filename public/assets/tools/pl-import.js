import { num, bpm, positive } from './pl-engine.js';
const member = (node, name) => Array.from(node?.children ?? []).find((el) => el.localName === name);
const val = (node, ...path) => path.reduce(member, node)?.textContent;
const descend = (node, name) => node.getElementsByTagNameNS('*', name);
const value = (node, name) => num(descend(node, name)[0]?.textContent);
const date = (s) => {
  const t = Date.parse(s);
  return Number.isFinite(t) ? t / 1000 : null;
};
const radians = (d) => (d * Math.PI) / 180;
function geodesic(a, b) {
  if ([a.lat, a.lon, b.lat, b.lon].some((v) => v == null)) return null;
  const x =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lon - a.lon) / 2) ** 2;
  return 6371008.8 * 2 * Math.asin(Math.sqrt(Math.min(1, x)));
}
function xmlActivity(raw, format) {
  const doc = new DOMParser().parseFromString(raw, 'application/xml');
  if (
    descend(doc, 'parsererror').length ||
    doc.doctype ||
    doc.documentElement.localName !== (format === 'gpx' ? 'gpx' : 'TrainingCenterDatabase')
  )
    throw Error('Archivo XML inválido.');
  const points = [];
  const laps = [];
  const groups = descend(doc, format === 'gpx' ? 'trkseg' : 'Lap');
  for (const [group, track] of Array.from(groups).entries()) {
    if (format === 'tcx')
      laps.push({
        start: date(track.getAttribute('StartTime')),
        seconds: num(val(track, 'TotalTimeSeconds')),
        distance: num(val(track, 'DistanceMeters')),
      });
    for (const p of descend(track, format === 'gpx' ? 'trkpt' : 'Trackpoint')) {
      const gpx = format === 'gpx';
      points.push({
        group,
        t: date(val(p, gpx ? 'time' : 'Time')),
        d: num(val(p, 'DistanceMeters')),
        s: value(p, 'Speed'),
        hr: gpx ? value(p, 'hr') : num(val(p, 'HeartRateBpm', 'Value')),
        alt: value(p, gpx ? 'ele' : 'AltitudeMeters'),
        cad: value(p, gpx ? 'cad' : 'Cadence') ?? value(p, 'RunCadence'),
        power: value(p, 'Watts') ?? value(p, 'power'),
        lat: gpx ? num(p.getAttribute('lat')) : num(val(p, 'Position', 'LatitudeDegrees')),
        lon: gpx ? num(p.getAttribute('lon')) : num(val(p, 'Position', 'LongitudeDegrees')),
      });
    }
  }
  return { points, laps };
}
function csvActivity(raw) {
  const first = raw.trimStart().split(/\r?\n/, 1)[0];
  const sep = first.includes(';') ? ';' : ',';
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i <= raw.length; i++) {
    const ch = raw[i] ?? '\n';
    if (ch === '"') {
      if (quoted && raw[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === sep || ch === '\n')) {
      row.push(cell.trim());
      cell = '';
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += ch;
  }
  if (quoted) throw Error('Comillas CSV sin cerrar.');
  const header = rows.shift()?.map((s) => s.replace(/^\uFEFF/, '').toLowerCase()) ?? [];
  const offset = header.indexOf('seconds'),
    stamp = header.indexOf('timestamp');
  if (offset < 0 && stamp < 0)
    throw Error('El CSV necesita seconds o timestamp. Consulta el esquema en README.');
  return {
    laps: [],
    points: rows.map((row) => {
      const get = (k) => num(row[header.indexOf(k)]);
      return {
        group: 0,
        t: offset >= 0 ? num(row[offset]) : date(row[stamp]),
        d: get('distance_m'),
        s: get('speed_mps'),
        hr: get('hr_bpm'),
        alt: get('elevation_m'),
        cad: get('cadence_rpm'),
        power: get('power_w'),
        lat: get('latitude'),
        lon: get('longitude'),
      };
    }),
  };
}
export function fitActivity(bytes) {
  const v = new DataView(bytes),
    header = v.byteLength >= 12 ? v.getUint8(0) : 0;
  if (header < 12 || header > v.byteLength || v.getUint32(8, false) !== 0x2e464954)
    throw Error('Cabecera FIT inválida.');
  let pos = header;
  const end = pos + v.getUint32(4, true);
  if (end > v.byteLength) throw Error('FIT incompleto.');
  const defs = new Map(),
    points = [],
    laps = [],
    events = [];
  let lastTime = null;
  function requireBytes(n) {
    if (pos + n > end) throw Error('Registro FIT incompleto.');
  }
  function readField(field, little) {
    requireBytes(field.len);
    const base = field.base & 31;
    const map = {
      0: [1, 'getUint8', 255],
      1: [1, 'getInt8', 127],
      2: [1, 'getUint8', 255],
      3: [2, 'getInt16', 32767],
      4: [2, 'getUint16', 65535],
      5: [4, 'getInt32', 2147483647],
      6: [4, 'getUint32', 4294967295],
      8: [4, 'getFloat32', NaN],
      9: [8, 'getFloat64', NaN],
      10: [1, 'getUint8', 0],
      11: [2, 'getUint16', 0],
      12: [4, 'getUint32', 0],
      13: [1, 'getUint8', 255],
    };
    const info = map[base];
    const value = info && field.len >= info[0] ? v[info[1]](pos, little) : null;
    pos += field.len;
    return Number.isFinite(value) && value !== info?.[2] ? value : null;
  }
  while (pos < end) {
    const head = v.getUint8(pos++),
      compressed = Boolean(head & 128),
      local = compressed ? (head >> 5) & 3 : head & 15;
    if (!compressed && head & 64) {
      requireBytes(5);
      pos++;
      const little = v.getUint8(pos++) === 0,
        global = v.getUint16(pos, little);
      pos += 2;
      const count = v.getUint8(pos++),
        fields = [];
      requireBytes(count * 3);
      for (let i = 0; i < count; i++) {
        fields.push({ id: v.getUint8(pos), len: v.getUint8(pos + 1), base: v.getUint8(pos + 2) });
        pos += 3;
      }
      let dev = 0;
      if (head & 32) {
        requireBytes(1);
        const n = v.getUint8(pos++);
        requireBytes(n * 3);
        for (let i = 0; i < n; i++) {
          dev += v.getUint8(pos + 1);
          pos += 3;
        }
      }
      defs.set(local, { little, global, fields, dev });
      continue;
    }
    const def = defs.get(local);
    if (!def) throw Error('Mensaje FIT sin definición previa.');
    const data = {};
    for (const f of def.fields) {
      if (compressed && f.id === 253) {
        if (lastTime != null) {
          const offset = head & 31;
          data[253] = lastTime - (lastTime % 32) + offset;
          if (offset < lastTime % 32) data[253] += 32;
        }
        continue;
      }
      data[f.id] = readField(f, def.little);
    }
    requireBytes(def.dev);
    pos += def.dev;
    if (data[253] != null) lastTime = data[253];
    const time = (k) => (data[k] == null ? null : data[k] + 631065600);
    const scaled = (k, s, o = 0) => (data[k] == null ? null : data[k] / s - o);
    if (def.global === 20)
      points.push({
        group: 0,
        t: time(253),
        d: scaled(5, 100),
        s: scaled(73, 1000) ?? scaled(6, 1000),
        hr: data[3] ?? null,
        alt: scaled(78, 5, 500) ?? scaled(2, 5, 500),
        cad: data[4] ?? null,
        power: data[7] ?? null,
        lat: scaled(0, 2 ** 31 / 180),
        lon: scaled(1, 2 ** 31 / 180),
      });
    if (def.global === 19)
      laps.push({ start: time(2), seconds: scaled(7, 1000), distance: scaled(9, 100) });
    if (def.global === 21)
      events.push({ t: time(253), event: data[0] ?? null, type: data[1] ?? null });
  }
  return { points, laps, events };
}
export function normalizeActivity(parsed) {
  const notes = new Set(),
    points = [];
  let cumulative = 0,
    previous = null,
    anchor = null,
    ascent = 0;
  for (const record of parsed.points) {
    if (record.t == null) {
      notes.add('Hay registros sin tiempo.');
      continue;
    }
    anchor ??= record.t;
    const t = record.t - anchor,
      dt = previous ? t - previous.t : null;
    const same = previous && record.group === previous.group;
    if (previous && (dt <= 0 || dt > 15 || !same))
      notes.add('Pausas, segmentos o tiempos discontinuos.');
    let d = record.d;
    if (d == null && previous && same) {
      const delta = geodesic(previous, record);
      if (delta != null) {
        cumulative += delta;
        d = cumulative;
        notes.add('Distancia derivada de coordenadas, sensible al GPS.');
      }
    }
    if (d == null && !previous && record.lat != null) d = 0;
    if (d == null && previous && !same && record.lat != null) d = cumulative;
    if (d != null) cumulative = d;
    const dx = same && d != null && previous.d != null ? d - previous.d : null;
    const speed = record.s ?? (dt > 0 && dx != null && dx >= 0 ? dx / dt : null);
    if (dx < 0 || speed > 12.5 || speed < 0) notes.add('Hay saltos o velocidades atípicas.');
    if (record.hr != null && !bpm(record.hr)) notes.add('Hay valores cardíacos fuera de rango.');
    if (same && dt > 0 && dt <= 15 && record.alt != null && previous.alt != null)
      ascent += Math.max(0, record.alt - previous.alt);
    const p = { ...record, t, d, s: speed };
    points.push(p);
    previous = p;
  }
  if (points.length < 2) throw Error('Se necesitan al menos dos registros con tiempo.');
  if (points.some((p) => p.d == null)) notes.add('Distancia incompleta.');
  if (points.some((p) => p.hr == null)) notes.add('Frecuencia cardíaca incompleta.');
  return {
    ...parsed,
    points,
    anchor,
    notes: [...notes],
    ascent: points.some((p) => p.alt != null) ? ascent : null,
  };
}
export async function readActivity(file) {
  if (file.size > 12 * 1024 * 1024) throw Error('El tamaño máximo por archivo es 12 MiB.');
  const format = file.name.split('.').at(-1).toLowerCase();
  const original = await file.arrayBuffer();
  const raw = new TextDecoder().decode(original);
  let parsed;
  if (format === 'fit') parsed = fitActivity(original);
  else if (format === 'csv') parsed = csvActivity(raw);
  else if (format === 'gpx' || format === 'tcx') parsed = xmlActivity(raw, format);
  else throw Error('Usa FIT, TCX, GPX o CSV.');
  const data = new Uint8Array(original);
  let binary = '';
  for (let i = 0; i < data.length; i += 8192)
    binary += String.fromCharCode(...data.subarray(i, i + 8192));
  return { ...normalizeActivity(parsed), name: file.name, format, original: btoa(binary) };
}
export function selectInterval(activity, start, duration = 300) {
  if (num(start) == null || start < 0 || !positive(duration))
    throw Error('Introduce un inicio y una duración válidos.');
  const end = Number(start) + Number(duration);
  let from = null,
    to = null;
  const p = activity.points;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i],
      b = p[i + 1];
    if (a.t <= start && b.t >= start) from = i;
    if (to == null && a.t <= end && b.t >= end) to = i;
  }
  if (from == null || to == null || to < from)
    throw Error('El intervalo queda fuera de la actividad.');
  const local = p.slice(from, to + 2);
  if (
    local.some(
      (v, i) =>
        i &&
        (v.t <= local[i - 1].t ||
          v.t - local[i - 1].t > 15 ||
          v.group !== local[i - 1].group ||
          v.d == null ||
          local[i - 1].d == null ||
          v.d < local[i - 1].d ||
          (v.d - local[i - 1].d) / (v.t - local[i - 1].t) > 12.5),
    )
  )
    throw Error('El intervalo contiene discontinuidades o distancia inválida.');
  const stops = (activity.events ?? []).filter(
    (event) => event.event === 0 && [1, 4, 8, 9].includes(event.type),
  );
  if (
    stops.some(
      (event) => event.t >= activity.anchor + Number(start) && event.t < activity.anchor + end,
    )
  )
    throw Error('El FIT registra una pausa de cronómetro en este intervalo.');
  const interpolate = (a, b, t) => a.d + ((b.d - a.d) * (t - a.t)) / (b.t - a.t);
  const distance = interpolate(p[to], p[to + 1], end) - interpolate(p[from], p[from + 1], start);
  if (!positive(distance)) throw Error('Intervalo sin distancia positiva.');
  const series = local.filter((v) => v.t >= start && v.t <= end);
  let weighted = 0,
    time = 0,
    lastWeighted = 0,
    lastTime = 0;
  for (let i = 1; i < local.length; i++) {
    const a = local[i - 1],
      b = local[i];
    if (!bpm(a.hr) || !bpm(b.hr)) continue;
    const left = Math.max(a.t, Number(start)),
      right = Math.min(b.t, end);
    const integrate = (x, y) =>
      Math.max(0, y - x) * (a.hr + ((b.hr - a.hr) * ((x + y) / 2 - a.t)) / (b.t - a.t));
    time += Math.max(0, right - left);
    weighted += integrate(left, right);
    const last = Math.max(left, end - 60);
    lastTime += Math.max(0, right - last);
    lastWeighted += integrate(last, right);
  }
  const max = series.reduce((max, v) => Math.max(max, bpm(v.hr) ?? 0), 0);
  const a = p[to],
    b = p[to + 1];
  const finish = bpm((a.t === end ? a : b.t === end ? b : {}).hr);
  return {
    distance,
    duration,
    mean: time >= duration - 1e-6 ? weighted / time : null,
    peak: max || null,
    end: finish,
    lastMinute: lastTime >= Math.min(60, duration) - 1e-6 ? lastWeighted / lastTime : null,
  };
}
