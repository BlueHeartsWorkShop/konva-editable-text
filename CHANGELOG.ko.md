# 변경 이력

[English](./CHANGELOG.md)

`konva-editable-text`의 주요 변경 사항을 기록합니다. 형식은 [Keep a Changelog 1.1.0](https://keepachangelog.com/ko/1.1.0/)을 따르며 버전은 [유의적 버전](https://semver.org/lang/ko/)으로 관리합니다.

## [Unreleased]

## [0.1.0] - 2026-12-27

### 추가

- Konva 텍스트 선택, 드래그, 크기 조절, 회전, 편집을 지원하는 프레임워크 독립형 `EditableTextController`.
- 노드 배율을 글꼴 크기로 바꾸는 모서리 크기 조절과 회전된 텍스트의 Stage 경계 보정 및 선택형 복귀 Tween.
- 회전된 텍스트의 중심을 유지하는 인라인 textarea, 한국어·CJK IME 보호, Safari 타임스탬프 폴백, Stage와 시각적 뷰포트 동기화.
- 네이티브 Pointer Events 기반 탭, 더블 탭, 핀치, 두 포인터 회전 및 취소·캡처 정리.
- 버전이 있는 JSON 스냅샷, 실행 취소·다시 실행 이력, 공개 기하·텍스트 측정·뷰포트 헬퍼.
- `useEditableText`와 `EditableTextCanvas`를 통한 React 연동 및 두 진입점의 ESM, CommonJS, TypeScript 선언 파일(`import`와 `require`의 타입 조건 분리).
- 두 언어 SVG 다이어그램, 비교·성능 문서, Biome 검사, 패키지·릴리스 검증, CI·Pages·태그 릴리스 워크플로.

[Unreleased]: https://github.com/BlueHeartsWorkShop/konva-editable-text/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/BlueHeartsWorkShop/konva-editable-text/releases/tag/v0.1.0
