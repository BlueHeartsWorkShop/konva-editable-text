# @blueheartsworkshop/editable-text-core

Zero-dependency headless editable text core extracted from [`konva-editable-text`](https://github.com/BlueHeartsWorkShop/konva-editable-text).

Provides:

- Korean/CJK IME guard (`ImeGuard`)
- Framework-agnostic center-locked inline textarea editor (`HeadlessInlineOverlayEditor`)
- Pure 2D affine matrix layout & decomposition (`computeOverlayLayoutFromMatrix`, `decomposeAffine2D`)
- Multi-touch pinch/rotate gesture math & pointer engine (`PointerEngine`)
- Geometry transforms & bounds clamping
- Snapshot undo/redo history & serialization

## Install

```bash
pnpm add @blueheartsworkshop/editable-text-core
```

## License

MIT
