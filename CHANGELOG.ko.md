# 변경 이력

[English](./CHANGELOG.md)

`konva-editable-text`의 주요 변경 사항을 기록합니다. 형식은 [Keep a Changelog 1.1.0](https://keepachangelog.com/ko/1.1.0/)을 따르며 버전은 [유의적 버전](https://semver.org/lang/ko/)으로 관리합니다.

## [Unreleased]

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

[Unreleased]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/konva-editable-text/releases/tag/v0.1.0
