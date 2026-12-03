import { vdot, vdotTime } from './lab-performance-models.js';
import { number, seconds, clock } from './lab-core.js';
import { $, el, fmt, metrics, table, guarded } from './lab-view.js';
export function setupVdot(state, changes) {
  function draw() {
    state.vdot = null;
    guarded($('vdot-result'), () => {
      const distance = number($('vdot-distance').value, 1500, 42195),
        time = seconds($('vdot-duration').value),
        index = vdot(distance, time);
      if (index < 10 || index > 100)
        throw Error(
          'El índice está fuera del alcance operativo 10–100. Revisa unidades y marca; no se extrapola automáticamente.',
        );
      state.vdot = { value: index, distance, time };
      metrics($('vdot-result'), [
        ['VDOT · índice', fmt(index)],
        ['Marca de referencia', `${fmt(distance / 1000)} km en ${clock(time)}`],
      ]);
      const distances = [1000, 1500, 1609.344, 3000, 5000, 8000, 10000, 15000, 21097.5, 42195];
      if ($('race-custom').value) {
        const d = number($('race-custom').value, 0.001, 1000000);
        if (!distances.includes(d)) distances.push(d);
      }
      table(
        $('vdot-result').appendChild(el('div')),
        'Equivalencias de rendimiento, no objetivos garantizados',
        ['Distancia', 'Tiempo VDOT', 'Ritmo/km', 'Modelo CS (solo 3–15 min)'],
        distances.map((d) => {
          const projected = d >= 1500 && d <= 42195 ? vdotTime(d, index) : null;
          const cs = state.critical ? (d - state.critical.dp) / state.critical.cs : null;
          return [
            d === 1609.344 ? '1 milla' : `${fmt(d / 1000, 4)} km`,
            projected ? clock(projected) : 'Fuera del alcance VDOT',
            projected ? clock(projected / (d / 1000)) : 'No proyectado',
            state.critical && cs >= state.critical.minTime && cs <= state.critical.maxTime
              ? clock(cs)
              : 'No aplicable',
          ];
        }),
      );
      $('vdot-result').append(
        el(
          'p',
          'Daniels y Gilbert (1979), ecuaciones originales sin copiar tablas. VDOT es un índice de rendimiento, no una medición de VO₂máx. Las equivalencias requieren entrenamiento adecuado y condiciones comparables. El modelo CS tiene otro fundamento y no se extrapola fuera del intervalo de esfuerzos evaluado.',
        ),
      );
    });
  }
  ['vdot-distance', 'vdot-duration', 'race-custom'].forEach((id) =>
    $(id).addEventListener('input', draw),
  );
  $('critical-calculate').addEventListener('click', draw);
  changes.addEventListener('restore', draw);
}
