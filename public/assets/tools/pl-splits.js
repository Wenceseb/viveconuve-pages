import * as E from './pl-engine.js';
import { pallares, cerezuela } from './pl-zones.js';
import { referenceSpeed, activeVam } from './pl-reference.js';
import {
  state,
  savedVam,
  head,
  grid,
  field,
  select,
  section,
  table,
  notice,
  on,
  formData,
  fmt,
  reportBtns,
  reportControls,
} from './pl-app.js';
export function renderSplits(view) {
  const zoneOptions = {
    '': 'Elige una zona',
    ...Object.fromEntries([
      ...pallares.map((z, i) => ['p' + i, 'Pallarés ' + z.id]),
      ...cerezuela.map((z, i) => ['c' + i, 'Cerezuela ' + z.id]),
      ...state.zones.map((z, i) => ['z' + i, z.name]),
    ]),
  };
  view.innerHTML =
    head('Ritmos, parciales y series', 'Una referencia compartida') +
    '<form id="splits" class="card">' +
    grid([
      select('mode', 'Calcular desde', {
        speed: 'Velocidad · km/h',
        minsec: 'Ritmo · min:ss/km',
        pace: 'Ritmo · segundos/km',
        vam: 'Porcentaje de VAM',
        offset: 'VAM + segundos/km',
        threshold: 'Porcentaje de umbral',
        zone: 'Zona científica o personalizada',
      }),
      field('value', 'Valor', '', 'text'),
      select('zone', 'Zona', zoneOptions, ''),
      field('threshold', 'Umbral de referencia · km/h'),
      field('custom', 'Distancia adicional · m'),
      field('seconds', 'Duración personalizada · segundos'),
    ]) +
    '</form><div id="pace-result" aria-live="polite"></div><form id="builder" class="card"><h3>Constructor de sesión</h3>' +
    grid([
      field('warm', 'Calentamiento · minutos'),
      field('cool', 'Vuelta a la calma · minutos'),
      field('reps', 'Repeticiones por bloque', '', 'number', 'min="1" max="1000"'),
      field('sets', 'Bloques', '', 'number', 'min="1" max="100"'),
      field('distance', 'Distancia por repetición · m'),
      field('rest', 'Recuperación entre repeticiones · segundos'),
      field('setRest', 'Recuperación entre bloques · segundos'),
      field('effort', 'RPE de sesión · 0–10', '', 'number', 'min="0" max="10"'),
    ]) +
    '</form><div id="session-result" aria-live="polite"></div>' +
    reportBtns;
  let rows = [],
    sessionRows = [];
  function draw() {
    const r = formData(view.querySelector('#splits')),
      vam = activeVam(state, savedVam());
    let v = referenceSpeed(r.mode, r.value, vam);
    if (r.mode === 'threshold') v = referenceSpeed('vam', r.value, E.positive(r.threshold));
    if (r.mode === 'zone') {
      const i = +r.zone.slice(1),
        kind = r.zone[0];
      if (kind === 'z') {
        const z = state.zones[i];
        v =
          E.positive(z?.min) ??
          E.positive(z?.max) ??
          E.pace(E.positive(z?.paceLow) ?? E.positive(z?.paceHigh));
      } else {
        const z = (kind === 'p' ? pallares : kind === 'c' ? cerezuela : [])[i]?.v;
        v = z && vam && z.min != null && z.max != null ? (vam * (z.min + z.max)) / 200 : null;
      }
    }
    rows = [];
    sessionRows = [];
    if (!v) {
      view.querySelector('#pace-result').innerHTML = notice(
        'Introduce un valor válido. Los modos % VAM y VAM + segundos usan la VAM de trabajo de Inicio.',
      );
      view.querySelector('#session-result').textContent = '';
      return;
    }
    const distances = [...E.distances];
    if (E.positive(r.custom) && !distances.includes(+r.custom)) distances.push(+r.custom);
    rows = distances.sort((a, b) => a - b).map((d) => [d, E.clock(E.split(d, v))]);
    view.querySelector('#pace-result').innerHTML = section(
      fmt(v, 2) + ' km/h · ' + E.clock(E.pace(v)) + ' min/km',
      notice(
        'Velocidad equivalente en cinta: ' +
          fmt(v, 2) +
          ' km/h · Intensidad inversa: ' +
          (vam ? fmt((v / vam) * 100, 2) + ' % VAM' : 'falta VAM') +
          (E.positive(r.seconds)
            ? ' · Distancia en ' + r.seconds + ' s: ' + fmt((v / 3.6) * +r.seconds, 1) + ' m'
            : '') +
          '. En zonas científicas se usa el punto medio de límites cerrados; los límites abiertos requieren elegir una velocidad manual.',
      ) + table(['Distancia · m', 'Tiempo'], rows),
    );
    const b = formData(view.querySelector('#builder'));
    const valid =
      ['warm', 'cool', 'reps', 'sets', 'distance', 'rest', 'setRest'].every(
        (k) => E.num(b[k]) != null && +b[k] >= 0,
      ) &&
      E.positive(b.distance) &&
      Number.isInteger(+b.reps) &&
      +b.reps > 0 &&
      +b.reps <= 1000 &&
      Number.isInteger(+b.sets) &&
      +b.sets > 0 &&
      +b.sets <= 100;
    if (!valid) {
      view.querySelector('#session-result').innerHTML = notice(
        'Completa los campos de la sesión, indicando 0 en las recuperaciones que no utilices. Los parciales funcionan independientemente.',
      );
      return;
    }
    const n = +b.reps * +b.sets,
      work = n * E.split(+b.distance, v),
      rest = (+b.reps - 1) * +b.sets * +b.rest + (+b.sets - 1) * +b.setRest,
      total = work + rest + (+b.warm + +b.cool) * 60;
    sessionRows = [
      ['Repeticiones', n],
      ['Distancia de trabajo · m', n * +b.distance],
      ['Tiempo de trabajo', E.clock(work)],
      ['Recuperación', E.clock(rest)],
      ['Duración total', E.clock(total)],
      ['sRPE · UA', E.srpe(total / 60, b.effort)],
    ];
    view.querySelector('#session-result').innerHTML = section(
      'Sesión calculada',
      table(
        ['Concepto', 'Resultado'],
        [
          ['Repeticiones', n],
          ['Distancia de trabajo · m', n * +b.distance],
          ['Tiempo de trabajo', E.clock(work)],
          ['Recuperación', E.clock(rest)],
          ['Duración total', E.clock(total)],
          ['sRPE · UA', fmt(E.srpe(total / 60, b.effort))],
        ],
      ),
    );
  }
  for (const id of ['#splits', '#builder']) {
    on(id, 'submit', (e) => e.preventDefault());
    on(id, 'input', draw);
    on(id, 'change', draw);
  }
  draw();
  reportControls(
    () => [['Distancia · m', 'Tiempo'], ...rows, ...sessionRows],
    () => ({ parciales: rows, sesion: sessionRows }),
  );
}
