import { dashboard, prescription } from './pl-dashboard.js';
import { recoveryAudio } from './pl-audio.js';
import { setupRecoveryView } from './pl-recovery-view.js';
import { compareTests } from './pl-daily.js';
import {
  activeVam,
  heartReference,
  cardiacProfile,
  setTestWork,
  clearTestWork,
  work,
  restoreReference,
} from './pl-reference.js';
import { renderSplits } from './pl-splits.js';
import { extended } from './pl-extended.js';
import * as E from './pl-engine.js';
import { pallares, cerezuela, population, scale, rangeText } from './pl-zones.js';
import { blank, read, write, parseBackup, temporary } from './pl-store.js';
import { references, stateLabels, testsInfo } from './pl-settings.js';
import { readActivity, selectInterval } from './pl-import.js';
import { loadHistory } from './lab-history-model.js';
const $ = (s, root = document.querySelector('#performance-app')) => root.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const fmt = (v, d = 1) =>
  Number.isFinite(v) ? v.toLocaleString('es-ES', { maximumFractionDigits: d }) : '—';
const now = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const day = () => now().slice(0, 10);
const field = (name, label, value = '', type = 'number', attrs = '') =>
  '<label>' +
  label +
  '<input name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  (type === 'number' ? 'step="any" ' : '') +
  attrs +
  '></label>';
const select = (name, label, options, value) =>
  '<label>' +
  label +
  '<select name="' +
  name +
  '">' +
  Object.entries(options)
    .map(
      ([k, v]) =>
        '<option value="' +
        esc(k) +
        '" ' +
        (String(value) === k ? 'selected' : '') +
        '>' +
        esc(v) +
        '</option>',
    )
    .join('') +
  '</select></label>';
const check = (name, label, value) =>
  '<label class="check"><input type="checkbox" name="' +
  name +
  '" ' +
  (value === 'on' ? 'checked' : '') +
  '>' +
  label +
  '</label>';
const space = (name, label, value) =>
  '<label>' + label + '<textarea name="' + name + '">' + esc(value) + '</textarea></label>';
const btn = (label, route, primary = false) =>
  '<button ' +
  (primary ? 'class="primary" ' : '') +
  'data-route="' +
  route +
  '">' +
  label +
  '</button>';
const action = (id, label) => '<button id="' + id + '" type="button">' + label + '</button>';
const submit = (label) => '<button class="primary" type="submit">' + label + '</button>';
const section = (title, body) =>
  '<section class="card section"><h2>' + title + '</h2>' + body + '</section>';
const head = (title, tag, body = '') =>
  '<div class="page-head"><div><div class="eyebrow">' +
  tag +
  '</div><h2>' +
  title +
  '</h2></div>' +
  body +
  '</div>';
const tile = (label, value, detail) =>
  '<article class="card metric"><small>' +
  label +
  '</small><strong>' +
  value +
  '</strong><small>' +
  detail +
  '</small></article>';
const grid = (fields) => '<div class="grid">' + fields.join('') + '</div>';
const details = (label, body) => '<details><summary>' + label + '</summary>' + body + '</details>';
const table = (cols, rows) =>
  '<div class="table" tabindex="0"><table><thead><tr>' +
  cols.map((c) => '<th>' + c + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows.map((row) => '<tr>' + row.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') +
  '</tbody></table></div>';
const empty = (s) => '<div class="empty">' + s + '</div>';
const notice = (s) => '<p class="notice">' + s + '</p>';
const form = (id, body, label) =>
  '<form class="card" id="' + id + '">' + body + (label ? submit(label) : '') + '</form>';
const formData = (form) => Object.fromEntries(new FormData(form));
const safety =
  'Si tienes antecedentes cardiovasculares, hipertensión o lesiones, consulta con un profesional sanitario antes de realizar una prueba máxima. Interrumpe el esfuerzo ante síntomas inusuales.';
const nav = {
  inicio: ['Inicio', '⌂'],
  tests: ['Tests', '◉'],
  zonas: ['Zonas', '▥'],
  hyrox: ['HYROX', '◇'],
  evolucion: ['Evolución', '↗'],
  ampliado: ['Más herramientas', '+'],
};
let state,
  draft = {},
  timer = null,
  audio,
  toastTimeout,
  activity = null;
const view = $('#view');
const zoneVam = () => activeVam(state, savedVam());
const latest = () => [...state.tests].sort((a, b) => b.raw.date.localeCompare(a.raw.date));
const lastVam = () => latest().find((t) => t.result.vam);
const savedVam = () =>
  state.field
    .filter((f) => f.type === 'lab' && f.result.metric === 'VAM')
    .sort((a, b) => b.raw.date.localeCompare(a.raw.date))[0]?.result.speed ?? lastVam()?.result.vam;
const sourceDate = (t) => esc(t?.raw.date?.replace('T', ' ') ?? '');
function notify(message) {
  $('#toast').textContent = message;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => ($('#toast').textContent = ''), 5000);
}
let pending = Promise.resolve();
function persist(update) {
  const operation = pending.then(async () => {
    const next = typeof update === 'function' ? update(state) : update;
    await write(next);
    state = next;
  });
  pending = operation.catch(() => {});
  return operation;
}
async function add(key, record) {
  const id = crypto.randomUUID();
  await persist((current) => ({
    ...current,
    [key]: [...(current[key] ?? []), { ...record, id, formula: E.version }],
  }));
  return id;
}
function go(route) {
  if (location.hash === '#' + route) render();
  else location.hash = route;
}
document.querySelector('#performance-app').addEventListener('click', (e) => {
  const t = e.target.closest('[data-route]');
  if (t) go(t.dataset.route);
});
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
});
function on(selector, event, callback) {
  $(selector, view)?.addEventListener(event, async (e) => {
    try {
      await callback(e);
    } catch (error) {
      notify(error.message);
    }
  });
}
function graph(points, label = 'Serie') {
  const valid = points.map((v, i) => ({ v, i })).filter((p) => Number.isFinite(p.v));
  if (!valid.length) return empty('Todavía no hay datos para esta gráfica.');
  const min = valid.reduce((a, p) => Math.min(a, p.v), Infinity),
    max = valid.reduce((a, p) => Math.max(a, p.v), -Infinity);
  const xy = ({ v, i }) => [
    28 + (484 * i) / Math.max(1, points.length - 1),
    138 - 106 * (max === min ? 0.5 : (v - min) / (max - min)),
  ];
  const stride = Math.max(1, Math.ceil(valid.length / 100));
  const shown = valid.filter((_, i) => i % stride === 0 || i === valid.length - 1);
  return (
    '<svg class="chart" viewBox="0 0 540 165" role="img" aria-label="' +
    esc(label) +
    '"><path d="M25 32H515 M25 85H515 M25 138H515" stroke="var(--line)"/><polyline fill="none" stroke="var(--accent)" stroke-width="3" points="' +
    shown.map((p) => xy(p).join(',')).join(' ') +
    '"/>' +
    shown
      .map((p) => {
        const [x, y] = xy(p);
        return (
          '<circle tabindex="0" cx="' +
          x +
          '" cy="' +
          y +
          '" r="4" fill="var(--accent)"><title>' +
          esc(label) +
          ' · ' +
          (p.i + 1) +
          ' · ' +
          fmt(p.v, 2) +
          '</title></circle>'
        );
      })
      .join('') +
    '</svg>'
  );
}
function home() {
  dashboard(view);
}

const hr = (n, l, v) => field(n, l + ' · ppm', v, 'number', 'min="20" max="250"');
function profile() {
  const p = state.profile;
  view.innerHTML =
    head('Perfil y datos', 'Configuración') +
    form(
      'profile',
      grid([
        field('name', 'Nombre', p.name, 'text'),
        field('age', 'Edad', p.age, 'number', 'min="1" max="120"'),
        field('height', 'Altura · cm', p.height, 'number', 'min="50" max="260"'),
        field('weight', 'Peso · kg', p.weight, 'number', 'min="20" max="400"'),
        field('sport', 'Especialidad', p.sport, 'text'),
        field('device', 'Dispositivo', p.device, 'text'),
        field('sensor', 'Sensor', p.sensor, 'text'),
        hr('rest', 'FC en reposo', p.rest),
        field('vo', 'VO₂max del dispositivo', p.vo, 'number', 'min="1" max="110"'),
        select('kind', 'Origen de la FC máxima', stateLabels, p.kind),
        hr('max', 'FC máxima de referencia', p.max),
        field('race', 'Competición', p.race, 'text'),
        field('raceDate', 'Fecha', p.raceDate, 'date'),
        field('goal', 'Objetivo · minutos', p.goal, 'number', 'min="1"'),
        select('theme', 'Apariencia', { dark: 'Oscura', light: 'Clara' }, p.theme),
      ]) + notice('La FC de campo es provisional y puede infravalorar las zonas.'),
      'Guardar perfil',
    ) +
    section(
      'Copia de seguridad',
      '<p class="muted">Conserva una copia fuera del navegador. La restauración reemplaza el conjunto local.</p><div class="actions">' +
        action('backup', 'Descargar copia JSON') +
        '<label>Restaurar copia<input id="restore" type="file" accept=".json,application/json"></label></div>',
    );
  on('#profile', 'submit', async (e) => {
    e.preventDefault();
    const p = formData(e.currentTarget);
    if (p.kind === 'unknown' && p.max)
      throw Error(
        'Selecciona el origen de la FC máxima para conservar y utilizar el valor introducido.',
      );
    if (p.kind !== 'unknown' && (!E.bpm(p.max) || (p.rest && +p.rest >= +p.max)))
      throw Error('Revisa la FC de referencia y la FC en reposo.');
    if (p.kind === 'unknown') p.max = '';
    await persist((s) => ({ ...s, profile: p }));
    work.cardiacContext = 'manual';
    work.rawHeart = {};
    work.heart = null;
    theme();
    notify('Perfil guardado');
  });
  on('#backup', 'click', () =>
    download('viveconuve-copia.json', JSON.stringify(state, null, 2), 'application/json'),
  );
  on('#restore', 'change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const data = parseBackup(await file.text());
    if (confirm('¿Reemplazar los datos locales con esta copia?')) {
      await persist(data);
      work.original = null;
      work.input = '';
      work.source = '';
      work.vo = null;
      work.adjustment = '';
      work.rawHeart = {};
      work.heart = null;
      work.cardiacContext = 'manual';
      draft = {};
      restoreReference(state);
      render();
      notify('Copia restaurada');
    }
  });
}
function tests() {
  view.innerHTML =
    head('Tests', 'Evaluación') +
    '<div class="grid two"><div class="card"><h2>Test VAM de 5 minutos</h2><p class="muted">Distancia, ritmo y recuperación cardíaca en un solo registro.</p>' +
    btn('Registrar test', 'vam', true) +
    '</div><div class="card"><h2>Pruebas de campo y laboratorio</h2><p class="muted">Añade resultados y contrasta referencias fisiológicas.</p>' +
    btn('Registrar otra prueba', 'campo') +
    '</div></div>' +
    section('Actividades', btn('Importar archivo COROS', 'importar'));
}
function vam() {
  const p = state.profile,
    r = {
      date: '',
      duration: '',
      sensor: p.sensor,
      rest: p.rest,
      vo: p.vo,
      weight: p.weight,
      ...draft,
    };
  view.innerHTML =
    head('Test VAM · 5 min', 'Evaluación de campo', btn('Volver a Tests', 'tests')) +
    form(
      'vam',
      '<h3>Datos básicos</h3>' +
        grid([
          field('date', 'Fecha y hora', r.date, 'datetime-local', 'required'),
          field('distance', 'Distancia · m', r.distance, 'number', 'required min="0.1"'),
          field(
            'duration',
            'Duración exacta · s',
            r.duration,
            'number',
            'required min="0.1" placeholder="5 minutos = 300 segundos"',
          ),
          hr('peak', 'FC máxima alcanzada (pico)', r.peak),
          hr('end', 'FC al finalizar', r.end),
          hr('mean', 'FC media', r.mean),
          hr('lastMinute', 'FC media último minuto', r.lastMinute),
          hr('refmax', 'FC máxima de referencia', r.refmax),
          select('refkind', 'Origen FC de referencia', stateLabels, r.refkind ?? 'unknown'),
          hr('rest', 'FC en reposo', r.rest),
        ]) +
        check(
          'usePeak',
          'Usar la FC máxima alcanzada como referencia provisional si no dispongo de una máxima válida.',
          r.usePeak,
        ) +
        '<p class="muted">La FC media y el pico registrados se muestran directamente. Para porcentajes y zonas necesitas una FC máxima de referencia o autorizar arriba el uso provisional del pico. Para Karvonen, añade también la FC en reposo.</p>' +
        check(
          'protocol',
          'Confirmo un esfuerzo máximo de cinco minutos en recorrido llano y medido.',
          r.protocol,
        ) +
        '<div id="live-vam" class="notice" aria-live="polite"></div>' +
        details(
          'Contexto y datos opcionales',
          grid([
            hr('historical', 'FC máxima histórica validada', r.historical),
            field('vo', 'VO₂max COROS', r.vo, 'number', 'min="1" max="110"'),
            field('rpe', 'RPE · 1–10', r.rpe, 'number', 'min="1" max="10"'),
            field('weight', 'Peso · kg', r.weight, 'number', 'min="20" max="400"'),
            field('surface', 'Superficie', r.surface, 'text'),
            field('temperature', 'Temperatura · °C', r.temperature),
            field('elevation', 'Desnivel · m', r.elevation),
            field('sensor', 'Sensor', r.sensor, 'text'),
            field('devicePace', 'Ritmo observado · s/km', r.devicePace, 'number', 'min="1"'),
            field(
              'deviceSpeed',
              'Velocidad observada · km/h',
              r.deviceSpeed,
              'number',
              'min="0.1"',
            ),
          ]) + space('notes', 'Observaciones y sensaciones', r.notes),
        ) +
        details(
          'Recuperación cardíaca',
          action('recovery-expand', 'Recuperación a pantalla completa') +
            '<div id="recovery-panel"><div class="row"><output id="timer" class="timer">0:00</output>' +
            action('sound-test', 'Probar sonido') +
            action('start', 'Iniciar y habilitar sonido') +
            action('stop', 'Detener') +
            '</div><p id="next-checkpoint" class="notice">Próximo aviso: 0:30</p><p id="audio-status" class="notice" role="status">Pulsa Probar sonido y comprueba que escuchas dos pitidos. Mantén esta página visible y revisa el volumen multimedia del móvil.</p><p id="checkpoint" class="muted" aria-live="polite">Mantén la pantalla activa para recibir avisos.</p>' +
            grid([
              ...E.checkpoints.map((t) => hr('hr' + t, t + ' s', r['hr' + t])),
              ...[150, 140, 130, 120].map((t) =>
                field('time' + t, 'Hasta ' + t + ' ppm · s', r['time' + t], 'number', 'min="0"'),
              ),
              select(
                'recoveryType',
                'Recuperación',
                { '': 'Sin registrar', activa: 'Activa', pasiva: 'Pasiva' },
                r.recoveryType,
              ),
              field('position', 'Posición', r.position, 'text'),
            ]) +
            '</div>',
        ) +
        details(
          'Protocolo y seguridad',
          '<p class="muted">Tras calentar, registra la distancia máxima sostenible durante 300 s en una pista o recorrido llano medido.</p><p class="muted">' +
            safety +
            '</p>',
        ),
      'Guardar evaluación',
    ) +
    '<div id="live-prescription" aria-live="polite"></div>';
  const current = $('#vam');
  setupRecoveryView(current);
  const update = () => {
    try {
      const raw = formData(current),
        x = E.evaluate(raw, cardiacProfile(raw, p));
      setTestWork(raw, x);
      $('#live-prescription').innerHTML = x.vam
        ? prescription()
        : notice(
            'Para las zonas de ritmo del test se necesitan exactamente 300 segundos y confirmar el protocolo máximo. Los datos cardíacos registrados se muestran arriba.',
          );
      $('#live-vam').textContent =
        (x.vam ? 'VAM estimada' : 'Velocidad media') +
        ' · ' +
        fmt(x.speed, 2) +
        ' km/h · ' +
        E.clock(x.pace) +
        ' min/km';
      $('#live-vam').innerHTML +=
        table(
          ['Indicador cardíaco', 'Resultado'],
          [
            ['FC media registrada · lpm', fmt(E.bpm(raw.mean), 0)],
            ['FC máxima alcanzada · lpm', fmt(E.bpm(raw.peak), 0)],
            ['FC al finalizar · lpm', fmt(E.bpm(raw.end), 0)],
            ['FC máxima de referencia · lpm', fmt(x.reference, 0)],
            ['FC media · % máxima', fmt(x.meanPct)],
            ['FC pico · % máxima', fmt(x.peakPct)],
            ['Reserva · lpm', fmt(x.reserve, 0)],
            ['FC media · % reserva', fmt(x.meanReserve)],
            ...E.checkpoints.map((t) => [
              'Recuperación ' + t + ' s · lpm / %',
              fmt(x.recovery[t]?.delta, 0) + ' / ' + fmt(x.recovery[t]?.percent),
            ]),
          ],
        ) +
        (!x.reference
          ? notice(
              E.bpm(raw.peak)
                ? 'Has indicado un pico del test, pero aún no una FC máxima de referencia. Introduce una máxima de referencia o marca «Usar la FC máxima alcanzada como referencia provisional» para calcular porcentajes y zonas.'
                : 'Para calcular porcentajes y zonas cardíacas, introduce una FC máxima de referencia o un pico del test y autoriza su uso provisional.',
            )
          : !x.reserve
            ? notice(
                'La FC de referencia ya permite calcular porcentajes y zonas por FC máxima. Para calcular la reserva y Karvonen, introduce una FC en reposo válida e inferior a la máxima.',
              )
            : '') +
        x.warnings.map((w) => notice(esc(w))).join('');
    } catch {
      clearTestWork();
      $('#live-prescription').innerHTML = '';
      $('#live-vam').textContent =
        'Introduce distancia y duración válidas para calcular. Para cinco minutos, escribe 300 en «Duración exacta · s». No hace falta guardar ni rellenar la fecha para ver los resultados.';
    }
  };
  update();
  on('#vam', 'input', () => {
    draft = { ...formData(current), activityId: draft.activityId };
    update();
  });
  on('#vam', 'submit', async (e) => {
    e.preventDefault();
    const raw = formData(current),
      result = E.evaluate(raw, cardiacProfile(raw, p));
    const id = await add('tests', {
      raw,
      result,
      profile: { ...cardiacProfile(raw, p) },
      activityId: draft.activityId ?? null,
    });
    draft = {};
    notify(
      temporary
        ? 'Evaluación guardada solo durante esta sesión. Descarga una copia.'
        : 'Evaluación guardada en este navegador. Puedes encontrarla en Evolución.',
    );
    go('informe/' + id);
  });
  const soundStatus = $('#audio-status');
  let activation = 0;
  const sound = async () => {
    try {
      audio ??= recoveryAudio();
      await audio.play();
      soundStatus.textContent =
        'Audio activado: se han emitido dos pitidos. Si no los oyes, revisa el volumen multimedia, el modo silencio y la salida Bluetooth del móvil.';
    } catch (error) {
      soundStatus.textContent =
        'Sin aviso sonoro: ' +
        error.message +
        ' El cronómetro y los avisos visuales siguen disponibles.';
    }
  };
  on('#sound-test', 'click', sound);
  on('#start', 'click', async (event) => {
    stopTimer();
    const request = ++activation;
    const button = event.currentTarget;
    button.disabled = true;
    await sound();
    button.disabled = false;
    if ($('#vam') !== current || request !== activation) return;
    const start = performance.now();
    let index = 0;
    $('#timer').textContent = '0:00';
    $('#next-checkpoint').textContent = 'Próximo aviso: 0:30';
    $('#checkpoint').textContent = 'Primer aviso a los 30 segundos.';
    timer = setInterval(() => {
      const s = Math.floor((performance.now() - start) / 1000);
      $('#timer').textContent = E.clock(Math.min(s, 300));
      let t;
      while (E.checkpoints[index] <= s) t = E.checkpoints[index++];
      $('#next-checkpoint').textContent = E.checkpoints[index]
        ? 'Próximo aviso: ' + E.clock(E.checkpoints[index])
        : 'Recuperación completada: 5:00';
      if (t) {
        $('#checkpoint').textContent =
          'Registra la FC de ' + t + ' segundos' + (s > t ? ' · aviso retrasado' : '');
        sound();
      }
      if (s >= 300) stopTimer();
    }, 125);
  });
  on('#stop', 'click', () => {
    activation++;
    stopTimer();
    $('#checkpoint').textContent = 'Cronómetro detenido.';
  });
}
function stopTimer() {
  clearInterval(timer);
  timer = null;
}
function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
const reportBtns =
  '<div class="actions section">' +
  action('txt', 'Copiar para entrenador / IA') +
  action('csv', 'CSV') +
  action('json', 'JSON') +
  action('pdf', 'PDF / Imprimir') +
  action('png', 'Imagen PNG') +
  '</div>';
function reportControls(getRows, getData = getRows) {
  const text = () =>
    [
      'ViveConUve Performance Lab',
      ...getRows().map((row) => row.map((v) => v ?? '—').join(' · ')),
    ].join('\n');
  on('#txt', 'click', async () => {
    try {
      await navigator.clipboard.writeText(text());
      notify('Informe copiado');
    } catch {
      download('viveconuve.txt', text(), 'text/plain');
    }
  });
  on('#csv', 'click', () =>
    download(
      'viveconuve.csv',
      '\uFEFF' +
        getRows()
          .map((row) =>
            row
              .map((v) => {
                let s = String(v ?? '');
                if (typeof v === 'string' && /^\s*[=+@\-]/.test(s)) s = "'" + s;
                return '"' + s.replaceAll('"', '""') + '"';
              })
              .join(';'),
          )
          .join('\r\n'),
      'text/csv;charset=utf-8',
    ),
  );
  on('#json', 'click', () =>
    download('viveconuve-informe.json', JSON.stringify(getData(), null, 2), 'application/json'),
  );
  on('#pdf', 'click', () => window.print());
  on('#png', 'click', () => {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    const lines = text()
      .split('\n')
      .flatMap((s) => s.match(/.{1,73}/g) ?? ['']);
    if (lines.length > 350)
      throw Error('El informe es demasiado largo para una sola imagen. Usa PDF o CSV.');
    canvas.width = 1040;
    canvas.height = 115 + lines.length * 31;
    ctx.fillStyle = '#101211';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ff6537';
    ctx.font = 'bold 34px system-ui';
    ctx.fillText('ViveConUve Performance Lab', 36, 52);
    ctx.font = '22px system-ui';
    ctx.fillStyle = '#fff';
    lines.forEach((s, i) => ctx.fillText(s, 36, 94 + i * 31));
    canvas.toBlob((blob) => {
      if (blob) download('viveconuve-informe.png', blob, 'image/png');
    });
  });
}
const display = (v) => (typeof v === 'number' ? fmt(v, 2) : esc(v || '—'));
const safeTable = (columns, rows) =>
  table(
    columns,
    rows.map((row) => row.map(display)),
  );
function report(id) {
  const t = state.tests.find((item) => item.id === id);
  if (!t) {
    go('evolucion');
    return;
  }
  const { raw: r, result: x } = t;
  const previous = latest().find((i) => i.raw.date < r.date && i.result.vam && x.vam),
    delta = previous ? E.change(previous.result.vam, x.vam) : null;
  const rows = [
    ['Método', x.vam ? 'VAM estimada · campo 300 s' : 'Velocidad media'],
    ['Fecha', r.date],
    ['Distancia · m', r.distance],
    ['Duración · s', r.duration],
    ['Velocidad · km/h', x.speed],
    ['Ritmo · min/km', E.clock(x.pace)],
    ['Velocidad · m/s', x.ms],
    ['VO₂max indirecto · ml/kg/min', x.vo],
    ['VO₂max COROS · ml/kg/min', r.vo],
    ['Diferencia respecto a COROS', x.voDifference],
    ['Origen FC máxima', stateLabels[x.state]],
    ['FC referencia · ppm', x.reference],
    ['Reserva · ppm', x.reserve],
    ['FC media · % máx', x.meanPct],
    ['FC pico · % máx', x.peakPct],
    ['FC media · % reserva', x.meanReserve],
    ['FC pico · % reserva', x.peakReserve],
    ...E.checkpoints.flatMap((s) => [
      ['FC ' + s + ' s · ppm', r['hr' + s]],
      ['Recuperación ' + s + ' s · ppm', x.recovery[s]?.delta],
      ['Recuperación ' + s + ' s · % FC final', x.recovery[s]?.percent],
    ]),
    ['Cambio observado VAM · km/h', delta?.delta],
    ['Cambio observado VAM · %', delta?.pct],
    ['Versión de fórmulas', x.version],
  ];
  const equivalents = [30, 60, 90, 120, 180, 300].map((s) => [s + ' s', fmt(x.ms * s, 1) + ' m']);
  view.innerHTML =
    head('Informe del test', 'Evaluación', btn('Ver evolución', 'evolucion')) +
    section(
      temporary ? 'Disponible durante esta sesión' : 'Guardado en este dispositivo',
      notice(
        temporary
          ? 'El almacenamiento permanente no está disponible. Descarga una copia antes de cerrar.'
          : 'Este test está en Evolución, dentro de este navegador y dispositivo. No se sincroniza con otros dispositivos.',
      ) +
        '<div class="actions">' +
        btn('Ver mi historial', 'evolucion') +
        action('report-backup', 'Descargar copia de mis datos') +
        '</div>',
    ) +
    section(
      'Resultados',
      safeTable(['Indicador', 'Resultado'], rows) +
        x.warnings.map((w) => notice(esc(w))).join('') +
        '<p class="muted">El VO₂max indirecto tiene incertidumbre individual alta. Compara condiciones y protocolo antes de interpretar cambios.</p>' +
        reportBtns,
    ) +
    section(
      'Distancia a la velocidad observada',
      safeTable(['Intervalo', 'Distancia'], equivalents),
    ) +
    section(
      'Registro original',
      safeTable(
        ['Campo', 'Valor'],
        Object.entries(r).filter(([, v]) => v !== ''),
      ),
    );
  on('#report-backup', 'click', () =>
    download('viveconuve-copia.json', JSON.stringify(state, null, 2), 'application/json'),
  );
  reportControls(
    () => [
      ['Indicador', 'Resultado'],
      ...rows,
      ...equivalents,
      ...x.warnings.map((w) => [w]),
      ['Compara únicamente protocolos y contextos compatibles.'],
      ...Object.entries(r),
    ],
    () => t,
  );
}
function zones() {
  const p = state.profile,
    vam = zoneVam();
  const precedence = { lab: 3, historical: 2, provisional: 1, unknown: 0 };
  const t = latest()
    .filter((item) => item.result.reference)
    .sort((a, b) => precedence[b.result.state] - precedence[a.result.state])[0];
  const hasProfile =
    E.bpm(p.max) &&
    precedence[p.kind] > 0 &&
    precedence[p.kind] >= (precedence[t?.result.state] ?? 0);
  const live = heartReference(state);
  const ref = live.reference ?? (hasProfile ? E.bpm(p.max) : t?.result.reference),
    kind = live.state ?? (hasProfile ? p.kind : t?.result.state);
  const rest = live.rest ?? E.bpm(p.rest) ?? E.bpm(t?.raw.rest),
    reserve = ref && rest && ref > rest ? ref - rest : null;
  const renderModel = (title, model, link, isC) => {
    const rows = model.map((z) => {
      const speed = scale(z.v, vam),
        fmtSpeed = (v) => fmt(v, 2),
        fmtPace = (v) => E.clock(E.pace(v));
      return [
        z.id + ' · ' + z.label,
        rangeText(z.v),
        rangeText(speed, fmtSpeed),
        rangeText(speed, fmtPace, true),
        rangeText(z.hr),
        rangeText(scale(z.hr, ref), (v) => fmt(v, 1)),
        rangeText(z.res),
        rangeText(scale(z.res, reserve, rest), (v) => fmt(v, 1)),
        isC ? rangeText(z.vpeak) : rangeText(z.vo),
        isC ? z.rpe : z.lactate,
        isC ? '—' : z.method,
      ];
    });
    return {
      title,
      rows,
      html: section(
        title,
        safeTable(
          [
            'Zona',
            '% VAM',
            'km/h',
            'min/km',
            '% FCmáx',
            'ppm',
            '% Reserva',
            'ppm reserva',
            isC ? '% Vpico' : '% VO₂max',
            isC ? 'Borg 6–20' : 'Lactato mmol/L',
            'Método',
          ],
          rows,
        ) +
          '<p><a href="' +
          link +
          '">Publicación original</a></p>',
      ),
    };
  };
  const a = renderModel('Pallarés y Morán-Navarro · Tabla 1', pallares, references.pallares, false),
    b = renderModel('Cerezuela-Espejo · Tabla 4', cerezuela, references.cerezuela, true);
  const c = E.ecs.map(([id, label, coeff]) => [id, label, coeff]);
  const bars = Array.from(
    { length: 8 },
    (_, i) =>
      '<div><strong>' +
      pallares[i].id +
      '</strong>' +
      [pallares[i], cerezuela[i]]
        .map((z, j) =>
          z
            ? '<div class="zonebar" title="' +
              esc((j ? 'Cerezuela-Espejo' : 'Pallarés') + ' · ' + rangeText(z.v)) +
              '"><span style="width:' +
              ((z.v.max ?? 180) - (z.v.min ?? 0)) / 1.8 +
              '%;margin-left:' +
              (z.v.min ?? 0) / 1.8 +
              '%;background:' +
              (j ? 'var(--green)' : 'var(--brand)') +
              '"></span></div>'
            : '',
        )
        .join('') +
      '</div>',
  ).join('');
  const customRows = state.zones.map((z) => [
    z.name,
    z.min,
    z.max,
    z.paceLow,
    z.paceHigh,
    z.hrMin,
    z.hrMax,
    z.rpe,
    z.threshold,
  ]);
  view.innerHTML =
    head('Zonas de entrenamiento', 'Prescripción', btn('Calcular ritmos', 'ritmos')) +
    notice(
      (vam ? 'VAM de referencia · ' + fmt(vam) + ' km/h. ' : 'VAM pendiente. ') +
        (ref
          ? 'FC de referencia ' + ref + ' ppm · ' + esc(stateLabels[kind]) + '.'
          : 'FC máxima desconocida. Los límites cardíacos individuales quedan pendientes.') +
        (kind === 'provisional' ? ' La referencia provisional puede infravalorar las zonas.' : '') +
        (!reserve ? ' Reserva pendiente.' : ''),
    ) +
    section(
      'Comparador por % VAM',
      '<p class="muted">Naranja · Pallarés y Morán-Navarro. Verde · Cerezuela-Espejo. Escala visual de 0 a 180 %. Los rangos abiertos continúan fuera de la escala.</p>' +
        bars,
    ) +
    a.html +
    b.html +
    section(
      'Cejuela-Anta y Esteve-Lanao',
      safeTable(['Zona', 'Intensidad', 'Coeficiente'], c) + btn('Registrar ECOs', 'carga'),
    ) +
    section(
      'Zonas personalizadas',
      safeTable(
        [
          'Nombre',
          'km/h mín.',
          'km/h máx.',
          's/km rápido',
          's/km lento',
          'FC mín.',
          'FC máx.',
          'RPE',
          'Umbral',
        ],
        customRows,
      ) +
        form(
          'custom',
          grid([
            field('name', 'Nombre', '', 'text', 'required maxlength="50"'),
            field('min', 'Velocidad mínima · km/h', '', 'number', 'min="0.1"'),
            field('max', 'Velocidad máxima · km/h', '', 'number', 'min="0.1"'),
            field('paceLow', 'Ritmo rápido · s/km', '', 'number', 'min="1"'),
            field('paceHigh', 'Ritmo lento · s/km', '', 'number', 'min="1"'),
            hr('hrMin', 'FC mínima'),
            hr('hrMax', 'FC máxima'),
            field('rpe', 'RPE', '', 'number', 'min="1" max="10"'),
            field('threshold', 'Umbral o criterio', '', 'text'),
          ]),
          'Guardar zona',
        ),
    ) +
    reportBtns;
  on('#custom', 'submit', async (e) => {
    e.preventDefault();
    const z = formData(e.currentTarget);
    if (
      (z.min && z.max && +z.min > +z.max) ||
      (z.hrMin && z.hrMax && +z.hrMin > +z.hrMax) ||
      (z.paceLow && z.paceHigh && +z.paceLow > +z.paceHigh)
    )
      throw Error('Revisa el orden de los límites.');
    await persist((s) => ({ ...s, zones: [...s.zones.filter((i) => i.name !== z.name), z] }));
    render();
    notify('Zona guardada. Para editarla usa el mismo nombre.');
  });
  reportControls(() => [
    [a.title],
    ...a.rows,
    [b.title],
    ...b.rows,
    ['ECOs'],
    ...c,
    ['Personalizadas'],
    ...customRows,
  ]);
}
function splits() {
  renderSplits(view);
}

function fieldTest() {
  const requested = new URLSearchParams(location.hash.split('?')[1]).get('tipo');
  const type = Object.hasOwn(testsInfo, requested) ? requested : 'functional';
  const [label, protocol] = testsInfo[type] ?? testsInfo.functional;
  const speedField = (name, label) => field(name, label, '', 'number', 'min="0.1" max="45"');
  const common = [field('date', 'Fecha y hora', '', 'datetime-local', 'required')];
  let fields = [];
  if (type === 'critical')
    fields = [space('points', 'Esfuerzos, uno por línea · segundos,metros', '')];
  else if (type === 'drift')
    fields = [
      speedField('v1', 'Primera mitad · km/h'),
      hr('h1', 'FC media primera mitad'),
      speedField('v2', 'Segunda mitad · km/h'),
      hr('h2', 'FC media segunda mitad'),
    ];
  else if (type === 'talk')
    fields = [
      speedField('v1', 'Última etapa cómoda · km/h'),
      hr('h1', 'FC etapa cómoda'),
      speedField('v2', 'Primera etapa dudosa · km/h'),
      hr('h2', 'FC etapa dudosa'),
    ];
  else if (type === 'lab' || type === 'lactate')
    fields = [
      select(
        'metric',
        'Indicador',
        { VT1: 'VT1', MLSS: 'MLSS', VT2: 'VT2', VAM: 'VAM', VO2: 'VO₂max' },
        'VT1',
      ),
      speedField('v1', 'Velocidad · km/h'),
      hr('h1', 'FC asociada'),
      field('vo', 'VO₂max · ml/kg/min', '', 'number', 'min="1" max="110"'),
      field('method', 'Método o laboratorio', '', 'text', 'required'),
    ];
  else
    fields = [
      /^[0-9]+$/.test(type)
        ? field(
            'distance',
            'Distancia · m',
            '',
            'number',
            'readonly placeholder="Distancia fija del protocolo"',
          )
        : field('distance', 'Distancia · m', '', 'number', 'required min="1"'),
      field(
        'duration',
        'Duración · s',
        '',
        'number',
        ['cooper', 'functional'].includes(type)
          ? 'readonly placeholder="Duración fija del protocolo"'
          : 'required min="1"',
      ),
      hr('h1', 'FC media'),
    ];
  view.innerHTML =
    head('Pruebas de campo', 'Laboratorio', btn('Volver a Tests', 'tests')) +
    form(
      'field-test',
      select(
        'testType',
        'Protocolo',
        Object.fromEntries(Object.entries(testsInfo).map(([k, v]) => [k, v[0]])),
        type,
      ) +
        notice(esc(protocol)) +
        grid([...common, ...fields]) +
        space('notes', 'Contexto y observaciones') +
        details('Seguridad', '<p>' + safety + '</p>'),
      'Guardar ' + label,
    );
  on('[name=testType]', 'change', (e) => go('campo?tipo=' + encodeURIComponent(e.target.value)));
  on('#field-test', 'submit', async (e) => {
    e.preventDefault();
    const r = formData(e.currentTarget);
    if (type === 'cooper') r.duration = 720;
    if (type === 'functional') r.duration = 1800;
    if (/^[0-9]+$/.test(type)) r.distance = Number(type);
    let result = {};
    if (type === 'critical') {
      const pts = r.points
        .trim()
        .split(/\n/)
        .map((s) => s.split(/[,;\s]+/).map(Number))
        .map(([s, m]) => ({ s, m }));
      if (pts.some((p) => p.s < 120 || p.s > 900 || (p.m * 3.6) / p.s > 45))
        throw Error('Usa esfuerzos de 120 a 900 s.');
      result = E.critical(pts);
      if (!result)
        throw Error(
          'Se requieren al menos tres duraciones distintas y un ajuste con velocidad y D′ positivas.',
        );
    } else if (type === 'drift') {
      result = { drift: E.drift(r.v1, r.h1, r.v2, r.h2) };
      if (result.drift == null) throw Error('Completa la velocidad y la FC de las dos mitades.');
    } else if (type === 'talk') {
      if (!E.positive(r.v1) || !E.positive(r.v2) || +r.v2 <= +r.v1)
        throw Error('Registra las dos velocidades en orden ascendente.');
      result = { comfortable: +r.v1, doubtful: +r.v2, heart: E.bpm(r.h1) };
    } else if (type === 'lab' || type === 'lactate') {
      result = {
        metric: r.metric,
        speed: E.positive(r.v1),
        heart: E.bpm(r.h1),
        vo: E.positive(r.vo),
      };
      if (r.metric === 'VO2' ? !result.vo : !result.speed)
        throw Error('Falta el valor del indicador seleccionado.');
    } else {
      result = {
        speed: (r.distance * 3.6) / r.duration,
        vo: type === 'cooper' ? E.cooper(r.distance) : null,
        heart: E.bpm(r.h1),
      };
      if (result.speed > 45) throw Error('Velocidad fuera de rango.');
    }
    await add('field', { type, raw: r, result });
    notify('Prueba guardada');
    go('evolucion');
  });
}
function load() {
  const weekly = loadHistory(
    state.loads.map((l) => ({
      fields: { 'lab-load-date': l.raw.date },
      load: { method: 'session-RPE', value: l.srpe },
    })),
  ).weeks;
  const sport = {
    running: 'Carrera',
    swim: 'Natación',
    bike: 'Ciclismo',
    strength: 'Fuerza',
    hybrid: 'Estaciones híbridas',
  };
  const grouped = (key) =>
    Object.entries(
      state.loads.reduce((acc, l) => {
        const d = key(l.raw.date);
        const v = (acc[d] ??= [0, 0, 0, 0]);
        if (l.ecos != null) {
          v[0] += l.ecos;
          v[2]++;
        }
        if (l.srpe != null) {
          v[1] += l.srpe;
          v[3]++;
        }
        return acc;
      }, {}),
    ).sort(([a], [b]) => b.localeCompare(a));
  const week = (d) => {
    const date = new Date(d + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  };
  const periodRows = [
    ['Día', grouped((d) => d)],
    ['Semana desde el lunes', grouped(week)],
    ['Mes', grouped((d) => d.slice(0, 7))],
  ].map(([title, list]) => [
    title,
    list.map(([date, v]) => [date, v[2] ? v[0] : null, v[3] ? v[1] : null]),
  ]);
  const distribution = E.ecs.map(([id, , coeff], i) => [
    id,
    coeff,
    state.loads.filter((l) => l.ecos != null).reduce((a, l) => a + l.minutes[i], 0),
  ]);
  view.innerHTML =
    head('Carga de entrenamiento', 'ECOs y sRPE') +
    form(
      'load',
      grid([
        field('date', 'Fecha', '', 'date', 'required'),
        select('sport', 'Modalidad', sport, 'running'),
        field('duration', 'Duración de sesión · min', '', 'number', 'min="0.1"'),
        field('effort', 'RPE de sesión · 0–10', '', 'number', 'min="0" max="10"'),
      ]) +
        check('transition', 'Segundo segmento de una transición de triatlón.') +
        details(
          'Minutos por zona ECOs',
          grid(
            E.ecs.map(([z, name, n], i) =>
              field('z' + i, esc(z + ' · ×' + n + ' · ' + name), '', 'number', 'min="0"'),
            ),
          ),
        ) +
        '<p class="muted">Factor carrera 1, natación 0,75 y ciclismo 0,5. Las estaciones y la fuerza solo admiten sRPE.</p>',
      'Guardar sesión',
    ) +
    action('rest-day', 'Registrar día de descanso') +
    section(
      'Carga semanal · sRPE',
      safeTable(
        ['Semana', 'Días observados', 'Total · UA', 'Monotonía', 'Strain'],
        weekly.map((w) => [w.date, w.observed, w.total, w.monotony, w.strain]),
      ),
    ) +
    notice(
      'La monotonía y el strain requieren siete días registrados y variación de carga. Los días sin registro no se convierten en descansos ni en ceros.',
    ) +
    periodRows
      .map(([title, rows]) => section(title, safeTable(['Periodo', 'ECOs', 'sRPE'], rows)))
      .join('') +
    section('Distribución acumulada', safeTable(['Zona', 'Coeficiente', 'Minutos'], distribution)) +
    reportBtns;
  on('#rest-day', 'click', async () => {
    const raw = formData($('#load'));
    if (!raw.date) throw Error('Indica la fecha del descanso.');
    if (
      raw.duration ||
      raw.effort ||
      Array.from({ length: 8 }, (_, i) => raw['z' + i]).some(Boolean)
    )
      throw Error('Vacía los datos de entrenamiento antes de declarar un descanso.');
    await add('loads', {
      raw: { ...raw, kind: 'rest' },
      minutes: Array(8).fill(0),
      ecos: null,
      srpe: 0,
    });
    render();
    notify('Descanso registrado expresamente');
  });
  on('#load', 'submit', async (e) => {
    e.preventDefault();
    const raw = formData(e.currentTarget),
      minutes = E.ecs.map((_, i) => E.num(raw['z' + i]) ?? 0);
    const sum = minutes.reduce((a, v) => a + v, 0),
      duration = E.positive(raw.duration) ?? sum;
    if (raw.duration && sum > duration)
      throw Error('Los minutos por zona superan la duración de sesión.');
    if (!sum && E.srpe(duration, raw.effort) == null)
      throw Error('Añade minutos por zona o duración y RPE.');
    const ecos = sum ? E.loadScore(minutes, raw.sport, raw.transition === 'on') : null,
      srpe = E.srpe(duration, raw.effort);
    if (ecos == null && srpe == null) throw Error('Esta modalidad requiere duración y RPE.');
    await add('loads', { raw, minutes, ecos, srpe });
    render();
    notify('Sesión guardada');
  });
  reportControls(
    () => [
      ...periodRows.flatMap(([title, rows]) => [[title, 'ECOs', 'sRPE'], ...rows]),
      ['Zona', 'Coeficiente', 'Minutos'],
      ...distribution,
    ],
    () => state.loads,
  );
}
function importView() {
  view.innerHTML =
    head('Importar actividad', 'COROS', btn('Volver a Tests', 'tests')) +
    section(
      'Archivo local',
      '<p class="muted">FIT, TCX y GPX de COROS. CSV con cabeceras de unidades explícitas. Se conservan los bytes originales en la copia local.</p><label>Seleccionar archivo<input type="file" id="activity-file" accept=".fit,.tcx,.gpx,.csv"></label>',
    ) +
    section(
      'Actividades guardadas',
      state.activities.length
        ? state.activities.map((a, i) => btn(esc(a.name), 'importar/' + i)).join(' ')
        : empty('Sin actividades importadas.'),
    ) +
    '<div id="activity-preview"></div>';
  on('#activity-file', 'change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const data = await readActivity(file);
    await add('activities', data);
    go('importar/' + (state.activities.length - 1));
    notify('Actividad guardada localmente');
  });
  if (!activity) return;
  const points = activity.points;
  $('#activity-preview').innerHTML = section(
    esc(activity.name),
    '<p>' +
      points.length +
      ' registros · ' +
      activity.laps.length +
      ' vueltas · ' +
      fmt(activity.ascent) +
      ' m de ascenso acumulado</p>' +
      activity.notes.map((n) => notice(esc(n))).join('') +
      '<label>Instante de la actividad<input type="range" id="cursor" min="0" max="' +
      (points.length - 1) +
      '" value="0"></label><p id="sample"></p><div class="grid">' +
      section(
        'FC · ppm',
        graph(
          points.map((p) => p.hr),
          'FC',
        ),
      ) +
      section(
        'Ritmo · s/km',
        graph(
          points.map((p) => (E.positive(p.s) ? 1000 / p.s : null)),
          'Ritmo',
        ),
      ) +
      section(
        'Distancia · m',
        graph(
          points.map((p) => p.d),
          'Distancia',
        ),
      ) +
      '</div>' +
      details(
        'Vueltas y eventos FIT',
        safeTable(
          ['Inicio · Unix s', 'Duración · s', 'Distancia · m'],
          activity.laps.map((l) => [l.start, l.seconds, l.distance]),
        ) +
          safeTable(
            ['Evento · Unix s', 'Tipo', 'Código'],
            (activity.events ?? []).map((e) => [e.t, e.type, e.event]),
          ),
      ) +
      form(
        'window',
        grid([
          field('start', 'Inicio · segundos transcurridos', '', 'number', 'min="0" required'),
          field('length', 'Duración · s', '', 'number', 'min="1" required'),
        ]),
        'Enviar intervalo a Test',
      ),
  );
  function cursor() {
    const p = points[$('#cursor').value];
    $('#sample').textContent = [
      E.clock(p.t),
      fmt(p.d) + ' m',
      fmt(p.hr) + ' ppm',
      E.clock(E.positive(p.s) ? 1000 / p.s : null) + ' /km',
      fmt(p.alt) + ' m alt.',
      fmt(p.cad) + ' cad.',
      fmt(p.power) + ' W',
    ].join(' · ');
  }
  on('#cursor', 'input', cursor);
  cursor();
  on('#window', 'submit', (e) => {
    e.preventDefault();
    const r = formData(e.currentTarget),
      values = selectInterval(activity, +r.start, +r.length);
    const timestamp = activity.anchor + Number(r.start);
    const date = timestamp > 631065600 ? new Date(timestamp * 1000) : null;
    draft = {
      ...values,
      date: date
        ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
        : now(),
      activityId: activity.id,
      notes: 'Intervalo importado de ' + activity.name + ' · desde ' + r.start + ' s.',
    };
    go('vam');
  });
}
function hyrox() {
  const p = state.profile,
    logs = state.races.slice().reverse(),
    last = logs[0];
  const rule = 'https://maintain.hyrox.com/rulebooks/HYROX_RulebookSingles_EN.pdf';
  const stationsSpec = ['1.000 m', '50 m', '50 m', '80 m', '1.000 m', '200 m', '100 m', '100 rep.'];
  const divisions = { wo: 'Women Open', mo: 'Men Open', wp: 'Women Pro', mp: 'Men Pro' };
  const weights = {
    wo: [102, 78, 16, 10, 4],
    mo: [152, 103, 24, 20, 6],
    wp: [152, 103, 24, 20, 6],
    mp: [202, 153, 32, 30, 9],
  };
  const days = p.raceDate
    ? Math.round((Date.parse(p.raceDate) - Date.parse(day())) / 86400000)
    : null;
  view.innerHTML =
    head('HYROX', 'Laboratorio de competición') +
    '<p>Simulador Singles con los parciales del original. Para dobles y relevos, abre el <a href="/planificador-hyrox.html">planificador HYROX de ViveConUve</a>.</p>' +
    '<section class="hero"><div class="eyebrow">Próximo objetivo</div><h2>' +
    esc(p.race || 'HYROX') +
    '</h2><p>' +
    esc(p.raceDate || 'Fecha pendiente') +
    (days != null && days >= 0 ? ' · ' + days + ' días' : '') +
    ' · Objetivo ' +
    (p.goal ? E.clock(p.goal * 60) : '—') +
    '</p>' +
    btn('Editar competición', 'perfil') +
    '</section>' +
    form(
      'race',
      grid([
        field('date', 'Fecha', '', 'date', 'required'),
        select(
          'division',
          'División · referencia Singles 2026/27',
          divisions,
          last?.raw.division ?? 'mo',
        ),
        field('goal', 'Objetivo personalizado · min', p.goal, 'number', 'min="1"'),
        field('fresh', 'Referencia en fresco · s/km', last?.raw.fresh, 'number', 'min="1"'),
        field('rox', 'Roxzone total · s', last?.raw.rox, 'number', 'min="0" required'),
      ]) +
        '<p class="muted">Introduce parciales de un simulacro o de un escenario. El total suma tus entradas.</p><div id="race-rows">' +
        E.stations
          .map(
            (label, i) =>
              '<div class="grid two section"><div>' +
              field(
                'r' + i,
                'Carrera ' + (i + 1) + ' · 1 km · s',
                last?.raw['r' + i],
                'number',
                'min="1" required',
              ) +
              '</div><div>' +
              field(
                's' + i,
                label + ' · ' + stationsSpec[i] + ' · s',
                last?.raw['s' + i],
                'number',
                'min="1" required',
              ) +
              '</div></div>',
          )
          .join('') +
        '</div>' +
        notice(
          '<span id="weights"></span> <a href="' +
            rule +
            '">Reglamento Singles 2026/27</a> · Confirma la edición de tu carrera.',
        ) +
        space('notes', 'Hipótesis y condiciones', last?.raw.notes) +
        '<div class="actions">' +
        submit('Simular') +
        action('save-race', 'Guardar simulacro') +
        '</div>',
    ) +
    section(
      'Escenarios',
      '<div id="race-result">' +
        empty('Completa los parciales para comparar objetivos.') +
        '</div>' +
        reportBtns,
    ) +
    section(
      'Simulacros guardados',
      graph(
        [...logs].reverse().map((l) => l.result.total / 60),
        'Tiempo total · minutos',
      ) +
        safeTable(
          ['Fecha', 'División', 'Tiempo', 'Notas'],
          logs.map((l) => [
            l.raw.date,
            divisions[l.raw.division],
            E.clock(l.result.total),
            l.raw.notes,
          ]),
        ),
    );
  let rows = [];
  let reportData = null;
  function showWeights() {
    const w = weights[$('[name=division]').value];
    $('#weights').textContent =
      'Trineo (peso total) ' +
      w[0] +
      ' / ' +
      w[1] +
      ' kg · Farmers 2×' +
      w[2] +
      ' kg · Lunges ' +
      w[3] +
      ' kg · Wall balls ' +
      w[4] +
      ' kg.';
  }
  showWeights();
  on('[name=division]', 'change', showWeights);
  function calculate(raw) {
    const runs = E.stations.map((_, i) => raw['r' + i]),
      work = E.stations.map((_, i) => raw['s' + i]);
    const goals = E.positive(raw.goal) ? [raw.goal * 60] : [];
    const result = E.hyrox(runs, work, raw.rox, [...new Set(goals)], raw.fresh);
    if (!result) throw Error('Completa las ocho carreras, las ocho estaciones y la Roxzone.');
    const summary = [
      ['Total', E.clock(result.total)],
      ['Carrera', E.clock(result.run)],
      ['Estaciones', E.clock(result.station)],
      ['Roxzone', E.clock(+raw.rox)],
      ['Ritmo medio carrera', E.clock(result.pace) + ' /km'],
    ];
    const scenarios = result.scenarios.map((s) => [
      E.clock(s.goal),
      E.clock(s.margin),
      s.pace > 0 ? E.clock(s.pace) : 'Sin tiempo disponible',
      E.clock(s.stationBudget),
    ]);
    const segments = E.stations.map((name, i) => [
      i + 1,
      name,
      E.clock(+runs[i]),
      E.clock(+work[i]),
      result.compromised ? result.compromised[i] : null,
    ]);
    rows = [
      ...summary,
      ['Objetivo', 'Margen', 'Ritmo necesario', 'Presupuesto estaciones'],
      ...scenarios,
      ['Tramo', 'Estación', 'Carrera', 'Estación', 'Diferencia vs. fresco · s'],
      ...segments,
      ['Hipótesis', raw.notes],
    ];
    reportData = { raw, result };
    $('#race-result').innerHTML =
      safeTable(['Resumen', 'Tiempo'], summary) +
      safeTable(
        ['Objetivo', 'Margen', 'Ritmo necesario · /km', 'Presupuesto estaciones'],
        scenarios,
      ) +
      safeTable(
        ['Tramo', 'Estación', 'Carrera', 'Estación', 'Diferencia vs. fresco · s'],
        segments,
      ) +
      notice(
        'El margen positivo indica tiempo de sobra. Los presupuestos negativos indican un objetivo incompatible con las entradas. El primer tramo sirve como comparación previa a las estaciones.',
      );
    return result;
  }
  on('#race', 'submit', (e) => {
    e.preventDefault();
    calculate(formData(e.currentTarget));
  });
  on('#save-race', 'click', async () => {
    const f = $('#race');
    if (!f.reportValidity()) return;
    const raw = formData(f),
      result = calculate(raw);
    await add('races', { raw, result });
    notify('Simulacro guardado');
    render();
  });
  reportControls(
    () => rows,
    () => reportData,
  );
  if (last) calculate(last.raw);
}
function evolution() {
  const records = latest(),
    chron = records.slice().reverse(),
    fieldRecords = state.field.slice().sort((a, b) => b.raw.date.localeCompare(a.raw.date));
  const t = lastVam();
  const labVam = fieldRecords.find((f) => f.type === 'lab' && f.result.metric === 'VAM');
  const base = labVam?.result.speed ?? t?.result.vam;
  const models = Object.entries(population).map(([id, [lo, hi]]) => {
    const record =
      fieldRecords.find((f) => f.type === 'lab' && f.result.metric === id) ??
      fieldRecords.find((f) => f.type === 'lactate' && f.result.metric === id);
    return [
      id,
      record
        ? fmt(record.result.speed) + ' km/h'
        : base
          ? fmt((base * lo) / 100) + '–' + fmt((base * hi) / 100) + ' km/h'
          : '—',
      record
        ? E.clock(E.pace(record.result.speed))
        : base
          ? E.clock(E.pace((base * hi) / 100)) + '–' + E.clock(E.pace((base * lo) / 100))
          : '—',
      record?.result.heart,
      record && base ? fmt((100 * record.result.speed) / base) + ' %' : lo + '–' + hi + ' %',
      record ? record.raw.method : 'Cerezuela-Espejo · IC de la media',
      record?.raw.date ?? (base ? (labVam?.raw.date ?? t?.raw.date) : null),
      record ? 'Según protocolo registrado' : 'Incertidumbre individual desconocida',
    ];
  });
  const critical = fieldRecords.find((f) => f.type === 'critical');
  const laboratoryVo = fieldRecords.find((f) => f.type === 'lab' && f.result.metric === 'VO2');
  const summary = [
    [
      'VAM',
      base,
      base ? E.clock(E.pace(base)) : null,
      labVam ? 'Ergoespirometría' : 'Test máximo de campo',
      labVam?.raw.date ?? t?.raw.date,
    ],
    [
      'VO₂max · ml/kg/min',
      laboratoryVo?.result.vo ?? t?.result.vo,
      null,
      laboratoryVo ? 'Ergoespirometría' : 'Estimación indirecta',
      laboratoryVo?.raw.date ?? t?.raw.date,
    ],
    [
      'Velocidad crítica',
      critical?.result.speed,
      E.clock(E.pace(critical?.result.speed)),
      'Ajuste distancia-tiempo',
      critical?.raw.date,
    ],
    [
      'D′ · m',
      critical?.result.dPrime,
      null,
      critical ? 'Error residual ' + fmt(critical.result.rmse) + ' m' : 'Sin prueba suficiente',
      critical?.raw.date,
    ],
    ['Reserva · ppm', t?.result.reserve, null, 'FC de referencia − FC reposo', t?.raw.date],
    [
      'Recuperación 60 s · ppm',
      t?.result.recovery?.[60]?.delta,
      null,
      'FC final − FC a 60 s',
      t?.raw.date,
    ],
  ];
  const trends = [
    ['VAM estimada · km/h', chron.map((a) => a.result.vam)],
    ['VO₂max indirecto · ml/kg/min', chron.map((a) => a.result.vo)],
    ['Recuperación a 60 s · ppm', chron.map((a) => a.result.recovery[60]?.delta)],
    ['Peso en el test · kg', chron.map((a) => E.num(a.raw.weight))],
    ...Object.keys(population).map((k) => [
      k + ' registrado · km/h',
      fieldRecords
        .filter((f) => f.result.metric === k)
        .reverse()
        .map((f) => f.result.speed),
    ]),
    [
      'ECOs por sesión',
      state.loads
        .slice()
        .sort((a, b) => a.raw.date.localeCompare(b.raw.date))
        .map((f) => f.ecos),
    ],
  ];
  const options = Object.fromEntries(
    records.map((t) => [t.id, t.raw.date.replace('T', ' ') + ' · ' + t.raw.distance + ' m']),
  );
  const talk = fieldRecords.find((f) => f.type === 'talk');
  const compareRows = () =>
    Array.from($('#comparison')?.querySelectorAll('tr') ?? []).map((tr) =>
      Array.from(tr.cells).map((c) => c.textContent),
    );
  view.innerHTML =
    head('Evolución', 'Historial y perfil', btn('Registrar test', 'vam', true)) +
    '<div class="grid two">' +
    trends.map(([s, v]) => section(s, graph(v, s))).join('') +
    '</div>' +
    section(
      'Perfil fisiológico',
      safeTable(['Indicador', 'Valor / km/h', 'Ritmo /km', 'Método', 'Fecha'], summary) +
        safeTable(
          [
            'Umbral',
            'Velocidad',
            'Ritmo /km',
            'FC · ppm',
            '% VAM',
            'Fuente o método',
            'Fecha',
            'Incertidumbre',
          ],
          models,
        ) +
        notice(
          'Los intervalos de Cerezuela-Espejo describen la media del grupo. El test del habla, MLSS, VT1, VT2 y velocidad crítica conservan su significado propio.',
        ) +
        (talk && base
          ? notice(
              'Habla cómoda hasta ' +
                fmt(talk.result.comfortable) +
                ' km/h. Primera etapa dudosa ' +
                fmt(talk.result.doubtful) +
                ' km/h. Referencia poblacional VT1 ' +
                fmt(0.59 * base) +
                '–' +
                fmt(0.65 * base) +
                ' km/h. Usa una evaluación específica para ajustar el umbral.',
            )
          : '') +
        btn('Añadir evaluación', 'campo'),
    ) +
    section(
      'Comparar evaluaciones',
      records.length > 1
        ? grid([
            select('a', 'Evaluación inicial', options, records[1].id),
            select('b', 'Evaluación final', options, records[0].id),
          ]) + '<div id="comparison" class="section"></div>'
        : empty('Guarda al menos dos tests para comparar.'),
    ) +
    section(
      'Tests guardados',
      records.length
        ? table(
            ['Fecha', 'Distancia', 'Velocidad', 'Ritmo', 'Informe'],
            records.map((t) => [
              sourceDate(t),
              esc(t.raw.distance) + ' m',
              fmt(t.result.speed, 2) + ' km/h',
              E.clock(t.result.pace),
              btn('Abrir', 'informe/' + esc(t.id)),
            ]),
          )
        : empty('Todavía no has registrado un test.'),
    ) +
    section(
      'Otras evaluaciones',
      safeTable(
        ['Fecha', 'Prueba', 'Resultado', 'Contexto'],
        fieldRecords.map((f) => [
          f.raw.date,
          testsInfo[f.type]?.[0],
          Object.entries(f.result)
            .filter(([, v]) => v != null)
            .map(([k, v]) => k + ' ' + (typeof v === 'number' ? fmt(v, 2) : v))
            .join(' · '),
          f.raw.notes,
        ]),
      ),
    ) +
    reportBtns;
  function compare() {
    if (records.length < 2) return;
    const a = records.find((t) => t.id === $('[name=a]').value),
      b = records.find((t) => t.id === $('[name=b]').value);
    const rows = [
      ['VAM · km/h', a.result.vam, b.result.vam],
      ['Ritmo · s/km', a.result.vam ? a.result.pace : null, b.result.vam ? b.result.pace : null],
      ['Recuperación 60 s · ppm', a.result.recovery[60]?.delta, b.result.recovery[60]?.delta],
      ['VO₂max indirecto', a.result.vo, b.result.vo],
      ['Peso · kg', E.num(a.raw.weight), E.num(b.raw.weight)],
    ];
    const comparison = compareTests(a, b);
    const same =
      a.raw.surface &&
      a.raw.surface === b.raw.surface &&
      a.raw.sensor &&
      a.raw.sensor === b.raw.sensor;
    rows.push([
      comparison.paceClose ? 'FC media a ritmo similar · lpm' : 'FC media a distinto ritmo · lpm',
      E.bpm(a.raw.mean),
      E.bpm(b.raw.mean),
    ]);
    $('#comparison').innerHTML =
      (comparison.sameRecord
        ? notice('Has seleccionado el mismo test. Elige dos registros distintos para comparar.')
        : '') +
      '<div class="grid metrics">' +
      comparison.metrics
        .map((m) =>
          tile(
            m.label,
            (m.delta == null ? '—' : (m.delta > 0 ? '+' : '') + fmt(m.delta, 2)) + ' ' + m.unit,
            m.pct == null
              ? 'Sin datos suficientes'
              : (m.pct > 0 ? '+' : '') + fmt(m.pct, 1) + ' % respecto al inicial',
          ),
        )
        .join('') +
      '</div>' +
      safeTable(
        ['Indicador', 'Inicial', 'Final', 'Cambio', 'Cambio %'],
        rows.map(([id, x, y]) => {
          const d = E.change(x, y);
          return [id, x, y, d?.delta, d?.pct];
        }),
      ) +
      safeTable(
        ['Condición registrada', 'Inicial', 'Final', 'Comparabilidad'],
        comparison.conditions.map((c) => [c.label, c.initial, c.final, c.status]),
      ) +
      notice(
        comparison.recoveryComparable
          ? 'Coinciden el tipo y la postura de recuperación registrados. El cambio observado no es una clasificación clínica.'
          : 'La recuperación se muestra de forma descriptiva: faltan condiciones coincidentes de tipo o postura para una comparación equivalente.',
      ) +
      notice(
        'Cambios observados. ' +
          (same
            ? 'Coinciden superficie y sensor registrados.'
            : 'Comprueba la comparabilidad de superficie y sensor.') +
          ' Revisa temperatura, desnivel, recuperación, descanso y protocolo. Repeticiones comparables aumentan la confianza.',
      );
  }
  on('[name=a]', 'change', compare);
  on('[name=b]', 'change', compare);
  compare();
  reportControls(
    () => [
      ['Perfil fisiológico'],
      ...summary,
      ...models,
      ['Comparación'],
      ...compareRows(),
      ['Historial'],
      ...records.map((t) => [t.raw.date, t.raw.distance, t.result.vam, t.result.pace]),
    ],
    () => ({ tests: records, field: fieldRecords }),
  );
}
function theme() {
  document
    .querySelector('#performance-app')
    .classList.toggle('light', state.profile.theme !== 'dark');
}
$('#theme').addEventListener('click', async () => {
  try {
    await persist((s) => ({
      ...s,
      profile: { ...s.profile, theme: s.profile.theme === 'light' ? 'dark' : 'light' },
    }));
    theme();
  } catch (e) {
    notify(e.message);
  }
});
function render() {
  stopTimer();
  theme();
  const route = (location.hash.slice(1) || 'inicio').split(/[/?]/)[0],
    id = location.hash.split('/')[1];
  const active =
    {
      vam: 'tests',
      campo: 'tests',
      importar: 'tests',
      ritmos: 'zonas',
      carga: 'evolucion',
      informe: 'evolucion',
    }[route] ?? route;
  $('#nav').innerHTML = Object.entries(nav)
    .map(
      ([k, [label, icon]]) =>
        '<button data-route="' +
        k +
        '" ' +
        (k === active ? 'aria-current="page"' : '') +
        '><span aria-hidden="true" class="nav-icon">' +
        icon +
        '</span>' +
        label +
        '</button>',
    )
    .join('');
  $('#crumb').textContent = 'ViveConUve / ' + (nav[active]?.[0] ?? 'Perfil');
  activity = route === 'importar' && id != null ? state.activities[Number(id)] : null;
  (
    ({
      inicio: home,
      perfil: profile,
      tests,
      vam,
      zonas: zones,
      ritmos: splits,
      campo: fieldTest,
      carga: load,
      importar: importView,
      hyrox,
      evolucion: evolution,
      informe: () => report(id),
      ampliado: () => extended(view),
    })[route] ?? home
  )();
}
try {
  state = (await read()) ?? blank();
  restoreReference(state);
  render();
  if (temporary)
    $('#offline').textContent = 'Sesión temporal · descarga una copia para conservarla';
} catch (error) {
  state = blank();
  render();
  notify(
    'Almacenamiento no disponible. Puedes calcular y descargar una copia durante esta sesión.',
  );
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/performance-lab-sw.js', { scope: '/performance-lab.html' })
    .then(async (registration) => {
      await navigator.serviceWorker.ready;
      if (!temporary) $('#offline').textContent = 'Disponible sin conexión tras la primera carga';
      registration.update().catch(() => {});
    })
    .catch(() => {
      if (!temporary) $('#offline').textContent = 'Cálculos locales · sin caché sin conexión';
    });
}

export {
  state,
  view,
  latest,
  lastVam,
  savedVam,
  zoneVam,
  notify,
  persist,
  add,
  go,
  on,
  graph,
  profile,
  tests,
  vam,
  report,
  zones,
  fieldTest,
  load,
  importView,
  hyrox,
  evolution,
  theme,
  render,
  download,
  reportControls,
  reportBtns,
  display,
  safeTable,
  $,
  esc,
  fmt,
  now,
  day,
  field,
  select,
  check,
  space,
  btn,
  action,
  submit,
  section,
  head,
  tile,
  grid,
  details,
  table,
  empty,
  notice,
  form,
  formData,
  safety,
  hr,
};
