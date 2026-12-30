// Pack the npm tarballs for all public workspace packages and verify what consumers receive.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packages = ['packages/core', 'packages/canvas', 'packages/konva'];
const errors = [];

for (const pkgDir of packages) {
  const fullDir = join(root, pkgDir);
  const { name } = JSON.parse(readFileSync(join(fullDir, 'package.json'), 'utf8'));
  const work = mkdtempSync(join(tmpdir(), 'editable-text-pack-'));
  const run = (command, args, cwd = fullDir) => execFileSync(command, args, { cwd, stdio: 'inherit' });

  try {
    console.log(`\n=== Checking ${name} (${pkgDir}) ===`);
    run('pnpm', ['pack', '--pack-destination', work]);
    const tarballs = readdirSync(work).filter((entry) => entry.endsWith('.tgz'));
    if (tarballs.length !== 1) throw new Error(`${name}: expected one tarball, found ${tarballs.length}`);
    const tarball = join(work, tarballs[0]);

    run('pnpm', ['exec', 'publint', 'run', '--strict', tarball], root);
    run('pnpm', ['exec', 'attw', tarball], root);

    const extracted = join(work, 'extracted');
    mkdirSync(extracted);
    run('tar', ['-xzf', tarball, '-C', extracted]);
    const packageRoot = join(extracted, 'package');

    for (const file of ['README.md', 'README.ko.md', 'LICENSE']) {
      if (!existsSync(join(packageRoot, file))) errors.push(`${name}: ${file} is missing from the tarball`);
    }

    let maps = 0;
    for (const entry of readdirSync(packageRoot, { recursive: true })) {
      const file = join(packageRoot, entry);
      const relName = relative(packageRoot, file);

      if (/\.[cm]?js$/.test(file)) {
        const match = readFileSync(file, 'utf8').match(/^\/\/# sourceMappingURL=(?!data:)(\S+)\s*$/m);
        if (match && !existsSync(resolve(dirname(file), match[1]))) {
          errors.push(`${name}: ${relName}: referenced source map ${match[1]} is missing`);
        }
      }

      if (!file.endsWith('.map')) continue;
      maps++;
      const map = JSON.parse(readFileSync(file, 'utf8'));
      for (const [index, source] of (map.sources ?? []).entries()) {
        if (typeof map.sourcesContent?.[index] === 'string') continue;
        const target = resolve(dirname(file), map.sourceRoot ?? '', source);
        if (!target.startsWith(packageRoot) || !existsSync(target)) {
          errors.push(`${name}: ${relName}: source ${source} is neither embedded nor packaged`);
        }
      }
    }
    if (maps === 0) errors.push(`${name}: the tarball contains no source maps`);
    else console.log(`Package check passed (${tarballs[0]}, ${maps} source maps)`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}
