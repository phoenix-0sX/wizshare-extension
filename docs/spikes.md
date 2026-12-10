# M1 spike findings

Legend: **Confirmed** = observed in a real browser this session. **Unverified** = not observed; must be tested
manually. Firefox could not be run in the build sandbox (no binary; download blocked by the network proxy), so every
Firefox cell was Unverified at M1 delivery. Lanja ran the manual procedure below on **Firefox 128.0 and 160.0.1**
(Manjaro Linux) on 25 Nov 2026 and the Firefox cells were updated from those reports; see "Firefox results" at the
end. Cells still marked Unverified were not tested.

Environment: headless Chromium 153.0.8010.12 via Playwright, extension built with `WXT_SPIKE=1`
(`node spikes/run-chromium.mjs`). Raw output: `spikes/out/chromium-results.json` (not committed).

## How to read the evidence

- **Automated** = `spikes/run-chromium.mjs` (Playwright, headless-style Chromium). It simulates the menu click by
  a message to the background and reads selections page-side (`getSelection()`, `selectionStart`); it never uses a
  native context menu and never exercises `info.selectionText`. Run by Claude on Chromium 153 in a sandbox and re-run
  by Lanja on Chromium 159.0.8154.6.
- **Manual** = a person using a real browser (real right-click menu, real clicks). All Firefox results are manual
  (128.0 and 160.0.1). Chromium manual results were reported in summary form only (see Chromium results).
- A test is marked Pass or Confirmed only if it was actually performed. "Not reported" or "Unverified" means it was
  not performed or no result was given.

## Spike A: context menu → pending capture → `openPopup()` → popup (U1, U9)

| Check                                                                               | Chromium 153 (automated)                                                                                       | Firefox (manual)                                                                                                           |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Background saves capture to `storage.session`, popup opens via `action.openPopup()` | **Confirmed**: popup page target appeared, no warnings logged                                                  | **Confirmed** on 128.0 and 160.0.1 (F1)                                                                                    |
| Popup renders text, source and origin from the capture                              | **Confirmed** (read from the popup DOM)                                                                        | **Confirmed** on 128.0 and 160.0.1 (F1)                                                                                    |
| Popup opened as a tab consumes the pending capture                                  | **Confirmed**                                                                                                  | Unverified                                                                                                                 |
| `storage.session` change events                                                     | **Confirmed**: `set` then `removed` (popup consumed it)                                                        | Unverified                                                                                                                 |
| Real menu click (user gesture)                                                      | **Not tested**: the harness simulates the click by message; native context menus can't be driven by Playwright | **Confirmed** on 128.0 and 160.0.1 (F1). Chromium real click: reported OK in a manual Chromium test (see Chromium results) |
| `browser.contextMenus` alias works under WXT in Firefox (U9)                        | n/a                                                                                                            | **Confirmed**: menu item present and working on 128.0 and 160.0.1                                                          |

Design note: the popup also listens to `storage.session.onChanged`, so a capture saved just after the popup
opens is still picked up. Side effect: an already-open popup consumes any new pending capture; harmless in
normal use (one popup per window, closes on blur) but it confounded early harness runs.

## Spike B: selection fidelity (U2, U3)

Chromium results use page-side semantics (`getSelection()`, `selectionStart`) on `docs/test-pages/`; selections
were made programmatically, not by mouse. **`info.selectionText` (what the context-menu path returns) was not
measured** because it needs a real menu click. It is the most important Firefox/Chromium manual item (F3).

| Case                                               | Chromium 153 result (automated)                                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Plain, Unicode (smart quotes, CJK, emoji ZWJ), RTL | `getSelection().toString()` exact                                                                                               |
| Multi-block list                                   | Newline-separated, exact                                                                                                        |
| contenteditable                                    | Exact                                                                                                                           |
| ~100k characters                                   | 99,999 of 100,000: trailing whitespace trimmed; no length cap observed                                                          |
| `<input type=text>`, `<textarea>`                  | `value.slice(selectionStart, selectionEnd)` exact                                                                               |
| `<input type=email>`                               | `selectionStart` is `null`, so a range reader can't work; Chromium's `getSelection().toString()` still returned the text        |
| Partial selection inside input                     | `getSelection().toString()` returned the selected part in Chromium. **Firefox is known to differ for inputs; Unverified**       |
| Open shadow root                                   | `document.getSelection().toString()` includes the shadow text; `shadowRoot.getSelection` also exists in Chromium (non-standard) |
| Same-origin iframe                                 | Top-level selection is empty; the frame's own `getSelection()` works. Needs per-frame reading                                   |
| Cross-origin iframe                                | `contentDocument` is `null`. Needs `scripting.executeScript({allFrames: true})`                                                 |

Implications for M2 (toolbar path): read the selection by injected script with `allFrames`, trying
`value-range` for focused inputs first, then `getSelection().toString()`. **New uncertainty U12**: whether
`activeTab` alone lets `executeScript` run in cross-origin iframes. If not, the toolbar path simply can't read
those; the context-menu path (browser-level `selectionText`) can. No new permission is proposed.

## Spike C: `navigator.clipboard.writeText()` without `clipboardWrite` (U10)

| Check                                                                       | Chromium 153 (automated)                                           | Firefox (manual)                                                                                                           |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `writeText` from a click in an extension page                               | **Confirmed OK**                                                   | **Confirmed OK** on 128.0 and 160.0.1 (F2)                                                                                 |
| Ctrl+V round-trip is byte-exact for emoji ZWJ, CJK, RTL, `& < # %`, newline | **Confirmed**                                                      | **Confirmed**: pasted text identical on 128.0 and 160.0.1 (F2)                                                             |
| `writeText` with no user gesture (fresh page, waited 6 s)                   | OK: Chromium is lenient, so **this control does not discriminate** | **Confirmed refused** on 128.0 and 160.0.1: `NotAllowedError: Clipboard write was blocked due to lack of user activation.` |

Conclusion so far: no `clipboardWrite` and no `execCommand` are needed in Chromium. The M2 design calls `writeText`
only inside the click handler, which is the path Firefox is documented to accept. **Confirmed in F2 on Firefox 128.0 and 160.0.1**: no `clipboardWrite` and no `execCommand` needed.

## Other uncertainties

| #                                                                                 | Status                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U4 manifest keys via WXT (`gecko.id`, min version, `data_collection_permissions`) | **Confirmed**: emitted correctly, Firefox-only                                                                                                                                                                                                                                                        |
| U5 Tailwind v4 with WXT 0.21.5                                                    | **Confirmed**: tokens and utilities present in built CSS                                                                                                                                                                                                                                              |
| U6 versions                                                                       | wxt 0.21.5, vite 8.3.8, react 19.3.1, tailwindcss 4.3.5, vitest 5.1.0, **typescript 6.0.3, eslint 9.39.5 (pinned, see decisions)**                                                                                                                                                                    |
| U7/U8 WhatsApp link base and length cap                                           | M2-4                                                                                                                                                                                                                                                                                                  |
| U11 popup size/scroll                                                             | **Finding (F3, corrected 27 Nov):** a scrollbar appears for the ~100k-character selection on both Firefox and Chromium (an earlier report that Firefox could not show it all was a misunderstanding). M2 should still set an explicit max height and a character count so both browsers look the same |

## Firefox manual procedure (please run and fill in)

Build: `pnpm dev:firefox` (or `pnpm build:firefox`, then about:debugging → Load Temporary Add-on →
`.output/firefox-mv3/manifest.json`). Test versions: **128 (the proposed minimum)** and the latest release.
Open `docs/test-pages/index.html` (for cross-origin iframe serve two ports, e.g. `python3 -m http.server`).

**F1: openPopup from the real menu click.** Select text → right-click → "Share selection with WizShare".
Expected: popup opens showing the text, source title/URL and "Captured from context-menu". Record: works / popup
empty / does not open / console error. Repeat on 128 and latest.

**F2: clipboard.** (Needs the spike page: build with `WXT_SPIKE=1`, open `moz-extension://<id>/spike.html`.)
Click "writeText" → result should read `OK`; paste into the textarea and compare. Then wait 6 s on a fresh
spike page and run `navigator.clipboard.writeText('x')` from the devtools console without clicking
(expected to fail on Firefox; record the error).

**F3: `selectionText` fidelity via the real menu.** For each row, select, right-click → WizShare, record what the
popup shows.

| Fixture                                       | Exact? | Notes |
| --------------------------------------------- | ------ | ----- |
| `#plain`                                      |        |       |
| `#unicode` (emoji/CJK)                        |        |       |
| `#rtl`                                        |        |       |
| `#multi` (list newlines)                      |        |       |
| `#long` (~100k chars; check for a length cap) |        |       |
| `#input-text` partial                         |        |       |
| `#textarea`                                   |        |       |
| `#input-email`                                |        |       |
| `#editable`                                   |        |       |
| `#shadow-p`                                   |        |       |
| same-origin iframe                            |        |       |
| cross-origin iframe                           |        |       |
| Firefox PDF viewer                            |        |       |

**F4: manifest accepted.** Load on 128 and latest with no manifest warnings. Run `web-ext lint` on
`.output/firefox-mv3` and, when ready, an AMO validation upload to confirm the ID `wizshare@lanja.dev`.

## Firefox results (reported by Lanja, 25 Nov 2026; Firefox 128.0 and 160.0.1 on Manjaro)

| Test | 128.0                                                                                                                                                               | 160.0.1                                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| F1   | **Pass**: real menu click opens the popup with text, source and "Captured from context-menu"                                                                        | **Pass**                                                                                                            |
| F2   | **Pass**: click then paste identical; without activation `NotAllowedError: Clipboard write was blocked due to lack of user activation.`                             | **Pass**: same results                                                                                              |
| F3   | **Pass** (reported 26 Nov, summary)                                                                                                                                 | **Pass** for all fixtures; the long text was captured in full (reported 26 Nov); the popup cannot display all of it |
| F4   | Loads with one **warning**: `Reading manifest: Warning processing browser_specific_settings.gecko.data_collection_permissions: An unexpected property was found...` | Loads without errors; `web-ext lint` below                                                                          |

- **F3 details.** Reported in summary form ("all study cases pass"), not itemised per fixture. On 26 Nov Lanja re-ran F3 on Firefox 128.0, 160.0.1 and Chromium 158.0.8127.36 and reported all cases passing, including that the full long text was **captured**. On both browsers the popup shows a scrollbar for it (corrected 27 Nov; U11). A deliberate partial Arabic selection in `#rtl` started mid-word, which is expected.
- **F4: `web-ext lint` on `.output/firefox-mv3`:** 0 errors, 0 notices, 4 warnings.
  - `KEY_FIREFOX_UNSUPPORTED_BY_MIN_VERSION` and `KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION`:
    `data_collection_permissions` was introduced in Firefox 140 (desktop) and 142 (Android), so it is unsupported at
    `strict_min_version` 128. The key is ignored there (a warning, not a load failure, as seen on 128.0).
  - `UNSAFE_VAR_ASSIGNMENT` (x2) in `chunks/popup-*.js`: `innerHTML` assignments inside react-dom itself
    (`dangerouslySetInnerHTML` handling and a `<script>` creation trick). WizShare source has no `innerHTML` use and
    ESLint forbids `dangerouslySetInnerHTML`. Expected for React; harmless.
- **Not done / still unverified:** AMO validation upload and ID acceptance (deferred until publishing); Firefox 129 to 148 and Firefox for Android (no way to test them); itemised per-fixture F3 results.

## Chromium results (reported by Lanja, 26 Nov 2026; Chromium 159.0.8154.6)

- **Harness re-run (`spikes/run-chromium.mjs`) on 159:** identical to the 153 results. Spikes A, B and C behave the
  same (popup opens and renders, `storage.session` `set` then `removed`, `writeText` OK and Ctrl+V exact, selection
  reads exact, `#long` 99,999 of 100,000, `<input type=email>` `selectionStart` null, cross-origin iframe
  `contentDocument` null). Permissions loaded: activeTab, contextMenus, storage, scripting; no host permissions.
- **Real menu click (manual) on Chromium:** F1 to F4 give the same outcomes as Firefox, with two differences:
  1. **Line breaks and list structure are lost.** The text delivered by the real context menu
     (`info.selectionText`) loses its line breaks on Chromium, while Firefox keeps them (corrected 27 Nov). The harness read
     `getSelection().toString()` on the page, which does keep `\n` (for example `First item\nSecond item\nThird item`),
     so page-side reading preserves what the menu path loses. M2 should read the selection from the page with
     `scripting.executeScript` (allowed by `activeTab` after a menu click) for the right frame, and use
     `selectionText` only as the immediate/fallback value. Not yet tested.
  2. A **scrollbar appears** in the popup for very long selections. Lanja later corrected that Firefox also shows a
     scrollbar. M2 should still set an explicit max height with `overflow-y: auto` and a character count so both
     behave the same.

## Decisions from the spikes

| Spike | Decision                                                                                                                                                                           | Status                                                                                 |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| A     | Keep the hand-off: save the pending capture in `storage.session`, then call `action.openPopup()` back to back with no `await` between them.                                        | Adopted. Manual pass on Firefox 128.0 and 160.0.1 and on Chromium.                     |
| B     | Context-menu path starts from `info.selectionText`. Toolbar path reads the page with `scripting.executeScript` (`allFrames`): value range first, then `getSelection().toString()`. | Adopted for M2 planning. U12 (cross-origin iframes with `activeTab`) is still open.    |
| B     | **Proposal, not decided:** on Chromium `selectionText` loses line breaks, so also read the selection from the clicked frame after the menu click and upgrade the capture.          | Needs Lanja's approval in the M2 plan, then a test.                                    |
| C     | Copy only with `navigator.clipboard.writeText()` inside the click handler. No `clipboardWrite` permission, no `execCommand`.                                                       | Adopted. Manual pass on Firefox 128.0 and 160.0.1; automated pass on Chromium 153/159. |

## Update 26 to 27 Nov 2026 (reported by Lanja)

- Manual Chromium version: **158.0.8127.36 (Official Build), Arch Linux x86_64**.
- M1-4 (toolbar empty state) and M1-5 (no menu item without a selection) were performed and reported OK; the
  browser(s) were not itemised.
- F3 gaps closed as described above. The Chromium line-break loss in `selectionText` and the scrollbar for long
  text remain as observations for M2.
- First GitHub Actions run failed at the last step: `actions/upload-artifact@v4` found no files for
  `.output/*.zip`. All earlier steps passed (format, lint, typecheck, tests, both builds, manifests, zip,
  reproducibility check). Likely cause (not yet confirmed by a re-run): upload-artifact v4 skips hidden paths by
  default and `.output` is hidden. Fix applied: `include-hidden-files: true`. The `punycode` deprecation message is
  a harmless Node warning.

## Update 27 Nov 2026 (reported by Lanja)

- `pnpm dev` and `pnpm dev:firefox` both run well, on Chromium and on Firefox (manual).
- **Selection format, both browsers (F3 observation):** neither browser captures the selection's structure or style.
  Selecting a list gives plain text without list markers or list type. Firefox keeps the **line breaks** between
  items; Chromium keeps **neither the line breaks nor the structure** in `info.selectionText`. WizShare's M2 scope is
  plain text, so loss of structure is expected; the Chromium line-break loss is the real gap (see the proposal in
  "Decisions from the spikes"). Rich formatting would be a later format recipe.
- Correction: Firefox also shows a scrollbar for very long selections (the earlier "cut off" report was a
  misunderstanding).
- GitHub Actions re-run **succeeded** (27 Nov). M1 acceptance: all six criteria met; see `docs/decisions.md`.

---

# M2-0 verification spikes (9 Dec 2026)

French version: `docs/spikes.fr.md`.

**Evidence key.** **Documentation** = read in an official page this session (page and retrieval noted).
**Automated** = run by a script. **Manual** = needs Lanja in a real browser. **Not performed** = nothing was run.
A manual test is **never** marked passed until Lanja reports it.

**Environment of the automated runs:** Chromium 153.0.8010.12, headless, Linux sandbox, extension built with
`WXT_SPIKE=1`. Firefox cannot run in the sandbox. The repo's Playwright (1.65.1) expects a Chromium revision that
is not installed there, so the probes were run through the sandbox's preinstalled Playwright; `spikes/run-m2-probes.mjs`
holds the same logic but was **not executed** with the repo's Playwright.

## Tooling added (dev only, compiled in only with `WXT_SPIKE=1`)

| Piece                                                                                      | Purpose                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context-menu item **"WizShare spike: compare selection"** (`entrypoints/spike/compare.ts`) | On a real menu click, records `info.selectionText`, `info.frameId`, `info.frameUrl`, plus a page-side read of the clicked frame and of all frames (value range and `getSelection()`), with timings and errors. Shown on the spike page. No captured text goes to the console. |
| Spike page sections (`entrypoints/spike/`)                                                 | Compare log with `\n` made visible; platform probes; destination length ladder; `mailto:` opening methods; popup-size buttons.                                                                                                                                                |
| Spike popup (`entrypoints/spike-popup/`)                                                   | Real toolbar popup of a requested size (via `action.setPopup`, no new permission) that prints measured sizes.                                                                                                                                                                 |
| Guards                                                                                     | `wxt.config.ts` removes every `spike*` entrypoint from normal builds; `verify-manifest.mjs` fails if `spike.html` or `spike-popup.html` leaks. Checked: production builds contain no "spike" string.                                                                          |

## Findings by item

### D. `selectionText` versus page-side read (line breaks)

- **Automated:** impossible. Playwright cannot drive a native context menu, so `info.selectionText` cannot be measured. (The M1 page-side results still stand: `getSelection().toString()` keeps `\n`.)
- **Manual:** procedure MD-1 to MD-4 below. **Not performed.**
- **Documentation:** Chrome's `OnClickData` page lists `frameId`, `frameUrl`, `selectionText` and does not say whether line breaks are kept. Firefox's page could not be fetched this session.

### U12. Cross-origin iframes with `activeTab`

- **Documentation (MDN, activeTab):** `activeTab` gives scripting access to the top-level page and **same-origin** frames; cross-origin iframes need host permissions; Firefox MV2 allowed it but MV3 dropped it. A context-menu click grants `activeTab`.
- **Chromium behaviour:** **Not verified.** Manual MD-5 and MD-6.
- **Consequence if confirmed:** documented limitation (toolbar path cannot read cross-origin frames; menu path keeps `selectionText`). No permission change proposed.

### E. Destinations

| Destination       | Official documentation found                                                                                                                                                                                       | Evidence level                                                                     | Limit evidence                                           | Status for M2                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Copy              | n/a (`navigator.clipboard.writeText`)                                                                                                                                                                              | **Verified** manually in M1 (F2, Firefox 128 and 160.0.1) and automated (Chromium) | none needed                                              | **Include**                                                                                                                 |
| WhatsApp          | FAQ "How to use click to chat": `https://wa.me/?text=<urlencoded>`                                                                                                                                                 | Documentation                                                                      | **No documented length limit.** Real limit: not measured | **Candidate**: real composer test and length ladder needed (E-1)                                                            |
| Telegram          | `core.telegram.org` deep links and sharing button pages: `https://t.me/share/url?url=…&text=…`; **`url` required**, `text` optional, both URL-encoded; no length limit stated (retrieved copies dated 27 Oct 2026) | Documentation                                                                      | None documented. Real limit: not measured                | **Candidate**: E-2. Because `url` is required, a text-only share has no valid Telegram form                                 |
| Email (`mailto:`) | RFC 6068: body line breaks **must** be `%0D%0A`; `?`, `=`, `&` escaped when not delimiters; `%` as `%25`; recipient optional in the grammar; **no length limit stated**                                            | Documentation (standard). Browser/OS handling is not covered by the RFC            | None. Real limits vary                                   | **Candidate**: E-5 to E-7                                                                                                   |
| LinkedIn          | **No official documentation of a share-by-URL link was found.** The official Share Plugin page documents only a JavaScript plugin (`data-url`)                                                                     | **Undocumented**                                                                   | n/a                                                      | **Not verified. Recommend excluding from M2** unless you decide to accept an undocumented URL after E-3                     |
| Facebook          | The official Share Dialog documents `facebook.com/dialog/share` with a **required `app_id`** (needs a registered Facebook app); `sharer.php` is **not** on that page                                               | Documented route needs an app; the simple URL is undocumented                      | n/a                                                      | **Not verified. Recommend excluding from M2** (your rule: remove if too complex or unreliable). E-4 only observes behaviour |

**Proposed G1 decisions (yours to make):** ship Copy; ship WhatsApp, Telegram and Email only if their manual tests pass; exclude LinkedIn and Facebook from the M2 release (kept as data-only descriptors marked `unverified`, not offered in the UI). The resolver and descriptors stay data-driven, so adding them later needs no redesign.

**Limits.** Until E-1 to E-7 are performed, **no destination has a verified maximum length.** The plan's rule stays: no verified cap means a conservative cap is set from your ladder results; until then the descriptor carries no cap and the shipped build must not rely on one.

### F. Popup size and zoom

- **Documentation:** 800 × 600 CSS px maximum in Firefox (MDN, fetched); Chromium 800 × 600 maximum (secondary source: extension.js.org).
- **Automated:** the spike popup page loads in a Chromium tab, but a tab says nothing about popup limits. **Not performed** as a real popup.
- **Manual:** F-1 to F-3. **Not performed.**

### G. Platform APIs

| Probe                                              | Chromium 153 (automated)                                                | Firefox 128                         | Firefox latest   |
| -------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------- | ---------------- |
| `Intl.Segmenter`                                   | present                                                                 | **Not verified** (manual G-1)       | **Not verified** |
| `String.prototype.toWellFormed`                    | present; `a\uD83Db` becomes `a%EF%BF%BDb`                               | **Not verified**                    | **Not verified** |
| `encodeURIComponent` on a lone surrogate           | **throws `URIError`** (also in Node 22). Confirms risk X-9              | **Not verified**                    | **Not verified** |
| `navigator.locks` (Web Locks) in an extension page | present (not planned for use)                                           | **Not verified**                    | **Not verified** |
| `storage.session` quota                            | 10,485,760 bytes                                                        | **Not verified**                    | **Not verified** |
| `info.frameId` on menu click                       | n/a here                                                                | **Not verified** (recorded by MD-1) | **Not verified** |
| Effective permissions                              | exactly `activeTab`, `contextMenus`, `storage`, `scripting`; no origins | n/a                                 | n/a              |

Probe-writing lesson (kept on purpose): a first run reported "no throw" for the lone-surrogate test because the bundler rewrote the literal and the minifier dropped the unused call. The corrected probe builds the string at run time and uses the result.

## Manual tests that need Lanja

Setup: `WXT_SPIKE=1 pnpm exec wxt build` (Chromium) or `WXT_SPIKE=1 pnpm exec wxt build -b firefox`, load the unpacked or temporary extension, open `spike.html` from the extension page URL, and serve the fixtures: `cd docs/test-pages && python3 -m http.server 8801` and a second one on port 8802; open `http://127.0.0.1:8801/index.html?xo=http://127.0.0.1:8802/iframe.html`. Test **Firefox 128**, **Firefox latest** and **Chromium latest**. Rebuild without `WXT_SPIKE` for normal use.

| ID   | What to do                                                                                                  | What to report                                                                                                                                                              |
| ---- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MD-1 | Select `#multi` (list), right-click, **WizShare spike: compare selection**. Read the record on `spike.html` | Does `menu.selectionText` contain `\n`? Does `clickedFrame.results[0].selection` contain `\n`? The `verdict` block. Is `menu.frameId` present (Firefox 128 especially)?     |
| MD-2 | Repeat on `#plain`, `#unicode`, `#rtl` (partial selection), `#long`                                         | Verdict for each; time in ms for the long text                                                                                                                              |
| MD-3 | Repeat inside `#input-text` (partial), `#textarea` (two lines), `#input-email`, `#editable`, `#shadow-p`    | `range` versus `selection` versus menu text                                                                                                                                 |
| MD-4 | Repeat on a `<pre>` and a `<br>` multi-line paragraph (add a small page if needed)                          | Same fields                                                                                                                                                                 |
| MD-5 | Select text in the **same-origin** iframe, run the menu item                                                | `clickedFrame` result or error; `allFrames` entries                                                                                                                         |
| MD-6 | Select text in the **cross-origin** iframe (port 8802), run the menu item                                   | `clickedFrame` error text; which frames appear in `allFrames`; does the menu text still arrive?                                                                             |
| G-1  | Press **Run probes** on `spike.html`                                                                        | The whole JSON, per browser and version                                                                                                                                     |
| E-1  | WhatsApp ladder, then Custom text                                                                           | Largest length whose composer still shows the final `END-N`; what happens beyond (error, silent cut, blank); how `& # % + ?`, emoji, line breaks arrive. Are you signed in? |
| E-2  | Telegram ladder and Custom text                                                                             | Same; also does the composer require choosing a chat                                                                                                                        |
| E-3  | LinkedIn (undocumented): open                                                                               | Does a composer open with the link? Anything else?                                                                                                                          |
| E-4  | Facebook (undocumented): open                                                                               | Same                                                                                                                                                                        |
| E-5  | `mailto:` with each of the four opening methods                                                             | Which methods open your mail app or webmail; any blank tab left behind; does the extension page stay open; Chromium and Firefox                                             |
| E-6  | `mailto:` Custom body check: subject `Example title ✨`, body with `&`, `#`, `%`, `+`, line breaks          | Is the body exact? Line breaks preserved?                                                                                                                                   |
| E-7  | `mailto:` body ladder                                                                                       | Largest body that still opens with the end intact                                                                                                                           |
| F-1  | Press `360x560`, click the toolbar button; note the printed values                                          | Popup shows the whole box? any outer scrollbar? printed numbers                                                                                                             |
| F-2  | Same for `360x600`, `360x700`, `360x900`                                                                    | Where the browser stops growing or adds a scrollbar                                                                                                                         |
| F-3  | Repeat F-1/F-2 at browser zoom 150% and 200%                                                                | Same; does the usable height shrink in CSS pixels?                                                                                                                          |

When done press **Restore normal popup**. Please send the results as text; I will fill the tables above and mark each test only as reported.

## G1 status

M2-0 tooling is complete. **No manual test has been performed, so D, U12, E (all real-composer and limit evidence), F and the Firefox column of G remain open.** Waiting for your results and for your decision on LinkedIn and Facebook.
