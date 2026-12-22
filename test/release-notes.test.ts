// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { releaseNotes } from '../scripts/release-notes.mjs';

let repo: string;
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args],
    { cwd: repo, encoding: 'utf8', stdio: 'pipe' },
  ).trim();
const commit = (subject: string) => git('commit', '--allow-empty', '-m', subject, '-m', 'Body text');
const notes = () => releaseNotes('https://github.com/me/repo', repo);
const subjects = () => [...notes().matchAll(/^- (.+) \(\[/gm)].map((match) => match[1]);

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'genius-wrap-notes-'));
  git('init', '-b', 'main');
  commit('First');
  commit('Second');
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

it('lists every commit in the first release, newest first', () => {
  expect(notes()).toMatch(/^## Commits\n\n/);
  expect(subjects()).toEqual(['Second', 'First']);
});

it('links each commit', () => {
  const hash = git('rev-parse', 'HEAD');
  expect(notes()).toContain(`(https://github.com/me/repo/commit/${hash})`);
});

it('lists only commits since the latest release', () => {
  git('tag', 'v0.9.0', 'HEAD~1');
  git('tag', 'v0.10.0');
  git('tag', 'unrelated');
  commit('Third');
  expect(notes()).toMatch(/^## Commits since v0\.10\.0\n/);
  expect(subjects()).toEqual(['Third']);
});

it('leaves out merge commits', () => {
  git('checkout', '-b', 'feature');
  commit('Feature work');
  git('checkout', 'main');
  git('merge', '--no-ff', '-m', 'Merge feature', 'feature');
  expect(subjects().sort()).toEqual(['Feature work', 'First', 'Second']);
});

it('says so when there is nothing new', () => {
  git('tag', 'v1.0.0');
  expect(notes()).toContain('No new commits.');
});
