// よく眠り、よく学べ。(Sleep Well, Learn Well.) — pure logic (no DOM, no storage). Tested by tests/core.test.mjs.

export const MIN = 60 * 1000;
export const DAY_MS = 24 * 60 * MIN;
const pad = (n) => String(n).padStart(2, '0');

/* ------------------------------------------------------------------ dates */

/** 'YYYY-MM-DD' for the device's local calendar date. */
export function ymdLocal(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 'YYYY-MM-DD' in Japan Standard Time (UTC+9, no daylight saving), wherever the device is. */
export function ymdJST(ms = Date.now()) {
  const d = new Date(ms + 9 * 60 * MIN);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function isYmd(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Days since 1970-01-01 for a calendar date (timezone-free). */
export function dayNumber(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function fromDayNumber(n) {
  const t = new Date(n * DAY_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export const addDays = (ymd, n) => fromDayNumber(dayNumber(ymd) + n);
export const diffDays = (from, to) => dayNumber(to) - dayNumber(from);

/** 'HH:MM' → minutes after midnight. */
export function hmToMin(hm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm || '');
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

export const minToHm = (min) => {
  const v = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
};

/** Local clock time of a timestamp, in minutes after midnight. */
export function clockMin(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

/** Local timestamp for a calendar date + 'HH:MM'. */
export function localMs(ymd, hm) {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = hmToMin(hm) ?? 0;
  return new Date(y, m - 1, d, Math.floor(t / 60), t % 60).getTime();
}

/* ------------------------------------------------------------- countdown */

/**
 * Where we are relative to an exam, by JST calendar date.
 * exam: { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }
 */
export function examStatus(exam, todayJst) {
  if (!isYmd(exam.start)) return { state: 'invalid' };
  const end = isYmd(exam.end) && diffDays(exam.start, exam.end) >= 0 ? exam.end : exam.start;
  const until = diffDays(todayJst, exam.start);
  if (until > 0) return { state: 'upcoming', days: until };
  const length = diffDays(exam.start, end) + 1;
  const into = -until; // 0 on the first day
  if (into < length) return { state: 'today', day: into + 1, of: length };
  return { state: 'done', daysSince: into - length + 1 };
}

/**
 * What the countdown card shows on a JST date.
 * - Exams (type 'exam', the default): each shown exam, until the last of them is over. Once every shown
 *   exam is finished, the exam countdown ends and none of them appear. A finished exam is shown (as
 *   finished) only beside an exam still to come within 60 days of it, so an exam set for a later year
 *   does not keep this year's finished ones on the screen.
 * - Important days (type 'day', added in Settings): shown up to and including the day, then not shown.
 * - Results: only if turned on (settings.results.show), and only up to and including
 *   the day itself. Nothing afterwards: the app never asks for, or refers to, the result.
 * Returns [{ kind: 'exam' | 'results', item, status }].
 */
/**
 * While an exam is coming, plans dated after it (results, trips, birthdays) wait until it is over.
 * Returns the last day of that exam ('YYYY-MM-DD'), or null when nothing is waiting.
 */
export function countdownWaitEnd(settings, todayJst) {
  const coming = (settings.exams || [])
    .filter((e) => e.show && e.type !== 'day')
    .map((e) => ({ e, s: examStatus(e, todayJst) }))
    .filter(({ s }) => s.state === 'upcoming' || s.state === 'today')
    .sort((a, b) => (a.e.start < b.e.start ? -1 : a.e.start > b.e.start ? 1 : 0));
  if (!coming.length) return null;
  const e = coming[0].e;
  return isYmd(e.end) && e.end >= e.start ? e.end : e.start;
}

/** The day a waiting plan (dated `date`) starts to show, or null if it is not waiting. */
export function countdownShowsFrom(settings, todayJst, date) {
  if (!isYmd(date) || date < todayJst) return null;
  let day = todayJst;
  // Exam after exam (the common test, then Kyoto): wait for each one in turn.
  for (let i = 0; i < 20; i++) {
    const end = countdownWaitEnd(settings, day);
    if (end === null || date <= end) break;
    day = addDays(end, 1);
  }
  return day === todayJst || day > date ? null : day;
}

export function countdownItems(settings, todayJst) {
  const out = [];
  // In date order, whatever the order in Settings.
  const items = (settings.exams || []).filter((e) => e.show).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const st = items.map((e) => examStatus(e, todayJst));
  const live = (x) => x.state === 'upcoming' || x.state === 'today';
  const isExam = (e) => e.type !== 'day';
  const endOf = (e) => (isYmd(e.end) && e.end >= e.start ? e.end : e.start);
  const comingExams = items.filter((e, i) => isExam(e) && live(st[i]));
  // While an exam is coming, plans dated after it (results, trips, birthdays) wait until it is over (2026-12-23).
  const nextExamEnd = countdownWaitEnd(settings, todayJst);
  const waits = (date) => nextExamEnd !== null && date > nextExamEnd;
  items.forEach((e, i) => {
    const s = st[i];
    if (s.state === 'invalid') return;
    if (!isExam(e)) {
      if (live(s) && !waits(e.start)) out.push({ kind: 'day', item: e, status: s });
      return;
    }
    if (live(s) || (s.state === 'done' && comingExams.some((c) => diffDays(endOf(e), c.start) <= 60))) {
      out.push({ kind: 'exam', item: e, status: s });
    }
  });
  const r = settings.results;
  if (r && r.show && isYmd(r.date)) {
    const s = examStatus({ start: r.date, end: r.date }, todayJst);
    if ((s.state === 'upcoming' || s.state === 'today') && !waits(r.date)) out.push({ kind: 'results', item: r, status: s });
  }
  // Results posted in its place by date too (it used to come last, below later trips and birthdays).
  const day = (x) => (x.kind === 'results' ? x.item.date : x.item.start);
  return out.sort((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0));
}

/* ------------------------------------------------------------------ modes */

function inWindow(m, from, to) {
  if (from === to) return false;
  return from < to ? m >= from && m < to : m >= from || m < to;
}

/**
 * 'night' from restStart until two hours before the usual wake time,
 * 'morning' from then until four hours after it, otherwise 'day'.
 */
export function modeAt(nowMin, settings) {
  const rest = hmToMin(settings.restStart) ?? 22 * 60;
  const wake = hmToMin(settings.wakeTime) ?? 6 * 60 + 30;
  const morningStart = (wake - 120 + 1440) % 1440;
  const morningEnd = (wake + 240) % 1440;
  if (inWindow(nowMin, rest, morningStart)) return 'night';
  if (inWindow(nowMin, morningStart, morningEnd)) return 'morning';
  return 'day';
}

/* ------------------------------------------------------------ daily entry */

/**
 * Where a date falls in the daily calendar.
 * day: 1-based page number while the calendar runs (null before it starts or after it ends);
 * ended: true once every dated page has been shown.
 */
export function calendarPosition(ymd, startDate, entries) {
  const n = diffDays(startDate, ymd);
  const inside = n >= 0 && n < entries.length;
  return { day: inside ? n + 1 : null, ended: n >= entries.length, lastDate: addDays(startDate, entries.length - 1) };
}

/** Which entry to show on a given (local) date. */
/**
 * Which entry Today shows. The result indexes [...entries, ...extras]:
 * entries are the daily pages, one per day from startDate; extras are additional pages
 * that are not on the calendar (listed in Quotes) and join the rotation after the last day.
 */
export function entryIndexFor(ymd, startDate, entries, extras = []) {
  const n = diffDays(startDate, ymd);
  if (n < 0) return 0; // before launch: show the first entry
  if (n < entries.length) return n;
  // After the first run, cycle through everything that is not tied to a date, extra pages included.
  const pool = entries.map((e, i) => (e.datedOnly ? -1 : i)).filter((i) => i >= 0)
    .concat(extras.map((_, i) => entries.length + i));
  return pool[(n - entries.length) % pool.length];
}

/* ------------------------------------------------------- morning photo */

/** The photograph for a date: the same all day, the next one tomorrow, round again after list.length days. */
export function photoFor(ymd, startDate, list) {
  const n = diffDays(startDate, ymd);
  return list[((n % list.length) + list.length) % list.length];
}

/* ---------------------------------------------------------- night words */

/**
 * Which night message to show (2026-12-23): one per evening, in order, from the evening of startDate,
 * repeating for ever. The evening is the local date six hours ago, so the same words stay up past midnight.
 */
export function nightIndex(nowMs, startDate, count) {
  const evening = ymdLocal(nowMs - 6 * 60 * MIN);
  const n = diffDays(startDate, evening);
  return ((n % count) + count) % count;
}

/* ------------------------------------------------------------------ sleep */

/** How long it took to fall asleep, as the person estimated it (minutes). */
/*
 * The morning question: roughly how long it took to fall asleep (a guess, never a measurement).
 * range: [min, max) minutes; max null = no upper end ("3 hours or more"), so only an upper end of
 * sleep can be estimated. Time awake later in the night is separate (awakeMin) and subtracted once.
 * '60+' ("over an hour") was the last choice until 2026-12-23. It is kept, with its own meaning, for
 * earlier records — never read as "1 to 2 hours" — but is no longer offered (legacy).
 */
export const LATENCY = {
  immediate: { range: [0, 15], en: 'Under 15 min', ja: '15分未満' },
  '15-30': { range: [15, 30], en: '15 to under 30 min', ja: '15〜30分未満' },
  '30-60': { range: [30, 60], en: '30 min to under 1 hour', ja: '30分〜1時間未満' },
  '60-120': { range: [60, 120], en: '1 to under 2 hours', ja: '1〜2時間未満' },
  '120-180': { range: [120, 180], en: '2 to under 3 hours', ja: '2〜3時間未満' },
  '180+': { range: [180, null], en: '3 hours or more', ja: '3時間以上' },
  unknown: { range: null, en: 'Not sure', ja: 'よく分からない' },
  '60+': { range: [60, null], en: 'Over an hour', ja: '1時間以上', legacy: true },
};

/** The choices offered now, in order ('60+' only shows when an earlier record already has it). */
export const latencyChoices = (current = null) =>
  Object.entries(LATENCY).filter(([k, v]) => !v.legacy || k === current);

export const MAX_SPAN_MIN = 20 * 60;

/** Problems with a record, as short keys; [] if it is usable. */
export function validateRecord(r) {
  const errs = [];
  if (!Number.isFinite(r.wakeAt)) errs.push('wake-missing');
  if (r.bedAt != null) {
    if (!Number.isFinite(r.bedAt)) errs.push('bed-invalid');
    else if (r.wakeAt <= r.bedAt) errs.push('wake-before-bed');
    else if (r.wakeAt - r.bedAt > MAX_SPAN_MIN * MIN) errs.push('too-long');
  }
  if (r.onsetAt != null && r.bedAt != null) {
    if (r.onsetAt < r.bedAt || r.onsetAt >= r.wakeAt) errs.push('onset-outside');
  }
  if (r.awakeMin != null && (!(r.awakeMin >= 0) || r.awakeMin > 600)) errs.push('awake-invalid');
  if (r.latency != null && !(r.latency in LATENCY)) errs.push('latency-invalid');
  return errs;
}

/**
 * inBed: minutes from going to bed to getting up (what the buttons measure).
 * est:   the person's own estimate of time asleep, as [low, high] minutes.
 *        low is null when the answer was open-ended ("over an hour").
 *        null when there is not enough information.
 * exact: true only when they entered the time they fell asleep themselves.
 */
export function sleepSummary(r) {
  const out = { inBed: null, est: null, exact: false };
  if (!r || !Number.isFinite(r.bedAt) || !Number.isFinite(r.wakeAt) || r.wakeAt <= r.bedAt) return out;
  out.inBed = (r.wakeAt - r.bedAt) / MIN;
  const awake = Number.isFinite(r.awakeMin) ? r.awakeMin : 0;
  if (Number.isFinite(r.onsetAt) && r.onsetAt >= r.bedAt && r.onsetAt < r.wakeAt) {
    const v = Math.max(0, (r.wakeAt - r.onsetAt) / MIN - awake);
    out.est = [v, v];
    out.exact = true;
    return out;
  }
  const lat = r.latency && LATENCY[r.latency] && LATENCY[r.latency].range;
  if (!lat) return out;
  const hi = Math.max(0, out.inBed - lat[0] - awake);
  const lo = lat[1] == null ? null : Math.max(0, out.inBed - lat[1] - awake);
  out.est = [lo, hi];
  return out;
}

/** Round to the nearest 5 minutes: these are estimates, not measurements. */
export const round5 = (m) => Math.round(m / 5) * 5;

export function fmtDuration(min) {
  if (min == null || !Number.isFinite(min)) return '—';
  const v = round5(min);
  const h = Math.floor(v / 60), m = v % 60;
  return m === 0 ? `${h} h` : `${h} h ${pad(m)} min`;
}

/** Mean of clock times that may wrap around midnight (e.g. 23:30 and 00:30 → 00:00). */
export function circularMeanMin(list) {
  if (!list.length) return null;
  let x = 0, y = 0;
  for (const m of list) {
    const a = (m / 1440) * 2 * Math.PI;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  if (Math.hypot(x, y) < 1e-9) return null;
  let a = Math.atan2(y, x);
  if (a < 0) a += 2 * Math.PI;
  return Math.round((a / (2 * Math.PI)) * 1440) % 1440;
}

/**
 * Averages over the last `days` days ending on `todayYmd` (inclusive).
 * Days without a record are skipped, never counted as zero.
 */
export function stats(records, todayYmd, days) {
  const inBed = [], bed = [], wake = [];
  for (let i = 0; i < days; i++) {
    const r = records[addDays(todayYmd, -i)];
    if (!r) continue;
    if (Number.isFinite(r.wakeAt)) wake.push(clockMin(r.wakeAt));
    const s = sleepSummary(r);
    if (s.inBed != null) {
      inBed.push(s.inBed);
      bed.push(clockMin(r.bedAt));
    }
  }
  const mean = (a) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : null);
  return {
    nights: inBed.length,
    recordedDays: wake.length,
    meanInBed: mean(inBed),
    meanBed: circularMeanMin(bed),
    meanWake: circularMeanMin(wake),
  };
}

/** Build the record for a "Good morning" press. pending = { bedAt } or null. */
export function morningRecord(pending, nowMs, existing) {
  let bedAt = null;
  if (pending && Number.isFinite(pending.bedAt)) {
    const span = nowMs - pending.bedAt;
    if (span > 0 && span <= MAX_SPAN_MIN * MIN) bedAt = pending.bedAt;
  }
  const base = existing ? { ...existing } : {};
  if (bedAt != null) base.bedAt = bedAt;
  else if (base.bedAt != null && !(base.bedAt < nowMs && nowMs - base.bedAt <= MAX_SPAN_MIN * MIN)) base.bedAt = null;
  base.wakeAt = nowMs;
  if (base.onsetAt != null && !(base.onsetAt >= (base.bedAt ?? -Infinity) && base.onsetAt < nowMs)) base.onsetAt = null;
  return { date: ymdLocal(nowMs), record: base };
}

/** A pending "Good night" that is too old to belong to the coming morning. */
export function isPendingStale(pending, nowMs) {
  return !pending || !Number.isFinite(pending.bedAt) || nowMs - pending.bedAt > MAX_SPAN_MIN * MIN || pending.bedAt - nowMs > 12 * 60 * MIN;
}

/**
 * Range of sleep for one night, in minutes: [lo, hi]. lo is null when unknown.
 * Without the person's estimate, sleep can be no longer than the time in bed, so hi = time in bed.
 */
export function sleepRange(r) {
  const s = sleepSummary(r);
  if (s.est) return s.est;
  if (s.inBed != null) return [null, s.inBed];
  return null;
}

/** Average of ranges: hi is the mean of the upper ends; lo only if every night has a lower end. */
function meanRange(ranges) {
  if (!ranges.length) return null;
  const mean = (a) => a.reduce((p, c) => p + c, 0) / a.length;
  const lo = ranges.every((x) => x[0] != null) ? mean(ranges.map((x) => x[0])) : null;
  return [lo, mean(ranges.map((x) => x[1]))];
}

/**
 * A gentle note when sleep was short, judged only against the person's own guide,
 * and only from nights with an estimate of sleep (time to fall asleep answered).
 * Without an estimate nothing is said: the app does not call a night short that it cannot estimate.
 * - 'night': even the upper end of last night's estimate is under the guide.
 *   (If the estimate spans the guide, nothing is said: it may not have been short.)
 * - 'week': otherwise, the average of the upper ends over the last 7 days is under the guide,
 *   with the number of nights it is based on. Missing nights are left out, never counted as zero.
 * Returns null, or { kind, nights, guide }.
 */
export function shortSleepNote(records, todayYmd, guideHours) {
  const guide = (Number(guideHours) || 8) * 60;
  const last = sleepSummary(records[todayYmd]).est;
  if (last && last[1] < guide) return { kind: 'night', nights: 1, guide };
  const ranges = [];
  for (let i = 0; i < 7; i++) {
    const x = sleepSummary(records[addDays(todayYmd, -i)]).est;
    if (x) ranges.push(x);
  }
  const m = meanRange(ranges);
  if (ranges.length >= 2 && m[1] < guide) return { kind: 'week', nights: ranges.length, guide };
  return null;
}

/**
 * Estimated sleep [lo, hi] against the guide (2026-12-23 sleep screen).
 * Compared after rounding to 5 minutes, as shown on screen.
 * - 'met':     the whole range reaches the guide. Sleeping longer never scores higher: it is simply 'met'.
 * - 'around':  the range spans the guide, or only an upper end is known and it reaches the guide.
 * - 'short':   even the upper end is under the guide; shortBy = [min, max] minutes to the guide (max null if unknown).
 * - 'unknown': no estimate (time to fall asleep not answered, or bedtime missing). Never treated as short.
 */
export function guideStatus(est, guideHours) {
  const g = (Number(guideHours) || 8) * 60;
  if (!est) return { state: 'unknown', guide: g };
  const hi = round5(est[1]);
  const lo = est[0] == null ? null : round5(est[0]);
  if (lo != null && lo >= g) return { state: 'met', guide: g };
  if (hi >= g) return { state: 'around', guide: g };
  return { state: 'short', guide: g, shortBy: [g - hi, lo == null ? null : g - lo] };
}

/**
 * Average estimated sleep over the last `days` days ending on todayYmd.
 * Only nights with an estimate count; nights without one, and days without a record, are left out (never zero).
 * est: [lo, hi] (lo null if any night had only an upper end), or null when no night can be estimated.
 */
export function sleepAverage(records, todayYmd, days) {
  const ranges = [];
  let recorded = 0;
  for (let i = 0; i < days; i++) {
    const r = records[addDays(todayYmd, -i)];
    if (!r) continue;
    recorded++;
    const e = sleepSummary(r).est;
    if (e) ranges.push(e);
  }
  return { days, recorded, nights: ranges.length, est: meanRange(ranges) };
}

/** 0 = Sunday … 6 = Saturday, for a 'YYYY-MM-DD' wake-up date. */
export const weekday = (ymd) => new Date(dayNumber(ymd) * DAY_MS).getUTCDay();

/** Signed difference b − a between two clock times, in minutes, in (−720, 720]. */
export function clockDiff(a, b) {
  let d = (((b - a) % 1440) + 1440) % 1440;
  if (d > 720) d -= 1440;
  return d;
}

/**
 * Weekdays (Mon–Fri) and weekends (Sat–Sun), by the wake-up date, over the last `days` days.
 * Bedtimes are averaged on the clock circle, so 23:30 and 00:30 average to 00:00.
 * Each side needs at least 2 mornings to be compared; otherwise wakeDiff is null.
 */
export function weekRhythm(records, todayYmd, days = 28) {
  const g = { weekday: { wake: [], bed: [], est: [] }, weekend: { wake: [], bed: [], est: [] } };
  for (let i = 0; i < days; i++) {
    const d = addDays(todayYmd, -i);
    const r = records[d];
    if (!r || !Number.isFinite(r.wakeAt)) continue;
    const k = [0, 6].includes(weekday(d)) ? 'weekend' : 'weekday';
    g[k].wake.push(clockMin(r.wakeAt));
    if (Number.isFinite(r.bedAt) && r.bedAt < r.wakeAt) g[k].bed.push(clockMin(r.bedAt));
    const x = sleepRange(r);
    if (x) g[k].est.push(x);
  }
  const sum = (x) => ({ mornings: x.wake.length, wake: circularMeanMin(x.wake), bed: circularMeanMin(x.bed), sleep: meanRange(x.est) });
  const weekdayS = sum(g.weekday), weekendS = sum(g.weekend);
  const ok = weekdayS.mornings >= 2 && weekendS.mornings >= 2;
  return { days, weekday: weekdayS, weekend: weekendS, wakeDiff: ok ? clockDiff(weekdayS.wake, weekendS.wake) : null };
}
