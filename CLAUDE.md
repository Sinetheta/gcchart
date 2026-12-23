# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

gcchart renders a user's daily GitHub contributions (Commits / PRs / Issues / Reviews) as a self-contained SVG stacked bar chart with an optional cumulative "Total" line. It ships two ways from one codebase:

- **CLI** (`npx gcchart`): `bin/gcchart.js` → `dist/cli.js` (built from `src/cli.ts`). Prompts for user/token, renders every variant to `./contribution-chart/`, writes a preview `index.html`, and can share a PNG to X.
- **GitHub Action** (`pipipi-dev/gcchart@v1`): `action.yml` runs the `Dockerfile`, whose entrypoint is `dist/action.js` (from `src/action.ts`). Renders the files listed in the `outputs` input and force-pushes them to an orphan `output` branch.

ESM (`"type": "module"`, NodeNext): relative imports in TypeScript must use `.js` extensions. Node >= 20.

## Commands

```bash
npm install
npm run lint      # tsc --noEmit (type-check only; covers src/ and scripts/)
npm run build     # rimraf dist && tsc -p tsconfig.build.json (src/ only)
npm run sample    # regenerate sample/*.svg + sample/index.html from synthetic data
GITHUB_TOKEN=ghp_xxx GITHUB_USER=someone npm run fetch   # run the CLI from source via tsx
```

There is no test suite or linter beyond `tsc`. CI (`.github/workflows/ci.yml`) runs lint, build, then **sample drift check**: it re-runs `npm run sample` and fails if `git diff` shows changes to tracked files under `sample/`. Newly generated files are untracked, so the check misses them: commit any new `sample/` files yourself.

## Data pipeline

`github.ts` → `aggregate.ts` → `svg/` (both entry points share this pipeline):

1. **Fetch** (`src/github.ts`): GraphQL `contributionsCollection`. The range is split into 90-day windows because each per-repo `contributions(first: 100)` connection caps at 100 nodes, and a larger window would silently drop days. Every date in the range is pre-seeded with zeros. `DailyPoint.total` comes from `contributionCalendar` (GitHub's official count, including private/restricted activity). It is always >= the sum of the per-type fields and is used only for share/tweet stats, never for the bars.
2. **Aggregate** (`src/aggregate.ts`): buckets days by `day` / `week` / `month`. Weeks start on Sunday to match GitHub's profile grid. `autoGranularity` gives day for ≤90 days, week for ≤730, month beyond.
3. **Render** (`src/svg/index.ts`): dispatches to `sketchy.ts` (hand-drawn, embeds the xkcd font as a base64 data URL from the one-line `font.ts`) or `clean.ts`. Shared palette, theme colors, geometry, ticks, labels, tooltips and branding are in `svg/common.ts`. `theme=auto` emits both themes in one SVG via `prefers-color-scheme` in an embedded `<style>`.

Option parsing (`src/options.ts`) turns each Action `outputs` line (`path.svg?period=90&style=clean`) into `RenderOptions`, rejecting absolute or `..` paths. Invalid values fall back to defaults; they never throw. The Action fetches once over the largest requested period (clamped to the account creation date), then slices the series in memory for each output.

`src/types.ts` `ALL_TYPES` is the single source of truth for contribution types. Adding a type still means touching the hard-coded fields in `DailyPoint`, `BucketPoint`, `aggregate()`, `github.ts`, the palette and labels.

## Preview / variants

`src/preview.ts` defines `VARIANTS` (the set of charts rendered by both the CLI and `scripts/sample.ts`) and builds the interactive preview HTML: Light/Dark toggle, Markdown snippets, hover tooltips, Copy PNG / Download / Share buttons. SVGs are inlined as `data:` URLs so the buttons work over `file://`. The repo-root `index.html` only redirects GitHub Pages to `sample/`.

`scripts/sample.ts` uses a seeded RNG and a fixed `SAMPLE_TODAY` so its output is byte-stable. **Any change to rendering or preview code requires running `npm run sample` and committing the updated `sample/` files**, or CI fails. `sample/default-*.svg` is also the README hero image.

## Other notes

- `src/git.ts` pushes with the token embedded in the remote URL. It redacts the token from error message/stack/stderr/stdout/cmd and deletes the temp clone afterward. Keep both behaviors if you edit it.
- `src/share/` handles the CLI's X share flow: SVG→PNG via resvg (`png.ts` inlines class styles and extracts embedded fonts, because resvg's class-selector support is limited, and strips `@media` so the PNG uses one fixed theme), per-OS clipboard backends, and tweet text and intent URL.
- Contribution conventions (from `.github/CONTRIBUTING.md`): add entries to `CHANGELOG.md` under `## [Unreleased]` (Keep a Changelog format). Keep PRs focused. User-facing docs are duplicated in Japanese (`README.ja.md`, `docs/*.ja.md`, `.github/*.ja.md`), so update both languages.
