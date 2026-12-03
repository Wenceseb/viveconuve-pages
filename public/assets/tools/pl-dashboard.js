import * as E from './pl-engine.js';
import { work, setManual, activeVam, heartReference, prescriptionRows } from './pl-reference.js';
import {
  state,
  savedVam,
  lastVam,
  latest,
  persist,
  notify,
  download,
  head,
  section,
  grid,
  field,
  select,
  notice,
  btn,
  fmt,
  esc,
  on,
  formData,
  reportBtns,
  reportControls,
} from './pl-app.js';
import { temporary } from './pl-store.js';
const pace = (v) => E.clock(E.pace(v));
export { prescription } from './pl-prescription.js';
import { prescription } from './pl-prescription.js';
export function dashboard(view) {
  if (work.cardiacContext === 'test' && work.heart)
    work.rawHeart = {
      refmax: work.heart.reference ?? '',
      refkind: work.heart.state,
      rest: work.heart.rest ?? '',
    };
  view.innerHTML =
    head('Calcula tus ritmos al instante', 'Sin guardar un test') +
    '<p>Introduce tu VAM o registra un test de cinco minutos. Ajusta la referencia de entrenamiento sin modificar el resultado original.</p><div id="daily-summary" aria-live="polite"></div>' +
    '<form id="quick" class="card">' +
    grid([
      select(
        'mode',
        'Entrada de VAM',
        { speed: 'Velocidad · km/h', minsec: 'Ritmo · min:ss/km' },
        work.mode,
      ),
      field(
        'vam',
        'VAM',
        work.input,
        'text',
        'inputmode="decimal" placeholder="Introduce tu valor"',
      ),
      select(
        'adjustMode',
        'Ajuste de entrenamiento',
        {
          speed: 'Nueva VAM · km/h',
          minsec: 'Nuevo ritmo · min:ss/km',
          percent: 'Cambio de velocidad · ± %',
        },
        work.adjustMode,
      ),
      field('adjustment', 'Ajuste opcional', work.adjustment, 'text'),
      field(
        'refmax',
        'FC máxima · lpm',
        work.rawHeart.refmax ?? '',
        'number',
        'min="20" max="250"',
      ),
      select(
        'refkind',
        'Origen de FC máxima',
        {
          unknown: 'Sin confirmar · provisional',
          provisional: 'Pico de campo · provisional',
          historical: 'Máxima histórica conocida',
          lab: 'Máxima medida en laboratorio',
        },
        work.rawHeart.refkind ?? 'unknown',
      ),
      field('rest', 'FC en reposo · lpm', work.rawHeart.rest ?? '', 'number', 'min="20" max="250"'),
      select(
        'model',
        'Modelo de prescripción',
        { cerezuela: 'Cerezuela · R0–R3+', pallares: 'Pallarés · R0–R6' },
        work.model,
      ),
    ]) +
    '</form><div id="reference-summary" aria-live="polite"></div><div class="actions section"><button id="reference-save" type="button">Guardar referencia para próximas visitas</button><button id="daily-backup" type="button">Descargar copia de mis datos</button></div><div id="quick-results"></div><div class="actions">' +
    btn('Registrar test de 5 min', 'vam') +
    btn('VAM + segundos y series', 'ritmos') +
    btn('Zonas personalizadas', 'zonas') +
    btn('Carga ECO y sRPE', 'carga') +
    '</div>' +
    reportBtns;
  const form = view.querySelector('#quick'),
    labels = [...form.querySelectorAll('label')];
  for (const [title, indices] of [
    ['Ajustar VAM de entrenamiento', [2, 3]],
    ['Añadir frecuencia cardíaca', [4, 5, 6]],
  ]) {
    const box = document.createElement('details'),
      summary = document.createElement('summary'),
      group = document.createElement('div');
    summary.textContent = title;
    group.className = 'grid';
    for (const i of indices) group.append(labels[i]);
    box.append(summary, group);
    form.append(box);
  }
  function draw() {
    const v = activeVam(state, savedVam()),
      h = heartReference(state);
    const base = work.source === 'manual' ? work.original : (work.original ?? savedVam());
    const vo =
      work.vo ?? (!work.source && lastVam()?.result.vam === base ? lastVam()?.result.vo : null);
    const recent = latest()[0];
    view.querySelector('#daily-summary').innerHTML = section(
      'Tu punto de partida',
      recent
        ? '<div class="grid"><div><small>Último test guardado</small><p><strong>' +
            esc(recent.raw.date.replace('T', ' ')) +
            '</strong></p><p>' +
            (recent.result.vam
              ? 'VAM estimada: ' + fmt(recent.result.vam, 2) + ' km/h'
              : 'Velocidad media: ' + fmt(recent.result.speed, 2) + ' km/h') +
            '</p></div><div><small>VAM de trabajo actual</small><p><strong>' +
            fmt(v, 2) +
            ' km/h · ' +
            (v ? pace(v) : '—') +
            ' min/km</strong></p><p>' +
            (state.reference
              ? 'Tienes una referencia guardada para próximas visitas.'
              : 'Puedes guardar tu referencia actual sin modificar el test.') +
            '</p></div></div><div class="actions">' +
            btn('Abrir último test', 'informe/' + esc(recent.id)) +
            btn('Consultar mis zonas', 'zonas') +
            btn('Ver historial', 'evolucion') +
            '</div>'
        : notice(
            'Todavía no hay tests guardados. Puedes calcular directamente con tu VAM o registrar tu primera evaluación.',
          ) +
            '<p>VAM de trabajo actual: <strong>' +
            fmt(v, 2) +
            ' km/h</strong></p>',
    );
    view.querySelector('#reference-summary').innerHTML =
      notice(
        'VAM original: ' +
          fmt(base, 2) +
          ' km/h · VAM de trabajo: ' +
          fmt(v, 2) +
          ' km/h · ' +
          (v ? pace(v) : '—') +
          ' min/km. FC: ' +
          esc(
            {
              unknown: 'desconocida',
              provisional: 'provisional',
              historical: 'histórica validada',
              lab: 'laboratorio',
            }[h.state],
          ) +
          ' · ' +
          fmt(h.reference, 0) +
          ' lpm. Reserva: ' +
          fmt(h.reserve, 0) +
          ' lpm.' +
          (h.state === 'provisional' ? ' La FC provisional puede infravalorar las zonas.' : '') +
          (h.rest && h.reference && h.rest >= h.reference
            ? ' Revisa la FC en reposo: debe ser inferior a la máxima.'
            : ''),
      ) +
      (vo
        ? notice(
            'VO₂máx de campo del test original: ' +
              fmt(vo, 1) +
              ' ml/kg/min. No cambia al ajustar la VAM. Léger–Mercier / Berthon; estimación, no medición. ' +
              (base < 11.7 || base > 20.9
                ? 'Fuera del rango observado 11,7–20,9 km/h: extrapolación.'
                : ''),
          ) +
          '<p><a href="https://paulogentil.com/pdf/A%205-min%20running%20field%20test%20as%20a%20measurement%20of%20maximal%20aerobic%20velocity.pdf" target="_blank" rel="noopener">Berthon et al., 1997 · test de cinco minutos</a></p>'
        : '');
    view.querySelector('#quick-results').innerHTML = prescription();
  }
  on('#quick', 'submit', (e) => e.preventDefault());
  const update = (event) => {
    const r = formData(view.querySelector('#quick'));
    if (['mode', 'vam'].includes(event.target.name)) setManual(r.mode, r.vam);
    work.adjustMode = r.adjustMode;
    work.adjustment = r.adjustment;
    work.rawHeart = r;
    if (['refmax', 'refkind', 'rest'].includes(event.target.name)) work.cardiacContext = 'manual';
    work.model = r.model;
    draw();
  };
  on('#quick', 'input', update);
  on('#quick', 'change', update);
  draw();
  on('#reference-save', 'click', async () => {
    const original = work.source === 'manual' ? work.original : (work.original ?? savedVam()),
      v = activeVam(state, savedVam());
    if (!v || !original) throw Error('Introduce una VAM válida antes de guardar tu referencia.');
    const test = lastVam();
    await persist((s) => ({
      ...s,
      reference: {
        original,
        adjustment: work.adjustment,
        adjustMode: work.adjustMode,
        testId: work.source !== 'manual' && test?.result.vam === original ? test.id : null,
      },
    }));
    draw();
    notify(
      temporary
        ? 'Referencia disponible solo en esta sesión. Descarga una copia.'
        : 'Referencia guardada en este dispositivo para próximas visitas.',
    );
  });
  on('#daily-backup', 'click', () =>
    download('viveconuve-copia.json', JSON.stringify(state, null, 2), 'application/json'),
  );
  reportControls(
    () => [
      ['VAM original', work.original ?? savedVam()],
      ['VAM de trabajo', activeVam(state, savedVam())],
      ...prescriptionRows(work.model, activeVam(state, savedVam()), heartReference(state)),
    ],
    () => ({
      original: work.original,
      working: activeVam(state, savedVam()),
      heart: heartReference(state),
      model: work.model,
    }),
  );
}
