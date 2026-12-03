import { $, el, fmt, metrics, table } from './lab-view.js';
import { clock } from './lab-core.js';
import { controls } from './lab-report.js';
export function renderReport(record) {
  const host = $('report');
  host.replaceChildren();
  const head = el('header', '', 'lab-report-head');
  head.append(
    el('h3', 'ViveConUve · Informe de rendimiento'),
    el(
      'p',
      new Intl.DateTimeFormat('es-ES', {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: 'Europe/Madrid',
      }).format(new Date(record.date)),
    ),
  );
  host.append(head);
  host.append(
    el(
      'p',
      'Resultados disponibles a partir de las entradas declaradas. Informe educativo y deportivo; distingue mediciones declaradas, conversiones y estimaciones. No sustituye una evaluación profesional.',
    ),
  );
  const rows = [];
  if (record.reference)
    rows.push([
      'Referencia original',
      `${fmt(record.reference.v)} km/h (${{ five: 'test de cinco minutos', field: 'velocidad media de campo', known: 'VAM conocida', 'known-pace': 'ritmo conocido', peak: 'estimación desde Vpico' }[record.reference.protocol] || 'referencia declarada'})`,
    ]);
  if (record.working)
    rows.push([
      'Referencia de trabajo',
      `${fmt(record.working)} km/h · ${clock(3600 / record.working)}/km`,
    ]);
  if (record.vdot) rows.push(['Índice VDOT', fmt(record.vdot.value)]);
  if (record.critical)
    rows.push(['Velocidad crítica estimada', `${fmt(record.critical.cs * 3.6)} km/h`]);
  if (record.load) rows.push(['Carga session-RPE', `${fmt(record.load.value)} UA`]);
  if (record.trimp) rows.push(['TRIMP Banister', `${fmt(record.trimp.value)} UA`]);
  if (rows.length) metrics(host.appendChild(el('div')), rows);
  const headings = {
    metrics: 'Test de campo',
    'pace-result': 'Ritmos y conversiones',
    'zone-result': 'Tres zonas con umbrales declarados',
    'hr-result': 'Frecuencia cardíaca',
    'recovery-result': 'Recuperación observada',
    'vo2-comparison': 'Estimaciones de VO₂máx y dato medido declarado',
    'population-result': 'Referencia poblacional; no medición individual',
    'resistance-result': 'Zonas R0–R6 publicadas',
    'threshold-hr-result': 'FC umbral · propuesta Friel',
    'banister-result': 'TRIMP exponencial',
    'vdot-result': 'VDOT y equivalencias de carrera',
    'hyrox-result': 'Escenario HYROX',
    'session-result': 'Sesión prescrita',
    'prediction-result': 'Modelo potencia de rendimiento',
  };
  for (const [id, text] of Object.entries(record.outputs || {})) {
    const section = el('section', '', 'lab-report-section');
    section.append(el('h4', headings[id] || 'Resultados'));
    const panel = record.panels?.[id];
    if (
      panel &&
      Array.isArray(panel.metrics) &&
      Array.isArray(panel.tables) &&
      Array.isArray(panel.notes)
    ) {
      if (panel.metrics.length) metrics(section.appendChild(el('div')), panel.metrics);
      panel.tables.forEach((t) =>
        table(section.appendChild(el('div')), t.caption, t.headings, t.rows),
      );
      panel.notes.forEach((note) => section.append(el('p', note)));
    } else section.append(el('pre', text));
    host.append(section);
  }
  const labels = new Map(
    controls().map((n) => [n.id, n.closest('label')?.firstChild?.textContent?.trim() || n.id]),
  );
  table(
    host.appendChild(el('div')),
    'Entradas declaradas por el usuario',
    ['Dato', 'Valor'],
    Object.entries(record.fields)
      .filter(([id]) => id !== 'lab-session-json')
      .map(([id, value]) => [
        labels.get(id) || id,
        document.getElementById(id)?.options
          ? [...document.getElementById(id).options].find((o) => o.value === value)?.textContent ||
            value
          : value,
      ]),
  );
  const methods = el('section');
  methods.append(
    el('h4', 'Metodología y alcance'),
    el(
      'p',
      'Conversiones: metros, segundos y velocidad; porcentajes aplicados a velocidad. VAM de campo y velocidad crítica: estimaciones según su protocolo. VO₂máx: métodos independientes. VDOT: índice de rendimiento. Las referencias poblacionales no sustituyen umbrales individuales y los métodos de carga no son intercambiables.',
    ),
    el(
      'p',
      'Bibliografía, ecuaciones completas, poblaciones y limitaciones: https://viveconuve.com/performance-lab.html#lab-method',
    ),
  );
  host.append(methods);
}
