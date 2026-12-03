import { renderReport } from './lab-report-view.js';
import { setupExports } from './lab-exports.js';
import { validateArchive, parseBackup } from './lab-backup.js';
import { historyDetails } from './lab-history.js';
import { $, el, fmt, download, table, bars, guarded } from './lab-view.js';
import { controls, summary, shareCard } from './lab-report.js';
const KEY = 'viveconuve.performance-lab.v1';
export function setupArchive(state, changes, recalculate) {
  let records = [];
  function read() {
    const raw = localStorage.getItem(KEY);
    if (raw && raw.length > 2000000)
      throw Error('El archivo local supera el límite. Exporta una copia antes de revisarlo.');
    const data = raw ? JSON.parse(raw) : [];
    return validateArchive(data, new Set(controls().map((n) => n.id)));
  }
  function refresh() {
    for (const id of ['history-a', 'history-b']) {
      const select = $(id),
        current = select.value;
      select.replaceChildren(new Option('Elige un registro', ''));
      records.forEach((r, i) =>
        select.add(
          new Option(
            `${i + 1} · ${r.date.slice(0, 19).replace('T', ' ')} · ${r.fields['lab-date'] || 'sin fecha de test'}`,
            String(i),
          ),
        ),
      );
      select.value = current;
    }
  }
  try {
    records = read();
    refresh();
    $('storage-status').textContent = records.length
      ? `${records.length} instantáneas guardadas. Se abren solo cuando las seleccionas.`
      : 'Sin datos guardados. El almacenamiento es voluntario.';
  } catch (e) {
    $('storage-status').textContent = `Almacenamiento no disponible: ${e.message}`;
  }
  function snapshot() {
    const fields = Object.fromEntries(
      controls()
        .filter((n) => n.value !== '')
        .map((n) => [n.id, n.value]),
    );
    if (!Object.keys(fields).length)
      throw Error('Introduce algún dato antes de guardar o exportar.');
    return {
      version: 1,
      date: new Date().toISOString(),
      fields,
      reference: state.original,
      working: state.working,
      critical: state.critical,
      load: state.load,
      session: state.session,
      trimp: state.trimp,
      otherLoads: [state.ecos, state.edwards, state.trimp].filter(Boolean),
      options: { ecoTransition: $('eco-transition').checked },
      panels: Object.fromEntries(
        [
          'metrics',
          'pace-result',
          'zone-result',
          'hr-result',
          'recovery-result',
          'vo2-comparison',
          'population-result',
          'resistance-result',
          'threshold-hr-result',
          'banister-result',
          'vdot-result',
          'hyrox-result',
          'session-result',
          'prediction-result',
        ]
          .filter((id) => $(id).querySelector('table,dl'))
          .map((id) => [
            id,
            {
              metrics: [...$(id).querySelectorAll('dl>div')].map((n) => [
                n.querySelector('dt')?.textContent || '',
                n.querySelector('dd')?.textContent || '',
              ]),
              tables: [...$(id).querySelectorAll('table')].map((t) => ({
                caption: t.caption?.textContent || 'Resultados',
                headings: [...t.querySelectorAll('thead th')].map((n) => n.textContent),
                rows: [...t.querySelectorAll('tbody tr')].map((row) =>
                  [...row.children].map((c) => c.textContent),
                ),
              })),
              notes: [...$(id).children].filter((n) => n.tagName === 'P').map((n) => n.textContent),
            },
          ]),
      ),
      hyrox: state.hyrox,
      prediction: state.prediction,
      vdot: state.vdot,
      vo2: state.vo2 || [],
      outputs: Object.fromEntries(
        [
          'metrics',
          'pace-result',
          'zone-result',
          'hr-result',
          'recovery-result',
          'vo2-comparison',
          'population-result',
          'resistance-result',
          'threshold-hr-result',
          'banister-result',
          'vdot-result',
          'hyrox-result',
          'session-result',
          'prediction-result',
        ]
          .filter((id) => $(id).querySelector('table,dl'))
          .map((id) => [id, $(id).innerText]),
      ),
      notice:
        'Datos introducidos por el usuario; resultados matemáticos o estimaciones según su metodología. No diagnóstico.',
    };
  }
  const report = renderReport;
  $('update-record').onclick = () =>
    guarded($('storage-status'), () => {
      chosen('history-a');
      const index = Number($('history-a').value),
        next = [...records];
      next[index] = snapshot();
      if (JSON.stringify(next).length > 2000000) throw Error('El archivo supera 2 MB.');
      localStorage.setItem(KEY, JSON.stringify(next));
      records = next;
      refresh();
      report(next[index]);
      $('storage-status').textContent = 'Registro A actualizado con los datos actuales.';
    });
  $('import').onchange = async () => {
    try {
      const file = $('import').files[0];
      if (!file) return;
      if (file.size > 2000000) throw Error('Máximo 2 MB.');
      const imported = parseBackup(await file.text(), new Set(controls().map((n) => n.id))),
        next = [...read(), ...imported];
      if (next.length > 100 || JSON.stringify(next).length > 2000000)
        throw Error('El archivo conjunto supera los límites. No se ha importado.');
      localStorage.setItem(KEY, JSON.stringify(next));
      records = next;
      refresh();
      $('storage-status').textContent =
        `${imported.length} registros recuperados. Selecciona uno para revisar sus entradas; no se ha abierto automáticamente.`;
    } catch (e) {
      $('storage-status').textContent = e.message;
    } finally {
      $('import').value = '';
    }
  };
  $('save').onclick = () =>
    guarded($('storage-status'), () => {
      const r = snapshot();
      records = read();
      if (records.length >= 100)
        throw Error('Límite de 100 registros. Exporta y elimina los que no necesites.');
      const next = [...records, r];
      if (JSON.stringify(next).length > 2000000)
        throw Error('El archivo supera 2 MB. Exporta y elimina registros.');
      localStorage.setItem(KEY, JSON.stringify(next));
      records = next;
      refresh();
      report(r);
      $('storage-status').textContent = 'Instantánea guardada voluntariamente en este navegador.';
    });
  setupExports(snapshot, () => records, report);
  $('restore').onclick = () =>
    guarded($('storage-status'), () => {
      const r = chosen('history-a');
      controls().forEach(
        (n) => (n.value = typeof r.fields[n.id] === 'string' ? r.fields[n.id] : ''),
      );
      document.querySelectorAll('#lab input[type=checkbox]').forEach((n) => (n.checked = false));
      $('eco-transition').checked = r.options?.ecoTransition === true;
      state.session = null;
      state.critical = null;
      state.load = null;
      $('critical-result').textContent = 'Vuelve a ajustar los esfuerzos de este registro.';
      recalculate();
      changes.dispatchEvent(new Event('restore'));
      report(r);
      $('storage-status').textContent =
        'Entradas abiertas. Revisa el protocolo y confirma los cálculos de sesión y velocidad crítica. La velocidad media de otro test exige nueva confirmación.';
    });
  function chosen(id) {
    if ($(id).value === '') throw Error('Selecciona un registro.');
    const r = records[Number($(id).value)];
    if (!r) throw Error('Registro no disponible.');
    return r;
  }
  $('delete').onclick = () =>
    guarded($('storage-status'), () => {
      chosen('history-a');
      const next = records.filter((_, i) => i !== Number($('history-a').value));
      localStorage.setItem(KEY, JSON.stringify(next));
      records = next;
      refresh();
      $('history-result').replaceChildren();
      $('storage-status').textContent = 'Registro eliminado del navegador.';
    });
  $('compare').onclick = () =>
    guarded($('history-result'), () => {
      const a = chosen('history-a'),
        b = chosen('history-b');
      if (a === b) throw Error('Selecciona dos registros distintos.');
      const rows = [];
      for (const [name, x, y] of [
        ['Referencia original (km/h)', a.reference?.v, b.reference?.v],
        ['Referencia de trabajo (km/h)', a.working, b.working],
        ['CS (m/s)', a.critical?.cs, b.critical?.cs],
      ])
        if (Number.isFinite(x) && Number.isFinite(y))
          rows.push([
            name,
            fmt(x),
            fmt(y),
            fmt(y - x),
            x ? `${fmt((y / x - 1) * 100)} %` : 'No aplicable',
          ]);
      table(
        $('history-result'),
        'Comparación B − A; verifica protocolo y condiciones',
        ['Indicador', 'A', 'B', 'Cambio', 'Cambio %'],
        rows,
      );
      if (a.reference?.protocol !== b.reference?.protocol)
        $('history-result').append(
          el(
            'p',
            'Los protocolos de referencia son diferentes: no interpretes el cambio como una mejora fisiológica.',
          ),
        );
      const trend = records.filter((r) => Number.isFinite(r.reference?.v));
      if (trend.length)
        bars(
          $('history-result'),
          'Referencias guardadas; revisa protocolos',
          trend.map((r) => [
            r.fields['lab-date'] || r.date.slice(0, 10),
            r.reference.v,
            `${fmt(r.reference.v)} km/h (${r.reference.protocol})`,
          ]),
        );
      historyDetails($('history-result'), records, a, b);
      if (!rows.length)
        $('history-result').append(el('p', 'No hay indicadores calculados comunes para comparar.'));
    });
  $('clear').onclick = () => {
    try {
      localStorage.removeItem(KEY);
      records = [];
      refresh();
      controls().forEach((n) => (n.value = ''));
      document.querySelectorAll('#lab input[type=checkbox]').forEach((n) => (n.checked = false));
      Object.assign(state, {
        original: null,
        working: null,
        session: null,
        critical: null,
        load: null,
      });
      for (const id of [
        'metrics',
        'pace-result',
        'intensities',
        'splits',
        'races',
        'zone-result',
        'session-result',
        'critical-result',
        'report',
        'history-result',
      ])
        $(id).replaceChildren();
      $('session-review').hidden = true;
      $('field-consent-wrap').hidden = true;
      $('slider-label').hidden = true;
      $('slider').disabled = true;
      changes.dispatchEvent(new Event('restore'));
      $('adjust-result').textContent = 'Establece primero una referencia.';
      $('storage-status').textContent =
        'Se han eliminado los datos del Lab en este navegador y sus campos. Los archivos que hayas descargado se borran desde tu dispositivo.';
    } catch (e) {
      $('storage-status').textContent = `No se ha podido borrar: ${e.message}`;
    }
  };
  $('card').onclick = () => shareCard(state);
}
