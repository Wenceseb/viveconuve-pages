import { resistanceZones } from './lab-performance-models.js';
import { number, pace, clock } from './lab-core.js';
import { $, el, fmt, table, bars, guarded } from './lab-view.js';
export function setupResistance(state, changes) {
  const range = (a, b, suffix = '') =>
    a === b
      ? `${fmt(a)}${suffix}`
      : a === null
        ? `< ${fmt(b)}${suffix}`
        : b === null
          ? `> ${fmt(a)}${suffix}`
          : `${fmt(a)}–${fmt(b)}${suffix}`;
  function draw() {
    guarded($('resistance-result'), () => {
      if (!$('resistance-enable').checked)
        throw Error('Activa el modelo publicado para consultar sus bandas.');
      if (!state.working) throw Error('Establece tu referencia de trabajo.');
      const v = state.working;
      let hr = null;
      for (const id of ['hr-max', 'hr-history', 'hr-reference'])
        if ($(id).value) {
          hr = number($(id).value, 1, 300);
          break;
        }
      table(
        $('resistance-result'),
        'Pallarés y Morán-Navarro (2012) · tabla 1; %VAM independiente de %VO₂máx',
        [
          'Zona',
          '% VAM',
          'Velocidad km/h',
          'Ritmo min:ss/km',
          'FC (%máx y lpm)',
          'Objetivo y método',
        ],
        resistanceZones.map(([name, lo, hi, goal, method, hrlo, hrhi]) => [
          name,
          range(lo, hi),
          range(lo === null ? null : (v * lo) / 100, hi === null ? null : (v * hi) / 100),
          lo === null
            ? `> ${clock(pace((v * hi) / 100))}`
            : hi === null
              ? `< ${clock(pace((v * lo) / 100))}`
              : lo === hi
                ? clock(pace((v * lo) / 100))
                : `${clock(pace((v * hi) / 100))}–${clock(pace((v * lo) / 100))}`,
          hrhi === null
            ? 'No aplicable'
            : `${range(hrlo, hrhi, ' %')}${hr ? '; ' + range(hrlo === null ? null : (hr * hrlo) / 100, (hr * hrhi) / 100, ' lpm') : ''}`,
          `${goal}. ${method}.`,
        ]),
      );
      bars(
        $('resistance-result'),
        'Bandas publicadas; no se rellenan los intervalos sin definir',
        resistanceZones.map(([n, a, b]) => [n, b ?? a, range(a, b, ' %')]),
      );
      $('resistance-result').append(
        el(
          'p',
          'Propuesta metodológica para entrenamiento de resistencia. R3+ se publica como 100 %, no como una banda inventada. R6 se asocia a velocidad máxima; superar 160 % VAM no garantiza esa velocidad individual. Los autores no asignan RPE en estas tablas. Las bandas no miden tus umbrales, no son equivalentes a ECOs y no validan por sí solas una sesión HYROX.',
        ),
      );
      $('resistance-result').append(
        el(
          'p',
          'Comparación de modelos: tres zonas usan tus VT1/VT2; cinco bandas cardíacas usan FCmáx o reserva; R0–R6 usa esta propuesta de ocho intensidades. No hay correspondencia uno a uno. Para sesiones híbridas conserva la referencia de carrera y valora aparte estaciones y fatiga acumulada.',
        ),
      );
    });
  }
  ['resistance-enable', 'hr-max', 'hr-history', 'hr-reference'].forEach((id) =>
    $(id).addEventListener('input', draw),
  );
  changes.addEventListener('change', draw);
  changes.addEventListener('restore', draw);
}
