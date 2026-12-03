import { $, el } from './lab-view.js';
// All manual athletic values start empty; parsed values come only from the user's text.
export function sessionEditor(onChange) {
  let tree = [];
  const host = $('session-editor');
  function commit() {
    $('session-json').value = JSON.stringify(tree, null, 2);
    onChange();
  }
  function button(label, fn) {
    const b = el('button', label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function field(parent, label, value, fn, choices = null) {
    const l = el('label', label),
      n = el(choices ? 'select' : 'input');
    n.setAttribute('aria-label', label);
    if (choices) choices.forEach(([v, t]) => n.add(new Option(t, v)));
    else n.inputMode = 'decimal';
    n.value = String(value ?? '');
    n.onchange = () => {
      fn(n.value);
      commit();
    };
    l.append(n);
    parent.append(l);
  }
  function blank() {
    return { kind: 'run', duration: '', mode: '', value: '' };
  }
  function render(nodes, parent, depth = 0) {
    nodes.forEach((node, i) => {
      const box = el('fieldset', '', 'lab-editor-block');
      box.append(el('legend', node.children ? `Grupo ${i + 1} · repeticiones` : `Tramo ${i + 1}`));
      const actions = el('div', '', 'lab-actions');
      if (i)
        actions.append(
          button('Subir', () => {
            [nodes[i - 1], nodes[i]] = [nodes[i], nodes[i - 1]];
            commit();
            refresh();
          }),
        );
      if (i < nodes.length - 1)
        actions.append(
          button('Bajar', () => {
            [nodes[i + 1], nodes[i]] = [nodes[i], nodes[i + 1]];
            commit();
            refresh();
          }),
        );
      actions.append(
        button('Eliminar bloque', () => {
          nodes.splice(i, 1);
          commit();
          refresh();
        }),
      );
      if (node.children) {
        field(box, 'Número de repeticiones', node.repeat, (v) => (node.repeat = v));
        render(node.children, box, depth + 1);
        actions.append(
          button('Añadir tramo al grupo', () => {
            node.children.push(blank());
            commit();
            refresh();
          }),
        );
        if (depth < 4)
          actions.append(
            button('Añadir grupo anidado', () => {
              node.children.push({ repeat: '', children: [] });
              commit();
              refresh();
            }),
          );
      } else {
        const grid = el('div', '', 'lab-grid');
        box.append(grid);
        field(grid, 'Función del bloque', node.role || '', (v) => (node.role = v), [
          ['', 'Sin etiqueta'],
          ...[
            'Calentamiento',
            'Activación',
            'Series',
            'Intervalos',
            'Fartlek',
            'Cambios de ritmo',
            'Recuperación activa',
            'Vuelta a la calma',
          ].map((v) => [v, v]),
        ]);
        field(
          grid,
          'Tipo de tramo',
          node.kind,
          (v) => {
            node.kind = v;
            if (v === 'rest') {
              delete node.distance;
              node.duration = '';
            }
            commit();
            refresh();
          },
          [
            ['run', 'Carrera / recuperación activa'],
            ['rest', 'Recuperación pasiva'],
          ],
        );
        if (node.kind === 'run') {
          field(
            grid,
            'Definir por',
            node.distance !== undefined ? 'distance' : 'duration',
            (v) => {
              delete node.distance;
              delete node.duration;
              node[v] = '';
              commit();
              refresh();
            },
            [
              ['duration', 'Tiempo en segundos'],
              ['distance', 'Distancia en metros'],
            ],
          );
          field(
            grid,
            node.distance !== undefined ? 'Distancia (m)' : 'Duración (s)',
            node.distance ?? node.duration,
            (v) => {
              node[node.distance !== undefined ? 'distance' : 'duration'] =
                v === '' ? '' : Number(v.replace(',', '.'));
            },
          );
          field(
            grid,
            'Intensidad',
            node.mode,
            (v) => {
              node.mode = v;
              node.value = '';
              commit();
              refresh();
            },
            [
              ['', 'Elige intensidad'],
              ['offset', 'VAM +/− segundos/km'],
              ['percent', '% VAM de trabajo'],
              ['pace', 'Ritmo en segundos/km'],
              ['heart', 'FC objetivo (lpm)'],
              ['zone', 'Zona fisiológica (1–3)'],
            ],
          );
          field(
            grid,
            node.mode === 'heart'
              ? 'FC objetivo (lpm)'
              : node.mode === 'zone'
                ? 'Zona fisiológica (1–3)'
                : node.mode === 'pace'
                  ? 'Ritmo (s/km)'
                  : node.mode === 'offset'
                    ? 'Segundos añadidos o restados'
                    : 'Porcentaje de VAM',
            node.value,
            (v) => (node.value = v === '' ? '' : Number(v.replace(',', '.'))),
          );
          field(
            grid,
            'Zona ECOs individualizada (opcional)',
            node.ecoZone ?? '',
            (v) => (node.ecoZone = v === '' ? null : Number(v)),
            [
              ['', 'Sin asignar'],
              ...[
                '<AeT',
                'AeT',
                'AeT–AnT',
                'AnT',
                '>AnT',
                'MAV/MAP',
                'Capacidad láctica',
                'Potencia láctica',
              ].map((v, i) => [String(i), v]),
            ],
          );
        } else
          field(
            grid,
            'Duración pasiva (s)',
            node.duration,
            (v) => (node.duration = v === '' ? '' : Number(v.replace(',', '.'))),
          );
      }
      box.append(actions);
      parent.append(box);
    });
  }
  function refresh() {
    host.replaceChildren();
    render(tree, host);
  }
  $('session-add-block').onclick = () => {
    tree.push(blank());
    commit();
    refresh();
    $('session-review').hidden = false;
  };
  $('session-add-group').onclick = () => {
    tree.push({ repeat: '', children: [] });
    commit();
    refresh();
    $('session-review').hidden = false;
  };
  return {
    set(value) {
      let count = 0;
      function validate(nodes, depth = 0) {
        if (!Array.isArray(nodes) || depth > 5)
          throw Error('Estructura de bloques no válida o demasiado profunda.');
        for (const n of nodes) {
          if (++count > 1000 || !n || typeof n !== 'object')
            throw Error('Demasiados bloques o bloque no válido.');
          if (n.children) validate(n.children, depth + 1);
        }
      }
      validate(value);
      tree = value;
      refresh();
    },
    clear() {
      tree = [];
      refresh();
    },
  };
}
