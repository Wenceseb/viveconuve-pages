import * as C from './lab-core.js';
import { $, fmt, el, table, guarded } from './lab-view.js';
export function setupRace(state, changes) {
  function calculate() {
    state.prediction = null;
    guarded($('prediction-result'), () => {
      const raw = ['race-d1', 'race-t1', 'race-d2', 'race-t2'].map((id) => $(id).value);
      const d1 = C.number(raw[0], 0.001, 1000000),
        t1 = C.seconds(raw[1]),
        d2 = C.number(raw[2], 0.001, 1000000),
        t2 = C.seconds(raw[3]);
      const distances = [1000, 1609.344, 3000, 5000, 8000, 10000, 15000, 21097.5, 42195];
      if ($('race-custom').value) distances.push(C.number($('race-custom').value, 0.001, 1000000));
      const model = C.powerPrediction(d1, t1, d2, t2, d1);
      state.prediction = { d1, t1, d2, t2, exponent: model.exponent };
      table(
        $('prediction-result'),
        'Modelo potencia de Riegel · exponente ajustado a tus dos marcas',
        ['Distancia', 'Proyección modelo potencia', 'Tiempo a VAM de trabajo'],
        distances.map((d) => [
          d === 1609.344 ? '1 milla' : `${fmt(d / 1000, 4)} km`,
          C.clock(C.powerPrediction(d1, t1, d2, t2, d).time),
          state.working ? C.clock(C.constantRace(d, state.working)) : 'Falta referencia',
        ]),
      );
      $('prediction-result').append(
        el(
          'p',
          `Exponente ajustado: ${fmt(model.exponent, 4)}. t(d) = t₁ × (d/d₁)^b; b = ln(t₂/t₁) / ln(d₂/d₁). Forma de Riegel (1981), ajustada matemáticamente a tus dos marcas, sin coeficiente prefijado ni validación individual. No se etiqueta como VDOT. Extrapolar hacia media maratón o maratón aumenta mucho la incertidumbre; no verifica preparación ni resistencia a la fatiga.`,
        ),
      );
      $('prediction-result').append(
        el(
          'p',
          'La columna a VAM es solo tiempo a velocidad constante, no un objetivo de competición. Usa resultados máximos recientes y comparables; recorrido, clima y entrenamiento pueden invalidar la proyección. No se ofrece un intervalo de error que no se ha validado.',
        ),
      );
    });
  }
  ['race-d1', 'race-t1', 'race-d2', 'race-t2', 'race-custom'].forEach((id) =>
    $(id).addEventListener('input', calculate),
  );
  changes.addEventListener('change', () => {
    if (state.prediction) calculate();
  });
  changes.addEventListener('restore', calculate);
}
