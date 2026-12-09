# Bookmark Toolbar 2 New Tab

A lightweight, privacy-focused Firefox WebExtension (Manifest V3) that replaces the **New Tab** page with a clean, compact, theme-aware view of your **Bookmarks Toolbar** links and folders.

## Features

### Bookmarks & Organization
- **Read-Only Bookmarks Toolbar View**: Reads exclusively from Firefox's Bookmarks Toolbar (`toolbar_____`) without ever modifying, moving, or deleting your bookmarks.
- **Live Sync**: Automatically updates the New Tab page whenever bookmarks or folders are created, removed, edited, moved, or reordered.
- **Direct Root Links Bar**: Bookmarks placed directly at the root of your Bookmarks Toolbar are displayed in a horizontal wrapping bar at the top of the page.
- **Always-Expanded First-Level Folders**: Top-level folders are rendered as titled cards so your primary categories are immediately accessible without extra clicks.
- **Collapsible Sub-Directories**: Nested folders (2nd level and deeper) start collapsed by default and can be expanded or collapsed on click.

### Layout & Responsiveness
- **Compact Multi-Column Masonry Grid**: Top-level folder cards are packed into balanced columns (each next folder is placed in the shortest column), eliminating empty vertical gaps beneath shorter folders.
- **Dynamic Window Reflow**: Columns automatically recalculate and reflow as you resize the browser window.
- **Smooth Vertical Scrolling**: Uses native scrolling with thin, theme-matched scrollbars when your bookmarks exceed the viewport height.

### Theme Integration & Styling
- **Dynamic Browser Theme Support**: Adapts automatically to your active Firefox theme (`browser.theme`) as well as OS/browser light and dark mode (`prefers-color-scheme`).
- **GNOME / `firefox-gnome-theme` & Native Firefox Nova Support**: Automatically inherits colors, corner radii, and symbolic folder icons (`folder-symbolic`) when `firefox-gnome-theme` / `userContent.css` CSS variables are present, and falls back cleanly to Firefox's native Nova styling (`16px` card radius, `9999px` pill item radius, and native `folder.svg`) on standard Firefox installations.
- **Theme-Matched Icons**: Folder and fallback globe icons adapt to your theme's icon color rather than using hardcoded colors.

### Privacy & Favicons
- **Strict Zero-Network Policy**: Makes **zero** external network requests — no telemetry, no analytics, no third-party favicon APIs, and no background fetches.
- **Native Firefox Tab Favicon Caching**: Captures Firefox's in-memory `tab.favIconUrl` data URIs locally in `browser.storage.local` as you browse, updating New Tab icons live and falling back to Firefox's symbolic globe icon (`defaultFavicon.svg`) for unvisited sites.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `bookmarks` | Read-only access to your Bookmarks Toolbar hierarchy and live bookmark change events. |
| `theme` | Read your active Firefox theme colors and react to theme updates. |
| `tabs` | Read Firefox's already-loaded `tab.favIconUrl` for open/visited tabs so favicons can be displayed without network requests. |
| `storage` | Cache captured tab favicons locally in `browser.storage.local`. |

Data collection is explicitly declared as `none` in [`src/manifest.json`](./src/manifest.json).

## Installation

### Requirements
- Firefox **109.0** or newer
- [Node.js](https://nodejs.org/) (v18+ recommended, for building from source)

### Build from Source

```bash
git clone https://github.com/reasir/bookmark-toolbar-2-new-tab.git
cd bookmark-toolbar-2-new-tab
npm install
npm run build
```

This creates `dist/bookmark-toolbar-2-new-tab.xpi`.

### Load in Firefox
- **Temporary (for testing / development)**:
  1. Open `about:debugging#/runtime/this-firefox` in Firefox.
  2. Click **Load Temporary Add-on…** and select `src/manifest.json` (or `dist/bookmark-toolbar-2-new-tab.xpi`).
- **Permanent (unsigned `.xpi`)**:
  - Install `dist/bookmark-toolbar-2-new-tab.xpi` via `about:addons` (requires Firefox Developer Edition / Nightly / ESR with `xpinstall.signatures.required` set to `false`, or signing via AMO).

## Hiding the Firefox Bookmarks Toolbar

Firefox WebExtensions cannot programmatically toggle the native browser Bookmarks Toolbar visibility. To hide it once your bookmarks are on the New Tab page:

- Press **`Ctrl + Shift + B`** (or **`Cmd + Shift + B`** on macOS), **or**
- Right-click the Bookmarks Toolbar → **Bookmarks Toolbar** → select **Never Show**.

## Development

```bash
# Run unit tests
npm test

# Lint the WebExtension
npm run lint

# Launch Firefox with the extension loaded via web-ext
npm start

# Build the installable .xpi package into dist/bookmark-toolbar-2-new-tab.xpi
npm run build
```

## Project Structure

```text
src/
├── background.js        # Captures native Firefox tab favicons into browser.storage.local
├── icons/icon.svg       # Extension icon
├── manifest.json        # Firefox WebExtension Manifest V3 configuration
└── newtab/
    ├── newtab.html      # New Tab page entry point
    ├── newtab.css       # Theme-aware masonry layout & styling
    └── newtab.js        # Bookmarks rendering, masonry layout, theme & radius detection
tests/
└── newtab.test.js       # Unit tests (node:test)
```

## License

This project is licensed under the [MIT License](./LICENSE).
