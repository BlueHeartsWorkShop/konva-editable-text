# Releasing

[한국어](./releasing.ko.md) · [← README](../README.md)

Publish one npm package and create the matching GitHub release from the same checked revision.

## Prepare the version

1. Set the intended Semantic Versioning version in `package.json`.
2. Move the released entries from `[Unreleased]` to a matching `## [X.Y.Z] - YYYY-MM-DD` section in both changelogs. Keep an `[Unreleased]` heading for future changes. Update both comparison definitions to point from the new tag to `HEAD`, and add the release or previous-tag comparison link for the new version. [English changelog](../CHANGELOG.md) · [Korean changelog](../CHANGELOG.ko.md)
3. Review both READMEs and the bilingual API, behavior, and customization guides against the public exports and examples. Confirm the lockfile matches the manifest if dependencies changed.

## Pre-release checks

Run the commands from the repository root. CI uses Node 22 and pnpm 12.29.0. Playwright starts the Vite demo on port 4173 and covers desktop and touch Chromium. [CI workflow](../.github/workflows/ci.yml)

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

`pnpm check:release` validates the manifest version, the matching `## [X.Y.Z] - <date>` heading in both changelogs, and relative links in the root and `docs/` Markdown files. To also require a real `YYYY-MM-DD` date and an unused tag, and to write the bilingual release notes, run the command below. In the tag-triggered workflow the tag already exists, so the script instead requires it to equal `v` followed by the manifest version.

```sh
pnpm check:release --release --notes /tmp/release-notes.md
```

`pnpm check:packages` packs a tarball, runs `publint` and `attw` against it, and confirms that both READMEs, the license, and every source map reference are included. Build first.

## Verify the package contents

| Entry point                 | ESM                    | CommonJS               | TypeScript                                        |
| --------------------------- | ---------------------- | ---------------------- | ------------------------------------------------- |
| `konva-editable-text`       | `dist/index.mjs`       | `dist/index.cjs`       | `dist/index.d.ts`, `dist/index.d.cts`             |
| `konva-editable-text/react` | `dist/react/index.mjs` | `dist/react/index.cjs` | `dist/react/index.d.ts`, `dist/react/index.d.cts` |

ESM imports resolve the `.d.ts` files and CommonJS requires resolve the `.d.cts` files. Check that the pack listing contains every export target, the shared ESM chunk, both READMEs, the license, and the manifest. The build also emits source maps. The import checks exercise the package export map on Node with the installed Konva and React peers. [npm pack documentation](https://docs.npmjs.com/cli/v11/commands/npm-pack/)

```sh
npm pack --dry-run

node --input-type=module -e "import { EditableTextController } from 'konva-editable-text'; import { EditableTextCanvas, useEditableText } from 'konva-editable-text/react'; if ([EditableTextController, EditableTextCanvas, useEditableText].some(value => typeof value !== 'function')) process.exit(1)"

node -e "const { EditableTextController } = require('konva-editable-text'); const { EditableTextCanvas, useEditableText } = require('konva-editable-text/react'); if ([EditableTextController, EditableTextCanvas, useEditableText].some(value => typeof value !== 'function')) process.exit(1)"
```

## Automated release

Pushing a `vX.Y.Z` tag runs [`.github/workflows/release.yml`](../.github/workflows/release.yml). It repeats the checks above, verifies that the tag matches the manifest version, publishes to npm with provenance, and creates the GitHub release from both changelog sections.

The workflow needs an `NPM_TOKEN` repository secret with publish access. Provenance requires a public repository.

```sh
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
```

## Manual publish

Use these steps only when the workflow cannot be used. Do not push a tag for a version you have already published by hand, because the workflow would try to publish it again.

Merge the verified changes to `main` and wait for CI to pass. Check out that exact commit, rebuild it, and confirm the npm account and registry have access to publish `konva-editable-text`. Replace `X.Y.Z` with the manifest version in the commands below. [npm publish documentation](https://docs.npmjs.com/cli/v11/commands/npm-publish/)

```sh
npm whoami
npm publish --access public
npm view "konva-editable-text@X.Y.Z" version
```

After verifying the npm version, tag the same commit and push the tag. Save the matching bilingual changelog entries as release notes and supply that file to GitHub CLI. [GitHub CLI release documentation](https://cli.github.com/manual/gh_release_create)

```sh
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
gh release create vX.Y.Z --verify-tag --title "vX.Y.Z" --notes-file /path/to/release-notes.md
```

If publication succeeds and the GitHub step fails, verify the version on npm and resume from the same commit at the tag or release step that remains.
