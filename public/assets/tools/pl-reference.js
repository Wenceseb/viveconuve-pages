import * as E from './pl-engine.js';
import { population, pallares, cerezuela, scale, rangeText } from './pl-zones.js';

export const work = {
  original: null,
  adjusted: null,
  source: '',
  vo: null,
  heart: null,
  model: 'pallares',
  mode: 'speed',
  input: '',
  adjustment: '',
  adjustMode: 'speed',
  rawHeart: {},
  cardiacContext: 'manual',
};
export function timeValue(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  if (!/^\d+:[0-5]\d(?:\.\d+)?$/.test(value.trim())) return null;
  const [m, s] = value.split(':').map(Number);
  return m * 60 + s > 0 ? m * 60 + s : null;
}
export function referenceSpeed(mode, value, base = null) {
  if (typeof value === 'string') value = value.replace(',', '.');
  let v;
  if (mode === 'minsec') {
    const seconds = timeValue(value);
    v = seconds ? 3600 / seconds : null;
  } else if (mode === 'offset') {
    const n = E.num(value),
      seconds = E.pace(base);
    v = n != null && seconds && seconds + n > 0 ? 3600 / (seconds + n) : null;
  } else if (mode === 'vam')
    v = E.positive(base) && E.positive(value) ? (base * Number(value)) / 100 : null;
  else if (mode === 'pace') v = E.positive(value) ? 3600 / Number(value) : null;
  else v = E.positive(value);
  return Number.isFinite(v) && v > 0 && v <= 100 ? v : null;
}
export function setManual(mode, value) {
  work.mode = mode;
  work.input = value;
  const v = referenceSpeed(mode, value);
  work.original = v && v <= 45 ? v : null;
  work.source = 'manual';
  work.vo = null;
  return work.original;
}
export function restoreReference(state) {
  const r = state.reference;
  if (!r || !E.positive(r.original) || r.original > 45) return;
  setManual('speed', String(r.original));
  work.adjustment = r.adjustment;
  work.adjustMode = r.adjustMode;
  const test = state.tests.find((t) => t.id === r.testId && t.result.vam === r.original);
  if (test) {
    work.source = 'five';
    work.vo = test.result.vo;
  }
}
export function activeVam(state, fallback = null) {
  const original =
    work.source === 'manual'
      ? work.original
      : (work.original ??
        fallback ??
        state?.tests
          ?.slice()
          .reverse()
          .find((t) => t.result?.vam)?.result.vam);
  if (!E.positive(original)) return null;
  if (work.adjustment === '') return original;
  const n = E.num(work.adjustment);
  const v =
    work.adjustMode === 'percent'
      ? n != null
        ? original * (1 + n / 100)
        : null
      : referenceSpeed(work.adjustMode, work.adjustment);
  return v && v <= 45 ? v : null;
}
export function cardiacProfile(raw = {}, profile = {}) {
  if (profile.kind === 'lab' && E.bpm(profile.max) && raw.refkind !== 'lab')
    return { ...profile, rest: E.bpm(raw.rest) ?? profile.rest };
  const max = E.bpm(raw.refmax);
  return max
    ? {
        ...profile,
        max,
        kind: raw.refkind && raw.refkind !== 'unknown' ? raw.refkind : 'provisional',
        rest: E.bpm(raw.rest) ?? profile.rest,
      }
    : profile;
}
export function setTestWork(raw, result) {
  work.cardiacContext = 'test';
  work.heart = {
    reference: result.reference,
    state: result.state,
    rest: E.bpm(raw.rest) ?? (result.reserve != null ? result.reference - result.reserve : null),
    reserve: result.reserve,
  };
  if (!result.vam) {
    clearTestWork();
    return;
  }
  work.original = result.vam;
  work.mode = 'speed';
  work.input = String(result.vam);
  work.source = 'five';
  work.vo = result.vo;
}
export function clearTestWork() {
  if (work.source === 'five') {
    work.original = null;
    work.vo = null;
    work.input = '';
    work.source = '';
  }
}
export function heartReference(state) {
  if (work.cardiacContext === 'test' && work.heart) return { ...work.heart };
  const p = cardiacProfile(work.rawHeart, state?.profile || {});
  const ranks = { lab: 3, historical: 2, provisional: 1, unknown: 0 };
  const candidates = [
    { reference: E.bpm(p.max), state: p.kind, rest: E.bpm(p.rest) },
    work.heart,
    ...(state?.tests || [])
      .slice()
      .reverse()
      .map((t) => ({
        reference: t.result.reference,
        state: t.result.state,
        rest: E.bpm(t.raw.rest),
      })),
  ].filter((x) => x?.reference && ranks[x.state]);
  candidates.sort((a, b) => ranks[b.state] - ranks[a.state]);
  const selected = candidates[0] || { reference: null, state: 'unknown', rest: null };
  const rest = E.bpm(work.rawHeart.rest) ?? E.bpm(p.rest) ?? selected.rest;
  return {
    ...selected,
    rest,
    reserve:
      selected.reference && rest && rest < selected.reference ? selected.reference - rest : null,
  };
}
const thresholdData = {
  VT1: {
    hr: [77, 81],
    res: [68, 74],
    borg: '10–12',
    meaning: 'Primer umbral ventilatorio, referencia de la transición desde intensidades bajas.',
    use: 'Orientación poblacional para situar el trabajo de base; confirmar individualmente.',
  },
  MLSS: {
    hr: [85, 87],
    res: [79, 83],
    borg: '12–13',
    meaning:
      'Máximo estado estable de lactato; su identificación requiere un protocolo específico.',
    use: 'Referencia de resistencia sostenida. No equivale a VT2 ni garantiza una duración tolerable.',
  },
  VT2: {
    hr: [91, 93],
    res: [81, 98],
    borg: '15–16',
    meaning: 'Segundo umbral ventilatorio, asociado a una intensidad ventilatoria elevada.',
    use: 'Orientación para trabajo intenso; no se prescribe una sesión solo con este valor.',
  },
};
export function populationEstimates(vam, heart = {}) {
  return Object.entries(population).map(([id, [lo, hi]]) => {
    const data = thresholdData[id],
      range = { min: lo, max: hi };
    const speed = scale(range, vam),
      hr = scale({ min: data.hr[0], max: data.hr[1] }, heart.reference);
    const reserve = scale({ min: data.res[0], max: data.res[1] }, heart.reserve, heart.rest);
    return {
      id,
      lo,
      hi,
      speed,
      central: vam ? (vam * (lo + hi)) / 200 : null,
      hr,
      reserve,
      ...data,
      heartRange: hr,
      reserveRange: reserve,
    };
  });
}
export function prescriptionRows(model, vam, heart = {}) {
  const list = model === 'pallares' ? pallares : cerezuela;
  const n = (v) => v.toLocaleString('es-ES', { maximumFractionDigits: 2 });
  return list.map((z) => [
    z.id,
    rangeText(z.v) + ' %',
    rangeText(scale(z.v, vam), n),
    rangeText(scale(z.v, vam), (v) => E.clock(E.pace(v)), true),
    rangeText(z.hr),
    rangeText(scale(z.hr, heart.reference), n),
    rangeText(z.res),
    rangeText(scale(z.res, heart.reserve, heart.rest), n),
    z.rpe || 'No publicado',
    z.label,
    z.method || 'Según protocolo y zona',
    z.lactate || '—',
  ]);
}
