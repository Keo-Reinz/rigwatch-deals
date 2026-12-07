// Adapted port from Rigwatch source/web/motion.js (0.1.0-beta.19).
// Only the lightweight public-card entrance effect is retained.
export function enableMotion(root=document) {
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  if(preference.matches||!('IntersectionObserver' in globalThis))return ()=>{};
  root.documentElement?.setAttribute('data-motion','on');
  const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('motion-visible');observer.unobserve(entry.target)}},{threshold:.08});
  root.querySelectorAll('.deal').forEach(card=>observer.observe(card));
  const stop=()=>{observer.disconnect();root.querySelectorAll('.deal').forEach(card=>card.classList.add('motion-visible'))};
  preference.addEventListener('change',()=>{if(preference.matches)stop()},{once:true});
  return stop;
}
