// よく学び、よく眠れ。(Learn Well, Sleep Well.) — small static SVG charts. Colors come from CSS classes in style.css.
import { addDays, clockMin, hmToMin, sleepSummary, dayNumber } from './core.js';

const W = 340;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEK_JA = ['日', '月', '火', '水', '木', '金', '土'];
/** Display language of chart labels ('ja' | 'en'); set by the app before drawing. */
let lang = 'ja';
export function setChartLang(l) { lang = l === 'en' ? 'en' : 'ja'; }
const tx = (en, ja) => (lang === 'en' ? en : ja);

function datesEnding(end, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) out.push(addDays(end, -i));
  return out;
}

function xLabels(dates, x0, step, y) {
  const days = dates.length;
  return dates
    .map((d, i) => {
      const dn = Number(d.slice(8));
      const wd = new Date(dayNumber(d) * 86400000).getUTCDay();
      if (days <= 7) {
        return `<text class="ax" x="${x0 + step * (i + 0.5)}" y="${y}" text-anchor="middle">${dn}</text>` +
          `<text class="ax ax-sub" x="${x0 + step * (i + 0.5)}" y="${y + 12}" text-anchor="middle">${(lang === 'en' ? WEEK : WEEK_JA)[wd]}</text>`;
      }
      if (i % 5 === (days - 1) % 5) return `<text class="ax" x="${x0 + step * (i + 0.5)}" y="${y}" text-anchor="middle">${Number(d.slice(5, 7))}/${dn}</text>`;
      return '';
    })
    .join('');
}

/** Hit areas: a full-height transparent column per day, bigger than the mark. */
function hits(dates, x0, step, top, h) {
  return dates
    .map((d, i) => `<rect class="hit" data-date="${d}" x="${x0 + step * i}" y="${top}" width="${step}" height="${h}" tabindex="0" role="button" aria-label="${d}"/>`)
    .join('');
}

/**
 * Bedtime → wake-up, one vertical bar per morning, on a clock axis (evening at the top).
 * Shows when sleep happened, and how bedtimes and wake times drift over the period.
 */
export function windowChart(records, end, days, settings) {
  const dates = datesEnding(end, days);
  // Position on the axis: minutes after 18:00, so a night does not wrap around.
  const v = (clock) => (clock - 18 * 60 + 1440) % 1440;
  let lo = v(21 * 60), hi = v(8 * 60);
  const bedT = hmToMin(settings.bedtime), wakeT = hmToMin(settings.wakeTime);
  if (bedT != null) lo = Math.min(lo, v(bedT) - 30);
  if (wakeT != null) hi = Math.max(hi, v(wakeT) + 30);
  for (const d of dates) {
    const r = records[d];
    if (!r) continue;
    if (Number.isFinite(r.bedAt)) lo = Math.min(lo, v(clockMin(r.bedAt)));
    hi = Math.max(hi, v(clockMin(r.wakeAt)));
  }
  lo = Math.max(0, Math.floor(lo / 60) * 60);
  hi = Math.min(1440, Math.ceil(hi / 60) * 60);

  const H = 230, top = 10, bottom = days <= 7 ? 34 : 24, left = 44, right = 8;
  const ph = H - top - bottom, pw = W - left - right;
  const y = (val) => top + ((val - lo) / (hi - lo)) * ph;
  const step = pw / days;
  const bw = Math.max(3, Math.min(16, step * 0.56));

  let g = '';
  for (let t = lo; t <= hi; t += 60) {
    const clock = (t + 18 * 60) % 1440;
    const major = (clock / 60) % 2 === 0;
    if (!major) continue;
    g += `<line class="grid" x1="${left}" x2="${W - right}" y1="${y(t)}" y2="${y(t)}"/>`;
    g += `<text class="ax" x="${left - 6}" y="${y(t) + 3.5}" text-anchor="end">${String(clock / 60).padStart(2, '0')}:00</text>`;
  }
  if (bedT != null) g += `<line class="guide" x1="${left}" x2="${W - right}" y1="${y(v(bedT))}" y2="${y(v(bedT))}"/><text class="guide-label small" x="${W - right}" y="${y(v(bedT)) - 4}" text-anchor="end">${tx('planned bedtime', '就寝予定')}</text>`;
  if (wakeT != null) g += `<line class="guide" x1="${left}" x2="${W - right}" y1="${y(v(wakeT))}" y2="${y(v(wakeT))}"/><text class="guide-label small" x="${W - right}" y="${y(v(wakeT)) + 12}" text-anchor="end">${tx('planned wake-up', '起床予定')}</text>`;

  let marks = '';
  dates.forEach((d, i) => {
    const cx = left + step * (i + 0.5);
    const r = records[d];
    if (!r) {
      marks += `<circle class="none" cx="${cx}" cy="${top + ph + 1}" r="1.6"/>`;
      return;
    }
    const w = clockMin(r.wakeAt);
    if (Number.isFinite(r.bedAt)) {
      const y1 = y(v(clockMin(r.bedAt))), y2 = y(v(w));
      marks += `<rect class="bar" x="${cx - bw / 2}" y="${y1}" width="${bw}" height="${Math.max(2, y2 - y1)}" rx="${Math.min(4, bw / 2)}"/>`;
    } else {
      marks += `<circle class="dot" cx="${cx}" cy="${y(v(w))}" r="${Math.min(4, bw / 2 + 1)}"/>`;
    }
  });

  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${tx('Bedtimes and wake-up times', '就床・起床時刻')}">${g}${marks}${xLabels(dates, left, step, top + ph + 14)}${hits(dates, left, step, top, ph)}</svg>`;
}

/**
 * Estimated sleep per morning (2026-12-23): the estimate is the main bar — solid up to its lower end,
 * paler for the uncertain part. Nights without an estimate show only an outline of the time in bed.
 * The guide is a gold line with a label. Missing days are a small dot, never a zero bar.
 */
export function durationChart(records, end, days, guideHours) {
  const dates = datesEnding(end, days);
  let maxH = Math.max(10, guideHours + 2);
  for (const d of dates) {
    const s = sleepSummary(records[d]);
    if (s.inBed != null) maxH = Math.max(maxH, Math.ceil(s.inBed / 60));
  }
  maxH = Math.min(20, maxH + (maxH % 2));
  const H = 200, top = 16, bottom = days <= 7 ? 34 : 24, left = 30, right = 8;
  const ph = H - top - bottom, pw = W - left - right;
  const y = (min) => top + ph - (min / (maxH * 60)) * ph;
  const step = pw / days;
  const bw = Math.max(4, Math.min(22, step * 0.62));

  let g = '';
  for (let h = 0; h <= maxH; h += 2) {
    g += `<line class="grid${h === 0 ? ' base' : ''}" x1="${left}" x2="${W - right}" y1="${y(h * 60)}" y2="${y(h * 60)}"/>`;
    g += `<text class="ax" x="${left - 6}" y="${y(h * 60) + 3.5}" text-anchor="end">${h}</text>`;
  }
  const gy = y(guideHours * 60);
  let marks = '';
  dates.forEach((d, i) => {
    const cx = left + step * (i + 0.5);
    const s = sleepSummary(records[d]);
    if (s.inBed == null) {
      marks += `<circle class="none" cx="${cx}" cy="${y(0) - 4}" r="1.6"/>`;
      return;
    }
    const x = cx - bw / 2, rx = Math.min(4, bw / 2);
    if (!s.est) {
      marks += `<path class="bar-outline" d="${roundedTop(x + 0.75, y(s.inBed), bw - 1.5, y(0) - y(s.inBed), rx)}"/>`;
      return;
    }
    const [lo, hi] = s.est;
    marks += `<path class="${lo == null ? 'bar-fade' : 'bar-unsure'}" d="${roundedTop(x, y(hi), bw, y(0) - y(hi), rx)}"/>`;
    if (lo != null) marks += `<path class="bar-est" d="${roundedTop(x, y(lo), bw, y(0) - y(lo), rx)}"/>`;
  });
  const gl = `<line class="guide strong" x1="${left}" x2="${W - right}" y1="${gy}" y2="${gy}"/>` +
    `<text class="guide-label" x="${W - right}" y="${gy - 5}" text-anchor="end">${tx(`guide ${guideHours} h`, `目安 ${guideHours}時間`)}</text>`;
  const unit = `<text class="ax" x="${left - 6}" y="${top - 6}" text-anchor="end">${tx('h', '時間')}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${tx('Estimated sleep each night against the guide', '毎晩の推定睡眠時間と目安')}">${g}${marks}${gl}${unit}${xLabels(dates, left, step, top + ph + 14)}${hits(dates, left, step, top, ph)}</svg>`;
}

/** A bar with rounded top corners, square at the baseline. */
function roundedTop(x, y, w, h, r) {
  r = Math.min(r, h / 2, w / 2);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}

export { esc };

/**
 * Wake-up time each morning against the target wake time (dashed line).
 * Weekend mornings (Sat–Sun) are drawn as open circles so the two can be told apart without colour.
 */
export function wakeChart(records, end, days, settings) {
  const dates = datesEnding(end, days);
  const v = (clock) => (clock - 12 * 60 + 1440) % 1440; // minutes after noon: mornings never wrap
  const target = hmToMin(settings.wakeTime);
  const vals = dates.map((d) => (records[d] && Number.isFinite(records[d].wakeAt) ? v(clockMin(records[d].wakeAt)) : null));
  const known = vals.filter((x) => x != null);
  let lo = Math.min(...known, target != null ? v(target) : Infinity) - 30;
  let hi = Math.max(...known, target != null ? v(target) : -Infinity) + 30;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = v(5 * 60); hi = v(9 * 60); }
  lo = Math.floor(lo / 60) * 60; hi = Math.max(lo + 120, Math.ceil(hi / 60) * 60);
  const H = 170, top = 10, bottom = days <= 7 ? 34 : 24, left = 44, right = 8;
  const ph = H - top - bottom, pw = W - left - right;
  const y = (val) => top + ((val - lo) / (hi - lo)) * ph;
  const step = pw / days;
  let g = '';
  const every = hi - lo > 360 ? 120 : 60;
  for (let t = lo; t <= hi; t += every) {
    const clock = (t + 12 * 60) % 1440;
    g += `<line class="grid" x1="${left}" x2="${W - right}" y1="${y(t)}" y2="${y(t)}"/>`;
    g += `<text class="ax" x="${left - 6}" y="${y(t) + 3.5}" text-anchor="end">${String(Math.floor(clock / 60)).padStart(2, '0')}:00</text>`;
  }
  if (target != null) g += `<line class="guide" x1="${left}" x2="${W - right}" y1="${y(v(target))}" y2="${y(v(target))}"/>`;
  let marks = '';
  dates.forEach((d, i) => {
    const cx = left + step * (i + 0.5);
    if (vals[i] == null) { marks += `<circle class="none" cx="${cx}" cy="${top + ph + 1}" r="1.6"/>`; return; }
    const wkend = [0, 6].includes(new Date(dayNumber(d) * 86400000).getUTCDay());
    marks += `<circle class="${wkend ? 'dot-open' : 'dot-fill'}" cx="${cx}" cy="${y(vals[i])}" r="${days <= 7 ? 4.5 : 3.5}"/>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${tx('Wake-up times against the target', '目標と実際の起床時刻')}">${g}${marks}${xLabels(dates, left, step, top + ph + 14)}${hits(dates, left, step, top, ph)}</svg>`;
}
