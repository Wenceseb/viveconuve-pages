import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const port = '8093',
  origin = `http://127.0.0.1:${port}`,
  dir = '.cache/performance-lab';
const server = spawn(process.execPath, ['scripts/serve.mjs'], {
  env: { ...process.env, PORT: port },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
const results = [];
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Preview failed');
    }),
  ]);
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  await mkdir(dir, { recursive: true });
  for (const width of [390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 950 },
      acceptDownloads: true,
    });
    const page = await context.newPage(),
      errors = [],
      external = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (!r.url().startsWith(origin)) external.push(r.url());
    });
    await page.goto(origin + '/performance-lab.html');
    await page.locator('#lab-storage-status').waitFor({ state: 'attached' });
    await page.locator('[data-cookie-action="reject"]').click();
    const dataControls = page.locator(
      '#lab input:not([type=range]):not([type=checkbox]), #lab textarea',
    );
    assert.ok(
      (await dataControls.evaluateAll((ns) => ns.map((n) => n.value))).every((v) => v === ''),
    );
    assert.equal(
      await page.evaluate(() => localStorage.getItem('viveconuve.performance-lab.v1')),
      null,
    );
    assert.equal(await page.locator('#lab-protocol').inputValue(), '');
    assert.equal(await page.locator('#lab-pace-mode').inputValue(), '');
    assert.equal(await page.locator('#lab-metrics dd').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `${dir}/empty-${width}.png`, fullPage: false });
    const quickAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    assert.deepEqual(
      quickAxe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      [],
    );
    await page.locator('#lab-start-pace').click();
    assert.equal(
      await page.locator('#lab-pace-value').evaluate((n) => n === document.activeElement),
      true,
    );
    await page.fill('#lab-pace-value', '5:00');
    assert.match(await page.locator('#lab-pace-result').textContent(), /12 km/);
    await page.fill('#lab-pace-value', '');
    await page.locator('#lab-start-five').click();
    assert.equal(await page.locator('#lab-duration').inputValue(), '5:00');
    assert.equal(
      await page.locator('#lab-distance').evaluate((n) => n === document.activeElement),
      true,
    );
    await page.fill('#lab-distance', '1250');
    await page.fill('#lab-duration', '4:59');
    await page.locator('#lab-test-form button[type=submit]').click();
    assert.match(await page.locator('#lab-test-error').textContent(), /5:00/);
    assert.equal(await page.locator('#lab-metrics dd').count(), 0);
    await page.fill('#lab-duration', '5:00');
    await page.locator('#lab-test-form button[type=submit]').click();
    assert.match(await page.locator('#lab-metrics').textContent(), /15 km/);
    await page.selectOption('#lab-pace-mode', 'offset');
    await page.fill('#lab-pace-value', '30');
    assert.match(await page.locator('#lab-pace-result').textContent(), /4:30/);
    await page.selectOption('#lab-adjust-type', 'percent');
    await page.fill('#lab-adjust', '-10');
    assert.match(await page.locator('#lab-adjust-result').textContent(), /13,5 km/);
    assert.match(await page.locator('#lab-metrics').textContent(), /15 km/);
    await page.fill('#lab-pace-value', '-999');
    assert.match(await page.locator('#lab-pace-result').textContent(), /positivo/);
    await page.selectOption('#lab-pace-mode', 'percent');
    await page.fill('#lab-pace-value', '90');
    assert.equal(await page.locator('#lab-slider').isEnabled(), true);
    await page.fill('#lab-vt1', '10');
    await page.fill('#lab-vt2', '13');
    assert.equal(await page.locator('#lab-zone-result tbody tr').count(), 3);
    await page.locator('#lab-advanced').click();
    await page.fill('#lab-hr-max', '190');
    await page.fill('#lab-hr-rest', '50');
    await page.fill('#lab-hr-percent', '70');
    assert.match(await page.locator('#lab-hr-result').textContent(), /148 lpm/);
    await page
      .locator('#lab-resistance-enable')
      .evaluate((n) => (n.closest('details').open = true));
    await page.check('#lab-resistance-enable');
    assert.equal(await page.locator('#lab-resistance-result tbody tr').count(), 8);
    await page.fill('#lab-hr-threshold', '170');
    await page.locator('#lab-hr-threshold').dispatchEvent('input');
    assert.equal(await page.locator('#lab-threshold-hr-result tbody tr').count(), 7);
    await page.fill('#lab-hr-threshold', '200');
    assert.match(await page.locator('#lab-threshold-hr-result').textContent(), /no puede superar/);
    await page.fill('#lab-hr-threshold', '170');
    await page.fill('#lab-hr-average', '148');
    await page.locator('#lab-banister-minutes').evaluate((n) => (n.closest('details').open = true));
    await page.fill('#lab-banister-minutes', '60');
    await page.selectOption('#lab-banister-model', 'male');
    assert.match(await page.locator('#lab-banister-result').textContent(), /UA/);
    await page.fill('#lab-vdot-distance', '5000');
    await page.fill('#lab-vdot-duration', '20:00');
    assert.equal(await page.locator('#lab-vdot-result tbody tr').count(), 10);
    await page.selectOption('#lab-hyrox-category', 'Men Open');
    await page.fill('#lab-hyrox-uniform', '5:30');
    await page.locator('#lab-hyrox-uniform-apply').click();
    await page.locator('#lab-hyrox-station-0').evaluate((n) => (n.closest('details').open = true));
    for (let i = 0; i < 8; i++) await page.fill(`#lab-hyrox-station-${i}`, '3:00');
    await page.fill('#lab-hyrox-roxzone', '4:00');
    await page.fill('#lab-hyrox-target', '70:00');
    assert.match(await page.locator('#lab-hyrox-result').textContent(), /1:12:00/);
    assert.match(await page.locator('#lab-hyrox-result').textContent(), /5:15/);
    await page
      .locator('#lab-hyrox-improve-station')
      .evaluate((n) => (n.closest('details').open = true));
    await page.selectOption('#lab-hyrox-improve-station', '0');
    await page.fill('#lab-hyrox-improve-time', '0:30');
    assert.match(await page.locator('#lab-hyrox-improvement-result').textContent(), /1:11:30/);
    await page.fill('#lab-hr-end', '180');
    await page.selectOption('#lab-recovery-type', 'Pasiva');
    await page.fill('#lab-recovery-protocol', 'Sentado; registro sintético de prueba');
    await page.fill('#lab-recovery-60', '140');
    assert.match(await page.locator('#lab-recovery-result').textContent(), /40/);
    await page.fill('#lab-load-minutes', '60');
    await page.fill('#lab-load-date', '2026-01-01');
    await page.fill('#lab-load-rpe', '7');
    assert.match(await page.locator('#lab-load-result').textContent(), /420/);
    await page.locator('#lab-cooper-distance').evaluate((n) => (n.closest('details').open = true));
    await page.fill('#lab-cooper-distance', '2500');
    await page.fill('#lab-cooper-duration', '12:00');
    assert.match(await page.locator('#lab-vo2-comparison').textContent(), /44,59/);
    await page.locator('#lab-uth-scope').evaluate((n) => (n.closest('details').open = true));
    await page.fill('#lab-age', '30');
    await page.check('#lab-uth-scope');
    assert.match(await page.locator('#lab-vo2-comparison').textContent(), /58,14/);
    await page.locator('#lab-population-model').evaluate((n) => (n.closest('details').open = true));
    await page.selectOption('#lab-population-model', 'events');
    assert.equal(await page.locator('#lab-population-result tbody tr').count(), 3);
    await page.selectOption('#lab-population-model', 'zones');
    assert.equal(await page.locator('#lab-population-result tbody tr').count(), 5);
    await page.fill('#lab-race-d1', '5000');
    await page.fill('#lab-race-t1', '20:00');
    await page.fill('#lab-race-d2', '10000');
    await page.fill('#lab-race-t2', '42:00');
    assert.equal(await page.locator('#lab-prediction-result tbody tr').count(), 9);
    await page.fill('#lab-critical-points', '920; 3:00\n1880; 7:00\n3080; 12:00');
    await page.locator('#lab-critical-calculate').click();
    assert.match(await page.locator('#lab-critical-result').textContent(), /14,4 km/);
    await page.fill(
      '#lab-session-text',
      '10 minutos a VAM +120 segundos. Cuatro rondas de un minuto a VAM +90 segundos y treinta segundos a VAM +50 segundos. Recuperación de noventa segundos. Cinco rondas de dos minutos a VAM +90 segundos, un minuto a VAM +60 segundos y un minuto a VAM +40 segundos',
    );
    await page.locator('#lab-parse').click();
    assert.equal(await page.locator('#lab-session-result tbody tr').count(), 0);
    await page.locator('#lab-session-confirm').click();
    assert.equal(await page.locator('#lab-session-result tbody tr').count(), 25);
    assert.ok((await page.locator('#lab-session-editor fieldset').count()) > 0);
    assert.match(await page.locator('#lab-session-result').textContent(), /37:30/);
    await page.fill('#lab-adjust', '0');
    assert.match(await page.locator('#lab-adjust-result').textContent(), /15 km/);
    assert.equal(await page.locator('#lab-session-result tbody tr').count(), 25);
    await page.fill('#lab-date', '2026-01-01');
    await page.locator('#lab-notes').evaluate((n) => (n.closest('details').open = true));
    await page.fill('#lab-notes', '=SUM(1;2) <img src=x onerror=alert(1)>');
    await page.locator('#lab-save').click();
    assert.match(await page.locator('#lab-storage-status').textContent(), /guardada/);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('viveconuve.performance-lab.v1')),
    );
    assert.equal(saved.length, 1);
    assert.equal(saved[0].reference.v, 15);
    let download = page.waitForEvent('download');
    await page.locator('#lab-export-json').click();
    let file = await download;
    await file.saveAs(`${dir}/report-${width}.json`);
    assert.equal(
      JSON.parse(await readFile(`${dir}/report-${width}.json`, 'utf8')).current.reference.v,
      15,
    );
    await page.setInputFiles('#lab-import', `${dir}/report-${width}.json`);
    await page.waitForFunction(() => document.getElementById('lab-import').value === '');
    assert.match(await page.locator('#lab-storage-status').textContent(), /recuperados/);
    download = page.waitForEvent('download');
    await page.locator('#lab-export-csv').click();
    file = await download;
    await file.saveAs(`${dir}/report-${width}.csv`);
    assert.match(await readFile(`${dir}/report-${width}.csv`, 'utf8'), /session_rpe_ua/);
    assert.match(await readFile(`${dir}/report-${width}.csv`, 'utf8'), /'=SUM/);
    assert.equal(await page.locator('#lab-report img').count(), 0);
    download = page.waitForEvent('download');
    await page.locator('#lab-card').click();
    file = await download;
    assert.match(file.suggestedFilename(), /\.png$/);
    await page.check('#lab-card-results');
    download = page.waitForEvent('download');
    await page.locator('#lab-card').click();
    await download;
    await page.uncheck('#lab-card-results');
    await page.fill('#lab-date', '2026-01-08');
    await page.fill('#lab-adjust', '5');
    await page.locator('#lab-save').click();
    await page.selectOption('#lab-history-a', '0');
    await page.selectOption('#lab-history-b', '2');
    await page.locator('#lab-compare').click();
    assert.match(await page.locator('#lab-history-result').textContent(), /0,75/);
    assert.match(
      await page.locator('#lab-history-result').textContent(),
      /Carga diaria registrada/,
    );
    await page.locator('#lab-restore').click();
    assert.equal(await page.locator('#lab-date').inputValue(), '2026-01-01');
    assert.match(await page.locator('#lab-adjust-result').textContent(), /15 km/);
    await page.fill('#lab-notes', 'Registro sintético corregido');
    await page.locator('#lab-update-record').click();
    assert.match(await page.locator('#lab-storage-status').textContent(), /actualizado/);
    await page.evaluate(() => {
      window.print = () => (window.__printed = true);
    });
    await page.locator('#lab-print').click();
    assert.equal(await page.evaluate(() => window.__printed), true);
    if (width === 1440) {
      await page.pdf({ path: `${dir}/report-synthetic.pdf`, format: 'A4', printBackground: true });
      assert.ok(
        (await readFile(`${dir}/report-synthetic.pdf`)).subarray(0, 4).toString() === '%PDF',
      );
    }
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    await page.locator('#lab-theme').click();
    const darkAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    assert.deepEqual(
      darkAxe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      [],
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('#lab-theme').click();
    await page.locator('#lab-test').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${dir}/calculated-${width}.png` });
    await page.locator('#lab-clear').click();
    assert.equal(await page.locator('#lab-uth-scope').isChecked(), false);
    assert.equal(
      await page.evaluate(() => localStorage.getItem('viveconuve.performance-lab.v1')),
      null,
    );
    assert.ok(
      (await dataControls.evaluateAll((ns) => ns.map((n) => n.value))).every((v) => v === ''),
    );
    await page.locator('#lab-start-known').click();
    await page.fill('#lab-known', '15');
    await page.locator('#lab-test-form button[type=submit]').click();
    await page.locator('#lab-session-add-block').click();
    const editor = page.locator('#lab-session-editor');
    await editor.getByLabel('Definir por', { exact: true }).selectOption('distance');
    await editor.getByLabel('Distancia (m)', { exact: true }).fill('400');
    await editor.getByLabel('Intensidad', { exact: true }).selectOption('percent');
    await editor.getByLabel('Porcentaje de VAM', { exact: true }).fill('100');
    await page.locator('#lab-session-confirm').click();
    assert.match(await page.locator('#lab-session-result').textContent(), /1:36/);
    await page.fill('#lab-session-text', '1 minuto a FC 150');
    await page.locator('#lab-parse').click();
    await page.locator('#lab-session-confirm').click();
    assert.match(await page.locator('#lab-session-result').textContent(), /Falta ritmo/);
    assert.match(await page.locator('#lab-session-result').textContent(), /150 lpm/);
    await page.locator('#lab-clear').click();
    await page.fill('#lab-load-date', '2026-01-02');
    await page.locator('#lab-record-rest').click();
    await page.locator('#lab-save').click();
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('viveconuve.performance-lab.v1'))[0].load.value,
      ),
      0,
    );
    await page.locator('#lab-clear').click();
    await page.reload();
    assert.ok(
      (await dataControls.evaluateAll((ns) => ns.map((n) => n.value))).every((v) => v === ''),
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    const timing = await page.evaluate(() => ({
      navigation: performance.getEntriesByType('navigation')[0].toJSON(),
      resources: performance
        .getEntriesByType('resource')
        .map((r) => ({ name: r.name, bytes: r.transferSize })),
    }));
    results.push({
      width,
      quickAxeViolations: quickAxe.violations.length,
      darkAxeViolations: darkAxe.violations.length,
      errors,
      external,
      timing,
    });
    await context.close();
  }
  const context = await browser.newContext();
  await context.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
  });
  const page = await context.newPage();
  await page.goto(origin + '/performance-lab.html');
  await page.locator('[data-cookie-action="reject"]').click();
  await page.locator('#lab-advanced').click();
  await page.selectOption('#lab-protocol', 'known');
  await page.fill('#lab-known', '15');
  await page.locator('#lab-test-form button[type=submit]').click();
  await page.locator('#lab-save').click();
  assert.match(await page.locator('#lab-storage-status').textContent(), /Blocked/);
  assert.match(await page.locator('#lab-metrics').textContent(), /15 km/);
  await context.close();
  await writeFile(`${dir}/checks.json`, JSON.stringify(results, null, 2));
  console.log(
    'Lab browser checks passed: 390/768/1440, blank state, calculations, session review, persistence, erasure, exports, blocked storage, axe light/dark, no external requests.',
  );
} finally {
  await browser?.close();
  server.kill();
}
