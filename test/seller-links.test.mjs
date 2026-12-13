import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { drawerTarget, sellerLinkAttrs } from '../web/desk-render.js';

test('plain and sponsored anchors inside a card take one native exit per activation', async () => {
  const handlers = {}, sent = [];
  vm.runInNewContext(await readFile('web/clicks.js', 'utf8'), {
    URL, Blob, location: { origin: 'https://example.org', pathname: '/pcs/' },
    document: { addEventListener: (type, fn) => { handlers[type] = fn; } },
    navigator: { sendBeacon: (...args) => sent.push(args) }
  });
  const card = { dataset: { open: 'sample' } };
  for (const affiliate of [true, false]) {
    const attrs = sellerLinkAttrs({ id: 'sample', affiliate });
    const link = { href: 'https://shop.example.org/pc', dataset: { sellerOut: 'sample' }, matches: () => attrs.includes('data-seller-out') };
    const target = { closest: selector => selector === '[data-open]' ? card : link };
    for (const [button, detail] of [[0, 1], [0, 0], [1, 1]]) {
      const e = { target, button, detail };
      assert.equal(drawerTarget(e), null);
      const before = sent.length;
      handlers.click(e);
      if (button) handlers.auxclick(e);
      assert.equal(sent.length, before + 1);
      assert.equal(JSON.parse(await sent.at(-1)[1].text()).i, 'sample');
    }
  }
  assert.equal(drawerTarget({ button: 0, target: { closest: () => card } }), card);
});
