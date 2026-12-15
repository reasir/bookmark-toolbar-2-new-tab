# AGENTS.md — Project Requirements & Design Guidelines

This document captures the user's requirements, design decisions, and constraints for the **Bookmarks Folder 2 New Tab** extension. Any agent or developer working on this repository must preserve these behaviors.

---

## 1. Core Goal & Deliverable

- **Purpose**: A Firefox WebExtension (Manifest V3) that overrides the **New Tab** page (`chrome_url_overrides.newtab`) to display the user's **Bookmarks Toolbar** (`toolbar_____`) bookmarks and folders.
- **Output Artifact**: Build an installable `.xpi` package at `dist/bookmarks-folder-2-new-tab.xpi` via `npm run build` (`web-ext`). The user handles browser installation manually.
- **Tech Stack**: Lightweight Vanilla JS/CSS/HTML (`src/`) with `web-ext` for linting/building and `node --test` (`tests/`) for unit testing.

---

## 2. Bookmarks Behavior

- **Read-Only Access**:
  - Read bookmarks from the user-selected bookmark folder stored in `browser.storage.local` (`selectedFolderId`), defaulting to Firefox's **Bookmarks Toolbar** (`toolbar_____`) and falling back to `toolbar_____` if the selected folder is removed.
  - Provide a folder picker in the extension's **Preferences** tab (`options_ui` -> `src/options/options.html`) on `about:addons` listing all bookmark folders.
  - **Never delete, move, or modify** the user's bookmarks in Firefox.
- **Live Sync**:
  - Automatically re-render when bookmarks are created, removed, changed, moved, or reordered (`browser.bookmarks.onCreated`, `onRemoved`, `onChanged`, `onMoved`, `onChildrenReordered`).
- **Folder Hierarchy & Expansion Rules**:
  - **Direct Root Links**: Bookmarks placed directly in the root of the Bookmarks Toolbar are displayed in a horizontal wrapping bar (`.root-links-bar`) at the top of the page.
  - **First-Level Folders**: Always expanded by default and **cannot be collapsed/hidden**. Their names are rendered as static section titles (`<h2 class="folder-card-title">`) inside cards (`.folder-card`).
  - **Sub-Directories (2nd level and deeper)**: Collapsed by default (`<details class="subfolder-details">` without `open`) with the ability for the user to expand/collapse them on click (`<summary class="subfolder-summary">`). Expanded subfolder state is persisted in `browser.storage.local` (`expandedFolders`) across new tabs when the **Remember expanded folders** option (`rememberExpandedFolders`, default `true`) is enabled in Preferences.

---

## 3. Layout, Compactness & Scrolling

- **Compact Multi-Column Masonry Grid**:
  - Top-level folder cards are arranged in a responsive multi-column masonry layout (`.folders-grid` -> `.folders-column`).
  - **No vertical row gaps after short folders**: A lower folder must start immediately below a shorter upper folder in that column rather than waiting for the tallest folder in the row to finish.
  - Each next folder card is placed into the currently shortest column (`layoutMasonryColumns` in [src/newtab/newtab.js](./src/newtab/newtab.js)).
- **Window Resize Adaptation**:
  - Columns automatically recalculate and reflow when the browser window or container size changes (`ResizeObserver` / `window.resize`).
- **Scrollbars**:
  - When bookmarks/folders exceed the viewport height, standard vertical scrolling (`overflow-y: auto`) with thin theme-matched scrollbars is used.

---

## 4. Theme, Colors, Radii & Icons

- **Dynamic Browser Theme Integration**:
  - Colors must adapt to the active Firefox theme (`browser.theme.getCurrent()` and `browser.theme.onUpdated`) as well as OS/browser dark and light mode changes (`prefers-color-scheme: dark`).
  - **Page & Group Background Colors**:
    - The **page background** (`--nt-bg`) matches the **inactive tab background** (the tab bar / toolbox frame: `#ffffff` / `#2e2e32` / `#000000` in `firefox-gnome-theme` -> `colors.frame` / `colors.frame_inactive` -> native light `#ebebed` / dark `#2e2e32`).
    - The **group/card background** (`--nt-card-bg`) matches the **active tab background** (`color-mix(in srgb, currentColor 10%, ...)` in `firefox-gnome-theme` -> `colors.tab_selected` / `colors.toolbar` -> native light `#ffffff` / dark `#434347`).
    - Colors remain static and non-changing when moving or unfocusing the window (avoiding `--gnome-headerbar-background` / `:-moz-window-inactive` backdrop transitions).
  - Inherit custom CSS variables exposed by `firefox-gnome-theme` / `userContent.css` (such as `--gnome-tabbar-background`, `--gnome-tabbar-tab-active-background`, `--gnome-window-color`, `--gnome-toolbar-icon-fill`, `--gnome-accent`, `--gnome-border-color`, `--gnome-hover-color`, `--gnome-active-color`) when present, with fallbacks to `browser.theme` colors and native Firefox Nova light/dark palettes.
  - Card and bar containers (`.folder-card`, `.root-links-bar`, `.empty-state`, `.nt-toast`) must have no border outline (`border: none` and no outline `box-shadow`).
- **Corner Radii & Folder Icons Auto-Detection**:
  - Automatically detect custom theme radii (`--gnome-card-radius`, `--gnome-button-radius`, etc.) and symbolic folder icons (`--gnome-icon-folder-symbolic` / Adwaita `folder-symbolic`) when `firefox-gnome-theme` or `userContent.css` variables are active (`detectThemeRadii` in [src/newtab/newtab.js](./src/newtab/newtab.js)).
  - Fall back to native Firefox Nova defaults (`16px` card radius, `9999px` pill item radius, and native Firefox Nova `folder.svg` icon) on clean Firefox installations; do not target legacy pre-Nova ("classic"/Proton) Firefox or rely on `@import url("chrome://...")` from extension pages (blocked by `moz-extension://` origin security).
  - Never use hardcoded "generic blue" folder icons; folder and fallback icons must use the theme's icon color (`--nt-icon-fill` / `currentColor`).
- **Folder Titles & Sub-Directory Styling**:
  - First-level folder card headers (`.folder-card-title`) are text-only (no folder icon in the card header), keep the user's original casing (no `text-transform: uppercase`), and use the same font size (`1rem` / `14px`) as bookmark items.
  - Sub-directory headers (`.subfolder-summary`) keep the default arrow cursor (`cursor: default`, not `pointer`) on hover to visually distinguish them from clickable bookmark links.

---

## 5. Favicons & Zero Network Activity

- **Strict Zero-Network Policy**:
  - The extension **must not make any external network requests** (no third-party favicon services like Google S2, and no background/newtab `fetch` or `<img src="https://...">` network calls to websites).
- **Firefox Native Favicons**:
  - Use [src/background.js](./src/background.js) (`topSites.get({ includeFavicon: true })`, `tabs.query`, and `tabs.onUpdated`) to seed favicons from Firefox's local Places cache and open tabs on install/startup, capture Firefox's in-memory `tab.favIconUrl` (`data:` URI) when pages are visited, and persist them via serialized writes in `browser.storage.local` (`cachedFavicons`).
  - [src/newtab/newtab.js](./src/newtab/newtab.js) reads the cached favicons from `browser.storage.local` and listens to `browser.storage.onChanged` to update icons live as pages load.
- **Default Icon for Missing / Unvisited Favicons**:
  - When a bookmark has no cached favicon (or fails to render), display Firefox's default symbolic globe icon (`defaultFavicon.svg`) tinted with the active theme's icon color (`--nt-icon-fill`).

---

## 6. Commands

- `npm test` — Run unit tests (`node --test tests/*.test.js`).
- `npm run lint` — Validate extension manifest and source with `web-ext lint`.
- `npm run build` — Package the extension into `dist/bookmarks-folder-2-new-tab.xpi`.
