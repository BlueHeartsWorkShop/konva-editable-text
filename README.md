# konva-editable-text

[![npm](https://img.shields.io/npm/v/konva-editable-text?label=npm)](https://www.npmjs.com/package/konva-editable-text)
[![CI](https://img.shields.io/github/actions/workflow/status/BlueHeartsWorkShop/konva-editable-text/ci.yml?branch=main&label=CI)](https://github.com/BlueHeartsWorkShop/konva-editable-text/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Zero Runtime Deps](https://img.shields.io/badge/runtime%20dependencies-0-0d9488)
![Konva >=9](https://img.shields.io/badge/Konva-%3E%3D9-0D83CD)

[한국어](./README.ko.md)

Editable text for Konva applications such as canvas editors, annotation tools, and design surfaces. The TypeScript core works with an existing Stage and Layer, and the React entry adds a component and a hook.

- **Corner resizing.** Convert `scaleX` and `scaleY` into `fontSize` and remeasure the text box at unit scale.
- **Inline editing.** Type in a native `<textarea>` aligned to the rotated canvas text. The visual center stays fixed as the box grows.
- **Native multi-touch.** Tap, double-tap, pinch, and rotate with a zero-dependency Pointer Events engine.
- **Korean and CJK input.** The IME guard protects composition from editor shortcuts, including a Safari timestamp fallback.
- **Viewport alignment.** The overlay follows Stage zoom and pan, uses CSS pixels on HiDPI displays, and responds to `visualViewport` changes when a virtual keyboard opens.
- **Persistence and history.** Save versioned JSON snapshots and wire up Undo and Redo.

![Core architecture](./docs/images/architecture-flow-en.svg)

Resizing or typing in rotated text keeps its visual center in place:

![Naive versus center-locked expansion](./docs/images/rotation-center-lock-en.svg)

## Entry points

| Import                      | Use                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `konva-editable-text`       | Framework-agnostic controller, low-level helpers, and types. Konva 9+ is a peer dependency.                   |
| `konva-editable-text/react` | Everything in the core plus `EditableTextCanvas` and `useEditableText`. React 18+ is required for this entry. |

## Quick start

Install the package and its Konva peer in a browser project. The examples use Konva 9, the major version used by this repository's tests.

```sh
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

## Documentation

| Guide                                | What it covers                                                             |
| ------------------------------------ | -------------------------------------------------------------------------- |
| [API reference](./docs/api.md)       | Public exports, signatures, and defaults                                   |
| [Behavior](./docs/behavior.md)       | Geometry, gestures, IME, and overlay positioning                           |
| [Customizing](./docs/customizing.md) | Styling, React integration, persistence, and history                       |
| [Comparison](./docs/comparison.md)   | Trade-offs against manual textareas, Hammer.js, Fabric.js, and tldraw      |
| [Performance](./docs/performance.md) | Measurement, scale normalization, pointer and overlay cost, history bounds |
| [Releasing](./docs/releasing.md)     | Versioning, package checks, and publishing                                 |
| [Changelog](./CHANGELOG.md)          | Version history                                                            |

## Development

Use Node.js 22 or later and pnpm. Install the locked dependencies and prepare Chromium for the browser tests. [CI workflow](./.github/workflows/ci.yml)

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
| `pnpm check:release`  | Check the version, both changelogs, and relative documentation links.                          |
| `pnpm test:e2e`       | Run Playwright in desktop and touch Chromium.                                                  |
| `pnpm dev`            | Serve the interactive demo locally.                                                            |
| `pnpm build:demo`     | Build the static demo into `dist-demo`.                                                        |

## License

[MIT](./LICENSE) © 2026 konva-editable-text contributors
