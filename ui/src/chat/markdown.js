// @ts-nocheck -- UI glue moved from content/*.js (spec 005 C1), which was never typechecked in Zotero either;
// host.d.ts, tools.d.ts and domain.d.ts are still the checked interfaces these files must match.
// ui-src/src/chat/markdown.js. Markdown to DOM, built node by node (no innerHTML), with citations checked
// against the turn's citations. Moved from content/chat.js's `ChatView.markdown` static (spec 005 C1), unchanged
// except its two Zotero-only escapes: a paper citation used `view.openPaper` (chat.js, wrapping
// `this.sb.itemByCitekey`/`Zotero_Tabs.select`) and `view.paperLabel` (wrapping `this.sb.citeLabel`); a note
// wikilink used `view.sb.open`. Both now go through the host: `host.openRef`, `host.citeLabel`/`resolveLabel`,
// `host.openLink`.
import { el } from './dom-helpers.js';
import { outsideButton, wireLink } from '../links.js';
import katex from 'katex';
import { citationKey, linkKey } from '../../../agent/src/citations.js';

/** @typedef {import("../../../agent/src/domain").Citation} Citation */
/** @typedef {import("../host").UiHost} UiHost */

// Math (spec: equations render as math, never as raw TeX). KaTeX's MathML output needs no fonts or stylesheet: Gecko
// (Zotero) and Chromium (Obsidian) both draw MathML natively. $...$ needs a non-space after the opening and before the
// closing dollar, and no digit right after it, so "$5 and $10" stays money.
const MATH_INLINE = /\\\((.+?)\\\)|\\\[(.+?)\\\]|\$\$(.+?)\$\$|(?<![\\$\w])\$(?=[^\s$])((?:[^$\n]|\\\$)*?[^\s$\\])\$(?![\d$])/g;

/** @param {Document} doc @param {string} tex @param {boolean} display */
export function mathNode(doc, tex, display) {
  const holder = el(doc, display ? 'div' : 'span', display ? 'sb-math sb-math-block' : 'sb-math');
  try {
    const out = katex.renderToString(tex, { output: 'mathml', displayMode: display, throwOnError: false, strict: 'ignore', trust: false });
    const parsed = new doc.defaultView.DOMParser().parseFromString(out, 'text/html');
    const math = parsed.body.querySelector('math');
    if (!math) throw new Error('no math');
    math.querySelectorAll('annotation, annotation-xml').forEach((n) => n.remove()); // the source stays in the title; selecting the equation must not copy it twice
    holder.append(doc.importNode(math, true));
    holder.title = tex;
  } catch {
    holder.classList.add('is-raw');
    holder.textContent = tex;
  }
  return holder;
}

/**
 * A title or one-line label with its inline math drawn as MathML; the rest stays text, and "$5 sensor" stays money.
 * Sorting, searching and attributes keep the raw string, so only what is shown goes through here.
 * @param {Document} doc @param {string} text @returns {DocumentFragment}
 */
export function titleNodes(doc, text) {
  const out = doc.createDocumentFragment();
  let at = 0;
  for (const m of String(text).matchAll(MATH_INLINE)) {
    if (m.index > at) out.append(text.slice(at, m.index));
    out.append(mathNode(doc, (m[1] ?? m[2] ?? m[3] ?? m[4]).trim(), false));
    at = m.index + m[0].length;
  }
  out.append(text.slice(at));
  return out;
}

const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

/**
 * The numbers an answer's citations are drawn with: one per source, in the order the text first cites it. Papers,
 * notes and web links share the count, and spellings of one DOI or arXiv link are one source. Display only: the
 * stored answer keeps its [@citekey], [[Note]] and links, which checking, Copy and the exports read.
 */
export class CiteNumbers {
  /** @param {import("../../../agent/src/domain").CitationRef[]} [seed] sources numbered before any text is drawn */
  constructor(seed = []) {
    /** @type {Map<string, { n: number, ref: any, title: string, missing: boolean }>} */
    this.byKey = new Map();
    for (const ref of seed) this.of(ref);
  }

  /** The source's entry, numbered on first sight. @param {any} ref @param {{ title?: string, missing?: boolean }} [about] */
  of(ref, { title = '', missing = false } = {}) {
    const key = ref.kind === 'web' ? `web:${linkKey(ref.url)}` : citationKey(ref);
    let entry = this.byKey.get(key);
    if (!entry) { entry = { n: this.byKey.size + 1, ref, title: '', missing: false }; this.byKey.set(key, entry); }
    if (title && !entry.title) entry.title = title;
    if (missing) entry.missing = true;
    return entry;
  }

  list() { return [...this.byKey.values()]; }
}

// A link text that only says "here is the source": the number replaces it. Any other text is part of the sentence and stays.
const SOURCE_WORD = /^(?:\[?\d+\]?|doi|paper|article|preprint|abstract|full[ -]?text|pdf|html|link|source|here|arxiv|chemrxiv|biorxiv|pmc|pubmed|https?:\/\/\S+|(?:doi:\s*)?10\.\d{4,9}\/\S+)$/i;

const CITE = String.raw`\[\[[^\]]+\]\]|\[@[^\]]+\]|\[[^\]]+\]\(https?:\/\/[^)\s]+\)`;
// "([ACS](url), [ETH](url))": a parenthesis holding nothing but citations
const CITE_GROUP = String.raw`\(((?:${CITE})(?:[\s,;·]*(?:${CITE}))*)\)`;
const INLINE = new RegExp(String.raw`\*\*((?:[^*]|\*(?!\*))+?\*?)\*\*(?!\*)|\*([^*\s][^*]*)\*|` + '`([^`]+)`' + String.raw`|\[\[(.+?)\]\](?!\])|\[(@[^\]]+)\]|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)\]"'<>]+)|${CITE_GROUP}`, 'g');

/**
 * @param {UiHost} host
 * @param {Document} doc
 * @param {string} markdown
 * @param {Citation[]} citationList
 * @param {{ pending?: boolean, numbers?: CiteNumbers }} [opts] `numbers`: the numbering to continue (a report draws
 *   several texts under one); a new one otherwise. `pending`: the answer is still streaming (spec 008 S2), so citations
 *   aren't checked yet; they show as plain numbers, never marked missing, never clickable, and never trigger a
 *   label lookup (this runs once per animation frame).
 */
export function renderMarkdown(host, doc, markdown, citationList, { pending = false, numbers = new CiteNumbers() } = {}) {
  const status = new Map(citationList.map((c) => [citationKey(c.ref), c]));
  const root = el(doc, 'div', 'sb-md sb-ai-md');
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let list = null;
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) { const p = el(doc, 'p'); inline(p, paragraph.join(' ')); root.append(p); }
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      flush(); list = null;
      const code = [];
      while (++i < lines.length && !/^```/.test(lines[i])) code.push(lines[i]);
      const pre = el(doc, 'pre');
      pre.append(el(doc, 'code', '', code.join('\n')));
      root.append(pre);
      continue;
    }
    const open = /^\s*(\$\$|\\\[)\s*(.*)$/.exec(line);
    if (open && !(open[1] === '$$' && /\$\$\s*$/.test(open[2]) && open[2].trim() !== '$$')) {
      const close = open[1] === '$$' ? '$$' : '\\]';
      const tex = [];
      let rest = open[2];
      let j = i;
      let done = false;
      for (;;) {
        const at = rest.indexOf(close);
        if (at >= 0) { tex.push(rest.slice(0, at)); done = rest.slice(at + close.length).trim() === ''; break; }
        tex.push(rest);
        if (++j >= lines.length || j - i > 40) break;
        rest = lines[j];
      }
      if (done) { flush(); list = null; root.append(mathNode(doc, tex.join('\n').trim(), true)); i = j; continue; }
    }
    if (TABLE_ROW.test(line) && TABLE_RULE.test(lines[i + 1] ?? '')) { // a GitHub table (also what a table block that failed to parse is shown as)
      flush(); list = null;
      const table = el(doc, 'table');
      const cells = (row) => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      const head = el(doc, 'tr');
      for (const c of cells(line)) inline(head.appendChild(el(doc, 'th')), c);
      const thead = el(doc, 'thead');
      thead.append(head);
      const tbody = el(doc, 'tbody');
      for (i += 2; i < lines.length && TABLE_ROW.test(lines[i]); i++) {
        const tr = el(doc, 'tr');
        for (const c of cells(lines[i])) inline(tr.appendChild(el(doc, 'td')), c);
        tbody.append(tr);
      }
      i--;
      table.append(thead, tbody);
      root.append(table);
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const item = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    if (!line.trim()) { flush(); list = null; continue; }
    if (heading) { flush(); list = null; const h = el(doc, `h${heading[1].length}`); inline(h, heading[2]); root.append(h); continue; }
    if (item) {
      flush();
      const kind = item[1] ? 'ol' : 'ul';
      if (!list || list.localName !== kind) { list = el(doc, kind); root.append(list); }
      const li = el(doc, 'li');
      inline(li, item[2]);
      list.append(li);
      continue;
    }
    if (quote) { flush(); list = null; const q = el(doc, 'blockquote'); inline(q, quote[1]); root.append(q); continue; }
    if (list && /^\s{2,}\S/.test(line)) { inline(list.lastChild, ' ' + line.trim()); continue; }
    list = null;
    paragraph.push(line.trim());
  }
  flush();
  return root;

  function inline(parent, text) {
    let at = 0;
    const code = [...text.matchAll(/`[^`]+`/g)].map((c) => [c.index, c.index + c[0].length]);
    for (const m of text.matchAll(MATH_INLINE)) {
      if (code.some(([from, to]) => m.index >= from && m.index < to)) continue; // a code span keeps its dollars and backslashes
      if (m.index < at) continue;
      if (m.index > at) plain(parent, text.slice(at, m.index));
      const tex = m[1] ?? m[2] ?? m[3] ?? m[4];
      parent.append(mathNode(doc, tex.trim(), m[3] != null || m[2] != null));
      at = m.index + m[0].length;
    }
    if (at === 0) { plain(parent, text); return; }
    if (at < text.length) plain(parent, text.slice(at));
  }

  function plain(parent, text) {
    // bold may hold single-star italics (models write **Author (2024), *Title*.**), so its body allows a lone `*` and a closing `***` (italic and bold ending together)
    let last = 0;
    for (const m of text.matchAll(INLINE)) {
      if (m.index > last) parent.append(text.slice(last, m.index));
      last = m.index + m[0].length;
      if (m[1]) { const b = el(doc, 'strong'); inline(b, m[1]); parent.append(b); }
      else if (m[2]) { const e = el(doc, 'em'); inline(e, m[2]); parent.append(e); }
      else if (m[3]) parent.append(el(doc, 'code', '', m[3]));
      else if (m[4]) parent.append(note(m[4]));
      else if (m[5]) {
        const keys = m[5].split(/[;,]\s*/).map((k) => k.trim().replace(/^@/, '')).filter(Boolean);
        for (const key of keys) parent.append(paper(key));
      } else if (m[6]) parent.append(link(m[6], m[7]));
      else if (m[8]) {
        const url = m[8].replace(/[.,;:]+$/, '');
        parent.append(link(url, url));
        last -= m[8].length - url.length;
      } else if (m[9]) {
        for (const one of m[9].matchAll(new RegExp(CITE, 'g'))) {
          const web = /^\[([^\]]+)\]\((https?:.+)\)$/.exec(one[0]);
          if (web) parent.append(link(web[1], web[2], true)); else plain(parent, one[0]);
        }
      }
    }
    if (last < text.length) parent.append(text.slice(last));
  }

  function paper(key) {
    const ref = { kind: 'paper', citekey: key };
    const known = status.get(`paper:${key}`);
    const missing = !pending && known?.status !== 'resolved';
    const entry = numbers.of(ref, { title: known?.title, missing });
    const span = el(doc, 'span', 'cite', `[${entry.n}]`);
    if (pending) { span.classList.add('is-pending'); return span; }
    if (missing) {
      span.classList.add('missing');
      span.title = `@${key}\nCouldn't find this in your library`;
      return span;
    }
    span.title = `${known.title}\nClick to show it in your library, ⌘-click to open its note`;
    span.addEventListener('click', (event) => host.openRef(ref, { newTab: event.metaKey || event.ctrlKey }));
    return span;
  }

  function note(path) {
    const ref = { kind: 'note', path: /** @type {any} */ (path) };
    const known = status.get(`note:${path}`);
    const missing = !pending && known?.status !== 'resolved';
    const entry = numbers.of(ref, { title: noteName(path), missing });
    const span = el(doc, 'span', 'cite wikilink', `[${entry.n}]`);
    if (pending) { span.classList.add('is-pending'); return span; }
    if (missing) {
      span.classList.add('missing');
      span.title = `${noteName(path)}\nCouldn't find this note`;
      return span;
    }
    span.title = `${noteName(path)}\nOpen in Obsidian: ${path}`;
    span.addEventListener('click', () => host.openRef(ref, { newTab: false }));
    return span;
  }

  /** @param {boolean} [bare] the link stands in a citation parenthesis: its text is a source name, never prose */
  function link(label, href, bare = false) {
    const known = status.get(`web:${href}`);
    // A DOI/web citation the engine could not place (outside the set it was allowed to read) is marked like a missing paper.
    const missing = !pending && known?.status === 'unknown';
    const prose = !SOURCE_WORD.test(label.trim());
    const title = known?.title && known.title !== href ? known.title : prose ? label : '';
    const entry = numbers.of({ kind: 'web', url: href }, { title, missing });
    const a = wireLink(el(doc, 'a', 'sb-cite-link', `[${entry.n}]`), host, href);
    a.title = [title, href, missing ? 'Not among the papers this answer was allowed to use' : ''].filter(Boolean).join('\n');
    if (missing) a.classList.add('is-missing');
    if (bare || !prose) return a;
    const both = el(doc, 'span');
    inline(both, label);
    both.append(' ', a);
    return both;
  }
}

/** @param {string} url */
function siteOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

/** @param {string} path */
function noteName(path) { return path.replace(/\.md$/, '').split('/').pop() ?? path; }

/**
 * What the numbers stand for, under the answer: "[1] Wang 2024 · title". Null when the answer cites nothing.
 * @param {UiHost} host @param {Document} doc @param {CiteNumbers} numbers @returns {HTMLElement | null}
 */
export function renderSources(host, doc, numbers) {
  const entries = numbers.list();
  if (!entries.length) return null;
  const box = el(doc, 'details', 'sb-cited-list');
  box.open = true;
  box.append(el(doc, 'summary', 'sb-cited-head', `Sources (${entries.length})`));
  for (const { n, ref, title, missing } of entries) {
    const row = el(doc, 'div', 'sb-cited');
    const body = el(doc, 'span', 'sb-cited-text');
    if (ref.kind === 'web') {
      const a = wireLink(el(doc, 'a', missing ? 'is-missing' : ''), host, ref.url);
      a.textContent = title || ref.url.replace(/^https?:\/\/(?:www\.)?/i, '');
      a.title = ref.url;
      body.append(a);
      if (title) body.append(el(doc, 'span', 'sb-cited-who', ` · ${siteOf(ref.url)}`)); // "ACS" alone does not say where it goes
    } else {
      const name = ref.kind === 'paper' ? (missing ? `@${ref.citekey}` : title || ref.citekey) : noteName(ref.path);
      const open = el(doc, 'span', missing ? 'sb-cited-open is-missing' : 'sb-cited-open', name);
      if (!missing) open.addEventListener('click', (event) => host.openRef(ref, { newTab: ref.kind === 'paper' && Boolean(event.metaKey || event.ctrlKey) }));
      if (ref.kind === 'paper' && !missing) {
        const who = el(doc, 'span', 'sb-cited-who');
        const cached = host.citeLabel(ref.citekey);
        who.textContent = cached ? `${cached.label} · ` : '';
        if (!cached) host.resolveLabel(ref.citekey).then((label) => { if (label && label !== ref.citekey) who.textContent = `${label} · `; }, () => {});
        body.append(who);
      }
      body.append(open);
    }
    if (missing) body.append(el(doc, 'span', 'sb-cited-who', ref.kind === 'web' ? ' · link not confirmed by a search' : ' · not found in your library'));
    const out = ref.kind === 'web' ? outsideButton(doc, host, ref.url) : null;
    if (out) body.append(out);
    row.append(el(doc, 'span', 'sb-cited-n', `[${n}]`), body);
    box.append(row);
  }
  return box;
}
