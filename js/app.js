// よく眠り、よく学べ。(Sleep Well, Learn Well.) — user interface.
import * as C from './core.js';
import * as S from './store.js';
import * as St from './study.js';
import * as R from './cheer.js';
import { windowChart, durationChart, wakeChart, setChartLang, esc } from './charts.js';

/* ------------------------------------------------------------------ clock */
// For checking the app at another time: add ?now=2027-01-16T07:00 to the URL (and &lang=en or &lang=ja if wanted).
// This is TEST MODE: data goes to separate, temporary storage (see store.js),
// so nothing recorded at a pretend time can reach the real sleep records.
const params = new URLSearchParams(location.search);
const TEST = params.has('now');
if (TEST) S.useTestStorage();
const OFFSET = (() => {
  const p = params.get('now');
  if (!p) return 0;
  const t = new Date(p).getTime();
  return Number.isFinite(t) ? t - Date.now() : 0;
})();
const now = () => Date.now() + OFFSET;

/* ------------------------------------------------------------------ state */
const state = {
  settings: S.loadSettings(),
  records: S.loadRecords(),
  pending: S.loadPending(),
  favorites: S.loadFavorites(),
  mine: S.loadMine(),
  quotes: null,
  night: null,
  study: null, // study support for a limited time (data/study.json)
  view: 'today',
  chartDays: 7,
  calMonth: C.ymdLocal(now()).slice(0, 7),
  dayViewUntil: 0, // "open the app normally" during Night Mode, for a few minutes
  morningUntil: 0, // after an early Good morning, show the morning screen for a while
  lastKey: '',
};
// Test mode only: ?now=…&lang=en opens in English (saved in the temporary test settings, never the real ones).
if (TEST && ['ja', 'en'].includes(params.get('lang'))) {
  state.settings.lang = params.get('lang');
  S.saveSettings(state.settings);
}

const PLATES = {
  sunrise: {
    src: 'images/photo-sunrise.jpg', photo: true, pos: '50% 62%',
    title: 'Sunrise from the International Space Station', titleJa: '国際宇宙ステーションから見た日の出',
    cap: 'ISS028-E-007274, 11 June 2011. Image courtesy of the Earth Science and Remote Sensing Unit, NASA Johnson Space Center.',
    ja: '国際宇宙ステーションから見た日の出（2011年6月11日、ISS028-E-007274）。',
    credit: 'Earth Science and Remote Sensing Unit, NASA JSC',
  },
  zeta: {
    src: 'images/plate-zeta.svg',
    title: 'The Riemann zeta function on the critical line', titleJa: '臨界線上のリーマン・ゼータ関数',
    cap: 'The path of ζ(½ + it) for 0 ≤ t ≤ 40, computed with mpmath. Each time the curve passes through the origin (gold ring) marks a nontrivial zero: t ≈ 14.13, 21.02, 25.01, 30.42, 32.94, 37.59.',
    ja: '臨界線上のゼータ関数 ζ(½ + it)（0 ≤ t ≤ 40）の軌跡。曲線が原点（金の円）を通るたびに、非自明な零点がある。',
  },
  lorenz: {
    src: 'images/plate-lorenz.svg',
    title: 'The Lorenz attractor', titleJa: 'ローレンツ・アトラクター',
    cap: 'σ = 10, ρ = 28, β = 8/3. Integrated with the fourth-order Runge–Kutta method (Δt = 0.005) and projected onto the x–z plane.',
    ja: 'ローレンツ・アトラクター。σ = 10, ρ = 28, β = 8/3 を4次ルンゲ＝クッタ法で解き、x–z 平面に射影した。',
  },
  benzene: {
    src: 'images/plate-benzene.svg',
    title: 'Benzene, C₆H₆', titleJa: 'ベンゼン C₆H₆',
    cap: 'A Kekulé structure, drawn to scale: a regular hexagon with 120° bond angles, C–C 139 pm and C–H 109 pm. In the real molecule all six C–C bonds are equal.',
    ja: 'ベンゼンのケクレ構造（縮尺どおり）。正六角形で結合角120°、C–C 139 pm、C–H 109 pm。実際の分子では6本のC–C結合はすべて等しい。',
  },
  mandelbrot: {
    src: 'images/plate-mandelbrot.jpg',
    title: 'The Mandelbrot set — Seahorse Valley', titleJa: 'マンデルブロ集合（タツノオトシゴの谷）',
    cap: 'Detail near c = −0.7453 + 0.1127i, width 0.012. Dark points never escape under z ↦ z² + c; the shading shows how quickly the others escape.',
    ja: 'マンデルブロ集合の「タツノオトシゴの谷」付近。暗い部分は z ↦ z² + c を繰り返しても発散しない点。',
  },
  buddhabrot: {
    src: 'images/plate-buddhabrot.jpg',
    title: 'The Buddhabrot', titleJa: 'ブッダブロ',
    cap: 'Where the orbits of z ↦ z² + c travel before they escape, sampled from 12 million random points c. The real axis runs vertically.',
    ja: 'ブッダブロ。発散する点 c について、z ↦ z² + c の軌道が通った場所の密度（1200万点をサンプル）。実軸を縦に置いている。',
  },
  earthrise: {
    src: 'images/photo-earthrise.jpg', photo: true, pos: '50% 62%', titleJa: '地球の出', credit: 'NASA',
    title: 'Earthrise',
    cap: 'Earth rising above the Moon’s horizon, photographed from Apollo 8 on 24 December 1968 (AS08-14-2383). Credit: NASA.',
    ja: 'アポロ8号から撮影した「地球の出」（1968年12月24日）。',
  },
  saturn: {
    src: 'images/photo-saturn.jpg', photo: true, pos: '50% 45%', titleJa: '土星とその影', credit: 'NASA/JPL/Space Science Institute',
    title: 'Saturn and its shadow',
    cap: 'Cassini spacecraft, 2007. Credit: NASA/JPL/Space Science Institute.',
    ja: '探査機カッシーニが撮影した土星（2007年）。',
  },
  pillars: {
    src: 'images/photo-pillars.jpg', photo: true, pos: '50% 35%',
    title: 'The Pillars of Creation', titleJa: '創造の柱',
    cap: 'Columns of gas and dust in the Eagle Nebula, about 6,500 light-years away, where new stars are forming. James Webb Space Telescope, NIRCam, 2022. A composite of six infrared filters, shown in colours assigned to them. Credit: NASA, ESA, CSA, STScI; image processing: Joseph DePasquale, Anton Koekemoer, Alyssa Pagan (STScI).',
    ja: 'わし星雲の中の、新しい星が生まれているガスと塵の柱（約6500光年先）。ジェイムズ・ウェッブ宇宙望遠鏡（NIRCam、2022年）。赤外線の6つのフィルターの画像を合成し、色を割り当てて表示している。',
    credit: 'NASA, ESA, CSA, STScI', processed: true,
  },
  'cosmic-cliffs': {
    src: 'images/photo-cosmic-cliffs.jpg', photo: true, pos: '50% 60%',
    title: 'Cosmic Cliffs in the Carina Nebula', titleJa: 'カリーナ星雲の「宇宙の断崖」',
    cap: 'The edge of a star-forming region, NGC 3324, in the Carina Nebula. James Webb Space Telescope, NIRCam, 2022. A composite of six infrared filters, shown in colours assigned to them. Credit: NASA, ESA, CSA, STScI.',
    ja: 'カリーナ星雲の星形成領域 NGC 3324 のふち。ジェイムズ・ウェッブ宇宙望遠鏡（NIRCam、2022年）。赤外線の6つのフィルターの画像を合成し、色を割り当てて表示している。',
    credit: 'NASA, ESA, CSA, STScI', processed: true,
  },
  m87: {
    src: 'images/photo-m87.jpg', photo: true, pos: '50% 50%',
    title: 'The black hole in M87', titleJa: '銀河M87の中心のブラックホール',
    cap: 'The first image of a black hole’s shadow, at the centre of the galaxy M87, 55 million light-years away. Event Horizon Telescope, 1.3 mm radio observations from 2017, released 2019. Reconstructed from interferometric data, not a photograph in the usual sense. Credit: EHT Collaboration (ESO, CC BY 4.0; cropped and resized for this app).',
    ja: '初めて撮影されたブラックホールの影（約5500万光年先の銀河M87の中心）。イベント・ホライズン・テレスコープによる2017年の電波観測（波長1.3 mm）から、計算によって再構成した画像で、ふつうの意味の写真ではない。',
    credit: 'EHT Collaboration (CC BY 4.0)', processed: true,
  },
  jupiter: {
    src: 'images/photo-jupiter.jpg', photo: true, pos: '50% 50%',
    title: 'Jupiter, seen by Cassini', titleJa: '探査機カッシーニが見た木星',
    cap: 'The most detailed true-colour portrait of Jupiter from the Cassini spacecraft, which flew past on its way to Saturn in December 2000. The Great Red Spot is at lower right. A mosaic of 27 narrow-angle camera images (PIA04866). Credit: NASA/JPL/Space Science Institute (resized for this app).',
    ja: '土星へ向かう途中の探査機カッシーニが、2000年12月に木星のそばを通ったときの、実際の色に近い肖像。右下に大赤斑が見える。狭角カメラの27枚の画像をつなぎ合わせたモザイク（PIA04866）。',
    credit: 'NASA/JPL/Space Science Institute', processed: true,
  },
  hudf: {
    src: 'images/photo-hudf.jpg', photo: true, pos: '50% 50%',
    title: 'The Hubble Ultra Deep Field', titleJa: 'ハッブル・ウルトラ・ディープ・フィールド',
    cap: 'A tiny patch of sky, full of galaxies — some seen as they were less than a billion years after the Big Bang. Hubble Space Telescope; a composite of long exposures. Credit: NASA, ESA, S. Beckwith and the HUDF Team (STScI), and B. Mobasher (STScI).',
    ja: '空のほんの小さな一角に写った無数の銀河。ビッグバンから10億年もたたない頃の姿の銀河もある。ハッブル宇宙望遠鏡の長時間露光画像を合成したもの。',
    credit: 'NASA, ESA, S. Beckwith & the HUDF Team (STScI), B. Mobasher (STScI)', processed: true,
  },
  aurora: {
    src: 'images/photo-aurora.jpg', photo: true, pos: '40% 50%',
    title: 'An aurora seen from the Space Station', titleJa: '宇宙ステーションから見たオーロラ',
    cap: 'Photographed by astronaut Christina Koch from the International Space Station, 2019, with Russian spacecraft docked in the foreground. Credit: NASA.',
    ja: '宇宙飛行士クリスティーナ・コックが国際宇宙ステーションから撮影したオーロラ（2019年）。手前にドッキング中のロシアの宇宙船が写っている。',
    credit: 'NASA',
  },
  andromeda: {
    src: 'images/photo-andromeda.jpg', photo: true, pos: '50% 50%',
    title: 'The Andromeda Galaxy in ultraviolet light', titleJa: '紫外線で見たアンドロメダ銀河',
    cap: 'Our largest galactic neighbour, about 2.5 million light-years away, seen by NASA’s Galaxy Evolution Explorer (GALEX). Hot young stars shine in the spiral arms. Ultraviolet light, which our eyes cannot see, is shown in colour (PIA15416). Credit: NASA/JPL-Caltech (resized for this app).',
    ja: '約250万光年先にある、おとなりの大きな銀河。NASAの紫外線天文衛星GALEXが撮影した。渦巻きの腕で、生まれたばかりの高温の星が輝いている。目に見えない紫外線を色に置きかえて表示している（PIA15416）。',
    credit: 'NASA/JPL-Caltech', processed: true,
  },
  'crew1-launch': {
    src: 'images/photo-crew1-launch.jpg', photo: true, pos: '75% 40%',
    title: 'SpaceX Crew-1 launch', titleJa: 'スペースX Crew-1の打ち上げ',
    cap: 'A SpaceX Falcon 9 rocket with the Crew Dragon spacecraft lifts off from Kennedy Space Center on 15 November 2020, carrying Michael Hopkins, Victor Glover, Shannon Walker and Soichi Noguchi to the International Space Station. Credit: NASA/Joel Kowsky.',
    ja: 'クルードラゴン宇宙船を載せたスペースXのファルコン9ロケットの打ち上げ（2020年11月15日、ケネディ宇宙センター）。野口聡一さんら4人が国際宇宙ステーションへ向かった。',
    credit: 'NASA/Joel Kowsky',
  },
  'saturn-eclipse': {
    src: 'images/photo-saturn-eclipse.jpg', photo: true, pos: '50% 50%', titleJa: '地球がほほえんだ日', credit: 'NASA/JPL-Caltech/SSI', processed: true,
    title: 'The Day the Earth Smiled',
    cap: 'Saturn backlit by the Sun, imaged by Cassini on 19 July 2013 from within the planet’s shadow; Earth is the tiny dot below the rings at lower right. A natural-colour mosaic of 141 images taken through red, green and blue filters. Credit: NASA/JPL-Caltech/SSI.',
    ja: '太陽を背にした土星。2013年7月19日、カッシーニが土星の影の中から撮影した。',
  },
};

/** The app’s name (2026-12-23; formerly SAPERE AUDE). */
const APP_NAME = { ja: 'よく眠り、よく学べ。', en: 'Sleep Well, Learn Well.' };

/* ---------------------------------------------------------------- helpers */
/** Deep copy of plain settings data (structuredClone needs iOS 15.4+). */
const clone = (x) => JSON.parse(JSON.stringify(x));
const $ = (sel, root = document) => root.querySelector(sel);
/*
 * Display language. 'ja' (default): Japanese for the interface, quotes in Japanese first with the English below.
 * 'en': English throughout; the Japanese translation of a quote can still be opened.
 */
const isJa = () => state.settings.lang !== 'en';
const FIELD_JA = {
  Astronomy: '天文学', Biology: '生物学', Chemistry: '化学', Mathematics: '数学', Philosophy: '哲学', Physics: '物理学', Cosmology: '宇宙論', Psychology: '心理学',
  Science: '科学', Medicine: '医学', Engineering: '工学', Spaceflight: '宇宙開発', Agriculture: '農学', Literature: '文学', Writing: '著述', Art: '美術',
  Music: '音楽', 'Noh theatre': '能楽', Sport: 'スポーツ', Education: '教育', Politics: '政治', Business: '実業',
};
/** "Physics · Mathematics" → "物理学・数学" in Japanese mode. */
const fieldName = (f) => (isJa() ? f.split(' · ').map((x) => FIELD_JA[x] || x).join('・') : f);
/** One piece of interface text in the current language (falls back to English if there is no Japanese). */
const L = (en, ja) => (isJa() && ja ? `<span class="t" lang="ja">${ja}</span>` : `<span class="en">${en}</span>`);
/** A name shown in both languages in Japanese mode (Japanese first), English only in English mode. */
const P = (en, ja) => (isJa() && ja ? `${esc(ja)}${en && en !== ja ? `<span class="sub" lang="en">${esc(en)}</span>` : ''}` : esc(en));
/** Plain text (no markup) in the current language: for confirm() and aria-labels. */
const T = (en, ja) => (isJa() && ja ? ja : en);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const JA_WD = ['日', '月', '火', '水', '木', '金', '土'];

function longDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { en: `${WEEKDAYS[wd]}, ${d} ${MONTHS[m - 1]}`, ja: `${m}月${d}日（${JA_WD[wd]}）`, year: y };
}
const shortDate = (ymd) => {
  const [, m, d] = ymd.split('-').map(Number);
  return isJa() ? `${m}月${d}日` : `${d} ${MONTHS[m - 1].slice(0, 3)}`;
};
const hm = (ms) => C.minToHm(C.clockMin(ms));
const pad = (n) => String(n).padStart(2, '0');
function toDtLocal(ms) {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromDtLocal(s) {
  if (!s) return null;
  const t = new Date(s).getTime();
  return Number.isFinite(t) ? t : null;
}

function toast(msg) {
  const t = $('#toast');
  t.innerHTML = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

const today = () => C.ymdLocal(now());
const pendingActive = () => state.pending && !C.isPendingStale(state.pending, now());

function currentMode() {
  if (now() < state.morningUntil) return 'morning';
  if (now() < state.dayViewUntil) return 'day';
  return C.modeAt(C.clockMin(now()), state.settings);
}

/** Look up a quote by id (favorites keep ids; an id no longer in the data is skipped). */
const findEntry = (id) => state.quotes.entries.find((e) => e.id === id);

function entryFor(ymd) {
  const q = state.quotes;
  const i = C.entryIndexFor(ymd, q.startDate, q.entries);
  return { entry: q.entries[i], index: i };
}

/* ------------------------------------------------------------ estimate text */
function estimateText(s) {
  if (!s.est) return null;
  const [lo, hi] = s.est;
  if (s.exact) return { en: `about ${C.fmtDuration(hi)}`, ja: `約${jaDur(hi)}` };
  if (lo == null) return { en: `under ${C.fmtDuration(hi)}`, ja: `${jaDur(hi)}未満` };
  if (C.round5(lo) === C.round5(hi)) return { en: `about ${C.fmtDuration(hi)}`, ja: `約${jaDur(hi)}` };
  return { en: `${C.fmtDuration(lo)} – ${C.fmtDuration(hi)}`, ja: `${jaDur(lo)}〜${jaDur(hi)}くらい` };
}
function jaDur(min) {
  const v = C.round5(min);
  const h = Math.floor(v / 60), m = v % 60;
  if (!h) return `${m}分`;
  return m ? `${h}時間${m}分` : `${h}時間`;
}

/* ================================================================== views */

function render() {
  if (!state.quotes) return;
  const mode = state.view === 'today' ? currentMode() : 'day';
  const resting = state.view === 'today' && pendingActive() && (mode === 'night' || state.pending.bedAt > now() - 45 * 60000);
  const night = state.view === 'today' && (mode === 'night' || resting);
  document.body.dataset.mode = night ? 'night' : mode;
  document.body.className = `lang-${state.settings.lang}`;
  document.documentElement.lang = isJa() ? 'ja' : 'en';
  setChartLang(state.settings.lang);
  // App name in the current language (header, browser tab).
  const brand = $('#brand-name');
  if (brand) { brand.textContent = APP_NAME[isJa() ? 'ja' : 'en']; brand.lang = isJa() ? 'ja' : 'en'; }
  document.title = APP_NAME[isJa() ? 'ja' : 'en'];
  $('#tabs').hidden = night;
  const TABS = { today: ['Today', '今日'], sleep: ['Sleep', '睡眠'], quotes: ['Quotes', '名言'], settings: ['Settings', '設定'] };
  document.querySelectorAll('#tabs a').forEach((a) => { a.textContent = T(...TABS[a.dataset.view]); });
  $('.brand .gear').setAttribute('aria-label', T('Settings', '設定'));
  document.querySelectorAll('#tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.view === state.view ? 'page' : 'false'));
  let html = '';
  if (state.view === 'today') html = night ? viewNight(resting) : viewToday(mode);
  else if (state.view === 'sleep') html = viewSleep();
  else if (state.view === 'quotes') html = viewQuotes();
  else if (state.view === 'settings') html = viewSettings();
  else if (state.view === 'about') html = viewAbout();
  $('#main').innerHTML = (TEST ? testBanner() : '') + html;
  state.lastKey = renderKey();
}

function testBanner() {
  return `<div class="test-banner" role="note">
    <strong>TEST MODE</strong> · ${C.ymdLocal(now())} ${hm(now())}<br>
    ${L('Records made here are temporary and kept apart from your real data.', 'ここでの記録は一時的なもので、本来の記録とは別に保存されます。')}
    <a href="${location.pathname}">${L('Exit test mode', 'テストモードを終了')}</a>
  </div>`;
}

function renderKey() {
  const d = St.studyDay(state.study, now());
  return [state.view, currentMode(), today(), C.ymdJST(now()), pendingActive(), d && d.beforeTarget].join('|');
}

/* ------------------------------------------------------------------ night */
function viewNight(resting) {
  const msgs = state.night.messages;
  const m = msgs[C.nightIndex(now(), state.night.startDate || state.quotes.startDate, msgs.length)]; // the same words all night
  if (resting) {
    const p = state.pending;
    const future = p.bedAt > now();
    return `<section class="night">
      ${nightMessage(m)}
      <div class="rest-note">
        <p>${L(future ? `Bedtime set for ${hm(p.bedAt)}.` : `Bedtime recorded at ${hm(p.bedAt)}.`, future ? `就床予定 ${hm(p.bedAt)} を記録しました。` : `${hm(p.bedAt)} に就床を記録しました。`)}</p>
        <p class="quiet">${L('You can close the app now. Sleep well.', 'アプリを閉じて、ゆっくり休んでください。')}</p>
      </div>
      ${now() - p.bedAt >= 2 * 3600000 ? `<button class="btn-quiet night-gm" data-action="good-morning">${L('Good morning', 'おはよう')}</button>
        <p class="quiet">${L('Up earlier than planned? That is fine — tap to record it.', '予定より早く起きたときも、タップで起床を記録できます。')}</p>` : ''}
      <div class="night-links">
        <button class="link" data-action="undo-night">${L('Undo', '取り消す')}</button>
        <button class="link" data-action="night-time">${L('Change time', '時刻を変える')}</button>
        ${now() - p.bedAt < 2 * 3600000 ? `<button class="link" data-action="good-morning">${L('Good morning', 'おはよう')}</button>` : ''}
      </div>
      ${nightTimeForm()}
      ${nightHelp()}
    </section>`;
  }
  return `<section class="night">
    ${nightMessage(m)}
    <button class="btn-night" data-action="good-night">${L('Good night', 'おやすみ')}</button>
    <p class="quiet center">${L('Tap when you go to bed. Then put the phone away.', '布団に入るときにタップして、スマートフォンを置きましょう。')}</p>
    ${afterMidnight() ? `<button class="link" data-action="good-morning">${L('Up already? Good morning', 'もう起きた？ おはよう')}</button>` : ''}
    <div class="night-links">
      <button class="link" data-action="night-time">${L('Set a bedtime instead', '就床予定時刻を入れる')}</button>
      <button class="link" data-action="day-view">${L('Open the app', 'アプリを開く')}</button>
    </div>
    ${nightTimeForm()}
    ${nightHelp()}
  </section>`;
}

/** “If you can’t sleep”: short, folded, no timer — and a reminder to put the phone down. */
function nightHelp() {
  return `<details class="night-help">
    <summary>${L('If you can’t sleep', '眠れないときは')}</summary>
    <p>${L('If you start to feel anxious about not sleeping, there is no need to force it. Get up and sit somewhere safe and calm, and do something quiet, such as reading a paper book. When you feel sleepy again, go back to bed.', '眠れなくて焦ってきたら、無理に眠ろうとしなくて大丈夫です。いったん布団を出て、安全で落ち着ける場所で、紙の本を読むなど静かに過ごしましょう。眠気が戻ってきたら、布団に入りましょう。')}</p>
    <p>${L('Leave the phone where it is.', 'スマートフォンは置いたままにしましょう。')}</p>
    <p class="quiet">${L('If you often can’t sleep, talk to your family or a doctor.', '眠れない日が続くときは、家族や医師に相談してください。')}</p>
  </details>`;
}

/** Night message: Japanese first in Japanese mode, with the English below; English only in English mode. */
function nightMessage(m) {
  // Brief source line only (no links at night). Kinds are told apart: a person's words, a paper title,
  // a summary of research findings, or words of this app.
  const cite = `<p class="night-cite kind-${m.kind || 'app'}">${esc(isJa() ? m.citeJa || m.cite || '' : m.cite || '')}</p>`;
  return isJa()
    ? `<p class="night-msg" lang="ja">${jaPhrases(m.ja)}</p><p class="night-sub" lang="en">${esc(m.text)}</p>${cite}`
    : `<p class="night-msg">${esc(m.text)}</p>${cite}`;
}

/** Between midnight and the start of Morning Mode: someone tapping now has probably woken early. */
function afterMidnight() {
  const m = C.clockMin(now());
  const wake = C.hmToMin(state.settings.wakeTime) ?? 390;
  return m < 12 * 60 && m < (wake - 120 + 1440) % 1440;
}

function nightTimeForm() {
  const v = state.pending ? hm(state.pending.bedAt) : state.settings.bedtime;
  return `<form class="night-time" id="night-time" hidden data-form="night-time">
    <label>${L('Bedtime', '就床時刻')} <input type="time" name="t" value="${v}" required></label>
    <button class="btn-quiet" type="submit">${L('Save', '保存')}</button>
  </form>`;
}

/* ------------------------------------------------- once, after installing */
// Opened from the home-screen icon (Android: display-mode, iPhone: navigator.standalone). In test mode: add &welcome=1.
const INSTALLED = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || (TEST && params.has('welcome'));
state.welcome = INSTALLED && !S.welcomeDone();

/**
 * “It's installed!”: opens LINE with the words filled in; the person chooses who gets it and sends it. The app itself sends nothing.
 * After a tap it stays until closed or the next launch, in case LINE did not open the first time.
 */
function welcomeCard() {
  if (!state.welcome) return '';
  const words = T('I’ve installed “Sleep Well, Learn Well.”!', '「よく眠り、よく学べ。」のアプリ、入れたよ！');
  return `<section class="card welcome">
    <p class="eyebrow">${L('Welcome', 'ようこそ')}</p>
    <a class="btn-quiet" href="https://line.me/R/share?text=${encodeURIComponent(words)}" target="_blank" rel="noopener noreferrer" data-action="welcome-line">${L('Say “It’s installed!” on LINE', '「入れたよ！」とLINEで伝える')}</a>
    <button class="link" data-action="close-welcome">${L('Close', '閉じる')}</button>
  </section>`;
}

/* ------------------------------------------------------------ today (AM/day) */
function viewToday(mode) {
  const t = today();
  const d = longDate(t);
  const isMorning = mode === 'morning';
  // Morning picture: a different photograph each day, the same all day (see C.photoFor).
  const photo = isMorning ? C.photoFor(t, state.quotes.startDate, PHOTO_ORDER) : null;
  const hero = isMorning ? heroFigure(photo) : '';
  const greet = isMorning ? L('Good morning', 'おはようございます') : L(d.en, d.ja);
  const parts = isMorning
    ? [sleepCard('morning'), studyCard(), quoteCard(t), countdownCard(), pictureCard(t, photo)]
    : [sleepCard('day'), studyCard(), quoteCard(t), countdownCard(), favoritesPreview(), pictureCard(t)];
  return `${hero}<header class="page-head ${isMorning ? 'on-hero' : ''}">
      <p class="eyebrow">${isMorning ? L(d.en, d.ja) : (mode === 'day' ? L('Today', '今日') : '')}</p>
      <h1>${greet}</h1>
    </header>${welcomeCard()}${parts.join('')}`;
}

/** The order of morning photographs: 12 days without a repeat, then round again. Earthrise (24 Dec 1968) opens on 25 December. */
const PHOTO_ORDER = ['earthrise', 'pillars', 'sunrise', 'saturn-eclipse', 'crew1-launch', 'hudf', 'jupiter', 'cosmic-cliffs', 'aurora', 'm87', 'saturn', 'andromeda'];

function heroFigure(key) {
  const p = PLATES[key];
  const title = isJa() ? p.titleJa || p.title : p.title;
  return `<figure class="hero">
      <img src="${p.src}" data-photo="${key}" alt="${esc(title)}">
      <figcaption><span class="h-title">${esc(title)}</span>${p.processed ? L(' · processed image', '（観測データを処理した画像）') : ''}<span class="h-credit">${esc(p.credit || '')}</span></figcaption>
    </figure>`;
}

/* ---- quote */
function quoteCard(ymd) {
  const { entry: e } = entryFor(ymd);
  const pos = C.calendarPosition(ymd, state.quotes.startDate, state.quotes.entries);
  const label = pos.day ? (isJa() ? `${pos.day}日目` : `No. ${pos.day}`) : pos.ended ? L('From the collection', 'これまでの名言から') : '';
  const last = pos.day === state.quotes.entries.length
    ? `<p class="last-day-note">${L('This is the last daily page. Every quote, your favorites and your sleep records stay in the app.', '日めくりはここまでです。名言・お気に入り・睡眠記録は、これからもこのアプリで見られます。')}</p>`
    : '';
  return renderQuote(e, { withPlate: false, label, after: last });
}

/** The picture of the day, at the very bottom. On the morning screen, skipped if it is the same as the photograph at the top. */
function pictureCard(ymd, avoid = null) {
  const { entry: e } = entryFor(ymd);
  return e.plate && PLATES[e.plate] && e.plate !== avoid ? plateCard(e.plate, L('Picture of the day', '今日の一枚')) : '';
}

/**
 * The words themselves. Japanese mode: the Japanese (translation, or the original for Japanese authors)
 * large, with the English underneath. English mode: the English, with the Japanese behind a button.
 */
function quoteWords(e, byline) {
  const fav = state.favorites.includes(e.id);
  const favBtn = `<button class="fav" data-action="fav" data-id="${e.id}" aria-pressed="${fav}" aria-label="${fav ? T('Remove from favorites', 'お気に入りから外す') : T('Add to favorites', 'お気に入りに追加')}">${bookmarkIcon(fav)}</button>`;
  // Optional: a short heading above the words (e.g. “SAPERE AUDE!”) and a short gloss shown under the byline.
  const headText = isJa() ? e.headlineJa || e.headline : e.headline;
  const head = headText ? `<p class="headline${e.headlineLang ? ' motto' : ''}" lang="${e.headlineLang || (isJa() && e.headlineJa ? 'ja' : 'en')}">${esc(headText)}</p>` : '';
  // A summary of what someone said, written for this app: never shown as a quotation.
  const summary = e.summary ? `<p class="summary-label">${L('Summary of remarks — not a quotation', '発言の要約（本人の言葉そのままではありません）')}</p>` : '';
  const gloss = (isJa() ? e.glossJa || e.gloss : e.gloss) ? `<p class="gloss" lang="${isJa() && e.glossJa ? 'ja' : 'en'}">${esc(isJa() ? e.glossJa || e.gloss : e.gloss)}</p>` : '';
  if (isJa()) {
    return `${head}${summary}<blockquote lang="ja" class="ja-main${e.summary ? ' summary' : ''}">${esc(e.ja)}</blockquote>
      <p class="quote-en" lang="en">${esc(e.text)}</p>
      ${byline}
      ${gloss}
      <div class="quote-tools"><span></span>${favBtn}</div>`;
  }
  return `${head}${summary}<blockquote lang="en"${e.summary ? ' class="summary"' : ''}>${esc(e.text)}</blockquote>
    ${byline}
    ${gloss}
    <div class="quote-tools">
      <button class="chip-btn" data-action="toggle-ja" aria-expanded="false">${e.jaIsOriginal ? '原文' : '日本語'}</button>
      ${favBtn}
    </div>
    <p class="quote-ja" lang="ja" hidden>${esc(e.ja)}</p>`;
}

/** The byline: names stay in their usual spelling; a Japanese byline is used where one is given (the Buddha: “as handed down in old scriptures”). */
const authorName = (e) => (isJa() && e.authorJa ? e.authorJa : e.author);

/** The name at the top of “About & source”: in Japanese mode the Japanese name, with the original spelling and years below. */
function aboutName(e) {
  const name = e.author.replace(/ \(as handed down in early Buddhist texts\)$/, '');
  return isJa() && e.nameJa
    ? `<p class="about-name"><strong lang="ja">${esc(e.nameJa)}</strong><span class="about-orig" lang="en">${esc(name)} · ${esc(e.yearsJa || e.years)}</span></p>`
    : `<p class="about-name"><strong>${esc(name)}</strong><span class="about-orig">${esc(e.years)}</span></p>`;
}

/** First line of a quote for lists: the main text in the current language. */
const listText = (e) => (isJa() ? e.ja : e.text);

function renderQuote(e, { withPlate, label: numLabel, after = '', plateLabel = '' }) {
  const label = e.type === 'original'
    ? L('A note from this app', 'このアプリからのひとこと')
    : `<span class="field">${esc(fieldName(e.field || ''))}</span>`;
  const plate = withPlate && e.plate && PLATES[e.plate] ? plateCard(e.plate, plateLabel) : '';
  const note = isJa() && e.noteJa ? e.noteJa : e.note;
  const about = e.type === 'quote' ? `<details class="about-quote">
      <summary>${L('About & source', '人物と出典')}</summary>
      ${aboutName(e)}
      <p>${esc(isJa() && e.bioJa ? e.bioJa : e.bio)}</p>
      ${e.original && !e.jaIsOriginal ? `<p class="original-label">${L('Original text', '原文')}</p><p class="original" lang="${e.originalLang || (/[äöüß]/.test(e.original) ? 'de' : /[àâçéèêëîïôûùœ’]/.test(e.original) ? 'fr' : 'it')}">${esc(e.original)}</p>` : ''}
      <dl>
        <dt>${L('Source', '出典')}</dt><dd>${esc(e.source)}${e.sourceUrl ? ` <a href="${esc(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">${L('Read the original text', '原典を読む')}</a>` : ''}</dd>
        ${e.translation ? `<dt>${L('Translation', '英訳')}</dt><dd>${esc(e.translation)}</dd>` : ''}
        ${note ? `<dt>${L('Note', '注')}</dt><dd>${esc(note)}</dd>` : ''}
      </dl>
    </details>` : `<p class="original-note">${L('Written for this app. Not a quotation.', 'このアプリのために書いた言葉で、引用ではありません。')}</p>`;
  const byline = e.type === 'quote' ? `<p class="author">${esc(authorName(e))} <span class="years">${esc(isJa() && e.yearsJa ? e.yearsJa : e.years)}</span></p>` : '';
  return `<article class="card quote ${e.type}" data-id="${e.id}">
    <p class="eyebrow">${label}<span class="num">${numLabel || ''}</span></p>
    ${quoteWords(e, byline)}
    ${after}
    ${about}
  </article>${plate}`;
}

function bookmarkIcon(filled) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
}

/** The picture changes daily but is not about the quote, so it has a card of its own. */
function plateCard(key, label) {
  const p = PLATES[key];
  return `<section class="card plate-card">
  <p class="eyebrow">${label}</p>
  <figure class="plate">
    <img src="${p.src}" alt="${esc(isJa() ? p.titleJa || p.title : p.title)}" loading="lazy"${p.photo ? ` class="photo" data-photo="${key}"` : ''}>
    <figcaption><strong>${esc(isJa() ? p.titleJa || p.title : p.title)}</strong>${isJa() ? `${esc(p.ja)}<span class="cap-en" lang="en">${esc(p.cap)}</span>` : esc(p.cap)}</figcaption>
  </figure>
  </section>`;
}

/* ---- study support, 24 Dec 2026 – 24 Feb 2027 (data/study.json) */
const ACT_LABEL = {
  go: ['Off to the Study Room!', '自習室へ出発！'],
  course: ['Joining the Class!', '講座に参加！'],
  study: ['Start Studying!', '勉強スタート！'],
};
const ACT_DONE = {
  go: ['You set out today.', '今日、自習室へ出発した。'],
  course: ['You joined the class today.', '今日、講座に参加した。'],
  study: ['You started studying today.', '今日、勉強を始めた。'],
};
const starIcon = '<svg class="st-star" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 1.5l2.3 8.2 8.2 2.3-8.2 2.3L12 22.5l-2.3-8.2L1.5 12l8.2-2.3z" fill="currentColor"/></svg>';

/** One small card: today's hours, today's class if any, and buttons to tap when setting out or starting. Nothing about days without a tap. */
function studyCard() {
  const d = St.studyDay(state.study, now());
  // At night the app is about sleep, even when opened “normally” from the night screen.
  if (!d || (now() >= state.morningUntil && C.modeAt(C.clockMin(now()), state.settings) === 'night')) return '';
  const acts = St.todaysActs(S.loadStudy(), d.ymd);
  R.preload(R.pickScenes(C.dayNumber(d.ymd), acts.length));
  const did = (a) => acts.includes(a);
  const btn = (a, main) => `<button class="${main ? 'btn-gold' : 'btn-quiet'}" data-action="cheer" data-act="${a}">${L(...ACT_LABEL[a])}</button>`;
  const done = acts.map((a) => `<div class="st-row"><button class="st-done" data-action="cheer" data-act="${a}" aria-label="${T(`${ACT_DONE[a][0]} See the celebration again`, `${ACT_DONE[a][1]}お祝いをもう一度見る`)}">${starIcon}${L(...ACT_DONE[a])}</button><button class="st-undo" data-action="undo-act" data-act="${a}" aria-label="${T(`Undo: ${ACT_DONE[a][0]}`, `取り消す：${ACT_DONE[a][1]}`)}">${L('Undo', '取り消す')}</button></div>`).join('');

  let room = '';
  if (d.room === 'closed') room = `<p class="st-line">${L('The Sundai study room is closed today. Start whenever you like.', '今日は駿台の自習室はお休み。始めたいときに、始めよう。')}</p>`;
  else if (d.room === 'unknown') room = `<p class="st-line">${L('Sundai study room: today’s hours are not confirmed yet.', '駿台の自習室：今日の開室時間は未確認です。')}</p>`;
  else {
    room = `<dl class="st-times"><div><dt>${L('Sundai study room', '駿台の自習室')}</dt><dd>${d.open}–${d.close}</dd></div>
      ${d.target ? `<div><dt>${L('Goal for leaving home', '出発の目標')}</dt><dd>${d.target}</dd></div>` : ''}</dl>`;
    if (!did('go')) {
      if (d.school) room += `<p class="quiet">${L('School comes first. Go when it suits you.', '学校の予定が優先。行けるときに行けば大丈夫。')}</p>`;
      else if (!d.beforeTarget) room += `<p class="quiet">${L('Whenever you set out, it counts.', 'いつ出発しても、それが今日の一歩。')}</p>`;
    }
  }
  const courses = d.courses.map((c) => `<div class="st-course">
      <p class="st-cname">${esc(isJa() ? c.ja : c.en)}</p>
      <p class="st-cmeta">${c.start}–${c.end} · ${L(`${esc(c.teacher)} · class ${c.no} of ${c.of}`, `${esc(c.teacher)}先生 · 第${c.no}回（全${c.of}回）`)}</p>
    </div>`).join('');
  // The first button still to be tapped is the gold one.
  // “Off to the Study Room!” is there every day, whatever Sundai's hours: there is another study room too.
  const open = ['go', d.courses.length && 'course', 'study'].filter((a) => a && !did(a));
  // After setting out or joining a class, “Start studying” (for a day at home) is no longer needed.
  const buttons = open.filter((a) => a !== 'study' || !(did('go') || did('course')));
  const row = buttons.map((a, i) => btn(a, i === 0 && !acts.length)).join('');
  const home = buttons.includes('study') && buttons.length > 1 ? `<p class="quiet center">${L('Studying at home? Tap “Start Studying!”', '自宅で勉強する日は「勉強スタート！」')}</p>` : '';
  return `<section class="card study${acts.length ? ' has-done' : ''}" aria-label="${T('Today’s step', '今日の一歩')}">
    <p class="eyebrow">${L('Today’s step', '今日の一歩')}</p>
    ${done}
    ${did('go') || (acts.length && d.room === 'closed') ? '' : room}
    ${courses}
    ${row ? `<div class="st-btns">${row}</div>${home}` : ''}
  </section>`;
}

let playing = null;
/** The celebration. The day's first tap (or a look back at it) is “today's first victory”; a later one is another victory. */
function cheer(act) {
  const d = St.studyDay(state.study, now());
  if (!d || !St.ACTS.includes(act)) return render();
  const saved = S.loadStudy();
  const before = St.todaysActs(saved, d.ymd);
  const again = before.includes(act);
  const golden = again ? (saved.gold === true && act === 'go') : St.cheerKind(d, act) === 'gold';
  const order = again ? saved.order || before : [...(before.length ? saved.order || before : []), act];
  if (!again) S.saveStudy(d.ymd, [...before, act], order, golden || (before.length > 0 && saved.gold === true));
  render();
  const first = order[0] === act;
  const q = state.study.quote;
  const line = golden ? L('You set out by your goal.', '目標の時刻までに、出発できた。') : L(...{
    go: ['You set out. That is the victory.', '出発した。それが、もう勝利。'],
    course: ['You chose to be there. That is the victory.', '自分の意志で、ここに来た。それが、もう勝利。'],
    study: ['You started. That is the victory.', '自分の意志で、始めた。それが、もう勝利。'],
  }[act]);
  const sc = R.pickScenes(C.dayNumber(d.ymd), order.indexOf(act));
  const title = first ? 'TODAY’S FIRST VICTORY' : 'ANOTHER VICTORY TODAY';
  const shot = (kind, word) => `<figure class="ch-shot ${kind} p-${sc[kind].key}">
      <img class="rk" src="${sc[kind].src}" alt="${esc(isJa() ? sc[kind].ja : sc[kind].en)}">
      <figcaption lang="en"><span class="ch-small">${title}</span><strong>${word}</strong></figcaption>
    </figure>`;
  const dlg = $('#cheer');
  dlg.innerHTML = `<div class="ch-stage" data-action="skip-cheer">
      ${shot('landing', 'MISSION ACCOMPLISHED!')}
      ${shot('launch', 'LIFTOFF!')}
      <button class="ch-skip" type="button" data-action="skip-cheer">${L('Skip', 'スキップ')}</button>
    </div>
    <p class="ch-credit" lang="en">Photo: SpaceX</p>
    <div class="ch-body">
      <h2 id="cheer-title"><span class="ch-en" lang="en">${title}</span>${isJa() ? `<span class="ch-ja" lang="ja">${first ? '今日の最初の勝利！' : '今日、もう一つの勝利！'}</span>` : ''}</h2>
      <p class="ch-line">${line}</p>
      <blockquote>
        ${isJa() ? `<p class="ch-q" lang="ja">${jaPhrases(q.ja)}</p>` : `<p class="ch-q" lang="en">${esc(q.text)}</p>`}
        <p class="ch-orig" lang="${q.originalLang}">${esc(q.original)}</p>
        ${isJa() ? `<p class="ch-tr" lang="en">${esc(q.text)}</p>` : ''}
        <p class="author">${esc(isJa() ? q.authorJa : q.author)}</p>
        <p class="ch-src">${L(`${esc(q.source)}. Latin original; translated for this app.`, `${esc(q.sourceJa)}<br>原文はラテン語。日本語訳・英訳はこのアプリによる`)} <a href="${esc(q.sourceUrl)}" target="_blank" rel="noopener noreferrer">${L('Read the original text', '原典を読む')}</a></p>
      </blockquote>
      <p class="ch-well" lang="en">Well done!</p>
      <button class="btn-gold" data-action="close-cheer">${act === 'go' ? L('Off I go', 'さあ、行こう') : L('Let’s begin', 'さあ、始めよう')}</button>
    </div>`;
  if (!dlg.open) dlg.showModal();
  dlg.focus({ preventScroll: true }); // not on “Skip”, which would draw a frame over the photograph
  dlg.scrollTop = 0;
  playing?.stop();
  playing = R.playScenes(dlg);
}
$('#cheer').addEventListener('close', () => { playing?.stop(); $('#cheer').innerHTML = ''; });

/* ---- countdown */
function countdownCard() {
  const s = state.settings;
  if (!s.countdownVisible) return '';
  const items = C.countdownItems(s, C.ymdJST(now()));
  if (!items.length) return '';
  const rows = items.map(({ kind, item: e, status: st }) => {
    let main = '';
    if (kind === 'results') {
      main = st.state === 'upcoming'
        ? `<p class="cd-num">${isJa() ? '<span class="u">あと</span> ' : ''}<span class="n">${st.days}</span> <span class="u">${isJa() ? '日' : st.days === 1 ? 'day' : 'days'}</span></p>
          <p class="cd-sub">${L('until results are posted, around noon', '発表（正午頃）まで')}</p>`
        : `<p class="cd-today">${L('Today, around noon', '本日 正午頃')}</p>`;
      return `<div class="cd-row state-${st.state} results">
        <p class="cd-name">${P(e.en, e.ja)}</p>
        <p class="cd-dates">${dateRange(e.date, e.date)}</p>
        ${main}
      </div>`;
    }
    if (st.state === 'upcoming') {
      main = `<p class="cd-num">${isJa() ? '<span class="u">あと</span> ' : ''}<span class="n">${st.days}</span> <span class="u">${isJa() ? '日' : st.days === 1 ? 'day' : 'days'}</span></p>
        <p class="cd-sub">${kind === 'day' && e.end === e.start ? L('to go', 'その日まで') : L('until the first day', '初日まで')}</p>`;
    } else if (st.state === 'today') {
      main = `<p class="cd-today">${L(st.of > 1 ? `Today · day ${st.day} of ${st.of}` : 'Today', st.of > 1 ? `本日 · ${st.of}日間のうち${st.day}日目` : '本日')}</p>
        ${kind === 'day' ? '' : `<p class="cd-sub">${L('Take it one question at a time.', '一問ずつ、落ち着いて。')}</p>`}`;
    } else if (st.state === 'done') {
      main = `<p class="cd-done">${L('Completed', '終了')}</p><p class="cd-sub">${L('Well done.', 'おつかれさまでした。')}</p>`;
    }
    return `<div class="cd-row state-${st.state}">
      <p class="cd-name">${P(e.en, e.ja)}</p>
      <p class="cd-dates">${dateRange(e.start, e.end)}</p>
      ${main}
    </div>`;
  });
  return `<section class="card countdown">
    <p class="eyebrow">${L('Countdown', 'カウントダウン')}<span class="num">JST</span></p>
    ${rows.join('')}
  </section>`;
}

function dateRange(a, b) {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  if (isJa()) {
    if (a === b) return `${ya}年${ma}月${da}日`;
    if (ya === yb && ma === mb) return `${ya}年${ma}月${da}日〜${db}日`;
    return `${ya}年${ma}月${da}日〜${yb === ya ? '' : `${yb}年`}${mb}月${db}日`;
  }
  if (a === b) return `${da} ${MONTHS[ma - 1]} ${ya}`;
  if (ya === yb && ma === mb) return `${da}–${db} ${MONTHS[ma - 1]} ${ya}`;
  return `${da} ${MONTHS[ma - 1]} – ${db} ${MONTHS[mb - 1]} ${yb}`;
}

/* ---- sleep card on Today */
/** Today only: a small link to the Sleep tab. Not the whole card, which is full of buttons that are easy to miss when sleepy. */
const toSleepTab = () => `<a class="see-all" href="#sleep">${L('See records', '記録を見る')} <span aria-hidden="true">›</span></a>`;

function sleepCard(mode) {
  const t = today();
  const rec = state.records[t];
  const nowMin = C.clockMin(now());
  const pending = pendingActive() ? state.pending : null;
  const evening = mode === 'day' && !pending && nowMin >= 18 * 60;
  const eveningRow = evening ? `<div class="evening"><button class="btn-quiet" data-action="good-night">${L('Good night', 'おやすみ')}</button>
      <span class="quiet">${L('Going to bed early?', '早めに寝るときに')}</span></div>` : '';
  if (rec && !pending) return sleepHero(t, { after: eveningRow, link: toSleepTab() });
  let body = '';
  if (pending || mode === 'morning') {
    body = `<button class="btn-primary" data-action="good-morning">${L('Good morning', 'おはよう')}</button>
      <p class="quiet center">${pending
        ? L(`Bedtime: ${hm(pending.bedAt)}. Tap when you get up.`, `就床 ${hm(pending.bedAt)}。起きたら「おはよう」をタップ。`)
        : L('Tap when you get up.', '起きたら「おはよう」をタップ。')}</p>`;
  } else {
    body = `${nowMin < 14 * 60 ? `<button class="btn-quiet" data-action="good-morning">${L('Good morning', 'おはよう')}</button>
      <p class="quiet">${L('Tap now to record that you are up, or add the times yourself.', '今タップして起床を記録するか、時刻を自分で入力できます。')}</p>` : `<p class="quiet">${L('No record for last night.', '昨夜の記録はありません。')}</p>`}
      <button class="link" data-action="edit" data-date="${t}">${L('Add it', '記録を追加')}</button>`;
  }
  return `<section class="card sleep-card">
    <p class="eyebrow">${L('Sleep', '睡眠')}${toSleepTab()}</p>
    ${body}
    ${eveningRow}
  </section>`;
}

/** “7 h 15 min – 7 h 30 min” / “7時間15分〜7時間30分”, as one big figure. */
function bigRange(est) {
  const d = (m) => (isJa() ? jaDurHtml(m) : enDurHtml(m));
  if (!est) return '<span class="sh-none">—</span>';
  const [lo, hi] = est;
  if (lo == null) return isJa() ? `${d(hi)}<span class="u">未満</span>` : `<span class="u">under </span>${d(hi)}`;
  if (C.round5(lo) === C.round5(hi)) return `${isJa() ? '<span class="u">約</span>' : '<span class="u">about </span>'}${d(hi)}`;
  return `${d(lo)}<span class="sep">${isJa() ? '〜' : '–'}</span>${d(hi)}`;
}
function jaDurHtml(min) {
  const v = C.round5(min), h = Math.floor(v / 60), m = v % 60;
  return `<span class="n">${h}</span><span class="u">時間</span>${m ? `<span class="n">${m}</span><span class="u">分</span>` : ''}`;
}
function enDurHtml(min) {
  const v = C.round5(min), h = Math.floor(v / 60), m = v % 60;
  return `<span class="n">${h}</span><span class="u">h</span>${m ? `<span class="n">${pad(m)}</span><span class="u">min</span>` : ''}`;
}
/** A duration in words for sentences: 「30分」「1時間5分」 / “30 min”. */
const durWords = (min) => (isJa() ? jaDur(min) : C.fmtDuration(min));
const guideWords = (g) => (isJa() ? `${g}時間` : `${g} hours`);

/**
 * Last night, at a glance (Today and the top of the Sleep tab).
 * Estimated sleep is the main figure; the guide, a bar, and bedtime / wake-up / time in bed come after.
 * No scores, no red, no streaks; sleeping longer than the guide is not rated higher.
 */
function sleepHero(date, { after = '', link = '' } = {}) {
  const r = state.records[date];
  const s = C.sleepSummary(r);
  const g = state.settings.sleepGuideHours;
  const st = C.guideStatus(s.est, g);
  const askLatency = r.latency == null && r.onsetAt == null && s.inBed != null && sessionStorage.getItem('sapere.skipLatency') !== date;
  let msg = '';
  if (st.state === 'met') {
    msg = `<p class="sh-msg">${L(`You reached your ${g}-hour guide. A good rest.`, `目安の${g}時間に届きました。ゆっくり休めましたね。`)}</p>`;
  } else if (st.state === 'around') {
    msg = `<p class="sh-msg">${L(`Around your ${g}-hour guide.`, `目安の${g}時間前後です。`)}</p>`;
  } else if (st.state === 'short') {
    const [a, b] = st.shortBy;
    const gap = b == null ? L(`at least ${durWords(a)}`, `${jaDur(a)}以上`) : C.round5(a) === C.round5(b) ? L(`about ${durWords(a)}`, `約${jaDur(a)}`) : L(`${durWords(a)} – ${durWords(b)}`, `約${jaDur(a)}〜${jaDur(b)}`);
    msg = `<p class="sh-msg">${L(`${gap} short of your ${g}-hour guide.`, `目安の${g}時間まで、あと${gap}。`)}</p>
      <p class="sh-sub">${L('If you can, get to bed a little earlier tonight. Your wake-up time can stay the same.', 'できれば今夜は、少し早めに布団に入りましょう。起きる時刻は、いつもどおりで大丈夫です。')}</p>`;
  } else if (!Number.isFinite(r.bedAt)) {
    msg = `<p class="sh-msg muted">${L('Bedtime was not recorded, so sleep cannot be estimated. You can add it if you remember.', '就床時刻の記録がないため、睡眠時間は推定できません。覚えていれば追加できます。')}</p>`;
  } else {
    msg = `<p class="sh-msg muted">${L('Choose how long it took you to fall asleep, and your estimated sleep will appear here.', '眠りにつくまでの時間を選ぶと、ここに推定睡眠時間が出ます。')}</p>`;
  }
  return `<section class="card sleep-hero state-${st.state}" aria-label="${T('Last night’s sleep', '昨夜の睡眠')}">
    <p class="eyebrow">${L('Last night', '昨夜の睡眠')}${link}</p>
    <p class="sh-label">${L('Estimated sleep', '推定睡眠時間')}</p>
    ${st.state === 'unknown'
      ? `${msg}${askLatency ? latencyQuestion(date) : ''}<p class="sh-guide later">${L(`Guide: ${guideWords(g)}`, `目安 ${guideWords(g)}`)}</p>${sleepBar(s, g)}`
      : `<p class="sh-big">${bigRange(s.est)}</p>
    <p class="sh-guide">${L(`Guide: ${guideWords(g)}`, `目安 ${guideWords(g)}`)}</p>
    ${sleepBar(s, g)}
    ${msg}
    ${askLatency ? latencyQuestion(date) : ''}`}
    <div class="sh-times">
      <div><p class="k">${L('Bed', '就床')}</p><p class="v">${Number.isFinite(r.bedAt) ? hm(r.bedAt) : '—'}</p></div>
      <div><p class="k">${L('Up', '起床')}</p><p class="v">${hm(r.wakeAt)}</p></div>
      <div><p class="k">${L('In bed', '布団にいた時間')}</p><p class="v">${s.inBed == null ? '—' : durWords(s.inBed)}</p></div>
    </div>
    <button class="link" data-action="edit" data-date="${date}">${L('Edit details', '詳しく編集')}</button>
    ${after}
  </section>`;
}

/**
 * Horizontal bar: estimated sleep against the guide (gold line). The uncertain part of the estimate
 * is drawn paler; time in bed is a thin line underneath; a shortfall is a dashed outline up to the guide.
 */
function sleepBar(s, g) {
  const guide = g * 60;
  const top = Math.max(s.inBed || 0, s.est ? s.est[1] : 0, guide + 90);
  const max = Math.max(600, Math.ceil(top / 60) * 60);
  const W = 340, x0 = 2, w = W - 4, by = 26, bh = 18;
  const x = (m) => x0 + (Math.min(Math.max(m, 0), max) / max) * w;
  let marks = `<rect class="sb-track" x="${x0}" y="${by}" width="${w}" height="${bh}" rx="9"/>`;
  if (s.est) {
    const [lo, hi] = s.est;
    if (lo == null) {
      marks += `<rect class="sb-fade" x="${x0}" y="${by}" width="${x(hi) - x0}" height="${bh}" rx="9"/>`;
    } else {
      marks += `<rect class="sb-unsure" x="${x0}" y="${by}" width="${x(hi) - x0}" height="${bh}" rx="9"/>`;
      marks += `<rect class="sb-fill" x="${x0}" y="${by}" width="${Math.max(bh, x(lo) - x0)}" height="${bh}" rx="9"/>`;
    }
    if (hi < guide) marks += `<rect class="sb-gap" x="${x(hi)}" y="${by + 1}" width="${x(guide) - x(hi)}" height="${bh - 2}" rx="8"/>`;
  }
  if (s.inBed != null) marks += `<rect class="sb-bed" x="${x0}" y="${by + bh + 6}" width="${x(s.inBed) - x0}" height="3" rx="1.5"/>`;
  marks += `<line class="sb-guide" x1="${x(guide)}" x2="${x(guide)}" y1="${by - 8}" y2="${by + bh + 10}"/>`;
  marks += `<text class="sb-glabel" x="${x(guide)}" y="${by - 12}" text-anchor="middle">${isJa() ? `目安 ${g}時間` : `guide ${g} h`}</text>`;
  let ticks = '';
  for (let h = 0; h * 60 <= max; h += 2) ticks += `<text class="sb-tick" x="${Math.min(Math.max(x(h * 60), 8), W - 10)}" y="${by + bh + 24}" text-anchor="middle">${h}${(h + 2) * 60 > max ? (isJa() ? '時間' : ' h') : ''}</text>`;
  const label = s.est ? T('Estimated sleep against your guide', '推定睡眠時間と目安') : T('Time in bed', '布団にいた時間');
  return `<svg class="sleep-bar" viewBox="0 0 ${W} ${by + bh + 28}" role="img" aria-label="${label}">${marks}${ticks}</svg>
    <p class="sb-legend">${s.est ? L('<i class="lg-fill"></i>estimated sleep', '<i class="lg-fill"></i>推定睡眠時間') : ''}${s.est && s.est[0] != null && C.round5(s.est[0]) !== C.round5(s.est[1]) ? L('<i class="lg-unsure"></i>range of the estimate', '<i class="lg-unsure"></i>推定の幅') : ''}${s.inBed != null ? L('<i class="lg-bed"></i>time in bed', '<i class="lg-bed"></i>布団にいた時間') : ''}</p>`;
}

/** Japanese night message: keep each clause (split after 、) on one line where it fits. */
/** Japanese text in phrases that end at 、 or 。, so lines break between phrases, not inside a word. */
function jaPhrases(t) {
  // No regex look-behind: Safari before iOS 16.4 cannot parse it, and the whole app would fail to load.
  const parts = [];
  let cur = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    cur += c;
    if (c === '」' || ('、。！？'.includes(c) && t[i + 1] !== '」')) { parts.push(cur); cur = ''; }
  }
  if (cur) parts.push(cur);
  return parts.map((x) => `<span class="phrase">${esc(x)}</span>`).join('');
}

function rhDiff(d) {
  const a = Math.abs(d);
  // Exact minutes, so it matches the two averages shown above (07:05 vs 06:52 → 13 min).
  const h = Math.floor(a / 60), m = a % 60;
  const en = h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  const ja = h ? `${h}時間${m ? `${m}分` : ''}` : `${m}分`;
  const text = d === 0 ? L('About the same time', 'ほぼ同じ時刻')
    : L(`<strong>${en}</strong> ${d > 0 ? 'later' : 'earlier'} on weekends`, `休日のほうが ${ja} ${d > 0 ? '遅い' : '早い'}`);
  return `<div class="rh-diff"><p class="k">${L('Weekend wake-up compared with weekdays', '休日と平日の起床時刻の差')}</p><p class="rh-dv">${text}</p></div>`;
}

function rhythmCard() {
  const R = C.weekRhythm(state.records, today(), 28);
  const hmOr = (m) => (m == null ? '—' : C.minToHm(m));
  const range = (x) => (!x ? '—' : x[0] == null ? L(`under ${C.fmtDuration(x[1])}`, `${jaDur(x[1])}未満`) : C.round5(x[0]) === C.round5(x[1]) ? durWords(x[1]) : L(`${C.fmtDuration(x[0])} – ${C.fmtDuration(x[1])}`, `${jaDur(x[0])}〜${jaDur(x[1])}`));
  const col = (k, en, ja) => `<div class="rh-col">
      <p class="rh-h">${L(en, ja)}<span class="rh-n">${L(`${R[k].mornings} mornings`, `${R[k].mornings}日分`)}</span></p>
      <p class="k">${L('Average wake-up', '平均起床時刻')}</p><p class="v">${hmOr(R[k].wake)}</p>
      <p class="k">${L('Average bedtime', '平均就床時刻')}</p><p class="v">${hmOr(R[k].bed)}</p>
      <p class="k">${L('Average estimated sleep duration', '平均推定睡眠時間')}</p><p class="v small">${range(R[k].sleep)}</p>
    </div>`;
  const d = R.wakeDiff;
  const diff = d == null
    ? `<p class="quiet">${L('Not enough records to compare yet: at least 2 weekday and 2 weekend mornings are needed.', 'まだ比べられるだけの記録がありません（平日・休日それぞれ2日分以上必要です）。')}</p>`
    : rhDiff(d);
  return `<section class="card rhythm">
    <h2>${L('Weekdays and weekends', '平日と休日')}</h2>
    <p class="quiet">${L('Last 28 days, by the day you woke up (Japan time). Public holidays are not classified separately.', '直近28日間。起床した日の曜日で分けています（日本時間、祝日は区別しません）。')}</p>
    <div class="rh-grid">${col('weekday', 'Weekdays · Mon–Fri', '平日（月〜金）')}${col('weekend', 'Weekends · Sat–Sun', '休日（土・日）')}</div>
    ${diff}
  </section>`;
}

function latencyQuestion(date) {
  const chips = C.latencyChoices()
    .map(([k, v]) => `<button class="chip" data-action="latency" data-date="${date}" data-v="${k}">${L(v.en, v.ja)}</button>`)
    .join('');
  return `<div class="latency">
    <p class="q">${L('How long do you think it took you to fall asleep?', '昨夜、眠りにつくまでにどのくらいかかったと思いますか？')}</p>
    <p class="quiet">${L('A rough guess is fine.', 'だいたいの感覚で大丈夫です。')}</p>
    <div class="chips">${chips}</div>
    <button class="link small" data-action="skip-latency" data-date="${date}">${L('Skip', 'スキップ')}</button>
  </div>`;
}

function favoritesPreview() {
  const todayId = entryFor(today()).entry.id;
  const favs = state.favorites.map(findEntry).filter((e) => e && e.id !== todayId);
  if (!favs.length) return '';
  const e = favs[C.dayNumber(today()) % favs.length];
  return `<section class="card fav-preview">
    <p class="eyebrow">${L('From your favorites', 'お気に入りから')}</p>
    <blockquote class="small" lang="${isJa() ? 'ja' : 'en'}">${esc(listText(e))}</blockquote>
    ${e.author ? `<p class="author">${esc(authorName(e))}${e.summary ? ` <span class="years">${L('(summary)', '（要約）')}</span>` : ''}</p>` : ''}
    <a class="link" href="#quotes">${L(`All favorites (${favs.length})`, `お気に入り一覧（${favs.length}）`)}</a>
  </section>`;
}

/* ------------------------------------------------------------------ sleep */
function viewSleep() {
  const t = today();
  const days = state.chartDays;
  const g = state.settings.sleepGuideHours;
  const head = `<header class="page-head"><p class="eyebrow">${L('Records', '記録')}</p><h1>${L('Sleep', '睡眠')}</h1></header>`;
  // “Add a past night” opens an empty record for the latest morning without one, never an existing record.
  const free = latestFreeDate(t);
  const addBtn = `<button class="btn-quiet add-past" data-action="edit" data-date="${free}">${L('Add a past night', '過去の睡眠を追加')}</button>`;
  if (!Object.keys(state.records).length) {
    return `${head}
    <section class="card sleep-empty">
      <h2>${L('No sleep records yet', 'まだ睡眠記録がありません')}</h2>
      <ol class="steps">
        <li>${L('At night, tap <strong>Good night</strong> when you go to bed.', '夜、布団に入るときに<strong>「おやすみ」</strong>をタップ。')}</li>
        <li>${L('In the morning, tap <strong>Good morning</strong> when you get up.', '朝、起きたら<strong>「おはよう」</strong>をタップ。')}</li>
        <li>${L('Choose roughly how long it took you to fall asleep. Your estimated sleep appears.', '眠りにつくまでのおおよその時間を選ぶと、推定睡眠時間が出ます。')}</li>
      </ol>
      <p class="quiet">${L('You can also add nights you remember.', '覚えている夜の記録を、あとから追加することもできます。')}</p>
      <button class="btn-primary" data-action="edit" data-date="${t}">${L('Add a past night', '過去の睡眠を追加')}</button>
    </section>
    <section class="card">
      <h2>${L('Calendar', 'カレンダー')}</h2>
      ${calendar()}
    </section>
    ${sleepNotes(g)}`;
  }
  const st = C.stats(state.records, t, days);
  // Last night itself is on Today (with its buttons); this tab starts with the averages, so the two screens look different.
  return `${head}
  ${averagesCard(t, g)}
  <section class="card">
    <div class="seg" role="tablist">
      <button role="tab" data-action="days" data-v="7" aria-selected="${days === 7}">${L('7 days', '7日間')}</button>
      <button role="tab" data-action="days" data-v="30" aria-selected="${days === 30}">${L('30 days', '30日間')}</button>
    </div>
    <h2>${L('Estimated sleep each night', '毎晩の推定睡眠時間')}</h2>
    <p class="quiet">${L(`Gold line: your guide (${g} h).`, `金色の線：目安（${g}時間）。`)}</p>
    <div class="chart-wrap" data-chart>${durationChart(state.records, t, days, g)}</div>
    <p class="chart-legend">${L('<i class="lg-fill"></i>estimated sleep <i class="lg-unsure"></i>range <i class="lg-bed-o"></i>time in bed (no estimate)', '<i class="lg-fill"></i>推定睡眠時間 <i class="lg-unsure"></i>推定の幅 <i class="lg-bed-o"></i>布団にいた時間（推定なし）')}</p>
    <h2>${L('Bedtime and wake-up', '就床・起床時刻の推移')}</h2>
    <p class="quiet">${L('Each bar runs from bedtime (top) to wake-up (bottom). Dashed lines: your planned times.', '棒の上端が就床、下端が起床。点線は予定の時刻。')}</p>
    <div class="chart-wrap" data-chart>${windowChart(state.records, t, days, state.settings)}</div>
    <div class="stats two">
      <div><p class="k">${L('Average bedtime', '平均就床時刻')}</p><p class="v">${st.meanBed == null ? '—' : C.minToHm(st.meanBed)}</p></div>
      <div><p class="k">${L('Average wake-up', '平均起床時刻')}</p><p class="v">${st.meanWake == null ? '—' : C.minToHm(st.meanWake)}</p></div>
    </div>
    <h2>${L('Wake-up time and your target', '目標起床時刻と実際の起床時刻')}</h2>
    <p class="quiet">${L(`Dashed line: your target (${state.settings.wakeTime}). Filled dots: weekdays. Open dots: weekends.`, `点線：目標起床時刻（${state.settings.wakeTime}）。塗りの点：平日、白抜きの点：休日。`)}</p>
    <div class="chart-wrap" data-chart>${wakeChart(state.records, t, days, state.settings)}</div>
    <div id="chart-detail" class="chart-detail" aria-live="polite"><p class="quiet">${L('Tap a day on a chart to see the details.', 'グラフの日付をタップすると詳細を表示します。')}</p></div>
  </section>
  ${rhythmCard()}
  <section class="card">
    <h2>${L('Calendar', 'カレンダー')}</h2>
    ${calendar()}
    <div class="cal-actions"><button class="btn-quiet" data-action="edit" data-date="${t}">${L('Add or fix a record', '記録を追加・修正')}</button>${addBtn}</div>
  </section>
  ${sleepNotes(g)}`;
}

/** The latest morning, up to today, that has no record yet. */
function latestFreeDate(t) {
  for (let i = 0; i < 400; i++) { const d = C.addDays(t, -i); if (!state.records[d]) return d; }
  return t;
}

/** 7-day and 30-day averages of estimated sleep, each with a small bar against the guide. */
function averagesCard(t, g) {
  const row = (days) => {
    const a = C.sleepAverage(state.records, t, days);
    const st = C.guideStatus(a.est, g);
    const sum = a.est ? { inBed: null, est: a.est } : null;
    return `<div class="avg-row state-${st.state}">
      <p class="avg-h">${L(`Last ${days} days`, `直近${days}日間`)}<span class="avg-n">${a.nights ? L(`average of ${a.nights} night${a.nights === 1 ? '' : 's'}`, `${a.nights}日分の平均`) : ''}</span></p>
      ${a.est ? `<p class="avg-v">${bigRange(a.est)}</p>${sleepBarMini(sum, g)}`
        : `<p class="quiet">${a.recorded ? L('No night with an estimate in this period yet.', 'この期間には、推定睡眠時間の出ている記録がまだありません。') : L('No records in this period.', 'この期間の記録はありません。')}</p>`}
    </div>`;
  };
  const n = C.shortSleepNote(state.records, t, g);
  const week = n && n.kind === 'week'
    ? `<p class="short-note">${L(`Over the past 7 days, your estimated sleep averaged less than your ${g}-hour guide. An earlier night now and then may help.`, `直近7日間の推定睡眠時間の平均は、目安の${g}時間に届いていないようです。ときどき早めに休めるといいですね。`)}</p>`
    : '';
  return `<section class="card averages">
    <h2>${L('Average estimated sleep duration', '平均推定睡眠時間')}</h2>
    ${row(7)}${row(30)}
    ${week}
    <p class="quiet">${L('An estimate, not a measurement: worked out from your bedtime and wake-up taps and your answer about how long it took to fall asleep, the same way as each morning’s estimate. Nights with no estimate (no answer about falling asleep) and days without a record are left out, never counted as zero.', '実際の睡眠を測ったものではなく、記録から計算した推定値です。毎朝の推定睡眠時間と同じ方法（就床・起床の時刻と、寝つくまでの時間の回答）で求めた値を平均しています。寝つきの回答がなく推定できない夜と、記録のない日は、0時間とせず平均から除いています。')}</p>
  </section>`;
}

/** A thin version of the bar for averages. */
function sleepBarMini(s, g) {
  const guide = g * 60;
  const max = Math.max(600, Math.ceil(Math.max(s.est[1], guide + 90) / 60) * 60);
  const W = 340, x0 = 2, w = W - 4, by = 4, bh = 10;
  const x = (m) => x0 + (Math.min(Math.max(m, 0), max) / max) * w;
  const [lo, hi] = s.est;
  let m = `<rect class="sb-track" x="${x0}" y="${by}" width="${w}" height="${bh}" rx="5"/>`;
  if (lo == null) m += `<rect class="sb-fade" x="${x0}" y="${by}" width="${x(hi) - x0}" height="${bh}" rx="5"/>`;
  else m += `<rect class="sb-unsure" x="${x0}" y="${by}" width="${x(hi) - x0}" height="${bh}" rx="5"/><rect class="sb-fill" x="${x0}" y="${by}" width="${Math.max(bh, x(lo) - x0)}" height="${bh}" rx="5"/>`;
  if (hi < guide) m += `<rect class="sb-gap" x="${x(hi)}" y="${by + 0.5}" width="${x(guide) - x(hi)}" height="${bh - 1}" rx="4.5"/>`;
  m += `<line class="sb-guide" x1="${x(guide)}" x2="${x(guide)}" y1="0" y2="${by + bh + 4}"/>`;
  return `<svg class="sleep-bar mini" viewBox="0 0 ${W} ${by + bh + 4}" aria-hidden="true">${m}</svg>`;
}

/** Explanations, folded away so the numbers come first. */
function sleepNotes(g) {
  return `<section class="card notes">
    <details>
      <summary>${L('About these numbers', 'この数字について')}</summary>
      <p>${L('“In bed” is the time between your Good night and Good morning taps. “Estimated sleep” subtracts your own answer about how long it took to fall asleep, and any time you noted being awake. Neither is a measurement of actual sleep, which this app cannot detect. When there is no estimate, the app does not say whether you slept enough.', '「布団にいた時間」は、「おやすみ」と「おはよう」をタップした間の時間です。「推定睡眠時間」は、そこから寝つくまでにかかったと思う時間や、夜中に起きていた時間を差し引いた目安です。どちらも実際の睡眠を測ったものではありません。推定できない日は、足りたかどうかを判断しません。')}</p>
      <p>${L(`Your guide is ${g} hours. For reference, the Sleep Guide 2023 published by Japan’s Ministry of Health, Labour and Welfare suggests 8 to 10 hours for junior and senior high school students. This is general information, not medical advice. If a doctor has told you something different, follow your doctor.`, `目安は${g}時間に設定されています。参考：厚生労働省「健康づくりのための睡眠ガイド2023」では、中学・高校生は8〜10時間を参考にするとされています。一般的な情報であり、個別の医学的な指示ではありません。医師の指示がある場合はそちらを優先してください。`)}</p>
      <p>${L('If you are short of sleep, an earlier bedtime is the gentler fix. There is no need to get up earlier than your usual time.', '睡眠が足りないときは、起きる時刻を早めるのではなく、布団に入る時刻を少し早めるのがおすすめです。')}</p>
    </details>
  </section>`;
}

function calendar() {
  const [y, m] = state.calMonth.split('-').map(Number);
  const first = `${y}-${pad(m)}-01`;
  const startWd = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const t = today();
  let cells = '';
  for (let i = 0; i < startWd; i++) cells += '<span class="cal-cell empty"></span>';
  for (let d = 1; d <= len; d++) {
    const ymd = `${y}-${pad(m)}-${pad(d)}`;
    const r = state.records[ymd];
    const s = C.sleepSummary(r);
    const future = ymd > t;
    const val = r ? (s.inBed != null ? (Math.round(s.inBed / 30) / 2).toFixed(1) : '·') : '';
    cells += `<button class="cal-cell${r ? ' has' : ''}${ymd === t ? ' today' : ''}" ${future ? 'disabled' : `data-action="edit" data-date="${ymd}"`} aria-label="${ymd}${r ? `, ${C.fmtDuration(s.inBed)} in bed` : ', no record'}">
      <span class="d">${d}</span><span class="h">${val}</span></button>`;
  }
  const prev = C.addDays(first, -1).slice(0, 7);
  const next = C.addDays(`${y}-${pad(m)}-${pad(len)}`, 1).slice(0, 7);
  return `<div class="cal-head">
      <button class="icon-btn" data-action="cal" data-v="${prev}" aria-label="${T('Previous month', '前の月')}">‹</button>
      <p>${isJa() ? `${y}年${m}月` : `${MONTHS[m - 1]} ${y}`}</p>
      <button class="icon-btn" data-action="cal" data-v="${next}" aria-label="${T('Next month', '次の月')}" ${next > t.slice(0, 7) ? 'disabled' : ''}>›</button>
    </div>
    <div class="cal-grid">${(isJa() ? JA_WD : ['S', 'M', 'T', 'W', 'T', 'F', 'S']).map((w) => `<span class="cal-wd">${w}</span>`).join('')}${cells}</div>
    <p class="quiet">${L('Numbers are hours in bed, to the nearest half hour. Tap a day to add or edit.', '数字は布団にいた時間（30分単位）。日付をタップして追加・編集。')}</p>`;
}

function chartDetail(date) {
  const r = state.records[date];
  const d = longDate(date);
  if (!r) return `<p><strong>${L(d.en, d.ja)}</strong></p><p class="quiet">${L('No record.', '記録なし。')}</p><button class="link" data-action="edit" data-date="${date}">${L('Add', '追加')}</button>`;
  const s = C.sleepSummary(r);
  const est = estimateText(s);
  return `<p><strong>${L(d.en, d.ja)}</strong></p>
    <p>${est ? L(`Estimated sleep: ${est.en}`, `推定睡眠時間：${est.ja}`) : L('Estimated sleep: not available', '推定睡眠時間：推定なし')}</p>
    <p class="quiet">${Number.isFinite(r.bedAt) ? hm(r.bedAt) : '—'} → ${hm(r.wakeAt)} · ${L(`${C.fmtDuration(s.inBed)} in bed`, `布団にいた時間 ${s.inBed == null ? '—' : jaDur(s.inBed)}`)}</p>
    <button class="link" data-action="edit" data-date="${date}">${L('Edit', '編集')}</button>`;
}

/* ----------------------------------------------------------------- quotes */
function viewQuotes() {
  const favs = state.favorites.map(findEntry).filter(Boolean);
  const t = today();
  const start = state.quotes.startDate;
  const pos = C.calendarPosition(t, start, state.quotes.entries);
  const shown = Math.min(Math.max(0, C.diffDays(start, t)), state.quotes.entries.length - 1);
  const past = [];
  for (let i = shown; i >= 0; i--) past.push(C.addDays(start, i));
  const item = (e, date) => `<li><button class="q-item" data-action="open-quote" data-id="${e.id}" ${date ? `data-date="${date}"` : ''}>
      <span class="q-text">${esc(listText(e))}</span>
      <span class="q-meta">${e.type === 'quote' ? esc(authorName(e)) + (e.summary ? L(' (summary)', '（要約）') : '') : T('This app', 'このアプリ')}${date ? ` · ${shortDate(date)}` : ''}</span>
    </button></li>`;
  return `<header class="page-head"><p class="eyebrow">${L('Words', 'ことば')}</p><h1>${L('Quotes', '名言')}</h1></header>
  ${mineCard()}
  <section class="card">
    <h2>${L('Favorites', 'お気に入り')}</h2>
    ${favs.length ? `<ul class="q-list">${favs.map((e) => item(e)).join('')}</ul>` : `<p class="quiet">${L('Tap the bookmark on a quote to keep it here.', '名言のしおりをタップすると、ここに保存されます。')}</p>`}
  </section>
  <section class="card">
    <h2>${pos.ended ? L(`All ${past.length} pages`, `日めくり全${past.length}ページ`) : L('Past days', 'これまでの日めくり')}</h2>
    <ul class="q-list">${past.map((d) => item(state.quotes.entries[C.diffDays(start, d)], d)).join('')}</ul>
    <p class="quiet">${pos.ended
      ? L(`The daily calendar ran from ${shortDate(start)} to ${shortDate(pos.lastDate)}. Every page stays here.`, `日めくりは ${shortDate(start)} から ${shortDate(pos.lastDate)} まででした。すべてのページをここで読めます。`)
      : L('A new one appears each morning. Future pages stay closed.', '毎朝1つずつ増えていきます。先の分は開けません。')}</p>
  </section>`;
}

/* -------------------------------------------------------- your own quotes */
/** "— author, source" under one of your own quotes (empty when neither is filled in). */
function mineByline(q) {
  const src = q.source ? (isJa() ? `『${esc(q.source)}』` : `<cite>${esc(q.source)}</cite>`) : '';
  if (!q.author && !src) return '';
  return `<p class="mine-by">— ${esc(q.author)}${q.author && src ? (isJa() ? ' ' : ', ') : ''}${src}</p>`;
}

/** Your own quotes, newest first, always readable in full on the Quotes tab. */
function mineCard() {
  const list = [...state.mine].reverse();
  return `<section class="card mine">
    <h2>${L('My quotes', '自分の名言')}</h2>
    ${list.length
      ? `<ul class="mine-list">${list.map((q) => `<li>
          <blockquote>${esc(q.text)}</blockquote>
          ${mineByline(q)}
          ${q.memo ? `<p class="mine-memo">${esc(q.memo)}</p>` : ''}
          <button class="link small" data-action="edit-mine" data-id="${q.id}">${L('Edit', '編集')}</button>
        </li>`).join('')}</ul>`
      : `<p class="quiet">${L('Words you come across and want to keep. They are saved on this device only.', '出会って残しておきたい言葉を、ここに書きとめておけます。この端末の中にだけ保存されます。')}</p>`}
    <button class="btn-quiet" data-action="add-mine">${L('Add a quote', '名言を追加')}</button>
  </section>`;
}

function openMine(id) {
  const q = id ? state.mine.find((x) => x.id === id) : null;
  if (id && !q) return;
  const dlg = $('#editor');
  dlg.innerHTML = `<form method="dialog" data-form="mine" data-id="${q ? q.id : ''}" class="editor">
    <h2>${q ? L('Edit quote', '名言を編集') : L('Add a quote', '名言を追加')}</h2>
    <label class="row">${L('Words', 'ことば')} <textarea name="text" rows="4" maxlength="600" required>${q ? esc(q.text) : ''}</textarea></label>
    <label class="row">${L('Who said it (optional)', '言った人（任意）')} <input type="text" name="author" maxlength="80" autocomplete="off" value="${q ? esc(q.author) : ''}"></label>
    <label class="row">${L('Source (optional)', '出典（任意）')} <input type="text" name="source" maxlength="120" autocomplete="off" value="${q ? esc(q.source) : ''}"></label>
    <label class="row">${L('Note (optional)', 'メモ（任意）')} <textarea name="memo" rows="3" maxlength="600" placeholder="${T('Why you chose it, where you found it…', '選んだ理由、見つけた場所など')}">${q ? esc(q.memo) : ''}</textarea></label>
    <p class="form-error" role="alert"></p>
    <div class="dlg-actions">
      ${q ? `<button type="button" class="btn-quiet danger" data-action="delete-mine" data-id="${q.id}">${L('Delete', '削除')}</button>` : '<span></span>'}
      <span class="gap"></span>
      <button type="button" class="btn-quiet" data-action="close-dialog">${L('Cancel', 'キャンセル')}</button>
      <button type="submit" class="btn-primary small" value="save">${L('Save', '保存')}</button>
    </div>
  </form>`;
  dlg.showModal();
}

function saveMineForm(form) {
  const f = new FormData(form);
  const old = state.mine.find((x) => x.id === form.dataset.id);
  const q = { id: form.dataset.id || S.newMineId(), added: old?.added, text: f.get('text'), author: f.get('author'), source: f.get('source'), memo: f.get('memo') };
  try {
    state.mine = S.putMine(state.mine, q);
  } catch (e) {
    $('.form-error', form).textContent = e.message === 'mine-full'
      ? T(`You can keep up to ${S.MAX_MINE} quotes.`, `保存できるのは${S.MAX_MINE}件までです。`)
      : T('Please write the words.', 'ことばを入力してください。');
    return;
  }
  $('#editor').close();
  render();
  toast(L('Saved.', '保存しました。'));
}

/* --------------------------------------------------------------- settings */
/** Under a plan that is switched on but waiting for the exam to be over: when it will appear. */
function waitNote(date) {
  const from = C.countdownShowsFrom(state.settings, C.ymdJST(now()), date);
  if (!from) return '';
  const [, m, d] = from.split('-').map(Number);
  return `<p class="quiet wait-note">${L(`Shown after the exam is over (from ${d} ${MONTHS[m - 1]}).`, `試験が終わってから表示されます（${m}月${d}日から）。`)}</p>`;
}

function viewSettings() {
  const s = state.settings;
  const exams = s.exams.map((e, i) => {
    const day = e.type === 'day';
    return `<fieldset class="exam">
      <legend>${P(e.en, e.ja)}</legend>
      <label class="row">${L('Name', '名前')} <input type="text" name="exam-name-${i}" value="${esc(isJa() ? e.ja || e.en : e.en)}" maxlength="80" autocomplete="off"></label>
      <label class="row">${L('Kind', '種類')} <select name="exam-type-${i}">
        <option value="exam" ${day ? '' : 'selected'}>${T('Exam', '試験')}</option>
        <option value="day" ${day ? 'selected' : ''}>${T('Important day', '大切な日')}</option>
      </select></label>
      <label class="row">${day ? L('Date', '日付') : L('First day', '初日')} <input type="date" name="exam-start-${i}" value="${e.start}"></label>
      <label class="row">${day ? L('Last day (if several days)', '最終日（数日続くとき）') : L('Last day', '最終日')} <input type="date" name="exam-end-${i}" value="${e.end === e.start && day ? '' : e.end}"></label>
      <label class="row switch">${L('Show', '表示する')} <input type="checkbox" name="exam-show-${i}" ${e.show ? 'checked' : ''}></label>
      ${e.show && day ? waitNote(e.start) : ''}
      <button class="link small danger" type="button" data-action="delete-countdown" data-i="${i}">${L('Remove this countdown', 'このカウントダウンを削除')}</button>
    </fieldset>`;
  }).join('');
  return `<header class="page-head"><p class="eyebrow">${L('Preferences', '')}</p><h1>${L('Settings', '設定')}</h1></header>
  <form class="card settings" data-form="lang" aria-label="${T('Display language', '表示言語')}">
    <h2>${L('Display language', '表示言語')}</h2>
    <div class="seg">
      <label><input type="radio" name="lang" value="ja" ${s.lang === 'ja' ? 'checked' : ''}><span lang="ja">日本語</span></label>
      <label><input type="radio" name="lang" value="en" ${s.lang === 'en' ? 'checked' : ''}><span lang="en">English</span></label>
    </div>
    <p class="quiet">${L('Switches straight away. Your sleep records and favorites are not affected.', '選ぶとすぐに切り替わります。睡眠記録やお気に入りはそのまま残ります。')}</p>
  </form>
  <form class="card settings" data-form="settings">
    <h2>${L('Your evening and morning', '夜と朝の予定')}</h2>
    <label class="row">${L('Bedtime', '就寝予定時刻')} <input type="time" name="bedtime" value="${s.bedtime}" required></label>
    <label class="row">${L('Wake-up time', '起床予定時刻')} <input type="time" name="wakeTime" value="${s.wakeTime}" required></label>
    <label class="row">${L('Rest mode begins', '休息モード開始')} <input type="time" name="restStart" value="${s.restStart}" required></label>
    <p class="quiet">${L('Night Mode starts at this time — about an hour before bed works well — and ends two hours before your wake-up time.', '夜のモードはこの時刻に始まり（就寝の1時間前くらいがおすすめ）、起床予定の2時間前に終わります。')}</p>
    <label class="row">${L('Sleep guide (hours)', '睡眠時間の目安（時間）')} <input type="number" name="sleepGuideHours" min="4" max="12" step="0.5" value="${s.sleepGuideHours}" inputmode="decimal"></label>
    <p class="quiet">${L('Reference: 8–10 hours for junior and senior high school students (MHLW Sleep Guide 2023). General information only; follow your doctor’s advice if you have any.', '参考：中学・高校生は8〜10時間（厚生労働省 睡眠ガイド2023）。一般的な情報です。医師の指示があればそちらを優先してください。')}</p>

    <h2>${L('Countdown', 'カウントダウン')}</h2>
    <label class="row switch">${L('Show the countdown', 'カウントダウンを表示')} <input type="checkbox" name="countdownVisible" ${s.countdownVisible ? 'checked' : ''}></label>
    ${exams}
    <p class="quiet">${L('Counted in Japan Standard Time. You can change the names and dates; they stay on this device. Please check the latest dates on the official websites (the Common Test: <a href="https://www.dnc.ac.jp/kyotsu/" target="_blank" rel="noopener noreferrer">DNC</a>; other exams: each university’s admission guidelines).', '日本時間で数えます。名前と日程は変更でき、この端末内にだけ保存されます。最新の日程は公式サイトで確認してください（共通テストは<a href="https://www.dnc.ac.jp/kyotsu/" target="_blank" rel="noopener noreferrer">大学入試センター</a>、ほかは各大学の募集要項）。')}</p>
    <fieldset class="exam">
      <legend>${P(s.results.en, s.results.ja)}</legend>
      <label class="row">${L('Name', '名前')} <input type="text" name="results-name" value="${esc(isJa() ? s.results.ja || s.results.en : s.results.en)}" maxlength="80" autocomplete="off"></label>
      <label class="row">${L('Date', '発表日')} <input type="date" name="results-date" value="${s.results.date}"></label>
      <label class="row switch">${L('Show', '表示する')} <input type="checkbox" name="results-show" ${s.results.show ? 'checked' : ''}></label>
      ${s.results.show ? waitNote(s.results.date) : ''}
      <p class="quiet">${L('Off unless you turn it on. It counts down to the day and disappears afterwards; the app never asks about the result.', '表示したいときだけオンにしてください（初期状態はオフ）。発表日まで数え、その翌日からは表示しません。結果を入力する欄はありません。')}</p>
    </fieldset>
    ${s.exams.length < S.MAX_COUNTDOWNS ? `<button class="btn-quiet" type="button" data-action="add-countdown">${L('Add a countdown', 'カウントダウンを追加')}</button>` : ''}
    <p class="quiet">${L('Exams: shown until the last exam is over. Important days (a birthday, a trip, any day you are looking forward to): shown until the day itself. Remember to press Save.', '試験：最後の試験が終わると表示されなくなります。大切な日（誕生日・旅行・楽しみな日など）：その日まで表示します。変更したら「保存」を押してください。')}</p>
    <button class="link small" type="button" data-action="reset-exams">${L('Restore the original dates', '日程を初期値に戻す')}</button>

    <div class="save-row"><button class="btn-primary" type="submit">${L('Save', '保存')}</button></div>
  </form>

  <section class="card">
    <h2>${L('Reminders', 'リマインダー')}</h2>
    <p>${L('This app does not send notifications: a web app cannot reliably notify you while it is closed. For a bedtime reminder, use your phone’s own tools — the Sleep schedule in the Health or Clock app on iPhone, or Bedtime mode in the Clock app on Android. Night Mode will be waiting when you open the app.', 'このアプリは通知を送りません（Webアプリは閉じているときに確実に通知できないため）。就寝のリマインダーには、iPhoneならヘルスケア／時計アプリの「睡眠」スケジュール、Androidなら時計アプリの「おやすみ時間モード」を使ってください。アプリを開けば夜のモードが表示されます。')}</p>
  </section>

  <section class="card">
    <h2>${L('Your data', 'データ')}</h2>
    <p class="quiet">${L('Sleep records, favorites, your own quotes and settings are stored only on this device; nothing is sent anywhere. Updating the app keeps them, but resetting the device or clearing website data erases them — export a backup now and then.', '睡眠記録・お気に入り・自分の名言・設定は、この端末内にだけ保存され、外部には送信されません。アプリを更新しても消えませんが、端末の初期化やWebサイトデータの削除で消えるので、ときどきエクスポートしてください。')}</p>
    <div class="btn-col">
      <button class="btn-quiet" data-action="export">${L('Export (JSON file)', 'エクスポート（JSONファイル）')}</button>
      <label class="btn-quiet file">${L('Import', 'インポート')}<input type="file" accept="application/json,.json" data-action="import" hidden></label>
      <button class="btn-quiet danger" data-action="delete-records">${L('Delete all sleep records', '睡眠記録をすべて削除')}</button>
      <button class="btn-quiet danger" data-action="delete-all">${L('Delete everything', 'すべてのデータを削除')}</button>
    </div>
  </section>
  <p class="center"><a class="link" href="#about">${L('About this app · Sources & credits', 'このアプリについて・出典')}</a></p>`;
}

/* ------------------------------------------------------------------ about */
function viewAbout() {
  const credits = Object.values(PLATES).filter((p) => p.photo);
  return `<header class="page-head"><p class="eyebrow">${L('About', 'このアプリについて')}</p><h1>${isJa() ? APP_NAME.ja : APP_NAME.en}</h1></header>
  <section class="card prose">
    ${isJa() ? '<p class="lead" lang="ja">よく眠り、<br>よく学べ。</p><p class="quote-en" lang="en">Sleep well, learn well.</p>' : '<p class="lead">Sleep well,<br>learn well.</p>'}
    <p>${L('Sleep is part of learning. What you learn during the day is sorted and strengthened while you sleep, and a rested mind thinks more clearly the next morning. This app puts the two side by side: a page of words from scientists, mathematicians and thinkers each day, with a picture from space or from mathematics, and a simple record of your sleep.', '眠ることも、学ぶことの一部です。昼に学んだことは眠っている間に整理され、休んだ頭は翌朝よく働きます。このアプリでは、科学者・数学者・思想家の言葉と、宇宙や数学の図版を毎日1ページずつ、そして睡眠の記録を、同じ場所に置いています。')}</p>
  </section>
  <section class="card prose">
    <h2>${L('About the words', 'ことばについて')}</h2>
    <p>${L('Quotations are checked against the original text — a published book, letter, lecture or journal — and link to a copy of that text. Where only a published translation, a biography that quotes the words, or an authoritative commentary could be checked, the note says so. Where the original was not in English, the translator is named; “translated for this app” means the translation is our own. Sayings reported by others are marked as such. Famous lines that could not be traced to an original text are not included. Words left out of a quotation are marked with an ellipsis (…), and the note says what was left out. Old spellings are kept as they appear in the source.', '引用は、原典（出版物・書簡・講演・日記）の本文と照合し、その本文へのリンクを付けています。出版された翻訳・伝記に引用された言葉・信頼できる解説でしか確かめられなかったものは、注にそう書いています。原文が英語以外の場合は訳者を明記し、「translated for this app」はこのアプリでの翻訳です。他人が伝えた言葉はその旨を記しています。原典までたどれなかった有名な言葉は載せていません。引用の一部を省いたところは省略記号（…）で示し、注に省いた内容を書いています。古い綴りは原典のままにしています。')}</p>
    <p>${L('Notes marked “A note from this app” are original to this app and are not attributed to anyone. A few pages summarise what someone said, or a passage of an old text, in our own words; they are marked “summary” and are not presented as quotations. Words from early Buddhist scriptures are introduced as old wisdom about life, not as a call to religious belief. The English has been checked carefully but has not been reviewed by a native-speaking editor.', '「このアプリからのひとこと」はこのアプリのオリジナルの言葉で、誰の言葉でもありません。発言や古い経典の内容をこのアプリでまとめた「要約」のページがいくつかあり、引用としては扱っていません。古い仏教経典の言葉は、信仰をすすめるためではなく、昔から伝わる人生の知恵として紹介しています。英文は注意して確認していますが、ネイティブの校閲は受けていません。')}</p>
  </section>
  <section class="card prose">
    <h2>${L('Words at night', '夜のことば')}</h2>
    <p>${L('Ten short lines on sleep, learning and memory, one each night in turn. They are marked as a person’s words, a paper title, a summary of research findings (written for this app), or words of this app.', '睡眠と学習・記憶についての10の言葉を、1晩に1つずつ順に表示します。実在の人物の言葉、論文のタイトル、研究の知見の要約（このアプリでまとめたもの）、このアプリの言葉を区別して示しています。')}</p>
    <ol class="credits">${state.night.messages.map((m) => `<li><strong>${esc(isJa() ? m.ja : m.text)}</strong> — ${esc(isJa() ? m.citeJa || m.cite : m.cite)}${m.source ? `. ${esc(m.source)}` : ''}${m.sourceUrl ? ` <a href="${esc(m.sourceUrl)}" target="_blank" rel="noopener noreferrer">${L('Source', '出典')}</a>` : ''}</li>`).join('')}</ol>
  </section>
  <section class="card prose">
    <h2>${L('Images', '画像')}</h2>
    <ul class="credits">
      ${credits.map((p) => `<li><strong>${esc(isJa() ? p.titleJa || p.title : p.title)}</strong> — ${esc(p.cap)}${isJa() ? `<span class="ja">${esc(p.ja)}</span>` : ''}</li>`).join('')}
      ${R.ROCKET_LIST.map((r) => `<li><strong>${esc(isJa() ? r.ja : r.en)}</strong> — ${r.date}. Photo: SpaceX. CC0 1.0. <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></li>`).join('')}
    </ul>
    <p class="quiet">${L('NASA images are generally not subject to copyright in the United States; they are used here following NASA’s media usage guidelines, with credit, and without suggesting NASA’s endorsement. Images from NASA’s Jet Propulsion Laboratory (Jupiter, Andromeda and others) are used under the JPL Image Use Policy. The image of the black hole in M87 is from ESO under the Creative Commons Attribution 4.0 licence (CC BY 4.0) and was cropped for this app. Other images were resized. Telescope images marked as processed are built from observation data — several filters combined, colours assigned to infrared or radio light, or an image reconstructed by computation.', 'NASAの画像は米国では原則として著作権の対象外です。NASAの利用ガイドラインに従い、クレジットを付けて使用しています（NASAが本アプリを推奨しているという意味ではありません）。NASAジェット推進研究所（JPL）の画像（木星・アンドロメダ銀河など）は、JPLの画像利用ポリシーに従っています。ブラックホール（M87）の画像はESOのもので、クリエイティブ・コモンズ 表示 4.0（CC BY 4.0）のライセンスにより、このアプリ用に切り抜いています。ほかの画像も縮小しています。「観測データを処理した画像」は、複数のフィルターの画像の合成、赤外線や電波への色の割り当て、計算による画像の再構成などで作られたものです。')}</p>
    <p>${L('The mathematical and chemical figures were computed for this app: the zeta function with mpmath, the Lorenz system with a Runge–Kutta integrator, the Mandelbrot set and Buddhabrot by direct iteration, and benzene from its measured bond lengths.', '数学・化学の図はこのアプリのために計算して描きました（ゼータ関数は mpmath、ローレンツ系はルンゲ＝クッタ法、マンデルブロ集合とブッダブロは反復計算、ベンゼンは実測の結合長から）。')}</p>
  </section>
  <section class="card prose">
    <h2>${L('Privacy and your records', 'プライバシーと記録の保存')}</h2>
    <p>${L('Your sleep records, favorites and settings are stored on this device. The app has no feature that sends what you enter anywhere, and no feature for sharing it with other devices. There are no accounts, no analytics, no advertising and no tracking. The app only goes online to fetch its own files (and when you tap a link to a source, or the one-time button that opens LINE).', '睡眠記録やお気に入り、設定は、この端末内に保存されます。入力内容を外部へ送信する機能や、他の端末と共有する機能はありません。アカウント登録・アクセス解析・広告・トラッキングもありません。通信するのは、このアプリ自身のファイルを読み込むとき（と、出典のリンクや、最初に一度だけ出る「LINEで伝える」をタップしたとき）だけです。')}</p>
    <p>${L('Updates to the app do not erase your records. They can be lost, though, if the device is reset, if the browser’s website data is cleared, or if the app is removed together with its data. Now and then, use Export in Settings to save a backup file; backups are made only when you choose to.', 'アプリを更新しても、記録は消えません。ただし、端末の初期化、ブラウザのWebサイトデータの削除、アプリをデータごと削除したときなどには、記録が失われることがあります。ときどき「設定」の「エクスポート」でバックアップのファイルを保存してください。書き出しは、自分で操作したときだけ行われます。')}</p>
    <p class="quiet">${L('On iPhone, the app on the Home Screen and the same page opened in Safari keep separate records. Open the app from the Home Screen icon.', 'iPhoneでは、ホーム画面に追加したアプリと、Safariで開いた同じページとで、記録の保存場所が別になります。記録はホーム画面のアイコンから開いて付けてください。')}</p>
  </section>`;
}

/* ============================================================ edit dialog */
function openEditor(date) {
  const r = state.records[date];
  const dlg = $('#editor');
  const bedDefault = r?.bedAt ?? C.localMs(C.addDays(date, -1), state.settings.bedtime);
  const wakeDefault = r?.wakeAt ?? C.localMs(date, state.settings.wakeTime);
  const lat = r?.latency ?? '';
  dlg.innerHTML = `<form method="dialog" data-form="edit" data-date="${date}" class="editor">
    <h2>${L(longDate(date).en, longDate(date).ja)}</h2>
    <p class="quiet">${r ? L('Records are filed under the morning you woke up.', '記録は起床した日の日付で保存されます。') : L('No record yet. Times are filled in from your usual schedule — change them to what actually happened.', 'まだ記録がありません。いつもの予定時刻が入っているので、実際の時刻に直してください。')}</p>
    <label class="row">${L('Went to bed', '就床')} <input type="datetime-local" name="bedAt" value="${toDtLocal(bedDefault)}"></label>
    <label class="row">${L('Got up', '起床')} <input type="datetime-local" name="wakeAt" value="${toDtLocal(wakeDefault)}" required></label>
    <fieldset class="lat">
      <legend>${L('Time to fall asleep (your guess)', '眠りにつくまでの時間（感覚で）')}</legend>
      ${C.latencyChoices(lat).map(([k, v]) => `<label class="chip-radio"><input type="radio" name="latency" value="${k}" ${lat === k ? 'checked' : ''}><span>${L(v.en, v.ja)}</span></label>`).join('')}
      <label class="chip-radio"><input type="radio" name="latency" value="" ${lat === '' ? 'checked' : ''}><span>${L('No answer', '未回答')}</span></label>
    </fieldset>
    <details ${r?.onsetAt != null || r?.awakeMin != null ? 'open' : ''}>
      <summary>${L('More detail (optional)', 'さらに詳しく（任意）')}</summary>
      <label class="row">${L('Fell asleep at', '寝ついた時刻')} <input type="datetime-local" name="onsetAt" value="${toDtLocal(r?.onsetAt)}"></label>
      <label class="row">${L('Awake during the night (min)', '夜中に起きていた時間（分）')} <input type="number" name="awakeMin" min="0" max="600" step="5" inputmode="numeric" value="${r?.awakeMin ?? ''}"></label>
    </details>
    <p class="form-error" role="alert"></p>
    <div class="dlg-actions">
      ${r ? `<button type="button" class="btn-quiet danger" data-action="delete-record" data-date="${date}">${L('Delete', '削除')}</button>` : '<span></span>'}
      <span class="gap"></span>
      <button type="button" class="btn-quiet" data-action="close-dialog">${L('Cancel', 'キャンセル')}</button>
      <button type="submit" class="btn-primary small" value="save">${L('Save', '保存')}</button>
    </div>
  </form>`;
  dlg.showModal();
}

function openQuote(id, date) {
  const e = findEntry(id);
  if (!e) return;
  const dlg = $('#editor');
  dlg.innerHTML = `<div class="editor">${renderQuote(e, { withPlate: true, label: date ? shortDate(date) : '', plateLabel: L('Daily picture', '日替わりの一枚') })}
    <div class="dlg-actions"><span class="gap"></span><button class="btn-quiet" data-action="close-dialog">${L('Close', '閉じる')}</button></div></div>`;
  dlg.showModal();
}

/* ================================================================ actions */
function goodNight(atMs) {
  state.pending = { bedAt: atMs ?? now() };
  S.savePending(state.pending);
  state.dayViewUntil = 0;
  state.morningUntil = 0;
  state.view = 'today';
  if (location.hash !== '#today' && location.hash !== '') location.hash = '#today';
  render();
}

function goodMorning() {
  const t = now();
  const date = C.ymdLocal(t);
  const existing = state.records[date];
  if (existing && !state.pending) {
    toast(L(`Already recorded: up at ${hm(existing.wakeAt)}.`, `記録済み：${hm(existing.wakeAt)} 起床`));
    return;
  }
  const { record } = C.morningRecord(state.pending, t, existing);
  S.putRecord(state.records, record);
  state.pending = null;
  S.savePending(null);
  state.dayViewUntil = 0;
  // Woken before Morning Mode begins: switch to the morning screen anyway.
  if (C.modeAt(C.clockMin(t), state.settings) === 'night') state.morningUntil = t + 30 * 60000;
  render();
  toast(L('Good morning. Recorded.', 'おはようございます。記録しました。'));
}

function bedtimeFromClock(hmStr) {
  const t = now();
  let ms = C.localMs(C.ymdLocal(t), hmStr);
  if (ms < t - 12 * 3600000) ms += 24 * 3600000;
  if (ms > t + 12 * 3600000) ms -= 24 * 3600000;
  return ms;
}

/** Change only the display language; everything else (records, favorites, other settings) stays as it is. */
function setLanguage(lang) {
  S.saveSettings({ ...state.settings, lang });
  state.settings = S.loadSettings();
  render();
  $('input[name=lang]:checked')?.focus();
}

function saveSettingsForm(form) {
  S.saveSettings(readSettingsForm(form));
  state.settings = S.loadSettings();
  render();
  toast(L('Saved.', '保存しました。'));
}

/** Settings as filled in on the form (not saved yet). */
function readSettingsForm(form) {
  const f = new FormData(form);
  const s = clone(state.settings);
  const oldBed = C.hmToMin(s.bedtime), oldRest = C.hmToMin(s.restStart);
  s.bedtime = f.get('bedtime');
  s.wakeTime = f.get('wakeTime');
  s.restStart = f.get('restStart');
  // If rest time was the default "one hour before bed" and only bedtime changed, keep them in step.
  if ((oldBed - oldRest + 1440) % 1440 === 60 && s.restStart === state.settings.restStart && s.bedtime !== state.settings.bedtime) {
    s.restStart = C.minToHm(C.hmToMin(s.bedtime) - 60);
  }
  s.sleepGuideHours = Number(f.get('sleepGuideHours'));
  s.countdownVisible = f.get('countdownVisible') === 'on';
  // A changed name is used in both languages (it is what he typed); an unchanged one keeps both.
  const named = (o, key) => {
    const v = String(f.get(key) || '').trim();
    return v && v !== (isJa() ? o.ja || o.en : o.en) ? { ja: v, en: v } : {};
  };
  s.exams = s.exams.map((e, i) => ({
    ...e,
    ...named(e, `exam-name-${i}`),
    type: f.get(`exam-type-${i}`) === 'day' ? 'day' : 'exam',
    start: f.get(`exam-start-${i}`) || e.start,
    end: f.get(`exam-end-${i}`) || f.get(`exam-start-${i}`) || e.start,
    show: f.get(`exam-show-${i}`) === 'on',
  }));
  s.results = { ...s.results, ...named(s.results, 'results-name'), date: f.get('results-date') || s.results.date, show: f.get('results-show') === 'on' };
  return s;
}

function saveEditForm(form) {
  const f = new FormData(form);
  const prevDate = form.dataset.date;
  const rec = {
    bedAt: fromDtLocal(f.get('bedAt')),
    wakeAt: fromDtLocal(f.get('wakeAt')),
    latency: f.get('latency') || null,
    onsetAt: fromDtLocal(f.get('onsetAt')),
    awakeMin: f.get('awakeMin') === '' ? null : Number(f.get('awakeMin')),
  };
  const errs = C.validateRecord(rec);
  if (Number.isFinite(rec.wakeAt) && rec.wakeAt > now() + 60000) errs.push('future');
  const newDate = Number.isFinite(rec.wakeAt) ? C.ymdLocal(rec.wakeAt) : null;
  if (newDate && newDate !== prevDate && state.records[newDate]) errs.push('date-taken');
  if (errs.length) {
    const msg = {
      'wake-missing': ['Please enter when you got up.', '起床時刻を入れてください。'],
      'wake-before-bed': ['Wake-up must be after bedtime. Check the dates as well as the times.', '起床は就床より後にしてください。日付も確認してください。'],
      'too-long': ['That is more than 20 hours in bed. Check the dates.', '床にいた時間が20時間を超えています。日付を確認してください。'],
      'onset-outside': ['“Fell asleep at” must be between bedtime and wake-up.', '寝ついた時刻は就床と起床の間にしてください。'],
      'awake-invalid': ['Time awake must be between 0 and 600 minutes.', '起きていた時間は0〜600分で入れてください。'],
      future: ['Wake-up time is in the future.', '起床時刻が未来になっています。'],
      'date-taken': ['There is already a record for that morning. Edit that one instead.', 'その朝にはすでに記録があります。そちらを編集してください。'],
    }[errs[0]] || ['Please check the entries.', '入力を確認してください。'];
    form.querySelector('.form-error').innerHTML = L(msg[0], msg[1]);
    return;
  }
  S.putRecord(state.records, rec, prevDate);
  $('#editor').close();
  render();
  toast(L('Saved.', '保存しました。'));
}

function exportData() {
  const blob = new Blob([JSON.stringify(S.exportAll(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sleep-well-learn-well-${TEST ? 'TEST-' : ''}backup-${today()}.json`;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!confirm(T('Import this file? Records for the same mornings will be replaced by the file’s version.', 'このファイルを読み込みますか？同じ日の記録はファイルの内容で置き換わります。'))) return;
    const { added, skipped } = S.importAll(data);
    state.settings = S.loadSettings();
    state.records = S.loadRecords();
    state.favorites = S.loadFavorites();
    state.mine = S.loadMine();
    render();
    toast(L(`Imported ${added} records${skipped ? ` (${skipped} skipped)` : ''}.`, `${added}件を読み込みました${skipped ? `（${skipped}件は不正なため除外）` : ''}。`));
  } catch (e) {
    if (e && e.message === 'test-file') toast(L('This file was exported in test mode, so it was not imported.', 'テストモードで書き出したファイルなので、読み込みませんでした。'));
    else toast(L('This file could not be read.', 'このファイルは読み込めませんでした。'));
  }
}

/* ----------------------------------------------------------- event wiring */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  const hit = ev.target.closest('.hit');
  if (hit && !el) {
    const box = $('#chart-detail');
    if (box) box.innerHTML = chartDetail(hit.dataset.date);
    document.querySelectorAll('.hit.sel').forEach((h) => h.classList.remove('sel'));
    document.querySelectorAll(`.hit[data-date="${hit.dataset.date}"]`).forEach((h) => h.classList.add('sel'));
    return;
  }
  if (!el || el.tagName === 'INPUT') return;
  const a = el.dataset.action;
  switch (a) {
    case 'good-night': return goodNight();
    case 'good-morning': return goodMorning();
    case 'undo-night':
      state.pending = null;
      S.savePending(null);
      return render();
    case 'night-time': {
      const f = $('#night-time');
      f.hidden = !f.hidden;
      if (!f.hidden) f.querySelector('input').focus();
      return;
    }
    case 'day-view':
      state.dayViewUntil = now() + 10 * 60000;
      return render();
    case 'toggle-ja': {
      const card = el.closest('.quote');
      const p = card.querySelector('.quote-ja');
      p.hidden = !p.hidden;
      el.setAttribute('aria-expanded', String(!p.hidden));
      return;
    }
    case 'fav': {
      const id = el.dataset.id;
      const on = !state.favorites.includes(id);
      state.favorites = on ? [...state.favorites, id] : state.favorites.filter((x) => x !== id);
      S.saveFavorites(state.favorites);
      document.querySelectorAll(`.fav[data-id="${id}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', String(on));
        b.innerHTML = bookmarkIcon(on);
      });
      toast(on ? L('Added to favorites.', 'お気に入りに追加しました。') : L('Removed from favorites.', 'お気に入りから外しました。'));
      return;
    }
    case 'latency': {
      const r = state.records[el.dataset.date];
      if (r) {
        r.latency = el.dataset.v;
        S.putRecord(state.records, r, el.dataset.date);
      }
      return render();
    }
    case 'skip-latency':
      sessionStorage.setItem('sapere.skipLatency', el.dataset.date);
      return render();
    case 'edit': return openEditor(el.dataset.date);
    case 'open-quote': return openQuote(el.dataset.id, el.dataset.date);
    case 'add-mine': return openMine();
    case 'edit-mine': return openMine(el.dataset.id);
    case 'delete-mine':
      if (confirm(T('Delete this quote?', 'この名言を削除しますか？'))) {
        state.mine = S.deleteMine(state.mine, el.dataset.id);
        $('#editor').close();
        render();
        toast(L('Deleted.', '削除しました。'));
      }
      return;
    case 'cheer': return cheer(el.dataset.act);
    case 'welcome-line': return S.finishWelcome(); // the link itself opens LINE
    case 'close-welcome':
      S.finishWelcome();
      state.welcome = false;
      return render();
    case 'undo-act': {
      const ymd = C.ymdJST(now());
      const u = St.undoAct(S.loadStudy(), ymd, el.dataset.act);
      S.saveStudy(ymd, u.acts, u.order, u.gold);
      render();
      return toast(L('Undone.', '取り消しました。'));
    }
    case 'skip-cheer': return playing?.skip();
    case 'close-cheer': return $('#cheer').close();
    case 'close-dialog': return $('#editor').close();
    case 'delete-record':
      if (confirm(T('Delete this record?', 'この記録を削除しますか？'))) {
        S.deleteRecord(state.records, el.dataset.date);
        $('#editor').close();
        render();
      }
      return;
    case 'days':
      state.chartDays = Number(el.dataset.v);
      return render();
    case 'cal':
      state.calMonth = el.dataset.v;
      return render();
    case 'add-countdown':
    case 'delete-countdown': {
      // Keep what has been typed on the form so far, then add or remove one countdown.
      const form = el.closest('form');
      const s = form ? readSettingsForm(form) : clone(state.settings);
      if (el.dataset.action === 'add-countdown') {
        s.exams.push({ id: `c${Date.now().toString(36)}`, type: 'day', ja: T('Countdown', 'カウントダウン'), en: T('Countdown', 'カウントダウン'), start: C.addDays(C.ymdJST(now()), 30), end: C.addDays(C.ymdJST(now()), 30), show: true });
      } else {
        const e = s.exams[Number(el.dataset.i)];
        if (!e || !confirm(T(`Remove “${e.en}”?`, `「${e.ja || e.en}」を削除しますか？`))) return;
        s.exams.splice(Number(el.dataset.i), 1);
      }
      S.saveSettings(s);
      state.settings = S.loadSettings();
      render();
      if (el.dataset.action === 'add-countdown') {
        const inputs = document.querySelectorAll('input[name^="exam-name-"]');
        const last = inputs[inputs.length - 1];
        if (last) { last.focus(); last.select(); }
      }
      return toast(el.dataset.action === 'add-countdown' ? L('Added. Set the name and date, then Save.', '追加しました。名前と日付を入れて「保存」を押してください。') : L('Removed.', '削除しました。'));
    }
    case 'reset-exams':
      // Dates of the original exams only: names typed, and countdowns added later, stay.
      state.settings.exams = state.settings.exams.map((e) => {
        const d = S.DEFAULT_EXAMS.find((x) => x.id === e.id);
        return d ? { ...e, start: d.start, end: d.end } : e;
      });
      state.settings.results = { ...state.settings.results, date: S.DEFAULT_RESULTS.date };
      S.saveSettings(state.settings);
      render();
      return toast(L('Dates restored.', '日程を戻しました。'));
    case 'export': return exportData();
    case 'delete-records':
      if (confirm(T('Delete all sleep records on this phone? This cannot be undone.', 'このスマートフォンの睡眠記録をすべて削除しますか？元に戻せません。'))) {
        S.deleteAllRecords();
        state.records = {};
        state.pending = null;
        render();
      }
      return;
    case 'delete-all':
      if (confirm(T('Delete all records, favorites, your own quotes and settings? This cannot be undone.', '記録・お気に入り・自分の名言・設定をすべて削除しますか？元に戻せません。'))) {
        S.deleteEverything();
        state.settings = S.loadSettings();
        state.records = {};
        state.pending = null;
        state.favorites = [];
        state.mine = [];
        render();
      }
      return;
  }
});

document.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList?.contains('hit')) {
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
});

document.addEventListener('change', (ev) => {
  if (ev.target.matches('input[type=file][data-action=import]') && ev.target.files[0]) importData(ev.target.files[0]);
  if (ev.target.matches('input[name=lang]')) setLanguage(ev.target.value);
});

document.addEventListener('submit', (ev) => {
  const form = ev.target;
  const kind = form.dataset.form;
  if (!kind) return;
  ev.preventDefault();
  if (kind === 'settings') saveSettingsForm(form);
  else if (kind === 'edit') saveEditForm(form);
  else if (kind === 'mine') saveMineForm(form);
  else if (kind === 'night-time') goodNight(bedtimeFromClock(new FormData(form).get('t')));
});

function route() {
  const v = location.hash.replace('#', '') || 'today';
  state.view = ['today', 'sleep', 'quotes', 'settings', 'about'].includes(v) ? v : 'today';
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// Re-render only when something the screen depends on has changed (mode, date),
// so typing in a form is never interrupted.
setInterval(() => {
  if (!$('#editor').open && !$('#cheer').open && renderKey() !== state.lastKey && !document.activeElement?.matches('input, select, textarea')) render();
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    state.records = S.loadRecords();
    state.pending = S.loadPending();
    render();
  }
});

/* ------------------------------------------------------------------ start */
async function loadJson(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(url);
  return r.json();
}

(async () => {
  try {
    [state.quotes, state.night] = await Promise.all([loadJson('data/quotes.json'), loadJson('data/night.json')]);
  } catch {
    $('#main').innerHTML = '<p class="card">Could not load the data files. If you opened index.html directly from a folder, please serve it over http (see README).</p>';
    return;
  }
  // Study support is an extra: without its file the rest of the app works as usual.
  state.study = await loadJson('data/study.json').catch(() => null);
  route();
})();

/*
 * Offline support and updates. A new version is fetched in the background (on start, and when the app
 * comes back to the screen) and used from the next launch. The page is never reloaded by itself, so
 * nothing being typed is lost. Records live in localStorage, which updates never touch.
 */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}
// Ask the browser to keep this app's data even when storage runs low (granted silently or not at all).
if (navigator.storage && navigator.storage.persist && !TEST) {
  navigator.storage.persisted().then((p) => p || navigator.storage.persist()).catch(() => {});
}
