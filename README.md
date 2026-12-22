<img src="assets/logo.svg" alt="" width="96" height="96">

# Genius Wrap

A Chrome extension for singing and playing along with lyrics from [Genius](https://genius.com) without having to scroll.

Genius shows lyrics in one tall column surrounded by ads and annotations, so most songs don't fit on a short screen. Genius Wrap replaces that view with just the lyrics, arranged in columns at the largest size that fits on one screen.

- **Fits automatically:** picks the number of columns and text size for each song and window size
- **Only the lyrics:** hides ads, annotations and labels such as `[Chorus]`, keeping the song title and artist
- **Adjustable:** change the text size, switch between light and dark, or use monospace text
- **Runs only when you ask:** nothing happens on a page until you click the icon or use the shortcut, and closing it brings the normal page back

This is an unofficial project, not affiliated with Genius.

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
| `m` | Monospace text on / off |
| `Esc` | Close |

Text larger than the fitted size continues in columns to the right; scroll to reach them. The theme and monospace setting are remembered. Text size is not, so each song starts at its best fit.

If the shortcut does nothing, set it at `chrome://extensions/shortcuts`.

## Privacy

Genius Wrap collects nothing and makes no network requests. It reads the lyrics from the page you already have open and stores only your theme and monospace settings, in Chrome's local extension storage.

| Permission | Why it's needed |
| --- | --- |
| `activeTab` | Read the current tab, only after you click the icon or use the shortcut |
| `scripting` | Show the lyrics view on that tab |
| `storage` | Remember your theme and monospace settings |

## How it works

| File | Role |
| --- | --- |
| `src/background.ts` | Opens the viewer when the icon is clicked on a Genius page |
| `src/extract.ts` | Reads the title, artist and lyrics from the page |
| `src/fit.ts` | Finds the best text size and number of columns |
| `src/measure.ts` | Checks whether a layout fits in the browser window |
| `src/viewer.ts`, `src/viewer.css` | The lyrics view, buttons and keys |

It depends on Genius's page markup. If lyrics stop appearing after a Genius redesign, start with the selectors in `src/extract.ts`.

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

The logo is `assets/logo.svg`. After changing it, regenerate the icons (needs `rsvg-convert`, from `brew install librsvg`):

```sh
for n in 16 32 48; do rsvg-convert -w $n -h $n assets/logo.svg -o static/icons/$n.png; done
# The Chrome Web Store wants 96px artwork with 16px of transparent padding.
rsvg-convert -w 96 -h 96 --page-width 128 --page-height 128 --left 16 --top 16 assets/logo.svg -o static/icons/128.png
```

Changes reach `main` through pull requests, which are type-checked, tested and built automatically. The `check` job must pass before merging.

## Release

Change `version` in `static/manifest.json` (such as `1.0.0`) in a pull request and merge it. GitHub Actions then tests, builds, and publishes a release with the zip attached and a list of the commits since the last release. Other manifest changes don't create a release.

If a release fails, fix the problem and use **Actions > Release > Run workflow** to try again. The zip can also be uploaded to the Chrome Web Store.
