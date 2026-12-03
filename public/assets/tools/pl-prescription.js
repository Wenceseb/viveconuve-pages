import * as E from './pl-engine.js';
import { rangeText } from './pl-zones.js';
import {
  work,
  activeVam,
  heartReference,
  populationEstimates,
  prescriptionRows,
} from './pl-reference.js';
import { state, savedVam, section, table, notice, esc, fmt } from './pl-app.js';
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
