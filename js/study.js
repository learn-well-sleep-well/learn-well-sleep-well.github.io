// よく学び、よく眠れ。(Learn Well, Sleep Well.) — study support for a limited time: which day shows what.
// Pure logic (no DOM, no storage). All dates and times are Japan time. Tested by tests/study.test.mjs.
import { MIN, hmToMin, isYmd, minToHm, weekday, ymdJST } from './core.js';

/** Clock time in Japan, in minutes after midnight, wherever the device is. */
export function jstMin(ms) {
  const d = new Date(ms + 9 * 60 * MIN);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** A weekday in the school period: school comes first, so no time to leave by is suggested. */
export function isSchoolDay(data, ymd) {
  const s = data.schoolDays;
  const w = weekday(ymd);
  return ymd >= s.from && ymd <= s.to && w >= 1 && w <= 5 && !s.holidays.includes(ymd);
}

/**
 * What the study card shows at this moment, or null when there is no card
 * (outside the period, or on the days of the Common Test).
 *   room: 'open' (open/close known) | 'closed' | 'unknown' (no hours registered: never guessed)
 *   target: 'HH:MM' to leave by, or null
 *   canGo: whether “Off to the Study Room!” is offered
 */
export function studyDay(data, ms) {
  if (!data) return null;
  const ymd = ymdJST(ms);
  if (ymd < data.start || ymd > data.end || data.examDays.includes(ymd)) return null;
  const now = jstMin(ms);
  const hours = data.rooms[ymd];
  const room = hours === 'closed' ? 'closed' : Array.isArray(hours) ? 'open' : 'unknown';
  const [open, close] = room === 'open' ? hours : [null, null];
  const school = isSchoolDay(data, ymd);
  const target = room === 'open' && !school ? minToHm(hmToMin(open) - data.leadMinutes) : null;
  const courses = data.courses.filter((c) => c.dates.includes(ymd))
    .map((c) => ({ ...c, no: c.dates.indexOf(ymd) + 1, of: c.dates.length }));
  return {
    ymd, room, open, close, school, target, courses,
    beforeTarget: target != null && now <= hmToMin(target),
    canGo: room === 'unknown' || (room === 'open' && now < hmToMin(close)),
  };
}

export const ACTS = ['go', 'course', 'study'];

/** Today's taps only: { date, acts }. Anything from another day is dropped, so no history builds up. */
export function todaysActs(saved, ymd) {
  if (!saved || !isYmd(saved.date) || saved.date !== ymd || !Array.isArray(saved.acts)) return [];
  return ACTS.filter((a) => saved.acts.includes(a));
}

/** Today's taps without one tapped by mistake; the next remaining tap becomes the day's first. */
export function undoAct(saved, ymd, act) {
  const acts = todaysActs(saved, ymd).filter((a) => a !== act);
  const order = (acts.length && Array.isArray(saved.order) ? saved.order : []).filter((a) => acts.includes(a));
  return { acts, order: order.length === acts.length ? order : acts, gold: act !== 'go' && acts.includes('go') && saved.gold === true };
}

/** 'gold' for leaving by the goal: only one line of text differs. The celebration itself is the same, before or after the goal. */
export const cheerKind = (day, act) => (act === 'go' && day.beforeTarget ? 'gold' : 'star');
