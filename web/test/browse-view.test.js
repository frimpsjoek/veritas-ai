// @ts-check
// Spec 027 (2026-12-02): Browse's Reader button opens the reader on the paper the tab shows. A publisher that refuses
// the server (ScienceDirect) still has a DOI on its page; the app reads it (browse_reader) and the reader opens the
// DOI's abstract page. The fake DOM of support/fake-dom.js, with a bridge that records its calls. Invented addresses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrowseView } from '../src/browse-view.js';
import { fakeDoc } from './support/fake-dom.js';

const flush = async () => { for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r)); };

/** @param {(cmd: string, args: any) => Promise<any>} invoke */
function setUp(invoke) {
  const doc = /** @type {any} */ (fakeDoc());
  doc.body = doc.createElementNS('', 'body');
  doc.querySelector = () => null;
  const win = doc.defaultView;
  win.ResizeObserver = class { observe() {} };
  win.MutationObserver = class { observe() {} };
  win.setTimeout = () => 0;
  /** @type {any[]} */ const opened = [];
  const bridge = /** @type {any} */ ({ invoke, on() {} });
  const host = { openLink: (/** @type {string} */ url, /** @type {any} */ opts) => { opened.push([url, opts]); } };
  const view = createBrowseView(doc, bridge, host);
  const reader = view.el.all().find((/** @type {any} */ e) => e.tag === 'button' && e.textContent === 'Reader');
  return { view, reader, opened };
}

const PAGE = 'https://www.sciencedirect.com/science/article/pii/S0000000000000000';

test("Reader opens the reader on the address the app reads from the tab (the paper's DOI page)", async () => {
  /** @type {any[]} */ const calls = [];
  const { view, reader, opened } = setUp(async (cmd, args) => { calls.push([cmd, args]); return cmd === 'browse_reader' ? 'https://doi.org/10.9999/inv.3' : null; });
  await view.open(PAGE);
  await reader.click();
  await flush();
  const tab = calls.find(([cmd]) => cmd === 'browse_open')[1].tab;
  assert.deepEqual(calls.filter(([cmd]) => cmd === 'browse_reader'), [['browse_reader', { tab }]]);
  assert.deepEqual(opened, [['https://doi.org/10.9999/inv.3', { reader: true }]]);
});

test('Reader falls back to the page itself when the app cannot read the tab', async () => {
  const { view, reader, opened } = setUp(async (cmd) => { if (cmd === 'browse_reader') throw new Error('no such tab'); return null; });
  await view.open(PAGE);
  await reader.click();
  await flush();
  assert.deepEqual(opened, [[PAGE, { reader: true }]]);
});
