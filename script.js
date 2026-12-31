'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* BAR: a line under it once the page has scrolled, and a mark on the section you are in */
const bar = $('.bar'), links = $$('.sections a'), sections = $$('main>section');
const here = () => { // the last section that reached the upper third. At the end of the page the lower ones can't: then the one a link asked for, or the last
  const top = s => s.getBoundingClientRect().top;
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) return sections.find(s => `#${s.id}` === location.hash && top(s) >= bar.offsetHeight - 1) || sections.at(-1);
  return sections.findLast(s => top(s) <= innerHeight / 3) || sections[0];
};
const mark = () => {
  bar.classList.toggle('lined', scrollY > 0);
  const { id } = here();
  for (const a of links) a.hash === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
};
for (const type of ['scroll', 'resize', 'hashchange']) addEventListener(type, mark, { passive: true });
mark();

/* BAR: its Email button stays away while an email link of the page itself is on screen */
const onScreen = new Set();
const watch = new IntersectionObserver(list => {
  for (const e of list) onScreen[e.isIntersecting ? 'add' : 'delete'](e.target);
  $('.quick').hidden = onScreen.size > 0;
}, { rootMargin: `-${bar.offsetHeight}px 0px 0px` });
for (const a of $$('main a[href^="mailto:"]')) watch.observe(a);

/* BAR: titles, sentences and pictures below the first screen fade in once and rise a little (.wait in style.css).
   Only what is still below the screen waits. A link to a place on the page ends all waiting, so what it leads to is there at once */
const arrive = new IntersectionObserver(list => {
  for (const { target, isIntersecting, boundingClientRect } of list) {
    if (!isIntersecting && boundingClientRect.top > 0) { target.classList.add('wait'); continue; }
    arrive.unobserve(target);
    if (!target.classList.contains('wait')) continue;
    target.classList.remove('wait');
    if (isIntersecting && !still.matches) target.animate([{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], { duration: 600, easing: 'cubic-bezier(.2,.6,.2,1)' });
  }
  for (const e of $$('.wait')) if (e.getBoundingClientRect().bottom < 0) { e.classList.remove('wait'); arrive.unobserve(e); } // jumped over
});
const settle = () => {
  arrive.disconnect();
  for (const e of $$('.wait')) e.classList.remove('wait');
};
for (const section of sections.slice(1)) {
  for (const e of section.querySelectorAll('h2,h3,h2~p,h3~p')) arrive.observe(e);
  for (const e of section.querySelectorAll('picture')) arrive.observe(e.closest('.film,figure') || e.parentNode);
}
document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) settle(); }, true);

/* On a phone the opening photos are a strip. Arrow keys can move it, and its last photo loads once someone does anything */
const phone = matchMedia('(max-width:560px)'), strip = $('.strip');
const setStrip = () => phone.matches ? strip.tabIndex = 0 : strip.removeAttribute('tabindex');
phone.addEventListener('change', setStrip);
setStrip();
const all = e => { if (!e.target.closest?.('.open,#menu')) strip.classList.add('all'); }; // not for the menu: its own pictures go first
for (const type of ['pointerdown', 'keydown', 'scroll']) addEventListener(type, all, { capture: true, passive: true });

/* Ready before it's needed. The small menu pictures come after the first scroll, or when someone reaches for the button.
   While the menu is open, the large pictures come one by one, and at once the one someone reaches for.
   Nothing extra for people who save data */
const saving = navigator.connection?.saveData;
let small; // settles when the small pictures are here
const getSmall = priority => small ||= new Promise(done => document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'image', type: 'image/avif', href: 'img/b-menu.avif', fetchPriority: priority, onload: done, onerror: done })));
const getLarge = hash => { // a section starts with one or two pictures
  for (const img of [...$(hash).querySelectorAll('img')].slice(0, 2)) { img.fetchPriority = 'high'; img.loading = 'eager'; }
};
const getRest = async () => {
  for (const img of $$('main img')) {
    if (saving || !menu.matches(':popover-open')) return;
    if (!img.offsetWidth || img.complete && img.currentSrc) continue;
    img.loading = 'eager';
    await new Promise(done => img.onload = img.onerror = done);
  }
};
const wide = matchMedia('(min-width:981px)'); // BAR: no Menu button there, so no menu pictures either
for (const type of ['pointerover', 'focus']) $('.open').addEventListener(type, () => getSmall('high'), { once: true });
if (!saving && !wide.matches) addEventListener('scroll', () => setTimeout(getSmall, 600, 'low'), { once: true, passive: true });

/* BAR: in the menu too, mark where you are */
const menu = $('#menu'), middle = e => { const r = e.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - innerHeight / 2); };
menu.addEventListener('toggle', e => {
  if (e.newState !== 'open') return;
  getSmall('high').then(getRest);
  const title = $(`#menu .title[href="#${here().id}"]`), pictures = [...title.parentNode.querySelectorAll('[data-to]')].filter(a => a.offsetWidth);
  const target = a => document.getElementById(a.dataset.to);
  for (const a of $$('#menu [aria-current]')) a.removeAttribute('aria-current');
  title.setAttribute('aria-current', 'true');
  pictures.sort((a, b) => middle(target(a)) - middle(target(b)))[0]?.setAttribute('aria-current', 'true');
});

wide.addEventListener('change', () => menu.hidePopover()); // BAR: a turned tablet may have no Close button

for (const type of ['pointerover', 'focusin']) for (const e of [bar, menu]) e.addEventListener(type, e => { const a = e.target.closest('a[href^="#"]'); if (a) getLarge(a.hash); }); // BAR

/* On a slow line the small picture stands in, enlarged, until the large one is here */
const standIn = (a, img) => {
  const small = getComputedStyle(a), v = n => small.getPropertyValue(n), k = Math.max(img.offsetWidth / v('--a'), img.offsetHeight / 240);
  if (!k || img.complete && img.currentSrc) return;
  Object.assign(img.style, { backgroundImage: small.backgroundImage, backgroundSize: `${4224 * k}px ${240 * k}px`, backgroundPosition: `${-v('--p') * k}px 0` });
  for (const type of ['load', 'error']) img.addEventListener(type, () => { img.style.background = ''; }, { once: true });
};

/* A link in the menu closes it and then works like any other link. A pressed picture grows into its place on the page */
menu.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const img = a.dataset.to && $(a.hash).querySelector('img');
  if (img) standIn(a, img);
  if (!img || !document.startViewTransition || still.matches || e.ctrlKey || e.metaKey || e.shiftKey) return menu.hidePopover();
  e.preventDefault();
  a.style.viewTransitionName = 'pic';
  document.startViewTransition(async () => {
    a.style.viewTransitionName = '';
    menu.hidePopover();
    location.hash === a.hash ? $(a.hash).scrollIntoView() : location.hash = a.hash; // the same link twice: scroll again
    img.style.viewTransitionName = 'pic';
    if (img.complete) await Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 200))]);
  }).finished.finally(() => { img.style.viewTransitionName = ''; });
});
document.addEventListener('focusin', e => { // Tab past the last link: don't leave the page hidden behind the menu
  if (menu.matches(':popover-open') && !menu.contains(e.target) && !e.target.matches('.open')) menu.hidePopover();
});

/* The easing curve: x1, y1, x2, y2, as in CSS cubic-bezier. In the drawing 0 to 1 is 40 to 360 across and 300 to 100 up */
const c = [.7, 0, .2, 1], graph = $('#graph'), handles = $$('.handle'), grabs = $$('.grab');
const X = v => 40 + v * 320, Y = v => 300 - v * 200;
const bezier = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
const ease = x => { // find the t that belongs to x, then its height
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) { bezier(t, c[0], c[2]) < x ? lo = t : hi = t; t = (lo + hi) / 2; }
  return bezier(t, c[1], c[3]);
};
const draw = () => {
  const [x1, y1, x2, y2] = c, p1 = `${X(x1)} ${Y(y1)}`, p2 = `${X(x2)} ${Y(y2)}`;
  $('#curve').setAttribute('d', `M40 300C${p1} ${p2} 360 100`);
  $('#arms').setAttribute('d', `M40 300L${p1}M360 100L${p2}`);
  handles.forEach((h, i) => {
    const x = c[i * 2], y = c[i * 2 + 1];
    for (const e of [h, grabs[i]]) { e.setAttribute('cx', X(x)); e.setAttribute('cy', Y(y)); }
    h.setAttribute('aria-valuenow', x.toFixed(2));
    h.setAttribute('aria-valuetext', `${x.toFixed(2)}, ${y.toFixed(2)}`);
  });
};
let run = 0;
const roll = () => { // the dot moves once with the curve
  const id = ++run, start = performance.now();
  const step = now => {
    if (id !== run) return;
    const p = still.matches ? 1 : clamp((now - start) / 1100, 0, 1);
    $('#dot').setAttribute('cx', X(ease(p)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
const KEYS = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] };
handles.forEach((h, i) => {
  const set = (x, y) => { c[i * 2] = clamp(x, 0, 1); c[i * 2 + 1] = clamp(y, -.3, 1.3); draw(); };
  const g = grabs[i]; // a bigger, invisible circle to take hold of
  let was;
  g.addEventListener('pointerdown', e => { was = c.slice(i * 2, i * 2 + 2); g.setPointerCapture(e.pointerId); e.preventDefault(); h.focus({ preventScroll: true, focusVisible: false }); });
  g.addEventListener('pointercancel', () => set(...was)); // the finger was scrolling the page
  g.addEventListener('pointermove', e => {
    if (!g.hasPointerCapture(e.pointerId)) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(graph.getScreenCTM().inverse());
    set((p.x - 40) / 320, (300 - p.y) / 200);
  });
  g.addEventListener('pointerup', roll);
  h.addEventListener('keydown', e => {
    const m = KEYS[e.key];
    if (m) { e.preventDefault(); set(c[i * 2] + m[0], c[i * 2 + 1] + m[1]); roll(); }
  });
});
