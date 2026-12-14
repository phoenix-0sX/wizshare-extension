# WizShare extension: working rules for Claude Code

WizShare ("Your magic shortcut for sharing") is a browser extension that captures content from a webpage and
shares it in the format and destination the user chooses. This repo is the extension only (WXT + React +
TypeScript + Tailwind v4). The web app/backend is a separate, later repository. No monorepo, no backend,
no accounts, no analytics in M2.

The owner is **Lanja**, an experienced Vue/Nuxt/Laravel developer who is newer to React and browser
extensions. Explain React-specific and extension-specific concepts when useful; do not over-explain basics.
Lanja is not fully proficient in English: **documentation deliverables are kept in English and French**
(`*.md` and `*.fr.md`), chat replies can stay in English. Explain unfamiliar jargon (spike, gate, AMO...).

## Commands

| Command                             | Use                                                                     |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`    | Install (Node 22 via `.nvmrc`, pnpm 10 via Corepack: `corepack enable`) |
| `pnpm check`                        | Lint + typecheck + unit tests. Run before every report                  |
| `pnpm build` / `pnpm build:firefox` | Production builds (both MV3) into `.output/`                            |
| `node tools/verify-manifest.mjs`    | Must pass after both builds (exact permission set, no spike leak)       |
| `pnpm exec prettier --check .`      | CI runs this; run `--write` before committing                           |
| `pnpm dev` / `pnpm dev:firefox`     | Dev builds with reload                                                  |
| `WXT_SPIKE=1 pnpm exec wxt build`   | Dev-only spike build (never ship; rebuild without it)                   |

## Non-negotiable constraints (approved by Lanja; change only with explicit approval)

- Manifest V3 for Chromium and Firefox. Firefox `strict_min_version` 128.
- Permissions are exactly `activeTab`, `contextMenus`, `storage`, `scripting`. No `host_permissions`, no static
  `content_scripts`, no `clipboardWrite`, no `downloads`, no `execCommand`.
- No new dependencies without first explaining why and getting approval.
- Pure layers `lib/model`, `lib/formats`, `lib/share` must not import WXT, React, browser globals,
  `platform/`, `ui/`, `components/` or `entrypoints/` (ESLint enforces it; `tools/lint-boundary.test.ts`).
- Background hand-off: save to `storage.session` and call `openPopup()` back to back, **no `await` between them**.
- Clipboard: `navigator.clipboard.writeText()` synchronously in the user's click handler, before any `await`.
- Captured content is immutable (new revision, never mutation); preview edits change only the composition.
- Render captured text as text only (never HTML; `react/no-danger` is an error).
- Never log captured text or source URLs. No network calls from the extension itself.
- Never silently truncate content; never change the user's chosen format automatically; never claim content
  was "shared", "posted" or "published" (honest outcomes: Copied / Composer opened / Hand-off attempted).
- A destination ships only with recorded evidence in `docs/spikes.md`; otherwise mark it unverified or failed
  and exclude it. Do not invent APIs, URL contracts, limits or browser capabilities.
- Do not refactor unrelated M1 code. Any necessary M1 change must be justified and covered by tests.

## Working protocol

1. Inspect the repo before changing anything; say briefly what you will implement and which files change.
2. Implement only the current approved phase. Stop at each gate/review checkpoint and wait for Lanja.
3. Run `pnpm check`, both builds and `verify-manifest` where applicable; update docs (EN and FR).
4. Report: what changed, tests **actually performed**, results, known limitations, what Lanja must test manually.
5. **Evidence rule:** never mark a test passed unless it was run. Keep automated and manual results separate,
   per browser and version. Distinguish verified documentation, tests, and assumptions.

## M2 plan and state

Plan: `docs/m2-plan.md` / `docs/m2-plan.fr.md` (IDs M2-0..M2-7, D-M2-1..6, PC-/PR-/MT- tests).
Decisions: `docs/m2-decisions.md` / `.fr.md`. Evidence: `docs/spikes.md` (M2-0 section) / `docs/spikes.fr.md`.
The Product Blueprint lives in Lanja's claude.ai Project, not in this repo: ask Lanja if you need it.

| Phase                                          | State                                                                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| M2-0 spikes                                    | Tooling done. **Gate G1 open:** Lanja must run the manual tests (MD-_, G-1, E-_, F-*) and decide on LinkedIn/Facebook (recommended: exclude) |
| M2-1 model, M2-2 formats, M2-3 resolver (pure) | Done, 126 tests, **review checkpoint 1 pending**                                                                                             |
| M2-5 capture and pending hand-off              | Not started (needs G1 for the selection reader; D-M2-2 store design is approved)                                                             |
| M2-4 destinations and delivery                 | Not started (needs G1; add verified destinations as data only)                                                                               |
| M2-6 popup state machine and UI                | Not started                                                                                                                                  |
| M2-7 close-out                                 | Not started                                                                                                                                  |

Known facts to carry over: two M1 defects were reproduced under `fakeBrowser` (concurrent consumes both
succeed; a newer capture can be deleted by an older read's `remove`), fixed by D-M2-2 in M2-5. Telegram's share
link requires `url`; LinkedIn and Facebook have no usable official share-by-URL documentation.
`encodeURIComponent` throws on lone surrogates (confirmed on Chromium 153); text goes through `toWellFormed`.

## Starting a session

Read this file, `docs/m2-decisions.md` and the M2-0 section of `docs/spikes.md`, then ask Lanja for the manual
M2-0 results (or their decision on LinkedIn/Facebook) before starting any work that depends on them.
