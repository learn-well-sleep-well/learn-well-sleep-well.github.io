// よく眠り、よく学べ。(Sleep Well, Learn Well.) — the celebration: a launch, a landing, then the words of Horace.
// Real photographs by SpaceX, released under CC0 (checked on Wikimedia Commons, 24 Dec 2026). No sound.

const commons = (f) => `https://commons.wikimedia.org/wiki/File:${f}`;
export const ROCKETS = {
  launch: [
    { key: 'falcon-heavy', src: 'images/rocket-falcon-heavy.webp', date: '2018-02-06', en: 'Falcon Heavy, first launch', ja: 'ファルコンヘビー 初打ち上げ', url: commons('Falcon_Heavy_Demo_Mission_(40126461851)_-_cropped.jpg') },
    { key: 'dscovr', src: 'images/rocket-dscovr.webp', date: '2015-02-11', en: 'Falcon 9 carrying DSCOVR, launched just before sunset', ja: 'ファルコン9 日没直前の打ち上げ（DSCOVR）', url: commons('Launch_of_Falcon_9_carrying_DSCOVR_(16698990295).jpg') },
    { key: 'crs11', src: 'images/rocket-crs11.webp', date: '2017-06-03', en: 'Falcon 9 lifting off on the CRS-11 mission', ja: 'ファルコン9 の打ち上げ（CRS-11）', url: commons('Lift-off_of_CRS-11_Falcon_9.jpg') },
  ],
  landing: [
    { key: 'b1029', src: 'images/rocket-b1029.webp', date: '2017-01-14', en: 'Falcon 9 booster B1029 landing after the Iridium NEXT launch', ja: 'ファルコン9 ブースター B1029 の着陸（イリジウムNEXT）', url: commons('Falcon_9_Booster_1029.1_Landing.jpg') },
    { key: 'droneship', src: 'images/rocket-droneship.webp', date: '2016-04-08', en: 'Falcon 9 first stage landing on a droneship after launching CRS-8 (cropped)', ja: 'ファルコン9 第1段の無人船への着陸（CRS-8、切り抜き）', url: commons('Falcon_9_first_stage_landing_on_Droneship.jpg') },
  ],
};
export const ROCKET_LIST = [...ROCKETS.launch, ...ROCKETS.landing];

/** One launch and one landing. Six different pairs in six days; the second tap of a day gets the next pair. */
export function pickScenes(dayNo, nth = 0) {
  const n = dayNo + nth;
  return { launch: ROCKETS.launch[n % ROCKETS.launch.length], landing: ROCKETS.landing[n % ROCKETS.landing.length] };
}

/** How long each photograph stays, in milliseconds. */
export const SHOT_MS = 3500;

/** Load both photographs ahead of time, so the button starts at once. */
export function preload(scenes) {
  for (const s of [scenes.launch, scenes.landing]) new Image().src = s.src;
}

/**
 * Runs the steps by changing dlg.dataset.step: launch → landing → words (the rest is CSS; with reduced
 * motion there is no zoom or fade). If a photograph cannot be loaded, the words are shown straight away.
 */
export function playScenes(dlg) {
  let timer = 0, over = false;
  const words = () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    dlg.dataset.step = 'words';
  };
  const imgs = [...dlg.querySelectorAll('.rk')];
  dlg.dataset.step = 'wait';
  const ready = Promise.all(imgs.map((i) => i.decode()));
  const tooSlow = new Promise((_, no) => { timer = setTimeout(() => no(new Error('slow')), 4000); });
  Promise.race([ready, tooSlow]).then(() => {
    clearTimeout(timer);
    if (over) return;
    dlg.dataset.step = 'launch';
    timer = setTimeout(() => {
      dlg.dataset.step = 'landing';
      timer = setTimeout(words, SHOT_MS);
    }, SHOT_MS);
  }).catch(words);
  return { skip: words, stop: () => { over = true; clearTimeout(timer); } };
}
