import test from 'node:test';
import assert from 'node:assert/strict';
import { compareTests } from '../public/assets/tools/pl-daily.js';
import { restoreReference, activeVam, work } from '../public/assets/tools/pl-reference.js';
const record = (id, raw = {}) => ({
  id,
  raw: { duration: '300', ...raw },
  result: { vam: 12, pace: 300, recovery: { 60: { delta: 20 } } },
});
test('comparison distinguishes missing conditions, differences and genuinely matching recovery', () => {
  const a = record('a', { mean: '150', temperature: 0 }),
    b = record('b', { mean: '145', temperature: 0 });
  b.result.vam = 13;
  let result = compareTests(a, b);
  assert.equal(result.metrics[0].delta, 1);
  assert.equal(result.metrics[1].delta, -5);
  assert.equal(result.recoveryComparable, false);
  assert.equal(result.conditions.find((c) => c.label === 'Sensor').status, 'Faltan datos');
  assert.equal(result.conditions.find((c) => c.label === 'Temperatura · °C').initial, 0);
  a.raw.recoveryType = 'Pasiva';
  a.raw.position = 'Sentado';
  b.raw.recoveryType = 'pasiva';
  b.raw.position = 'sentado';
  result = compareTests(a, b);
  assert.equal(result.recoveryComparable, true);
  b.raw.position = 'De pie';
  assert.equal(compareTests(a, b).recoveryComparable, false);
  assert.equal(compareTests(a, a).sameRecord, true);
});
test('saved working reference survives reopening without altering original test or inventing VO2', () => {
  const saved = record('saved');
  saved.result.vo = 41;
  const state = {
    tests: [saved],
    reference: { original: 12, adjustment: '14', adjustMode: 'speed', testId: 'saved' },
  };
  restoreReference(state);
  assert.equal(activeVam(state), 14);
  assert.equal(saved.result.vam, 12);
  assert.equal(work.vo, 41);
  restoreReference({
    tests: [],
    reference: { original: 15, adjustment: '-10', adjustMode: 'percent', testId: null },
  });
  assert.equal(activeVam({}), 13.5);
  assert.equal(work.vo, null);
});
