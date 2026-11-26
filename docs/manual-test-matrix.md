# Manual test matrix

Evidence types: **Manual** = performed by a person in a real browser. **Automated** = Playwright harness
(`spikes/run-chromium.mjs`, simulated menu click) or unit tests. A cell is "Pass" only if the test was actually
performed; otherwise it says "Not performed" or "Not reported".

Testers and versions: Firefox **128.0** and **160.0.1** (Lanja, Manjaro Linux, 25 to 26 Nov 2026, temporary add-on
from `.output/firefox-mv3`). Chromium manual: Lanja, version not stated, summary report only. Chromium automated:
Claude on 153 (sandbox), Lanja on 159.0.8154.6.

| #    | Scenario                             | Expected                                                        | Firefox 128.0 (manual)                                                               | Firefox 160.0.1 (manual)                                  | Chromium (manual)          | Chromium (automated)                                                                                         |
| ---- | ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| M1-1 | Load the built extension             | No manifest warnings; icon visible                              | Pass, with 1 expected warning (`data_collection_permissions` unsupported before 140) | Pass, no errors                                           | Reported OK (summary only) | Pass: loads; permissions exactly activeTab, contextMenus, storage, scripting; no host permissions (153, 159) |
| M1-2 | Select text, open context menu       | "Share selection with WizShare" present                         | Pass (used in F1)                                                                    | Pass (used in F1)                                         | Reported OK (summary only) | Not applicable: native menus cannot be driven by Playwright                                                  |
| M1-3 | Click the menu item                  | Popup opens showing the captured text, source and origin        | Pass (F1)                                                                            | Pass (F1)                                                 | Reported OK (summary only) | Pass with a **simulated** click (153, 159)                                                                   |
| M1-4 | Open the popup from the toolbar      | Empty-state message                                             | Not performed                                                                        | Not performed                                             | Not performed              | Unit test only (`App.test.tsx`, jsdom); not run in a browser                                                 |
| M1-5 | Menu item absent without a selection | Not shown                                                       | Not performed                                                                        | Not performed                                             | Not performed              | Not applicable                                                                                               |
| M1-6 | "Token check" button                 | Blue button renders with the `primary-strong` colour; no action | Not reported                                                                         | Seen rendering; does nothing by design (no click handler) | Not reported               | Not applicable                                                                                               |

## Spike tests (procedure in `docs/spikes.md`)

| Test | What                                       | Firefox 128.0                                                                          | Firefox 160.0.1                                                  | Chromium (manual)                                                                   | Chromium (automated)                                                            |
| ---- | ------------------------------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| F1   | `openPopup()` from the real menu click     | Pass                                                                                   | Pass                                                             | Reported same as Firefox                                                            | Simulated click only                                                            |
| F2   | `writeText` with and without a click       | Pass: click OK and paste identical; no click gives `NotAllowedError` (user activation) | Pass: same                                                       | Reported same as Firefox (no detail)                                                | Pass for click and paste; no-click test not discriminating (Chromium allows it) |
| F3   | `selectionText` fidelity via the real menu | Not reported                                                                           | Pass for all fixtures, summary only; `#long` not fully displayed | Reported same, but **line breaks and list structure lost**; scrollbar for long text | Page-side reads only (`selectionText` not measured)                             |
| F4   | Manifest, `web-ext lint`, AMO              | Loads with the `data_collection_permissions` warning                                   | Loads; `web-ext lint` 0 errors, 4 warnings (see spikes.md)       | Not applicable                                                                      | `tools/verify-manifest.mjs` passes (run by Claude)                              |
| F4b  | AMO validation upload and ID acceptance    | Not performed                                                                          | Not performed                                                    | Not applicable                                                                      | Not applicable                                                                  |

## Observations and limits that remain relevant

- The F3 per-row table was not itemised; only "pass except `#long` display" was reported. Whether the full ~100k
  characters were **captured** (not just displayed) was not checked.
- Chromium manual results were given as "same as F1 to F4" with a version missing and no per-item detail.
- Firefox 129 to 148, Firefox for Android and Firefox PDF viewer behaviour (unless covered by F3) were not tested.
- M1-4 and M1-5 were never performed in a browser.
