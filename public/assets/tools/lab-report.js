import { $, el, fmt } from './lab-view.js';
import { clock } from './lab-core.js';
export const controls = () =>
  [...document.querySelectorAll('#lab input[id], #lab textarea[id], #lab select[id]')].filter(
    (n) =>
      !['range', 'file', 'checkbox'].includes(n.type) &&
      !n.id.includes('history-') &&
      n.id !== 'lab-step',
  );
export function summary(r) {
  const lines = ['ViveConUve Performance Lab', `Informe generado: ${r.date}`, r.notice];
  if (r.reference)
    lines.push(
      `Referencia original (${r.reference.protocol}): ${fmt(r.reference.v)} km/h; ${clock(3600 / r.reference.v)}/km.`,
    );
  if (r.working)
    lines.push(`Referencia de trabajo: ${fmt(r.working)} km/h; ${clock(3600 / r.working)}/km.`);
  if (r.vdot) lines.push(`VDOT: ${fmt(r.vdot.value)} (índice de rendimiento; no VO₂máx medido).`);
  if (r.trimp) lines.push(`TRIMP Banister: ${fmt(r.trimp.value)} UA (${r.trimp.model}).`);
  if (r.hyrox)
    lines.push(
      `Escenario HYROX ${r.hyrox.category}: ${clock(r.hyrox.total)}; carrera ${clock(r.hyrox.running)}, estaciones ${clock(r.hyrox.stations)}, Roxzone ${clock(r.hyrox.roxzone)}.`,
    );
  if (r.load) lines.push(`Carga ${r.load.method}: ${fmt(r.load.value)} UA.`);
  for (const result of r.vo2 || [])
    lines.push(`VO₂máx estimado (${result.model}): ${fmt(result.value)} ${result.units}.`);
  if (r.outputs) {
    lines.push('Resultados disponibles al generar el informe:');
    for (const [module, text] of Object.entries(r.outputs)) lines.push(`${module}:\n${text}`);
  }
  if (r.critical)
    lines.push(
      `Velocidad crítica estimada: ${fmt(r.critical.cs * 3.6)} km/h; D′: ${fmt(r.critical.dp)} m; R² ${fmt(r.critical.r2, 4)}.`,
    );
  if (r.session)
    lines.push(
      `Sesión: ${clock(r.session.duration)}, ${r.session.distance === null ? 'distancia no calculable en todos los bloques' : fmt(r.session.distance / 1000) + ' km'}, recuperación pasiva ${clock(r.session.rest)}.`,
    );
  lines.push('Entradas declaradas (no certificadas como mediciones):');
  const labels = new Map(
    controls().map((n) => [n.id, n.closest('label')?.childNodes[0]?.textContent?.trim() || n.id]),
  );
  for (const [id, value] of Object.entries(r.fields))
    lines.push(`${labels.get(id) || id}: ${value}`);
  lines.push(
    'Métodos: https://viveconuve.com/performance-lab.html#lab-method',
    'Para analizar con un asistente: distingue datos declarados, conversiones y estimaciones; respeta el protocolo; indica información ausente y no emitas diagnósticos ni inventes umbrales.',
  );
  return lines.join('\n');
}

export function shareCard(state) {
  if ($('card-results').checked && !state.working) {
    $('storage-status').textContent =
      'Establece una referencia de trabajo para incluirla voluntariamente.';
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d');
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = '#990F19';
  c.fillRect(0, 0, 28, 1350);
  c.font = 'bold 72px sans-serif';
  c.fillText('ViveConUve', 90, 250);
  c.fillStyle = '#193b32';
  c.font = 'bold 62px sans-serif';
  c.fillText('Performance Lab', 90, 360);
  c.font = '38px sans-serif';
  c.fillText('Del test a la pista.', 90, 520);
  c.fillText('Ritmos con contexto.', 90, 580);
  if ($('card-results').checked) {
    c.font = 'bold 54px sans-serif';
    c.fillText(`${fmt(state.working)} km/h`, 90, 760);
    c.fillText(`${clock(3600 / state.working)} /km`, 90, 850);
    c.font = '28px sans-serif';
    c.fillText('Referencia de trabajo declarada · uso deportivo', 90, 950);
  }
  c.font = '30px sans-serif';
  c.fillText('viveconuve.com/performance-lab.html', 90, 1160);
  canvas.toBlob((blob) => {
    if (blob) {
      const url = URL.createObjectURL(blob),
        a = el('a');
      a.href = url;
      a.download = 'viveconuve-performance-lab.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      $('storage-status').textContent = $('card-results').checked
        ? 'Tarjeta descargada con la referencia que has decidido incluir.'
        : 'Tarjeta descargada sin valores deportivos ni datos personales.';
    }
  });
}
