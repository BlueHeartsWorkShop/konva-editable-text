# Performance

[한국어](./performance.ko.md) · [← README](../README.md)

This guide describes where the library spends work and how that work is bounded. It reflects the current implementation and contains no benchmark figures; profile your own scene on target devices.

## Text measurement

`measureTextBox` creates one offscreen `<canvas>` 2D context on first use and reuses it for the lifetime of the module. The **context** is cached; measurement results are not memoized. Each call sets `context.font` and calls `measureText` once per explicit line, so its cost grows with the number of lines and characters.

| Trigger                                  | Measurement                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| Textarea `input` / `compositionend`      | Once per event.                                                           |
| Transformer resize with a non-unit scale | Once per `transform` event.                                               |
| Two-pointer gesture                      | Only when the rounded font size differs from the gesture's starting size. |
| Drag, rotation                           | None.                                                                     |

Without a 2D context (for example in some test environments), a per-glyph estimate is used instead. Text measured before a web font has loaded uses the fallback font metrics. Load the font before creating the controller, for example by awaiting `document.fonts.load()`.

## Folding scale into `fontSize`

After a resize, `scaleY` or `scaleX` is multiplied into `fontSize`, the box is remeasured, and both scales return to 1.

Konva draws a scaled text node through the canvas transform, so scaling alone is not a bitmap stretch. Blur appears when a rasterized result is enlarged, such as a cached node (`node.cache()`) or a CSS-scaled canvas. Normalizing keeps one source of truth instead:

- The glyphs are laid out at the real font size, and padding is not stretched.
- The textarea overlay and the snapshot use the same `fontSize` as the canvas.
- Repeated resizes do not accumulate fractional scales.

The rounded font size is clamped to 8–256 by default (`gesture.minFontSize`, `gesture.maxFontSize`). If you call `node.cache()` yourself, refresh the cache after size changes.

## Pointer handling

The package has no runtime dependencies. `PointerEngine` adds five listeners to the Stage container and tracks active pointers in a `Map`. A move updates one entry and computes a midpoint, distance, and angle for the active pair; this work does not depend on the size of the scene. Taps call `stage.getIntersection()` once.

Updates run on each `pointermove` without an additional `requestAnimationFrame` queue; Konva schedules the layer redraw. An `onChange` callback runs on every move of a drag or gesture, so keep it light or throttle expensive work such as persistence. No snapshot is built for `onChange` when the callback is absent.

![Pointer gesture pipeline](./images/gesture-pipeline-en.svg)

## Overlay projection

While editing, the textarea position is derived from `node.getAbsoluteTransform()` combined with the Stage content rectangle. This reads layout through `getBoundingClientRect()` and writes inline styles. It runs when relevant attributes of the node or its ancestors change, on window resize or scroll, on container resize, and on `visualViewport` changes. One keystroke can change several attributes and therefore synchronize more than once.

These listeners and observers exist only during an edit session. An idle canvas pays no overlay cost.

## History bounds

The controller's `SnapshotHistory` holds up to 100 entries, including the initial one. The oldest entry is evicted at capacity, and a push after undo drops the redo branch.

- A push equal to the current entry (shallow comparison) is ignored.
- Edits are recorded on commit, not on each keystroke. Drags and transforms are recorded after they settle.
- Each entry is a small flat object, so memory is dominated by the length of `text`. For very long documents, estimate up to 100 distinct copies of the text.

The controller does not expose the capacity as an option. `SnapshotHistory` accepts `maxEntries` when you use it directly.

[Behavior](./behavior.md) · [Comparison](./comparison.md) · [API reference](./api.md)
