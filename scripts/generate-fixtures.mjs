import fs from 'node:fs/promises';
const tiers = [['RTX 5050',1199],['RTX 5060',1499],['RTX 5060 Ti',1799],['RTX 5070',2199],['RTX 5070 Ti',2699],['RTX 5080',3599],['RTX 5090',5399],['RX 9060 XT',1499],['RX 9070',1999],['RX 9070 XT',2399],['RTX 4070',1899],['RX 7800 XT',1699]];
const stores = [['pccasegear_demo','PC Case Gear'],['centrecom_demo','Centre Com'],['umart_demo','Umart'],['ple_demo','PLE'],['computeralliance_demo','Computer Alliance']];
const itemSummaries = [];
let n = 1;
for (const [gpu, base] of tiers) for (let j = 0; j < 4; j++) {
  const id = `FAKEAU${String(n).padStart(5,'0')}`;
  const store = stores[(n - 1) % stores.length];
  itemSummaries.push({ itemId: `v1|${id}|0`, title: `${gpu} Gaming PC Ryzen 5 7600${j % 2 ? 'X' : ''} ${j % 2 ? 16 : 32}GB DDR5 RAM ${j === 0 ? '1' : '2'}TB NVMe Tower`, price: { value: String(base + j * 155), currency: 'AUD' }, condition: 'New', seller: { username: store[0], feedbackPercentage: '99.8', feedbackScore: 2400 }, itemWebUrl: `https://www.ebay.com.au/itm/${id}`, itemAffiliateWebUrl: `https://www.ebay.com.au/itm/${id}?mkcid=1`, itemCreationDate: '2026-12-04T08:00:00.000Z', _fakeStore: j === 0 ? store[1] : '' });
  n++;
}
const excluded = [
  ['FAKE-LAPTOP','RTX 5070 Gaming laptop Ryzen 7 9800X 32GB DDR5 RAM 1TB SSD',1299,'New',99.9,3000],
  ['FAKE-MONITOR','RTX 5060 Gaming PC bundle with monitor Ryzen 5 7600 32GB DDR5 RAM 1TB SSD',1399,'New',99.9,3000],
  ['FAKE-PARTS','RTX 5080 PC parts only no complete system',999,'New',99.9,3000],
  ['FAKE-USED','RTX 5070 Gaming PC Ryzen 7 9700X 32GB DDR5 RAM 1TB SSD',1799,'Used',99.9,3000],
  ['FAKE-REFURB','RTX 5060 Gaming PC Ryzen 5 7600 16GB DDR5 RAM 1TB SSD',1199,'Refurbished',99.9,3000],
  ['FAKE-PREORDER','RTX 5090 Gaming PC pre-order Ryzen 9 9950X 64GB DDR5 RAM 4TB SSD',5899,'New',99.9,3000],
  ['FAKE-LOWFEEDBACK','RTX 5070 Gaming PC Ryzen 5 7600 32GB DDR5 RAM 1TB SSD',1499,'New',95,20],
  ['FAKE-UNKNOWNGPU','Gaming desktop Ryzen 5 7600 32GB DDR5 RAM 1TB SSD',1099,'New',99.9,3000]
];
for (const [id,title,price,condition,feedbackPercentage,feedbackScore] of excluded) itemSummaries.push({ itemId: `v1|${id}|0`, title, price: { value: String(price), currency: 'AUD' }, condition, seller: { username: 'demo_seller', feedbackPercentage: String(feedbackPercentage), feedbackScore }, itemWebUrl: `https://www.ebay.com.au/itm/${id}`, itemCreationDate: '2026-12-04T08:00:00.000Z' });
await fs.mkdir('fixtures', { recursive: true });
await fs.writeFile('fixtures/ebay-search.json', `${JSON.stringify({ fixture: true, notice: 'Entirely synthetic examples. No actual eBay listings or sellers.', checkedAt: '2026-12-05T00:00:00.000Z', itemSummaries }, null, 2)}\n`);
