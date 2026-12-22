# Genius Wrap

A Chrome extension that shows the lyrics on a Genius.com song page by themselves, in columns, as large as will fit on one screen. Unofficial; not affiliated with Genius.

## Install

1. Download `genius-wrap-X.Y.Z.zip` from the repository's Releases page and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.

## Use

Open a song on Genius and click the extension's icon, or press `Alt+L` (`Option+L` on a Mac). Do it again to go back to the normal page.

| Key | Action |
| --- | --- |
| `-` / `+` | Smaller / larger text |
| `0` | Fit to screen |
| `d` | Light / dark |
| `Esc` | Close |

Text larger than the fitted size continues in columns to the right; scroll to reach them. The theme is remembered. Text size is not, so each song starts at its best fit.

If the shortcut does nothing, set it at `chrome://extensions/shortcuts`.

## Develop

Needs Node 24.

```sh
npm ci
npm run build      # or: npm run watch
npm run typecheck
npm test
```

Load `dist/` with **Load unpacked**. After a change, click reload on `chrome://extensions`.

To test against a real page, export a HAR of a Genius song page from Chrome DevTools and run `node scripts/extract-har.mjs <file.har>`. The result goes in `fixtures/local/`, which git ignores because it holds copyrighted lyrics. The test that uses it expects Dan Reeder's "Maybe" and is skipped if the file is missing.

## Release

In GitHub, go to **Actions > Release > Run workflow** and enter a new version such as `1.0.0`. The workflow tests, builds, and publishes a release with the zip attached. The same zip can be uploaded to the Chrome Web Store.
