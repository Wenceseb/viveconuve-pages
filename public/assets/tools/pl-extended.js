import { template } from './pl-extended-template.js';
import { setupAdvanced } from './lab-advanced.js';
import { setupPhysiology } from './lab-physiology.js';
import { setupVdot } from './lab-vdot.js';
import { setupRace } from './lab-race.js';
import { setupCardioModels } from './lab-cardio-models.js';
import { models, glossary } from './lab-models.js';
import { extraModels } from './lab-extra-models.js';
import {
  state,
  zoneVam,
  head,
  section,
  esc,
  notice,
  add,
  notify,
  on,
  reportBtns,
  reportControls,
  table,
  fmt,
} from './pl-app.js';
import { threeZones, number } from './lab-core.js';
import { heartReference } from './pl-reference.js';
export function extended(view) {
  view.innerHTML =
    head('Herramientas complementarias', 'La misma VAM de trabajo') +
    notice(
      'Series en texto y bloques editables, velocidad crítica, VDOT, modelo potencia, FC y carga. Cada modelo conserva sus supuestos; no sustituye los datos medidos.',
    ) +
    template +
    '<div id="measured-three-zones"></div>' +
    section(
      'Guardar y recuperar estas herramientas',
      '<label>Fecha de la instantánea<input id="extra-date" type="date"></label><button id="extra-save">Guardar instantánea local</button><div id="extra-history"></div>' +
        reportBtns,
    ) +
    section(
      'Fuentes y límites',
      [...models, ...extraModels]
        .map(
          (m) =>
            '<details><summary>' +
            esc(m.title ?? m.id) +
            '</summary><p>' +
            esc(m.formula) +
            '</p><p>' +
            esc(m.limitations) +
            '</p><a href="' +
            esc(m.url) +
            '" target="_blank" rel="noopener">Fuente original</a></details>',
        )
        .join(''),
    );
  const session = { working: zoneVam(), original: null, session: null, critical: null, load: null },
    changes = new EventTarget(),
    h = heartReference(state);
  const put = (id, v) => {
    const n = view.querySelector('#lab-' + id);
    if (n && v != null) n.value = v;
  };
  if (h.state === 'lab') put('hr-max', h.reference);
  else if (h.state === 'historical') put('hr-history', h.reference);
  else put('hr-reference', h.reference);
  put('hr-rest', h.rest);
  setupAdvanced(session, changes);
  setupPhysiology(session, changes);
  setupVdot(session, changes);
  setupRace(session, changes);
  setupCardioModels(session, changes);
  function measured() {
    try {
      const a = number(view.querySelector('#lab-vt1').value),
        b = number(view.querySelector('#lab-vt2').value);
      view.querySelector('#measured-three-zones').innerHTML = section(
        'Tres zonas con tus umbrales medidos',
        table(
          ['Zona', 'Velocidad · km/h'],
          threeZones(a, b).map(([id, lo, hi]) => [
            id,
            lo == null ? '<' + fmt(hi) : hi == null ? '>' + fmt(lo) : fmt(lo) + '–' + fmt(hi),
          ]),
        ),
      );
    } catch {
      view.querySelector('#measured-three-zones').textContent =
        'Las tres zonas individuales requieren VT1 y VT2 medidos válidos.';
    }
  }
  for (const id of ['#lab-vt1', '#lab-vt2']) on(id, 'input', measured);
  measured();
  const collect = () =>
    Object.fromEntries(
      [...view.querySelectorAll('input[id^="lab-"],select[id^="lab-"],textarea[id^="lab-"]')].map(
        (n) => [n.id, n.type === 'checkbox' ? n.checked : n.value],
      ),
    );
  function history() {
    view.querySelector('#extra-history').innerHTML = (state.extras ?? [])
      .map(
        (r, i) =>
          '<button data-extra="' +
          i +
          '">Abrir ' +
          esc(r.date) +
          ' · ' +
          fmt(r.results.working) +
          ' km/h</button>',
      )
      .join('');
  }
  on('#extra-save', 'click', async () => {
    const date = view.querySelector('#extra-date').value;
    if (!date) throw Error('Indica la fecha de esta instantánea.');
    await add('extras', { date, fields: collect(), results: structuredClone(session) });
    history();
    notify('Herramientas guardadas en la copia local');
  });
  on('#extra-history', 'click', (e) => {
    const target = e.target.closest('[data-extra]');
    if (!target) return;
    const r = state.extras[+target.dataset.extra];
    for (const [id, value] of Object.entries(r.fields)) {
      const n = view.querySelector('#' + CSS.escape(id));
      if (!n) continue;
      if (n.type === 'checkbox') n.checked = value === true;
      else n.value = String(value);
    }
    view.querySelector('#extra-date').value = r.date;
    changes.dispatchEvent(new Event('restore'));
    measured();
    notify(
      'Campos recuperados. Los cálculos usan la VAM de trabajo actual; el registro original se conserva.',
    );
  });
  history();
  reportControls(
    () => [
      ['VAM de trabajo', session.working],
      ...Object.entries(session)
        .filter(([k]) => k !== 'working')
        .map(([k, v]) => [k, JSON.stringify(v)]),
      ...Object.entries(collect()),
    ],
    () => ({ fields: collect(), results: session }),
  );
  let old;
  try {
    old = localStorage.getItem('viveconuve.performance-lab.v1');
  } catch {
    old = null;
  }
  if (old) {
    const p = document.createElement('p'),
      b = document.createElement('button');
    p.textContent =
      'Tu histórico de la versión anterior se conserva en este navegador. Puedes descargarlo como copia independiente.';
    b.textContent = 'Descargar histórico anterior';
    b.onclick = () => {
      const a = document.createElement('a'),
        url = URL.createObjectURL(new Blob([old], { type: 'application/json' }));
      a.href = url;
      a.download = 'viveconuve-historico-anterior.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    p.append(b);
    view.append(p);
  }
}
