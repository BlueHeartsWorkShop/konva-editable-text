# 변경 이력

[English](https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/CHANGELOG.md)

`konva-editable-text`의 주요 변경 사항을 기록합니다. 형식은 [Keep a Changelog 1.1.0](https://keepachangelog.com/ko/1.1.0/)을 따르며 버전은 [유의적 버전](https://semver.org/lang/ko/)으로 관리합니다.

## [Unreleased]

## [0.2.0] - 2026-12-30

### 추가

- 저장소를 3개 패키지로 구성된 pnpm 모노레포로 분리:
  - `@blueheartsworkshop/editable-text-core` — 의존성 0개 헤드리스 코어 (`ImeGuard`, `HeadlessInlineOverlayEditor`, `computeOverlayLayoutFromMatrix`, `decomposeAffine2D`, `PointerEngine`, 기하 변환, 경계 클램핑, 히스토리, 직렬화).
  - `@blueheartsworkshop/canvas-editable-text` — Konva 의존성 없는 순수 HTML5 Canvas 2D 렌더러, 히트테스터, `CanvasEditableTextController`, React 바인딩 (`./react`).
  - `konva-editable-text` — `@blueheartsworkshop/editable-text-core` 기반 하위 호환 Konva 어댑터.

## [0.1.5] - 2026-12-28

### 수정

- 외부에서 `stage.destroy()`, `layer.destroy()`, `textNode.destroy()`가 호출될 때 인라인 `<textarea>`, 전역 리스너, 좀비 `onEditEnd` 콜백이 남지 않도록 `Object.hasOwn` 기반 `destroy` 래핑·원복과 `stop(false, false)`를 적용.
- `destroy()` 이후 공개 API(`loadSnapshot`, `fromJSON`, `undo`, `redo`, `deselect`, `subscribe`, `finishInteraction` 완료 클로저) 가드 및 `startEditing()` 재진입 방어 추가.
- 비유한/음수 스케일, `stage.getContent()` null, `clientWidth`/`clientHeight`가 `0`일 때의 나눗셈, 빈 문자열 리사이즈 시 `minWidth: fontSize`, `measureTextBox()` 비유한/음수 옵션 방어 추가.
- React 18+ SSR 호환을 위해 `useEditableText`와 `EditableTextCanvas`에 `useIsomorphicLayoutEffect` 적용.
- 인라인 textarea에 `whiteSpace: 'pre'` 명시 및 `ImeGuard.isComposing()`에 `event.key === 'Process'` 보조 체크 추가.
- `CHANGELOG.md`와 `CHANGELOG.ko.md` 언어 전환 링크를 절대 GitHub URL로 교체.

### 테스트

- 외부 destroy, post-destroy 가드, `startEditing()` 재진입, 비유한/음수 스케일, 빈 문자열 `minWidth`, `measureTextBox()` 경계값, 오버레이 키보드/포인터/IME, 경계 보정 Tween, 두 포인터 제스처 commit/cancel 회귀·커버리지 테스트 추가(단위 테스트 44/44, 전체 구문/라인 커버리지 97.89%).

## [0.1.4] - 2026-12-28

### 변경

- `scripts/capture-doc-media.mjs`에서 포커스 안정화 후 `section[aria-label="Editable text canvas"]` 영역을 캡처하고 출력 경로를 로깅하도록 개선.
- `scripts/check-release.mjs`에서 저장소 URL과 상대 링크 오류 메시지를 명확히 구분하도록 수정.

## [0.1.3] - 2026-12-27

### 변경

- `package.json`의 npm 검색용 `keywords`(26개)와 `description`을 확장해 인라인 편집, 한국어·CJK IME 보호, 멀티터치 핀치/회전, 경계 보정, 실행 취소/다시 실행, React 지원을 명확히 반영.
- GitHub Pages 라이브 데모에 SEO 메타 태그, Open Graph / Twitter Card 메타데이터, JSON-LD `SoftwareApplication` 구조화 데이터, `robots.txt`, `sitemap.xml` 추가.

## [0.1.2] - 2026-12-27

### 추가

- 타입 검사와 Chromium 실행 검증을 마친 영·한 실전 예제 모음(`docs/examples.md`, `docs/examples.ko.md`) — Vanilla 풀 에디터, React `useEditableText` 에디터, 멀티 텍스트 씬 매니저, 휠 확대·드래그 이동 연동, 저수준 빌딩 블록 단독 활용, Vitest + jsdom 테스트 패턴 6종.
- `docs/behavior.md` 및 `docs/behavior.ko.md`에 컨트롤러 생명주기 상태 머신(`stateDiagram-v2`), 상태 전이 매트릭스, 연산별 정확한 콜백·구독 호출 순서표, 4단계 좌표계 변환 체인, 리소스 정리 체크리스트 추가.
- `docs/api.md` 및 `docs/api.ko.md`에 전체 옵션의 단위·유효 범위·보정 규칙과 7개 타입 검증 TypeScript 예제(코어 43개·React 46개 전체 공개 심볼 커버) 추가, 두 README에 `Examples` 링크 연결.

## [0.1.1] - 2026-12-27

### 추가

- 실물 데모 스크린샷(`docs/images/demo-overview.png`, `docs/images/demo-inline-edit.png`)과 Playwright 기반 `pnpm docs:media` 캡처 스크립트.
- 두 언어 문제 해결 및 FAQ 가이드(`docs/troubleshooting.md`, `docs/troubleshooting.ko.md`), `CONTRIBUTING.md`, `SECURITY.md`.
- 영·한 README의 키보드·포인터 인터랙션 표, 비교표, 브라우저 지원 표 및 사용자 정의 가이드의 멀티 텍스트·Stage 확대/이동·웹 글꼴 레시피.
- `scripts/check-release.mjs`에 GitHub `blob/main` 및 `raw.githubusercontent.com/.../main` 절대 URL 로컬 파일 검증 추가.

### 수정

- `README.md`와 `README.ko.md`의 상대 경로 이미지 및 문서 링크를 절대 GitHub URL로 전환해 npmjs.com에서의 이미지 깨짐과 404 링크를 해결하고, 라이브 데모 링크와 npm 다운로드 배지를 추가.

## [0.1.0] - 2026-12-27

### 추가

- Konva 텍스트 선택, 드래그, 크기 조절, 회전, 편집을 지원하는 프레임워크 독립형 `EditableTextController`.
- 노드 배율을 글꼴 크기로 바꾸는 모서리 크기 조절과 회전된 텍스트의 Stage 경계 보정 및 선택형 복귀 Tween.
- 회전된 텍스트의 중심을 유지하는 인라인 textarea, 한국어·CJK IME 보호, Safari 타임스탬프 폴백, Stage와 시각적 뷰포트 동기화.
- 네이티브 Pointer Events 기반 탭, 더블 탭, 핀치, 두 포인터 회전 및 취소·캡처 정리.
- 버전이 있는 JSON 스냅샷, 실행 취소·다시 실행 이력, 공개 기하·텍스트 측정·뷰포트 헬퍼.
- `useEditableText`와 `EditableTextCanvas`를 통한 React 연동 및 두 진입점의 ESM, CommonJS, TypeScript 선언 파일(`import`와 `require`의 타입 조건 분리).
- 두 언어 SVG 다이어그램, 비교·성능 문서, Biome 검사, 패키지·릴리스 검증, CI·Pages·태그 릴리스 워크플로.

[Unreleased]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.5...HEAD
[0.1.5]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/konva-editable-text/releases/tag/v0.1.0
