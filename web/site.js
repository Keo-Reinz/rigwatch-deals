import { parseCommand } from './smart-search.js';
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && document.querySelector('.deal')) {
  import('./motion.js').then(m => m.enableMotion());
}
const get=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}};
const set=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const root=document.documentElement;
const requestedTheme=new URLSearchParams(location.search).get('theme');root.dataset.theme=['light','dark'].includes(requestedTheme)?requestedTheme:get('rw-theme','dark');
document.querySelector('[data-theme-toggle]')?.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';set('rw-theme',root.dataset.theme)});
const watches=get('rw-watch',{}), compare=get('rw-compare',[]);
const count=document.querySelector('#watch-count'); if(count)count.textContent=Object.keys(watches).length;
const cc=document.querySelector('#compare-count'); if(cc)cc.textContent=compare.length;
for(const b of document.querySelectorAll('[data-watch]')){const id=b.dataset.watch;b.textContent=watches[id]?'★':'☆';b.onclick=()=>{if(watches[id])delete watches[id];else watches[id]={price:+b.closest('[data-deal]').dataset.price,date:new Date().toISOString()};set('rw-watch',watches);b.textContent=watches[id]?'★':'☆';if(count)count.textContent=Object.keys(watches).length}}
for(const b of document.querySelectorAll('[data-compare]'))b.onclick=()=>{const id=b.dataset.compare;const i=compare.indexOf(id);if(i>=0)compare.splice(i,1);else if(compare.length<3)compare.push(id);set('rw-compare',compare);b.textContent=compare.includes(id)?'Selected':'Compare'};
const cards=[...document.querySelectorAll('[data-deal]')], query=document.querySelector('#query');
const params=new URLSearchParams(location.search); if(query)query.value=params.get('q')||'';if(document.querySelector('#filter-gpu'))document.querySelector('#filter-gpu').value=params.get('gpu')||'';if(document.querySelector('#filter-ram'))document.querySelector('#filter-ram').value=params.get('ram')||'';if(document.querySelector('#filter-drops'))document.querySelector('#filter-drops').checked=params.get('drops')==='1';if(document.querySelector('#sort'))document.querySelector('#sort').value=params.get('sort')||'score';
function filter(){if(!cards.length)return;const parsed=parseCommand(query?.value||'');const f=parsed.filters;const gpu=document.querySelector('#filter-gpu')?.value||'';const ram=+(document.querySelector('#filter-ram')?.value||0);const dropped=document.querySelector('#filter-drops')?.checked;for(const c of cards)c.hidden=!!((gpu&&c.dataset.gpu!==gpu)||(ram&&+c.dataset.ram<ram)||(dropped&&c.dataset.drops!=='true')||(f.priceMax&&+c.dataset.price>f.priceMax)||(f.priceMin&&+c.dataset.price<f.priceMin)||(f.gpus?.length&&!f.gpus.some(x=>c.dataset.gpu.toLowerCase()===x.replace('rtx ','RTX ').toLowerCase()))||(f.minRam&&+c.dataset.ram<f.minRam)||(f.gpuTiers?.includes('enthusiast')&&+c.dataset.score<70)||(f.gpuTiers?.includes('flagship')&&+c.dataset.score<84)||(f.q&&!c.textContent.toLowerCase().includes(f.q)));const sort=document.querySelector('#sort')?.value;if(sort){const grid=document.querySelector('#deal-grid');cards.sort((a,b)=>sort==='price'?+a.dataset.price- +b.dataset.price:sort==='newest'?b.dataset.id.localeCompare(a.dataset.id):+b.dataset.score- +a.dataset.score).forEach(c=>grid?.append(c))}const u=new URL(location.href);for(const [k,v] of [['q',query?.value],['gpu',gpu],['ram',ram||''],['drops',dropped?'1':''],['sort',sort==='score'?'':sort]]){if(v)u.searchParams.set(k,v);else u.searchParams.delete(k)}history.replaceState(null,'',u)}
if(query)query.addEventListener('input',filter);for(const x of ['#filter-gpu','#filter-ram','#filter-drops','#sort'])document.querySelector(x)?.addEventListener('change',filter);filter();
const guideButton = document.querySelector('#guide-submit');
if (guideButton) guideButton.onclick = async () => {
  const out = document.querySelector('#guide-picks');
  out.textContent = 'Finding PCs…';
  try {
    const [{ selectPcGuide }, response] = await Promise.all([import('./guide.js'), fetch('/guide.json')]);
    if (!response.ok) throw new Error();
    const picks = selectPcGuide(await response.json(), {
      budget: +document.querySelector('#guide-budget').value,
      resolution: document.querySelector('#guide-resolution').value,
      genre: document.querySelector('#guide-genre').value,
      refreshRate: +document.querySelector('#guide-refresh').value
    });
    out.replaceChildren();
    if (!picks.length) out.textContent = 'No PCs fit these choices. Try a higher budget or a lower screen target.';
    for (const { label, item, downside } of picks) {
      const card = document.createElement('article'), h = document.createElement('h2');
      const a = document.createElement('a'), down = document.createElement('p');
      h.textContent = label;
      a.href = '/deal/' + item.slug + '/';
      a.textContent = item.title + ' · $' + Number(item.price).toLocaleString('en-AU') +(item.extraDelivery ? ' plus delivery' : '');
      down.textContent = downside;
      card.append(h, a, down);
      out.append(card);
    }
  } catch {
    out.textContent = 'Could not load the guide. Please try again.';
  }
};
if(document.querySelector('#watch-items')){const items=await fetch('/deals.json').then(r=>r.json()),saved=get('rw-watch',{}),out=document.querySelector('#watch-items');for(const [id,entry] of Object.entries(saved)){const item=items.find(x=>x.id===id),article=document.createElement('article'),p=document.createElement('p');if(item){const a=document.createElement('a');a.href=`/deal/${String(id).replace(/^v1\|/,'').replace(/\|0$/,'').replace(/[^A-Za-z0-9]+/g,'-')}/`;a.textContent=item.title;article.append(a);p.textContent=`${entry.price>item.price?`Down $${Math.round(entry.price-item.price)} since you saved it`:'No price change since saved'} · $${item.price}${item.shipping == null ? ' plus delivery' : ''}`}else p.textContent='Listing ended';article.append(p);out.append(article)}if(!out.children.length)out.textContent='No watched PCs yet.'}
if(document.querySelector('#compare-items')){const items=await fetch('/deals.json').then(r=>r.json()),ids=get('rw-compare',[]),chosen=ids.map(id=>items.find(x=>x.id===id)).filter(Boolean),out=document.querySelector('#compare-items');if(chosen.length){const table=document.createElement('table');for(const [label,getValue] of [['PC',x=>x.title],['Price',x=>`$${x.price}${x.shipping == null ? ' plus delivery' : ''}`],['GPU',x=>x.gpu],['CPU',x=>x.specs?.cpu||'Not stated'],['RAM',x=>x.specs?.ram?`${x.specs.ram} GB`: 'Not stated'],['Storage',x=>x.specs?.storageGb?`${x.specs.storageGb} GB ${x.specs.storageType||''}`:'Not stated'],['Score',x=>`${x.score}/100`],['Reasons',x=>(x.reasons||[]).join(' · ')||'No reasons recorded']]){const tr=document.createElement('tr'),th=document.createElement('th');th.textContent=label;tr.append(th);for(const item of chosen){const td=document.createElement('td');td.textContent=String(getValue(item));tr.append(td)}table.append(tr)}out.append(table)}else out.textContent='No PCs selected.'}

// Mobile menu (the same top bar is on every page).
{ const b = document.querySelector('[data-menu]'); b?.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(open)); document.querySelector('#site-nav')?.classList.toggle('is-open', open); }); }
