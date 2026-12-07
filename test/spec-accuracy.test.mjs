import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpecs, findGpu } from '../src/analysis/specs.mjs';
import { normaliseItem } from '../src/normalise.mjs';

const spec = (title, aspects = {}, facts = null) => parseSpecs({ title, itemSpecifics: Object.entries(aspects).map(([name, value]) => ({ name, value })), facts });

test('a stated smaller-memory card keeps its memory and slower speed', () => {
  const s = spec('i5-12400F | Gigabyte RTX 3060 8GB | 16GB DDR4 3600MHz RGB | 1TB WD NVMe SSD', { 'SSD Capacity': '1 TB', 'Hard Drive Capacity': '1 TB' });
  assert.equal(s.gpu.vram, 8);
  assert.ok(s.gpu.perf < findGpu('RTX 3060').perf);
  assert.equal(findGpu('RTX 3060').vram, 12);
  assert.deepEqual(s.storage.map(d => [d.gb, d.kind]), [[1000, 'nvme']]);
});

test("eBay's capacity boxes never invent a drive the description contradicts", () => {
  const s = spec('Custom RTX 5070 12GB Gaming Desktop PC | i5 12400f | 1.2TB storage + G502 + Kb',
    { 'SSD Capacity': '1 TB', 'Hard Drive Capacity': '1.2 TB', 'Storage Type': 'HDD + SSD' },
    { storage: [{ gb: 240, kind: 'ssd', source: 'description' }, { gb: 1000, kind: 'hdd', source: 'description' }] });
  assert.deepEqual(s.storage.map(d => [d.gb, d.kind]), [[240, 'ssd'], [1000, 'hdd']]);
  // Boxes alone: the same drive in both boxes is one drive; a hard drive only when the type says so.
  assert.deepEqual(spec('Gaming PC RTX 4060', { 'SSD Capacity': '1 TB', 'Hard Drive Capacity': '1 TB' }).storage.map(d => d.gb), [1000]);
  assert.deepEqual(spec('Gaming PC RTX 4060', { 'SSD Capacity': '512 GB', 'Hard Drive Capacity': '2 TB', 'Storage Type': 'HDD + SSD' }).storage.map(d => d.kind), ['ssd', 'hdd']);
});

test('every drive in the title is read', () => {
  assert.deepEqual(spec('Lenovo P2 Tower Ultra 9-285K, 64GB RAM, 1TB SSD + 2TB HDD, RTX 5070').storage.map(d => [d.gb, d.kind]), [[1000, 'ssd'], [2000, 'hdd']]);
  assert.deepEqual(spec('Budget PC Gtx1050ti M.2 256gb 16gb Ddr4 Ram 500gb Hdd').storage.map(d => d.gb), [256, 500]);
});

test('the title wins over loosely filled eBay boxes', () => {
  assert.equal(spec('9800X3D + RTX 5070 Ti 16GB ULTIMATE WHITE GAMING PC', { GPU: 'NVIDIA GeForce RTX 5080' }).gpu.name, 'RTX 5070 Ti');
  assert.equal(spec('Intel i5 12th Gen Gaming PC 32GB RAM RTX 5050 512GB M.2', { 'Graphics Processing Type': 'Integrated/On-Board Graphics', GPU: 'Nvidia GeForce RTX 5050' }).gpu.name, 'RTX 5050');
  assert.equal(spec('Intel i5 PC 16GB RAM RX 6500 XT 512GB M.2', { 'Graphics Processing Type': 'Integrated/On-Board Graphics' }).gpu.name, 'RX 6500 XT');
  assert.equal(spec('Alienware Aurora R15 Ryzen 9 7900 RTX 4070 12GB 16GB DDR5 512GB NVMe', { 'RAM Size': '12 GB' }).ram.gb, 16);
  assert.equal(spec('GAMING PC GEFORCE GTX 1650 DELL INSPIRON 3020 INTEL i3-13100F 8GB RAM', { Processor: 'Intel Core i3-12100F' }).cpu.name, 'Core i3-13100F');
  assert.equal(spec('Gaming PC Computer Desktop, Intel Core i7 up to 3.9G, GeForce GTX 1660 Super 6G,').gpu.name, 'GTX 1660 Super');
});

test('laptop chips are never scored as desktop cards', () => {
  assert.equal(findGpu('FEVM FN60G V2 RTX 4090M Mini Gaming ITX SFF PC').key, null);
  assert.equal(findGpu('RTX 4060 M.2 NVMe').key, 'rtx 4060');
});

test('retro machines, network storage and all-in-ones are left out', () => {
  for (const title of ['Retro Windows 98 gaming PC AMD 2GHz CPU 32MB video', 'MINISFORUM N5 Air 5-Bay Desktop NAS, AMD Ryzen 7 255',
    'BRAND NEW - Microsoft Surface Studio 2+ 28" i7/ 32GB/ 1TB + NVIDIA RTX 3060 6GB', 'Acer Aspire TC-280 AMD A10-7800 16Gb RAM 128Gb SSD'])
    assert.ok(normaliseItem({ title, price: { value: '900' } }).excludeReasons.some(r => r === 'excluded title' || r === 'old CPU'), title);
});
