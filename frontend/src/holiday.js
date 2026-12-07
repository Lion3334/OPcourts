// December extras, drawn as 8-bit pixel art like the rest of the page:
//  - light snowfall across the screen
//  - snow piled on the tops of court cards (never on a card with another card directly above it)
//  - a Santa sleigh with three reindeer that flies across now and then
// The beach scene (scene.js) adds the Christmas lights and the snow on palms, towers and Perry's.

// Each piece can be switched off on its own (the preview page uses this).
export const holiday = { snow: true, drifts: true, lights: true, santa: true, cooldownMin: 10 };

// Shown from December 1 through January 6, or any time with ?holiday in the address.
export const isSeason = () => {
  const d = new Date(), m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6) || /[?&]holiday\b/.test(location.search);
};

export const rnd = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const OUT = '#8fa9bd', SNOW = '#ffffff', SHADE = '#cfdce8';
const pxSize = () => (document.documentElement.clientWidth >= 1000 ? 4 : 2);

// ---------- Santa ----------
const DEER = [
  [
    '............a.a..',
    '............aaa..',
    '...........BBB...',
    '.BBBBBBB...BBEBN.',
    '..BBBBBBBBBBBBB..',
    '..BBBBBBBBBBBB...',
    '..BBBBBBBBBBB....',
    '..bbbbbbbbb......',
    '..B.B.....B.B....',
    '..B.B.....B.B....',
    '.B..B.....B..B...',
  ],
  [
    '............a.a..',
    '............aaa..',
    '...........BBB...',
    '.BBBBBBB...BBEBN.',
    '..BBBBBBBBBBBBB..',
    '..BBBBBBBBBBBB...',
    '..BBBBBBBBBBB....',
    '..bbbbbbbbb......',
    '...B.B...B.B.....',
    '..B..B...B..B....',
    '.B...B...B...B...',
  ],
];
const SLEIGH = [
  '..........W.............',
  '.........RRR............',
  '........RRRRR...........',
  '........WWWWW...........',
  '........FFFFF...........',
  '........FWWWF...........',
  '..GGGG.RRWWWRR..........',
  '.GGGGGG.RRRRRRR.........',
  'MMMMMMMMMMMMMMMMMMMMMMM.',
  'MMMMMMMMMMMMMMMMMMMMMMMM',
  '.YYYYYYYYYYYYYYYYYYYYYY.',
  '..Y..Y..........Y..Y..YY',
  '.YYYYYYYYYYYYYYYYYYYYYY.',
];
const COL = { B: '#8b5a2b', b: '#e0c598', a: '#d2b076', E: '#2a2118', N: '#8b5a2b', W: '#ffffff', R: '#d9302a', F: '#f1c27d', G: '#3f8f46', M: '#b32d22', Y: '#e8b630' };
const ROPE = '#6b4a2b', NOSE = '#ff2d2d', LINE = '#2a2118';

// The whole team as a grid of colours (null = empty), with a 1-pixel dark outline.
function train(frame) {
  const DW = DEER[0][0].length, SW = SLEIGH[0].length, n = 3;
  const w = SW + n * DW, h = 15;
  const g = Array.from({ length: h }, () => Array(w).fill(null));
  SLEIGH.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') g[y + 1][x] = COL[c]; }));
  for (let i = 0; i < n; i++) {
    const rows = DEER[(frame + i) & 1], x0 = SW + i * DW, y0 = 3 - i;
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      g[y0 + y][x0 + x] = c === 'N' && i === n - 1 ? NOSE : COL[c];
    }));
    for (let x = x0 - 2; x < x0 + 2; x++) if (!g[y0 + 4][x]) g[y0 + 4][x] = ROPE;   // line back to the deer behind
  }
  const solid = (x, y) => y >= 0 && y < h && x >= 0 && x < w && g[y][x];
  const out = g.map(r => r.slice());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!g[y][x] && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) out[y][x] = LINE;
  }
  return out;
}

let flyNow = () => {};
export const flySanta = () => flyNow();

export function startHoliday(sky, piles, wrap) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sctx = sky.getContext('2d'), pctx = piles.getContext('2d');
  let P = pxSize(), W = 0, H = 0, flakes = [], santa = null, sparks = [], last = 0, raf = 0, frameNo = 0, timer = 0;

  // ----- snowfall (fixed to the screen) -----
  function sizeSky() {
    P = pxSize();
    W = Math.ceil(document.documentElement.clientWidth / P); H = Math.ceil(innerHeight / P);
    sky.width = W; sky.height = H;
    sky.style.width = W * P + 'px'; sky.style.height = H * P + 'px';
    const n = Math.round(W * H / 1000);
    flakes = Array.from({ length: n }, (_, i) => ({
      x: rnd(i, 1) * W, y: rnd(i, 2) * H, vy: (5 + rnd(i, 3) * 8) * 4 / P, sway: 0.6 + rnd(i, 4) * 1.4, ph: rnd(i, 5) * 6.28,
      amp: (2 + rnd(i, 6) * 4) * 4 / P, big: rnd(i, 7) > .8,
    }));
  }
  const px = (x, y, c, a = 1) => { sctx.globalAlpha = a; sctx.fillStyle = c; sctx.fillRect(x, y, 1, 1); };

  function drawFlake(f) {
    const x = Math.floor(f.x), y = Math.floor(f.y);
    const cells = f.big ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]];
    for (const [dx, dy] of cells) px(x + dx + 1, y + dy + 1, '#4a6a85', .35);   // soft shadow so flakes show on light ground
    for (const [dx, dy] of cells) px(x + dx, y + dy, '#ffffff');
  }

  function drawSanta(dt) {
    if (!santa) return;
    santa.x += santa.vx * dt;
    const t = santa.x / 22;
    const y = Math.round(santa.y + Math.sin(t) * 3);
    const g = train(frameNo >> 2);
    const w = g[0].length;
    g.forEach((row, cy) => row.forEach((c, cx) => {
      if (c) px(Math.round(santa.x) + (santa.dir > 0 ? cx : w - 1 - cx), y + cy, c);
    }));
    // a little trail of gold sparkle behind the sleigh
    if (frameNo % 2 === 0) {
      const bx = Math.round(santa.x) + (santa.dir > 0 ? 2 : w - 3);
      sparks.push({ x: bx + (Math.random() * 4 - 2), y: y + 8 + Math.random() * 6, life: 1 });
    }
    sparks.forEach(s => { s.life -= dt * .9; if (s.life > 0) px(Math.round(s.x), Math.round(s.y), s.life > .5 ? '#fff2a8' : '#e8b630', Math.min(1, s.life * 1.5)); });
    sparks = sparks.filter(s => s.life > 0);
    if ((santa.dir > 0 && santa.x > W + 4) || (santa.dir < 0 && santa.x < -w - 4)) { santa = null; sparks = []; }
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (ts - last < 40) return;                 // about 25 frames a second is plenty for pixel art
    const dt = Math.min(.1, (ts - last) / 1000); last = ts; frameNo++;
    sctx.clearRect(0, 0, W, H);
    if (holiday.snow) {
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += Math.cos(ts / 1000 * f.sway + f.ph) * f.amp * dt;
        if (f.y > H + 2) { f.y = -2; f.x = Math.random() * W; }
        drawFlake(f);
      }
    }
    if (holiday.santa) drawSanta(dt);
    sctx.globalAlpha = 1;
  }

  function fly() {
    if (santa || !holiday.santa) return;
    const dir = Math.random() < .5 ? 1 : -1, w = SLEIGH[0].length + 3 * DEER[0][0].length;
    const secs = 9;   // crosses the screen in about nine seconds on any device
    santa = { dir, x: dir > 0 ? -w : W, y: Math.round(H * (.1 + Math.random() * .22)), vx: dir * (W + w) / secs };
    try { localStorage.setItem('opSantaSeen', String(Date.now())); } catch { /* fine without it */ }
  }
  flyNow = fly;

  // Santa flies 5 seconds after the page opens, or at the first tap on the date picker or Weather Details, whichever comes first.
  // A visitor who saw him in the last 10 minutes skips that and gets him a minute or two later instead,
  // and after any flight he comes back only every minute and a half to three minutes while the page stays open.
  const TAPPED = '.picker, .wxd > summary';
  function onTap(e) { if (e.target.closest?.(TAPPED)) { removeEventListener('pointerdown', onTap, true); clearTimeout(timer); fly(); schedule(false); } }
  function schedule(first) {
    clearTimeout(timer);
    let seen = 0; try { seen = Number(localStorage.getItem('opSantaSeen')) || 0; } catch { /* ignore */ }
    const recent = Date.now() - seen < holiday.cooldownMin * 60 * 1000;
    let delay;
    if (first && !recent) { delay = 5; addEventListener('pointerdown', onTap, true); }
    else delay = first ? 60 + Math.random() * 60 : 90 + Math.random() * 90;
    timer = setTimeout(() => {
      removeEventListener('pointerdown', onTap, true);
      if (!document.hidden) fly();
      schedule(false);
    }, delay * 1000);
  }

  // ----- snow piled on court cards (page-sized, scrolls with the page) -----
  function drawPiles() {
    const pageH = Math.max(innerHeight, wrap.getBoundingClientRect().bottom + scrollY);
    const pw = Math.ceil(document.documentElement.clientWidth / P), ph = Math.ceil(pageH / P);
    piles.width = pw; piles.height = ph;
    piles.style.width = pw * P + 'px'; piles.style.height = ph * P + 'px';
    piles.parentElement.style.height = pageH + 'px';
    pctx.clearRect(0, 0, pw, ph);
    if (!holiday.drifts) return;
    const cards = [...document.querySelectorAll('[data-court] > article')].map(el => {
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY };
    });
    const put = (x, y, c) => { pctx.fillStyle = c; pctx.fillRect(x, y, 1, 1); };
    for (const a of cards) {
      // Start with the card's whole top edge, then cut out whatever sits directly above it.
      let free = [[a.l + 6, a.r - 6]];
      for (const b of cards) {
        if (b === a || b.b > a.t + 2 || b.b < a.t - 24) continue;
        free = free.flatMap(([s, e]) => (b.r <= s || b.l >= e ? [[s, e]] : [[s, Math.min(e, b.l)], [Math.max(s, b.r), e]]));
      }
      const ya = Math.round(a.t / P);
      for (const [s, e] of free) {
        if (e - s < 14) continue;
        const xa = Math.round(s / P), xb = Math.round(e / P);
        for (let x = xa; x <= xb; x++) {
          let h = 2 + (rnd(x, ya) > .65 ? 1 : 0) + (rnd(x >> 1, ya + 9) > .6 ? 1 : 0);
          const dEnd = Math.min(x - xa, xb - x);
          if (dEnd < 4) h = Math.max(1, Math.round(h * (dEnd + 1) / 5));
          put(x, ya - h, OUT);
          for (let y = ya - h + 1; y <= ya; y++) put(x, y, SNOW);
          if (h >= 2) put(x, ya + 1, SHADE);
          if (rnd(x, ya + 5) > .85) put(x, ya + 2, SHADE);
        }
      }
    }
  }

  let queued = 0;
  const redraw = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => { P = pxSize(); drawPiles(); }); };
  const onResize = () => { sizeSky(); redraw(); };
  addEventListener('resize', onResize);
  const ro = new ResizeObserver(redraw); ro.observe(wrap);
  const mo = new MutationObserver(redraw); mo.observe(wrap, { childList: true, subtree: true });
  document.fonts?.ready.then(redraw);
  holiday.redraw = redraw;
  sizeSky(); redraw();
  if (!reduce) { raf = requestAnimationFrame(frame); schedule(true); }
  else holiday.snow = holiday.santa = false;
  return () => { removeEventListener('resize', onResize); ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener('pointerdown', onTap, true); };
}
