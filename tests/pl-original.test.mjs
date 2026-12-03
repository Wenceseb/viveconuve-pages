import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../public/assets/tools/pl-engine.js';
import { pallares, cerezuela, scale, rangeText } from '../public/assets/tools/pl-zones.js';
import {
  fitActivity,
  normalizeActivity,
  selectInterval,
  readActivity,
} from '../public/assets/tools/pl-import.js';
const from = (distance, rest) => E.evaluate({ distance, duration: 300, protocol: 'on', ...rest });
for (const [m, v, p] of [
  [1000, 12, '5:00'],
  [1100, 13.2, '4:33'],
  [1200, 14.4, '4:10'],
]) {
  test(m + ' m, 300 s', () => {
    const result = from(m);
    assert.equal(result.vam, v);
    assert.equal(E.clock(result.pace), p);
    assert.equal(result.ms, m / 300);
  });
}
test('conversiones y datos inválidos', () => {
  assert.equal(E.split(400, 12), 120);
  assert.equal(E.pace(0), null);
  assert.equal(E.clock(299.9), '5:00');
  assert.equal(E.clock(-10), '−0:10');
  for (const distance of ['', -1, 0, null, Infinity, 1000000]) assert.throws(() => from(distance));
  assert.equal(from(1000, { duration: 301 }).vam, null);
  assert.equal(from(1000, { protocol: '' }).vam, null);
  assert.equal(E.fieldVo(null), null);
  assert.ok(Math.abs(E.fieldVo(12) - 41.0742384) < 1e-6);
  assert.equal(from(1000, { vo: 40 }).voDifference, from(1000).vo - 40);
});
test('FC desconocida, provisional, histórica, laboratorio', () => {
  const base = {
    distance: 1000,
    duration: 300,
    protocol: 'on',
    peak: 170,
    mean: 140,
    end: 164,
    hr60: 140,
  };
  const unknown = E.evaluate(base);
  assert.equal(unknown.state, 'unknown');
  assert.equal(unknown.peakPct, null);
  assert.equal(unknown.recovery[60].delta, 24);
  assert.equal(unknown.recovery[60].percent, (100 * 24) / 164);
  const prov = E.evaluate({ ...base, usePeak: 'on' });
  assert.equal(prov.state, 'provisional');
  assert.equal(prov.reference, 170);
  assert.equal(prov.reserve, null);
  const high = { kind: 'historical', max: 180, rest: 60 };
  const low = { kind: 'historical', max: 160, rest: 60 };
  assert.equal(E.evaluate(base, high).reference, 180);
  assert.equal(E.evaluate(base, low).reference, 160);
  assert.equal(E.evaluate(base, high).reserve, 120);
  assert.equal(E.evaluate(base, high).meanReserve, (100 * 80) / 120);
  assert.ok(E.evaluate(base, low).warnings.some((s) => s.includes('supera la referencia')));
  assert.equal(E.evaluate({ ...base, historical: 191 }, { kind: 'lab', max: 185 }).reference, 185);
  assert.equal(E.evaluate({ ...base, rest: 200 }, high).reserve, null);
  assert.equal(E.bpm(1000), null);
});
test('zonas conservan los huecos y desigualdades', () => {
  assert.equal(pallares[2].v.max, 85);
  assert.equal(pallares[3].v.min, 90);
  assert.equal(rangeText(cerezuela[4].hr), '>95');
  assert.equal(
    rangeText(scale(cerezuela[0].v, 12), (v) => v.toFixed(2)),
    '5.16–6.72',
  );
  assert.equal(
    rangeText(scale(cerezuela[0].v, 12), (v) => E.clock(E.pace(v)), true),
    '8:56–11:38',
  );
  assert.equal(scale(cerezuela[0].hr, null), null);
  assert.equal(scale(cerezuela[0].res, 100, 60).min, 110);
});
test('ECOs, factores de transición, sRPE', () => {
  assert.equal(E.loadScore([1, 1, 1, 1, 1, 1, 1, 1], 'running'), 90);
  assert.equal(E.loadScore([10, 0, 0, 0, 0, 0, 0, 0], 'swim'), 7.5);
  assert.equal(E.loadScore([10, 0, 0, 0, 0, 0, 0, 0], 'bike', true), 6);
  assert.equal(E.loadScore([10, 0, 0, 0, 0, 0, 0, 0], 'hybrid'), null);
  assert.equal(E.srpe(30, 5), 150);
  assert.equal(E.srpe(30, ''), null);
  assert.equal(E.srpe(30, 0), 0);
});
test('velocidad crítica, deriva y cambios', () => {
  const result = E.critical([
    { s: 120, m: 600 },
    { s: 300, m: 1320 },
    { s: 600, m: 2520 },
  ]);
  assert.equal(result.speed, 14.4);
  assert.equal(result.dPrime, 120);
  assert.equal(result.rmse, 0);
  assert.equal(E.critical([{ s: 120, m: 600 }]), null);
  assert.equal(
    E.critical([
      { s: 120, m: 600 },
      { s: 240, m: 1200 },
      { s: 360, m: 1800 },
    ]),
    null,
  );
  assert.ok(Math.abs(E.drift(12, 120, 12, 150) - 20) < 1e-12);
  assert.equal(E.drift(12, 0, 12, 150), null);
  assert.deepEqual(E.change(10, 12), { delta: 2, pct: 20 });
});
test('HYROX suma parciales y compara escenarios', () => {
  const x = E.hyrox(Array(8).fill(300), Array(8).fill(250), 180, [4800], 280);
  assert.equal(x.total, 4580);
  assert.equal(x.pace, 300);
  assert.equal(x.scenarios[0].margin, 220);
  assert.equal(x.scenarios[0].pace, 327.5);
  assert.equal(x.scenarios[0].stationBudget, 2220);
  assert.equal(x.compromised[0], 20);
  assert.equal(E.hyrox([], [], 0, [4800]), null);
});
test('FIT incompleto se rechaza y CSV parcial conserva datos', async () => {
  assert.throws(() => fitActivity(new ArrayBuffer(6)), /FIT/);
  const file = new File(['seconds,distance_m,hr_bpm\n0,0,120\n5,20,\n10,40,130'], 'prueba.csv');
  const a = await readActivity(file);
  assert.equal(a.points[1].hr, null);
  assert.equal(a.points[1].s, 4);
  assert.ok(a.notes.length);
  assert.equal(selectInterval(a, 0, 10).distance, 40);
  assert.equal(selectInterval(a, 0, 10).mean, null);
  assert.throws(() => selectInterval(a, 0, 300));
  assert.throws(() => normalizeActivity({ points: [{ t: 0 }] }));
});
test('selección interpola distancia y verifica cobertura de FC', () => {
  const points = Array.from({ length: 32 }, (_, i) => ({
    t: i * 10,
    group: 0,
    d: i * 40,
    hr: 140,
  }));
  const a = normalizeActivity({ points, laps: [] });
  assert.deepEqual(selectInterval(a, 5, 300), {
    distance: 1200,
    duration: 300,
    mean: 140,
    peak: 140,
    end: null,
    lastMinute: 140,
  });
  assert.throws(
    () => selectInterval({ ...a, events: [{ t: 150, event: 0, type: 1 }] }, 5, 300),
    /pausa/,
  );
});
test('Cooper usa la regresión original invertida y limita la extrapolación', () => {
  const metres = (0.3138 + 0.0278 * 50) * 1609.344;
  assert.ok(Math.abs(E.cooper(metres) - 50) < 1e-10);
  assert.equal(E.cooper(1200), null);
});
test('FIT con definición de registro y campos estándar', () => {
  const header = Buffer.alloc(12);
  header[0] = 12;
  header.write('.FIT', 8);
  const definition = Buffer.from([0x40, 0, 0, 20, 0, 3, 253, 4, 0x86, 5, 4, 0x86, 3, 1, 2]);
  const record = Buffer.alloc(10);
  record.writeUInt32LE(1000, 1);
  record.writeUInt32LE(10000, 5);
  record[9] = 150;
  header.writeUInt32LE(definition.length + record.length, 4);
  const bytes = Uint8Array.from(Buffer.concat([header, definition, record]));
  const result = fitActivity(bytes.buffer);
  assert.equal(result.points[0].t, 631066600);
  assert.equal(result.points[0].d, 100);
  assert.equal(result.points[0].hr, 150);
});
