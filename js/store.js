// よく眠り、よく学べ。(Sleep Well, Learn Well.) — everything is kept in this browser's localStorage. Nothing is sent anywhere.
import { isYmd, hmToMin, validateRecord, ymdLocal } from './core.js';

// Storage keys and the export id keep the app's first name (sapere), so records and backups made before the
// renames (2026-12-23 and 2026-12-24, now “よく眠り、よく学べ。”) keep working.
/** Deep copy of plain JSON data (structuredClone needs iOS 15.4+). */
const clone = (x) => JSON.parse(JSON.stringify(x));

const KEY = {
  settings: 'sapere.settings.v1',
  records: 'sapere.sleep.v1',
  pending: 'sapere.pending.v1',
  favorites: 'sapere.favorites.v1',
  mine: 'sapere.mine.v1', // quotes added on this device (2026-12-23)
  study: 'sapere.study.v1', // today's study taps only (2026-12-24)
  hello: 'sapere.hello.v1', // the one-time “opened” notice to the family was sent (2026-12-24)
};

/*
 * Exams for the countdown (2026-12-23: Kyoto University by default, at the family's request).
 * The names and dates can be changed in Settings; changes are kept on this device only.
 */
/** At most this many countdowns (exams and important days) in Settings. */
export const MAX_COUNTDOWNS = 12;

export const DEFAULT_EXAMS = [
  {
    id: 'kyotsu',
    type: 'exam',
    en: 'Common Test for University Admissions',
    ja: '大学入学共通テスト',
    start: '2027-01-16',
    end: '2027-01-17',
    show: true,
  },
  {
    id: 'second',
    type: 'exam',
    en: 'Kyoto University · Faculty of Science (first stage)',
    ja: '京都大学 理学部（前期日程）',
    start: '2027-02-25',
    end: '2027-02-26',
    show: true,
  },
  // Plans the family already has (added 2026-12-23).
  {
    id: 'kinosaki',
    type: 'day',
    en: 'Family trip to Kinosaki Onsen (Nishimuraya Hotel Shogetsutei)',
    ja: '城崎温泉 家族旅行（西村屋ホテル招月庭）',
    start: '2027-04-03',
    end: '2027-04-04',
    show: true,
  },
  {
    id: 'birthday',
    type: 'day',
    en: 'Your birthday',
    ja: '誕生日',
    start: '2027-06-11',
    end: '2027-06-11',
    show: true,
  },
];

/*
 * Which set of default countdowns a saved setting has seen: 2 = the family trip and the birthday were added,
 * 3 = the results countdown is shown by default (it can still be turned off in Settings).
 */
export const COUNTDOWN_SET = 3;

/* Results announcement: shown by default (2026-12-23, at the family's request); can be turned off in Settings. The app never asks for the result. */
export const DEFAULT_RESULTS = {
  en: 'Kyoto University · Results posted',
  ja: '京都大学 合格発表',
  date: '2027-03-10',
  show: true,
};

export const DEFAULT_SETTINGS = {
  bedtime: '23:00',
  wakeTime: '06:30',
  restStart: '22:00',
  lang: 'ja', // display language: 'ja' (default) | 'en'
  sleepGuideHours: 8,
  countdownVisible: true,
  exams: DEFAULT_EXAMS,
  results: DEFAULT_RESULTS,
  countdownSet: COUNTDOWN_SET,
};

/*
 * Where data lives. Normally localStorage. In test mode (?now= in the URL) everything
 * goes to sessionStorage under separate keys instead, so test records can never mix
 * with real ones, and they disappear when the tab is closed.
 */
let backend = () => globalThis.localStorage;
let prefix = '';
let testMode = false;
export function useTestStorage() {
  backend = () => globalThis.sessionStorage;
  prefix = 'test:';
  testMode = true;
}
export const isTestMode = () => testMode;

function read(key, fallback) {
  try {
    const v = backend().getItem(prefix + key);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  backend().setItem(prefix + key, JSON.stringify(value));
}
const remove = (key) => backend().removeItem(prefix + key);

/* --------------------------------------------------------------- settings */

export function cleanSettings(s) {
  const d = DEFAULT_SETTINGS;
  const out = { ...d };
  if (!s || typeof s !== 'object') return clone(d);
  for (const k of ['bedtime', 'wakeTime', 'restStart']) if (hmToMin(s[k]) != null) out[k] = s[k];
  // 'en-ja' was the earlier name for the Japanese-friendly setting; it now means Japanese.
  if (s.lang === 'en') out.lang = 'en';
  else if (s.lang === 'ja' || s.lang === 'en-ja') out.lang = 'ja';
  const g = Number(s.sleepGuideHours);
  if (g >= 4 && g <= 12) out.sleepGuideHours = Math.round(g * 2) / 2;
  if (typeof s.countdownVisible === 'boolean') out.countdownVisible = s.countdownVisible;
  if (Array.isArray(s.exams)) {
    out.exams = s.exams
      .filter((e) => e && isYmd(e.start))
      .map((e) => ({
        id: String(e.id || Math.random().toString(36).slice(2)),
        type: e.type === 'day' ? 'day' : 'exam',
        en: String(e.en || 'Exam').slice(0, 80),
        ja: String(e.ja || '').slice(0, 80),
        start: e.start,
        end: isYmd(e.end) && e.end >= e.start ? e.end : e.start,
        show: e.show !== false,
      }))
      .slice(0, MAX_COUNTDOWNS);
    // Settings saved before the trip and the birthday were added get them once (never again after deleting).
    if (!(s.countdownSet >= COUNTDOWN_SET)) {
      for (const e of d.exams) {
        if (!out.exams.some((x) => x.id === e.id) && out.exams.length < MAX_COUNTDOWNS) out.exams.push(clone(e));
      }
    }
  } else out.exams = clone(d.exams);
  const r = s.results && typeof s.results === 'object' ? s.results : {};
  out.results = {
    ...clone(d.results),
    ...(typeof r.en === 'string' && r.en.trim() ? { en: r.en.trim().slice(0, 80) } : {}),
    ...(typeof r.ja === 'string' && r.ja.trim() ? { ja: r.ja.trim().slice(0, 80) } : {}),
    date: isYmd(r.date) ? r.date : d.results.date,
    // Settings saved before set 3 had it off by default: turn it on once; after that, the choice in Settings stays.
    show: s.countdownSet >= 3 && typeof r.show === 'boolean' ? r.show : true,
  };
  out.countdownSet = COUNTDOWN_SET;
  return out;
}

export const loadSettings = () => cleanSettings(read(KEY.settings, null));
export const saveSettings = (s) => write(KEY.settings, cleanSettings(s));

/* ---------------------------------------------------------------- records */

function cleanRecord(r) {
  if (!r || typeof r !== 'object') return null;
  const num = (v) => (v == null || v === '' ? null : Number(v));
  const out = {
    bedAt: num(r.bedAt),
    wakeAt: num(r.wakeAt),
    latency: r.latency ?? null,
    onsetAt: num(r.onsetAt),
    awakeMin: num(r.awakeMin),
  };
  return validateRecord(out).length ? null : out;
}

/** { 'YYYY-MM-DD' (the morning you woke up): record } */
export function loadRecords() {
  const raw = read(KEY.records, {});
  const out = {};
  for (const [date, r] of Object.entries(raw || {})) {
    const c = isYmd(date) && cleanRecord(r);
    if (c) out[date] = c;
  }
  return out;
}

export const saveRecords = (records) => write(KEY.records, records);

/** Save a record under the date of its wake time; returns that date. */
export function putRecord(records, record, previousDate) {
  const date = ymdLocal(record.wakeAt);
  if (previousDate && previousDate !== date) delete records[previousDate];
  records[date] = record;
  saveRecords(records);
  return date;
}

export function deleteRecord(records, date) {
  delete records[date];
  saveRecords(records);
}

/* ------------------------------------------------------ pending good night */

export const loadPending = () => {
  const p = read(KEY.pending, null);
  return p && Number.isFinite(p.bedAt) ? p : null;
};
export const savePending = (p) => (p ? write(KEY.pending, p) : remove(KEY.pending));

/* ---------------------------------------------------- study support (today) */

/** { date, acts }: today's taps only, replaced each day. Not a record, so it is not part of backups. */
export const loadStudy = () => read(KEY.study, null);
export const saveStudy = (date, acts, order = acts, gold = false) => write(KEY.study, { date, acts, order, gold });

/* -------------------------------------------------------------- favorites */

export const loadFavorites = () => {
  const f = read(KEY.favorites, []);
  return Array.isArray(f) ? f.filter((x) => typeof x === 'string') : [];
};
export const saveFavorites = (f) => write(KEY.favorites, [...new Set(f)]);

/* ------------------------------------------------------- your own quotes */

/** At most this many of your own quotes, and the longest text kept for each field. */
export const MAX_MINE = 300;
const MINE_LEN = { text: 600, author: 80, source: 120, memo: 600 };

/** A clean copy of one of your own quotes, or null if it has no words. */
export function cleanMine(q) {
  if (!q || typeof q !== 'object') return null;
  const out = {};
  for (const [k, n] of Object.entries(MINE_LEN)) out[k] = typeof q[k] === 'string' ? q[k].trim().slice(0, n) : '';
  if (!out.text) return null;
  out.id = typeof q.id === 'string' && /^m[\w-]{1,40}$/.test(q.id) ? q.id : newMineId();
  out.added = isYmd(q.added) ? q.added : ymdLocal(Date.now());
  return out;
}
export const newMineId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const loadMine = () => {
  const m = read(KEY.mine, []);
  return Array.isArray(m) ? m.map(cleanMine).filter(Boolean).slice(0, MAX_MINE) : [];
};
export const saveMine = (m) => write(KEY.mine, m.map(cleanMine).filter(Boolean).slice(0, MAX_MINE));

/** Add or replace (same id) one quote. Returns the new list; throws 'mine-full' at the limit. */
export function putMine(list, q) {
  const c = cleanMine(q);
  if (!c) throw new Error('mine-empty');
  const i = list.findIndex((x) => x.id === c.id);
  if (i < 0 && list.length >= MAX_MINE) throw new Error('mine-full');
  const next = i < 0 ? [...list, c] : list.map((x, j) => (j === i ? c : x));
  saveMine(next);
  return next;
}
export function deleteMine(list, id) {
  const next = list.filter((x) => x.id !== id);
  saveMine(next);
  return next;
}

/* ---------------------------------------------------------- export/import */

export function exportAll() {
  return {
    app: 'sapere-aude',
    format: 1,
    testData: testMode,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    records: loadRecords(),
    pending: loadPending(),
    favorites: loadFavorites(),
    mine: loadMine(),
  };
}

/**
 * Merge an exported file into this device. Records from the file replace records
 * for the same morning; other records stay. Returns counts, or throws on a bad file.
 */
export function importAll(data) {
  if (!data || data.app !== 'sapere-aude' || data.format !== 1) throw new Error('not-sapere-file');
  if (data.testData && !testMode) throw new Error('test-file'); // never let test data into real records
  const records = loadRecords();
  let added = 0, skipped = 0;
  for (const [date, r] of Object.entries(data.records || {})) {
    const c = isYmd(date) && cleanRecord(r);
    if (c && ymdLocal(c.wakeAt) === date) {
      records[date] = c;
      added++;
    } else skipped++;
  }
  saveRecords(records);
  if (data.settings) saveSettings(data.settings);
  if (Array.isArray(data.favorites)) saveFavorites([...loadFavorites(), ...data.favorites]);
  if (Array.isArray(data.mine)) {
    // Same id: the file's version wins; quotes only on this device stay.
    const fromFile = data.mine.map(cleanMine).filter(Boolean);
    const ids = new Set(fromFile.map((q) => q.id));
    saveMine([...loadMine().filter((q) => !ids.has(q.id)), ...fromFile]);
  }
  return { added, skipped };
}

/* The one-time notice after adding the app to the home screen. Not part of backups: it belongs to this device. */
export const helloDone = () => read(KEY.hello, false) === true;
export const finishHello = () => write(KEY.hello, true);

export function deleteAllRecords() {
  remove(KEY.records);
  remove(KEY.pending);
}

export function deleteEverything() {
  for (const k of Object.values(KEY)) if (k !== KEY.hello) remove(k); // keep “already told”, or the notice would go out twice
}
