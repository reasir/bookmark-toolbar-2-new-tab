"use strict";

(function () {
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

  function parseColorToRgb(color) {
    const rgba = parseColorToRgba(color);
    return rgba ? [rgba[0], rgba[1], rgba[2]] : null;
  }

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

  function getRelativeLuminance(rgb) {
    if (!rgb) return null;
    const [r, g, b] = rgb.map((v) => {
      const c = Math.max(0, Math.min(255, v)) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function resolveThemeVariables(theme, prefersDark = false) {
    const colors = (theme && theme.colors) || {};
    const properties = (theme && theme.properties) || {};

    const bgColor = toCssColor(
      colors.frame || colors.frame_inactive || colors.ntp_background || colors.toolbar
    );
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

  function applyThemeToDocument(
    theme,
    doc = document,
    win = typeof window !== "undefined" ? window : null
  ) {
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

    if ((!vars["--nt-bg"] || !vars["--nt-card-bg"]) && hasGnomeThemeVars(readVar)) {
      const isDark = scheme === "dark";
      const winBg = readVar("--gnome-window-background").toLowerCase();
      const isOledBlack =
        isDark && (winBg === "#000000" || winBg === "#000" || winBg === "rgb(0, 0, 0)");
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

  async function initThemeSync(
    extApi,
    doc = document,
    win = typeof window !== "undefined" ? window : null
  ) {
    let lastTheme = null;

    const refresh = (theme) => {
      lastTheme = theme || null;
      applyThemeToDocument(lastTheme, doc, win);
    };

    if (extApi && extApi.theme && typeof extApi.theme.getCurrent === "function") {
      try {
        refresh(await extApi.theme.getCurrent());
      } catch (_) {
        refresh(null);
      }
    } else {
      refresh(null);
    }

    if (
      extApi &&
      extApi.theme &&
      extApi.theme.onUpdated &&
      typeof extApi.theme.onUpdated.addListener === "function"
    ) {
      extApi.theme.onUpdated.addListener((updateInfo) => {
        refresh((updateInfo && updateInfo.theme) || null);
      });
    }

    if (win && typeof win.matchMedia === "function") {
      const mql = win.matchMedia("(prefers-color-scheme: dark)");
      const onSchemeChange = () => applyThemeToDocument(lastTheme, doc, win);
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", onSchemeChange);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(onSchemeChange);
      }
    }
  }

  const exported = {
    GNOME_FOLDER_ICON_MASK,
    FIREFOX_FOLDER_ICON_MASK,
    parseColorToRgb,
    parseColorToRgba,
    compositeOverBackground,
    toCssColor,
    getRelativeLuminance,
    resolveThemeVariables,
    detectThemeRadii,
    applyThemeToDocument,
    initThemeSync
  };

  if (typeof globalThis !== "undefined") {
    globalThis.BookmarksTheme = exported;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})();
