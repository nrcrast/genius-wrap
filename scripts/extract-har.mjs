// Usage: node scripts/extract-har.mjs <file.har> [out.html]
// Saves the Genius song page inside a HAR as a local, gitignored test page.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const [input, output = 'fixtures/local/maybe.html'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node scripts/extract-har.mjs <file.har> [out.html]');
  process.exit(1);
}

const har = JSON.parse(await readFile(input, 'utf8'));
const entry = har.log.entries.find(({ request, response }) => {
  const url = new URL(request.url);
  return (
    url.hostname === 'genius.com' &&
    url.pathname.endsWith('-lyrics') &&
    response.status === 200 &&
    response.content.mimeType?.includes('html') &&
    response.content.text
  );
});
if (!entry) {
  console.error('No Genius lyrics page found in that HAR.');
  process.exit(1);
}

const { text, encoding } = entry.response.content;
await mkdir(dirname(output), { recursive: true });
await writeFile(output, Buffer.from(text, encoding === 'base64' ? 'base64' : 'utf8'));
console.log(`Saved ${entry.request.url} to ${output}`);
