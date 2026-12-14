# Bookmark Toolbar 2 New Tab

![logo](./src/icons/icon-banner.svg)

A lightweight, privacy-focused Firefox WebExtension (Manifest V3) that replaces the **New Tab** page with a clean, compact, theme-aware view of your **Bookmarks Toolbar** links and folders.

## Screenshots

| Nova (default) light | Nova (default) dark |
| --- | --- |
| ![Nova (default) light](./src/screenshots/screenshot-1-nova-light.png) | ![Nova (default) dark](./src/screenshots/screenshot-2-nova-dark.png) |

| GNOME (unofficial community theme) light | GNOME (unofficial community theme) dark |
| --- | --- |
| ![GNOME (unofficial community theme) light](./src/screenshots/screenshot-3-gnome-light.png) | ![GNOME (unofficial community theme) dark](./src/screenshots/screenshot-4-gnome-dark.png) |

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
- **Native Firefox Favicon Caching**: Seeds favicons on install/startup from Firefox's local `topSites` cache (`includeFavicon: true`) and currently open tabs, and continues capturing Firefox's in-memory `tab.favIconUrl` data URIs locally in `browser.storage.local` as you browse, updating New Tab icons live and falling back to Firefox's symbolic globe icon (`defaultFavicon.svg`) for unvisited sites.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `bookmarks` | Read-only access to your Bookmarks Toolbar hierarchy and live bookmark change events. |
| `theme` | Read your active Firefox theme colors and react to theme updates. |
| `tabs` | Read Firefox's already-loaded `tab.favIconUrl` for open/visited tabs so favicons can be displayed without network requests. |
| `topSites` | Seed favicons on fresh install/startup from Firefox's local Places favicon cache (`topSites.get({ includeFavicon: true })`) without network requests. |
| `storage` | Cache captured tab favicons locally in `browser.storage.local`. |

Data collection is explicitly declared as `none` in [`src/manifest.json`](./src/manifest.json).

## Installation

### From Firefox Add-ons (Recommended)

Install directly from [Firefox Add-ons (AMO)](https://addons.mozilla.org/en-US/firefox/addon/bookmark-toolbar-2-new-tab/):

[![Get the Add-on for Firefox](https://blog.mozilla.org/addons/files/2020/04/get-the-addon-fx-apr-2020.svg)](https://addons.mozilla.org/en-US/firefox/addon/bookmark-toolbar-2-new-tab/)

### Requirements
- Firefox **142.0** or newer
- [Node.js](https://nodejs.org/) (v18+ recommended, for building from source)

### Build from Source

```bash
git clone https://github.com/reasir/bookmark-toolbar-2-new-tab.git
cd bookmark-toolbar-2-new-tab
npm install
npm run build
```

This creates `dist/bookmark-toolbar-2-new-tab.xpi`.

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