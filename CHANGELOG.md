# Changelog

Each release of Veritas AI. `node tools/release.mjs <version>` adds the next section (the commit subjects since the
last tag, to edit before pushing); the GitHub Release shows that section as its notes.

## 0.54.16 (2026-12-16)

- Answers cite by number, with a Sources list under the text

## 0.54.15 (2026-12-16)

- Browse: Reader opens the paper's abstract page, from the DOI on the tab's page
- Browse: the page sits under Browse's bar, not over it (macOS title bar from AppKit)
- Spec 027: Browse works in the installed app; a paper opens on its abstract page
- Desktop app: a page the publisher refuses to the reader opens in Browse
- Browse: a tab may load plain http pages (Springer, IEEE, bioRxiv DOIs)

## 0.54.14 (2026-12-16)

- Skip POSIX-only permission tests on Windows
- Server starts on Windows again: Zotero WebDAV store no longer imports fcntl there
- fix: measure code indentation inside container blocks
- fix: refuse reference definitions in any container block
- fix: validate provided-source answers as plain prose
- fix: reject hidden citations and outside schemes
- fix: validate IP-shaped evidence hosts
- fix: reject malformed hosts and joined citations
- fix: align evidence bounds and rendered citations
- fix: tighten provided-source URI and citation validation
- feat: add provided-sources-only A2A answers
- feat: simplify hosted sign-in
- fix: isolate operator Zotero from visitor workspaces
- test: replacement-visibility test waits for the searcher and asserts it exited (L3E review r6 nit)
- kb: exact total sorts only vectors past the gate; drain-all runs until nothing is pending (L3E review r5)
- kb: str-only path prefixes; one JSON-bound allow set in the SQLite path clause; README cap-before-apply (L3E review r3)
- kb: snapshot prefix iterables before locking; newline-safe Tantivy path suffix (L3E review r2)
- kb: case-sensitive FTS prefixes, v2 keyword migration, in-memory vector paths (L3E review r1)
- kb: refuse bound keyword folders for identity-less DBs (review r8)
- kb: add exact vector bounds and path-visible search
- kb: validate legacy keyword indexes before clearing (review r7)
- kb: a keyword folder is bound to its database (meta db_uuid named in the marker); another database's folder is refused untouched, an unbound legacy one rebuilt once and bound (review r6, major)
- kb: keyword_dir may not contain the database or overlap another instance's files; a rebuild empties only a folder of the index's own files (review files mode, major)
- kb: a failed embed_pending leaves its committed batches searchable: vectors_at stamped and the searcher told, on errors too (review round 4, major)
- kb: deleted chunk ids persist in keyword_dirty until Tantivy commits; read() in one snapshot; a second close() waits (review round 3, M1/M2/minor)
- Docs: embed_pending holds the write lock for the whole call; batch= does not bound it (review round 2 minor)
- Spec 035: the [mlx] extra carries onnxruntime, kb.Embedder's fallback (review round 2, M2)
- kb: read the folder list on first use, not at import; the CLI and server read it at start (review round 2, M1)
- Docs: thread-safety contract after review round 1; upstream issue draft (not filed)
- kb: only the serve command listens early; importing kb leaves sys.argv alone (review minor)
- kb: MLX loads its weights from model_dir (review M3)
- Spec 035: searches see one version of the index; close() waits for reads (review M1, M2)
- Docs: using the index as a library
- Spec 035: veritas-kb 0.1.0 wheel (server/pyproject.toml)
- Spec 035: KnowledgeBase, several independent indexes in one process
- kb: per-index settings as parameters (spec 035 tasks 1-3)
- Spec 035: the index as a library, one per user (slice 0)
- fix: report configured-but-unavailable WebDAV storage
- fix: degrade only WebDAV on an unreadable storage ledger
- fix: align WebDAV credential and response bounds
- fix: reject ambiguous WebDAV lengths and paths
- fix: recheck credential version before authenticating
- fix: restore socket timeout after WebDAV upload
- fix: release completed WebDAV upload slots
- fix: close credential-management error paths
- fix: time out native DAV body reads
- fix: bound WebDAV directory descriptors
- perf: use counters for Zotero storage lookups
- fix: make WebDAV recovery and counters durable
- feat: add tenant Zotero WebDAV storage
- fix(server): allow post-login app navigation
- fix(agent): validate virtual screening versions
- fix: reject invalid request body lengths
- fix: enforce ALCF scopes and sidecar I/O bounds
- fix(agent): treat invalid session versions as missing
- fix: filter private citation metadata from restricted paper notes
- test: verify private scan candidates do not hide public paper notes
- fix: authorize linked library resources by their private owners
- fix(agent): unify tenant lifetime ownership and linearize SSE framing
- fix(agent): bound ALCF streams and serialize tenant replacement
- fix(agent): reserve tenant capacity and close discarded bodies
- fix: bound tenant responses and hide custom endpoints
- fix: fail closed after ALCF grant revocation
- fix(agent): sanitize ALCF errors and cancel oversized reads
- fix(agent): sign out on forced ALCF rejection
- fix: bound responses and harden ALCF reauthentication
- fix: guard private files and serialize tenant cold starts
- fix: enforce privacy for Globus library reads
- fix: isolate catalog refresh and file caching
- fix(agent): honor forced discovery and reject empty MCP tenant
- feat: add Globus sign-in and per-user ALCF models
- fix(server): keep Linux taskpolicy guard alongside A2A merge
- fix(server): handle concurrent A2A token creation race
- fix(server): complete A2A parse error handling
- fix(server): reject pathological A2A framing
- fix(server): harden A2A request rejection
- feat(server): expose Veritas over A2A

## 0.54.13 (2026-11-22)

- Spec 036: index 4x faster with a quarter of the memory (MLX on Apple Silicon)

## 0.54.12 (2026-11-20)

- Spec 035: an arXiv paper's first figure from its source files

## 0.54.11 (2026-11-20)

- Figures: an arXiv paper's first figure may be an SVG object

## 0.54.10 (2026-11-20)

- App start page: no ring; the error text is centred

## 0.54.9 (2026-11-20)

- App start page: turning ring, drifting colour, fading steps

## 0.54.8 (2026-11-20)

- Server: check HTTPS against the system's certificates (truststore)

## 0.54.7 (2026-11-20)

- Citations: a link a search returned counts in any of its spellings

## 0.54.6 (2026-11-20)

- Spec 030 R12: a report asked in a chat reads the conversation it was asked in

## 0.54.5 (2026-11-20)

- Test: allow one Windows clock tick in the arXiv spacing check
- Check: Windows blocks a release again (spec 034 R3)
- Test: a folder outside home is shown in the system's own form (Windows)

## 0.54.4 (2026-11-20)

- Spec 034: one path format on every system (Windows)

## 0.54.3 (2026-11-20)

- Obsidian install.sh: install into the vault Obsidian has open, not a fixed folder

## 0.54.2 (2026-11-20)

- Obsidian: an open note no longer blocks the plugin's self-update forever

## 0.54.1 (2026-11-20)

- Check: Windows runs but does not block a release yet; two Windows test mistakes fixed
- Tests: run macOS-only tests on macOS only (MLX models, Keychain, /bin/sh)
- Veritas: Browse, Read later, chained workflows, full-text papers, self-updating releases
- Homebrew: install steps in README and guide; formula revision 2 (Python env and uv cache in var/veritas)

## 0.54.0 (2026-10-23)

- Install with Homebrew on macOS and Linux: `brew install frimpsjoek/veritas/veritas`, `brew services start veritas`.
- Data and the search model kept outside the code folder (`VERITAS_DATA`), and the `veritas` command (serve, open,
  status, model).
- Guided setup on Home: finds Zotero, Obsidian vaults and PDF folders; each step done in place.
- Abstracts from OpenAlex for Zotero items that have none; figures for journal papers through their arXiv preprints.
- Keys saved to an owner-only file when no Keychain is usable.
- The Zotero and Obsidian plugins are the same as in 0.53.0.

## 0.53.0 (2026-10-22)

- First public release (OSI Hackathon 2026): the Veritas server, web app, and the Zotero and Obsidian plugins named
  Veritas, which update from veritas-ai releases.
- Documentation: getting started, reading radar, chat, connectors and MCP, plugins, privacy, architecture.
