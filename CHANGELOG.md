# Changelog

[한국어](./CHANGELOG.ko.md)

This document records notable changes to `konva-editable-text`. It follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-27

### Added

- Framework-agnostic `EditableTextController` for selecting, dragging, resizing, rotating, and editing Konva text.
- Corner resizing that converts node scale to font size, plus rotated stage-bound clamping with an optional return tween.
- Center-preserving inline textarea with Korean and CJK IME protection, a Safari timestamp fallback, and Stage and visual viewport synchronization.
- Native Pointer Events support for taps, double-taps, pinch, and two-pointer rotation, with cancellation and capture cleanup.
- Versioned JSON snapshots, undo/redo history, and public geometry, text measurement, and viewport helpers.
- React integration through `useEditableText` and `EditableTextCanvas`, with ESM, CommonJS, and TypeScript declarations for both entry points, with separate type conditions for `import` and `require`.
- Bilingual SVG diagrams, comparison and performance guides, Biome linting, package and release checks, and CI, Pages, and tag release workflows.

[Unreleased]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/BlueHeartsWorkShop/konva-editable-text/releases/tag/v0.1.0
