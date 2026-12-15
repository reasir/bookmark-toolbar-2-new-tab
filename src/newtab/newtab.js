"use strict";

(function () {
  // =========================================================================
  // Constants & Bundled Icon Assets
  // =========================================================================

  const TOOLBAR_FOLDER_ID = "toolbar_____";
  const STORAGE_FAVICONS_KEY = "cachedFavicons";
  const STORAGE_FOLDER_ID_KEY = "selectedFolderId";
  const STORAGE_REMEMBER_EXPANDED_KEY = "rememberExpandedFolders";
  const STORAGE_EXPANDED_FOLDERS_KEY = "expandedFolders";
  const DEFAULT_REMEMBER_EXPANDED = true;
  const MIN_COLUMN_WIDTH = 270;
  const COLUMN_GAP = 16;
  const BOOKMARK_EVENT_DEBOUNCE_MS = 50;

  // GNOME Adwaita `folder-symbolic` paths (used when `firefox-gnome-theme` is installed)
  const GNOME_FOLDER_ICON_PATHS = [
    "m 1 4 v 1 h 8 v -1 z m 0 0",
    "m 3 1 c -1.644531 0 -3 1.355469 -3 3 v 8 c 0 1.644531 1.355469 3 3 3 h 10 c 1.644531 0 3 -1.355469 3 -3 v -6 c 0 -1.644531 -1.355469 -3 -3 -3 h -3.585938 l -1.707031 -1.707031 c -0.1875 -0.1875 -0.441406 -0.292969 -0.707031 -0.292969 z m 0 2 h 3.585938 l 1.707031 1.707031 c 0.1875 0.1875 0.441406 0.292969 0.707031 0.292969 h 4 c 0.5625 0 1 0.4375 1 1 v 6 c 0 0.566406 -0.4375 1 -1 1 h -10 c -0.5625 0 -1 -0.433594 -1 -1 v -8 c 0 -0.5625 0.4375 -1 1 -1 z m 0 0"
  ];

  // Native Firefox Nova `folder.svg` path (used when no GNOME theme is installed)
  const FIREFOX_FOLDER_ICON_PATHS = [
    "M5.309 1c.78 0 1.523.331 2.044.91l.983 1.092a54 54 0 0 1 4.441.21l.746.073.258.04A2.76 2.76 0 0 1 16 6.024v5.949c0 1.4-1.049 2.59-2.454 2.737a53.6 53.6 0 0 1-11.068.003A2.76 2.76 0 0 1 0 11.974V3.75A2.75 2.75 0 0 1 2.75 1zM2.75 2.5c-.69 0-1.25.56-1.25 1.25v8.224c0 .639.49 1.181 1.133 1.248a52 52 0 0 0 10.758-.003 1.246 1.246 0 0 0 1.109-1.245v-5.95a1.26 1.26 0 0 0-1.133-1.247A52 52 0 0 0 8 4.5a.75.75 0 0 1-.558-.248L6.237 2.914A1.25 1.25 0 0 0 5.31 2.5z"
  ];

  function buildIconMaskUrl(paths) {
    return `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${paths
        .map((d) => `<path fill-rule="evenodd" clip-rule="evenodd" d="${d}"/>`)
        .join("")}</svg>`
    )}")`;
  }

  const GNOME_FOLDER_ICON_MASK = buildIconMaskUrl(GNOME_FOLDER_ICON_PATHS);
  const FIREFOX_FOLDER_ICON_MASK = buildIconMaskUrl(FIREFOX_FOLDER_ICON_PATHS);
  const CHEVRON_ICON_PATHS = [
    "m 7 13 c 0.265625 0 0.519531 -0.101562 0.707031 -0.292969 l 4 -4 c 0.390625 -0.390625 0.390625 -1.023437 0 -1.414062 l -4.003906 -4 c -0.390625 -0.386719 -1.023437 -0.386719 -1.414063 0 c -0.386718 0.394531 -0.386718 1.027343 0.003907 1.414062 l 3.292969 3.292969 l -3.292969 3.292969 c -0.390625 0.390625 -0.390625 1.027343 0 1.414062 c 0.1875 0.191407 0.441406 0.292969 0.707031 0.292969 z m 0 0"
  ];
  const DEFAULT_FAVICON_PATHS = [
    "M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zm5.9 5H11.5a11.7 11.7 0 0 0-1.15-3.47A6.53 6.53 0 0 1 13.9 5zM8 1.54c.64.86 1.5 2.13 1.94 3.46H6.06C6.5 3.67 7.36 2.4 8 1.54zM1.75 9.75a6.45 6.45 0 0 1 0-3.5h2.6a14.4 14.4 0 0 0-.1 1.75c0 .6.04 1.18.1 1.75h-2.6zm.35 1.25h2.4a11.7 11.7 0 0 0 1.15 3.47A6.53 6.53 0 0 1 2.1 11zm2.4-6H2.1a6.53 6.53 0 0 1 3.55-3.47A11.7 11.7 0 0 0 4.5 5zM8 14.46c-.64-.86-1.5-2.13-1.94-3.46h3.88c-.44 1.33-1.3 2.6-1.94 3.46zm2.22-4.71H5.78a12.9 12.9 0 0 1-.13-1.75c0-.6.05-1.19.13-1.75h4.44c.08.56.13 1.15.13 1.75 0 .6-.05 1.19-.13 1.75zm.13 4.72A11.7 11.7 0 0 0 11.5 11h2.4a6.53 6.53 0 0 1-3.55 3.47zm1.3-4.72c.06-.57.1-1.15.1-1.75s-.04-1.18-.1-1.75h2.6a6.45 6.45 0 0 1 0 3.5h-2.6z"
  ];

  // =========================================================================
  // Color & Theme Resolution
  // =========================================================================

  /**
   * Parse CSS color string (hex, rgb/rgba) into [r, g, b] (0-255) or null.
   */
  function parseColorToRgb(color) {
    const rgba = parseColorToRgba(color);
    return rgba ? [rgba[0], rgba[1], rgba[2]] : null;
  }

  /**
   * Parse CSS color string (hex, rgb/rgba) into [r, g, b, a] (0-255, a: 0-1) or null.
   */
  function parseColorToRgba(color) {
    if (!color) return null;
    if (Array.isArray(color) && color.length >= 3) {
      const a = color.length >= 4 && color[3] !== undefined ? Number(color[3]) : 1;
      return [Number(color[0]), Number(color[1]), Number(color[2]), a];
    }
    if (typeof color !== "string") return null;
    const str = color.trim().toLowerCase();

    if (str.startsWith("#")) {
      const hex = str.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
        return [
          parseInt(hex[0] + hex[0], 16),
          parseInt(hex[1] + hex[1], 16),
          parseInt(hex[2] + hex[2], 16),
          a
        ];
      }
      if (hex.length === 6 || hex.length === 8) {
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16),
          a
        ];
      }
    }

    const rgbMatch = str.match(
      /^rgba?\(\s*(\d+)\s*[\s,]\s*(\d+)\s*[\s,]\s*(\d+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)/
    );
    if (rgbMatch) {
      let a = 1;
      if (rgbMatch[4] !== undefined) {
        a = rgbMatch[4].endsWith("%")
          ? parseFloat(rgbMatch[4]) / 100
          : parseFloat(rgbMatch[4]);
      }
      return [
        Number(rgbMatch[1]),
        Number(rgbMatch[2]),
        Number(rgbMatch[3]),
        Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1
      ];
    }
    return null;
  }

  /**
   * Composite a potentially translucent foreground color over an opaque background color.
   */
  function compositeOverBackground(fgColor, bgColor) {
    if (!fgColor) return null;
    const fg = parseColorToRgba(fgColor);
    const bg = parseColorToRgb(bgColor);
    if (fg && bg && fg[3] < 1) {
      const a = fg[3];
      const r = Math.round(fg[0] * a + bg[0] * (1 - a));
      const g = Math.round(fg[1] * a + bg[1] * (1 - a));
      const b = Math.round(fg[2] * a + bg[2] * (1 - a));
      return `rgb(${r}, ${g}, ${b})`;
    }
    return fgColor;
  }

  /**
   * Format color value (string or [r,g,b] array) to valid CSS color string.
   */
  function toCssColor(color) {
    if (!color) return null;
    if (typeof color === "string") return color.trim();
    if (Array.isArray(color) && color.length >= 3) {
      if (color.length >= 4) {
        return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${color[3]})`;
      }
      return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    }
    return null;
  }

  /**
   * Calculate relative luminance (0.0 dark -> 1.0 light) from RGB array.
   */
  function getRelativeLuminance(rgb) {
    if (!rgb) return null;
    const [r, g, b] = rgb.map((v) => {
      const c = Math.max(0, Math.min(255, v)) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /**
   * Derive CSS variables and dark/light scheme from a Firefox `browser.theme` object.
   */
  function resolveThemeVariables(theme, prefersDark = false) {
    const colors = (theme && theme.colors) || {};
    const properties = (theme && theme.properties) || {};

    // Inactive tab background: in Firefox, inactive tabs have a transparent background
    // sitting on the tab bar / toolbox frame (`frame` / `frame_inactive`), falling back to `ntp_background` or `toolbar`.
    const bgColor = toCssColor(
      colors.frame || colors.frame_inactive || colors.ntp_background || colors.toolbar
    );
    // Active tab background: in Firefox, the selected tab uses `tab_selected`,
    // falling back to `toolbar`, `ntp_card_background`, or `popup`.
    const rawCardBgColor = toCssColor(
      colors.tab_selected || colors.toolbar || colors.ntp_card_background || colors.popup
    );
    const cardBgColor = compositeOverBackground(rawCardBgColor, bgColor);
    const textColor = toCssColor(
      colors.tab_text ||
        colors.toolbar_text ||
        colors.ntp_text ||
        colors.bookmark_text ||
        colors.tab_background_text ||
        colors.popup_text
    );
    const accentColor = toCssColor(
      colors.toolbar_field_border_focus ||
        colors.tab_line ||
        colors.icons_attention ||
        colors.popup_highlight
    );

    let scheme = null;
    if (
      properties.color_scheme === "dark" ||
      properties.content_color_scheme === "dark"
    ) {
      scheme = "dark";
    } else if (
      properties.color_scheme === "light" ||
      properties.content_color_scheme === "light"
    ) {
      scheme = "light";
    }

    if (!scheme) {
      const bgRgb = parseColorToRgb(bgColor);
      const textRgb = parseColorToRgb(textColor);
      if (bgRgb) {
        const lum = getRelativeLuminance(bgRgb);
        scheme = lum < 0.42 ? "dark" : "light";
      } else if (textRgb) {
        const lum = getRelativeLuminance(textRgb);
        scheme = lum > 0.55 ? "dark" : "light";
      } else {
        scheme = prefersDark ? "dark" : "light";
      }
    }

    const isDark = scheme === "dark";
    const vars = {};

    if (bgColor) {
      vars["--nt-bg"] = bgColor;
    }
    if (cardBgColor && cardBgColor !== bgColor) {
      vars["--nt-card-bg"] = cardBgColor;
    } else if (bgColor) {
      const bgRgb = parseColorToRgb(bgColor);
      if (bgRgb) {
        const delta = isDark ? 16 : -10;
        const r = Math.max(0, Math.min(255, bgRgb[0] + delta));
        const g = Math.max(0, Math.min(255, bgRgb[1] + delta));
        const b = Math.max(0, Math.min(255, bgRgb[2] + delta));
        vars["--nt-card-bg"] = `rgb(${r}, ${g}, ${b})`;
      }
    }

    const iconColor = toCssColor(
      colors.icons ||
        colors.toolbar_text ||
        colors.bookmark_text ||
        colors.ntp_text ||
        colors.tab_background_text
    );

    if (textColor) {
      vars["--nt-text"] = textColor;
      const textRgb = parseColorToRgb(textColor);
      if (textRgb) {
        vars["--nt-text-muted"] = `rgba(${textRgb[0]}, ${textRgb[1]}, ${textRgb[2]}, 0.68)`;
        vars["--nt-hover-bg"] = `rgba(${textRgb[0]}, ${textRgb[1]}, ${textRgb[2]}, ${isDark ? 0.1 : 0.07})`;
        vars["--nt-active-bg"] = `rgba(${textRgb[0]}, ${textRgb[1]}, ${textRgb[2]}, ${isDark ? 0.16 : 0.12})`;
        vars["--nt-separator"] = `rgba(${textRgb[0]}, ${textRgb[1]}, ${textRgb[2]}, 0.12)`;
        vars["--nt-scrollbar-thumb"] = `rgba(${textRgb[0]}, ${textRgb[1]}, ${textRgb[2]}, 0.28)`;
      }
    }

    if (iconColor) {
      vars["--nt-icon-fill"] = iconColor;
    }

    if (accentColor) {
      vars["--nt-accent"] = accentColor;
    }

    return { scheme, vars };
  }

  const MANAGED_THEME_PROPS = [
    "--nt-bg",
    "--nt-card-bg",
    "--nt-text",
    "--nt-text-muted",
    "--nt-icon-fill",
    "--nt-accent",
    "--nt-hover-bg",
    "--nt-active-bg",
    "--nt-separator",
    "--nt-scrollbar-thumb",
    "--nt-card-radius",
    "--nt-item-radius",
    "--nt-folder-icon-mask"
  ];

  const GNOME_DETECTION_VARS = [
    "--gnome-icon-folder-symbolic",
    "--gnome-card-radius",
    "--gnome-button-radius",
    "--gnome-window-background",
    "--gnome-card-background"
  ];

  function createCssVarReader(doc, win) {
    if (!doc || !doc.documentElement || !win || typeof win.getComputedStyle !== "function") {
      return () => "";
    }
    const style = win.getComputedStyle(doc.documentElement);
    if (!style || typeof style.getPropertyValue !== "function") {
      return () => "";
    }
    return (name) => {
      const val = style.getPropertyValue(name);
      return val ? val.trim() : "";
    };
  }

  function hasGnomeThemeVars(readVar) {
    return GNOME_DETECTION_VARS.some((name) => Boolean(readVar(name)));
  }

  /**
   * Auto-detect corner radius and folder icon from the active theme / browser UI:
   * 1. Custom theme CSS variables (`--gnome-card-radius`, `--card-border-radius`,
   *    `--border-radius-large`, `--border-radius-medium`, `--gnome-button-radius`,
   *    `--button-border-radius`, `--border-radius-xlarge`, `--border-radius-small`,
   *    `--gnome-icon-folder-symbolic`, `--gnome-window-background`) when exposed
   *    to the page via `userContent.css`.
   * 2. Clean Firefox Nova GUI defaults (`16px` card radius, `9999px` pill radius,
   *    and native Firefox `folder.svg` icon).
   */
  function detectThemeRadii(
    doc = document,
    win = typeof window !== "undefined" ? window : null,
    readVar = null
  ) {
    const result = {
      "--nt-card-radius": "16px",
      "--nt-item-radius": "9999px",
      "--nt-folder-icon-mask": FIREFOX_FOLDER_ICON_MASK
    };

    const getVar = readVar || createCssVarReader(doc, win);

    const explicitCardRadius =
      getVar("--gnome-card-radius") ||
      getVar("--card-border-radius") ||
      getVar("--border-radius-large") ||
      getVar("--border-radius-medium");

    const explicitItemRadius =
      getVar("--gnome-button-radius") ||
      getVar("--button-border-radius") ||
      getVar("--border-radius-xlarge") ||
      getVar("--border-radius-small");

    if (explicitCardRadius) {
      result["--nt-card-radius"] = explicitCardRadius;
    }
    if (explicitItemRadius) {
      result["--nt-item-radius"] = explicitItemRadius;
    }

    const explicitFolderIcon = getVar("--gnome-icon-folder-symbolic");
    if (explicitFolderIcon) {
      result["--nt-folder-icon-mask"] = explicitFolderIcon;
    } else if (hasGnomeThemeVars(getVar)) {
      result["--nt-folder-icon-mask"] = GNOME_FOLDER_ICON_MASK;
    }

    return result;
  }

  /**
   * Apply resolved theme variables to a document root element.
   */
  function applyThemeToDocument(theme, doc = document, win = typeof window !== "undefined" ? window : null) {
    if (!doc || !doc.documentElement) return;
    const root = doc.documentElement;
    const prefersDark = Boolean(
      win && win.matchMedia && win.matchMedia("(prefers-color-scheme: dark)").matches
    );

    for (const prop of MANAGED_THEME_PROPS) {
      root.style.removeProperty(prop);
    }

    const readVar = createCssVarReader(doc, win);
    const { scheme, vars } = resolveThemeVariables(theme, prefersDark);
    const detectedRadii = detectThemeRadii(doc, win, readVar);
    root.setAttribute("data-theme-scheme", scheme);

    // When `firefox-gnome-theme` is installed and no explicit browser.theme frame/tab
    // colors override it, set static GNOME tabbar (inactive tab) and active-tab colors.
    // Using static colors avoids referencing `--gnome-headerbar-background`, which
    // `firefox-gnome-theme`'s userContent.css overrides with `!important` on
    // `:root:-moz-window-inactive` whenever the window is dragged or unfocused.
    if ((!vars["--nt-bg"] || !vars["--nt-card-bg"]) && hasGnomeThemeVars(readVar)) {
      const isDark = scheme === "dark";
      const winBg = readVar("--gnome-window-background").toLowerCase();
      const isOledBlack = isDark && (winBg === "#000000" || winBg === "#000" || winBg === "rgb(0, 0, 0)");
      const gnomeTabbarBg = isDark ? (isOledBlack ? "#000000" : "#2e2e32") : "#ffffff";
      const gnomeActiveTabBg = isOledBlack
        ? "#191918"
        : `color-mix(in srgb, currentColor 10%, ${gnomeTabbarBg})`;
      if (!vars["--nt-bg"]) {
        vars["--nt-bg"] = gnomeTabbarBg;
      }
      if (!vars["--nt-card-bg"]) {
        vars["--nt-card-bg"] = gnomeActiveTabBg;
      }
    }

    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    for (const [key, value] of Object.entries(detectedRadii)) {
      root.style.setProperty(key, value);
    }
  }

  // =========================================================================
  // Local Favicon Cache Resolution
  // =========================================================================

  let cachedFaviconsMap = {};

  function isValidCachedFavicon(value) {
    return (
      typeof value === "string" &&
      (/^data:image\//i.test(value) || /^moz-extension:\/\/[^/\s]+\/.+/i.test(value))
    );
  }

  /**
   * Look up a locally cached Firefox favicon (from `browser.tabs` / `topSites` -> `storage.local`)
   * for a bookmark URL without making any network requests.
   */
  function getFaviconUrl(url, faviconMap = cachedFaviconsMap) {
    if (!url || typeof url !== "string" || !faviconMap) return null;
    if (isValidCachedFavicon(faviconMap[url])) return faviconMap[url];
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "moz-extension:" && parsed.host) {
        const extOrigin = `moz-extension://${parsed.host.toLowerCase()}`;
        const extCandidates = [parsed.href, extOrigin];
        for (const key of extCandidates) {
          if (isValidCachedFavicon(faviconMap[key])) {
            return faviconMap[key];
          }
        }
        return null;
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      const canonicalHost = parsed.host.toLowerCase().replace(/^www\./, "");
      const candidates = [
        parsed.href,
        parsed.origin,
        `host:${canonicalHost}`,
        `https://${canonicalHost}`,
        `https://www.${canonicalHost}`,
        `http://${canonicalHost}`,
        `http://www.${canonicalHost}`
      ];
      for (const key of candidates) {
        if (isValidCachedFavicon(faviconMap[key])) {
          return faviconMap[key];
        }
      }
    } catch (_) {
      // ignore invalid URL
    }
    return null;
  }

  // =========================================================================
  // Bookmark Tree Utilities & DOM Helpers
  // =========================================================================

  /**
   * Determine bookmark node type ("folder" | "bookmark" | "separator").
   */
  function getNodeType(node) {
    if (!node) return "unknown";
    if (node.type === "separator") return "separator";
    if (node.type === "folder" || (!node.url && Array.isArray(node.children))) {
      return "folder";
    }
    if (node.type === "bookmark" || typeof node.url === "string") {
      return "bookmark";
    }
    return "folder";
  }

  /**
   * Partition top-level Bookmarks Toolbar children into:
   * - rootItems: top-level direct bookmark links (and separators)
   * - firstLevelFolders: top-level folders
   */
  function partitionToolbarChildren(children) {
    const rootItems = [];
    const firstLevelFolders = [];

    if (!Array.isArray(children)) {
      return { rootItems, firstLevelFolders };
    }

    for (const child of children) {
      const type = getNodeType(child);
      if (type === "folder") {
        firstLevelFolders.push(child);
      } else if (type === "bookmark") {
        rootItems.push(child);
      }
    }

    return { rootItems, firstLevelFolders };
  }

  function createSvgElement(doc, viewBox, paths, className) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);

    const pathList = Array.isArray(paths) ? paths : [paths];
    for (const d of pathList) {
      const path = doc.createElementNS(svgNS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "currentColor");
      svg.appendChild(path);
    }
    return svg;
  }

  const svgTemplateCache = new WeakMap();

  function cloneSvgIcon(doc, key, viewBox, paths, className) {
    let docCache = svgTemplateCache.get(doc);
    if (!docCache) {
      docCache = new Map();
      svgTemplateCache.set(doc, docCache);
    }
    let template = docCache.get(key);
    if (!template) {
      template = createSvgElement(doc, viewBox, paths, className);
      docCache.set(key, template);
    }
    if (typeof template.cloneNode === "function") {
      return template.cloneNode(true);
    }
    return createSvgElement(doc, viewBox, paths, className);
  }

  function getSubfolderKey(folderNode) {
    if (!folderNode) return null;
    if (folderNode.id !== undefined && folderNode.id !== null) {
      return `id:${folderNode.id}`;
    }
    return `title:${(folderNode.title && folderNode.title.trim()) || "Untitled Folder"}`;
  }

  /**
   * Collect the keys of all currently expanded (<details open>) subfolders inside a container.
   */
  function getExpandedSubfolderKeys(container) {
    const expanded = new Set();
    if (!container) return expanded;

    const visit = (el) => {
      if (!el) return;
      if (el.tagName && el.tagName.toLowerCase() === "details") {
        const isOpen =
          Boolean(el.open) ||
          (typeof el.hasAttribute === "function" && el.hasAttribute("open")) ||
          (typeof el.getAttribute === "function" && el.getAttribute("open") !== undefined && el.getAttribute("open") !== null);
        if (isOpen) {
          const key =
            (typeof el.getAttribute === "function" && el.getAttribute("data-folder-id")) ||
            el.dataset?.folderId;
          if (key) expanded.add(key);
        }
      }
      const children = el.children || [];
      for (let i = 0; i < children.length; i++) {
        visit(children[i]);
      }
    };

    visit(container);
    return expanded;
  }

  /**
   * Capture current scroll position across window and scrolling elements.
   */
  function captureScrollPosition(container, doc = document) {
    const win =
      (doc && doc.defaultView) ||
      (typeof window !== "undefined" ? window : null);
    const scrollingEl =
      (doc && (doc.scrollingElement || doc.documentElement)) || null;
    const bodyEl = (doc && doc.body) || null;

    return {
      winX: win && typeof win.scrollX === "number" ? win.scrollX : 0,
      winY: win && typeof win.scrollY === "number" ? win.scrollY : 0,
      docTop: scrollingEl && typeof scrollingEl.scrollTop === "number" ? scrollingEl.scrollTop : 0,
      docLeft: scrollingEl && typeof scrollingEl.scrollLeft === "number" ? scrollingEl.scrollLeft : 0,
      bodyTop: bodyEl && typeof bodyEl.scrollTop === "number" ? bodyEl.scrollTop : 0,
      bodyLeft: bodyEl && typeof bodyEl.scrollLeft === "number" ? bodyEl.scrollLeft : 0,
      containerTop: container && typeof container.scrollTop === "number" ? container.scrollTop : 0,
      containerLeft: container && typeof container.scrollLeft === "number" ? container.scrollLeft : 0
    };
  }

  /**
   * Restore previously captured scroll position.
   */
  function restoreScrollPosition(scrollState, container, doc = document) {
    if (!scrollState) return;
    const win =
      (doc && doc.defaultView) ||
      (typeof window !== "undefined" ? window : null);
    const scrollingEl =
      (doc && (doc.scrollingElement || doc.documentElement)) || null;
    const bodyEl = (doc && doc.body) || null;

    if (scrollingEl) {
      if (typeof scrollingEl.scrollTop === "number") {
        scrollingEl.scrollTop = scrollState.docTop;
      }
      if (typeof scrollingEl.scrollLeft === "number") {
        scrollingEl.scrollLeft = scrollState.docLeft;
      }
    }
    if (bodyEl && bodyEl !== scrollingEl) {
      if (typeof bodyEl.scrollTop === "number") {
        bodyEl.scrollTop = scrollState.bodyTop;
      }
      if (typeof bodyEl.scrollLeft === "number") {
        bodyEl.scrollLeft = scrollState.bodyLeft;
      }
    }
    if (container) {
      if (typeof container.scrollTop === "number") {
        container.scrollTop = scrollState.containerTop;
      }
      if (typeof container.scrollLeft === "number") {
        container.scrollLeft = scrollState.containerLeft;
      }
    }
    if (win && typeof win.scrollTo === "function" && (scrollState.winX || scrollState.winY)) {
      try {
        win.scrollTo(scrollState.winX, scrollState.winY);
      } catch (_) {
        // ignore in headless test environments
      }
    }
  }

  function hasClass(el, className) {
    if (!el) return false;
    if (el.classList && typeof el.classList.contains === "function") {
      return el.classList.contains(className);
    }
    const attr =
      typeof el.getAttribute === "function" ? el.getAttribute("class") : null;
    if (typeof attr === "string") {
      return attr.split(/\s+/).includes(className);
    }
    const raw =
      typeof el.className === "string"
        ? el.className
        : el.className && typeof el.className.baseVal === "string"
          ? el.className.baseVal
          : "";
    return raw.split(/\s+/).includes(className);
  }

  function setDisplayHidden(el, hidden) {
    if (hidden) {
      if (el._displayHidden !== true) {
        el.style.setProperty("display", "none");
        el._displayHidden = true;
      }
    } else if (el._displayHidden !== false) {
      el.style.removeProperty("display");
      el._displayHidden = false;
    }
  }

  /**
   * Apply a locally cached Firefox favicon (`data:image/...` or `moz-extension://...`)
   * to a bookmark link with automatic fallback to the theme-colored default globe SVG.
   */
  function applyBookmarkFavicon(link, url, doc = document, faviconMap = cachedFaviconsMap) {
    if (!link) return;

    let img = link._faviconImg || null;
    let fallbackSvg = link._faviconFallback || null;
    let titleSpan = link._titleSpan || null;

    if (!fallbackSvg) {
      const children = link.children || [];
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (!img && hasClass(child, "bookmark-favicon")) img = child;
        else if (!fallbackSvg && hasClass(child, "bookmark-favicon-fallback")) fallbackSvg = child;
        else if (!titleSpan && hasClass(child, "bookmark-title")) titleSpan = child;
      }
    }

    if (!fallbackSvg) {
      fallbackSvg = cloneSvgIcon(
        doc,
        "default-favicon",
        "0 0 16 16",
        DEFAULT_FAVICON_PATHS,
        "bookmark-favicon-fallback"
      );
      if (titleSpan && typeof link.insertBefore === "function") {
        link.insertBefore(fallbackSvg, titleSpan);
      } else {
        link.appendChild(fallbackSvg);
      }
      link._faviconFallback = fallbackSvg;
    }

    const faviconUrl = getFaviconUrl(url, faviconMap);
    if (faviconUrl) {
      if (!img) {
        img = doc.createElement("img");
        img.className = "bookmark-favicon";
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", () => {
          img._faviconFailed = true;
          setDisplayHidden(img, true);
          setDisplayHidden(fallbackSvg, false);
        });
        if (typeof link.insertBefore === "function") {
          link.insertBefore(img, fallbackSvg);
        } else {
          const idx = link.children.indexOf(fallbackSvg);
          if (idx >= 0) {
            link.children.splice(idx, 0, img);
          } else {
            link.appendChild(img);
          }
        }
        link._faviconImg = img;
      }
      if (img.src !== faviconUrl) {
        img._faviconFailed = false;
        img.src = faviconUrl;
      }
      const failed = Boolean(img._faviconFailed);
      setDisplayHidden(img, failed);
      setDisplayHidden(fallbackSvg, !failed);
    } else {
      if (img) {
        setDisplayHidden(img, true);
      }
      setDisplayHidden(fallbackSvg, false);
    }
  }

  /**
   * Update favicons in-place for all rendered bookmark links inside `container`
   * without rebuilding the DOM, preserving expanded folders and scroll position.
   */
  function updateRenderedFavicons(container, doc = document, faviconMap = cachedFaviconsMap) {
    if (!container) return;
    const links = Array.isArray(container._renderedBookmarkLinks)
      ? container._renderedBookmarkLinks
      : null;

    if (links && links.length > 0) {
      for (let i = 0; i < links.length; i++) {
        const el = links[i];
        const bookmarkUrl =
          (typeof el.getAttribute === "function" && el.getAttribute("data-bookmark-url")) ||
          el.href;
        applyBookmarkFavicon(el, bookmarkUrl, doc, faviconMap);
      }
      return;
    }

    const visit = (el) => {
      if (!el) return;
      if (hasClass(el, "bookmark-link")) {
        const bookmarkUrl =
          (typeof el.getAttribute === "function" && el.getAttribute("data-bookmark-url")) ||
          el.href;
        applyBookmarkFavicon(el, bookmarkUrl, doc, faviconMap);
      }
      const children = el.children || [];
      for (let i = 0; i < children.length; i++) {
        visit(children[i]);
      }
    };
    visit(container);
  }

  // =========================================================================
  // Internal Bookmark URL Handling & Notifications
  // =========================================================================

  /**
   * Check whether a bookmark URL uses a non-web / internal scheme
   * (such as `moz-extension:`, `about:`, `file:`, `view-source:`, etc.)
   * where plain `<a href>` navigation from a New Tab extension page may be blocked by Firefox.
   */
  function isInternalBookmarkUrl(url) {
    if (!url || typeof url !== "string") return false;
    const trimmed = url.trim();
    if (!trimmed || trimmed.startsWith("#")) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol !== "http:" && parsed.protocol !== "https:";
    } catch (_) {
      return false;
    }
  }

  /**
   * Determine how a bookmark link should be opened based on mouse/keyboard modifiers.
   * Returns "new-tab", "new-window", or "current-tab".
   */
  function getLinkOpenMode(event) {
    if (!event) return "current-tab";
    if (event.button === 1 || event.ctrlKey || event.metaKey) {
      return "new-tab";
    }
    if (event.shiftKey) {
      return "new-window";
    }
    return "current-tab";
  }

  /**
   * Show a brief, unobtrusive toast notification at the bottom of the page.
   */
  function showToast(message, doc = document) {
    if (!doc || !doc.body || !message) return null;
    let toast =
      typeof doc.getElementById === "function"
        ? doc.getElementById("nt-toast")
        : null;
    if (!toast) {
      toast = doc.createElement("div");
      toast.id = "nt-toast";
      toast.className = "nt-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      doc.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.setAttribute("data-visible", "true");
    if (toast._hideTimer) {
      clearTimeout(toast._hideTimer);
    }
    toast._hideTimer = setTimeout(() => {
      toast.setAttribute("data-visible", "false");
      toast._hideTimer = null;
    }, 3200);
    return toast;
  }

  async function copyUrlToClipboard(url, doc = document) {
    try {
      const nav =
        (doc && doc.defaultView && doc.defaultView.navigator) ||
        (typeof navigator !== "undefined" ? navigator : null);
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
        await nav.clipboard.writeText(url);
        return true;
      }
    } catch (_) {
      // ignore clipboard errors
    }
    return false;
  }

  /**
   * Open an internal bookmark URL (e.g. `moz-extension://...`, `about:...`) via
   * Firefox WebExtension tabs/windows APIs. If Firefox blocks the URL as a privileged
   * internal page (such as `about:translations`, `about:config`, `about:addons`),
   * copy the URL to the clipboard and notify the user.
   */
  async function openInternalBookmarkUrl(url, mode, extApi, doc = document) {
    if (!url || !extApi) return { opened: false, copied: false };

    try {
      if (mode === "new-window" && extApi.windows && typeof extApi.windows.create === "function") {
        await extApi.windows.create({ url });
        return { opened: true, copied: false };
      }

      if (mode === "new-tab" && extApi.tabs && typeof extApi.tabs.create === "function") {
        await extApi.tabs.create({ url, active: false });
        return { opened: true, copied: false };
      }

      if (extApi.tabs && typeof extApi.tabs.update === "function") {
        await extApi.tabs.update({ url });
        return { opened: true, copied: false };
      }

      if (extApi.tabs && typeof extApi.tabs.create === "function") {
        await extApi.tabs.create({ url });
        return { opened: true, copied: false };
      }
    } catch (_) {
      // Firefox blocks extensions from navigating to privileged internal URLs (e.g. about:config, about:translations)
    }

    const copied = await copyUrlToClipboard(url, doc);
    if (copied) {
      showToast(
        `Firefox blocks extensions from opening "${url}". Link copied — paste it into the address bar.`,
        doc
      );
    } else {
      showToast(
        `Firefox blocks extensions from opening "${url}". Right-click to copy and paste it into the address bar.`,
        doc
      );
    }
    return { opened: false, copied };
  }

  /**
   * Attach delegated click and auxclick handlers to `container` so internal bookmark
   * links (`moz-extension://`, `about:`, etc.) are routed through `browser.tabs`.
   */
  function attachInternalLinkHandlers(container, extApi, doc = document) {
    if (!container || typeof container.addEventListener !== "function") return;
    if (container._internalLinkHandlersAttached) return;
    container._internalLinkHandlersAttached = true;

    const findBookmarkLink = (target) => {
      if (!target) return null;
      if (typeof target.closest === "function") {
        return target.closest("a.bookmark-link");
      }
      let el = target;
      while (el) {
        if (el.tagName && el.tagName.toLowerCase() === "a" && hasClass(el, "bookmark-link")) {
          return el;
        }
        el = el.parentElement || el.parentNode || null;
      }
      return null;
    };

    const handleEvent = (event) => {
      if (!event || event.defaultPrevented) return;
      if (event.type === "click" && event.button !== undefined && event.button !== 0) {
        return;
      }
      if (event.type === "auxclick" && event.button !== 1) {
        return;
      }
      const link = findBookmarkLink(event.target);
      if (!link) return;
      const url =
        (typeof link.getAttribute === "function" && link.getAttribute("data-bookmark-url")) ||
        link.href;
      if (!isInternalBookmarkUrl(url)) return;

      if (typeof event.preventDefault === "function") {
        event.preventDefault();
      }
      const mode = getLinkOpenMode(event);
      openInternalBookmarkUrl(url, mode, extApi, doc);
    };

    container.addEventListener("click", handleEvent);
    container.addEventListener("auxclick", handleEvent);
  }

  // =========================================================================
  // Bookmark DOM Rendering
  // =========================================================================

  function createBookmarkLinkElement(node, doc = document, renderedLinks = null) {
    const link = doc.createElement("a");
    link.className = "bookmark-link";
    link.href = node.url || "#";
    if (node.url) {
      link.setAttribute("data-bookmark-url", node.url);
    }
    const displayTitle = (node.title && node.title.trim()) || node.url || "Untitled";
    link.title = node.url ? `${displayTitle}\n${node.url}` : displayTitle;

    applyBookmarkFavicon(link, node.url, doc);

    const span = doc.createElement("span");
    span.className = "bookmark-title";
    span.textContent = displayTitle;
    link._titleSpan = span;

    link.appendChild(span);
    if (renderedLinks) {
      renderedLinks.push(link);
    }
    return link;
  }

  /**
   * Create a collapsible sub-folder element (collapsed by default unless present in expandedSet).
   */
  function createSubfolderElement(
    folderNode,
    doc = document,
    expandedSet = null,
    onToggle = null,
    renderedLinks = null
  ) {
    const details = doc.createElement("details");
    details.className = "subfolder-details";
    const folderKey = getSubfolderKey(folderNode);
    if (folderKey) {
      details.setAttribute("data-folder-id", folderKey);
    }
    // Collapsed by default unless previously expanded by the user
    if (folderKey && expandedSet && expandedSet.has(folderKey)) {
      details.open = true;
      details.setAttribute("open", "");
    }

    if (typeof onToggle === "function" && typeof details.addEventListener === "function") {
      details.addEventListener("toggle", () => {
        onToggle(folderKey, Boolean(details.open));
      });
    }

    const summary = doc.createElement("summary");
    summary.className = "subfolder-summary";

    const chevronSvg = cloneSvgIcon(
      doc,
      "subfolder-chevron",
      "0 0 16 16",
      CHEVRON_ICON_PATHS,
      "subfolder-chevron"
    );

    const toggle = doc.createElement("span");
    toggle.className = "subfolder-toggle";
    toggle.setAttribute("aria-hidden", "true");
    toggle.appendChild(chevronSvg);

    const folderIcon = doc.createElement("span");
    folderIcon.className = "subfolder-icon";
    folderIcon.setAttribute("aria-hidden", "true");

    const titleSpan = doc.createElement("span");
    titleSpan.className = "subfolder-title";
    titleSpan.textContent = (folderNode.title && folderNode.title.trim()) || "Untitled Folder";

    const children = Array.isArray(folderNode.children) ? folderNode.children : [];
    let nonSeparatorCount = 0;
    for (let i = 0; i < children.length; i++) {
      if (getNodeType(children[i]) !== "separator") {
        nonSeparatorCount += 1;
      }
    }

    const countSpan = doc.createElement("span");
    countSpan.className = "subfolder-count";
    countSpan.textContent = String(nonSeparatorCount);

    summary.appendChild(toggle);
    summary.appendChild(folderIcon);
    summary.appendChild(titleSpan);
    summary.appendChild(countSpan);

    details.appendChild(summary);
    details.appendChild(createFolderItemsList(children, doc, expandedSet, onToggle, renderedLinks));

    return details;
  }

  /**
   * Create a list of items inside a folder (links, separators, or nested subfolders).
   */
  function createFolderItemsList(
    children,
    doc = document,
    expandedSet = null,
    onToggle = null,
    renderedLinks = null
  ) {
    const ul = doc.createElement("ul");
    ul.className = "folder-items";

    if (!Array.isArray(children) || children.length === 0) {
      const emptyLi = doc.createElement("li");
      emptyLi.className = "empty-folder-msg";
      emptyLi.textContent = "Empty folder";
      ul.appendChild(emptyLi);
      return ul;
    }

    for (const child of children) {
      const type = getNodeType(child);
      if (type !== "bookmark" && type !== "folder" && type !== "separator") {
        continue;
      }

      const li = doc.createElement("li");
      li.className = "folder-item";

      if (type === "bookmark") {
        li.appendChild(createBookmarkLinkElement(child, doc, renderedLinks));
      } else if (type === "folder") {
        li.appendChild(createSubfolderElement(child, doc, expandedSet, onToggle, renderedLinks));
      } else {
        const hr = doc.createElement("hr");
        hr.className = "bookmark-separator";
        li.appendChild(hr);
      }
      ul.appendChild(li);
    }

    return ul;
  }

  /**
   * Create a first-level folder card (always expanded, rendered with a static title header).
   */
  function createFirstLevelFolderCard(
    folderNode,
    doc = document,
    expandedSet = null,
    onToggle = null,
    renderedLinks = null
  ) {
    const section = doc.createElement("section");
    section.className = "folder-card";

    const h2 = doc.createElement("h2");
    h2.className = "folder-card-title";

    const titleSpan = doc.createElement("span");
    titleSpan.className = "folder-card-title-text";
    const folderTitle = (folderNode.title && folderNode.title.trim()) || "Untitled Folder";
    titleSpan.textContent = folderTitle;
    h2.title = folderTitle;

    h2.appendChild(titleSpan);
    section.appendChild(h2);

    const children = Array.isArray(folderNode.children) ? folderNode.children : [];
    section.appendChild(createFolderItemsList(children, doc, expandedSet, onToggle, renderedLinks));

    return section;
  }

  // =========================================================================
  // Masonry Column Layout
  // =========================================================================

  /**
   * Calculate how many columns fit in a given container width.
   */
  function calculateColumnCount(containerWidth, totalCards) {
    if (!totalCards || totalCards <= 1) return 1;
    const width = Number(containerWidth) || 0;
    if (width <= 600) return 1;
    const maxCols = Math.max(
      1,
      Math.floor((width + COLUMN_GAP) / (MIN_COLUMN_WIDTH + COLUMN_GAP))
    );
    return Math.min(maxCols, totalCards);
  }

  /**
   * Estimate the visual height weight of a first-level folder node
   * (used as a fallback when DOM offsetHeight is 0 or unavailable).
   */
  function countVisibleFolderRows(children, expandedSet = null) {
    if (!Array.isArray(children) || children.length === 0) return 1;
    let rows = 0;
    for (const child of children) {
      rows += 1;
      if (getNodeType(child) === "folder") {
        const key = getSubfolderKey(child);
        if (key && expandedSet && expandedSet.has(key)) {
          rows += countVisibleFolderRows(child.children, expandedSet);
        }
      }
    }
    return Math.max(1, rows);
  }

  function estimateCardWeight(folderNode, expandedSet = null) {
    const children =
      folderNode && Array.isArray(folderNode.children) ? folderNode.children : [];
    // Header + padding ~ 56px, each visible row ~ 32px, empty message ~ 32px
    const rowCount = countVisibleFolderRows(children, expandedSet);
    return 56 + rowCount * 32;
  }

  /**
   * Distribute cards across `columnCount` columns, always placing the next card
   * into the currently shortest column so short folders are immediately followed
   * by the next folder without vertical gaps.
   */
  function layoutMasonryColumns(grid, cards, folderNodes, doc = document, expandedSet = null) {
    if (!grid || !Array.isArray(cards) || cards.length === 0) return;

    const measuredWidth =
      grid.clientWidth ||
      (grid.parentElement && grid.parentElement.clientWidth) ||
      (typeof window !== "undefined" ? window.innerWidth - 48 : 1200);

    const colCount = calculateColumnCount(measuredWidth, cards.length);

    // Measure existing rendered heights if cards are already in the DOM
    const cardHeights = new Array(cards.length);
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const h = card && typeof card.offsetHeight === "number" ? card.offsetHeight : 0;
      cardHeights[i] =
        h > 0 ? h : estimateCardWeight(folderNodes && folderNodes[i], expandedSet);
    }

    const columns = new Array(colCount);
    const colHeights = new Array(colCount);
    const colCards = new Array(colCount);
    for (let c = 0; c < colCount; c++) {
      const col = doc.createElement("div");
      col.className = "folders-column";
      columns[c] = col;
      colHeights[c] = 0;
      colCards[c] = [];
    }

    for (let i = 0; i < cards.length; i++) {
      let shortestColIndex = 0;
      for (let c = 1; c < colCount; c++) {
        if (colHeights[c] < colHeights[shortestColIndex]) {
          shortestColIndex = c;
        }
      }
      colCards[shortestColIndex].push(cards[i]);
      colHeights[shortestColIndex] += cardHeights[i] + COLUMN_GAP;
    }

    // Skip DOM rebuild if columns already hold the exact same cards in the exact same order
    const existingCols = grid.children || [];
    if (existingCols.length === colCount) {
      let unchanged = true;
      for (let c = 0; c < colCount && unchanged; c++) {
        const existingCards = existingCols[c].children || [];
        const targetCards = colCards[c];
        if (existingCards.length !== targetCards.length) {
          unchanged = false;
          break;
        }
        for (let j = 0; j < targetCards.length; j++) {
          if (existingCards[j] !== targetCards[j]) {
            unchanged = false;
            break;
          }
        }
      }
      if (unchanged) return;
    }

    const fragment =
      typeof doc.createDocumentFragment === "function" ? doc.createDocumentFragment() : null;
    for (let c = 0; c < colCount; c++) {
      const col = columns[c];
      const targetCards = colCards[c];
      for (let j = 0; j < targetCards.length; j++) {
        col.appendChild(targetCards[j]);
      }
      if (fragment) {
        fragment.appendChild(col);
      }
    }

    grid.textContent = "";
    if (fragment) {
      grid.appendChild(fragment);
    } else {
      for (let c = 0; c < colCount; c++) {
        grid.appendChild(columns[c]);
      }
    }
  }

  /**
   * Disconnect any active resize observers/listeners attached to `container`.
   */
  function cleanupResizeListeners(container) {
    if (!container) return;
    if (container._resizeObserver) {
      container._resizeObserver.disconnect();
      container._resizeObserver = null;
    }
    if (
      container._windowResizeHandler &&
      typeof window !== "undefined" &&
      typeof window.removeEventListener === "function"
    ) {
      window.removeEventListener("resize", container._windowResizeHandler);
      container._windowResizeHandler = null;
    }
  }

  /**
   * Render all Bookmarks Toolbar children into the root container.
   * Preserves expanded sub-directories and scroll position across re-renders.
   */
  function renderToolbarBookmarks(toolbarChildren, container, doc = document, options = null) {
    if (!container) return;
    cleanupResizeListeners(container);

    // Preserve expanded subfolder state and scroll position before clearing container
    const domExpanded = getExpandedSubfolderKeys(container);
    const expandedSet =
      container._expandedSubfolders instanceof Set
        ? container._expandedSubfolders
        : new Set();
    for (const key of domExpanded) {
      expandedSet.add(key);
    }
    container._expandedSubfolders = expandedSet;

    const scrollState = captureScrollPosition(container, doc);

    const onSubfolderToggle = (folderKey, isOpen) => {
      if (!folderKey) return;
      const hadKey = expandedSet.has(folderKey);
      if (isOpen) {
        expandedSet.add(folderKey);
      } else {
        expandedSet.delete(folderKey);
      }
      if (
        hadKey !== isOpen &&
        options &&
        typeof options.onExpandedChange === "function"
      ) {
        options.onExpandedChange(expandedSet);
      }
    };

    const renderedLinks = [];
    container._renderedBookmarkLinks = renderedLinks;
    container.textContent = "";

    const { rootItems, firstLevelFolders } = partitionToolbarChildren(toolbarChildren);

    if (rootItems.length === 0 && firstLevelFolders.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No bookmarks found in the selected folder.";
      container.appendChild(empty);
      restoreScrollPosition(scrollState, container, doc);
      return;
    }

    if (rootItems.length > 0) {
      const rootBar = doc.createElement("nav");
      rootBar.className = "root-links-bar";
      rootBar.setAttribute("aria-label", "Root Bookmark Links");
      for (const item of rootItems) {
        rootBar.appendChild(createBookmarkLinkElement(item, doc, renderedLinks));
      }
      container.appendChild(rootBar);
    }

    if (firstLevelFolders.length > 0) {
      const grid = doc.createElement("div");
      grid.className = "folders-grid";
      container.appendChild(grid);

      const cards = firstLevelFolders.map((folder) =>
        createFirstLevelFolderCard(folder, doc, expandedSet, onSubfolderToggle, renderedLinks)
      );

      // Initial pass using estimated heights, then refine with actual DOM heights if in browser
      layoutMasonryColumns(grid, cards, firstLevelFolders, doc, expandedSet);

      const hasDomMeasurement =
        cards[0] && typeof cards[0].offsetHeight === "number" && cards[0].offsetHeight > 0;
      if (hasDomMeasurement) {
        layoutMasonryColumns(grid, cards, firstLevelFolders, doc, expandedSet);
      }

      let lastColCount = calculateColumnCount(
        grid.clientWidth || (typeof window !== "undefined" ? window.innerWidth - 48 : 1200),
        cards.length
      );

      const handleResize = () => {
        const width =
          grid.clientWidth || (typeof window !== "undefined" ? window.innerWidth - 48 : 1200);
        const newColCount = calculateColumnCount(width, cards.length);
        if (newColCount !== lastColCount) {
          lastColCount = newColCount;
          const resizeScroll = captureScrollPosition(container, doc);
          layoutMasonryColumns(grid, cards, firstLevelFolders, doc, expandedSet);
          restoreScrollPosition(resizeScroll, container, doc);
        }
      };

      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(handleResize);
        ro.observe(grid);
        container._resizeObserver = ro;
      } else if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        container._windowResizeHandler = handleResize;
        window.addEventListener("resize", handleResize);
      }
    }

    restoreScrollPosition(scrollState, container, doc);
  }

  // =========================================================================
  // Bookmarks API & Initialization
  // =========================================================================

  /**
   * Fetch bookmark children for the given folder ID (defaulting to Bookmarks Toolbar)
   * from Firefox `browser.bookmarks` API. Falls back to `toolbar_____` if a custom
   * folder no longer exists.
   */
  async function fetchToolbarChildren(bookmarksApi, folderId = TOOLBAR_FOLDER_ID) {
    if (!bookmarksApi) return [];

    const targetId =
      typeof folderId === "string" && folderId.trim() ? folderId.trim() : TOOLBAR_FOLDER_ID;
    const idsToTry =
      targetId === TOOLBAR_FOLDER_ID ? [TOOLBAR_FOLDER_ID] : [targetId, TOOLBAR_FOLDER_ID];

    if (typeof bookmarksApi.getSubTree === "function") {
      for (const id of idsToTry) {
        try {
          const subTree = await bookmarksApi.getSubTree(id);
          if (Array.isArray(subTree) && subTree[0] && Array.isArray(subTree[0].children)) {
            return subTree[0].children;
          }
        } catch (_) {
          // Try fallback ID or getTree below
        }
      }
    }

    if (typeof bookmarksApi.getTree === "function") {
      const tree = await bookmarksApi.getTree();
      const findInTree = (matchFn) => {
        const queue = Array.isArray(tree) ? [...tree] : [];
        let head = 0;
        while (head < queue.length) {
          const node = queue[head++];
          if (!node) continue;
          if (matchFn(node)) {
            return Array.isArray(node.children) ? node.children : [];
          }
          if (Array.isArray(node.children)) {
            for (let i = 0; i < node.children.length; i++) {
              queue.push(node.children[i]);
            }
          }
        }
        return null;
      };

      if (targetId !== TOOLBAR_FOLDER_ID) {
        const customChildren = findInTree((node) => node.id === targetId);
        if (customChildren !== null) {
          return customChildren;
        }
      }

      const toolbarChildren = findInTree(
        (node) => node.id === TOOLBAR_FOLDER_ID || node.title === "Bookmarks Toolbar"
      );
      if (toolbarChildren !== null) {
        return toolbarChildren;
      }
    }

    return [];
  }

  /**
   * Read the user's selected bookmark folder ID from `browser.storage.local`,
   * falling back to `TOOLBAR_FOLDER_ID` (`toolbar_____`).
   */
  async function getSelectedFolderId(storageLocal) {
    if (!storageLocal || typeof storageLocal.get !== "function") {
      return TOOLBAR_FOLDER_ID;
    }
    try {
      const data = await storageLocal.get(STORAGE_FOLDER_ID_KEY);
      const id = data && data[STORAGE_FOLDER_ID_KEY];
      if (typeof id === "string" && id.trim()) {
        return id.trim();
      }
    } catch (_) {
      // fall back to default
    }
    return TOOLBAR_FOLDER_ID;
  }

  /**
   * Create a debounced, non-overlapping async scheduler for bookmark change events
   * so bulk updates (e.g. imports or Firefox Sync batches) coalesce into a single render.
   */
  function createDebouncedLoader(fn, delayMs = BOOKMARK_EVENT_DEBOUNCE_MS) {
    let timer = null;
    let running = false;
    let rerunRequested = false;

    const execute = async () => {
      if (running) {
        rerunRequested = true;
        return;
      }
      running = true;
      try {
        do {
          rerunRequested = false;
          await fn();
        } while (rerunRequested);
      } finally {
        running = false;
      }
    };

    const schedule = () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = null;
        execute();
      }, delayMs);
    };

    schedule.cancel = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      rerunRequested = false;
    };

    return schedule;
  }

  /**
   * Normalize a stored expanded-folders array into a Set of valid folder keys.
   */
  function normalizeExpandedFolders(value) {
    const result = new Set();
    if (!Array.isArray(value)) return result;
    for (let i = 0; i < value.length; i++) {
      if (typeof value[i] === "string" && value[i].trim()) {
        result.add(value[i]);
      }
    }
    return result;
  }

  function areSetsEqual(a, b) {
    if (a === b) return true;
    if (!a || !b || a.size !== b.size) return false;
    for (const item of a) {
      if (!b.has(item)) return false;
    }
    return true;
  }

  /**
   * Synchronize `<details>` elements inside `container` with `expandedSet` in-place.
   */
  function applyExpandedSubfolderKeys(container, expandedSet) {
    if (!container) return;
    const targetSet = expandedSet instanceof Set ? expandedSet : new Set();

    if (container._expandedSubfolders instanceof Set) {
      container._expandedSubfolders.clear();
      for (const key of targetSet) {
        container._expandedSubfolders.add(key);
      }
    } else {
      container._expandedSubfolders = new Set(targetSet);
    }

    const visit = (el) => {
      if (!el) return;
      if (el.tagName && el.tagName.toLowerCase() === "details") {
        const key =
          (typeof el.getAttribute === "function" && el.getAttribute("data-folder-id")) ||
          el.dataset?.folderId;
        if (key) {
          const shouldOpen = targetSet.has(key);
          const isOpen =
            Boolean(el.open) ||
            (typeof el.hasAttribute === "function" && el.hasAttribute("open")) ||
            (typeof el.getAttribute === "function" &&
              el.getAttribute("open") !== undefined &&
              el.getAttribute("open") !== null);
          if (isOpen !== shouldOpen) {
            el.open = shouldOpen;
            if (shouldOpen) {
              if (typeof el.setAttribute === "function") el.setAttribute("open", "");
            } else if (typeof el.removeAttribute === "function") {
              el.removeAttribute("open");
            }
          }
        }
      }
      const children = el.children || [];
      for (let i = 0; i < children.length; i++) {
        visit(children[i]);
      }
    };

    visit(container);
  }

  async function saveExpandedFolders(storageLocal, expandedSet) {
    if (!storageLocal || typeof storageLocal.set !== "function") return;
    const list = expandedSet instanceof Set ? Array.from(expandedSet) : [];
    try {
      await storageLocal.set({ [STORAGE_EXPANDED_FOLDERS_KEY]: list });
    } catch (_) {
      // ignore storage write errors
    }
  }

  /**
   * Initialize the New Tab page inside the browser environment.
   */
  async function initNewTab(
    extApiOverride,
    doc = typeof document !== "undefined" ? document : null,
    win = typeof window !== "undefined" ? window : null
  ) {
    if (!doc) return null;
    const container = doc.getElementById("bookmarks-root");
    if (!container) return null;

    const extApi =
      extApiOverride ||
      (typeof browser !== "undefined"
        ? browser
        : typeof chrome !== "undefined"
          ? chrome
          : null);

    const syncTheme = async () => {
      if (extApi && extApi.theme && typeof extApi.theme.getCurrent === "function") {
        try {
          const currentTheme = await extApi.theme.getCurrent();
          applyThemeToDocument(currentTheme, doc, win);
          return;
        } catch (_) {
          // fallback below
        }
      }
      applyThemeToDocument(null, doc, win);
    };

    let selectedFolderId = TOOLBAR_FOLDER_ID;
    let rememberExpanded = DEFAULT_REMEMBER_EXPANDED;
    let persistedExpandedSet = new Set();

    const loadStorageState = async () => {
      if (extApi && extApi.storage && extApi.storage.local) {
        try {
          const data = await extApi.storage.local.get([
            STORAGE_FAVICONS_KEY,
            STORAGE_FOLDER_ID_KEY,
            STORAGE_REMEMBER_EXPANDED_KEY,
            STORAGE_EXPANDED_FOLDERS_KEY
          ]);
          cachedFaviconsMap = (data && data[STORAGE_FAVICONS_KEY]) || {};
          const storedId = data && data[STORAGE_FOLDER_ID_KEY];
          selectedFolderId =
            typeof storedId === "string" && storedId.trim()
              ? storedId.trim()
              : TOOLBAR_FOLDER_ID;
          rememberExpanded =
            data && typeof data[STORAGE_REMEMBER_EXPANDED_KEY] === "boolean"
              ? data[STORAGE_REMEMBER_EXPANDED_KEY]
              : DEFAULT_REMEMBER_EXPANDED;
          persistedExpandedSet = normalizeExpandedFolders(
            data && data[STORAGE_EXPANDED_FOLDERS_KEY]
          );
        } catch (_) {
          cachedFaviconsMap = {};
          selectedFolderId = TOOLBAR_FOLDER_ID;
          rememberExpanded = DEFAULT_REMEMBER_EXPANDED;
          persistedExpandedSet = new Set();
        }
      }
    };

    const loadBookmarks = () =>
      extApi && extApi.bookmarks
        ? fetchToolbarChildren(extApi.bookmarks, selectedFolderId)
        : Promise.resolve([]);

    const renderOptions = {
      onExpandedChange(expandedSet) {
        if (!rememberExpanded) return;
        persistedExpandedSet = new Set(expandedSet);
        saveExpandedFolders(
          extApi && extApi.storage && extApi.storage.local,
          expandedSet
        );
      }
    };

    // Fetch theme and storage (favicons + selected folder + expanded state) first, then load bookmarks
    attachInternalLinkHandlers(container, extApi, doc);

    await Promise.all([syncTheme(), loadStorageState()]);
    container._expandedSubfolders = rememberExpanded
      ? new Set(persistedExpandedSet)
      : new Set();

    const initialChildren = await loadBookmarks();

    renderToolbarBookmarks(initialChildren, container, doc, renderOptions);

    const loadAndRenderBookmarks = async () => {
      const children = await loadBookmarks();
      renderToolbarBookmarks(children, container, doc, renderOptions);
    };
    const scheduleLoadAndRender = createDebouncedLoader(loadAndRenderBookmarks);

    // Subscribe to theme and OS color-scheme updates
    if (
      extApi &&
      extApi.theme &&
      extApi.theme.onUpdated &&
      typeof extApi.theme.onUpdated.addListener === "function"
    ) {
      extApi.theme.onUpdated.addListener((updateInfo) => {
        applyThemeToDocument(updateInfo && updateInfo.theme, doc, win);
      });
    }

    if (win && win.matchMedia) {
      const mediaQuery = win.matchMedia("(prefers-color-scheme: dark)");
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", syncTheme);
      }
    }

    // Ask the background event page to sync open tabs and Places topSites favicons
    if (extApi && extApi.runtime && typeof extApi.runtime.sendMessage === "function") {
      try {
        Promise.resolve(extApi.runtime.sendMessage({ type: "syncFavicons" })).catch(() => {});
      } catch (_) {
        // ignore messaging errors
      }
    }

    if (
      extApi &&
      extApi.storage &&
      extApi.storage.onChanged &&
      typeof extApi.storage.onChanged.addListener === "function"
    ) {
      extApi.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (changes[STORAGE_FAVICONS_KEY]) {
          cachedFaviconsMap = changes[STORAGE_FAVICONS_KEY].newValue || {};
          updateRenderedFavicons(container, doc, cachedFaviconsMap);
        }
        if (changes[STORAGE_FOLDER_ID_KEY]) {
          const nextId = changes[STORAGE_FOLDER_ID_KEY].newValue;
          selectedFolderId =
            typeof nextId === "string" && nextId.trim()
              ? nextId.trim()
              : TOOLBAR_FOLDER_ID;
          loadAndRenderBookmarks();
        }
        if (changes[STORAGE_REMEMBER_EXPANDED_KEY]) {
          const nextVal = changes[STORAGE_REMEMBER_EXPANDED_KEY].newValue;
          rememberExpanded =
            typeof nextVal === "boolean" ? nextVal : DEFAULT_REMEMBER_EXPANDED;
        }
        if (changes[STORAGE_EXPANDED_FOLDERS_KEY]) {
          persistedExpandedSet = normalizeExpandedFolders(
            changes[STORAGE_EXPANDED_FOLDERS_KEY].newValue
          );
          if (
            rememberExpanded &&
            !areSetsEqual(container._expandedSubfolders, persistedExpandedSet)
          ) {
            applyExpandedSubfolderKeys(container, persistedExpandedSet);
          }
        }
      });
    }

    if (extApi && extApi.bookmarks) {
      const events = ["onCreated", "onRemoved", "onChanged", "onMoved", "onChildrenReordered"];
      for (const eventName of events) {
        if (
          extApi.bookmarks[eventName] &&
          typeof extApi.bookmarks[eventName].addListener === "function"
        ) {
          extApi.bookmarks[eventName].addListener(() => {
            scheduleLoadAndRender();
          });
        }
      }
    }

    return { loadAndRenderBookmarks };
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        initNewTab();
      });
    } else {
      initNewTab();
    }
  }

  if (typeof window !== "undefined") {
    window.__NewTabBookmarks = {
      applyThemeToDocument,
      renderToolbarBookmarks,
      updateRenderedFavicons
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TOOLBAR_FOLDER_ID,
      STORAGE_FOLDER_ID_KEY,
      STORAGE_REMEMBER_EXPANDED_KEY,
      STORAGE_EXPANDED_FOLDERS_KEY,
      DEFAULT_REMEMBER_EXPANDED,
      GNOME_FOLDER_ICON_MASK,
      FIREFOX_FOLDER_ICON_MASK,
      parseColorToRgb,
      toCssColor,
      getRelativeLuminance,
      resolveThemeVariables,
      detectThemeRadii,
      applyThemeToDocument,
      getFaviconUrl,
      getNodeType,
      partitionToolbarChildren,
      calculateColumnCount,
      layoutMasonryColumns,
      renderToolbarBookmarks,
      updateRenderedFavicons,
      fetchToolbarChildren,
      getSelectedFolderId,
      normalizeExpandedFolders,
      applyExpandedSubfolderKeys,
      saveExpandedFolders,
      initNewTab,
      createDebouncedLoader,
      isInternalBookmarkUrl,
      getLinkOpenMode,
      openInternalBookmarkUrl,
      attachInternalLinkHandlers
    };
  }
})();
