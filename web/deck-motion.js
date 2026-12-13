const $ = selector => document.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function loadScript(name) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/' + name + '.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

function countUp(element, duration = 1.4) {
  const target = +element.dataset.count, suffix = element.dataset.suf || '';
  const value = { n: 0 };
  window.gsap.to(value, { n: target, duration, ease: 'power3.out', onUpdate: () => { element.textContent = Math.round(value.n) + suffix; } });
}

function decode(element) {
  if (!element) return;
  const final = element.textContent, chars = '01#/<>_$%ABCDEFX';
  let frame = 0; const total = 18;
  const timer = setInterval(() => {
    frame++; element.textContent = final.split('').map((ch, i) => ch === ' ' || i < frame / total * final.length ? ch : chars[Math.random() * chars.length | 0]).join('');
    if (frame >= total) { clearInterval(timer); element.textContent = final; }
  }, 40);
}

export async function animate(story) {
  await Promise.all([loadScript("gsap"), loadScript("lenis")]);
  await loadScript("ScrollTrigger");
  const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new window.Lenis({ lerp: .1, smoothWheel: true });
  window.lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from('.eyebrow', { y: 16, opacity: 0, duration: .8 })
    .from('.h1 .ln>span', { yPercent: 110, duration: 1.2, stagger: .1 }, '-=.5')
    .add(() => $('#hl')?.style.setProperty('--u', 1), '-=.6')
    .from('.lede', { y: 18, opacity: 0, duration: .9 }, '-=.9')
    .from('.ctas .btn', { y: 16, opacity: 0, duration: .8, stagger: .08 }, '-=.75')
    .from('#stats .stat', { opacity: 0, y: 18, duration: .8, stagger: .07, onStart: () => $$('#stats [data-count]').forEach(node => countUp(node)) }, '-=.6')
    .from('#radarPanel', { opacity: 0, scale: .94, y: 30, duration: 1.4 }, .2)
    .from('#legend button', { opacity: 0, y: 8, stagger: .03, duration: .5 }, '-=.8');
  $$('.reveal').forEach(el => gsap.fromTo(el, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 97%', once: true, onEnter: () => { el.classList.add('in'); $$('[data-count]', el).forEach(node => countUp(node, 1.2)); } } }));
  $$('.pick').forEach((el, k) => gsap.fromTo(el, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 1.1, delay: k * .1, ease: 'expo.out', scrollTrigger: { trigger: '#picksGrid', start: 'top 82%', once: true } }));
  $$('.kicker').forEach(kicker => ScrollTrigger.create({ trigger: kicker, start: 'top 90%', once: true, onEnter: () => decode(kicker.querySelector('em')) }));
  if (matchMedia('(min-width: 981px)').matches && story) {
    // No pin: the catalogue above changes height as people filter, which left a pinned stage floating over the cards.
    // The score builds up as the stage scrolls through the view instead.
    ScrollTrigger.create({ trigger: '#scoreStage', start: 'top 85%', end: 'bottom 55%', scrub: true, onUpdate: self => story.apply(self.progress) });
  } else if (story) {
    $$('.step').forEach(step => ScrollTrigger.create({ trigger: step, start: 'top 75%', once: true, onEnter: () => step.classList.add('on') }));
    ScrollTrigger.create({ trigger: '#bigDial', start: 'top 70%', once: true, onEnter: () => { const value = { p: 0 }; gsap.to(value, { p: 1, duration: 2.2, ease: 'power2.inOut', onUpdate: () => story.apply(value.p) }); } });
  }
  // Filtering, tabs and "Show more" change the page height: re-measure every scroll trigger when they do.
  { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 150); }).observe(document.querySelector('#main') || document.body); }
  gsap.to('#bigWord', { '--fill': '100%', duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: '.big-word', start: 'top 98%', once: true } });
  $$('.pick').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.querySelector('.pick-in')?.style.setProperty('--mx', px * 100 + '%'); el.querySelector('.pick-in')?.style.setProperty('--my', py * 100 + '%');
      el.style.transform = `perspective(900px) rotateY(${(px - .5) * 7}deg) rotateX(${(.5 - py) * 6}deg) translateY(-4px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
