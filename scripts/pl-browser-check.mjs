import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const origin = 'http://127.0.0.1:8093',
  dir = '.cache/performance-lab-original';
const server = spawn(process.execPath, ['scripts/serve.mjs'], {
  env: { ...process.env, PORT: '8093' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
const results = [];
try {
  await once(server.stdout, 'data');
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  await mkdir(dir, { recursive: true });
  for (const width of [390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 950 },
      acceptDownloads: true,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage(),
      errors = [],
      external = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (!r.url().startsWith(origin)) external.push(r.url());
    });
    const route = async (hash) => {
      await page.goto(origin + '/performance-lab.html#' + hash);
      await page.locator('#view h2').first().waitFor();
    };
    const fill = async (name, value) =>
      page.locator('#view [name="' + name + '"]').fill(String(value));
    await route('inicio');
    await page.locator('[data-cookie-action="reject"]').click();
    assert.equal(await page.locator('[name=vam]').inputValue(), '');
    for (const r of ['perfil', 'vam', 'ritmos', 'carga', 'hyrox', 'ampliado']) {
      await route(r);
      const values = await page
        .locator(
          '#view input:not([type=checkbox]):not([type=range]):not([type=file]),#view textarea',
        )
        .evaluateAll((ns) => ns.map((n) => [n.name || n.id, n.value]));
      assert.deepEqual(
        values.filter(([, v]) => v !== ''),
        [],
        r + ' must start empty',
      );
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        r + ' page overflow',
      );
    }
    for (const kind of [
      'functional',
      'drift',
      'talk',
      'cooper',
      '1000',
      '3000',
      '5000',
      '10000',
      'critical',
      'lab',
      'lactate',
    ]) {
      await route('campo?tipo=' + kind);
      assert.deepEqual(
        await page
          .locator('#view input,#view textarea')
          .evaluateAll((ns) => ns.filter((n) => n.value !== '').map((n) => n.name)),
        [],
        kind + ' must start empty',
      );
    }
    await route('inicio');
    await fill('vam', '15');
    assert.match(await page.locator('#quick-results').innerText(), /8,85–9,75/);
    await page.getByText('Añadir frecuencia cardíaca', { exact: true }).click();
    await page.getByText('Ajustar VAM de entrenamiento', { exact: true }).click();
    await fill('refmax', '190');
    await page.locator('[name=refkind]').selectOption('historical');
    await fill('rest', '50');
    assert.match(await page.locator('#reference-summary').innerText(), /Reserva: 140/);
    assert.match(await page.locator('#quick-results').innerText(), /146–154/);
    await page.locator('[name=model]').selectOption('pallares');
    assert.match(await page.locator('#quick-results').innerText(), /R6/);
    await fill('adjustment', '14');
    assert.match(await page.locator('#reference-summary').innerText(), /original: 15.*trabajo: 14/);
    await fill('adjustment', '');
    await route('ritmos');
    await page.locator('[name=mode]').selectOption('offset');
    await fill('value', '40');
    assert.match(await page.locator('#pace-result').innerText(), /4:40/);
    assert.match(await page.locator('#pace-result').innerText(), /85,71 % VAM/);
    for (const [k, v] of Object.entries({
      warm: 10,
      cool: 10,
      reps: 4,
      sets: 2,
      distance: 400,
      rest: 60,
      setRest: 120,
      effort: 5,
    }))
      await fill(k, v);
    assert.match(await page.locator('#session-result').innerText(), /3200/);
    const download = page.waitForEvent('download');
    await page.locator('#csv').click();
    assert.match((await download).suggestedFilename(), /\.csv$/);
    await route('vam');
    for (const [k, v] of Object.entries({ distance: 1250, duration: 300, peak: 180, mean: 160 }))
      await fill(k, v);
    await page.locator('[name=protocol]').check();
    assert.match(await page.locator('#live-vam').innerText(), /FC media registrada · lpm\s+160/);
    assert.match(await page.locator('#live-vam').innerText(), /aún no una FC máxima de referencia/);
    assert.equal(await page.locator('[name=usePeak]').isVisible(), true);
    await page.locator('[name=usePeak]').check();
    assert.match(
      await page.locator('#live-vam').innerText(),
      /FC máxima de referencia · lpm\s+180/,
    );
    assert.match(await page.locator('#live-prescription').innerText(), /FC estimada: 139–146 lpm/);
    await fill('rest', 60);
    assert.match(await page.locator('#live-vam').innerText(), /Reserva · lpm\s+120/);
    await page.locator('[name=usePeak]').uncheck();
    await page.getByText('Recuperación cardíaca', { exact: true }).click();
    await page.locator('#recovery-expand').click();
    await page.locator('#recovery-dialog[open]').waitFor();
    await fill('hr30', '155');
    assert.equal(await page.locator('#recovery-dialog [name=hr30]').inputValue(), '155');
    const modalAxe = await new AxeBuilder({ page })
      .include('#recovery-dialog')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    assert.deepEqual(
      modalAxe.violations.map((v) => v.id),
      [],
    );
    assert.ok(
      await page.locator('#recovery-dialog').evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
    );
    await page.locator('#recovery-close').click();
    assert.equal(await page.locator('[name=hr30]').inputValue(), '155');
    for (const [k, v] of Object.entries({
      date: '2026-01-01T10:00',
      distance: 1250,
      duration: 300,
      mean: 160,
      peak: 180,
      end: 175,
      lastMinute: 170,
      refmax: 190,
      rest: 50,
      hr60: 140,
    }))
      await fill(k, v);
    await page.locator('[name=refkind]').selectOption('historical');
    await page.locator('[name=protocol]').check();
    assert.match(await page.locator('#live-prescription').innerText(), /VT1/);
    await page.locator('#vam button[type=submit]').click();
    await page.waitForURL(/#informe\//);
    assert.match(await page.locator('#view').innerText(), /15/);
    await route('inicio');
    await page.getByText('Ajustar VAM de entrenamiento', { exact: true }).click();
    await fill('adjustment', '14');
    assert.match(
      await page.locator('#reference-summary').innerText(),
      /VO₂máx de campo del test original/,
    );
    await route('evolucion');
    assert.match(await page.locator('#view').innerText(), /15/);
    await route('ampliado');
    await page.locator('#lab-vdot-distance').fill('5000');
    await page.locator('#lab-vdot-duration').fill('20:00');
    assert.match(await page.locator('#lab-vdot-result').innerText(), /VDOT/);
    await page
      .locator('#lab-session-text')
      .fill('4 rondas de 400 metros a 100 % VAM y 30 segundos a VAM +120 segundos');
    await page.locator('#lab-parse').click();
    await page.locator('#lab-session-confirm').click();
    assert.match(await page.locator('#lab-session-result').innerText(), /Duración total/);
    await page.locator('#extra-date').fill('2026-01-01');
    await page.locator('#extra-save').click();
    await page.locator('[data-extra="0"]').waitFor();
    await route('inicio');
    await route('ampliado');
    await page.locator('[data-extra="0"]').click();
    assert.equal(await page.locator('#lab-vdot-distance').inputValue(), '5000');
    await route('importar');
    const csv =
      'seconds,distance_m,hr_bpm\n' +
      Array.from({ length: 31 }, (_, i) => `${i * 10},${i * 40},150`).join('\n');
    await page
      .locator('#activity-file')
      .setInputFiles({ name: 'synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.waitForURL(/#importar\//);
    assert.match(await page.locator('#activity-preview').innerText(), /31 registros/);
    await fill('start', '0');
    await fill('length', '300');
    await page.locator('#window button[type=submit]').click();
    await page.waitForURL(/#vam/);
    assert.equal(await page.locator('[name=distance]').inputValue(), '1200');
    if (width === 1440) {
      const times = Array.from({ length: 31 }, (_, i) =>
        new Date(Date.UTC(2026, 0, 1, 10, 0, i * 10)).toISOString(),
      );
      const tcx =
        '<TrainingCenterDatabase><Activities><Activity><Lap><Track>' +
        times
          .map(
            (t, i) =>
              '<Trackpoint><Time>' +
              t +
              '</Time><DistanceMeters>' +
              i * 40 +
              '</DistanceMeters><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint>',
          )
          .join('') +
        '</Track></Lap></Activity></Activities></TrainingCenterDatabase>';
      const gpx =
        '<gpx><trk><trkseg>' +
        times
          .map(
            (t, i) =>
              '<trkpt lat="0" lon="' +
              i * 0.0004 +
              '"><time>' +
              t +
              '</time><extensions><hr>150</hr></extensions></trkpt>',
          )
          .join('') +
        '</trkseg></trk></gpx>';
      const header = Buffer.alloc(12);
      header[0] = 12;
      header.write('.FIT', 8);
      const definition = Buffer.from([0x40, 0, 0, 20, 0, 3, 253, 4, 0x86, 5, 4, 0x86, 3, 1, 2]);
      const records = times.map((_, i) => {
        const r = Buffer.alloc(10);
        r.writeUInt32LE(1000 + i * 10, 1);
        r.writeUInt32LE(i * 4000, 5);
        r[9] = 150;
        return r;
      });
      header.writeUInt32LE(definition.length + records.length * 10, 4);
      for (const [name, buffer] of [
        ['synthetic.tcx', Buffer.from(tcx)],
        ['synthetic.gpx', Buffer.from(gpx)],
        ['synthetic.fit', Buffer.concat([header, definition, ...records])],
      ]) {
        await route('importar');
        await page
          .locator('#activity-file')
          .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
        await page.waitForURL(/#importar\//);
        assert.match(await page.locator('#activity-preview').innerText(), /31 registros/);
      }
    }
    await route('perfil');
    const backup = page.waitForEvent('download');
    await page.locator('#backup').click();
    const file = await backup;
    assert.match(file.suggestedFilename(), /copia/);
    const json = await readFile(await file.path(), 'utf8'),
      saved = JSON.parse(json);
    assert.equal(saved.tests[0].result.vam, 15);
    assert.equal(saved.tests[0].raw.distance, '1250');
    assert.equal(saved.extras.length, 1);
    page.once('dialog', (d) => d.accept());
    await page.locator('#restore').setInputFiles({
      name: 'copy.json',
      mimeType: 'application/json',
      buffer: Buffer.from(json),
    });
    await page.getByText('Copia restaurada', { exact: true }).waitFor();
    await page.reload();
    await page.locator('#profile').waitFor();
    assert.equal(await page.locator('[name=name]').inputValue(), '');
    for (const theme of ['light', 'dark']) {
      await route('inicio');
      if (theme === 'dark') await page.locator('#theme').click();
      await page
        .locator(theme === 'dark' ? '#performance-app:not(.light)' : '#performance-app.light')
        .waitFor();
      const axe = await new AxeBuilder({ page })
        .include('#performance-app')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
        [],
        theme + ' accessibility',
      );
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.screenshot({ path: `${dir}/${width}-${theme}.png`, fullPage: true });
      if (width === 1440 && theme === 'light') {
        await page.emulateMedia({ media: 'print' });
        assert.ok(
          await page
            .locator('#quick-results .table')
            .evaluateAll((ns) => ns.every((n) => n.scrollWidth <= n.clientWidth + 1)),
          'print must retain all prescription columns',
        );
        assert.equal(await page.locator('#performance-app').isVisible(), true);
        await page.pdf({ path: dir + '/report.pdf', format: 'A4' });
        await page.emulateMedia({ media: 'screen' });
        const png = page.waitForEvent('download');
        await page.locator('#png').click();
        assert.match((await png).suggestedFilename(), /\.png$/);
      }
    }
    await page.evaluate(() =>
      Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) =>
          setTimeout(() => reject(Error('Offline worker did not activate')), 15000),
        ),
      ]),
    );
    await page.reload();
    await page.locator('#quick').waitFor();
    await context.setOffline(true);
    await page.reload();
    await page.locator('#quick').waitFor();
    await fill('vam', '12');
    assert.match(await page.locator('#quick-results').innerText(), /VT1/);
    await context.setOffline(false);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    results.push({
      width,
      formats: width === 1440 ? ['FIT', 'TCX', 'GPX', 'CSV'] : ['CSV'],
      tests:
        'empty forms, live thresholds/HR, independent adjustment, original test/history, exports, session, CSV, offline, light/dark WCAG AA',
    });
    await context.close();
  }
  const context = await browser.newContext();
  await context.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw Error('blocked');
      },
    });
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('blocked');
      },
    });
  });
  const page = await context.newPage();
  await page.goto(origin + '/performance-lab.html');
  await page.locator('#quick').waitFor();
  await page.locator('[name=vam]').fill('15');
  assert.match(await page.locator('#quick-results').innerText(), /VT1/);
  await context.close();
  await writeFile(dir + '/results.json', JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
