# Troubleshooting & FAQ

[한국어](./troubleshooting.ko.md) · [← README](../README.md)

## Why does Enter or Escape leave the editor open during IME input?

For Korean and other CJK input, `ImeGuard` suppresses the editor's keyboard shortcuts while composition is active, when `event.isComposing` is true, or when `event.keyCode === 229`. It also guards key events whose timestamp differs from the last `compositionend` by less than 50 ms. This covers Safari sequences where the key that completes composition arrives with `isComposing` already false. Once composition and the guard window have ended, use Ctrl+Enter or Cmd+Enter to commit, or Escape to cancel. Plain Enter inserts a newline by default and commits with `overlay.submitOnEnter: true`.

## Why does the mobile keyboard cover the textarea?

Leave `overlay.adjustForVirtualKeyboard` enabled (the default). When `visualViewport` is available, the editor responds to its resize and scroll events and can shift the focused textarea vertically toward the visible area, with an 8 CSS px inset. This shift applies to the textarea only. A textarea taller than the available viewport can extend past its edge.

iOS Safari can zoom the page on focus when the textarea's computed `font-size` is below 16 CSS px. Use an initial node `fontSize` of at least 16 and, if needed, set `gesture.minFontSize` to 16 to preserve that floor during resizing. [iOS Safari focus zoom](https://danburzo.ro/css-safari-zoom-inputs/)

## Why is the text box the wrong width with a web font?

Canvas measurement can use a fallback face while your web font is loading. Once its `@font-face` rule is available, await `document.fonts.load('normal 24px "Noto Sans KR"', text)` for the family, style, size, and text you intend to render. Then measure the initial dimensions and construct the controller. The constructor uses the supplied `width` and `height`. [Web font recipe](./customizing.md#wait-for-web-fonts) · [FontFaceSet.load()](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/load)

## Why is the React hook's controller null in StrictMode?

In React 18/19, populate both Stage and Layer refs before the hook's layout effect runs. If you create the instances in a layout effect in the same component, declare that effect before calling `useEditableText`. During StrictMode's development setup and cleanup cycle, the hook disposes its binding and can create a new one. Give your Stage and Layer setup matching cleanup that clears both refs, so setup can populate them again. If the refs are populated asynchronously, schedule a render after both are ready. [React StrictMode](https://react.dev/reference/react/StrictMode)

## Why is the textarea offset when the Stage is zoomed or on a HiDPI screen?

Apply canvas zoom and pan through Konva's `stage.scale()` and `stage.position()`. The overlay combines the text's absolute transform, including its ancestors, with the Stage content's viewport rectangle and CSS size ratios. It updates when the relevant Konva attributes change. `computeOverlayTransform()` reports `devicePixelRatio` as `dpr` for physical-pixel work. Use its `left` and `top` directly for CSS positioning. [Stage zoom and pan recipe](./customizing.md#coordinate-stage-zoom-and-pan)

## How do I manage several editable text nodes on one Stage?

Create one controller per editable node and pass the same Stage and attached Layer to each. Track the active controller in your app. When a node becomes selected or starts editing, call `deselect()` on its siblings to commit any sibling edit and hide its Transformer. With independent gesture handlers, a selected node and a different node under the starting two-finger midpoint can both accept the same gesture. The shared-Stage recipe turns off controller pinch and rotation for that setup. [Multiple-node recipe](./customizing.md#manage-multiple-editable-text-nodes)

## Why does cached text look blurry after resizing?

`node.cache()` rasterizes the text into a reusable canvas buffer. If you cache the text node, call `node.clearCache()` and then `node.cache()` with your cache options in `onTransformEnd`. This callback runs after the dimensions and font size settle, including any return tween. Refresh the cache after text edits too if you keep the node cached. [Konva shape caching](https://konvajs.org/docs/performance/Shape_Caching.html)

## Why doesn't text wrap at the edge of the box?

The controller creates a Konva text node with `wrap: 'none'`, and the textarea uses `wrap="off"`. Measurements use the longest explicit line for width, plus padding and any minimum width. Insert explicit newlines (`\n`) to break lines. During editing, Enter inserts a newline by default. Use Shift+Enter if `submitOnEnter` is enabled.

[API reference](./api.md) · [Behavior](./behavior.md) · [Customizing](./customizing.md)
