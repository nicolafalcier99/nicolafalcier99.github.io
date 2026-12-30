{
const $ = id => document.getElementById(id), root = document.scrollingElement;
const still = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Photo wall and large view */
const flat = PHOTOS.flat();
let at = 0;
$('wall').innerHTML = PHOTOS.map(row => `<div class="row">${row.map(p => {
  const r = p[1] / p[2];
  return `<button style="--r:${r.toFixed(4)}" class="${r > 1 ? 'wide' : ''}" data-i="${flat.indexOf(p)}"><img data-src="img/${p[0]}.webp" width="${p[1]}" height="${p[2]}" alt="${p[3]}" loading="lazy"></button>`;
}).join('')}</div>`).join('');
/* The opening photo loads first, then the wall */
const fill = () => { for (const i of $('wall').querySelectorAll('img[data-src]')) { i.src = i.dataset.src; i.removeAttribute('data-src'); } };
const first = document.querySelector('.pagoda');
if (first.complete) fill(); else { first.onload = first.onerror = fill; setTimeout(fill, 6000); }
const show = i => { at = (i + flat.length) % flat.length; const p = flat[at]; $('big').src = `img/${p[0]}.webp`; $('big').alt = p[3]; $('cap').textContent = p[3]; };
$('wall').onclick = e => { const b = e.target.closest('button'); if (b) { show(+b.dataset.i); $('box').showModal(); } };
$('prev').onclick = () => show(at - 1);
$('next').onclick = () => show(at + 1);
$('shut').onclick = () => $('box').close();
$('big').onclick = () => $('box').close();
$('box').onkeydown = e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); };
let from = null;
$('box').addEventListener('touchstart', e => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
$('box').addEventListener('touchend', e => {
  if (!from) return; const x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1]; from = null;
  if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) show(at + (x < 0 ? 1 : -1));
});

/* One stream, many cuts */
$('six').insertAdjacentHTML('afterbegin', '<i></i>'.repeat(6));
$('reels').insertAdjacentHTML('afterbegin', '<i></i>'.repeat(24));

/* The easing curve: x1, y1, x2, y2, as in CSS cubic-bezier */
let c = [.7, 0, .2, 1];
const sets = { Smooth: [.7, 0, .2, 1], Linear: [0, 0, 1, 1], 'Slow start': [.9, 0, .8, .6], Overshoot: [.5, -.35, .3, 1.35] };
const bez = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
const ease = x => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { bez(t, c[0], c[2]) < x ? lo = t : hi = t; t = (lo + hi) / 2; } return bez(t, c[1], c[3]); };
const grabs = document.querySelectorAll('.grab');
const X = v => 40 + v * 320, Y = v => 300 - v * 200;
$('grid').setAttribute('d', [0, .25, .5, .75, 1].map(v => `M${X(v)} ${Y(0)}V${Y(1)}M${X(0)} ${Y(v)}H${X(1)}`).join(''));
$('presets').innerHTML = Object.keys(sets).map(k => `<button>${k}</button>`).join('');
const draw = () => {
  const [a, b, d, e] = c;
  $('curve').setAttribute('d', `M${X(0)} ${Y(0)}C${X(a)} ${Y(b)} ${X(d)} ${Y(e)} ${X(1)} ${Y(1)}`);
  $('arms').setAttribute('d', `M${X(0)} ${Y(0)}L${X(a)} ${Y(b)}M${X(1)} ${Y(1)}L${X(d)} ${Y(e)}`);
  for (const [n, x, y] of [[1, a, b], [2, d, e]]) { const h = $('h' + n); h.setAttribute('cx', X(x)); h.setAttribute('cy', Y(y)); grabs[n - 1].setAttribute('cx', X(x)); grabs[n - 1].setAttribute('cy', Y(y)); h.setAttribute('aria-valuenow', x.toFixed(2)); h.setAttribute('aria-valuetext', `${x.toFixed(2)}, ${y.toFixed(2)}`); }
  $('nums').textContent = `cubic-bezier(${c.map(v => +v.toFixed(2)).join(', ')})`;
  for (const b of $('presets').children) b.setAttribute('aria-pressed', sets[b.textContent].join() === c.join());
};
$('presets').onclick = e => { const s = sets[e.target.textContent]; if (s && e.target !== $('presets')) { c = [...s]; draw(); roll(); } };
for (const n of [0, 1]) {
  const h = $('h' + (n + 1)), g = grabs[n]; // g is the bigger, invisible area to grab
  const set = (x, y) => { c[n * 2] = clamp(x, 0, 1); c[n * 2 + 1] = clamp(y, -.45, 1.45); draw(); };
  g.onpointerdown = e => { g.setPointerCapture(e.pointerId); e.preventDefault(); h.focus({ preventScroll: true, focusVisible: false }); };
  g.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  g.onpointermove = e => { if (!g.hasPointerCapture(e.pointerId)) return; const r = $('graph').getBoundingClientRect(), k = 400 / r.width; set(((e.clientX - r.left) * k - 40) / 320, (300 - (e.clientY - r.top) * k) / 200); };
  g.onpointerup = () => roll();
  h.onkeydown = e => { const m = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key]; if (m) { e.preventDefault(); set(c[n * 2] + m[0], c[n * 2 + 1] + m[1]); roll(); } };
}
let ballRun = 0;
const roll = () => {
  const id = ++ballRun, w = $('ball').parentNode.clientWidth - 26, t0 = performance.now();
  if (still.matches) { $('ball').style.transform = `translateX(${w}px)`; return; }
  const step = t => { if (id !== ballRun) return; const p = clamp((t - t0) / 1100, 0, 1); $('ball').style.transform = `translateX(${ease(p) * w}px)`; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
const seen = new IntersectionObserver(es => { if (es[0].isIntersecting) roll(); }, { threshold: .6 });
seen.observe($('graph'));
draw();

/* The page timeline: every section is a clip, and scrolling moves the playhead */
const parts = [...document.querySelectorAll('[data-clip]')], colors = { start: ['#a9d1ff', '#101418'], photos: ['#3a4048', '#fff'], video: ['#fff', '#101418'], apps: ['#0068cc', '#fff'], about: ['#a9d1ff', '#101418'] };
$('clips').innerHTML = parts.map(s => `<a href="#${s.id}" draggable="false" style="--b:${colors[s.id][0]};--c:${colors[s.id][1]}">${s.dataset.clip}</a>`).join('');
const clips = [...$('clips').children];
let tops = [], max = 1, spots = [];
const measure = () => {
  max = Math.max(1, root.scrollHeight - innerHeight);
  tops = parts.map(s => s.getBoundingClientRect().top + scrollY);
  parts.forEach((s, i) => clips[i].style.setProperty('--w', Math.round(s.offsetHeight)));
  spots = clips.map(a => [a.offsetLeft, a.offsetWidth]);
  place();
};
const ends = i => i + 1 < tops.length ? tops[i + 1] : max;
const place = () => {
  const y = clamp(scrollY, 0, max); let i = tops.length - 1;
  while (i && y < tops[i] - 1) i--;
  const f = clamp((y - tops[i]) / Math.max(1, ends(i) - tops[i]), 0, 1);
  $('head').style.transform = `translateX(${spots[i][0] + f * spots[i][1]}px)`;
  clips.forEach((a, n) => n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
};
let jump = 0;
const goTo = y => {
  const id = ++jump, from = scrollY, t0 = performance.now(); y = clamp(y, 0, max);
  if (still.matches) return scrollTo(0, y);
  const step = t => { if (id !== jump) return; const p = clamp((t - t0) / 900, 0, 1); scrollTo(0, from + (y - from) * ease(p)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
const scrub = e => { const x = e.clientX - $('line').getBoundingClientRect().left; let i = spots.findIndex(s => x < s[0] + s[1] + 1); if (i < 0) i = spots.length - 1; const f = clamp((x - spots[i][0]) / spots[i][1], 0, 1); scrollTo(0, tops[i] + f * (ends(i) - tops[i])); };
let down = null, moved = false;
$('line').onpointerdown = e => { if (e.button) return; jump++; down = e.clientX; moved = false; };
addEventListener('pointermove', e => { if (down === null) return; if (Math.abs(e.clientX - down) > 5) moved = true; if (moved) scrub(e); });
addEventListener('pointerup', () => { down = null; });
addEventListener('pointercancel', () => { down = null; });
$('line').onclick = e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (!moved) goTo(tops[clips.indexOf(a)]); moved = false; };
for (const ev of ['wheel', 'touchstart']) addEventListener(ev, () => jump++, { passive: true });
addEventListener('scroll', place, { passive: true });
const sizes = new ResizeObserver(measure);
sizes.observe(document.body);
addEventListener('resize', measure);
measure();
}
