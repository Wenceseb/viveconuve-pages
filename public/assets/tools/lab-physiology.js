import * as C from './lab-core.js';
import { $, fmt, el, table, bars, guarded } from './lab-view.js';
export function setupPhysiology(state, changes) {
  function vo2() {
    state.vo2 = [];
    const rows = [];
    if ($('cooper-distance').value || $('cooper-duration').value) {
      try {
        const d = C.number($('cooper-distance').value, 0.001, 10000),
          t = C.seconds($('cooper-duration').value),
          v = C.cooper(d, t);
        rows.push(['Cooper · 12 min', v]);
        state.vo2.push({
          model: 'Cooper 1968; ecuación contrastada en análisis 2021',
          value: v,
          units: 'ml/kg/min',
        });
        $('cooper-status').textContent =
          'Estimación desde un test específico de doce minutos. No transforma tu test de cinco minutos en un Cooper. Error individual no verificado aquí; no se muestra un intervalo inventado.';
      } catch (e) {
        $('cooper-status').textContent = e.message;
      }
    } else
      $('cooper-status').textContent = 'Introduce distancia y duración de tu test de doce minutos.';
    if ($('uth-scope').checked) {
      try {
        const max = C.number($('hr-max').value, 1, 300),
          rest = C.number($('hr-rest').value, 1, 300),
          age = C.number($('age').value, 21, 51);
        void age;
        const v = C.uth(max, rest);
        rows.push(['Uth · FC medida', v]);
        state.vo2.push({ model: 'Uth et al. 2004', value: v, units: 'ml/kg/min' });
        $('uth-status').textContent =
          'Estimación: 15,3 × FC máxima medida / FC reposo. SEE publicado: 2,7 ml/kg/min en la validación del estudio; no es un intervalo individual garantizado. No se usa FC máxima estimada por edad.';
      } catch (e) {
        $('uth-status').textContent =
          `Uth necesita FC máxima medida, FC de reposo y edad de 21 a 51 años: ${e.message}`;
      }
    } else
      $('uth-status').textContent =
        'El modelo Uth se estudió en hombres bien entrenados de 21–51 años. Confirma su aplicabilidad antes de calcular.';
    if ($('vo2').value) {
      try {
        rows.push(['VO₂máx medido declarado', C.number($('vo2').value, 0.001, 150)]);
      } catch (e) {
        $('vo2-comparison').textContent = e.message;
        return;
      }
    }
    if (!rows.length) {
      $('vo2-comparison').textContent =
        'No hay estimaciones disponibles. Cada método requiere sus propios datos.';
      return;
    }
    table(
      $('vo2-comparison'),
      'Métodos independientes; no se promedian',
      ['Método', 'ml/kg/min'],
      rows.map(([n, v]) => [n, fmt(v)]),
    );
    bars(
      $('vo2-comparison'),
      'Comparación de resultados disponibles',
      rows.map(([n, v]) => [n, v, fmt(v)]),
    );
    $('vo2-comparison').append(
      el(
        'p',
        'Las diferencias reflejan variables, supuestos y poblaciones distintas. Un valor medido se conserva por separado; no calibra automáticamente otras ecuaciones.',
      ),
    );
  }
  ['cooper-distance', 'cooper-duration', 'uth-scope', 'hr-max', 'hr-rest', 'age', 'vo2'].forEach(
    (id) => $(id).addEventListener('input', vo2),
  );
  function population() {
    guarded($('population-result'), () => {
      if (!state.working)
        throw Error(
          'Establece una referencia para mostrar las conversiones del modelo poblacional.',
        );
      const v = state.working,
        model = $('population-model').value;
      if (!model) throw Error('Selecciona el modelo que deseas consultar.');
      if (model === 'events') {
        table(
          $('population-result'),
          'Referencia poblacional · tabla 3 de Cerezuela-Espejo et al. (2018)',
          ['Evento', '% MAS', 'km/h estimados', 'min:ss/km', 'RPE Borg 6–20'],
          [
            ['VT1', 59, 65, '10–12'],
            ['MLSS', 72, 74, '12–13'],
            ['VT2', 84, 87, '15–16'],
          ].map(([n, a, b, r]) => [
            n,
            `${a}–${b}`,
            `${fmt((v * a) / 100)}–${fmt((v * b) / 100)}`,
            `${C.clock(C.pace((v * b) / 100))}–${C.clock(C.pace((v * a) / 100))}`,
            r,
          ]),
        );
        for (const [id, label] of [
          ['vt1', 'VT1'],
          ['mlss', 'MLSS'],
          ['vt2', 'VT2'],
        ])
          if ($(id).value) {
            const measured = C.number($(id).value, 0.001, 100);
            $('population-result').append(
              el(
                'p',
                `${label} medido declarado: ${fmt(measured)} km/h (${fmt((measured / v) * 100)} % de tu referencia). Conserva prioridad para tu planificación; la tabla no lo sustituye.`,
              ),
            );
          }
        $('population-result').append(
          el(
            'p',
            'Los intervalos publicados son IC del 95 % de los eventos del grupo, no intervalos de predicción individual. Aplicarlos a tu referencia es una aproximación exploratoria; no permite medir tus umbrales.',
          ),
        );
      } else {
        const bands = [
          ['R0', 43, 56, '8–10'],
          ['R1', 57, 68, '11–12'],
          ['R2', 69, 79, '13–14'],
          ['R3', 80, 93, '15–16'],
          ['R3+', 94, 105, '>17'],
        ];
        table(
          $('population-result'),
          'Propuesta del autor · tabla 4 de Cerezuela-Espejo et al. (2018)',
          ['Zona', '% MAS', 'km/h', 'min:ss/km', 'RPE Borg 6–20'],
          bands.map(([n, a, b, r]) => [
            n,
            `${a}–${b}`,
            `${fmt((v * a) / 100)}–${fmt((v * b) / 100)}`,
            `${C.clock(C.pace((v * b) / 100))}–${C.clock(C.pace((v * a) / 100))}`,
            r,
          ]),
        );
        bars(
          $('population-result'),
          'Límite superior de cada banda (% MAS)',
          bands.map(([n, a, b]) => [n, b, `${a}–${b} %`]),
        );
        $('population-result').append(
          el(
            'p',
            'Se reproducen las bandas publicadas sin rellenar sus huecos ni extenderlas a R4–R6. Borg 6–20 no equivale a RPE 0–10. No asignes estas bandas a ECOs por coincidencia de nombre.',
          ),
        );
      }
      $('population-result').append(
        el(
          'p',
          'Muestra: 22 atletas varones entrenados, prueba incremental específica. No se generaliza como prescripción validada para mujeres, principiantes o HYROX. Consulta la metodología original.',
        ),
      );
    });
  }
  ['population-model', 'vt1', 'vt2', 'mlss'].forEach((id) =>
    $(id).addEventListener('input', population),
  );
  changes.addEventListener('change', population);
  changes.addEventListener('restore', () => {
    vo2();
    population();
  });
}
