import { setupStart } from './lab-start.js';
import { setupVdot } from './lab-vdot.js';
import { setupCardioModels } from './lab-cardio-models.js';
import { setupHyrox } from './lab-hyrox.js';
import { setupResistance } from './lab-resistance.js';
import * as C from './lab-core.js';
import { $, fmt, el, table, metrics, guarded } from './lab-view.js';
import { models, glossary } from './lab-models.js';
import { setupAdvanced } from './lab-advanced.js';
import { setupArchive } from './lab-archive.js';
import { setupPhysiology } from './lab-physiology.js';
import { setupRace } from './lab-race.js';
const state = { original: null, working: null, session: null, critical: null, load: null };
const read = (id, min = 0.001, max = 1e7) => C.number($(id).value, min, max);
const changes = new EventTarget();
function protocolFields() {
  const p = $('protocol').value;
  for (const [id, show] of [
    ['distance', ['five', 'field'].includes(p)],
    ['duration', ['five', 'field'].includes(p)],
    ['known', ['known', 'peak'].includes(p)],
    ['known-pace', p === 'known-pace'],
  ]) {
    $(id).closest('label').hidden = !show;
    $(id).disabled = !show;
  }
  $('known').closest('label').firstChild.textContent =
    p === 'peak' ? 'Vpico del protocolo incremental (18–22 km/h)' : 'VAM conocida (km/h)';
}
$('protocol').addEventListener('input', protocolFields);
protocolFields();
function notify() {
  changes.dispatchEvent(new Event('change'));
}
function invalidate() {
  state.original = null;
  state.working = null;
  state.session = null;
  $('metrics').textContent =
    'Los datos de referencia han cambiado. Pulsa Calcular mi referencia para recalcular.';
  updateAdjustment();
}
$('test-form').addEventListener('submit', (e) => {
  e.preventDefault();
  $('test-error').textContent = '';
  state.original = null;
  state.working = null;
  $('metrics').textContent = 'Referencia pendiente de validación.';
  guarded($('test-error'), () => {
    const protocol = $('protocol').value;
    let v;
    if (protocol === 'known') v = read('known', 0.001, 100);
    else if (protocol === 'peak') v = C.masFromPeak(read('known', 18, 22));
    else if (protocol === 'known-pace') v = 3600 / C.seconds($('known-pace').value);
    else {
      if (!['five', 'field'].includes(protocol)) throw Error('Elige el protocolo del test.');
      const d = read('distance', 0.001, 1e6),
        t = C.seconds($('duration').value);
      if (protocol === 'five' && t !== 300)
        throw Error('El protocolo de cinco minutos exige una duración de 5:00.');
      v = C.speed(d, t);
    }
    if (v > 100) throw Error('La velocidad supera 100 km/h. Revisa unidades y datos.');
    for (const id of ['test-hr', 'test-peak']) if ($(id).value) read(id, 1, 300);
    if ($('test-rpe').value) read('test-rpe', 0, 10);
    if ($('test-hr').value && $('test-peak').value && read('test-hr') > read('test-peak'))
      throw Error('La FC media no puede superar la FC pico.');
    state.original = { v, protocol };
    metrics($('metrics'), [
      ['Referencia original', `${fmt(v)} km/h`],
      ['Ritmo equivalente', `${C.clock(C.pace(v))} /km`],
      ['Distancia en un minuto', `${fmt(v / 0.06)} m`],
      ['Velocidad', `${fmt(v / 3.6)} m/s`],
    ]);
    $('metrics').append(
      el(
        'p',
        protocol === 'field'
          ? 'Velocidad media del test. Confirma su uso como referencia antes de prescribir.'
          : protocol === 'five' || protocol === 'peak'
            ? protocol === 'five'
              ? 'VAM estimada del test de cinco minutos.'
              : 'VAM estimada desde Vpico: 0,8348 × Vpico + 2,308. Modelo de Cerezuela-Espejo 2018; no es una medición directa.'
            : 'VAM introducida por el usuario.',
      ),
    );
  });
  updateAdjustment();
});
for (const id of ['protocol', 'distance', 'duration', 'known', 'known-pace'])
  $(id).addEventListener('input', () => {
    if (id === 'protocol') $('field-consent').checked = false;
    invalidate();
  });
function updateAdjustment() {
  state.working = null;
  const original = state.original;
  $('field-consent-wrap').hidden = original?.protocol !== 'field';
  guarded($('adjust-result'), () => {
    if (!original) throw Error('Establece primero una referencia.');
    if (original.protocol === 'field' && !$('field-consent').checked)
      throw Error('Confirma el uso de la velocidad media como referencia de trabajo.');
    const kind = $('adjust-type').value;
    const v = kind
      ? C.adjustment(
          original.v,
          kind,
          kind === 'pace'
            ? C.seconds($('adjust').value)
            : read('adjust', kind === 'percent' ? -99.9 : 0.001, kind === 'percent' ? 500 : 100),
        )
      : original.v;
    if (v > 100) throw Error('Revisa el ajuste: supera 100 km/h.');
    state.working = v;
    $('adjust-result').textContent =
      `Trabajo: ${fmt(v)} km/h · ${C.clock(C.pace(v))}/km. Cambio: ${fmt(v - original.v)} km/h (${fmt((v / original.v - 1) * 100)} %). Original: ${fmt(original.v)} km/h.`;
  });
  updatePaces();
  updateZones();
  notify();
}
['adjust-type', 'adjust', 'field-consent'].forEach((id) =>
  $(id).addEventListener('input', updateAdjustment),
);
function selectedSpeed() {
  const kind = $('pace-mode').value,
    raw = $('pace-value').value;
  if (kind === 'pace') return 3600 / C.seconds(raw);
  if (kind === 'speed') return C.number(raw, 0.001, 100);
  if (kind === 'distance-time')
    return C.speed(read('split-distance'), C.seconds($('split-duration').value));
  if (!kind) throw Error('Elige un sistema e introduce sus datos.');
  if (!state.working) throw Error('Establece una referencia de trabajo para calcular por VAM.');
  return kind === 'percent'
    ? C.atPercent(state.working, C.number(raw, 1, 300))
    : C.offset(state.working, C.number(raw, -3600, 10000));
}
function updatePaces() {
  const percent = $('pace-mode').value === 'percent',
    raw = $('pace-value').value.replace(',', '.');
  $('slider-label').hidden = !percent;
  $('slider').disabled =
    !percent || !raw || !Number.isFinite(Number(raw)) || Number(raw) < 40 || Number(raw) > 170;
  if (!$('slider').disabled) $('slider').value = raw;
  $('splits').replaceChildren();
  $('races').replaceChildren();
  guarded($('pace-result'), () => {
    const v = selectedSpeed();
    if (v > 300) throw Error('La conversión supera 300 km/h. Revisa las unidades.');
    const rows = [
      ['Ritmo', `${C.clock(C.pace(v))} /km`],
      ['Velocidad / cinta', `${fmt(v)} km/h`],
      ['Velocidad SI', `${fmt(v / 3.6)} m/s`],
    ];
    if (state.working)
      rows.push(['Intensidad relativa', `${fmt((v / state.working) * 100)} % VAM de trabajo`]);
    if ($('split-distance').value)
      rows.push(['Tiempo de paso', C.clock(C.constantRace(read('split-distance'), v))]);
    metrics($('pace-result'), rows);
    table(
      $('splits'),
      'Tiempos de paso a la intensidad seleccionada',
      ['Distancia', 'Tiempo'],
      [50, 100, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 1600, 2000, 3000, 5000].map((d) => [
        `${fmt(d, 0)} m`,
        C.clock(C.constantRace(d, v)),
      ]),
    );
    table(
      $('races'),
      'Tiempos matemáticos a ritmo constante; no predicciones',
      ['Distancia', 'Tiempo'],
      [1000, 1609.344, 3000, 5000, 8000, 10000, 15000, 21097.5, 42195].map((d) => [
        d === 1609.344 ? '1 milla' : `${fmt(d / 1000, 4)} km`,
        C.clock(C.constantRace(d, v)),
      ]),
    );
  });
  if (!state.working) {
    $('intensities').textContent = 'La tabla necesita una referencia de trabajo.';
    return;
  }
  const rows = [];
  for (let p = 40; p <= 170; p += Number($('step').value)) {
    const v = C.atPercent(state.working, p);
    rows.push([`${p} %`, C.clock(C.pace(v)), fmt(v)]);
  }
  table(
    $('intensities'),
    'Conversiones de VAM de trabajo',
    ['% velocidad', 'min:ss/km', 'km/h'],
    rows,
  );
}
['pace-mode', 'pace-value', 'split-distance', 'split-duration', 'step'].forEach((id) =>
  $(id).addEventListener('input', updatePaces),
);
$('slider').addEventListener('input', () => {
  $('pace-value').value = $('slider').value;
  updatePaces();
});
[-10, 10, 20, 30, 40, 60, 90, 120].forEach((n) => {
  const b = el('button', `VAM ${n >= 0 ? '+' : ''}${n} s`);
  b.type = 'button';
  b.addEventListener('click', () => {
    $('pace-mode').value = 'offset';
    $('pace-value').value = n;
    updatePaces();
  });
  $('offsets').append(b);
});
function updateZones() {
  guarded($('zone-result'), () => {
    const a = read('vt1', 0.001, 100),
      b = read('vt2', 0.001, 100),
      zones = C.threeZones(a, b);
    table(
      $('zone-result'),
      'Tres zonas según tus umbrales introducidos',
      ['Zona', 'Velocidad (km/h)', 'Ritmo (min:ss/km)', '% VAM trabajo'],
      zones.map(([n, lo, hi]) => [
        n,
        lo && hi ? `${fmt(lo)}–${fmt(hi)}` : lo ? `> ${fmt(lo)}` : `< ${fmt(hi)}`,
        lo && hi
          ? `${C.clock(C.pace(hi))}–${C.clock(C.pace(lo))}`
          : lo
            ? `< ${C.clock(C.pace(lo))}`
            : `> ${C.clock(C.pace(hi))}`,
        state.working
          ? lo && hi
            ? `${fmt((lo / state.working) * 100)}–${fmt((hi / state.working) * 100)}`
            : lo
              ? `> ${fmt((lo / state.working) * 100)}`
              : `< ${fmt((hi / state.working) * 100)}`
          : 'Falta VAM',
      ]),
    );
    $('zone-result').append(
      el(
        'p',
        'Z1: trabajo por debajo del primer umbral. Z2: entre umbrales. Z3: por encima del segundo. En los límites exactos prevalece el criterio del protocolo de medición; aquí VT1 y VT2 se incluyen en Z2. No se asignan FC o RPE sin datos específicos.',
      ),
    );
  });
  notify();
}
['vt1', 'vt2'].forEach((id) => $(id).addEventListener('input', updateZones));
function level(advanced) {
  document.querySelectorAll('[data-advanced]').forEach((n) => (n.hidden = !advanced));
  $('advanced').setAttribute('aria-pressed', String(advanced));
  $('quick').setAttribute('aria-pressed', String(!advanced));
}
$('advanced').onclick = () => level(true);
$('quick').onclick = () => level(false);
$('theme').onclick = () => {
  const on = document.getElementById('lab').classList.toggle('lab-dark');
  $('theme').setAttribute('aria-pressed', String(on));
  $('theme').textContent = on ? 'Modo claro' : 'Modo oscuro';
};
glossary.forEach(([term, desc]) => {
  const d = el('details');
  d.append(el('summary', term), el('p', desc));
  $('glossary').append(d);
});
models.forEach((m) => {
  const d = el('details'),
    s = el('summary', `${m.author} (${m.year})`),
    p = el('p'),
    a = el('a', m.title);
  a.href = m.url;
  p.append(a);
  d.append(s, p);
  ['formula', 'variables', 'units', 'protocol', 'population', 'limitations'].forEach((k) =>
    d.append(
      el(
        'p',
        `${{ formula: 'Fórmula', variables: 'Variables', units: 'Unidades', protocol: 'Protocolo', population: 'Población', limitations: 'Límites' }[k]}: ${m[k]}`,
      ),
    ),
  );
  $('bibliography').append(d);
});
setupAdvanced(state, changes);
setupPhysiology(state, changes);
setupRace(state, changes);
setupVdot(state, changes);
setupCardioModels(state, changes);
setupHyrox(state, changes);
setupResistance(state, changes);
setupArchive(state, changes, () => {
  $('test-form').requestSubmit();
});
changes.addEventListener('restore', () => {
  protocolFields();
  updatePaces();
  updateZones();
});

setupStart(state, changes);
