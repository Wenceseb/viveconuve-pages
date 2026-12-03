import { numericField, loadHistory, recoveryComparable } from './lab-history-model.js';
import { $, el, fmt, table, bars } from './lab-view.js';
export function historyDetails(host, records, a, b) {
  const evol = el('details');
  evol.append(
    el('summary', 'Evolución por indicador: VO₂máx, umbrales, FC, recuperación y rendimiento'),
  );
  const spec = [
    ['VO₂máx medido declarado', 'vo2', 'ml/kg/min'],
    ['VT1', 'vt1', 'km/h'],
    ['VT2', 'vt2', 'km/h'],
    ['LT1', 'lt1', 'km/h'],
    ['LT2', 'lt2', 'km/h'],
    ['MLSS', 'mlss', 'km/h'],
    ['FC máxima medida', 'hr-max', 'lpm'],
    ['FC de reposo', 'hr-rest', 'lpm'],
    ['FC pico del test', 'test-peak', 'lpm'],
    ['FC media de sesión', 'hr-average', 'lpm'],
  ];
  function trend(name, unit, get) {
    const rows = records
      .map((r) => [r.fields['lab-date'] || r.date.slice(0, 10), get(r)])
      .filter((r) => Number.isFinite(r[1]))
      .sort((x, y) => x[0].localeCompare(y[0]));
    if (rows.length) {
      const d = el('details');
      d.append(el('summary', name));
      bars(
        d,
        `${name} (${unit}); compara protocolos equivalentes`,
        rows.map(([date, n]) => [date, n, `${fmt(n)} ${unit}`]),
      );
      evol.append(d);
    }
  }
  spec.forEach(([name, id, unit]) => trend(name, unit, (r) => numericField(r, id)));
  for (const model of ['Uth et al. 2004', 'Cooper 1968; ecuación contrastada en análisis 2021'])
    trend(
      `VO₂máx estimado · ${model}`,
      'ml/kg/min',
      (r) => r.vo2?.find((v) => v.model === model)?.value,
    );
  for (const t of [30, 60, 90, 120, 180])
    trend(`HRR${t}`, 'lpm', (r) => {
      const end = numericField(r, 'hr-end'),
        hr = numericField(r, `recovery-${t}`);
      return end !== null && hr !== null ? end - hr : null;
    });
  trend('Ritmo VT2', 's/km', (r) => {
    const v = numericField(r, 'vt2');
    return v > 0 ? 3600 / v : null;
  });
  trend('VDOT · índice', 'VDOT', (r) => r.vdot?.value);
  trend('Tiempo HYROX proyectado', 's', (r) => r.hyrox?.total);
  trend('Velocidad crítica', 'km/h', (r) => (r.critical?.cs ? r.critical.cs * 3.6 : null));
  const compRows = spec
    .map(([name, id, unit]) => {
      const x = numericField(a, id),
        y = numericField(b, id);
      return x !== null && y !== null
        ? [
            `${name} (${unit})`,
            fmt(x),
            fmt(y),
            fmt(y - x),
            x ? `${fmt((y / x - 1) * 100)} %` : 'No aplicable',
          ]
        : null;
    })
    .filter(Boolean);
  if (compRows.length)
    table(
      evol.appendChild(el('div')),
      'Datos declarados B − A; verifica método y fecha',
      ['Indicador', 'A', 'B', 'Cambio', 'Cambio %'],
      compRows,
    );
  host.append(evol);
  const recovery = el('details');
  recovery.append(el('summary', 'Comparar la recuperación de A y B'));
  if (recoveryComparable(a, b)) {
    const endA = numericField(a, 'hr-end'),
      endB = numericField(b, 'hr-end');
    const rows = [30, 60, 90, 120, 180]
      .map((t) => {
        const x = numericField(a, `recovery-${t}`),
          y = numericField(b, `recovery-${t}`);
        return endA !== null && endB !== null && x !== null && y !== null
          ? [`${t} s`, fmt(endA - x), fmt(endB - y), fmt(endB - y - (endA - x))]
          : null;
      })
      .filter(Boolean);
    if (rows.length)
      table(
        recovery.appendChild(el('div')),
        'Descenso de FC observado (lpm); sin diagnóstico',
        ['Momento', 'HRR A', 'HRR B', 'B − A'],
        rows,
      );
    else recovery.append(el('p', 'No hay puntos temporales comunes con FC final disponible.'));
  } else
    recovery.append(
      el(
        'p',
        'La comparación requiere el mismo tipo de recuperación y la misma descripción de protocolo/postura. Revisa también esfuerzo previo, condiciones y medición.',
      ),
    );
  host.append(recovery);
  const loads = loadHistory(records),
    section = el('details');
  section.append(el('summary', 'Carga session-RPE: día, semana, mes y regularidad'));
  if (!loads.days.length)
    section.append(
      el(
        'p',
        'Para el seguimiento de carga, indica y guarda la fecha de sesión en el módulo de carga. La fecha del test no sustituye la fecha de entrenamiento.',
      ),
    );
  else {
    table(
      section.appendChild(el('div')),
      'Carga diaria registrada; ausencia no significa descanso',
      ['Fecha', 'session-RPE (UA)'],
      loads.days.map(([d, n]) => [d, fmt(n)]),
    );
    table(
      section.appendChild(el('div')),
      'Semanas desde el lunes; solo cargas conocidas',
      [
        'Semana',
        'Suma UA',
        'Días registrados',
        'Monotonía',
        'Strain',
        'Cambio frente a semana anterior',
      ],
      loads.weeks.map((w, i) => [
        w.date,
        fmt(w.total),
        `${w.observed}/7`,
        w.monotony === null ? 'No calculable' : fmt(w.monotony),
        w.strain === null ? 'No calculable' : fmt(w.strain),
        i &&
        w.observed === 7 &&
        loads.weeks[i - 1].observed === 7 &&
        Date.parse(w.date) - Date.parse(loads.weeks[i - 1].date) === 604800000
          ? `${fmt(w.total - loads.weeks[i - 1].total)} UA`
          : 'Requiere dos semanas completas consecutivas',
      ]),
    );
    bars(
      section,
      'Sumas por semana; verifica que no falten sesiones',
      loads.weeks.map((w, i) => [w.date, w.total, `${fmt(w.total)} UA`]),
    );
    table(
      section.appendChild(el('div')),
      'Carga mensual registrada',
      ['Mes', 'Suma session-RPE (UA)'],
      loads.months.map(([d, n]) => [d, fmt(n)]),
    );
    section.append(
      el(
        'p',
        'Monotonía = media / desviación estándar poblacional de las siete cargas diarias de una semana completa. Strain = carga semanal × monotonía. Solo se calculan si se han registrado los siete días; si la dispersión es cero se muestran como no calculables. Los descansos deben declararse expresamente. No predicen lesiones. Guarda cada sesión una vez; varias sesiones distintas de un día se suman.',
      ),
    );
  }
  for (const method of ['ECOs', 'Edwards', 'Banister']) {
    const values = loadHistory(records, method);
    if (!values.days.length) continue;
    const d = el('details');
    d.append(el('summary', `Carga ${method}: registro independiente`));
    table(
      d.appendChild(el('div')),
      `${method} por día; no se suma con otros métodos`,
      ['Fecha', 'Carga'],
      values.days.map(([date, value]) => [date, fmt(value)]),
    );
    table(
      d.appendChild(el('div')),
      `${method} por semana`,
      ['Semana', 'Carga', 'Días registrados'],
      values.weeks.map((w) => [w.date, fmt(w.total), String(w.observed)]),
    );
    table(
      d.appendChild(el('div')),
      `${method} por mes`,
      ['Mes', 'Carga'],
      values.months.map(([date, value]) => [date, fmt(value)]),
    );
    section.append(d);
  }
  host.append(section);
}
