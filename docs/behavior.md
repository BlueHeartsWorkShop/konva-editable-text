# Behavior

[한국어](./behavior.ko.md) · [← README](../README.md)

## Keyboard shortcuts and pointer interactions

The keyboard shortcuts apply to the focused textarea after the IME guard clears.

| Input                        | Action                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Click / Tap                  | Select the text and show its Transformer. A tap away from the text and its Transformer deselects it.                                                                                    |
| Double-click / Double-tap    | Select the text and open the inline textarea.                                                                                                                                           |
| Drag                         | Select and move the text. When released, apply bounds correction and record the settled position in history.                                                                            |
| Corner anchor drag           | Resize proportionally with the default Transformer. The controller updates the font size and box dimensions and resets both node scales to 1.                                           |
| Two-finger pinch / rotate    | Resize or rotate around the text's starting visual center. The gesture can start when the text is selected or when the starting midpoint hits it. Both gestures are enabled by default. |
| Enter                        | Insert a newline by default. With `overlay.submitOnEnter: true`, commit the edit.                                                                                                       |
| Shift+Enter                  | Insert a newline in either mode. Holding Ctrl or Cmd still commits.                                                                                                                     |
| Ctrl+Enter / Cmd+Enter       | Commit the edit in either mode.                                                                                                                                                         |
| Escape                       | Cancel the edit and restore the pre-edit state.                                                                                                                                         |
| Outside pointer press / Blur | Commit when the pointer is pressed outside the textarea or the textarea loses focus.                                                                                                    |

## Corner resizing

The Transformer starts with four corner anchors, a locked aspect ratio, and flipping disabled. On `transform` and again on `transformend`, the controller absorbs scale into the font size. The factor is `abs(scaleY)` when it differs from 1 by at least `1e-6` in the signed scale, or `abs(scaleX)` otherwise. When both signed scales are within that tolerance, the controller simply sets both to 1.

The controller rounds the product of the current font size and factor, clamps it to the configured range (8–256 by default), and measures the unwrapped text at the new size. It moves the node origin so the measured box shares the visual center of the scaled rectangle. It then sets `width`, `height`, and `fontSize`, resets `scaleX` and `scaleY` to 1, and refreshes the Transformer.

## Rotation and center-locked editing

A session hides the canvas text, puts a native textarea in the Stage document's body, and restores the original visibility when editing ends. Input and `compositionend` update the hidden node's text and dimensions together. The editor measures explicit lines and sets a minimum width equal to the font size.

Let `P = (x, y)` be the top-left origin, `w` and `h` the current dimensions, and `θ` the node rotation in radians for the calculation. The helpers use the rotation `Rθ(u, v) = (u cos θ − v sin θ, u sin θ + v cos θ)`.

```text
topLeftToCenter              C  = P + Rθ(w / 2, h / 2)
computeCenterLockedPosition  P′ = C − Rθ(w′ / 2, h′ / 2)
```

The new dimensions `w′` and `h′` share center `C` and keep the original rotation. The helpers accept degrees and convert to radians internally. With `keepCenterOnResize: false`, the original top-left stays fixed as the box grows.

![Naive versus center-locked expansion](./images/rotation-center-lock-en.svg)

![Inline textarea aligned to rotated canvas text](./images/demo-inline-edit.png)

## Stage boundaries and return animation

After a drag or completed transform, the controller maps the four Stage viewport corners through the inverse absolute transform of the text node's parent. It takes their axis-aligned bounding box (AABB) as the visible region in parent coordinates. This accounts for Stage zoom and pan. It separately rotates the four text corners around their top-left origin and takes their AABB.

The controller works relative to the viewport origin and adjusts each axis independently. `padding` insets the available interval, and `minVisibleRatio` requests a visible length of the text AABB on that axis. If the padded interval is smaller, its length caps the requirement. The resulting translation is applied to the text origin. The default correction uses a 0.2-second `Konva.Tween` with `EaseOut`; disabling animation or passing a nonpositive duration applies the position immediately. History and `onTransformEnd` use the settled position.

![Rotated AABB clamping](./images/bounds-clamping-en.svg)

## Pointer Events and multi-touch

![Pointer gesture pipeline](./images/gesture-pipeline-en.svg)

1. **Pointer down.** The engine tracks active pointers by ID in viewport CSS pixels. It ignores non-primary mouse buttons and mixed pointer types within an active sequence. It attempts pointer capture on the original descendant target so captured events still bubble through the Stage subtree. It sets `touch-action: none` and disables text selection on the attached element for its lifetime.
2. **Tap and double-tap.** A tap completes within 500 ms and stays within the movement tolerance (10 CSS px by default). The first release emits a tap. A matching second release within 300 ms by default, within the same spatial tolerance and of the same pointer type, emits a double-tap, or a tap if there is no double-tap handler. The controller uses hit testing to select, deselect, or open the editor.
3. **Two-pointer transform.** The second pointer invalidates tap eligibility. The engine uses the first active pair, starting at scale 1 and rotation 0. Pinch scale follows the current distance divided by the starting distance, and rotation accumulates shortest signed angular deltas across the ±180° seam. The midpoint is reported in viewport coordinates. The controller uses it to hit-test at gesture start and scales or rotates around the text's starting visual center.
4. **Release or cancellation.** Releasing a member of the active pair ends the transform and can start a fresh pair if enough pointers remain. `pointercancel` and `lostpointercapture` end an affected transform as cancelled. The controller restores its pre-gesture snapshot on cancellation and returns to dragging. `destroy()` removes listeners, releases captures, restores the saved inline styles and priorities, and cancels an active transform.

## Korean and CJK IME

The textarea checks `ImeGuard.isComposing(event)` before handling Enter or Escape. The guard returns true while its composition state is active, when `event.isComposing` is true, when `event.keyCode === 229`, or when the absolute difference between the key event's `timeStamp` and the last `compositionend` timestamp is less than 50 ms. The timestamp window covers Safari sequences where the key completing composition arrives with `isComposing` already false.

Outside that guard, Escape cancels. Ctrl+Enter and Meta+Enter commit. Plain Enter inserts a newline by default and commits when `submitOnEnter` is enabled. Shift+Enter still inserts a newline unless Ctrl or Meta is held. Blur and an outside pointer press also commit.

## Overlay coordinates and viewport sync

The editor reads `getAbsoluteTransform()`, which includes the text's ancestor transforms, such as Stage translation and zoom. It combines that transform with the Stage content's viewport rectangle and CSS size ratios, falling back to the container rectangle when the content rectangle has no size. The result places a fixed-position textarea at the text origin with `transform-origin: top left`. It applies a CSS rotate/scale transform for ordinary layouts and the full linear CSS matrix when skew is present.

DOM positions and transforms use CSS pixels on HiDPI screens. `computeOverlayTransform()` reports `devicePixelRatio` as `dpr` for callers that also work with physical pixels. While editing, layout updates follow relevant Konva attribute changes on the node and its ancestors, window resize and scroll, and container/content resize where `ResizeObserver` is available.

With virtual keyboard adjustment enabled, `visualViewport` resize and scroll also recompute the layout. A focused textarea can shift vertically toward the visible viewport with an 8 CSS px inset. This CSS translation leaves the Konva node coordinates intact. The editor clears it and removes the listeners when the session ends.

[API reference](./api.md) · [Customizing](./customizing.md) · [Troubleshooting](./troubleshooting.md)
