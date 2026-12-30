# @blueheartsworkshop/editable-text-core

[`konva-editable-text`](https://github.com/BlueHeartsWorkShop/konva-editable-text)에서 분리된 의존성 0개 헤드리스 텍스트 편집 코어 패키지입니다.

제공 기능:

- 한글/CJK IME 가드 (`ImeGuard`)
- 프레임워크·렌더러 독립 중앙 고정 인라인 textarea 에디터 (`HeadlessInlineOverlayEditor`)
- 순수 2D 아핀 행렬 분해 및 오버레이 레이아웃 계산 (`computeOverlayLayoutFromMatrix`, `decomposeAffine2D`)
- 멀티터치 핀치/회전 제스처 수학 및 포인터 엔진 (`PointerEngine`)
- 기하 변환 및 경계 클램핑
- 스냅샷 Undo/Redo 히스토리 및 JSON 직렬화

## 설치

```bash
pnpm add @blueheartsworkshop/editable-text-core
```

## 라이선스

MIT
