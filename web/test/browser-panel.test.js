// @ts-check
// Spec 028 R6: a radar paper opened in the reader panel is no longer news. createBrowserPanel on the small fake DOM
// (support/fake-dom.js), with a server that does not answer, so the panel shows its card. Invented papers only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserPanel } from '../src/browser-panel.js';
import { fakeDoc } from './support/fake-dom.js';

const flush = async () => { for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r)); };

test('opening a radar paper in the panel tells its issue it was viewed; a link without one tells nothing', async () => {
  const doc = /** @type {any} */ (fakeDoc());
  const host = /** @type {any} */ ({ can: {}, json: async () => { throw new Error('offline'); }, openLink() {}, logError() {} });
  const into = /** @type {any} */ (doc.createElementNS('', 'main'));
  const panel = createBrowserPanel({ host, doc, win: doc.defaultView, into });
  let viewed = 0;
  const radar = /** @type {any} */ ({ routine: 'r1', key: 'k1', paper: { title: 'Invented study', doi: '10.9999/inv.1' }, verdict: () => null, tell: async () => null, viewed: async () => { viewed += 1; return true; } });
  panel.open('https://doi.org/10.9999/inv.1', radar);
  await flush();
  assert.equal(viewed, 1);
  assert.equal(panel.isOpen, true);
  panel.close();
  panel.open('https://example.org/page');
  await flush();
  assert.equal(viewed, 1);
});

// Spec 027 (2026-12-02): a publisher that refuses the server (bot protection) is not a dead end in the desktop app.
const BOT = { mode: 'blocked', url: 'https://pubs.aip.org/jcp/article/1/2/3/4/An-invented-paper', title: 'pubs.aip.org', reason: 'The publisher only answers web browsers (bot protection). Open it in your browser.' };

test('in the desktop app a page the publisher refuses to the server opens in Browse, and the panel closes', async () => {
  const doc = /** @type {any} */ (fakeDoc());
  /** @type {string[]} */ const browsed = [];
  const host = /** @type {any} */ ({ can: {}, json: async () => BOT, openLink() {}, logError() {}, browse: { open: (/** @type {string} */ url) => { browsed.push(url); } } });
  const panel = createBrowserPanel({ host, doc, win: doc.defaultView, into: /** @type {any} */ (doc.createElementNS('', 'main')) });
  panel.open(BOT.url);
  await flush();
  assert.deepEqual(browsed, [BOT.url]);
  assert.equal(panel.isOpen, false);
});

test('the card stays where there is no Browse, and when the reader was asked for from Browse', async () => {
  for (const [browse, opts] of /** @type {[any, any][]} */ ([[null, undefined], [{ open() { throw new Error('must not open a second tab'); } }, { reader: true }]])) {
    const doc = /** @type {any} */ (fakeDoc());
    const host = /** @type {any} */ ({ can: {}, json: async () => BOT, openLink() {}, logError() {}, browse });
    const panel = createBrowserPanel({ host, doc, win: doc.defaultView, into: /** @type {any} */ (doc.createElementNS('', 'main')) });
    panel.open(BOT.url, null, opts);
    await flush();
    assert.equal(panel.isOpen, true);
    assert.match(panel.el.textContent, /can't open here/);
  }
});

// 2026-12-02: a paper opens on its abstract page; the publisher's page is one press away, in Browse when the app has it.
const LANDING = {
  mode: 'reader', url: 'https://doi.org/10.9999/inv.2', title: 'An invented study', html: '', abstract: 'We invent it.', source: 'openalex',
  paper: { doi: '10.9999/inv.2', journal: 'Invented Letters', published: '1 Dec 2026' },
  links: [{ label: "Publisher's page", url: 'https://doi.org/10.9999/inv.2', kind: 'outside' }],
};

test("the abstract page's publisher button opens Browse in the desktop app, else the system browser", async () => {
  for (const withBrowse of [true, false]) {
    const doc = /** @type {any} */ (fakeDoc());
    /** @type {string[]} */ const browsed = [];
    /** @type {any[]} */ const opened = [];
    const host = /** @type {any} */ ({ can: {}, json: async () => LANDING, openLink: (/** @type {string} */ u, /** @type {any} */ o) => { opened.push([u, o]); }, logError() {},
      browse: withBrowse ? { open: (/** @type {string} */ u) => { browsed.push(u); } } : null });
    const panel = createBrowserPanel({ host, doc, win: doc.defaultView, into: /** @type {any} */ (doc.createElementNS('', 'main')) });
    panel.open(LANDING.url);
    await flush();
    assert.equal(panel.isOpen, true, 'the abstract page shows first');
    const button = panel.el.all().find((/** @type {any} */ e) => e.tag === 'button' && /Publisher/.test(e.textContent));
    assert.ok(button, 'a publisher button on the abstract page');
    await button.click();
    if (withBrowse) {
      assert.deepEqual(browsed, [LANDING.url]);
      assert.equal(panel.isOpen, false, 'the panel gives way to Browse');
    } else {
      assert.deepEqual(opened, [[LANDING.url, { outside: true }]]);
    }
  }
});
