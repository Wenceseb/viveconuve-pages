export const $ = (id) => document.getElementById(`lab-${id}`);
export const fmt = (n, digits = 2) =>
  Number.isFinite(n) ? n.toLocaleString('es-ES', { maximumFractionDigits: digits }) : '—';
export function el(tag, text = '', cls = '') {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
export function table(target, caption, headings, rows) {
  const wrap = el('div', '', 'lab-table'),
    t = el('table');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', caption);
  t.append(el('caption', caption));
  const h = el('thead'),
    tr = el('tr');
  headings.forEach((v) => {
    const th = el('th', v);
    th.scope = 'col';
    tr.append(th);
  });
  h.append(tr);
  t.append(h);
  const body = el('tbody');
  rows.forEach((row) => {
    const r = el('tr');
    row.forEach((v, i) => {
      const cell = el(i ? 'td' : 'th', String(v));
      if (!i) cell.scope = 'row';
      r.append(cell);
    });
    body.append(r);
  });
  t.append(body);
  wrap.append(t);
  target.replaceChildren(wrap);
}
export function metrics(target, rows) {
  const dl = el('dl', '', 'lab-metrics');
  rows.forEach(([name, value]) => {
    const d = el('div');
    d.append(el('dt', name), el('dd', value));
    dl.append(d);
  });
  target.replaceChildren(dl);
}
export function bars(target, caption, rows) {
  const figure = el('figure', '', 'lab-chart');
  figure.append(el('figcaption', caption));
  const max = Math.max(...rows.map((r) => Math.abs(r[1])), 1);
  const detail = el('p', 'Selecciona una barra para consultar su valor.');
  detail.setAttribute('role', 'status');
  rows.forEach(([name, n, label]) => {
    const row = el('div', '', 'lab-bar-row'),
      bar = el('span', '', 'lab-bar');
    bar.style.width = `${Math.max(1, (Math.abs(n) / max) * 100)}%`;
    bar.title = `${name}: ${label}`;
    row.append(el('span', name), bar, el('strong', label));
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.setAttribute('aria-label', `${name}: ${label}`);
    row.setAttribute('aria-pressed', 'false');
    const select = () => {
      figure
        .querySelectorAll('[aria-pressed]')
        .forEach((n) => n.setAttribute('aria-pressed', 'false'));
      row.setAttribute('aria-pressed', 'true');
      detail.textContent = `${name}: ${label}. ${fmt((Math.abs(n) / max) * 100)} % de la magnitud máxima del gráfico; esto no es una clasificación fisiológica.`;
    };
    row.addEventListener('click', select);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select();
      }
    });
    figure.append(row);
  });
  figure.append(detail);
  target.append(figure);
}
export function guarded(target, fn) {
  try {
    fn();
  } catch (e) {
    target.textContent = e.message;
  }
}
export function download(name, data, mime) {
  const url = URL.createObjectURL(new Blob([data], { type: mime })),
    a = el('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
