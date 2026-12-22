// Usage: node scripts/version.mjs <version>   Exits 1 unless it is a valid release version.
import { pathToFileURL } from 'node:url';

export const DEV_VERSION = '0.0.0.1';

/** X.Y.Z within Chrome's limits: no leading zeros, parts up to 65535, not all zero. */
export function isReleaseVersion(version) {
  if (!/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(version)) return false;
  const parts = version.split('.').map(Number);
  return parts.every((part) => part <= 65535) && parts.some((part) => part > 0);
}

export function stampVersion(manifest, version) {
  if (version !== DEV_VERSION && !isReleaseVersion(version)) {
    throw new Error(`Invalid version "${version}". Use X.Y.Z, such as 1.0.0.`);
  }
  return { ...manifest, version };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const version = process.argv[2] ?? '';
  if (!isReleaseVersion(version)) {
    console.error(`Invalid version "${version}". Use X.Y.Z, such as 1.0.0.`);
    process.exit(1);
  }
}
