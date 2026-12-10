# WizShare extension

Your magic shortcut for sharing. A browser extension (WXT + React + TypeScript + Tailwind v4) that captures
content from any webpage and shares it in the format and destination the user chooses.

Status: **M1 complete. M2 (text slice) in progress:** M2-0 tooling and the pure core (M2-1 to M2-3) are done and awaiting review;
M2-0 manual results (gate G1) are pending. See `docs/m2-plan.md`, `docs/m2-decisions.md` (EN) and the `.fr.md` versions.

## Requirements

- Node 22 (`.nvmrc`), pnpm 10 (`packageManager` in `package.json`; use Corepack: `corepack enable`).

## Commands

| Command                             | What it does                                        |
| ----------------------------------- | --------------------------------------------------- |
| `pnpm install`                      | Install (also runs `wxt prepare`)                   |
| `pnpm dev` / `pnpm dev:firefox`     | Dev build with reload, opens the browser            |
| `pnpm build` / `pnpm build:firefox` | Production builds (both MV3) into `.output/`        |
| `pnpm check`                        | Lint + typecheck + tests                            |
| `pnpm format` / `pnpm format:check` | Prettier                                            |
| `node tools/verify-manifest.mjs`    | Asserts permissions/manifest match the approved set |
| `pnpm zip:firefox`                  | Extension zip **and** sources zip for AMO           |

## Structure

```
entrypoints/   background.ts, popup/ (React), spike/ (dev-only, see below)
lib/model/     PURE: types (Capture, ...), URL helpers
lib/formats/   PURE: format recipes (text with source, text only, source link)
lib/share/     PURE: destination descriptors (data), URL builder, compatibility resolver
lib/platform/  browser-facing code (storage hand-off, executors, collectors)
components/    (M2) React components
docs/          decisions.md, spikes.md, manual-test-matrix.md, test-pages/
spikes/        Chromium spike harness (not shipped)
tools/         manifest verification, lint-boundary test
```

**Purity rule.** `lib/model`, `lib/formats`, `lib/share` must not import WXT, React, browser APIs or
`platform/`/`ui/` code, and must not use browser globals. ESLint enforces this and
`tools/lint-boundary.test.ts` proves the rule fires.

## Permissions (approved set; do not extend without a decision)

`activeTab`, `contextMenus`, `storage`, `scripting`. No host permissions, no static content scripts, no
`clipboardWrite`, no `downloads`. `node tools/verify-manifest.mjs` fails CI if this drifts.

## Spike harness

The `spike` entrypoint and a test hook in the background exist **only** when building with `WXT_SPIKE=1`:

```bash
WXT_SPIKE=1 pnpm exec wxt build && rm -rf spikes/out/chrome-spike && cp -r .output/chrome-mv3 spikes/out/chrome-spike
node spikes/run-chromium.mjs spikes/out/chrome-spike     # needs Playwright + Chromium
```

Rebuild without `WXT_SPIKE` before producing release artifacts. Findings: `docs/spikes.md`.

## Firefox / AMO

`pnpm zip:firefox` produces `*-firefox.zip` and `*-sources.zip`. Reviewers rebuild from the sources zip:
`pnpm install --frozen-lockfile && pnpm build:firefox` (Node 22, pnpm 10). Add-on ID: `wizshare@lanja.dev`
(not yet confirmed accepted by AMO).
`tools/check-sources-reproducible.sh` (also run in CI) proves the sources zip rebuilds the shipped extension exactly.
