import * as E from './pl-engine.js';
import { rangeText } from './pl-zones.js';
import {
  work,
  setManual,
  activeVam,
  heartReference,
  populationEstimates,
  prescriptionRows,
} from './pl-reference.js';
import {
  state,
  savedVam,
  lastVam,
  head,
  section,
  grid,
  field,
  select,
  notice,
  table,
  btn,
  fmt,
  esc,
  on,
  formData,
  reportBtns,
  reportControls,
} from './pl-app.js';
const source =
  'https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2018.01320/full';
const pace = (v) => E.clock(E.pace(v));
export function prescription() {
  const v = activeVam(state, savedVam()),
    h = heartReference(state);
  if (!v) return notice('Introduce una VAM válida para ver tus referencias al instante.');
  const thresholds = populationEstimates(v, h);
  return (
    '<div class="grid section threshold-cards">' +
    thresholds
      .map(
        (t) =>
          '<article class="card metric"><small>' +
          t.id +
          ' · punto medio orientativo</small><strong>' +
          pace(t.central) +
          ' <small>min/km</small></strong><small>' +
          rangeText(t.speed, pace, true) +
          ' min/km</small><small>FC estimada: ' +
          rangeText(t.heartRange, (n) => fmt(n, 0)) +
          ' lpm</small></article>',
      )
      .join('') +
    '</div>' +
    section(
      'VT1, MLSS y VT2 · estimaciones',
      table(
        [
          'Referencia',
          '% VAM',
          'km/h',
          'Ritmo min/km',
          'Punto medio min/km',
          '% FCmáx · lpm',
          '% reserva · lpm',
          'Borg 6–20',
        ],
        thresholds.map((t) => [
          t.id,
          t.lo + '–' + t.hi,
          rangeText(t.speed, (n) => fmt(n, 2)),
          rangeText(t.speed, pace, true),
          pace(t.central),
          t.hr.join('–') + ' % · ' + rangeText(t.heartRange, (n) => fmt(n, 0)),
          t.res.join('–') + ' % · ' + rangeText(t.reserveRange, (n) => fmt(n, 0)),
          t.borg,
        ]),
      ),
    ) +
    notice(
      'Son intervalos de confianza del 95 % de medias poblacionales, no intervalos de predicción individual ni umbrales medidos. El punto medio es orientativo. La reserva de VT2 (81–98 %) reproduce la tabla publicada. La FC se calcula por su porcentaje propio, no a partir del ritmo.',
    ) +
    '<p><a href="' +
    source +
    '" target="_blank" rel="noopener">Cerezuela-Espejo et al., 2018 · tablas 3 y 4</a>. 22 corredores y triatletas varones entrenados, prueba incremental en cinta; transferencia limitada al test de campo.</p>' +
    section(
      'Prescripción integrada · ' +
        (work.model === 'pallares' ? 'Pallarés y Morán-Navarro' : 'Cerezuela-Espejo'),
      table(
        [
          'Zona',
          '% VAM',
          'km/h',
          'min/km',
          '% FCmáx',
          'FC · lpm',
          '% reserva',
          'Reserva · lpm',
          'Borg 6–20',
          'Referencia fisiológica',
          'Método',
          'Lactato · mmol/L',
        ],
        prescriptionRows(work.model, v, h),
      ),
    ) +
    notice(
      'Los huecos y límites abiertos se conservan. Pallarés incluye R0–R6; Cerezuela llega a R3+. No se inventan frecuencias cardíacas para zonas supramáximas ni RPE no publicados. Para intervalos cortos prioriza velocidad, técnica y recuperación; la FC responde con retraso.',
    ) +
    '<p><a href="https://activitysport.wordpress.com/wp-content/uploads/2012/11/resistencia_2012_jsportshealthres_gpallares_metod_ento_resist.pdf" target="_blank" rel="noopener">Pallarés y Morán-Navarro, 2012 · tablas 1 y 2</a></p>' +
    section(
      'Qué significa cada referencia',
      thresholds
        .map(
          (t) =>
            '<details><summary>' +
            t.id +
            '</summary><p>' +
            esc(t.meaning) +
            '</p><p>' +
            esc(t.use) +
            '</p></details>',
        )
        .join(''),
    ) +
    (state.field.some((t) => ['lab', 'lactate'].includes(t.type))
      ? section(
          'Tus mediciones declaradas · conservan prioridad',
          table(
            ['Fecha', 'Indicador', 'km/h', 'FC · lpm', 'Método'],
            state.field
              .filter((t) => ['lab', 'lactate'].includes(t.type))
              .map((t) => [
                esc(t.raw.date),
                esc(t.result.metric),
                fmt(t.result.speed, 2),
                fmt(t.result.heart, 0),
                esc(t.raw.method),
              ]),
          ),
        ) +
        notice(
          'Las referencias poblacionales no sustituyen estos resultados ni modifican sus registros. Usa los valores medidos para personalizar tu planificación.',
        )
      : '')
  );
}
export function dashboard(view) {
  if (work.cardiacContext === 'test' && work.heart)
    work.rawHeart = {
      refmax: work.heart.reference ?? '',
      refkind: work.heart.state,
      rest: work.heart.rest ?? '',
    };
  view.innerHTML =
    head('Calcula tus ritmos al instante', 'Sin guardar un test') +
    '<p>Introduce tu VAM o registra un test de cinco minutos. Ajusta la referencia de entrenamiento sin modificar el resultado original.</p>' +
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
    '</form><div id="reference-summary" aria-live="polite"></div><div id="quick-results"></div><div class="actions">' +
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
