"use strict";

(function () {
  const STORAGE_KEY = "cachedFavicons";
  const extApi =
    typeof browser !== "undefined"
      ? browser
      : typeof chrome !== "undefined"
        ? chrome
        : null;

  if (!extApi || !extApi.tabs || !extApi.storage || !extApi.storage.local) {
    return;
  }

  function getOrigin(url) {
    if (!url || typeof url !== "string") return null;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch (_) {
      // ignore
    }
    return null;
  }

  async function saveFaviconForTab(tab) {
    if (!tab || !tab.url || !tab.favIconUrl) return;
    const origin = getOrigin(tab.url);
    if (!origin) return;
    if (
      typeof tab.favIconUrl !== "string" ||
      tab.favIconUrl.startsWith("chrome://")
    ) {
      return;
    }

    try {
      const data = await extApi.storage.local.get(STORAGE_KEY);
      const map = (data && data[STORAGE_KEY]) || {};
      let updated = false;

      if (map[origin] !== tab.favIconUrl) {
        map[origin] = tab.favIconUrl;
        updated = true;
      }
      if (map[tab.url] !== tab.favIconUrl) {
        map[tab.url] = tab.favIconUrl;
        updated = true;
      }

      if (updated) {
        await extApi.storage.local.set({ [STORAGE_KEY]: map });
      }
    } catch (_) {
      // ignore storage errors
    }
  }

  // Capture favicons from all currently open tabs on startup
  if (typeof extApi.tabs.query === "function") {
    extApi.tabs
      .query({})
      .then((tabs) => {
        if (Array.isArray(tabs)) {
          for (const tab of tabs) {
            saveFaviconForTab(tab);
          }
        }
      })
      .catch(() => {});
  }

  // Capture favicons whenever any tab finishes loading or updates its favIconUrl
  if (extApi.tabs.onUpdated && typeof extApi.tabs.onUpdated.addListener === "function") {
    extApi.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
      if (changeInfo.favIconUrl || changeInfo.status === "complete") {
        saveFaviconForTab(tab);
      }
    });
  }
})();
