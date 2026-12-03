import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/assets/tools/lab-core.js';
import { parseSession, evaluateSession } from '../public/assets/tools/lab-session.js';
import { models } from '../public/assets/tools/lab-models.js';
import { loadHistory, recoveryComparable } from '../public/assets/tools/lab-history-model.js';
import { vdot, vdotTime, resistanceZones } from '../public/assets/tools/lab-performance-models.js';
import { banister } from '../public/assets/tools/lab-cardio-models.js';
import { hyroxScenario } from '../public/assets/tools/lab-hyrox.js';
import { parseBackup } from '../public/assets/tools/lab-backup.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
test('Daniels/Gilbert VDOT preserves reference performances and its published units', () => {
  const index = vdot(5000, 1200);
  assert.ok(index > 49.7 && index < 49.9);
  near(vdotTime(5000, index), 1200);
  for (const d of [1500, 3000, 10000, 21097.5, 42195]) near(vdot(d, vdotTime(d, index)), index);
  assert.throws(() => vdotTime(1000, index));
  assert.throws(() => vdotTime(50000, index));
  assert.deepEqual(
    resistanceZones.map((z) => z[0]),
    ['R0', 'R1', 'R2', 'R3', 'R3+', 'R4', 'R5', 'R6'],
  );
  assert.deepEqual(resistanceZones[4].slice(1, 3), [100, 100]);
  assert.equal(resistanceZones[7][1], 160);
});
test('original ECOs transition factors are added to modality, never indiscriminately multiplied', () => {
  const times = [10, 0, 0, 5, 0, 0, 0, 0];
  near(C.ecos(times, 'run', true), 34.5);
  near(C.ecos(times, 'bike', true), 18);
  assert.throws(() => C.ecos(times, 'swim', true));
});
test('Banister applies the selected empirical model and checks physiological ordering', () => {
  near(banister(60, 148, 50, 190, 'male'), 60 * 0.7 * 0.64 * Math.exp(1.92 * 0.7));
  near(banister(60, 148, 50, 190, 'female'), 60 * 0.7 * 0.86 * Math.exp(1.67 * 0.7));
  near(banister(60, 50, 50, 190, 'male'), 0);
  assert.throws(() => banister(60, 200, 50, 190, 'male'));
  assert.throws(() => banister(60, 148, 50, 190, ''));
  assert.throws(() => C.heart(NaN, 50, 0.7));
});
test('HYROX sums explicit runs, work and Roxzone once and computes the required pace', () => {
  const r = hyroxScenario(Array(8).fill(330), Array(8).fill(180), 240, 4200);
  near(r.total, 4320);
  near(r.requiredPace, 315);
  near(r.delta, 120);
  assert.equal(hyroxScenario(Array(8).fill(330), Array(8).fill(180), 240, 1000).requiredPace, null);
  assert.throws(() => hyroxScenario(Array(7).fill(330), Array(8).fill(180), 240));
  assert.throws(() => hyroxScenario(Array(8).fill(330), Array(8).fill(180), NaN));
});
test('FC or zone prescriptions preserve unknown distance instead of generating zero results', () => {
  const r = evaluateSession(parseSession('Calentamiento: 1 minuto a FC 150'), null);
  near(r.duration, 60);
  assert.equal(r.distance, null);
  assert.equal(r.effectivePace, null);
  assert.equal(r.meanIntensity, null);
  const z = evaluateSession(parseSession('2 minutos a zona 2'), 15, [10, 13]);
  near(z.zones[1], 120);
  assert.equal(z.distance, null);
  assert.throws(() => evaluateSession(parseSession('2 minutos a zona 2'), 15));
  const t = evaluateSession(
    [{ kind: 'run', duration: 60, mode: 'percent', value: 100, ecoZone: 0 }],
    15,
  );
  near(t.ecoTimes[0], 1);
});
test('backup import validates schema, known fields, size and non-finite or prototype payloads', () => {
  const allowed = new Set(['lab-known']);
  const record = {
    version: 1,
    date: '2026-01-01T12:00:00Z',
    fields: { 'lab-known': '15' },
    reference: { v: 15, protocol: 'known' },
    working: 15,
  };
  assert.equal(
    parseBackup(JSON.stringify({ current: record, history: [] }), allowed)[0].fields['lab-known'],
    '15',
  );
  assert.throws(() =>
    parseBackup(
      '{"current":{"version":1,"date":"2026-01-01","fields":{"__proto__":"x"}}}',
      allowed,
    ),
  );
  assert.throws(() =>
    parseBackup(JSON.stringify([{ ...record, fields: { unknown: '1' } }]), allowed),
  );
  assert.throws(() =>
    parseBackup('[{"version":1,"date":"2026-01-01","fields":{},"working":1e309}]', allowed),
  );
});
test('historical load preserves missing days and computes monotony only for seven observed dates', () => {
  const records = Array.from({ length: 7 }, (_, i) => ({
    fields: { 'lab-load-date': `2026-01-${String(5 + i).padStart(2, '0')}` },
    load: { method: 'session-RPE', value: i * 100 },
  }));
  const full = loadHistory(records);
  assert.equal(full.weeks.length, 1);
  near(full.weeks[0].total, 2100);
  near(full.weeks[0].monotony, 1.5);
  near(full.weeks[0].strain, 3150);
  assert.equal(full.months[0][1], 2100);
  assert.equal(loadHistory(records.slice(1)).weeks[0].monotony, null);
  assert.equal(
    loadHistory(records.map((r) => ({ ...r, load: { method: 'session-RPE', value: 100 } })))
      .weeks[0].monotony,
    null,
  );
  assert.equal(
    loadHistory([
      { fields: { 'lab-date': '2026-01-05' }, load: { method: 'session-RPE', value: 100 } },
    ]).days.length,
    0,
  );
  assert.equal(
    loadHistory([
      { fields: { 'lab-load-date': '2026-99-99' }, load: { method: 'session-RPE', value: 100 } },
    ]).days.length,
    0,
  );
});
test('recovery comparisons require explicit matching recovery type and protocol', () => {
  const a = { fields: { 'lab-recovery-type': 'Pasiva', 'lab-recovery-protocol': 'Sentado' } };
  assert.ok(recoveryComparable(a, a));
  assert.ok(
    !recoveryComparable(a, {
      fields: { 'lab-recovery-type': 'Activa', 'lab-recovery-protocol': 'Sentado' },
    }),
  );
  assert.ok(!recoveryComparable({ fields: {} }, { fields: {} }));
});
test('VO2 models enforce their own protocol and never share inputs implicitly', () => {
  near(C.cooper(2500, 720), 44.5895);
  assert.throws(() => C.cooper(1250, 300));
  near(C.uth(190, 50), 58.14);
  assert.throws(() => C.uth(50, 60));
  near(C.masFromPeak(20), 19.004);
});
test('two-result power projection fits its anchors without a default exponent', () => {
  const d1 = 5000,
    t1 = 1200,
    d2 = 10000,
    t2 = t1 * 2 ** 1.07;
  near(C.powerPrediction(d1, t1, d2, t2, d1).time, t1);
  near(C.powerPrediction(d1, t1, d2, t2, d2).time, t2);
  near(C.powerPrediction(d1, t1, d2, t2, 21097.5).exponent, 1.07);
  assert.throws(() => C.powerPrediction(5000, 1200, 5000, 1300, 10000));
});
test('pace, speed, percent and splits agree across a synthetic range', () => {
  for (let v = 3; v <= 40; v += 0.25) {
    near(3600 / C.pace(v), v);
    near(C.speed(1000, C.pace(v)), v);
    near(C.atPercent(v, 80), v * 0.8);
    near(C.constantRace(400, v), C.pace(v) * 0.4);
  }
  near(C.offset(15, 30), 3600 / 270);
  near(C.offset(15, -10), 3600 / 230);
  near(C.adjustment(15, 'percent', -10), 13.5);
  near(C.adjustment(15, 'pace', 300), 12);
  assert.throws(() => C.offset(15, -240));
});
test('strict number and duration validation rejects blanks, infinities and invalid seconds', () => {
  near(C.number('12,5'), 12.5);
  near(C.seconds('1:02:03'), 3723);
  near(C.seconds('5,5'), 330);
  assert.equal(C.clock(3599.8), '1:00:00');
  for (const s of ['', 'NaN', 'Infinity', '1e4', '<script>', '1,2.3'])
    assert.throws(() => C.number(s));
  for (const s of ['0:00', '5:60', '-1', '1:60:00', '']) assert.throws(() => C.seconds(s));
  for (const n of [0, -1, Infinity, NaN]) assert.throws(() => C.pace(n));
});
test('independent cardiovascular and load models retain their units', () => {
  near(C.heart(190, 50, 0.7), 148);
  assert.throws(() => C.heart(50, 60, 0.5));
  const r = C.recovery(180, [
    [30, 160],
    [60, 140],
    [120, 120],
  ]);
  assert.deepEqual(
    r.map((p) => p.drop),
    [20, 40, 60],
  );
  near(r[1].percent, (40 / 180) * 100);
  near(C.sessionRpe(60, 7), 420);
  near(C.ecos([10, 0, 0, 5, 0, 0, 0, 0], 'run'), 30);
  near(C.ecos([10, 0, 0, 5, 0, 0, 0, 0], 'swim'), 22.5);
  near(C.ecos([10, 0, 0, 5, 0, 0, 0, 0], 'bike'), 15);
  near(C.edwards([10, 10, 10, 10, 10]), 150);
  assert.throws(() => C.sessionRpe(30, 11));
  assert.throws(() => C.ecos([1, 2], 'run'));
});
test('critical speed recovers synthetic slope/intercept and rejects incompatible trials', () => {
  const r = C.critical([
    { t: 180, d: 920 },
    { t: 420, d: 1880 },
    { t: 720, d: 3080 },
  ]);
  near(r.cs, 4);
  near(r.dp, 200);
  near(r.r2, 1);
  near(r.error, 0);
  assert.throws(() =>
    C.critical([
      { t: 180, d: 1000 },
      { t: 180, d: 1100 },
      { t: 500, d: 3000 },
    ]),
  );
  assert.throws(() =>
    C.critical([
      { t: 180, d: 600 },
      { t: 420, d: 1600 },
      { t: 720, d: 3000 },
    ]),
  );
  assert.throws(() =>
    C.critical([
      { t: 60, d: 500 },
      { t: 400, d: 1800 },
      { t: 700, d: 3000 },
    ]),
  );
});
test('deterministic parser understands the requested Spanish workout and requires review of unknown clauses', () => {
  const raw =
    '10 minutos a VAM +120 segundos. Cuatro rondas de un minuto a VAM +90 segundos y treinta segundos a VAM +50 segundos. Recuperación de noventa segundos. Cinco rondas de dos minutos a VAM +90 segundos, un minuto a VAM +60 segundos y un minuto a VAM +40 segundos';
  // Commas inside a round are accepted as sequence separators, never silently dropped.
  const tree = parseSession(raw);
  const r = evaluateSession(tree, 15, [10, 13]);
  near(r.duration, 2250);
  near(r.rest, 90);
  assert.equal(r.blocks.length, 25);
  assert.equal(tree[1].repeat, 4);
  assert.equal(tree[3].children.length, 3);
  const faster = evaluateSession(tree, 16);
  near(r.duration, faster.duration);
  assert.ok(faster.distance > r.distance);
  assert.throws(() => parseSession('10 minutos suaves sin especificar intensidad'));
  assert.throws(() => parseSession('10 minutos a VAM +120 segundos. Haz lo que quieras'));
});
test('nested sessions, distance blocks and three zones do not manufacture data', () => {
  const tree = [
    {
      repeat: 2,
      children: [
        {
          repeat: 3,
          children: [
            { kind: 'run', distance: 400, mode: 'percent', value: 100 },
            { kind: 'rest', duration: 30 },
          ],
        },
      ],
    },
  ];
  const r = evaluateSession(tree, 15);
  near(r.distance, 2400);
  near(r.rest, 180);
  assert.equal(r.zones, null);
  near(evaluateSession(parseSession('400 metros a 100 % VAM'), 15).duration, 96);
  assert.throws(() => C.threeZones(12, 10));
  assert.throws(() =>
    evaluateSession([{ kind: 'run', duration: 60, mode: 'bogus', value: 90 }], 15),
  );
});
test('scientific model metadata always includes scope, units, protocol, provenance and version', () => {
  for (const m of models)
    for (const key of [
      'author',
      'year',
      'url',
      'variables',
      'units',
      'protocol',
      'population',
      'formula',
      'limitations',
      'version',
    ])
      assert.ok(m[key], `${m.id}: ${key}`);
  assert.equal(new Set(models.map((m) => m.id)).size, models.length);
});
