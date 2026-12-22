// Usage: node scripts/version.mjs [manifest.json]
// Prints the manifest's version. Exits 1 unless it is a valid release version.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** X.Y.Z within Chrome's limits: no leading zeros, parts up to 65535, not all zero. */
export function isReleaseVersion(version) {
  if (!/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(version)) return false;
  const parts = version.split('.').map(Number);
  return parts.every((part) => part <= 65535) && parts.some((part) => part > 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = JSON.parse(readFileSync(process.argv[2] ?? 'static/manifest.json', 'utf8'));
  if (!isReleaseVersion(version)) {
    console.error(`Invalid manifest version "${version}". Use X.Y.Z, such as 1.0.0.`);
    process.exit(1);
  }
  console.log(version);
}
