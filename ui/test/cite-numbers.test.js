// In-text citations read as numbers, [1] [2], with a Sources list under the answer (user request 2026-12-15). The
// stored answer keeps its [@citekey], [[Note]] and links: only the drawing changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CiteNumbers, renderMarkdown, renderSources } from '../src/chat/markdown.js';

class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.className = ''; this.attrs = {}; this.on = {}; this.classList = { add: (c) => { this.className = `${this.className} ${c}`.trim(); }, contains: (c) => this.className.split(' ').includes(c) }; }
  get tagName() { return this.tag.toUpperCase(); }
  get localName() { return this.tag; }
  get ownerDocument() { return doc; }
  set textContent(t) { this.children = [String(t)]; }
  get textContent() { return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  append(...kids) { this.children.push(...kids); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(type, run) { this.on[type] = run; }
  get lastChild() { return this.children[this.children.length - 1]; }
  all(cls) { return this.children.flatMap((c) => (typeof c === 'string' ? [] : [...(c.classList.contains(cls) ? [c] : []), ...c.all(cls)])); }
}
const doc = { createElementNS: (_ns, tag) => new Node(tag), createTextNode: (t) => String(t) };
const opened = [];
const host = { citeLabel: (k) => ({ label: `${k} label` }), resolveLabel: async (k) => k, openRef: (ref) => opened.push(ref), openLink: (url) => opened.push(url) };
const paper = (citekey) => ({ ref: { kind: 'paper', citekey }, status: 'resolved', title: `Title of ${citekey}` });
const draw = (md, cites = [], opts = {}) => renderMarkdown(host, doc, md, cites, opts);

test('papers, notes and links share one numbering; a repeat keeps its number', () => {
  const out = draw('One [@a]. Two [[dir/Note.md]]. Three ([doi](https://doi.org/10.1/X)). Again [@a].', [paper('a')]);
  assert.equal(out.textContent, 'One [1]. Two [2]. Three [3]. Again [1].');
});

test('grouped keys and a parenthesis holding only links lose their brackets and separators', () => {
  assert.equal(draw('x [@a; @b].', [paper('a'), paper('b')]).textContent, 'x [1][2].');
  assert.equal(draw('x ([ACS](https://a.org/1), [ETH](https://b.org/2)).').textContent, 'x [1][2].');
  assert.equal(draw('x (see [ACS](https://a.org/1)).').textContent, 'x (see ACS [1]).');
});

test('spellings of one DOI or arXiv link are one source', () => {
  assert.equal(draw('[doi](https://doi.org/10.1/X) [doi](http://dx.doi.org/10.1/x)').textContent, '[1] [1]');
  assert.equal(draw('[Paper](https://arxiv.org/abs/2610.00636v1) [PDF](https://arxiv.org/pdf/2610.00636)').textContent, '[1] [1]');
});

test('a link whose words belong to the sentence keeps them, with the number after', () => {
  assert.equal(draw('[CompMat-Bench](https://arxiv.org/abs/2610.00636) measures speed.').textContent, 'CompMat-Bench [1] measures speed.');
  assert.equal(draw('See https://example.org/a.').textContent, 'See [1].');
});

test('a citation that was not found is numbered and stays marked', () => {
  const out = draw('x [@gone] [doi](https://doi.org/10.1/no)', [{ ref: { kind: 'web', url: 'https://doi.org/10.1/no' }, status: 'unknown' }]);
  assert.equal(out.textContent, 'x [1] [2]');
  assert.equal(out.all('missing').length, 1);
  assert.equal(out.all('is-missing').length, 1);
});

test('numbers do not change between streaming and the finished answer', () => {
  const md = 'A [@b]. B [@a]. C [doi](https://doi.org/10.1/x).';
  assert.equal(draw(md, [], { pending: true }).textContent, draw(md, [paper('a'), paper('b')]).textContent);
});

test('code keeps its brackets', () => {
  assert.equal(draw('`[@a]` and [@b]', [paper('b')]).textContent, '[@a] and [1]');
});

test('the Sources list is in number order, says what was not found, and opens each source', () => {
  const numbers = new CiteNumbers();
  draw('x [@a] [@gone] ([doi](https://doi.org/10.1/x))', [paper('a')], { numbers });
  const box = renderSources(host, doc, numbers);
  const rows = box.all('sb-cited');
  assert.equal(rows.length, 3);
  assert.match(rows[0].textContent, /Title of a/);
  assert.match(rows[1].textContent, /@gone.*not found/i);
  assert.match(rows[2].textContent, /doi\.org\/10\.1\/x/);
  opened.length = 0;
  rows[0].all('sb-cited-open')[0].on.click({});
  assert.deepEqual(opened, [{ kind: 'paper', citekey: 'a' }]);
  assert.equal(renderSources(host, doc, new CiteNumbers()), null);
});

test('a numbering can be seeded, so a report cites by its own References list', () => {
  const numbers = new CiteNumbers([{ kind: 'paper', citekey: 'a' }, { kind: 'paper', citekey: 'b' }]);
  assert.equal(draw('x [@b]', [paper('b')], { numbers }).textContent, 'x [2]');
});
