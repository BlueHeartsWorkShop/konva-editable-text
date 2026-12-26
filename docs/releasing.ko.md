# 릴리스

[English](./releasing.md) · [← README](../README.ko.md)

검증한 하나의 리비전에서 npm 패키지를 배포하고 대응하는 GitHub Release를 만듭니다.

## 버전 준비

1. `package.json`의 버전을 유의적 버전 규칙에 맞춰 갱신합니다.
2. 두 변경 이력에서 이번에 배포할 항목을 `[Unreleased]`에서 같은 `## [X.Y.Z] - YYYY-MM-DD` 섹션으로 옮깁니다. 이후 변경을 기록할 `[Unreleased]` 제목은 남겨 둡니다. 비교 링크 두 곳을 새 태그에서 `HEAD`까지 비교하도록 갱신하고, 새 버전에 릴리스 또는 이전 태그와의 비교 링크를 추가합니다. [영어 변경 이력](../CHANGELOG.md) · [한국어 변경 이력](../CHANGELOG.ko.md)
3. 영문·한국어 README와 API, 동작 원리, 사용자 정의 문서를 공개 API 및 예제와 대조합니다. 의존성이 바뀌었다면 잠금 파일이 매니페스트와 일치하는지 확인합니다.

## 릴리스 전 검증

저장소 루트에서 아래 명령을 실행합니다. CI는 Node 22와 pnpm 12.29.0을 사용합니다. Playwright는 4173 포트에서 Vite 데모를 시작하고 데스크톱 및 터치 Chromium을 검증합니다. [CI 워크플로](../.github/workflows/ci.yml)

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

`pnpm check:release`는 매니페스트 버전, 두 변경 이력의 `## [X.Y.Z] - <날짜>` 제목, 루트와 `docs/` Markdown 파일의 상대 링크를 검사합니다. 실제 `YYYY-MM-DD` 날짜와 미사용 태그까지 확인하고 두 언어 릴리스 노트를 쓰려면 아래 명령을 실행합니다. 태그로 실행되는 워크플로에서는 태그가 이미 있으므로, 대신 태그가 `v`에 매니페스트 버전을 붙인 값과 같은지 확인합니다.

```sh
pnpm check:release --release --notes /tmp/release-notes.md
```

`pnpm check:packages`는 tarball을 만들어 `publint`와 `attw`를 실행하고, 두 README, 라이선스, 모든 소스 맵 참조가 포함되었는지 확인합니다. 먼저 빌드하세요.

## 패키지 구성 확인

| 진입점                      | ESM                    | CommonJS               | TypeScript                                        |
| --------------------------- | ---------------------- | ---------------------- | ------------------------------------------------- |
| `konva-editable-text`       | `dist/index.mjs`       | `dist/index.cjs`       | `dist/index.d.ts`, `dist/index.d.cts`             |
| `konva-editable-text/react` | `dist/react/index.mjs` | `dist/react/index.cjs` | `dist/react/index.d.ts`, `dist/react/index.d.cts` |

ESM import는 `.d.ts`를, CommonJS require는 `.d.cts`를 사용합니다. 패키지 목록에 모든 export 대상, 공유 ESM 청크, 두 README, 라이선스, 매니페스트가 포함되어 있는지 확인합니다. 빌드는 소스 맵도 생성합니다. 아래 명령은 Konva와 React가 설치된 Node 환경에서 패키지의 export map을 확인합니다. [npm pack 문서](https://docs.npmjs.com/cli/v11/commands/npm-pack/)

```sh
npm pack --dry-run

node --input-type=module -e "import { EditableTextController } from 'konva-editable-text'; import { EditableTextCanvas, useEditableText } from 'konva-editable-text/react'; if ([EditableTextController, EditableTextCanvas, useEditableText].some(value => typeof value !== 'function')) process.exit(1)"

node -e "const { EditableTextController } = require('konva-editable-text'); const { EditableTextCanvas, useEditableText } = require('konva-editable-text/react'); if ([EditableTextController, EditableTextCanvas, useEditableText].some(value => typeof value !== 'function')) process.exit(1)"
```

## 자동 릴리스

`vX.Y.Z` 태그를 푸시하면 [`.github/workflows/release.yml`](../.github/workflows/release.yml)이 실행됩니다. 위 검사를 다시 수행하고, 태그와 매니페스트 버전의 일치를 확인한 뒤, provenance를 포함해 npm에 배포하고 두 변경 이력 섹션으로 GitHub Release를 만듭니다.

워크플로에는 배포 권한이 있는 `NPM_TOKEN` 저장소 시크릿이 필요합니다. provenance는 공개 저장소에서만 사용할 수 있습니다.

```sh
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
```

## 수동 배포

워크플로를 사용할 수 없을 때만 아래 절차를 따릅니다. 이미 직접 배포한 버전의 태그를 푸시하면 워크플로가 다시 배포를 시도하므로 푸시하지 마세요.

검증한 변경을 `main`에 병합하고 CI가 통과할 때까지 기다립니다. 해당 커밋을 체크아웃해 다시 빌드한 뒤 npm 계정과 레지스트리에서 `konva-editable-text` 배포 권한을 확인합니다. 아래 명령의 `X.Y.Z`는 매니페스트 버전으로 바꿉니다. [npm publish 문서](https://docs.npmjs.com/cli/v11/commands/npm-publish/)

```sh
npm whoami
npm publish --access public
npm view "konva-editable-text@X.Y.Z" version
```

npm에서 버전을 확인한 뒤 같은 커밋에 태그를 생성하고 푸시합니다. 두 언어의 해당 버전 변경 이력을 릴리스 노트 파일에 저장하고 GitHub CLI에 전달합니다. [GitHub CLI 릴리스 문서](https://cli.github.com/manual/gh_release_create)

```sh
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
gh release create vX.Y.Z --verify-tag --title "vX.Y.Z" --notes-file /path/to/release-notes.md
```

npm 배포 후 GitHub 단계가 실패하면 npm에서 배포 버전을 확인하고, 같은 커밋에서 남은 태그 또는 릴리스 단계부터 다시 진행합니다.
