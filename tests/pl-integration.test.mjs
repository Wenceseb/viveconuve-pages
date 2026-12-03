import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import * as E from '../public/assets/tools/pl-engine.js';
import {
  work,
  setManual,
  activeVam,
  referenceSpeed,
  setTestWork,
  heartReference,
  populationEstimates,
  prescriptionRows,
  cardiacProfile,
} from '../public/assets/tools/pl-reference.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
test('direct VAM, pace, adjustments and offsets preserve the original test', () => {
  setManual('minsec', '4:00');
  near(activeVam({}), 15);
  near(referenceSpeed('speed', '14,4'), 14.4);
  assert.equal(referenceSpeed('minsec', '4:60'), null);
  near(referenceSpeed('offset', '40', 15), 3600 / 280);
  near(referenceSpeed('offset', '-40', 15), 18);
  assert.equal(referenceSpeed('offset', '-240', 15), null);
  const result = E.evaluate({ distance: 1250, duration: 300, protocol: 'on' }),
    record = structuredClone(result);
  setTestWork({}, result);
  work.adjustMode = 'speed';
  work.adjustment = '14';
  near(activeVam({}), 14);
  near(work.vo, record.vo);
  assert.deepEqual(result, record);
  work.adjustMode = 'percent';
  work.adjustment = '-10';
  near(activeVam({}), 13.5);
  work.adjustment = '';
  setManual('speed', '');
  assert.equal(activeVam({}, 15), null);
});
test('population thresholds, FC and reserve have independent original percentages', () => {
  const values = populationEstimates(15, { reference: 190, rest: 50, reserve: 140 });
  assert.deepEqual(
    values.map((x) => [x.lo, x.hi]),
    [
      [59, 65],
      [72, 74],
      [84, 87],
    ],
  );
  near(values[0].speed.min, 8.85);
  near(values[0].speed.max, 9.75);
  near(values[0].central, 9.3);
  near(values[1].speed.min, 10.8);
  near(values[2].speed.max, 13.05);
  near(values[0].heartRange.min, 146.3);
  near(values[0].reserveRange.min, 145.2);
  const p = prescriptionRows('pallares', 15, { reference: 190, rest: 50, reserve: 140 });
  assert.equal(p.length, 8);
  assert.equal(p.at(-1)[1], '>160 %');
  assert.equal(p[5][5], '—');
  assert.equal(p[7][8], 'No publicado');
  const c = prescriptionRows('cerezuela', 15, { reference: 190, rest: 50, reserve: 140 });
  assert.equal(c.length, 5);
  assert.equal(c[4][4], '>95');
  assert.equal(populationEstimates(15)[0].heartRange, null);
});
test('measured laboratory reference retains priority; mean FC never sets max', () => {
  work.cardiacContext = 'manual';
  work.rawHeart = { refmax: '170', refkind: 'provisional', rest: '50' };
  work.heart = null;
  const p = { kind: 'lab', max: '190', rest: '50' };
  assert.equal(cardiacProfile(work.rawHeart, p).max, '190');
  const h = heartReference({ profile: p, tests: [] });
  assert.equal(h.reference, 190);
  assert.equal(h.reserve, 140);
  const r = E.evaluate(
    {
      distance: 1250,
      duration: 300,
      protocol: 'on',
      mean: 160,
      peak: 180,
      end: 175,
      hr30: 160,
      hr60: 140,
      hr300: 100,
    },
    p,
  );
  near(r.meanPct, (160 / 190) * 100);
  near(r.peakPct, (180 / 190) * 100);
  assert.equal(r.recovery[60].delta, 35);
  near(r.recovery[300].percent, (75 / 175) * 100);
});
test('live field test uses its own cardiac inputs and explicit peak consent, not stale dashboard data', () => {
  work.rawHeart = { refmax: '190', refkind: 'historical', rest: '50' };
  const raw = { distance: 1250, duration: 300, protocol: 'on', peak: 180, mean: 160, rest: 60 };
  setTestWork(raw, E.evaluate(raw));
  assert.equal(heartReference({ profile: {}, tests: [] }).reference, null);
  const provisional = { ...raw, usePeak: 'on' };
  const x = E.evaluate(provisional);
  setTestWork(provisional, x);
  const h = heartReference({ profile: {}, tests: [] });
  assert.equal(h.reference, 180);
  assert.equal(h.reserve, 120);
  assert.equal(h.rest, 60);
  near(x.meanPct, (160 / 180) * 100);
  const reference = { ...raw, refmax: 185, refkind: 'historical' };
  setTestWork(reference, E.evaluate(reference, cardiacProfile(reference, {})));
  assert.equal(heartReference({ profile: {}, tests: [] }).reference, 185);
  work.cardiacContext = 'manual';
  assert.equal(heartReference({ profile: {}, tests: [] }).reference, 190);
});
const data = new Map();
globalThis.indexedDB = {
  open() {
    const req = {
      result: {
        transaction() {
          const tx = {
            objectStore: () => ({
              get(key) {
                const r = { result: structuredClone(data.get(key)) };
                queueMicrotask(() => r.onsuccess());
                return r;
              },
              put(value, key) {
                queueMicrotask(() => {
                  data.set(key, structuredClone(value));
                  tx.oncomplete();
                });
              },
            }),
          };
          return tx;
        },
      },
    };
    queueMicrotask(() => req.onsuccess());
    return req;
  },
};
const store = await import('../public/assets/tools/pl-store.js');
test('original storage round trip, backup restoration and clean profile', async () => {
  const state = store.blank();
  assert.ok(
    Object.entries(state.profile)
      .filter(([k]) => !['kind', 'theme'].includes(k))
      .every(([, v]) => v === ''),
  );
  for (const key of ['tests', 'field', 'loads', 'races', 'zones', 'activities'])
    assert.deepEqual(state[key], []);
  state.profile.weight = '76';
  await store.write(state);
  assert.deepEqual(await store.read(), state);
  assert.equal(store.parseBackup(JSON.stringify(await store.read())).profile.weight, '76');
  assert.throws(() => store.parseBackup('{"schema":1,"profile":{}}'), /incompleta/);
  assert.throws(() => store.parseBackup('{"schema":2}'), /incompatible/);
  assert.throws(() => store.parseBackup('{"__proto__":{}}'), /incompatible/);
});
test('corrupt backups cannot replace the archive with broken dates or incomplete activity/race records', () => {
  const reject = (change) => {
    const state = store.blank();
    change(state);
    assert.throws(() => store.parseBackup(JSON.stringify(state)), /incompatible/);
  };
  reject((s) => s.loads.push({ raw: { date: 'invalid' }, minutes: Array(8).fill(0) }));
  reject((s) => s.loads.push({ raw: { date: '2026-02-31' }, minutes: Array(8).fill(0) }));
  reject((s) => s.races.push({ result: { total: 100 } }));
  reject((s) => s.activities.push({ name: 'invalid.csv', points: [] }));
  reject((s) => (s.profile.kind = 'invalid'));
});
test('original offline guarantee is scoped to the Lab and caches all built dependencies', async () => {
  const handlers = new Map(),
    cached = new Map();
  let value;
  const cache = {
    async addAll(paths) {
      for (const p of paths) cached.set(p, await readFile('dist' + p));
    },
    async match(request) {
      return cached.get(typeof request === 'string' ? request : new URL(request.url).pathname);
    },
  };
  const self = {
    location: { origin: 'https://lab.test' },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (name, fn) => handlers.set(name, fn),
  };
  vm.runInNewContext(await readFile('dist/performance-lab-sw.js', 'utf8'), {
    self,
    URL,
    caches: { open: async () => cache, keys: async () => [], delete: async () => {} },
    fetch: () => {
      throw Error('offline');
    },
  });
  handlers.get('install')({
    waitUntil(v) {
      value = v;
    },
  });
  await value;
  assert.ok(cached.size > 30);
  for (const path of cached.keys()) {
    value = null;
    handlers.get('fetch')({
      request: { url: 'https://lab.test' + path, method: 'GET' },
      respondWith(v) {
        value = v;
      },
    });
    assert.ok(await value, path);
  }
  value = null;
  handlers.get('fetch')({
    request: { url: 'https://lab.test/index.html', method: 'GET' },
    respondWith(v) {
      value = v;
    },
  });
  assert.equal(value, null, 'must not intercept the rest of the website');
});
