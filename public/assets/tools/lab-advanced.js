import * as C from './lab-core.js';
import { setupSession } from './lab-session-ui.js';
import { $, fmt, el, table, metrics, bars, guarded } from './lab-view.js';
export function setupAdvanced(state, changes) {
  const read = (id, min = 0.001, max = 300) => C.number($(id).value, min, max);
  const inputs = (target, entries) =>
    entries.forEach(([id, label]) => {
      const l = el('label', label),
        i = el('input');
      i.id = `lab-${id}`;
      i.inputMode = 'decimal';
      l.append(i);
      $(target).append(l);
    });
  inputs(
    'recovery-inputs',
    [30, 60, 90, 120, 180].map((t) => [`recovery-${t}`, `FC a los ${t} s (lpm)`]),
  );
  inputs(
    'eco-inputs',
    [
      '<AeT',
      'AeT',
      'AeT–AnT',
      'AnT',
      '>AnT',
      'MAV/MAP',
      'Capacidad láctica',
      'Potencia láctica',
    ].map((s, i) => [`eco-${i}`, `${s} · minutos (peso ${C.ecoWeights[i]})`]),
  );
  inputs(
    'edwards-inputs',
    [50, 60, 70, 80, 90].map((s, i) => [`edwards-${i}`, `${s}–${s + 10} % FCmáx · minutos`]),
  );
  function heart() {
    $('hr-zones').replaceChildren();
    guarded($('hr-result'), () => {
      let max, source;
      for (const [id, label] of [
        ['hr-max', 'FC máxima medida'],
        ['hr-history', 'FC histórica declarada'],
        ['hr-reference', 'FC de referencia manual'],
      ])
        if ($(id).value) {
          max = read(id);
          source = label;
          break;
        }
      if (!max && ['tanaka', 'nes'].includes($('hr-estimate').value)) {
        const nes = $('hr-estimate').value === 'nes';
        const age = read('age', nes ? 20 : 18, 81);
        max = nes ? 211 - 0.64 * age : 208 - 0.7 * age;
        source = nes ? 'FC estimada por Nes / HUNT' : 'FC estimada por Tanaka';
      }
      if (!max)
        throw Error(
          'Introduce una FC máxima medida, histórica o de referencia, o selecciona Tanaka e indica tu edad.',
        );
      const rest = $('hr-rest').value ? read('hr-rest') : null;
      if (rest !== null && rest >= max)
        throw Error('La FC en reposo debe ser menor que la máxima.');
      const rows = [[source, `${fmt(max, 0)} lpm`]];
      if (rest !== null) rows.push(['Reserva cardíaca', `${fmt(max - rest, 0)} lpm`]);
      if ($('hr-percent').value) {
        const f = read('hr-percent', 0, 100) / 100;
        rows.push(['% de FC máxima', `${fmt(max * f, 0)} lpm`]);
        if (rest !== null)
          rows.push(['% de reserva · Karvonen', `${fmt(C.heart(max, rest, f), 0)} lpm`]);
      }
      for (const [id, name] of [
        ['test-peak', 'Pico del test'],
        ['hr-average', 'Media de sesión'],
      ])
        if ($(id).value) {
          const hr = read(id);
          if (hr > max) throw Error(`${name} supera la FC máxima de referencia. Revisa los datos.`);
          rows.push([`${name} / FC máxima`, `${fmt((hr / max) * 100)} %`]);
        }
      metrics($('hr-result'), rows);
      table(
        $('hr-zones'),
        'Bandas convencionales; los métodos no son equivalentes',
        ['Banda', '% FCmáx · lpm', '% reserva · lpm'],
        [50, 60, 70, 80, 90].map((p) => [
          `${p}–${p + 10} %`,
          `${fmt((max * p) / 100, 0)}–${fmt((max * (p + 10)) / 100, 0)}`,
          rest !== null
            ? `${fmt(C.heart(max, rest, p / 100), 0)}–${fmt(C.heart(max, rest, (p + 10) / 100), 0)}`
            : 'Falta FC reposo',
        ]),
      );
    });
  }
  [
    'hr-max',
    'hr-history',
    'hr-reference',
    'hr-rest',
    'age',
    'hr-estimate',
    'hr-percent',
    'test-peak',
    'hr-average',
  ].forEach((id) => $(id).addEventListener('input', heart));
  function recover() {
    guarded($('recovery-result'), () => {
      const end = read('hr-end'),
        points = [30, 60, 90, 120, 180]
          .filter((t) => $(`recovery-${t}`).value)
          .map((t) => [t, read(`recovery-${t}`)]);
      if (!points.length) throw Error('Introduce la FC final y al menos un punto temporal.');
      if (!$('recovery-type').value || !$('recovery-protocol').value.trim())
        throw Error('Indica tipo de recuperación y protocolo/postura.');
      const data = C.recovery(end, points);
      table(
        $('recovery-result'),
        'Recuperación observada; sin diagnóstico',
        ['Momento', 'FC (lpm)', 'Descenso (lpm)', 'Descenso (%)'],
        data.map((p) => [`${p.t} s`, fmt(p.hr, 0), fmt(p.drop, 0), fmt(p.percent)]),
      );
      bars($('recovery-result'), 'FC registrada en el tiempo', [
        [`Final`, end, `${fmt(end, 0)} lpm`],
        ...data.map((p) => [`${p.t} s`, p.hr, `${fmt(p.hr, 0)} lpm`]),
      ]);
      if (data.some((p) => p.drop < 0))
        $('recovery-result').append(
          el(
            'p',
            'Alguna FC supera la final. Se conserva el descenso negativo; comprueba el registro y las condiciones.',
          ),
        );
      if ($('recovery-target').value || $('recovery-time').value) {
        const target = read('recovery-target'),
          t = C.seconds($('recovery-time').value);
        $('recovery-result').append(
          el(
            'p',
            `Objetivo declarado: ${fmt(target, 0)} lpm alcanzado en ${C.clock(t)}. No interpolado.`,
          ),
        );
      }
    });
  }
  [
    'hr-end',
    'recovery-type',
    'recovery-protocol',
    'recovery-target',
    'recovery-time',
    ...[30, 60, 90, 120, 180].map((t) => `recovery-${t}`),
  ].forEach((id) => $(id).addEventListener('input', recover));
  function load() {
    state.load = null;
    guarded($('load-result'), () => {
      const min = read('load-minutes', 0.001, 1440),
        rpe = read('load-rpe', 0, 10);
      state.load = { method: 'session-RPE', value: C.sessionRpe(min, rpe), minutes: min, rpe };
      $('load-result').textContent =
        `${fmt(state.load.value)} UA de session-RPE. No comparable directamente con ECOs o TRIMP.`;
    });
  }
  ['load-minutes', 'load-rpe'].forEach((id) => $(id).addEventListener('input', load));
  $('record-rest').onclick = () =>
    guarded($('load-result'), () => {
      if (!$('load-date').value) throw Error('Indica primero la fecha del día de descanso.');
      if ($('load-minutes').value || $('load-rpe').value)
        throw Error('Vacía duración y RPE antes de declarar un día sin entrenamiento.');
      state.load = { method: 'session-RPE', value: 0, minutes: 0, rpe: null, kind: 'rest' };
      $('load-result').textContent =
        'Día de descanso declarado: 0 UA. Guarda una instantánea para incluirlo en tu histórico.';
    });
  const eco = () => {
    state.ecos = null;
    guarded($('eco-result'), () => {
      const value = C.ecos(
        Array.from({ length: 8 }, (_, i) => read(`eco-${i}`, 0, 1440)),
        $('eco-sport').value,
        $('eco-transition').checked,
      );
      state.ecos = {
        method: 'ECOs',
        value,
        sport: $('eco-sport').value,
        transition: $('eco-transition').checked,
      };
      $('eco-result').textContent = `${fmt(value)} ECOs · modalidad y transición seleccionadas.`;
    });
  };
  ['eco-sport', 'eco-transition', ...Array.from({ length: 8 }, (_, i) => `eco-${i}`)].forEach(
    (id) => $(id).addEventListener('input', eco),
  );
  const ed = () => {
    state.edwards = null;
    guarded($('edwards-result'), () => {
      const value = C.edwards(Array.from({ length: 5 }, (_, i) => read(`edwards-${i}`, 0, 1440)));
      state.edwards = { method: 'Edwards', value };
      $('edwards-result').textContent = `${fmt(value)} UA · TRIMP por zonas Edwards.`;
    });
  };
  Array.from({ length: 5 }, (_, i) => `edwards-${i}`).forEach((id) =>
    $(id).addEventListener('input', ed),
  );
  $('critical-calculate').onclick = () => {
    state.critical = null;
    guarded($('critical-result'), () => {
      const points = $('critical-points')
        .value.trim()
        .split('\n')
        .map((line) => {
          const parts = line.split(';');
          if (parts.length !== 2) throw Error('Cada línea debe tener metros; min:ss.');
          return { d: C.number(parts[0], 0.001, 100000), t: C.seconds(parts[1]) };
        });
      const r = C.critical(points);
      state.critical = r;
      metrics($('critical-result'), [
        ['Velocidad crítica', `${fmt(r.cs * 3.6)} km/h`],
        ['Ritmo CS', `${C.clock(1000 / r.cs)} /km`],
        ['D′', `${fmt(r.dp)} m`],
        ['R²', fmt(r.r2, 4)],
        ['Error residual', `${fmt(r.error)} m`],
      ]);
      table(
        $('critical-result').appendChild(el('div')),
        'Ajuste por esfuerzo',
        ['Tiempo', 'Distancia medida (m)', 'Distancia ajustada (m)', 'Residuo (m)'],
        points.map((p, i) => [C.clock(p.t), fmt(p.d), fmt(r.cs * p.t + r.dp), fmt(r.residuals[i])]),
      );
      bars(
        $('critical-result'),
        'Distancia observada y ajustada',
        points.flatMap((p) => [
          [`${C.clock(p.t)} observada`, p.d, `${fmt(p.d)} m`],
          [`${C.clock(p.t)} ajustada`, r.cs * p.t + r.dp, `${fmt(r.cs * p.t + r.dp)} m`],
        ]),
      );
      if (r.r2 < 0.98)
        $('critical-result').append(
          el(
            'p',
            'El ajuste presenta dispersión. Revisa pacing, recuperación y condiciones; no es una clasificación clínica.',
          ),
        );
      if (state.working)
        $('critical-result').append(
          el(
            'p',
            `CS / referencia de trabajo: ${fmt(((r.cs * 3.6) / state.working) * 100)} %. Son conceptos diferentes.`,
          ),
        );
    });
  };
  $('critical-points').addEventListener('input', () => {
    state.critical = null;
    $('critical-result').textContent = 'Datos cambiados: vuelve a ajustar el modelo.';
  });
  changes.addEventListener('change', heart);
  changes.addEventListener('restore', () => {
    heart();
    recover();
    load();
    eco();
    ed();
  });
  setupSession(state, changes);
}
