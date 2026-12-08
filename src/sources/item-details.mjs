// Official eBay Browse data only. Cache listing fields and option facts, never seller fields or descriptions.
import { extractListingFacts, FACTS_VERSION } from '../analysis/listing-facts.mjs';

// Option groups are re-read after a day so other configurations' prices stay current.
const GROUP_MAX_AGE_MS = 24 * 3600 * 1000;
const ITEM_FIELDS = ['itemId','title','condition','localizedAspects','price','itemWebUrl','itemAffiliateWebUrl','itemCreationDate','buyingOptions','itemLocation','facts','factsVersion','lastSeen'];
const variationId = id => String(id || '').match(/^v1\|[^|]+\|([^|]+)$/)?.[1] || '0';
const listingId = id => String(id || '').match(/^v1\|([^|]+)\|/)?.[1] || '';
const cleanAspects = aspects => (Array.isArray(aspects) ? aspects : []).filter(x => x?.name && x.value != null).map(x => ({ name: String(x.name), value: String(x.value) }));
const cleanPrice = price => price && { value: String(price.value ?? ''), currency: String(price.currency ?? 'AUD') };
const cleanItemLocation = value => value && Object.fromEntries(['city','stateOrProvince','postalCode','country'].filter(key => value[key] != null).map(key => [key, String(value[key])]));
const factsFor = (title, aspects, description = '') => extractListingFacts({ title, localizedAspects: aspects, description });

export async function fetchItemDetails(ids, { cache = {}, env = process.env, fetchImpl = fetch, maxCalls = Infinity, batch: useBatch = true } = {}) {
  const groups = cache.__groups || {};
  cache = { ...cache };
  cache.__groups = groups;
  for (const [id, item] of Object.entries(cache)) if (id !== '__groups') {
    cache[id] = Object.fromEntries(ITEM_FIELDS.filter(key => item?.[key] !== undefined).map(key => [key, key === 'itemLocation' ? cleanItemLocation(item[key]) : item[key]]));
  }
  const uniqueIds = [...new Set(ids)];
  const missing = uniqueIds.filter(id => !cache[id] || cache[id].factsVersion !== FACTS_VERSION || !cache[id].itemLocation);
  const variationListings = [...new Set(uniqueIds.filter(id => variationId(id) !== '0').map(listingId).filter(id => id && !(Date.now() - Date.parse(cache.__groups[id]?.fetchedAt || 0) < GROUP_MAX_AGE_MS)))];
  if ((!missing.length && !variationListings.length) || !env.EBAY_CLIENT_ID?.trim() || !env.EBAY_CLIENT_SECRET?.trim()) {
    return { cache, fetched: 0, fetchedGroups: 0, calls: 0, fetchedIds: [] };
  }
  const auth = Buffer.from(`${env.EBAY_CLIENT_ID.trim()}:${env.EBAY_CLIENT_SECRET.trim()}`).toString('base64');
  const tokenRes = await fetchImpl('https://api.ebay.com/identity/v1/oauth2/token', { method:'POST', headers:{Authorization:`Basic ${auth}`,'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams({grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'}) });
  if (!tokenRes.ok) throw new Error(`eBay OAuth returned HTTP ${tokenRes.status}`);
  const {access_token:token}=await tokenRes.json();
  const headers={Authorization:`Bearer ${token}`,'X-EBAY-C-MARKETPLACE-ID':'EBAY_AU'};
  let fetched=0, fetchedGroups=0, calls=0; const fetchedIds=[];
  const get = async url => {
    if (calls >= maxCalls) return null;
    calls++;
    const response=await fetchImpl(url,{headers});
    return response.ok ? response.json() : null;
  };
  // Up to 20 listings per request (getItems). If eBay refuses the batch call, fall back to one listing per request.
  let batchOk = useBatch;
  const read = async batch => {
    if (batch.length > 1 && batchOk && calls < maxCalls) {
      const res = await get(`https://api.ebay.com/buy/browse/v1/item/?item_ids=${batch.map(encodeURIComponent).join(',')}`);
      if (res && Array.isArray(res.items)) {
        const shared = new Map((res.commonDescriptions || []).flatMap(c => (c.itemIds || []).map(id => [String(id), c.description || ''])));
        return (res.items || []).map(item => ({ ...item, description: item.description || shared.get(String(item.itemId)) || '' }));
      }
      batchOk = false;
    }
    const out = [];
    for (const id of batch) { const item = await get(`https://api.ebay.com/buy/browse/v1/item/${encodeURIComponent(id)}`); if (item) out.push(item); }
    return out;
  };
  const items = [];
  for (let i = 0; i < missing.length && calls < maxCalls; i += 20) items.push(...await read(missing.slice(i, i + 20)));
  const wanted = new Set(missing);
  for (const item of items) {
    const id = String(item.itemId || '');
    if (!wanted.has(id)) continue;
    const aspects=cleanAspects(item.localizedAspects);
    cache[id]=Object.fromEntries(ITEM_FIELDS.filter(key=>item[key]!==undefined && !['facts','factsVersion','lastSeen'].includes(key)).map(key=>[key,key==='itemLocation'?cleanItemLocation(item[key]):item[key]]));
    cache[id].localizedAspects=aspects;
    cache[id].facts=factsFor(item.title || '',aspects,item.description || ''); cache[id].factsVersion=FACTS_VERSION;
    fetched++; fetchedIds.push(id);
  }
  for (const groupId of variationListings) {
    if (calls >= maxCalls) break;
    const group=await get(`https://api.ebay.com/buy/browse/v1/item/get_items_by_item_group?item_group_id=${encodeURIComponent(groupId)}`);
    if (!group) continue;
    const items=(group.items || group.itemSummaries || []).filter(x=>x?.itemId).map(x=>({
      itemId:String(x.itemId), localizedAspects:cleanAspects(x.localizedAspects), price:cleanPrice(x.price),
      itemWebUrl:typeof x.itemWebUrl==='string'?x.itemWebUrl:undefined,
      itemAffiliateWebUrl:typeof x.itemAffiliateWebUrl==='string'?x.itemAffiliateWebUrl:undefined
    }));
    cache.__groups[groupId]={items, fetchedAt:new Date().toISOString()};
    fetchedGroups++;
  }
  return {cache,fetched,fetchedGroups,calls,fetchedIds};
}
