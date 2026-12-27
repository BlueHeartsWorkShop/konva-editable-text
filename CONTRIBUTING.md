# Contributing

[한국어](#기여-안내)

Use Node.js 22 or later and pnpm. Install the locked dependencies and run the checks used by CI.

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

CI installs Chromium with `--with-deps` for Linux system dependencies. [CI workflow](./.github/workflows/ci.yml)

## Pull request checklist

- [ ] Describe the user-facing change and how you verified it.
- [ ] Keep changes focused. Use public APIs and independently written implementation and tests under the project's clean-room rule.
- [ ] Keep English and Korean documentation in sync. Update both language versions of the relevant docs and changelog for public API or behavior changes.
- [ ] Run the verification commands and include the results in the pull request.

## 기여 안내

[English](#contributing)

Node.js 22 이상과 pnpm을 사용합니다. 잠금 파일에 지정된 의존성을 설치하고 CI와 같은 검증을 실행합니다.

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

CI는 Linux 시스템 의존성도 설치하도록 Chromium 설치 시 `--with-deps`를 사용합니다. [CI 워크플로](./.github/workflows/ci.yml)

### PR 체크리스트

- [ ] 사용자에게 영향을 주는 변경과 검증 방법을 설명합니다.
- [ ] 변경 범위를 필요한 부분으로 제한합니다. 프로젝트의 클린룸 원칙에 따라 공개 API와 독립적으로 작성한 구현 및 테스트를 사용합니다.
- [ ] 영문과 한국어 문서를 함께 관리합니다. 공개 API나 동작을 바꾸면 관련 문서와 변경 이력의 두 언어 버전을 함께 갱신합니다.
- [ ] 검증 명령을 실행하고 결과를 PR에 기록합니다.
