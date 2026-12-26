// Pack the npm tarball and verify what consumers actually receive.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'konva-editable-text-pack-'));
const run = (command, args) => execFileSync(command, args, { cwd: root, stdio: 'inherit' });
const errors = [];

try {
  run('pnpm', ['pack', '--pack-destination', work]);
  const tarballs = readdirSync(work).filter((name) => name.endsWith('.tgz'));
  if (tarballs.length !== 1) throw new Error(`Expected one tarball, found ${tarballs.length}`);
  const tarball = join(work, tarballs[0]);

  run('pnpm', ['exec', 'publint', 'run', '--strict', tarball]);
  run('pnpm', ['exec', 'attw', tarball]);

  const extracted = join(work, 'extracted');
  mkdirSync(extracted);
  run('tar', ['-xzf', tarball, '-C', extracted]);
  const packageRoot = join(extracted, 'package');

  for (const file of ['README.md', 'README.ko.md', 'LICENSE']) {
    if (!existsSync(join(packageRoot, file))) errors.push(`${file} is missing from the tarball`);
  }

  let maps = 0;
  for (const entry of readdirSync(packageRoot, { recursive: true })) {
    const file = join(packageRoot, entry);
    const name = relative(packageRoot, file);

    if (/\.[cm]?js$/.test(file)) {
      const match = readFileSync(file, 'utf8').match(/^\/\/# sourceMappingURL=(?!data:)(\S+)\s*$/m);
      if (match && !existsSync(resolve(dirname(file), match[1]))) {
        errors.push(`${name}: referenced source map ${match[1]} is missing`);
      }
    }

    if (!file.endsWith('.map')) continue;
    maps++;
    const map = JSON.parse(readFileSync(file, 'utf8'));
    for (const [index, source] of (map.sources ?? []).entries()) {
      if (typeof map.sourcesContent?.[index] === 'string') continue;
      const target = resolve(dirname(file), map.sourceRoot ?? '', source);
      if (!target.startsWith(packageRoot) || !existsSync(target)) {
        errors.push(`${name}: source ${source} is neither embedded nor packaged`);
      }
    }
  }
  if (maps === 0) errors.push('The tarball contains no source maps');

  if (errors.length === 0) console.log(`Package check passed (${tarballs[0]}, ${maps} source maps)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}
