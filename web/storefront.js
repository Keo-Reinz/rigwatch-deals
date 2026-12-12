// Store-style home page behaviour: banner, carousels, tabs, reveals and count-ups.
// The deal desk script handles the breakdown panel, watch list, theme and search.
import './desk.js';

// Links and bookmarks made before this page took over the home page (/#all, /?gpu=..., /#score) go to the PC catalog.
if (location.pathname === '/') {
  const old = /^#(all|picks|board|score|hero)$/.test(location.hash), params = new URLSearchParams(location.search);
  if (old || ['q', 'budget', 'gpu', 'only', 'sort', 'vram', 'sec', 'band', 'src'].some(k => params.has(k))) location.replace('/pcs/' + location.search + location.hash);
}

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

// Count a number up from zero once it is on screen.
function countUp(el) {
  if (el.dataset.counted) return;
  el.dataset.counted = '1';
  const to = +el.dataset.countTo || 0, pre = el.dataset.prefix || '', fmt = n => pre + Math.round(n).toLocaleString('en-AU');
  if (reduced || to === 0) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = Math.min(1600, 700 + to * 4);
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
  el.textContent = fmt(0); requestAnimationFrame(step);
}

// Reveal blocks, medals and tools as they scroll in.
const seen = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    e.target.classList.add('in');
    if (e.target.matches('[data-rail]')) [...e.target.children].forEach(c => c.classList.add('in'));
    $$('[data-count-to]', e.target).forEach(countUp);
    if (e.target.matches('[data-count-to]')) countUp(e.target);
    seen.unobserve(e.target);
  }
}, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
$$('.sf-rv, .sf-medal, .sf-tool').forEach(el => { if (!el.closest('[data-hero]')) seen.observe(el); });
// Cards in a carousel all come in together when the carousel does, so the next card always peeks in.
$$('[data-rail]').forEach(rail => { [...rail.children].forEach((c, k) => c.style.setProperty('--i', Math.min(k, 6))); seen.observe(rail); });

// Banner: rotates every few seconds, pauses on hover, focus or the pause button, and swipes on touch screens.
(function banner() {
  const root = $('[data-hero]'); if (!root) return;
  const slides = $$('[data-slide]', root), tabs = $$('[data-go]', root);
  const enter = el => requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  if (slides.length < 2) { root.classList.add('is-single'); if (slides[0]) enter(slides[0]); $$('[data-count-to]', slides[0] || root).forEach(countUp); return; }
  let i = 0, held = false, hover = false;
  const pauseBtn = $('[data-hero-pause]', root);
  const sync = () => root.classList.toggle('is-paused', held || hover || document.hidden || reduced);
  function go(n) {
    const prev = i; i = (n + slides.length) % slides.length;
    if (prev === i) return;
    const old = slides[prev]; old.classList.remove('is-on'); old.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!old.classList.contains('is-on')) old.classList.remove('in'); }, 950);
    slides[i].classList.add('is-on'); slides[i].removeAttribute('aria-hidden'); enter(slides[i]);
    tabs.forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    // Restart the progress line on the new tab.
    const em = $('em', tabs[i]); if (em) { em.style.animation = 'none'; void em.offsetWidth; em.style.animation = ''; }
    $$('[data-count-to]', slides[i]).forEach(el => { delete el.dataset.counted; countUp(el); });
  }
  enter(slides[0]); $$('[data-count-to]', slides[0]).forEach(countUp);
  tabs.forEach((t, k) => {
    t.addEventListener('click', () => go(k));
    $('em', t)?.addEventListener('animationend', () => { if (k === i && !root.classList.contains('is-paused')) go(i + 1); });
  });
  $('[data-hero-prev]', root)?.addEventListener('click', () => go(i - 1));
  $('[data-hero-next]', root)?.addEventListener('click', () => go(i + 1));
  pauseBtn?.addEventListener('click', () => { held = !held; pauseBtn.setAttribute('aria-pressed', String(held)); pauseBtn.setAttribute('aria-label', held ? 'Play the banner' : 'Pause the banner'); sync(); });
  root.addEventListener('mouseenter', () => { hover = true; sync(); });
  root.addEventListener('mouseleave', () => { hover = false; sync(); });
  root.addEventListener('focusin', () => { hover = true; sync(); });
  root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) { hover = false; sync(); } });
  document.addEventListener('visibilitychange', sync);
  $('.sf-tabs', root)?.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); go(i + (e.key === 'ArrowRight' ? 1 : -1)); tabs[i].focus();
  });
  let x0 = null, y0 = 0;
  const stage = $('.sf-slides', root);
  stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { x0 = e.clientX; y0 = e.clientY; } });
  stage.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1));
  });
  sync();
})();

// Carousels: arrow buttons, edge fades and click-and-drag with a mouse.
$$('[data-rail-wrap]').forEach(wrap => {
  const rail = $('[data-rail]', wrap), prev = $('[data-rail-prev]', wrap), next = $('[data-rail-next]', wrap);
  if (!rail) return;
  const update = () => {
    const start = rail.scrollLeft <= 4, end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    if (prev) prev.disabled = start; if (next) next.disabled = end;
    wrap.classList.toggle('at-start', start); wrap.classList.toggle('at-end', end);
  };
  const page = dir => rail.scrollBy({ left: dir * rail.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' });
  prev?.addEventListener('click', () => page(-1));
  next?.addEventListener('click', () => page(1));
  rail.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update, { passive: true });
  wrap.updateRail = update;
  update();
  let down = null, moved = false;
  rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = { x: e.clientX, left: rail.scrollLeft }; moved = false; });
  addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add('is-dragging'); }
    if (moved) rail.scrollLeft = down.left - dx;
  });
  addEventListener('pointerup', () => { if (!down) return; down = null; setTimeout(() => rail.classList.remove('is-dragging'), 0); });
  rail.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  rail.addEventListener('dragstart', e => e.preventDefault());
});

// Tab groups: deal shelves and the range explorer.
function tabGroup(buttons, panelOf, onShow) {
  const show = btn => {
    buttons.forEach(b => { const on = b === btn; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; panelOf(b).hidden = !on; });
    onShow?.(btn);
  };
  buttons.forEach((b, k) => {
    b.tabIndex = k === 0 ? 0 : -1;
    b.addEventListener('click', () => show(b));
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); const n = buttons[(k + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length]; n.focus(); show(n);
    });
  });
  return show;
}
(function shelfTabs() {
  const buttons = $$('[data-shelf]'); if (!buttons.length) return;
  const ink = $('.sf-tab-ink');
  const place = btn => { if (!ink) return; ink.style.width = btn.offsetWidth + 'px'; ink.style.transform = `translateX(${btn.offsetLeft}px)`; };
  const show = tabGroup(buttons, b => $('#shelf-' + b.dataset.shelf), btn => {
    place(btn);
    const panel = $('#shelf-' + btn.dataset.shelf);
    panel.updateRail?.();
    $$('.sf-prod', panel).forEach((card, k) => { card.classList.remove('in'); card.style.setProperty('--i', k); requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('in'))); });
  });
  place(buttons[0]);
  addEventListener('resize', () => place(buttons.find(b => b.getAttribute('aria-selected') === 'true') || buttons[0]), { passive: true });
  void show;
})();
tabGroup($$('[data-range]'), b => $('#range-' + b.dataset.range), btn => {
  $$('.sf-chip', $('#range-' + btn.dataset.range)).forEach((c, k) => { c.style.setProperty('--i', k); c.classList.remove('in'); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in'))); });
});
$$('.sf-range:not([hidden]) .sf-chip').forEach((c, k) => { c.style.setProperty('--i', k); c.classList.add('in'); });

// A gentle 3D tilt on the banner pictures, mouse only.
if (fine && !reduced) $$('[data-tilt]').forEach(el => {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg'); el.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg');
  });
  el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
});
