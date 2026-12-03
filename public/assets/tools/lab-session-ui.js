import * as C from './lab-core.js';
import { parseSession, evaluateSession } from './lab-session.js';
import { $, fmt, el, table, metrics, bars, guarded } from './lab-view.js';
import { sessionEditor } from './lab-editor.js';
export function setupSession(state, changes) {
  let confirmed = false;
  const editor = sessionEditor(() => {
    confirmed = false;
    state.session = null;
    $('session-result').textContent = 'Bloques modificados. Confirma la sesión para recalcular.';
  });
  $('parse').onclick = () => {
    confirmed = false;
    state.session = null;
    $('session-result').replaceChildren();
    $('session-error').textContent = '';
    $('session-review').hidden = true;
    guarded($('session-error'), () => {
      const tree = parseSession($('session-text').value);
      $('session-json').value = JSON.stringify(tree, null, 2);
      editor.set(tree);
      $('session-review').hidden = false;
    });
  };
  function session() {
    state.session = null;
    guarded($('session-result'), () => {
      const tree = JSON.parse($('session-json').value);
      if (!Array.isArray(tree)) throw Error('Los bloques deben ser una lista JSON.');
      const a = Number($('vt1').value.replace(',', '.')),
        b = Number($('vt2').value.replace(',', '.'));
      const r = evaluateSession(tree, state.working, a > 0 && b > a ? [a, b] : null);
      state.session = r;
      metrics($('session-result'), [
        ['Duración total', C.clock(r.duration)],
        ['Carrera efectiva', C.clock(r.run)],
        ['Recuperación pasiva', C.clock(r.rest)],
        [
          'Distancia estimada',
          r.distance === null ? 'Falta ritmo en algún bloque' : `${fmt(r.distance / 1000)} km`,
        ],
        [
          'Intensidad media de carrera',
          r.meanIntensity === null ? 'No calculable' : `${fmt(r.meanIntensity)} % VAM`,
        ],
        ['Ritmo efectivo', r.effectivePace ? `${C.clock(r.effectivePace)}/km` : '—'],
        ['Ritmo con recuperación', r.overallPace ? `${C.clock(r.overallPace)}/km` : '—'],
      ]);
      const timeline = el('div', '', 'lab-timeline');
      timeline.setAttribute(
        'aria-label',
        'Duración e intensidad por tramo; tabla detallada a continuación',
      );
      r.blocks.forEach((b, i) => {
        const seg = el('span', '', b.kind === 'rest' ? 'lab-rest' : '');
        seg.style.flexGrow = String(b.duration);
        seg.style.height = `${b.v ? Math.min(100, b.percent ?? 50) : b.kind === 'run' ? 35 : 8}%`;
        seg.tabIndex = 0;
        seg.title = `Tramo ${i + 1}: ${C.clock(b.duration)}, ${b.v ? C.clock(C.pace(b.v)) + '/km' : b.hr ? b.hr + ' lpm' : b.kind === 'run' ? 'Zona ' + (b.zone + 1) : 'descanso'}`;
        seg.setAttribute('aria-label', seg.title);
        timeline.append(seg);
      });
      $('session-result').append(timeline);
      table(
        $('session-result').appendChild(el('div')),
        'Sesión calculada en orden',
        ['Tramo', 'Tiempo', 'Distancia (m)', 'Ritmo/km', '% VAM', 'Objetivo'],
        r.blocks.map((b, i) => [
          `${i + 1} · ${b.role || (b.kind === 'rest' ? 'Descanso' : 'Carrera')}`,
          C.clock(b.duration),
          fmt(b.distance),
          b.v ? C.clock(C.pace(b.v)) : '—',
          b.v ? fmt(b.percent) : '—',
          b.hr
            ? `${b.hr} lpm`
            : b.zone !== null && b.zone !== undefined
              ? `Z${b.zone + 1}`
              : 'Sin FC/zona',
        ]),
      );
      if (r.zones)
        bars(
          $('session-result'),
          'Tiempo de carrera en tres zonas prescritas',
          r.zones.map((t, i) => [`Z${i + 1}`, t, C.clock(t)]),
        );
      if (r.zones && r.unassigned)
        $('session-result').append(
          el('p', `Tiempo de carrera sin zona asignable: ${C.clock(r.unassigned)}.`),
        );
      if (r.distance === null)
        $('session-result').append(
          el(
            'p',
            `Distancia conocida de los bloques con ritmo: ${fmt(r.knownDistance / 1000)} km. No se convierte la FC a velocidad ni se calcula un ritmo medio ficticio.`,
          ),
        );
      if (r.ecoTimes && $('eco-sport').value)
        $('session-result').append(
          el(
            'p',
            `Carga prescrita: ${fmt(C.ecos(r.ecoTimes, $('eco-sport').value, $('eco-transition').checked))} ECOs, según las zonas asignadas manualmente a todos los bloques de carrera. No incluye descanso pasivo.`,
          ),
        );
      $('session-result').append(
        el(
          'p',
          'Las recuperaciones activas cuentan como carrera si tienen intensidad. No se asigna carga ECOs sin sus zonas originales. La sesión es una prescripción matemática, no una recomendación automática.',
        ),
      );
    });
  }
  $('session-confirm').onclick = () => {
    confirmed = true;
    session();
  };
  $('session-up').onclick = () => {
    guarded($('session-error'), () => {
      const tree = JSON.parse($('session-json').value);
      if (!Array.isArray(tree) || tree.length < 2)
        throw Error('Se necesitan al menos dos bloques.');
      tree.unshift(tree.pop());
      $('session-json').value = JSON.stringify(tree, null, 2);
      editor.set(tree);
      confirmed = false;
      state.session = null;
      $('session-result').textContent = 'Orden cambiado. Confirma la sesión para recalcular.';
    });
  };
  ['session-text', 'session-json'].forEach((id) =>
    $(id).addEventListener('input', () => {
      confirmed = false;
      state.session = null;
      $('session-result').textContent = 'La sesión ha cambiado. Revisa y confirma de nuevo.';
      if (id === 'session-text') {
        $('session-review').hidden = true;
        editor.clear();
        $('session-json').value = '';
      } else guarded($('session-error'), () => editor.set(JSON.parse($('session-json').value)));
    }),
  );
  changes.addEventListener('change', () => {
    if (confirmed) session();
  });
  changes.addEventListener('restore', () => {
    editor.clear();
    if ($('session-json').value)
      guarded($('session-error'), () => {
        editor.set(JSON.parse($('session-json').value));
        $('session-review').hidden = false;
      });
    confirmed = false;
    state.session = null;
    $('session-result').textContent = 'Revisa y confirma la sesión para recalcular.';
  });
}
