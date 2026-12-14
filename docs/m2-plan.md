# WizShare extension — M2 implementation plan (text slice)

**Version:** EN · **Date:** 28 November 2026 · **Status:** DRAFT, waiting for your approval. **No M2 code has been written.**
**Baseline:** your GitHub repo `phoenix-0sX/wizshare-extension`, `main` at commit `6785a0f` (M1 closed, CI green). Compared with the zip I first used, the only differences are Playwright as a devDependency (`package.json`, lockfile) and the harness importing it directly; all source files are identical. French version: `M2_Plan_FR.md` (same content, same IDs).

Legend: **Verified** = checked in documentation or in a real browser. **Unverified** = not checked yet, so it is an assumption and a test is planned. **Recommendation** = my proposal, your call.

---

## 0. What I need from you

Please approve, change or reject each item. Nothing depends on silent assumptions.

| #      | Question                                                                                                                                                                            | My recommendation                                                                                                            |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| A      | The **M2 scope baseline** in section 1 (I could not find the original M2 breakdown in the project docs; I rebuilt it from your decisions). Is it right?                             | Confirm or correct                                                                                                           |
| D-M2-1 | **Selection reading:** read the selection page-side so Chromium keeps line breaks (section 3.1)                                                                                     | Approve: the **popup** does the page read, on both browsers, accepted only if it matches the menu text apart from whitespace |
| D-M2-2 | **Pending hand-off contract:** one storage key per capture, latest wins, tab/frame carried, cleared on failure (section 3.2)                                                        | Approve. This refines the M1 internal contract, so I am asking instead of changing it silently                               |
| D-M2-3 | **Popup size:** width 360 px, max height 560 px, region caps, character count (section 3.3)                                                                                         | Approve                                                                                                                      |
| D-M2-4 | **Compatibility rule:** formats and destinations stay independent; link-only destinations need the "Source page link" format; never auto-switch, never truncate (section 3.4)       | Approve                                                                                                                      |
| D-M2-5 | **Outcome wording:** "Copied", "Composer opened", "Hand-off attempted"; never "shared" or "published" (section 3.5)                                                                 | Approve                                                                                                                      |
| D-M2-6 | **Test tooling:** no new dependency (Playwright is already a devDependency in your GitHub repo); Chromium browser checks stay scripts outside CI, like the M1 spikes (section 11.1) | Approve                                                                                                                      |
| E      | **Layout of "Title + link"**: I could not find the exact approved text layout, so section 7.2 shows my reading                                                                      | Confirm or correct                                                                                                           |

**What does not change** (so you can check quickly): MV3 for both browsers; permissions stay exactly `activeTab`, `contextMenus`, `storage`, `scripting`; Firefox minimum 128; WXT + React + TypeScript + Tailwind; two repositories, no backend, no shared package; pure-layer lint rule; the hand-off "save to `storage.session`, then `openPopup()` back to back with no `await`"; clipboard via `navigator.clipboard.writeText()` only. If a later step shows one of these must change, I stop and ask.

### Glossary (words you asked me to explain)

- **Spike**: a short experiment to answer a technical question before building. Output is a finding, not product code.
- **Gate**: a point where I stop and wait for your result or approval before the next work starts.
- **Race condition**: two things happen at nearly the same time and the result depends on which finishes first.
- **TTL** (time to live): how long a pending capture stays valid (30 s today).
- **User activation**: the browser's record that a real click or key press just happened. `writeText()` and `openPopup()` need it.
- **`activeTab`**: a permission the browser grants for one tab, only after the user acts (toolbar click, menu click). It expires on navigation.
- **Grapheme**: one character as a person sees it. An emoji with skin tone is 1 grapheme but 4 or more JavaScript `length` units.
- **At-most-once**: a capture is delivered to the popup once or never, but never twice.
- **Port**: a small interface the UI code receives, so tests can replace the browser with a fake.

---

## 1. Context and scope baseline

**State:** M1 closed on 27 Nov 2026 (six criteria met, CI green). Open carried items, none blocking: AMO validation upload (deferred to publishing); Firefox 129–148 and Android untestable; several M1 manual reports were summaries.

**Baseline I used.** The project documents contain the M2 _themes_ but not the original M2 item list. Only two item numbers survive in the repo: **M2-4** (WhatsApp link base and length cap) and **M2-6** (popup state machine). I rebuilt the rest from these approved decisions (all from your decision history):

- Text slice first: capture selected text → preview with source → deliver (Blueprint "recommended build order"; README: "M2 text slice").
- Data model: Capture → Composition → Payload → Delivery → Outcome.
- Loss rule: titles/captions may be dropped if the user is clearly informed; the primary subject is never silently dropped or replaced.
- Formats and destinations are independent; a compatibility step decides what is supported. Clipboard success is not destination compatibility.
- Destinations: Copy, WhatsApp, Telegram, LinkedIn, Facebook (link-only, removed if unreliable), Email.
- Default attribution: title + link, plain-text layout.
- Captured content immutable; preview edits change only the composition.
- Popup states: loading, ready, empty, unsupported, delivery in progress, success, failure.
- No new permissions; no `clipboardWrite` or `downloads`; no `execCommand`.
- Tests for pending-capture concurrency and popup-opening races (storage.session read/remove).
- Popup max height and character count; page-side selection reading proposal.

I kept M2-4 and M2-6 as numbered. The other work-package numbers (M2-0…M2-7) are my proposal.

---

## 2. Scope

### In scope for M2

1. Capture **selected text** by two paths: context menu ("Share selection with WizShare") and toolbar button.
2. **Preview and edit** the text (edits change only the composition).
3. Three **formats**: _Text with source_ (default), _Text only_, _Source page link_.
4. Six **destinations**: Copy, WhatsApp, Telegram, Email, LinkedIn, Facebook (the last three need the link format; Facebook is link-only and is dropped if tests show it unreliable).
5. **Compatibility resolution** with visible reasons, honest outcomes, and no silent loss.
6. The **popup state machine** (seven states), accessible and keyboard-usable, with a max height and a character count.
7. Hardened **pending hand-off** and the **concurrency and race tests**.
8. Documentation and test evidence in **EN and FR**.

### Out of scope (needs a later decision)

Page capture, image capture (URL or file), element picker, screenshots, settings page, remembered default destination/format, draft saving, rich/HTML formats, assisted paste handoff, analytics, accounts, backend, new permissions, Firefox for Android, other destinations (X, Reddit…), store listing.

---

## 3. Decisions for your approval

### 3.1 D-M2-1 — Read the selection page-side so Chromium keeps line breaks

**Problem (your tests, 26–27 Nov).** On Chromium the real context menu gives `info.selectionText` without line breaks. Firefox keeps them. The harness showed `getSelection().toString()` keeps `\n` (e.g. `First item\nSecond item\nThird item`). Neither browser keeps list markers or style; plain text is the agreed M2 scope.

**Options**

| Option                                      | How                                                                                                                                                                                                             | Pros                                                                                                        | Cons                                                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| A. Background upgrades the capture          | Background saves menu text, opens popup, then runs `scripting.executeScript` and writes a second "refinement"                                                                                                   | Popup is simple                                                                                             | Two writers and a second storage key: a new race (refinement arrives after the popup consumed the first capture); more background code |
| B. Background reads first, then opens popup | `await` the read before `openPopup()`                                                                                                                                                                           | Simple data                                                                                                 | **Breaks the M1 spike A rule:** Firefox below 149 can lose the user gesture across an `await`. Rejected                                |
| **C. Popup reads (recommended)**            | Background stores `selectionText` plus `tabId` and `frameId` and opens the popup (unchanged, no `await`). The popup shows the menu text, reads the clicked frame itself, and upgrades its own in-memory capture | One consumer, one writer; no cross-context race; same function serves the toolbar path; no browser sniffing | Popup does a little more work; swap can be seen if it arrives late (mitigated below)                                                   |

**Recommended rules for C**

1. The same reader runs on both browsers. On Firefox it will usually return identical text, so nothing visibly changes. No user-agent checks.
2. **Acceptance rule:** adopt the page text only if it equals the menu text after normalising whitespace (all whitespace runs, NBSP and line/paragraph separators become one space; trim). Otherwise keep the menu text. This is how "the primary subject is never silently replaced" is enforced.
3. The popup waits at most **300 ms** (tunable, `REFINE_WAIT_MS`) in `loading` for the page text before first paint. If it arrives later and the composition is still **pristine** (text equals the capture text), it is swapped in with a polite screen-reader note ("Line breaks restored"). If the user already edited, the late text is **ignored** (the user's edit wins; their words are not lost).
4. The swap creates a **new capture revision** (same `id`, new `text`, `textSource: page-…`); no capture object is mutated.
5. The read targets `{tabId, frameIds: [frameId]}`; if `frameId` is missing, the top frame. It uses the existing `scripting` + `activeTab` permissions (a menu click grants `activeTab`: Verified, MDN).
6. If the read fails (restricted page, cross-origin frame, tab navigated, timeout), keep the menu text. No error shown, because nothing was lost.
7. Reading order inside the page: a focused `<input>`/`<textarea>` with a usable range uses `value.slice(selectionStart, selectionEnd)`; otherwise `getSelection().toString()` (which also covers open shadow roots and `contenteditable`). This is the order already adopted in M1 spike B.

**Cross-origin iframes (U12, now answered by documentation).** MDN states `activeTab` covers the top-level page and same-origin frames, not cross-origin frames, and that Firefox MV3 dropped the MV2 behaviour (**Verified**, docs; Chromium behaviour to confirm manually in M2-0). So in a cross-origin frame the toolbar path cannot read, and the menu path keeps the browser's own `selectionText` (line breaks may be lost on Chromium there). I do **not** propose a new permission. This is a documented limitation.

**Gate:** M2-0 measures real `selectionText` against the page read on Chromium and Firefox before M2-5 is finalised. If the acceptance rule rejects legitimate cases (differences beyond whitespace), I come back to you with the data.

### 3.2 D-M2-2 — Pending hand-off contract (refines the M1 internal contract)

The approved design stays: background saves to `storage.session` and calls `openPopup()` back to back; the popup consumes. What I propose to change is only the **shape of what is stored**, because testing the M1 code on paper reveals real defects:

| Defect in M1 `consumePending`                      | Why it happens                                                                                          | Effect                                                                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Two overlapping reads both return the capture      | `get` then `remove` is not atomic; both `get`s finish before the first `remove`                         | Capture handled twice (e.g. mount-load and `onChanged`-load in the same popup)                               |
| `remove` deletes a **newer** capture it never read | A second menu click writes capture B between the first `get` (A) and the `remove` of the shared key     | B is lost silently                                                                                           |
| Event registered after the write is missed         | A listener registration reaches the browser asynchronously; a change in that gap raises no event        | Popup stays on "No capture yet" although a capture exists (**Unverified** in real browsers; tests will tell) |
| Stale capture from another tab                     | If `openPopup()` fails, the capture sits for 30 s and a later toolbar click on a different tab shows it | Wrong page's text and link                                                                                   |
| `savePending` / `openPopup` errors are `void`-ed   | Rejections are only logged                                                                              | Empty popup with no explanation                                                                              |

**Proposed contract**

- Each capture is stored under its **own key** `wizshare:pending:<captureId>` (append-only by the background). A consumer lists keys, takes the **newest** fresh one, and removes **only that key**. Older or expired keys are pruned. This removes the "delete someone else's capture" class entirely. Latest wins (documented).
- The envelope carries `tabId` and `frameId` (needed by D-M2-1) and `createdAt`; **TTL stays 30 s**.
- Within one popup, consumption goes through a **single serial queue** and is **de-duplicated by `captureId`**. The popup registers the change listener **before** its first read and does one **final re-check** before it ever shows "empty".
- If `openPopup()` rejects, the background **removes** its pending capture and logs a text-free warning. If `savePending` fails, the popup still works because its toolbar read finds the selection that is still on the page (graceful degradation).
- Envelopes are **validated** when read; unknown shapes and the legacy M1 key `wizshare:pending` are ignored and removed.
- **Known limit (kept honest):** exactly-once consumption across two _simultaneous extension pages_ needs a real lock or a single arbiter. `storage.session` has no atomic delete. I propose to **accept at-most-once within one popup** and treat cross-page double consumption as a documented limitation (one popup per window in normal use). I will test it manually (PC-M1). If it shows up, options are Web Locks (platform API, support in extension pages to be verified) or routing consumption through the background. Neither is planned now.
- At-most-once is preferred over at-least-once: if the popup dies in the few milliseconds between `remove` and render, the user simply re-selects. (Alternative "keep until acknowledged" would resurrect old captures.)

### 3.3 D-M2-3 — Popup max height and character count

**Verified:** popups are capped at **800 × 600 px** in Firefox (MDN) and Chromium (secondary source; Chrome's own page could not be fetched this session). Firefox sizes the popup from the `<body>`; width belongs on `<body>`. Beyond the cap the browser adds a scrollbar to the whole popup (what you saw with the 100k fixture).

**Decision proposed:** width **360 px** (unchanged); `body` **max-height 560 px** (40 px margin under the 600 px ceiling for browser chrome and rounding); the popup itself never scrolls. Inner regions scroll instead.

| Region                                                                  | Max height (px)   |
| ----------------------------------------------------------------------- | ----------------- |
| Header (logo, title)                                                    | 40                |
| Source line (title and host, one line, truncated)                       | 32                |
| Format selector (3 options)                                             | 48                |
| Text editor (5 lines × 22 + borders; `overflow-y: auto`)                | 112               |
| Character count row                                                     | 24                |
| Destination chooser (3 × 2 grid)                                        | 80                |
| Payload preview, read-only (3 lines × 20 + padding; `overflow-y: auto`) | 68                |
| Notice line (loss/compatibility/outcome; reserved)                      | 40                |
| Action row (primary button)                                             | 48                |
| Gaps and outer padding                                                  | 64                |
| **Total**                                                               | **556 (cap 560)** |

**Character count.** Shown under the editor as "N characters" (locale thousands separator), **counted in graphemes** with `Intl.Segmenter`, falling back to code points. The preview header shows "Message to send: N characters" for the selected destination. Separate internal limit: destinations that carry text inside a URL have a **maximum encoded URL length** (found in M2-0, never guessed). If exceeded, the destination is unavailable with the numbers ("about 1,240 characters too long for WhatsApp"); text is **never truncated silently**. Copy has no cap.

**Unverified (checked in M2-0):** `Intl.Segmenter` and `String.prototype.toWellFormed()` on Firefox 128; behaviour at 150% and 200% browser zoom (acceptance: no outer scrollbar at 100%; at ≥150% everything stays reachable even if the outer popup scrolls).

### 3.4 D-M2-4 — Compatibility rule

Detailed in section 7. In one line: **the user picks the format, the destination declares what it can carry, and a pure resolver returns `ok`, `ok with informed loss`, or `unavailable`.** The app never changes the format by itself. LinkedIn and Facebook accept a link only, so with a text format they are shown disabled with the reason and a "Use Source page link" button; the user presses it.

### 3.5 D-M2-5 — Outcomes

| Destination                            | Outcome label (honest)                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Copy                                   | "Copied to clipboard. Paste it where you want."                                                                    |
| WhatsApp, Telegram, LinkedIn, Facebook | "Composer opened. Review and send it there."                                                                       |
| Email                                  | "Hand-off attempted. Your email app or webmail should open." (the browser cannot tell us whether a handler exists) |

Never "shared", "posted" or "published". A destination's own page may still refuse or change the content; we cannot observe that.

---

## 4. Architecture: modules and responsibilities

The M1 layout and purity rule are kept (`lib/model`, `lib/formats`, `lib/share` are pure: no WXT, no React, no browser globals, no `platform/`, `ui/`, `components/`, `entrypoints/` imports).

```
lib/model/            PURE   (existing: capture.ts, url.ts)
  capture.ts                 + textSource field (revision-aware), still immutable
  composition.ts             Composition type + helpers (isPristine, withText)
  rendering.ts               Rendering type (parts) shared by formats and share
  payload.ts                 Payload, Delivery, Outcome types
  session.ts                 popup state types + pure reducer + guards
  text.ts                    countGraphemes, normalizeForCompare, toWellFormed wrapper
lib/formats/          PURE
  types.ts, registry.ts      Format recipe interface and list
  text-with-source.ts, text-only.ts, source-link.ts
lib/share/            PURE
  types.ts                   Destination descriptor
  resolve.ts                 compatibility resolver (the single decision point)
  encode.ts                  query/mailto encoding helpers
  destinations/              copy, whatsapp, telegram, email, linkedin, facebook
  registry.ts
lib/platform/         browser-facing (imports wxt/browser)
  pending.ts                 hardened store (D-M2-2)
  selection.ts               reader: executeScript wrapper + result picking
  selection-inject.ts        the self-contained function injected into pages
  active-tab.ts              tabs.query wrapper, restricted-page detection
  deliver.ts                 executors: clipboard, open-url (tabs.create)
components/popup/            React views per state, Editor, FormatPicker,
                             DestinationList, PayloadPreview, StatusNotice
entrypoints/popup/           App.tsx (thin), usePopupSession.ts (wires ports + reducer)
entrypoints/background.ts    menu handler: stores tabId/frameId, openPopup (no await)
docs/                        decisions.md, spikes.md (D–G), manual-test-matrix.md (+FR)
```

**Responsibilities and rules**

- **Resolver is the only place that decides compatibility.** UI and adapters never re-implement it.
- **Ports, not frameworks.** The hook receives `pendingStore`, `selectionReader`, `activeTab`, `deliverer`, `clock` as plain function arguments. Tests pass fakes; production passes the real ones. No DI library.
- **Background stays tiny:** register listeners at top level, store, open popup. It holds no state (Chromium service workers and Firefox event pages are unloaded at any time).
- **Privacy rule:** captured text and URLs are never logged and never leave the browser except through the user's explicit Deliver click. No `fetch`, no XHR. (Proposed small CI check: grep the built output for network calls.)
- **Untrusted content:** captured text is rendered only as text (React text nodes / `<textarea>` value). `react/no-danger` stays an error.
- **Dependencies:** none added. `Intl.Segmenter`, `toWellFormed`, `encodeURIComponent`, `URL` are platform APIs.

---

## 5. Contracts (field tables, no code)

**Capture (extended, immutable)** — `id`, `kind: text`, `capturedAt`, `origin: toolbar | context-menu`, `source {url, title}`, `text`, **new** `textSource: menu | page-selection | page-input-range`. A revision keeps `id` and `capturedAt`.

**PendingEnvelope** — `capture`, `createdAt`, `tabId`, `frameId` (may be absent). Stored under `wizshare:pending:<captureId>`.

**Composition** — `captureId`, `text` (starts equal to `capture.text`; **edits only change this**), `formatId`, `destinationId | none`. Derived: `pristine = text equals capture.text`.

**Rendering** (output of a format) — `parts` present among `text`, `title`, `url` (each string or absent); `plain` (the full plain-text layout). Also lists which parts are **required** for that format (primary subject) and which are **modifiers**.

**Format recipe** — `id`, `label`, `description`, `required parts`, `modifier parts`, `render(composition, source) → Rendering`.

**Destination descriptor** — `id`, `label`, `delivery: clipboard | open-url`, `fields` (e.g. `body`, `text`, `url`, `subject`, each with the parts it accepts), `maxEncodedUrlLength` (from M2-0, optional), `outcome: copied | composer-opened | handoff-attempted`, `evidence: verified | unverified` (kept in docs, not shown to users), `build(rendering) → Payload`.

**Resolution** (output of `resolve(rendering, destination)`) — `status: ok | ok-with-loss | unavailable`; `payload` (when not unavailable); `losses[]` (each: dropped part, plain-language message); `reason` (when unavailable: `cannot-carry-primary | too-long | no-shareable-url | empty`); `suggestedFormatId` (hint only, never applied automatically); `counts {characters, encodedUrlLength}`.

**Payload** — what will actually be handed over: for `clipboard` a `text`; for `open-url` a final `url` string plus the human-readable `plain` used in the preview.

**Delivery** — one attempt: `payload`, `attemptId`, `startedAt`. **Outcome** — `kind` (copied / composer-opened / handoff-attempted / failed), `message`, `errorCode` (failed only; no captured text inside).

**Session (popup state)** — `status` (7 values), `reason?`, `capture?`, `composition?`, `delivery?`, `outcome?`, `attemptId`. Reducer is pure; every async result carries `captureId` or `attemptId` and is ignored if stale.

---

## 6. Data flow: capture → preview → delivery

### 6.1 Context-menu path

```
User selects text, right-clicks, chooses "Share selection with WizShare"
 → background (user gesture):  store envelope {capture(menu text), tabId, frameId}   [no await]
                               action.openPopup()                                   [no await]
 → popup mounts:  status = loading
     1. register storage.session change listener
     2. consume newest fresh pending (serial queue, de-duplicated by captureId)
     3. capture found → start page read of {tabId, frameId} (timeout 3 s)
          · page text matches menu text apart from whitespace → new revision
          · mismatch / error / timeout → keep menu text
        wait up to 300 ms for step 3, then status = ready (late result swaps only if pristine)
 → ready: user edits text (composition), picks a format, picks a destination
     resolve(rendering, destination) → ok / ok-with-loss / unavailable
     preview shows Payload.plain + count; notice shows losses or the reason
 → Deliver (user click):  status = delivering
     clipboard: writeText() called synchronously in the click handler
     open-url:  tabs.create({url})
 → success (honest outcome label)  or  failure (error + Retry / Back)
```

### 6.2 Toolbar path

```
User clicks the toolbar button (grants activeTab)
 → popup mounts: loading → register listener → consume pending
     pending exists and its tabId equals the active tab → use it (as above)
     otherwise → active-tab wrapper → restricted page? → unsupported
                 else page read with allFrames:true (value range, then getSelection)
                    · one non-empty frame (prefer focused, then top) → capture(origin = toolbar)
                    · none → one final pending re-check → empty (no-selection)
 → continue as 6.1 from "ready"
```

### 6.3 Where data lives

Capture and composition live **in popup memory**. Only the pending envelope touches `storage.session` (memory-only, cleared when the browser closes). **No draft persistence in M2.** Important consequence: the popup closes when it loses focus, so unsaved edits are lost; see risk X-1 and open question Q-2.

---

## 7. Format and destination compatibility

### 7.1 Principle

Formats and destinations are **independent lists**. The resolver combines them. A format is a recipe saying which parts it contains and which are essential. A destination says which parts each of its fields can carry.

Resolution for each (format, destination) pair, in this order:

1. **Preconditions.** Text must not be empty after trimming. If the format needs a URL (or attribution is wanted) and the source URL is not http(s) (`about:`, `file:`, extension pages), the URL part is missing: for _Text with source_ it becomes an informed loss ("no shareable link for this page"); for _Source page link_ it is `unavailable: no-shareable-url`.
2. **Primary subject.** If any **required** part cannot be carried by the destination's fields: `unavailable: cannot-carry-primary`. The app never swaps the subject.
3. **Modifiers.** A modifier (title, URL in attribution) that cannot be carried is dropped with a message: `ok-with-loss`. A modifier moved to another field (email subject) is **not** a loss.
4. **Length.** If the final encoded URL exceeds the destination's verified cap: `unavailable: too-long` with numbers. No truncation.
5. Otherwise `ok`, with the payload and counts.

### 7.2 Formats (my reading of the approved layout, please confirm — item E)

| Format                         | Required | Modifiers   | Layout (plain text)                                                                                                         |
| ------------------------------ | -------- | ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Text with source** (default) | text     | title, link | selected text, blank line, page title, link on its own line                                                                 |
| **Text only**                  | text     | none        | selected text                                                                                                               |
| **Source page link**           | link     | title       | link (the title may accompany it where the destination can carry it). _Your selected text is not sent_: the preview says so |

Example of the default layout:

```
The quick brown fox jumps over the lazy dog.

Example Domain
https://example.com/page
```

### 7.3 Expected matrix (text capture, http/https page)

`✔` ok · `≈` ok with informed loss · `✖` unavailable (reason shown). Rows marked "unverified" depend on M2-0 results; a destination whose facts cannot be verified is **not shipped** (Facebook: removed if unreliable, as decided).

| Destination | Text with source                                   | Text only                            | Source page link   | Evidence today                                                                                                |
| ----------- | -------------------------------------------------- | ------------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------- |
| Copy        | ✔                                                  | ✔                                    | ✔                  | Verified (F2, both browsers)                                                                                  |
| WhatsApp    | ✔ (everything inside the message text)             | ✔                                    | ✔                  | URL form `wa.me/?text=` **Verified** (WhatsApp FAQ, no documented length limit); real cap **unverified** (U8) |
| Telegram    | ✔ (link in the link field, text in the text field) | ✔ if a link is not mandatory, else ✖ | ✔                  | URL form and rules **unverified** (official page not reachable this session)                                  |
| Email       | ✔ (subject = title, body = text + link)            | ✔ (empty subject)                    | ✔                  | `mailto:` rules **unverified** (opening it from an extension page, newline encoding, size limits)             |
| LinkedIn    | ✖ cannot carry text                                | ✖                                    | ≈ (title not sent) | **Unverified** (assumed link-only)                                                                            |
| Facebook    | ✖ cannot carry text                                | ✖                                    | ≈ (title not sent) | **Unverified** (assumed link-only); first candidate for removal                                               |

### 7.4 What the user sees

- Destination buttons use `aria-disabled` (not `disabled`) so the reason is reachable by keyboard and screen reader. The reason is visible text, e.g. "LinkedIn accepts a link only." plus a button "Use Source page link".
- Preview always shows the **Payload** (what leaves the popup), not the composition. Losses are listed above the primary button in plain words ("The page title will not be sent to LinkedIn.").
- The format choice is never changed by the app. Switching format keeps the composition text.

---

## 8. Popup

### 8.1 States (the seven approved states)

| State         | Meaning                                                | Sub-reason (data)                |
| ------------- | ------------------------------------------------------ | -------------------------------- |
| `loading`     | Consuming pending and/or reading the page              | none                             |
| `ready`       | Capture available; edit, choose format and destination | none                             |
| `empty`       | Nothing to share                                       | `no-selection`, `expired`        |
| `unsupported` | Cannot read this page from the toolbar                 | `restricted-page`, `read-failed` |
| `delivering`  | Delivery in progress                                   | none                             |
| `success`     | Outcome recorded (see 3.5)                             | outcome kind                     |
| `failure`     | Delivery failed                                        | error code                       |

### 8.2 Transitions (events carry `captureId` / `attemptId`; stale events are ignored)

| From               | Event                                              | To                   | Notes                                                  |
| ------------------ | -------------------------------------------------- | -------------------- | ------------------------------------------------------ |
| (start)            | `MOUNT`                                            | loading              |                                                        |
| loading            | `CAPTURE_READY`                                    | ready                | from pending or toolbar read                           |
| loading            | `NO_CAPTURE`                                       | empty (no-selection) | after the final pending re-check                       |
| loading            | `PENDING_EXPIRED`                                  | empty (expired)      | only if nothing else was found                         |
| loading            | `READ_BLOCKED`                                     | unsupported          | toolbar path only                                      |
| ready              | `EDIT_TEXT`, `CHOOSE_FORMAT`, `CHOOSE_DESTINATION` | ready                | updates composition only                               |
| ready              | `TEXT_REFINED`                                     | ready                | **only if pristine**, else ignored                     |
| ready              | `NEW_PENDING`                                      | ready                | **only if pristine**, else ignored (user work wins)    |
| ready              | `DELIVER`                                          | delivering           | guard: resolution is not `unavailable`, text not empty |
| delivering         | `DELIVERY_OK`                                      | success              |                                                        |
| delivering         | `DELIVERY_FAILED`                                  | failure              |                                                        |
| delivering         | `NEW_PENDING`, `TEXT_REFINED`                      | delivering           | ignored                                                |
| success            | `EDIT_AGAIN`                                       | ready                | keeps composition                                      |
| failure            | `RETRY`                                            | delivering           | new click = new user activation                        |
| failure            | `BACK`                                             | ready                | keeps composition                                      |
| empty, unsupported | `RECHECK`                                          | loading              | "Try again" button                                     |
| empty, unsupported | `NEW_PENDING`                                      | ready                |                                                        |
| any other pair     | any                                                | unchanged            | covered by an exhaustive table test                    |

**Note on `success` for composer destinations.** Opening a new tab normally takes focus and the browser closes the popup, so the user may never see `success` for WhatsApp/Telegram/LinkedIn/Facebook/Email; they see the composer itself. The state still exists for correctness and for Copy, where the popup stays open. Manual test MT-22 observes this on each browser.

### 8.3 Accessibility

Visible focus; logical tab order (editor → format → destinations → primary action); status messages in an `aria-live="polite"` region; destination group as a labelled radio group; contrast uses the approved tokens (`primary-strong` for text-on-colour); `prefers-reduced-motion` already respected.

---

## 9. Implementation phases

Size: S ≈ small, M ≈ medium, L ≈ large (relative). Each phase ends with `pnpm check` green, CI green, docs updated.

### M2-0 — Verification spikes (measure first)

**Objective:** replace the unverified facts with evidence before code depends on them.
**Work:** (D) measure real `selectionText` vs page read on Chromium (158 or latest) and Firefox 128 + latest with new fixtures; (E) destination research: official docs plus real opens for Telegram, LinkedIn, Facebook, WhatsApp (cap by trial: record the length where it breaks), `mailto:` (how to open it from an extension page without a new permission, newline encoding, size); (F) popup budget probe (100k text, zoom 100/150/200%); (G) `Intl.Segmenter`, `toWellFormed`, `info.frameId` on Firefox 128; cross-origin iframe behaviour with `activeTab` on Chromium (U12).
**Size:** M. Needs your manual runs. Results go in `docs/spikes.md` (spikes D–G).
**Acceptance:** each item has a result (Verified / Failed) with browser and version; for every destination the final decision is written (ship / ship with cap X / drop); any surprise that touches an approved decision is reported before M2-4/M2-5 continue. **Gate G1.**

### M2-1 — Model and composition (pure) · Size S

**Objective:** types and pure helpers for Capture revision, Composition, Rendering, Payload/Delivery/Outcome, text utilities.
**Acceptance:** compiles under strict TS; purity lint passes; unit tests for `countGraphemes` (emoji ZWJ, CJK, RTL, combining marks, 100k string), `normalizeForCompare`, `toWellFormed` wrapper (lone surrogates), `isPristine`.

### M2-2 — Formats (pure) · Size S

**Objective:** the three recipes and the registry.
**Acceptance:** table-driven tests for each format × (normal page, `file:` page, empty title, title with newline, text with leading/trailing blank lines, CRLF input, very long text); rendering never mutates the capture; layout matches the confirmed example (item E).

### M2-3 — Compatibility resolver (pure) · Size M

**Objective:** `resolve()` and encoding helpers, covering all rules of 7.1.
**Acceptance:** an exhaustive test over every format × destination × (http page / non-http page / empty text / over-cap) cell asserting status, losses, reason and payload; encoding vectors (`& < > # % + ? = / " '`, emoji, CJK, RTL, `\n`, `\r\n`, lone surrogate) produce valid URLs that decode back to the original; "never truncates" and "never auto-switches format" asserted explicitly. **Review checkpoint 1** (pure core).

### M2-5 — Capture and hand-off (platform) · Size L

**Objective:** D-M2-2 store, D-M2-1 reader, active-tab wrapper, background change (store `tabId`/`frameId`, clear pending when `openPopup()` rejects).
**Acceptance:** all **PC** and **PR** automated tests pass (section 11.3 and 11.4); `selection-inject` unit-tested under jsdom for every fixture type; manifest verification unchanged (same four permissions, no host permissions); the background handler still has no `await` between store and `openPopup`; Chromium harness run shows line breaks preserved for `#multi`. **Review checkpoint 2** (capture and races).

### M2-4 — Destinations and delivery · Size M

**Objective:** descriptors and builders from M2-0 results, plus `deliver.ts` executors (clipboard and open-url).
**Acceptance:** per destination, building the URL for the nasty-string set decodes back correctly; caps from M2-0 enforced by the resolver; `writeText` is invoked synchronously in the click handler (test asserts no `await` before it); executor errors map to failure outcomes without leaking captured text; Facebook/LinkedIn/Telegram only included if M2-0 verified them.

### M2-6 — Popup state machine and UI · Size L

**Objective:** reducer, hook, components, layout budget, accessibility, wiring.
**Acceptance:** exhaustive transition test passes; all seven states reachable and rendered; layout meets 3.3 (`scrollHeight ≤ 560` for 100k and 3-line text at 100% zoom in the Chromium harness); count shown and correct; keyboard-only run through ready → deliver; screen-reader labels present (checked with jsx-a11y lint plus manual); no `dangerouslySetInnerHTML`. **Review checkpoint 3** (release candidate).

### M2-7 — Close-out · Size S

**Objective:** evidence, docs, and release gate.
**Acceptance:** manual test matrix filled **only with tests actually performed** (separate automated vs manual, per browser and version); `docs/decisions.md`, `docs/spikes.md`, README updated; EN and FR versions of the M2 decision log and matrix; `verify-manifest` and sources-reproducibility still pass; CI green; list of accepted limitations written down.

---

## 10. Sequence and gates

```
G0 you approve this plan
 ├─ M2-0 spikes (needs your manual runs) ───────────────► G1 results reviewed
 └─ M2-1 → M2-2 → M2-3 (pure, no browser needed) ──────► Review checkpoint 1
                                   M2-5 (after G1 for the reader) ► Review checkpoint 2
                                   M2-4 (after G1 for destinations + M2-3)
                                   M2-6 (after M2-3, M2-4, M2-5) ► Review checkpoint 3
                                   M2-7 close-out ► you declare M2 closed
```

M2-0 and the pure phases run in parallel because the pure core does not depend on browser facts. I deliver a zip/PR at each checkpoint and wait for your go before the next phase.

---

## 11. Testing strategy

### 11.1 Levels

| Level                        | What                                                                                            | Where / how                                                                                                                   | In CI                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Static                       | Purity lint, `react/no-danger`, jsx-a11y, types, `verify-manifest`, sources reproducibility     | existing                                                                                                                      | yes                                                               |
| Unit (pure)                  | formats, resolver, encoding, text utils, reducer                                                | Vitest, jsdom                                                                                                                 | yes                                                               |
| Unit (platform with fakes)   | pending store, selection reader, delivery executors, background handler                         | Vitest + `fakeBrowser`, ports                                                                                                 | yes                                                               |
| Integration                  | popup hook + components with fake ports, timers, event ordering                                 | Vitest + Testing Library                                                                                                      | yes                                                               |
| Browser automated (Chromium) | popup layout, page-read fixtures, simulated menu click, concurrency with real `storage.session` | script like `spikes/run-chromium.mjs` (Playwright is already a devDependency, `^1.65.1`, and the harness imports it directly) | **no** (D-M2-6: keeps CI free of browser downloads and flakiness) |
| Manual                       | real menu, real popup, real destinations, Firefox 128 + latest, Chromium latest                 | matrix, section 11.6                                                                                                          | no                                                                |

Evidence rule (yours): a test is "Pass" only if it was performed; otherwise "Not performed". Automated and manual results are recorded separately, per browser and version.

### 11.2 Test data

A shared "nasty strings" set used by formats, resolver and encoders: plain; `& < > # % + ? = / \ " '`; smart quotes; emoji ZWJ and skin tones; CJK; RTL (Arabic) with partial selection; combining marks; `\n`, `\r\n`, tabs, leading/trailing blank lines; NBSP; lone surrogate; 100k characters; 1 character; empty/whitespace only. Fixtures in `docs/test-pages/` get additions: `<pre>`, `<br>` lines, nested lists, table, long paragraph (200k), text in a `contenteditable`, same-origin and cross-origin iframe.

### 11.3 Pending-capture concurrency tests (requested)

Automated unless marked. "Today" means what the **current M1 code** would do, so you can see these are not theoretical.

| ID               | Scenario                                                                                    | Expected after M2-5                                                                                   | Today (M1 code)                                           |
| ---------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| PC-1             | Two `consume()` calls started together, one capture                                         | Exactly one returns it, the other `null`                                                              | **Both return it** (reads finish before the first remove) |
| PC-2             | `get(A)` done, then capture B saved, then A's removal runs                                  | B survives and is delivered next; A's removal never touches B                                         | **B deleted, lost** (shared key)                          |
| PC-3             | A saved, B saved before any consume                                                         | B delivered, A pruned, no leftover keys                                                               | B overwrites A (works by accident, nothing pruned)        |
| PC-4             | `remove` rejects after `get`                                                                | Capture still shown once in this popup; next consume within TTL may return it (documented) ; no crash | Unhandled rejection                                       |
| PC-5             | TTL boundary: age = TTL, TTL+1, negative age (clock moved back)                             | TTL accepted, TTL+1 dropped and removed, negative age treated as fresh                                | Same for the first two, not specified for the third       |
| PC-6             | Corrupt envelope, wrong shape, legacy `wizshare:pending` key                                | Ignored and removed, no crash                                                                         | Corrupt value is returned as a capture                    |
| PC-7             | `onChanged` burst (set, remove, set) with the same `captureId`                              | Rendered once; reducer ignores the repeat                                                             | Re-runs the load each time                                |
| PC-8             | `savePending` rejects (quota or other) while `openPopup` succeeds                           | Popup falls back to the toolbar read and reaches `ready` with `origin = toolbar`                      | Empty popup                                               |
| PC-9             | 100k-character capture saved and consumed                                                   | Round trip identical                                                                                  | Not tested                                                |
| PC-10            | Envelope for tab 7 while the active tab is 9                                                | Ignored, removed                                                                                      | Shown (wrong page)                                        |
| PC-M1 _(manual)_ | Two extension pages open at once (popup page in a tab and the real popup); trigger the menu | At most one shows it in the runs; if both do, record as known limit                                   | Unknown                                                   |

### 11.4 Popup-opening race tests (requested)

| ID               | Scenario                                                                                                              | Expected                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| PR-1             | Pending written **before** the popup mounts                                                                           | `loading → ready`, no flash of "empty"                                                           |
| PR-2             | Pending written **after** the popup's first read                                                                      | Picked up by the listener; `ready`                                                               |
| PR-3             | Pending written **between** the first read and listener registration, with the event lost (fake suppresses the event) | Recovered by the final re-check; never stuck on "empty"                                          |
| PR-4             | Toolbar read in flight, then a pending for the same tab arrives                                                       | Pending wins if the user has not edited; otherwise ignored                                       |
| PR-5             | Popup unmounts mid-read                                                                                               | No state update, no React warning; capture handling as PC-4                                      |
| PR-6             | `openPopup()` rejects (stubbed)                                                                                       | Background removes the pending capture; no stale capture appears on a later toolbar click        |
| PR-7             | Two menu clicks before the popup mounts                                                                               | Latest capture shown; earlier one discarded (same as PC-3 from the popup side)                   |
| PR-8             | Popup already open with edits, a new pending arrives                                                                  | Edits kept, new pending ignored                                                                  |
| PR-9             | Page read takes longer than 300 ms, then longer than 3 s                                                              | Ready with menu text at 300 ms; late text swapped only if pristine; at 3 s the read is abandoned |
| PR-10            | Tab navigates between the menu click and the page read                                                                | Read fails, menu text kept, no error shown                                                       |
| PR-M1 _(manual)_ | Real menu click on Firefox 128, Firefox latest, Chromium, on a heavy page and on an idle page, 20 repeats each        | Popup shows the right capture every time; no "empty" flash; record failures                      |
| PR-M2 _(manual)_ | Click the menu item immediately after a previous popup closed                                                         | Same                                                                                             |

### 11.5 Other automated tests

- **Selection reader (jsdom + Chromium harness):** plain, Unicode, RTL, list, `<br>` lines, `<pre>`, input with range, `type=email` (null range falls back), textarea, `contenteditable`, open shadow root, same-origin frame, cross-origin frame (graceful failure), 100k, whitespace-only selection.
- **Acceptance rule:** equal modulo whitespace → adopted; different text → rejected; selection changed after the click → rejected.
- **Resolver matrix** and **reducer exhaustive table** (every state × every event).
- **Delivery:** `writeText` called in the click turn (no earlier `await`); `tabs.create` receives the exact URL; failures mapped without captured text.
- **Layout (Chromium harness):** `scrollHeight ≤ 560`, region scrollbars appear, count correct for 100k.

### 11.6 Manual test matrix (Firefox 128, Firefox latest, Chromium latest; fill only what you perform)

| ID    | Scenario                                                                                       | Expected                                                                                                          |
| ----- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| MT-01 | Menu on `#plain`                                                                               | Popup shows text, source, origin; default format and Copy selected                                                |
| MT-02 | Menu on `#multi` list                                                                          | **Chromium keeps three lines** in editor and preview; Firefox unchanged (D-M2-1)                                  |
| MT-03 | Menu on `<pre>`, `<br>` lines, table                                                           | Line breaks kept where the page has them; no structure expected                                                   |
| MT-04 | Menu on `#unicode`, `#rtl` (partial), emoji                                                    | Identical text; count in graphemes                                                                                |
| MT-05 | Menu on `#long` (100k)                                                                         | Popup height ≤ 560, no outer scrollbar, editor and preview scroll, count correct, Copy works                      |
| MT-06 | Menu inside input, textarea, `contenteditable`, shadow root                                    | Text exact; multi-line textarea keeps lines                                                                       |
| MT-07 | Menu in same-origin iframe                                                                     | Text from the frame                                                                                               |
| MT-08 | Menu in cross-origin iframe                                                                    | Text via browser text; no crash; note line-break behaviour                                                        |
| MT-09 | Toolbar with a selection                                                                       | Capture `origin = toolbar`                                                                                        |
| MT-10 | Toolbar without selection                                                                      | `empty` (no-selection) with helpful hint                                                                          |
| MT-11 | Toolbar on `about:`/`chrome://`, AMO/Chrome Web Store, PDF viewer, `view-source:`              | `unsupported`, clear message, no console errors that break the popup                                              |
| MT-12 | Menu on a restricted page (where the menu shows)                                               | Text still shared; attribution dropped with an informed notice                                                    |
| MT-13 | Edit text, switch format and destination back and forth                                        | Edits kept; original capture unchanged; preview always matches what is sent                                       |
| MT-14 | LinkedIn / Facebook with _Text with source_                                                    | Disabled with reason; "Use Source page link" works; format never auto-changes                                     |
| MT-15 | WhatsApp, Telegram, Email, LinkedIn, Facebook with each allowed format                         | Composer opens with the expected content; record real behaviour, caps, and encoding of `& # % +`, emoji, newlines |
| MT-16 | Text longer than a destination's cap                                                           | Destination unavailable with numbers; Copy still works                                                            |
| MT-17 | Copy then paste into a text area                                                               | Byte-identical, including newlines and emoji                                                                      |
| MT-18 | Copy without a fresh click (retry after failure)                                               | Works on the new click                                                                                            |
| MT-19 | Keyboard only: open, edit, choose, deliver                                                     | Reachable and operable, visible focus                                                                             |
| MT-20 | Screen reader pass (one reader per OS you have)                                                | Labels, live messages, disabled reasons announced                                                                 |
| MT-21 | 150% and 200% zoom                                                                             | No outer scroll at 100%; everything reachable at higher zoom                                                      |
| MT-22 | After opening a composer, does the popup stay open or close?                                   | Record per browser; wording in `success` stays honest                                                             |
| MT-23 | Pending lifecycle: menu click, wait 40 s, open popup from toolbar                              | Stale capture not shown                                                                                           |
| MT-24 | Menu click, switch tab quickly, open popup from the toolbar                                    | Wrong-tab capture not shown                                                                                       |
| MT-25 | `pnpm dev` and `pnpm dev:firefox` still load; production builds have the same four permissions | Pass                                                                                                              |

---

## 12. Risks and edge cases

| ID   | Risk / edge case                                                                                             | Severity  | Mitigation / decision                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------ | --------- | -------------------------------------------------------------------------------------------------------- |
| X-1  | The popup closes on focus loss, so **unsaved edits are lost**                                                | High (UX) | Out of M2 by scope; decide in Q-2 whether to add draft persistence in `storage.session` afterwards       |
| X-2  | `success` is not visible for composer destinations (popup closes)                                            | Medium    | Honest outcome wording; state kept for correctness; observed in MT-22                                    |
| X-3  | Destination URL contracts for Telegram, LinkedIn, Facebook, `mailto:` unverified; WhatsApp cap unknown       | High      | M2-0 gate; fail closed: not verified means not shipped                                                   |
| X-4  | `mailto:` gives no feedback when no handler exists; opening it from an extension page may differ per browser | Medium    | M2-0; outcome wording "Hand-off attempted"                                                               |
| X-5  | Destination silently truncates long text on its side                                                         | Medium    | Caps from trial, conservative margin, documented; never claim more than "composer opened"                |
| X-6  | Firefox below 149 loses user gesture across `await`                                                          | Medium    | Background handler unchanged (no `await`); popup read is separate; `writeText` called before any `await` |
| X-7  | Cross-origin iframes unreadable on the toolbar path                                                          | Low       | Documented limit; menu path still works; no new permission                                               |
| X-8  | Cross-page double consumption (two extension pages)                                                          | Low       | At-most-once within a popup; manual PC-M1; escalation options listed in 3.2                              |
| X-9  | Lone surrogates make `encodeURIComponent` throw                                                              | Medium    | Normalise with `toWellFormed` before encoding; unit-tested (needs M2-0 check on Firefox 128)             |
| X-10 | Page-side text differs from menu text beyond whitespace                                                      | Low       | Acceptance rule keeps the menu text; M2-0 measures real differences                                      |
| X-11 | `activeTab` expires on navigation (Firefox: any new document)                                                | Low       | Read failure keeps menu text; toolbar path asks the user to retry                                        |
| X-12 | Large selections (100k+): count and render performance                                                       | Low       | Debounce count, `Intl.Segmenter` fallback to code points above a threshold, regions scroll               |
| X-13 | Captured content in logs or crash reports                                                                    | Medium    | Rule: never log text or URLs; error codes only; reviewed in PR checklist                                 |
| X-14 | Firefox 129–148 and Android untested                                                                         | Low       | Already accepted in M1; stated in close-out                                                              |
| X-15 | jsdom tests cannot prove real popup behaviour                                                                | Medium    | Manual matrix and Chromium harness cover the gap; evidence rule keeps reports honest                     |
| X-16 | My M2 baseline (section 1) differs from what you approved                                                    | Medium    | Item A in section 0                                                                                      |
| X-17 | Title is empty or very long                                                                                  | Low       | Fallback to host name; truncate only in the source line display, never in the payload                    |
| X-18 | Text contains only whitespace                                                                                | Low       | Treated as empty state; Deliver disabled                                                                 |

---

## 13. Open questions

- **Q-1.** Confirm or correct the layout in 7.2 and the scope baseline in section 1 (items A and E).
- **Q-2.** Draft persistence (keep edits if the popup closes): out of M2 as proposed. OK, or do you want it in M2?
- **Q-3.** Default selected destination in the popup: I propose **Copy** (no external side effect). OK?
- **Q-4.** Should I also mirror this plan and the M2 decisions into the repo `docs/` after approval? (Recommended, in EN and FR, as for M1.)

---

## 14. Definition of done for M2

M2 is closed when all of these are true:

1. From the context menu and the toolbar, on Firefox 128, Firefox latest and Chromium latest, a user can select text, preview and edit it, choose a format, choose a destination, and deliver to each destination that M2-0 verified, with honest outcomes.
2. Chromium keeps line breaks for multi-line selections (D-M2-1), and no browser silently replaces the selected text.
3. No silent loss: every dropped part is announced; no truncation; formats never switch on their own.
4. The popup never exceeds 560 px in height at 100% zoom, scrolls inside its regions, and shows the character count.
5. All PC and PR automated tests pass; the manual race runs (PC-M1, PR-M1, PR-M2) are performed and recorded.
6. Permissions are still exactly `activeTab`, `contextMenus`, `storage`, `scripting`; no host permissions; Firefox minimum 128; CI green; sources zip still reproduces the build.
7. Documentation and test evidence exist in EN and FR, with automated and manual results separated, and unperformed tests shown as "Not performed".
8. Accepted limitations are listed (cross-origin frames on the toolbar path, cross-page double consumption, no draft persistence unless Q-2 says otherwise, Firefox 129–148 and Android untested).

---

## Sources checked for this plan

- MDN, [Popups](https://developer.mozilla.org/Add-ons/WebExtensions/Popups): Firefox popup up to 800 × 600 px, sized from `<body>`.
- extension.js.org, [Popup sizing](https://extension.js.org/docs/implementation-guide/popup-sizing): Chromium 800 × 600 maximum (secondary source).
- MDN, [activeTab permission](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/activeTab_permission): context-menu click grants it; top-level and same-origin frames only; Firefox ends it on any new-document navigation.
- Chrome, [contextMenus API](https://developer.chrome.com/docs/extensions/reference/api/contextMenus): `OnClickData.frameId`, `frameUrl`, `selectionText` (does not say whether line breaks are kept; your Chromium test shows they are not).
- MDN, [action.openPopup()](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/action/openPopup): rejects if the popup is not opened; unfocused-window rule from Firefox 149 and in Chrome.
- WhatsApp, [How to use click to chat](https://whatsapp.com/faq/en/general/26000030): `wa.me/?text=<urlencoded>`; no length limit documented.
- Not reachable this session (so **unverified**): official Telegram, Facebook and LinkedIn share documentation; Chrome's own activeTab and popup-size pages.
