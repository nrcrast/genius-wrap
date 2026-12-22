// Usage: node scripts/release-notes.mjs <repository URL>
// Prints the commits since the last release tag, newest first, as Markdown.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function releaseNotes(repoUrl, cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

  const [previous] = git('tag', '--merged', 'HEAD', '--list', 'v*', '--sort=-version:refname').split('\n');
  const range = previous ? `${previous}..HEAD` : 'HEAD';
  const commits = git('log', '--no-merges', `--format=- %s ([%h](${repoUrl}/commit/%H))`, range);
  return `## Commits${previous ? ` since ${previous}` : ''}\n\n${commits || 'No new commits.'}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(releaseNotes(process.argv[2]));
}
