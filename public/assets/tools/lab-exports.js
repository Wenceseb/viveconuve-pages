import { $, download, fmt, guarded } from './lab-view.js';
import { summary } from './lab-report.js';
export function setupExports(snapshot, getRecords, report) {
  $('export-json').onclick = () =>
    guarded($('storage-status'), () => {
      const r = snapshot();
      download(
        'viveconuve-informe.json',
        JSON.stringify({ current: r, history: getRecords() }, null, 2),
        'application/json',
      );
      $('storage-status').textContent =
        'Informe JSON descargado con entradas e histórico local. Puede contener información sensible.';
    });
  const csvCell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  $('export-csv').onclick = () =>
    guarded($('storage-status'), () => {
      const r = snapshot();
      const rows = [
        ['tipo', 'campo', 'valor'],
        ...Object.entries(r.fields).map(([k, v]) => ['introducido', k, v]),
      ];
      if (r.reference) rows.push(['calculado', 'referencia_kmh', r.reference.v]);
      if (r.working) rows.push(['calculado', 'trabajo_kmh', r.working]);
      if (r.load) rows.push(['calculado', 'session_rpe_ua', r.load.value]);
      if (r.critical)
        rows.push(
          ['estimacion', 'cs_ms', r.critical.cs],
          ['estimacion', 'd_prime_m', r.critical.dp],
        );
      if (r.vdot) rows.push(['indice_rendimiento', 'vdot', r.vdot.value]);
      if (r.trimp) rows.push(['calculado', 'trimp_banister_ua', r.trimp.value]);
      if (r.hyrox) rows.push(['proyeccion', 'hyrox_segundos', r.hyrox.total]);
      for (const v of r.vo2 || []) rows.push(['estimacion', v.model, v.value]);
      if (r.session)
        rows.push(
          ['calculado', 'sesion_segundos', r.session.duration],
          ['calculado', 'sesion_metros', r.session.distance],
        );
      download(
        'viveconuve-informe.csv',
        '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n'),
        'text/csv;charset=utf-8',
      );
      $('storage-status').textContent = 'Informe CSV descargado.';
    });
  $('copy').onclick = async () => {
    try {
      const r = snapshot();
      report(r);
      await navigator.clipboard.writeText(summary(r));
      $('storage-status').textContent =
        'Resumen copiado. Revisa los datos antes de pegarlos en otro servicio.';
    } catch (e) {
      $('storage-status').textContent =
        `No se ha podido copiar: ${e.message}. Selecciona el texto del informe para copiarlo manualmente.`;
    }
  };
  $('print').onclick = () =>
    guarded($('storage-status'), () => {
      report(snapshot());
      document.getElementById('lab').classList.add('lab-printing');
      window.print();
    });
  window.addEventListener('afterprint', () =>
    document.getElementById('lab').classList.remove('lab-printing'),
  );
}
