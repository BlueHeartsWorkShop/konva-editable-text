# AGENTS.md

## 프로젝트 개요

`konva-editable-text`는 Konva 텍스트를 선택, 드래그, 크기 조절, 회전, 인라인 편집하는 TypeScript 라이브러리다. 코어는 프레임워크에 독립적이며 React 진입점에서 훅과 컴포넌트를 추가한다. Konva는 피어 의존성이고 React는 React 진입점에서 필요한 선택적 피어 의존성이다. 두 진입점을 ESM, CommonJS, TypeScript 선언 파일로 배포한다.

## 저장소 구조

| 경로                                   | 역할                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `src/index.ts`, `src/types.ts`         | 코어 공개 진입점, 스냅샷과 옵션 및 콜백 타입                                   |
| `src/core/editable-text-controller.ts` | Text와 Transformer 생명주기, 선택, 편집, 크기 정규화, 경계 보정                |
| `src/editor/`                          | textarea 세션, IME 보호, 텍스트 측정, 시각적 뷰포트 동기화                     |
| `src/geometry/`                        | 회전 원점과 중심 변환, 회전 AABB, 경계 보정 계산                               |
| `src/gestures/`                        | 네이티브 Pointer Events 상태 관리와 두 포인터 계산                             |
| `src/state/`                           | 버전 1 스냅샷 검증·직렬화, 실행 취소·다시 실행 이력                            |
| `src/react/`                           | React 진입점, `useEditableText`, `EditableTextCanvas`                          |
| `demo/`, `tests/`                      | Vite 데모, Vitest 단위 테스트, Playwright Chromium 테스트                      |
| `docs/`, `CHANGELOG*.md`               | 영문·한국어 사용자 문서 및 릴리스 기록                                         |
| `docs/images/`                         | 영문·한국어 SVG 다이어그램(`-en.svg`, `-ko.svg`)                               |
| `scripts/`                             | tarball 검증(`check-packages.mjs`), 릴리스·문서 링크 검증(`check-release.mjs`) |
| `biome.json`, `tsup.config.ts`         | 형식·lint 설정, 배포 빌드                                                      |
| `.github/workflows/`                   | CI(`ci.yml`), 데모 GitHub Pages 배포(`pages.yml`), 태그 릴리스(`release.yml`)  |

## 문서 색인

| 문서                                    | 내용                                   |
| --------------------------------------- | -------------------------------------- |
| [API](./docs/api.ko.md)                 | 공개 API, 시그니처, 기본값             |
| [동작 원리](./docs/behavior.ko.md)      | 기하 계산, 제스처, IME, 오버레이       |
| [사용자 정의](./docs/customizing.ko.md) | 스타일링, React 연동, 저장, 이력       |
| [비교](./docs/comparison.ko.md)         | 대안과의 기능·구조·트레이드오프        |
| [성능](./docs/performance.ko.md)        | 측정, 배율 정규화, 오버레이, 이력 상한 |
| [릴리스](./docs/releasing.ko.md)        | 버전 준비, 검증, 배포                  |

## 검증 명령어 (CI 기준)

Node 22와 pnpm을 사용한다. Playwright는 로컬 Vite 서버를 4173 포트에서 자동으로 시작한다. CI는 Chromium 설치 시 `--with-deps`로 Linux 시스템 의존성도 준비한다. [CI 워크플로](./.github/workflows/ci.yml)

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm check:release
pnpm typecheck
pnpm test:coverage
pnpm build
pnpm check:packages
pnpm exec playwright install chromium
pnpm test:e2e
```

형식 정리는 `pnpm format`, 데모 확인은 `pnpm dev`, 정적 데모 빌드는 `pnpm build:demo`를 실행한다.

## 핵심 기술 컨벤션 및 주의사항

- **클린룸 구현.** 비공개 구현의 코드, 자산, 테스트, 커밋 이력을 반입하지 않는다. 공개 API와 독립적으로 작성한 구현 및 테스트를 사용한다.
- **회전 중심 유지.** 노드 offset이 0인 왼쪽 위 원점을 기준으로 계산한다. 크기를 바꿀 때 회전된 시각적 중심을 구한 뒤 새 원점을 역산한다. 편집, Transformer 리사이즈, 두 포인터 제스처에 사용하는 중심 계산을 일관되게 유지한다.
- **배율 정규화.** Transformer 리사이즈의 배율은 `fontSize`와 새 측정 크기에 반영한다. 정규화 후 `scaleX`와 `scaleY`는 모두 1이다. 스냅샷에도 배율 대신 글꼴 크기와 상자 크기를 기록한다.
- **IME 안전성.** Enter와 Escape를 처리하기 전에 조합 상태, `isComposing`, `keyCode === 229`, 마지막 `compositionend`와의 50ms 미만 타임스탬프 차이를 유지한다.
- **포인터와 세션 정리.** `pointercancel`과 `lostpointercapture` 경로에서 활성 변형을 취소하고 시작 스냅샷을 복원한다. 엔진 파괴 시 포인터 캡처, 리스너, 인라인 스타일을 정리한다. textarea 세션 종료 시 DOM, 옵서버, 뷰포트 리스너를 해제한다.
- **좌표계와 이력.** 오버레이는 CSS 픽셀로 배치하고 Stage와 조상 변환을 반영한다. 드래그와 변형은 경계 보정을 완료한 상태를 이력에 기록한다.
- **문서와 공개 계약.** 공개 타입, 기본값, 진입점, 동작을 변경하면 두 언어 문서와 변경 이력을 함께 확인한다. [API 레퍼런스](./docs/api.ko.md) · [릴리스 절차](./docs/releasing.ko.md)

## 개인 위키(`llm-wiki`) 연동 규칙 (로컬 공용)

과거 결정, 환경 설정, 트러블슈팅은 로컬 위키를 먼저 조회한다.

```sh
/Users/louis/.local/bin/llm-wiki search "<질문>" --k 5
```
