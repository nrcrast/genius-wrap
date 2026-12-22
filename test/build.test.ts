// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from '../scripts/build.mjs';
import { DEV_VERSION, isReleaseVersion, stampVersion } from '../scripts/version.mjs';

describe('version', () => {
  it.each(['1.0.0', '0.1.0', '10.20.30', '65535.0.0'])('accepts %s', (version) => {
    expect(isReleaseVersion(version)).toBe(true);
  });
  it.each(['', '1', '1.0', '1.0.0.0', 'v1.0.0', '01.0.0', '1.0.0-beta', '65536.0.0', '0.0.0', '1.0.0\n', '1.0.0; ls'])(
    'rejects %j',
    (version) => expect(isReleaseVersion(version)).toBe(false),
  );
  it('stamps a copy of the manifest', () => {
    const manifest = { name: 'x', version: '0' };
    expect(stampVersion(manifest, '1.2.3')).toEqual({ name: 'x', version: '1.2.3' });
    expect(manifest.version).toBe('0');
  });
  it('allows the development version but no other invalid one', () => {
    expect(stampVersion({}, DEV_VERSION)).toEqual({ version: DEV_VERSION });
    expect(() => stampVersion({}, 'nope')).toThrow('Invalid version');
  });
  it('sets the exit code the release workflow relies on', () => {
    const check = (version: string) => spawnSync(process.execPath, ['scripts/version.mjs', version]).status;
    expect(check('1.2.3')).toBe(0);
    expect(check('v1.2.3')).toBe(1);
  });
});

describe('build', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'genius-wrap-'));
  const read = (file: string) => readFileSync(join(outDir, file), 'utf8');
  beforeAll(() => build({ version: '1.2.3', outDir }));
  afterAll(() => rmSync(outDir, { recursive: true, force: true }));

  it('writes the release version', () => {
    expect(JSON.parse(read('manifest.json')).version).toBe('1.2.3');
  });
  it('includes every file the extension names', () => {
    const { background, icons, action } = JSON.parse(read('manifest.json'));
    const files = [
      background.service_worker,
      'viewer.js',
      ...Object.values<string>(icons),
      ...Object.values<string>(action.default_icon),
    ];
    expect(files.filter((file) => !existsSync(join(outDir, file)))).toEqual([]);
  });
  it('has PNG icons of the sizes the manifest says', () => {
    const { icons, action } = JSON.parse(read('manifest.json'));
    const entries = [...Object.entries<string>(icons), ...Object.entries<string>(action.default_icon)];
    expect(Object.keys(icons)).toEqual(['16', '32', '48', '128']);
    for (const [size, file] of entries) {
      const png = readFileSync(join(outDir, file));
      expect(png.toString('latin1', 1, 4)).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([Number(size), Number(size)]);
    }
  });
  it('asks only for the permissions it needs', () => {
    const manifest = JSON.parse(read('manifest.json'));
    expect(manifest.permissions).toEqual(['activeTab', 'scripting', 'storage']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.content_scripts).toBeUndefined();
  });
  it('has the Alt+L shortcut', () => {
    expect(JSON.parse(read('manifest.json')).commands._execute_action.suggested_key.default).toBe('Alt+L');
  });
  it('bundles the styles into the viewer', () => {
    expect(read('viewer.js')).toContain('column-fill: auto');
  });
});
