# Decision log

| ID         | Decision                                                                        | Why / status                                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1         | Build **MV3 for both** Firefox and Chromium (`manifestVersion: 3`)              | One behaviour to maintain. Firefox gets an event page, Chromium a service worker; the background only registers top-level listeners so both work. **Confirmed**: built manifests verified.                                                  |
| D-PERM     | Permissions: `activeTab`, `contextMenus`, `storage`, `scripting`. Nothing else. | Approved. `clipboardWrite`/`downloads` stay out unless a spike proves necessity (none has). Enforced by `tools/verify-manifest.mjs` in CI.                                                                                                  |
| D-FF-MIN   | Firefox `strict_min_version` = **128.0** (proposed, replaces the earlier 140)   | See below. **Verified on Firefox 128.0 and 160.0.1** (F1 popup opens from the real menu click, F2 clipboard). **Decision (Lanja, 26 Nov 2026): keep 128.** 128 loads with a harmless warning for `data_collection_permissions` (see below). |
| D-TOKENS   | Added `primary-strong` = `#2B6CB0`                                              | Calculated WCAG contrast: white on blueprint primary `#4F9DE8` = **2.87:1** (fails AA); navy `#183B63` on it = 3.97:1 (fails); white on `#2B6CB0` = **5.42:1**; navy on white = 11.38:1. Use `primary` for accents/large graphics only.     |
| D-TOOLING  | TypeScript **6.0.x** and ESLint **9.x** pinned                                  | `pnpm add` pulled TypeScript 7.0.2 and ESLint 10, but `typescript-eslint` 8.72 peers on TS `<6.1` and `eslint-plugin-jsx-a11y`/`-react` peer on ESLint `<=9`. Revisit when the plugins support them.                                        |
| D-SCAFFOLD | Scaffolded by hand instead of `wxt init`                                        | `wxt init` failed listing templates (GitHub API rate limit, HTTP 403). Equivalent layout; WXT 0.21.5 + `@wxt-dev/module-react`.                                                                                                             |
| D-SPIKE    | Spike entrypoint/hook compiled in only with `WXT_SPIKE=1`                       | Keeps test hooks out of release builds; verified by `verify-manifest.mjs` and by grep of the output.                                                                                                                                        |
| D-SOURCES  | `spikes/out/**` excluded from the AMO sources zip                               | WXT included built output by default; reviewers need readable sources.                                                                                                                                                                      |
| D-PURE     | Pure layers enforced by lint                                                    | Keeps model/formats/share portable and unit-testable.                                                                                                                                                                                       |

## D-FF-MIN: why 128, not 140

Sources checked this session:

- **MV3 floor is Firefox 109**: MDN release notes confirm MV3 support plus `scripting`, `action` and
  `host_permissions` from 109.
- **`data_collection_permissions` floor**: a Mozilla add-ons forum reply from an extension-platform engineer
  states that Firefox **127 and below error** if the key is present and recommends `strict_min_version`
  `128.0`. (Forum post, not formal documentation; AMO validation should confirm.)
- **Where 140/142 come from**: Mozilla's announcement names Firefox 140 (desktop) / 142 (Android) as the
  versions with the built-in data-consent UI. That matters only for extensions that collect data. WizShare
  declares `required: ["none"]` and collects nothing, so nothing essential needs 140.
- **Required for new extensions** since 3 Nov 2025, and once a version declares it, later versions must too.

Conclusion: **128.0** is the lowest version I can justify. Caveat: before Firefox 149 `action.openPopup()` needs a
user-gesture context; the menu-click handler provides one, but Firefox has lost the gesture across `await`s
in other reports, so the handler calls `storage.set` and `openPopup()` back to back without awaiting. That
must be confirmed on a real Firefox 128 (F1). If it fails below 149, the options are: raise the minimum to 149
for the context-menu path, or open the popup page in a small window (`windows.create`) as the fallback.
Neither is applied; I need your decision if it comes to that.

### Update after manual Firefox tests (25 Nov 2026)

- **F1 and F2 passed on Firefox 128.0 and 160.0.1.** The back-to-back `storage.set` + `openPopup()` handler works
  from a real menu click on 128.0, so neither the 149 minimum nor the `windows.create` fallback is needed.
- **Correction to the forum-based claim above:** Firefox 128.0 does **not** error on `data_collection_permissions`;
  it only logs a manifest warning ("unexpected property") and ignores the key. `web-ext lint` reports the same as a
  warning (supported from 140 desktop, 142 Android). Firefox 127 and below were not tested.
- **Decided 26 Nov 2026: keep 128 and accept these warnings.** (Alternative considered: raise it to 140 to
  remove the desktop warning (cost: users on 128 to 139, who are untested either way). Android would still warn
  until its own minimum is 142.)
- Versions 129 to 148 were not tested. The `UNSAFE_VAR_ASSIGNMENT` lint warnings come from react-dom.

## M1 acceptance review (updated 27 Nov 2026, afternoon)

Evidence key: **Automated** (scripts, unit tests, Playwright, CI), **Manual** (a person in a real browser), **Not done**.

| #   | Acceptance criterion                                                                                                                | Result         | Evidence and what is outstanding                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fresh clone: frozen install, lint, typecheck, tests and both builds pass; **CI is green**                                           | **Partly met** | Automated: passed on a fresh clone in a sandbox (Claude), and the first GitHub Actions run passed every step up to the artifact upload. The upload step failed (hidden `.output` folder skipped by `upload-artifact@v4`); `include-hidden-files: true` is applied but **a green re-run has not yet been seen**. |
| 2   | `dev` and `dev:firefox` both load the extension; popup shows the tokenised shell; the menu item appears on a selection              | **Met**        | Manual (Lanja, 27 Nov): `pnpm dev` and `pnpm dev:firefox` run well on Chromium and Firefox; popup shell and menu item work in Firefox 128.0, 160.0.1 and Chromium 158.                                                                                                                                          |
| 3   | Built manifests: MV3, exactly the four permissions, no host permissions or content scripts, Firefox ID and data declaration present | **Met**        | Automated: `tools/verify-manifest.mjs` (also in CI); Playwright confirms loaded permissions on Chromium 153 and 159.                                                                                                                                                                                            |
| 4   | `pnpm zip:firefox` produces an extension zip and a sources zip                                                                      | **Met**        | Automated: run by Claude and by CI (the reproducibility step, which needs both zips, passed).                                                                                                                                                                                                                   |
| 5   | `docs/spikes.md` records outcomes of spikes A and B with a decision for each                                                        | **Met**        | Decisions table added 26 Nov. One B proposal (read the selection page-side to keep line breaks) awaits approval in the M2 plan.                                                                                                                                                                                 |
| 6   | The purity lint rule fails when `lib/model` imports `wxt/browser`                                                                   | **Met**        | Automated: `tools/lint-boundary.test.ts`.                                                                                                                                                                                                                                                                       |

**Closed since 26 Nov:** M1-4 and M1-5 (reported OK); `pnpm dev` / `pnpm dev:firefox` (reported OK 27 Nov); F3 per-case results on Firefox 128.0, 160.0.1 and Chromium 158,
including full capture of the long text.

**Still outstanding (none blocks M2):**

1. Confirm a green GitHub Actions run after the `include-hidden-files` fix (criterion 1); a re-run is in progress.
2. AMO validation upload and ID acceptance: deferred until publishing.
3. Accepted limitations: Firefox 129 to 148 and Android cannot be tested; the F3 and M1-4/M1-5 reports were given in
   summary form, not itemised by browser or fixture.
