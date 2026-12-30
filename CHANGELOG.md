# Changelog

[한국어](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CHANGELOG.ko.md)

This document records notable changes to `konva-editable-text`. It follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-30

### Added

- Split repository into a pnpm monorepo with three packages:
  - `@blueheartsworkshop/editable-text-core` — zero-dependency headless core (`ImeGuard`, `HeadlessInlineOverlayEditor`, `computeOverlayLayoutFromMatrix`, `decomposeAffine2D`, `PointerEngine`, geometry, bounds clamping, history, serialization).
  - `@blueheartsworkshop/canvas-editable-text` — pure HTML5 Canvas 2D editable text renderer, hit-tester, `CanvasEditableTextController`, and React bindings (`./react`) with zero Konva dependency.
  - `konva-editable-text` — backwards-compatible Konva adapter built on `@blueheartsworkshop/editable-text-core`.

## [0.1.5] - 2026-12-28

### Fixed

- Clean up the inline `<textarea>`, listeners, and zombie `onEditEnd` callbacks when `stage.destroy()`, `layer.destroy()`, or `textNode.destroy()` is called externally (`Object.hasOwn`-based `destroy` wrapping with restoration and `stop(false, false)`).
- Guard post-`destroy()` controller methods (`loadSnapshot`, `fromJSON`, `undo`, `redo`, `deselect`, `subscribe`, and `finishInteraction` tween completion) and re-entrancy in `startEditing()`.
- Guard non-finite/negative scales, null stage `content`, zero `clientWidth`/`clientHeight` division, empty-string resize `minWidth: fontSize`, and non-finite/negative `measureTextBox()` options.
- Switch `useEditableText` and `EditableTextCanvas` to `useIsomorphicLayoutEffect` for React 18+ SSR compatibility.
- Set explicit `whiteSpace: 'pre'` on the inline textarea and add `event.key === 'Process'` to `ImeGuard.isComposing()`.
- Use absolute GitHub URLs for language toggle links in `CHANGELOG.md` and `CHANGELOG.ko.md`.

### Tests

- Added regression and coverage tests for external destroy, post-destroy guards, re-entrant `startEditing()`, non-finite/negative scales, empty-string `minWidth`, `measureTextBox()` bounds, overlay keyboard/pointer/IME interactions, animated clamp tween, and two-pointer gesture commit/cancel (44/44 unit tests, 97.89% statement/line coverage).

## [0.1.4] - 2026-12-28

### Changed

- Updated `scripts/capture-doc-media.mjs` to capture `section[aria-label="Editable text canvas"]` after focus settle and log output screenshot paths.
- Clarified repository URL vs. relative link error messages in `scripts/check-release.mjs`.

## [0.1.3] - 2026-12-27

### Changed

- Expanded npm package `keywords` (26 discoverability terms) and `description` in `package.json` to highlight inline editing, Korean/CJK IME guard, multi-touch pinch/rotate, bounds clamping, undo/redo, and React support.
- Added SEO meta tags, Open Graph / Twitter Card metadata, JSON-LD `SoftwareApplication` structured data, `robots.txt`, and `sitemap.xml` to the live GitHub Pages demo.

## [0.1.2] - 2026-12-27

### Added

- End-to-end bilingual cookbook (`docs/examples.md`, `docs/examples.ko.md`) with 6 typechecked and Chromium-verified recipes (Vanilla full editor, React `useEditableText` editor, multi-text scene manager, wheel-zoom & drag-pan coordination, standalone low-level building blocks, and Vitest + jsdom testing pattern).
- Controller lifecycle state machine (`stateDiagram-v2`), state transition matrix, exact callback/subscription firing order table, 4-layer coordinate space transform chain, and teardown checklist in `docs/behavior.md` and `docs/behavior.ko.md`.
- Parameter units, valid ranges, clamping rules, and 7 typechecked minimal TypeScript usage snippets covering all 43 core and 46 React exports in `docs/api.md` and `docs/api.ko.md`, plus `Examples` navigation links in both READMEs.

## [0.1.1] - 2026-12-27

### Added

- Real demo screenshots (`docs/images/demo-overview.png`, `docs/images/demo-inline-edit.png`) and the `pnpm docs:media` Playwright capture script.
- Bilingual Troubleshooting & FAQ guides (`docs/troubleshooting.md`, `docs/troubleshooting.ko.md`), `CONTRIBUTING.md`, and `SECURITY.md`.
- Keyboard shortcuts and pointer interactions tables, comparison and browser support matrices in both READMEs, and practical multi-node, Stage zoom/pan, and web font recipes in the customizing guides.
- Repository URL validation in `scripts/check-release.mjs` for GitHub `blob/main` and `raw.githubusercontent.com/.../main` links.

### Fixed

- Replaced relative image and document links in `README.md` and `README.ko.md` with absolute GitHub raw/blob URLs so images and links render without 404s on npmjs.com, and added the live demo link and npm downloads badge.

## [0.1.0] - 2026-12-27

### Added

- Framework-agnostic `EditableTextController` for selecting, dragging, resizing, rotating, and editing Konva text.
- Corner resizing that converts node scale to font size, plus rotated stage-bound clamping with an optional return tween.
- Center-preserving inline textarea with Korean and CJK IME protection, a Safari timestamp fallback, and Stage and visual viewport synchronization.
- Native Pointer Events support for taps, double-taps, pinch, and two-pointer rotation, with cancellation and capture cleanup.
- Versioned JSON snapshots, undo/redo history, and public geometry, text measurement, and viewport helpers.
- React integration through `useEditableText` and `EditableTextCanvas`, with ESM, CommonJS, and TypeScript declarations for both entry points, with separate type conditions for `import` and `require`.
- Bilingual SVG diagrams, comparison and performance guides, Biome linting, package and release checks, and CI, Pages, and tag release workflows.

[Unreleased]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.5...HEAD
[0.1.5]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/konva-editable-text/releases/tag/v0.1.0
