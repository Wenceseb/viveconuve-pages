import { number, positive, clock } from './lab-core.js';
import { $, fmt, el, metrics, table, guarded } from './lab-view.js';
export function banister(minutes, average, rest, max, model) {
  positive(minutes);
  if (
    ![average, rest, max].every(Number.isFinite) ||
    rest <= 0 ||
    max <= rest ||
    average < rest ||
    average > max
  )
    throw Error('FC de reposo ≤ FC media ≤ FC máxima; máxima mayor que reposo.');
  const coefficients = { male: [0.64, 1.92], female: [0.86, 1.67] }[model];
  if (!coefficients) throw Error('Selecciona los coeficientes del modelo.');
  const f = (average - rest) / (max - rest);
  return minutes * f * coefficients[0] * Math.exp(coefficients[1] * f);
}
export const frielRunning = [
  ['Z1', null, 85],
  ['Z2', 85, 89],
  ['Z3', 90, 94],
  ['Z4', 95, 99],
  ['Z5a', 100, 102],
  ['Z5b', 103, 106],
  ['Z5c', 106, null],
];
export function setupCardioModels(state, changes) {
  function trimp() {
    state.trimp = null;
    guarded($('banister-result'), () => {
      const min = number($('banister-minutes').value, 0.001, 1440),
        avg = number($('hr-average').value, 1, 300),
        rest = number($('hr-rest').value, 1, 300),
        max = number($('hr-max').value, 1, 300),
        model = $('banister-model').value;
      const value = banister(min, avg, rest, max, model);
      state.trimp = { method: 'Banister', model, value, minutes: min };
      metrics($('banister-result'), [
        ['TRIMP exponencial', `${fmt(value)} UA`],
        ['Fracción de reserva', `${fmt(((avg - rest) / (max - rest)) * 100)} %`],
      ]);
      $('banister-result').append(
        el(
          'p',
          'Usa la FC media de toda la sesión. La media oculta la variación de intervalos y las ecuaciones tienen coeficientes poblacionales. No es equivalente a ECOs, Edwards o session-RPE.',
        ),
      );
    });
  }
  function threshold() {
    guarded($('threshold-hr-result'), () => {
      const hr = number($('hr-threshold').value, 1, 300);
      if ($('hr-max').value && hr > number($('hr-max').value, 1, 300))
        throw Error('La FC umbral no puede superar la FC máxima medida.');
      if ($('hr-rest').value && hr <= number($('hr-rest').value, 1, 300))
        throw Error('La FC umbral debe superar la FC de reposo.');
      table(
        $('threshold-hr-result'),
        'Joe Friel · running, FC umbral conocida',
        ['Zona', '% FC umbral', 'FC objetivo (lpm)'],
        frielRunning.map(([n, lo, hi]) => [
          n,
          lo === null ? `< ${hi}` : hi === null ? `> ${lo}` : `${lo}–${hi}`,
          lo === null
            ? `< ${fmt((hr * hi) / 100, 0)}`
            : hi === null
              ? `> ${fmt((hr * lo) / 100, 0)}`
              : `${fmt((hr * lo) / 100, 0)}–${fmt((hr * hi) / 100, 0)}`,
        ]),
      );
      $('threshold-hr-result').append(
        el(
          'p',
          'Metodología práctica de entrenador, no equivalencia entre LT2, VT2 y MLSS. Su test de campo de 30 min aproxima FC umbral con la media de los últimos 20 min; requiere preparación y ejecución apropiadas. Las bandas se conservan como las publica el autor, sin rellenar sus huecos de redondeo.',
        ),
      );
    });
  }
  ['banister-minutes', 'banister-model', 'hr-average', 'hr-rest', 'hr-max'].forEach((id) =>
    $(id).addEventListener('input', trimp),
  );
  ['hr-threshold', 'hr-max', 'hr-rest'].forEach((id) => $(id).addEventListener('input', threshold));
  changes.addEventListener('restore', () => {
    trimp();
    threshold();
  });
}
