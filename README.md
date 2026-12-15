# Bookmarks Folder 2 New Tab

<p align="center">
  <img src="./src/icons/icon.svg" alt="Bookmarks Folder 2 New Tab logo" width="128" />
</p>

A lightweight, privacy-focused Firefox WebExtension (Manifest V3) that replaces the **New Tab** page with a clean, compact and expanded view of your chosen bookmarks folder (defaulting to **Bookmarks Toolbar**).
Supports unofficial community GNOME theme.
Requires Firefox / Firefox-based browser version **162.0** or newer.

## Installation

Install directly from [Firefox Add-ons (AMO)](https://addons.mozilla.org/en-US/firefox/addon/bookmarks-folder-2-new-tab/):

<p align="center">
  <a href="https://addons.mozilla.org/en-US/firefox/addon/bookmarks-folder-2-new-tab/">
    <img src="https://blog.mozilla.org/addons/files/2020/04/get-the-addon-fx-apr-2020.svg" alt="Get the Add-on for Firefox" width="172" />
  </a>
</p>

## Screenshots

| Nova (default) light                                                   | Nova (default) dark                                                  |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Nova (default) light](./src/screenshots/screenshot-1-nova-light.png) | ![Nova (default) dark](./src/screenshots/screenshot-2-nova-dark.png) |

| GNOME (unofficial community theme) light                                                    | GNOME (unofficial community theme) dark                                                   |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![GNOME (unofficial community theme) light](./src/screenshots/screenshot-3-gnome-light.png) | ![GNOME (unofficial community theme) dark](./src/screenshots/screenshot-4-gnome-dark.png) |

## Features

### Bookmarks & Organization
- **Customizable Bookmark Folder**: Displays Firefox's **Bookmarks Toolbar** (`toolbar_____`) by default, and lets you choose any bookmark folder (including **Bookmarks Menu**, **Other Bookmarks**, or any nested subfolder) from the extension's **Preferences** tab in Firefox's Add-ons Manager (`about:addons`).
- **Read-Only Access**: Reads bookmarks without ever modifying, moving, or deleting them.
- **Live Sync**: Automatically updates the New Tab page whenever bookmarks or folders are created, removed, edited, moved, or reordered, or when you change the selected folder in Preferences.
- **Direct Root Links Bar**: Bookmarks placed directly at the root of the selected folder are displayed in a horizontal wrapping bar at the top of the page.
- **Always-Expanded First-Level Folders**: Top-level folders are rendered as titled cards so your primary categories are immediately accessible without extra clicks.
- **Collapsible Sub-Directories**: Nested folders (2nd level and deeper) start collapsed by default, can be expanded or collapsed on click, and remember their expanded state across new tabs (configurable via the **Remember expanded folders** toggle in Preferences, enabled by default).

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

> [!TIP]
> **Hiding the Firefox Bookmarks Toolbar**  
> Firefox WebExtensions cannot programmatically toggle the native browser Bookmarks Toolbar visibility.
> To hide it once your bookmarks are on the New Tab page:
> - Press **`Ctrl + Shift + B`** (or **`Cmd + Shift + B`** on macOS), **or**
> - Right-click the Bookmarks Toolbar → **Bookmarks Toolbar** → select **Never Show**.

## Permissions

| Permission  | Why it is needed                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bookmarks` | Read-only access to your Bookmarks Toolbar hierarchy and live bookmark change events.                                                                 |
| `theme`     | Read your active Firefox theme colors and react to theme updates.                                                                                     |
| `tabs`      | Read Firefox's already-loaded `tab.favIconUrl` for open/visited tabs so favicons can be displayed without network requests.                           |
| `topSites`  | Seed favicons on fresh install/startup from Firefox's local Places favicon cache (`topSites.get({ includeFavicon: true })`) without network requests. |
| `storage`   | Store your selected bookmark folder preference and cache captured tab favicons locally in `browser.storage.local`.                                    |

Data collection is explicitly declared as `none` in [`src/manifest.json`](./src/manifest.json).

## Build from Source

Requirements:
- [Node.js](https://nodejs.org/) (v18+ required)

Building:

```bash
# Clone this repository
git clone https://github.com/reasir/bookmarks-folder-2-new-tab.git
cd bookmarks-folder-2-new-tab

# Install development dependencies (web-ext)
npm install

# Run unit tests
npm test

# Lint the WebExtension
npm run lint

# Build the installable '.xpi' package into 'dist/bookmarks-folder-2-new-tab.xpi'
npm run build
```

Development:

```bash
# Launch Firefox with the extension temporarily loaded via web-ext
npm start
```
