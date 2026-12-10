# M2 decision log (EN)

French version: `docs/m2-decisions.fr.md`. Plan: `docs/m2-plan.md`. Evidence for browser and destination
facts: `docs/spikes.md` (M2-0 section).

## G0 approvals (Lanja)

| ID     | Decision                                                                                                                                   | Status   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| A      | M2 scope baseline: the text slice of the plan                                                                                              | Approved |
| D-M2-1 | The popup reads the selection page-side; adopt it only if equal to the menu text after whitespace normalisation, else keep the menu text   | Approved |
| D-M2-2 | Pending hand-off: one key per capture, latest wins, validated envelopes, no duplicate consumption within one popup, no-await hand-off kept | Approved |
| D-M2-3 | Popup 360 px wide, max 560 px high, internal scrolling, grapheme count                                                                     | Approved |
| D-M2-4 | Formats and destinations independent; never truncate silently; never change the chosen format automatically                                | Approved |
| D-M2-5 | Honest outcome wording; never "shared", "posted" or "published"                                                                            | Approved |
| D-M2-6 | No new dependency for browser automation; Chromium checks stay outside CI                                                                  | Approved |
| E      | Text with source layout: selected text, blank line, page title, source URL                                                                 | Approved |
| Q-2    | Draft persistence stays out of M2; edits may be lost when the popup closes (documented limitation)                                         | Approved |
| Q-3    | Default destination: Copy                                                                                                                  | Approved |
| Q-4    | M2 decision log, test matrix and docs kept in EN and FR in the repository                                                                  | Approved |

The six destinations are **candidates**. A destination ships only with recorded evidence; otherwise it is marked
unverified or failed and excluded.

## Implementation notes (9-10 Dec 2026)

| Note                                                                                                                                                                                                    | Why                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New unavailability reason `missing-required-field` (beyond the plan's list)                                                                                                                             | Telegram documents `url` as required, so a text-only share has no valid form there. A destination can declare `requiredFields`.                             |
| `Capture.textSource` is **optional** for now                                                                                                                                                            | M1 code and tests build captures without it. It becomes required when M2-5 changes the background handler.                                                  |
| Destinations are data (`fields`, `url` template, `requiredFields`, `maxEncodedUrlLength`, `evidence`); the resolver and URL builder are generic                                                         | Lets verified M2-0 results be applied later without code changes. `maxEncodedUrlLength` is set only from recorded evidence; absent means "no verified cap". |
| Only `copy` is registered                                                                                                                                                                               | It is the only destination with evidence (M1 F2). Test-only fixtures in `resolve.test.ts` are labelled as not being evidence.                               |
| `source-link` renders title and link; the title is a modifier                                                                                                                                           | Matches the plan matrix (link-only destinations drop the title with an informed loss).                                                                      |
| Wxt config removes every `spike*` entrypoint from normal builds; `verify-manifest.mjs` checks both spike pages                                                                                          | The M2-0 tooling adds `spike-popup`. No permission or manifest change.                                                                                      |
| M1 defects confirmed against the real code under `fakeBrowser` (throwaway test, not committed): two concurrent consumes both return the capture; a newer capture is deleted by an older read's `remove` | These are simulated-browser results, not real-browser ones. Real-browser checks stay in the manual matrix.                                                  |

## Gates

| Gate                                         | State                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| G1 (M2-0 findings)                           | **Open.** Tooling done; no manual test performed; decision on LinkedIn and Facebook needed |
| Review checkpoint 1 (pure core M2-1 to M2-3) | **Ready for review** (see the report)                                                      |
| M2-5, M2-4, M2-6, M2-7                       | Not started                                                                                |
