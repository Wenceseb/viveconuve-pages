import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
const origin = 'http://127.0.0.1:8094',
  server = spawn(process.execPath, ['scripts/serve.mjs'], {
    env: { ...process.env, PORT: '8094' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
let browser;
try {
  await once(server.stdout, 'data');
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    args: ['--mute-audio'],
  });
  const context = await browser.newContext({ acceptDownloads: true }),
    page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const route = async (r) => {
    await page.goto(origin + '/performance-lab.html#' + r);
    await page.locator('#view h2').first().waitFor();
  };
  const fill = async (k, v) => page.locator('#view [name="' + k + '"]').fill(String(v));
  const exportJSON = async () => {
    const promise = page.waitForEvent('download');
    await page.locator('#json').click();
    return JSON.parse(await readFile(await (await promise).path(), 'utf8'));
  };
  await route('perfil');
  await page.locator('[data-cookie-action="reject"]').click();
  await fill('max', 190);
  await fill('rest', 50);
  await page.locator('#profile button[type=submit]').click();
  await page
    .getByText(
      'Selecciona el origen de la FC máxima para conservar y utilizar el valor introducido.',
      { exact: true },
    )
    .waitFor();
  assert.equal(await page.locator('[name=max]').inputValue(), '190');
  await page.locator('[name=kind]').selectOption('historical');
  await page.locator('#profile button[type=submit]').click();
  await page.getByText('Perfil guardado', { exact: true }).waitFor();
  await page.reload();
  await page.locator('#profile').waitFor();
  assert.equal(await page.locator('[name=max]').inputValue(), '190');
  const cases = [
    ['functional', { distance: 7200, h1: 155 }],
    ['cooper', { distance: 3000, h1: 160 }],
    ['1000', { duration: 240, h1: 165 }],
    ['3000', { duration: 780 }],
    ['5000', { duration: 1400 }],
    ['10000', { duration: 3000 }],
    ['drift', { v1: 12, h1: 120, v2: 12, h2: 150 }],
    ['talk', { v1: 9, v2: 10, h1: 130, h2: 140 }],
    ['critical', { points: '120,600\n300,1320\n600,2520' }],
    ['lab', { v1: 9, h1: 140, method: 'Synthetic laboratory' }],
    ['lactate', { v1: 11, h1: 160, method: 'Synthetic lactate' }],
  ];
  for (const [kind, values] of cases) {
    await route('campo?tipo=' + kind);
    await fill('date', '2026-01-01T10:00');
    for (const [k, v] of Object.entries(values)) await fill(k, v);
    await page.locator('#field-test button[type=submit]').click();
    await page.waitForURL(/#evolucion$/);
  }
  const evaluations = await exportJSON();
  assert.equal(evaluations.field.length, 11);
  const find = (t) => evaluations.field.find((f) => f.type === t);
  assert.equal(find('functional').result.speed, 14.4);
  assert.equal(find('cooper').raw.duration, 720);
  assert.equal(find('1000').raw.distance, 1000);
  assert.equal(find('critical').result.dPrime, 120);
  assert.ok(Math.abs(find('drift').result.drift - 20) < 1e-10);
  await route('zonas');
  await fill('name', 'Synthetic <img src=x onerror=alert(1)>');
  await fill('min', 10);
  await fill('max', 12);
  await page.locator('#custom button[type=submit]').click();
  await page
    .getByRole('cell', { name: 'Synthetic <img src=x onerror=alert(1)>', exact: true })
    .waitFor();
  assert.equal(await page.locator('#view img').count(), 0);
  await route('inicio');
  await fill('vam', 15);
  await route('ritmos');
  await page.locator('[name=mode]').selectOption('zone');
  const custom = await page
    .locator('[name=zone] option')
    .evaluateAll((ns) => ns.find((n) => n.value.startsWith('z')).value);
  await page.locator('[name=zone]').selectOption(custom);
  assert.match(await page.locator('#pace-result').innerText(), /10 km\/h/);
  await page.locator('[name=mode]').selectOption('threshold');
  await fill('threshold', 12);
  await fill('value', 90);
  assert.match(await page.locator('#pace-result').innerText(), /10,8 km\/h/);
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
  const session = await exportJSON();
  assert.ok(session.sesion.some(([k, v]) => k === 'Distancia de trabajo · m' && v === 3200));
  assert.ok(session.sesion.some(([k]) => k === 'sRPE · UA'));
  await route('carga');
  await fill('date', '2026-01-01');
  await fill('duration', 30);
  await fill('effort', 5);
  await page.locator('#load button[type=submit]').click();
  await page.getByText('Sesión guardada', { exact: true }).waitFor();
  let loads = await exportJSON();
  assert.equal(loads[0].srpe, 150);
  assert.equal(loads[0].ecos, null);
  await fill('date', '2026-01-02');
  await page.getByText('Minutos por zona ECOs', { exact: true }).click();
  for (let i = 0; i < 8; i++) await fill('z' + i, 1);
  await page.locator('#load button[type=submit]').click();
  await page.getByText('Sesión guardada', { exact: true }).waitFor();
  loads = await exportJSON();
  assert.equal(loads[1].ecos, 90);
  await fill('date', '2026-01-03');
  await page.locator('#rest-day').click();
  await page.getByText('Descanso registrado expresamente', { exact: true }).waitFor();
  loads = await exportJSON();
  assert.equal(loads[2].srpe, 0);
  assert.equal(loads[2].raw.kind, 'rest');
  await route('hyrox');
  await fill('date', '2026-01-01');
  await fill('rox', 180);
  await fill('goal', 80);
  await fill('fresh', 280);
  for (let i = 0; i < 8; i++) {
    await fill('r' + i, 300);
    await fill('s' + i, 250);
  }
  await page.locator('#race button[type=submit]').click();
  assert.match(await page.locator('#race-result').innerText(), /76:20/);
  assert.equal((await exportJSON()).result.total, 4580);
  await page.locator('#save-race').click();
  await page.getByText('Simulacro guardado', { exact: true }).waitFor();
  assert.equal((await exportJSON()).result.total, 4580);
  await page.reload();
  await page.locator('#race').waitFor();
  assert.equal((await exportJSON()).result.total, 4580);
  for (const [date, distance] of [
    ['2026-01-01T10:00', 1000],
    ['2026-01-08T10:00', 1100],
  ]) {
    await route('vam');
    for (const [k, v] of Object.entries({
      date,
      distance,
      duration: 300,
      peak: 180,
      mean: 160,
      end: 170,
      rest: 50,
    }))
      await fill(k, v);
    await page.locator('[name=protocol]').check();
    await page.locator('#vam button[type=submit]').click();
    await page.waitForURL(/#informe\//);
  }
  await route('evolucion');
  const options = await page.locator('[name=a] option').evaluateAll((ns) => ns.map((n) => n.value));
  await page.locator('[name=a]').selectOption(options[1]);
  await page.locator('[name=b]').selectOption(options[0]);
  assert.match(await page.locator('#comparison').innerText(), /VAM/);
  assert.match(await page.locator('#comparison').innerText(), /Faltan datos/);
  await route('perfil');
  const promise = page.waitForEvent('download');
  await page.locator('#backup').click();
  const bytes = await readFile(await (await promise).path()),
    backup = JSON.parse(bytes);
  assert.equal(backup.tests.length, 2);
  assert.equal(backup.field.length, 11);
  assert.equal(backup.races.length, 1);
  assert.equal(backup.loads.length, 3);
  assert.equal(backup.zones.length, 1);
  await route('inicio');
  await fill('vam', 20);
  await route('perfil');
  page.once('dialog', (d) => d.accept());
  await page
    .locator('#restore')
    .setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: bytes });
  await page.getByText('Copia restaurada', { exact: true }).waitFor();
  await route('inicio');
  assert.match(await page.locator('#reference-summary').innerText(), /VAM original: 13,2/);
  assert.match(await page.locator('#daily-summary').innerText(), /2026-01-08/);
  await page.getByText('Ajustar VAM de entrenamiento', { exact: true }).click();
  await fill('adjustment', 14);
  await page.locator('#reference-save').click();
  await page
    .getByText('Referencia guardada en este dispositivo para próximas visitas.', { exact: true })
    .waitFor();
  await page.reload();
  await page.locator('#quick').waitFor();
  assert.match(await page.locator('#reference-summary').innerText(), /trabajo: 14/);
  assert.match(await page.locator('#daily-summary').innerText(), /2026-01-08/);
  await route('vam');
  await page.getByText('Recuperación cardíaca', { exact: true }).click();
  await page.locator('#recovery-expand').click();
  await page.locator('#sound-test').click();
  await page.locator('#audio-status').filter({ hasText: 'Audio activado' }).waitFor();
  await page.clock.install();
  await page.locator('#start').click();
  await page.getByText('Primer aviso a los 30 segundos.', { exact: true }).waitFor();
  await page.clock.fastForward(31000);
  assert.match(await page.locator('#checkpoint').innerText(), /30 segundos/);
  assert.equal(await page.locator('#next-checkpoint').innerText(), 'Próximo aviso: 1:00');
  await page.locator('#stop').click();
  assert.equal(await page.locator('#checkpoint').innerText(), 'Cronómetro detenido.');
  await page.locator('#recovery-close').click();
  assert.deepEqual(errors, []);
  const blockedContext = await browser.newContext();
  await blockedContext.addInitScript(() => {
    window.AudioContext = class {
      constructor() {
        this.state = 'suspended';
      }
      resume() {
        return Promise.reject(Error('Audio bloqueado para la prueba'));
      }
    };
  });
  const blockedPage = await blockedContext.newPage();
  await blockedPage.goto(origin + '/performance-lab.html#vam');
  await blockedPage.getByText('Recuperación cardíaca', { exact: true }).click();
  await blockedPage.locator('#sound-test').click();
  await blockedPage.locator('#audio-status').filter({ hasText: 'Sin aviso sonoro' }).waitFor();
  await blockedPage.clock.install();
  await blockedPage.locator('#start').click();
  await blockedPage.getByText('Primer aviso a los 30 segundos.', { exact: true }).waitFor();
  await blockedPage.clock.fastForward(31000);
  assert.match(await blockedPage.locator('#checkpoint').innerText(), /30 segundos/);
  await blockedContext.close();
  await mkdir('.cache/performance-lab-audit', { recursive: true });
  await writeFile(
    '.cache/performance-lab-audit/results.json',
    JSON.stringify(
      {
        cases: cases.map(([kind]) => kind),
        checks: [
          'profile validation and persistence',
          'all eleven field protocols saved',
          'custom zones and text escaping',
          'threshold and custom-zone pace modes',
          'session export',
          'sRPE, ECOs and rest day',
          'HYROX save/reload/export',
          'two evaluations and comparison',
          'full backup and restore clears stale working VAM',
          'recovery timer checkpoint and stop',
        ],
        errors,
      },
      null,
      2,
    ),
  );
  console.log(
    'Full Lab workflows passed: profile, 11 protocols, custom zones, series export, loads, HYROX, comparison, backup/restore and timer.',
  );
} finally {
  await browser?.close();
  server.kill();
}
