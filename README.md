# konva-editable-text

[![npm](https://img.shields.io/npm/v/konva-editable-text?label=npm)](https://www.npmjs.com/package/konva-editable-text)
[![npm downloads](https://img.shields.io/npm/dm/konva-editable-text?label=downloads)](https://www.npmjs.com/package/konva-editable-text)
[![CI](https://img.shields.io/github/actions/workflow/status/BlueHeartsWorkShop/konva-editable-text/ci.yml?branch=main&label=CI)](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Zero Runtime Deps](https://img.shields.io/badge/runtime%20dependencies-0-0d9488)
![Konva >=9](https://img.shields.io/badge/Konva-%3E%3D9-0D83CD)

**[Live Demo](https://blueheartsworkshop.github.io/konva-editable-text/)** · [API Reference](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/api.md) · [Behavior](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/behavior.md) · [Customizing](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/customizing.md) · [Examples](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/examples.md) · [Troubleshooting](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/troubleshooting.md) · [한국어](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/README.ko.md)

Editable text for Konva applications such as canvas editors, annotation tools, and design surfaces. The TypeScript core works with an existing Stage and Layer, and the React entry adds a component and a hook.

- **Corner resizing.** Convert `scaleX` and `scaleY` into `fontSize` and remeasure the text box at unit scale.
- **Inline editing.** Type in a native `<textarea>` aligned to the rotated canvas text. The visual center stays fixed as the box grows.
- **Native multi-touch.** Tap, double-tap, pinch, and rotate with a zero-dependency Pointer Events engine.
- **Korean and CJK input.** The IME guard protects composition from editor shortcuts, including a Safari timestamp fallback.
- **Viewport alignment.** The overlay follows Stage zoom and pan, uses CSS pixels on HiDPI displays, and responds to `visualViewport` changes when a virtual keyboard opens.
- **Persistence and history.** Save versioned JSON snapshots and wire up Undo and Redo.

![Interactive Konva Editable Text demo showing a rotated bilingual text box with corner handles and live JSON snapshot](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/demo-overview.png)

Edit the text or drag a corner handle, then choose **Export JSON** to inspect the current state. [Live Demo](https://blueheartsworkshop.github.io/konva-editable-text/)

> **Status:** early development (v0.x). The API may change. Changes are recorded in [CHANGELOG.md](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CHANGELOG.md).

## Architecture and center-locked editing

![How the controller connects Konva nodes, the inline editor, the gesture engine, and history](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/architecture-flow-en.svg)

When the text changes size, the controller recalculates the top-left origin to keep the rotated box centered.

![How a fixed origin shifts the visual center and center-locked resizing preserves it](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/rotation-center-lock-en.svg)

Double-click or double-tap the rotated text to open a native `<textarea>` aligned with the canvas text.

![Rotated native textarea aligned with the canvas text during inline editing](https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/docs/images/demo-inline-edit.png)

## Why konva-editable-text?

| Feature                 | `konva-editable-text`                           | `Konva.Text` + manual `<textarea>`                  | Fabric.js / tldraw                                          |
| ----------------------- | ----------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------- |
| Scene integration       | Uses your existing Konva Stage and Layer        | Uses your existing Konva Stage and Layer            | Own object or shape model                                   |
| Inline editing          | Rotation alignment, center lock, and IME guards | You implement the overlay, layout, and IME handling | Built-in editable text                                      |
| Touch transforms        | Two-finger resize and rotate                    | You implement gestures                              | Framework-specific interactions                             |
| Persistence and history | Per-text JSON snapshots and undo/redo           | You implement persistence and history               | Fabric.js serialization, tldraw document store with history |

See the comparison guide for trade-offs such as automatic wrapping and per-character styles. [Comparison guide](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/comparison.md)

## Entry points

| Import                      | Use                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `konva-editable-text`       | Framework-agnostic controller, low-level helpers, and types. Konva 9+ is a peer dependency.                   |
| `konva-editable-text/react` | Everything in the core plus `EditableTextCanvas` and `useEditableText`. React 18+ is required for this entry. |

## Quick start

Install the package and its Konva peer in a browser project. The examples use Konva 9, the major version used by this repository's tests.

```sh
# npm
npm install konva-editable-text konva@^9

# pnpm
pnpm add konva-editable-text konva@^9
```

### Vanilla Konva

Paste this into `index.html` in a Vite project. Double-click or double-tap the text to edit it. Drag a corner to resize it.

```html
<div id="stage"></div>
<script type="module">
  import Konva from 'konva';
  import { DEFAULT_TEXT_SNAPSHOT, EditableTextController } from 'konva-editable-text';

  const stage = new Konva.Stage({ container: 'stage', width: 640, height: 360 });
  const layer = new Konva.Layer();
  stage.add(layer);

  const editor = new EditableTextController(stage, layer, {
    ...DEFAULT_TEXT_SNAPSHOT,
    text: 'Double-click or double-tap · 두 번 눌러 편집',
    x: 48,
    y: 96,
    width: 540,
    height: 56,
    fontSize: 24,
    rotation: -8,
  });

  editor.select();

  // When removing this view, call editor.destroy(), then stage.destroy().
</script>
```

### React

Add the React packages in a Vite React project. Save the example as `src/App.jsx`. Render `ManagedCanvas` for a component-owned Stage, or use the default export for a custom Stage and an editing toolbar.

```sh
# npm
npm install react react-dom

# pnpm
pnpm add react react-dom
```

```jsx
import { useLayoutEffect, useRef } from 'react';
import Konva from 'konva';
import { DEFAULT_TEXT_SNAPSHOT, EditableTextCanvas, useEditableText } from 'konva-editable-text/react';

const options = {
  ...DEFAULT_TEXT_SNAPSHOT,
  text: 'Double-click or double-tap · 두 번 눌러 편집',
  x: 48,
  y: 96,
  width: 540,
  height: 56,
  fontSize: 24,
};

export function ManagedCanvas() {
  return <EditableTextCanvas width={640} height={360} options={options} />;
}

export default function CustomCanvas() {
  const container = useRef(null);
  const stage = useRef(null);
  const layer = useRef(null);

  useLayoutEffect(() => {
    stage.current = new Konva.Stage({ container: container.current, width: 640, height: 360 });
    layer.current = new Konva.Layer();
    stage.current.add(layer.current);
  }, []);

  const editor = useEditableText(stage, layer, options);

  useLayoutEffect(
    () => () => {
      stage.current?.destroy();
      stage.current = null;
      layer.current = null;
    },
    [],
  );

  return (
    <>
      <button type="button" disabled={!editor.controller} onClick={editor.startEditing}>
        Edit
      </button>
      <button type="button" disabled={!editor.canUndo} onClick={editor.undo}>
        Undo
      </button>
      <button type="button" disabled={!editor.canRedo} onClick={editor.redo}>
        Redo
      </button>
      <div ref={container} />
    </>
  );
}
```

## Interactions & keyboard shortcuts

| Input                      | Default behavior                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| Click / Tap                | Select the text. Press empty canvas to clear selection.                                            |
| Double-click / Double-tap  | Start inline editing.                                                                              |
| Drag                       | Select and move the text.                                                                          |
| Corner resize              | Change the font size and remeasure the text box.                                                   |
| Pinch / Rotate             | Use two fingers to resize and rotate around the text center.                                       |
| `Enter` / `Shift+Enter`    | Insert a newline. With `submitOnEnter: true`, `Enter` commits and `Shift+Enter` inserts a newline. |
| `Ctrl+Enter` / `Cmd+Enter` | Commit the edit.                                                                                   |
| `Escape`                   | Cancel the edit and restore the previous state.                                                    |
| Outside click / Blur       | Commit the edit.                                                                                   |

The editor defers shortcuts during IME composition. [Behavior](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/behavior.md#korean-and-cjk-ime)

## Browser & environment support

| Environment                          | Support                                                                                                              |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Desktop Chrome, Safari, Firefox      | Targets current browsers with Pointer Events. CI runs Chromium.                                                      |
| Mobile iOS Safari and Android Chrome | Designed for touch gestures and Korean, Japanese, and Chinese IME composition. CI emulates mobile touch in Chromium. |
| Peer dependencies                    | Konva 9+ is required. React 18+ is required when using the React entry point.                                        |
| Module formats                       | ESM, CommonJS, and TypeScript declarations for both entry points.                                                    |
| Development                          | Node.js 22+ and pnpm.                                                                                                |

## Documentation

| Guide                                                                                                                | What it covers                                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [API reference](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/api.md)                     | Public exports, signatures, and defaults                                       |
| [Behavior](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/behavior.md)                     | Geometry, gestures, IME, and overlay positioning                               |
| [Customizing](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/customizing.md)               | Styling, React integration, persistence, and history                           |
| [Examples](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/examples.md)                     | Vanilla Konva, React, persistence, and customization                           |
| [Troubleshooting & FAQ](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/troubleshooting.md) | Keyboard input, overlay positioning, and touch gestures                        |
| [Comparison](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/comparison.md)                 | Trade-offs against manual textareas, Hammer.js, Fabric.js, and tldraw          |
| [Performance](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/performance.md)               | Measurement, scale normalization, pointer and overlay cost, and history bounds |
| [Releasing](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/docs/releasing.md)                   | Versioning, package checks, and publishing                                     |
| [Changelog](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CHANGELOG.md)                        | Version history                                                                |
| [Contributing](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CONTRIBUTING.md)                  | Local setup, checks, and submitting changes                                    |
| [Security](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/SECURITY.md)                          | How to report a vulnerability                                                  |

## Development

Use Node.js 22 or later and pnpm. Install the locked dependencies and prepare Chromium for the browser tests. [CI workflow](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/.github/workflows/ci.yml)

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

| Command               | Purpose                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| `pnpm lint`           | Check formatting, imports, and lint rules with Biome.                                          |
| `pnpm format`         | Apply Biome formatting and safe fixes.                                                         |
| `pnpm typecheck`      | Check strict TypeScript types.                                                                 |
| `pnpm test`           | Run Vitest unit tests.                                                                         |
| `pnpm test:coverage`  | Run unit tests with V8 coverage.                                                               |
| `pnpm build`          | Build ESM, CommonJS, and TypeScript declarations.                                              |
| `pnpm check:packages` | Pack and verify the tarball with publint, attw, and source map checks. Run `pnpm build` first. |
| `pnpm check:release`  | Check the version, both changelogs, and repository documentation links.                        |
| `pnpm test:e2e`       | Run Playwright in desktop and touch Chromium.                                                  |
| `pnpm dev`            | Serve the interactive demo locally.                                                            |
| `pnpm build:demo`     | Build the static demo into `dist-demo`.                                                        |
| `pnpm docs:media`     | Capture demo screenshots with Playwright Chromium.                                             |

Include the browser, package version, and a minimal reproduction when filing an issue. [GitHub Issues](https://github.com/BlueHeartsWorkShop/konva-editable-text/issues)


## Engineering Note

Read the full architecture deep dive and design trade-offs on the engineering blog:

- [Why Typing Korean on HTML5 Canvas Breaks Text — IME-Aware Konva Editing](https://blueheartsworkshop.github.io/notes/konva-editable-text-ime.html)

## License

[MIT](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/LICENSE) © 2026 konva-editable-text contributors
