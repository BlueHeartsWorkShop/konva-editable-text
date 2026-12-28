// Check version, bilingual changelogs, and repository Markdown links before a release.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({ options: { release: { type: 'boolean' }, notes: { type: 'string' } } });
const read = (path) => readFileSync(join(root, path), 'utf8');
const errors = [];

const semver =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
const { version } = JSON.parse(read('package.json'));
if (!semver.test(version)) errors.push(`package.json: "${version}" is not a valid semantic version`);

/** Return the date and body of the `## [version] - date` section, or undefined. */
function section(changelog) {
  const lines = read(changelog).split(/\r?\n/);
  const prefix = `## [${version}] - `;
  const start = lines.findIndex((line) => line.startsWith(prefix));
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## ') || /^\[[^\]]+\]:\s/.test(line));
  return {
    date: lines[start].slice(prefix.length).trim(),
    body: rest
      .slice(0, end < 0 ? undefined : end)
      .join('\n')
      .trim(),
  };
}

const changelogs = ['CHANGELOG.md', 'CHANGELOG.ko.md'];
const sections = changelogs.map(section);
for (const [index, found] of sections.entries()) {
  if (!found?.date) errors.push(`${changelogs[index]}: missing "## [${version}] - <date>" heading`);
}

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

if (values.release) {
  const [english, korean] = sections;
  for (const [index, found] of sections.entries()) {
    if (found && !isCalendarDate(found.date)) {
      errors.push(`${changelogs[index]}: release date "${found.date}" is not a valid YYYY-MM-DD date`);
    }
  }
  if (english && korean && english.date !== korean.date) errors.push('Changelog release dates differ');

  const tag = `v${version}`;
  const { GITHUB_REF_TYPE: refType, GITHUB_REF_NAME: refName } = process.env;
  if (refType === 'tag') {
    // The release workflow is triggered by the tag itself, so it must exist and match.
    if (refName !== tag) errors.push(`Tag ${refName} does not match package.json version ${version}`);
  } else if (execFileSync('git', ['tag', '--list', tag], { cwd: root, encoding: 'utf8' }).trim()) {
    errors.push(`Git tag ${tag} already exists`);
  }
}

const markdownFiles = ['.', 'docs'].flatMap((directory) =>
  readdirSync(join(root, directory))
    .filter((name) => name.endsWith('.md'))
    .map((name) => join(directory, name)),
);
const linkPatterns = [
  /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, // inline links and images, including nested badges
  /^\s{0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?/gm, // reference definitions
  /\s(?:src|href|srcset)="([^"]+)"/g, // embedded HTML
];
const repositoryLinkPrefixes = [
  'https://github.com/BlueHeartsWorkShop/konva-editable-text/blob/main/',
  'https://raw.githubusercontent.com/BlueHeartsWorkShop/konva-editable-text/main/',
];
let links = 0;
for (const file of markdownFiles) {
  const text = read(file)
    .replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1[ \t]*$/gm, '')
    .replace(/`[^`\n]*`/g, '');
  for (const pattern of linkPatterns) {
    for (const [, target] of text.matchAll(pattern)) {
      const prefix = repositoryLinkPrefixes.find((prefix) => target.startsWith(prefix));
      if (!prefix && (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#'))) continue;
      links++;
      const path = decodeURIComponent(target.slice(prefix?.length ?? 0).split(/[?#]/)[0]);
      if (!existsSync(resolve(root, prefix ? '.' : dirname(file), path))) {
        errors.push(`${file}: ${prefix ? 'broken repo URL' : 'broken relative link'} "${target}"`);
      }
    }
  }
}

if (values.notes && errors.length === 0) {
  const [english, korean] = sections;
  if (!english.body || !korean.body) errors.push('Release notes section is empty');
  else writeFileSync(values.notes, `${english.body}\n\n---\n\n${korean.body}\n`);
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}
console.log(`Release check passed (v${version}, ${markdownFiles.length} Markdown files, ${links} repository links)`);
