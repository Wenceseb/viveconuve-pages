import { stations, categories, categoryLabels, categoryHelp } from './model.js';
import { seconds, clock, number, positive } from './lab-core.js';
import { $, el, fmt, metrics, table, bars, guarded } from './lab-view.js';
export function hyroxScenario(runs, work, roxzone, target = null) {
  if (runs.length !== 8 || work.length !== 8)
    throw Error('Se necesitan ocho carreras y ocho estaciones.');
  runs.forEach(positive);
  work.forEach(positive);
  if (!Number.isFinite(roxzone) || roxzone < 0)
    throw Error(
      'Introduce un tiempo de Roxzone no negativo; 0 solo si lo has decidido expresamente.',
    );
  const running = runs.reduce((a, b) => a + b, 0),
    stationsTotal = work.reduce((a, b) => a + b, 0),
    total = running + stationsTotal + roxzone;
  if (total > 86400) throw Error('El escenario supera 24 horas.');
  const budget = target === null ? null : positive(target) - stationsTotal - roxzone;
  return {
    runs,
    work,
    roxzone,
    running,
    stations: stationsTotal,
    total,
    target,
    delta: target === null ? null : total - target,
    requiredPace: budget > 0 ? budget / 8 : null,
  };
}
export function setupHyrox(state, changes) {
  const category = $('hyrox-category');
  category.append(new Option('Elige modalidad y categoría', ''));
  categories
    .filter((c) => !c.startsWith('Relay'))
    .forEach((c) => category.add(new Option(categoryLabels[c], c)));
  stations.forEach((s, i) => {
    const f = el('fieldset');
    f.append(el('legend', `${i + 1}. Carrera y ${s}`));
    const grid = el('div', '', 'lab-grid');
    for (const [kind, label] of [
      ['run', `Carrera ${i + 1} · min:ss/km`],
      ['station', `${s} · min:ss`],
    ]) {
      const l = el('label', label),
        input = el('input');
      input.id = `lab-hyrox-${kind}-${i}`;
      input.inputMode = 'decimal';
      l.append(input);
      grid.append(l);
    }
    f.append(grid);
    $('hyrox-inputs').append(f);
  });
  function calculate() {
    state.hyrox = null;
    guarded($('hyrox-result'), () => {
      if (!category.value) throw Error('Selecciona modalidad y categoría.');
      const runs = stations.map((_, i) => seconds($(`hyrox-run-${i}`).value)),
        work = stations.map((_, i) => seconds($(`hyrox-station-${i}`).value)),
        roxzone = seconds($('hyrox-roxzone').value, true),
        target = $('hyrox-target').value ? seconds($('hyrox-target').value) : null;
      const r = hyroxScenario(runs, work, roxzone, target);
      state.hyrox = { ...r, category: category.value };
      metrics($('hyrox-result'), [
        ['Carrera total', clock(r.running)],
        ['Estaciones', clock(r.stations)],
        ['Roxzone', clock(r.roxzone)],
        ['Total estimado', clock(r.total)],
        [
          'Diferencia con objetivo',
          r.delta === null
            ? 'Sin objetivo'
            : `${r.delta < 0 ? '−' : '+'}${clock(Math.abs(r.delta))}`,
        ],
        [
          'Ritmo medio necesario',
          r.requiredPace
            ? `${clock(r.requiredPace)}/km`
            : target
              ? 'Objetivo sin margen para correr'
              : 'Introduce objetivo',
        ],
      ]);
      bars($('hyrox-result'), 'Distribución del tiempo', [
        ['Carrera', r.running, `${fmt((r.running / r.total) * 100)} %`],
        ['Estaciones', r.stations, `${fmt((r.stations / r.total) * 100)} %`],
        ['Roxzone', r.roxzone, `${fmt((r.roxzone / r.total) * 100)} %`],
      ]);
      table(
        $('hyrox-result').appendChild(el('div')),
        'Ocho carreras y ocho estaciones; Roxzone se suma aparte una sola vez',
        ['Tramo', 'Carrera', 'Estación', 'Suma sin Roxzone'],
        stations.map((s, i) => [
          `${i + 1} · ${s}`,
          clock(runs[i]),
          clock(work[i]),
          clock(
            runs.slice(0, i + 1).reduce((a, b) => a + b, 0) +
              work.slice(0, i + 1).reduce((a, b) => a + b, 0),
          ),
        ]),
      );
      $('hyrox-result').append(el('p', categoryHelp(category.value)));
    });
  }
  category.onchange = calculate;
  $('hyrox-uniform-apply').onclick = () =>
    guarded($('hyrox-result'), () => {
      const t = seconds($('hyrox-uniform').value);
      stations.forEach((_, i) => ($(`hyrox-run-${i}`).value = clock(t)));
      calculate();
    });
  [
    'hyrox-roxzone',
    'hyrox-target',
    ...stations.flatMap((_, i) => [`hyrox-run-${i}`, `hyrox-station-${i}`]),
  ].forEach((id) => $(id).addEventListener('input', calculate));
  function improvement() {
    guarded($('hyrox-improvement-result'), () => {
      if (!state.hyrox) throw Error('Completa primero el escenario.');
      const i = number($('hyrox-improve-station').value, 0, 7),
        delta = seconds($('hyrox-improve-time').value, true);
      if (delta >= state.hyrox.work[i])
        throw Error('La mejora debe dejar un tiempo de estación positivo.');
      $('hyrox-improvement-result').textContent =
        `Mejorar ${stations[i]} en ${clock(delta)} reduce el total a ${clock(state.hyrox.total - delta)}. Equivale a ${fmt(delta / 8)} s menos por cada kilómetro, manteniendo el resto.`;
    });
  }
  $('hyrox-improve-station').append(new Option('Elige estación', ''));
  stations.forEach((s, i) => $('hyrox-improve-station').append(new Option(s, String(i))));
  ['hyrox-improve-station', 'hyrox-improve-time'].forEach((id) =>
    $(id).addEventListener('input', improvement),
  );
  changes.addEventListener('restore', () => {
    calculate();
    improvement();
  });
}
