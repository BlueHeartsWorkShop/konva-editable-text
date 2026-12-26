# Comparison

[한국어](./comparison.ko.md) · [← README](../README.md)

`konva-editable-text` solves one problem: making a Konva text node editable, resizable, and touch friendly inside a Stage you already own. This page compares it with the usual alternatives. The third-party descriptions are general; check each project's documentation for its current feature set and license.

![Core architecture](./images/architecture-flow-en.svg)

## At a glance

|                                  | `konva-editable-text`            | `Konva.Text` + your own `<textarea>` | Hammer.js-based touch layer       | Fabric.js                               | tldraw                      |
| -------------------------------- | -------------------------------- | ------------------------------------ | --------------------------------- | --------------------------------------- | --------------------------- |
| Kind                             | Konva text add-on                | Hand-written code                    | Gesture library plus your code    | Canvas object model                     | Whiteboard SDK              |
| Keeps your Konva scene           | Yes                              | Yes                                  | Yes                               | No                                      | No                          |
| Inline editing                   | Native textarea overlay          | You build it                         | You build it                      | Built-in text objects                   | Built-in text shapes        |
| IME handling in editor shortcuts | Included                         | You build it                         | You build it                      | Provided by the library                 | Provided by the library     |
| Pinch and rotate                 | Included (Pointer Events)        | You build it                         | Gesture recognizers, wired by you | Depends on version and setup            | Canvas-level interaction    |
| Undo/redo and JSON               | Single text node                 | You build it                         | You build it                      | Serialization; history is usually yours | Document store with history |
| Rich text                        | No                               | Up to you                            | Up to you                         | Per-character styles                    | Yes                         |
| Runtime dependencies             | None (Konva and React are peers) | Konva                                | Konva and Hammer.js               | Its own stack                           | React and its own stack     |

## Raw `Konva.Text` with a manual `<textarea>`

The common recipe hides the text node, positions a textarea over it, and copies the value back on blur. It is short and a good fit for unrotated, unscaled labels. The work grows with these cases, which the library already handles:

- **Rotation.** Widening a rotated box from its top-left origin moves its visual center. See the diagram below.
- **Transforms.** The overlay has to follow Stage zoom, pan, and ancestor transforms, not only `x` and `y`.
- **Composition.** Enter and Escape must be ignored while a Korean, Japanese, or Chinese IME is composing, including Safari's event order.
- **Teardown.** Listeners, observers, the textarea, and inline styles must all be released.
- **Resize.** A Transformer changes `scaleX`/`scaleY`; persisting it needs a font size and a remeasured box.

![Naive versus center-locked expansion](./images/rotation-center-lock-en.svg)

Writing it yourself remains the better choice when you need behavior this library does not expose, such as word wrapping or a custom editor widget.

## Hammer.js-based touch setups

Older canvas editors often add Hammer.js for `tap`, `doubletap`, `pinch`, and `rotate`. The original `hammerjs` package's last release, 2.0.8, dates from 2016. Using it also means reconciling its recognizers with Konva's own pointer handling and with drag and Transformer interactions.

`PointerEngine` covers only what this editor needs: tap, double-tap, and a two-pointer transform with explicit cancellation. It has no swipe, press, pan momentum, or custom recognizers. Keep a general gesture library if your application relies on those.

## Fabric.js and tldraw

Fabric.js and tldraw are broader tools. Fabric.js brings its own canvas object model, including editable text with cursor, selection, and per-character styling. tldraw is a complete React whiteboard SDK with shapes, tools, a document store, and collaboration options; review its license terms before production use.

Choose one of them for a new editor that needs rich text, many shape types, or multi-selection out of the box. Choose this library when the application is already built on Konva and needs editable text without moving the scene to another rendering model.

## Trade-offs of this library

- One controller manages one text node.
- Text does not wrap automatically (`wrap: 'none'`); only explicit newlines create lines.
- There is no rich text or per-character styling.
- The editor is a DOM textarea, so its glyph layout can differ slightly from the canvas rendering, and it is not part of canvas exports.
- Geometry assumes a top-left rotation origin with zero Konva offset.

[Behavior](./behavior.md) · [Performance](./performance.md) · [API reference](./api.md)
