// The Rigwatch Score: one 0–100 number made of four plain parts, each on a fixed scale (see docs/scoring-audit.md).
// Fixed anchors mean a PC's score only moves when its own price or the market changes, not when another listing ends.
// Anchors were calibrated on 164 live PCs (6 Dec 2026) so roughly the top 10% are Excellent and the top 25–30% Good or better.

export const RAW_EXCELLENT = 68;
const clamp = x => Math.max(0, Math.min(100, x));
const scale = (x, lo, hi) => clamp((x - lo) / (hi - lo) * 100);

export const RIG_SCORE_PARTS = [
  { key: 'market', label: 'Price vs similar PCs', weight: 30 },
  { key: 'speed', label: 'Speed per dollar', weight: 35 },
  { key: 'parts', label: 'Price vs buying the parts', weight: 25 },
  { key: 'build', label: 'Build quality', weight: 10 }
];

export function rigBand(score) {
  return score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 60 ? 'Fair' : 'Skip';
}

const money = n => `$${Math.round(Math.abs(n)).toLocaleString('en-AU')}`;

// price, typical (median price of similar PCs, 0 if unknown), peers (how many similar PCs), valuePer1k,
// partsTotal (what the parts would cost, null if unknown), weakSpots (number, or null if build quality is unknown).
export function rigScore({ price, typical = 0, peers = 0, valuePer1k = 0, partsTotal = null, partsShare = 0, coreStated = false, weakSpots = null, gpu = '' }) {
  if (!(price > 0) || !(valuePer1k > 0)) return null;
  const parts = {
    market: typical > 0 && peers >= 3 ? Math.round(scale(1 - price / typical, -0.45, 0.40)) : null,
    speed: Math.round(scale(valuePer1k, 6, 24)),
    parts: partsTotal > 0 && partsShare >= 0.6 && coreStated ? Math.round(scale(1 - price / partsTotal, -1.0, 0.15) * partsShare) : null,
    build: weakSpots == null ? 50 : weakSpots === 0 ? 90 : weakSpots === 1 ? 60 : 30
  };
  const used = RIG_SCORE_PARTS.filter(p => parts[p.key] != null);
  const weight = used.reduce((s, p) => s + p.weight, 0);
  const raw = used.reduce((s, p) => s + parts[p.key] * p.weight, 0) / weight;
  // Fixed conversion (calibrated 11 Dec 2026 on 195 PCs): the top ~10% land at 90 or more, and the top keeps its spread.
  const score = Math.round(raw <= RAW_EXCELLENT ? raw * 90 / RAW_EXCELLENT : 90 + (raw - RAW_EXCELLENT) * 10 / (100 - RAW_EXCELLENT));
  return { score, band: rigBand(score), parts, reason: rigReason({ price, typical, peers, valuePer1k, gpu, parts, partsTotal, partsShare, coreStated }) };
}

function rigReason({ price, typical, peers, valuePer1k, gpu, parts, partsTotal, partsShare, coreStated }) {
  const bits = [];
  if (parts.market != null) {
    const diff = typical - price;
    if (Math.abs(diff) / typical < 0.03) bits.push(`about the typical price for ${gpu || 'similar'} PCs`);
    else bits.push(`${money(diff)} ${diff > 0 ? 'under' : 'over'} similar ${gpu || ''} PCs`.replace(/\s+/g, ' '));
  }
  bits.push(parts.speed >= 75 ? 'strong speed for the money' : parts.speed >= 45 ? 'average speed for the money' : 'low speed for the money');
  if (parts.build <= 30) bits.push('several weak spots');
  if (parts.parts == null && partsTotal > 0 && (partsShare < 0.6 || !coreStated)) bits.push("the listing doesn't state enough parts to compare");
  const text = bits.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}
