export function numericField(record, id) {
  const raw = record.fields?.[`lab-${id}`];
  if (typeof raw !== 'string' || !/^\d+(?:[.,]\d+)?$/.test(raw)) return null;
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
export function loadHistory(records, method = 'session-RPE') {
  const days = new Map();
  for (const record of records) {
    const date = record.fields?.['lab-load-date'],
      load =
        method === 'session-RPE'
          ? record.load
          : record.otherLoads?.find((r) => r.method === method);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date || '') ||
      !load ||
      load.method !== method ||
      !Number.isFinite(load.value) ||
      load.value < 0
    )
      continue;
    const parsed = Date.parse(date + 'T12:00:00Z');
    if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== date) continue;
    days.set(date, (days.get(date) || 0) + load.value);
  }
  const weeks = new Map(),
    months = new Map();
  for (const [date, value] of days) {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const week = d.toISOString().slice(0, 10);
    if (!weeks.has(week)) weeks.set(week, []);
    weeks.get(week).push(value);
    const month = date.slice(0, 7);
    months.set(month, (months.get(month) || 0) + value);
  }
  return {
    days: [...days].sort(),
    months: [...months].sort(),
    weeks: [...weeks].sort().map(([date, values]) => {
      const total = values.reduce((a, b) => a + b, 0),
        mean = total / values.length;
      const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
      const monotony = values.length === 7 && sd > 0 ? mean / sd : null;
      return {
        date,
        total,
        observed: values.length,
        monotony,
        strain: monotony === null ? null : total * monotony,
      };
    }),
  };
}
export function recoveryComparable(a, b) {
  return ['recovery-type', 'recovery-protocol'].every((id) => {
    const x = a.fields?.[`lab-${id}`]?.trim().toLowerCase(),
      y = b.fields?.[`lab-${id}`]?.trim().toLowerCase();
    return x && x === y;
  });
}
