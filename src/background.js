"use strict";

(function () {
  const STORAGE_KEY = "cachedFavicons";
  const TOP_SITES_LIMIT = 100;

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

  function isCacheableFaviconUrl(faviconUrl) {
    if (!faviconUrl || typeof faviconUrl !== "string") return false;
    return !faviconUrl.startsWith("chrome://");
  }

  function extractFaviconEntries(items, urlKey, faviconKey) {
    if (!Array.isArray(items)) return [];
    const entries = [];
    for (const item of items) {
      if (!item) continue;
      const url = item[urlKey];
      const faviconUrl = item[faviconKey];
      const origin = getOrigin(url);
      if (!origin || !isCacheableFaviconUrl(faviconUrl)) continue;
      entries.push({ url, origin, faviconUrl });
    }
    return entries;
  }

  function createFaviconStore(storageLocal) {
    let writeQueue = Promise.resolve();

    function enqueueSaveEntries(entries) {
      if (!storageLocal || !Array.isArray(entries) || entries.length === 0) {
        return writeQueue;
      }

      const task = async () => {
        try {
          const data = await storageLocal.get(STORAGE_KEY);
          const map = Object.assign({}, (data && data[STORAGE_KEY]) || {});
          let updated = false;

          for (const entry of entries) {
            if (!entry || !entry.origin || !isCacheableFaviconUrl(entry.faviconUrl)) {
              continue;
            }
            if (map[entry.origin] !== entry.faviconUrl) {
              map[entry.origin] = entry.faviconUrl;
              updated = true;
            }
            if (entry.url && map[entry.url] !== entry.faviconUrl) {
              map[entry.url] = entry.faviconUrl;
              updated = true;
            }
          }

          if (updated) {
            await storageLocal.set({ [STORAGE_KEY]: map });
          }
        } catch (_) {
          // ignore storage errors
        }
      };

      writeQueue = writeQueue.then(task, task);
      return writeQueue;
    }

    return { enqueueSaveEntries };
  }

  async function seedFaviconsFromTopSites(extApi, store) {
    if (!extApi || !extApi.topSites || typeof extApi.topSites.get !== "function") {
      return;
    }
    try {
      const sites = await extApi.topSites.get({
        includeFavicon: true,
        limit: TOP_SITES_LIMIT
      });
      const entries = extractFaviconEntries(sites, "url", "favicon");
      await store.enqueueSaveEntries(entries);
    } catch (_) {
      // ignore topSites errors
    }
  }

  async function seedFaviconsFromOpenTabs(extApi, store) {
    if (!extApi || !extApi.tabs || typeof extApi.tabs.query !== "function") {
      return;
    }
    try {
      const tabs = await extApi.tabs.query({});
      const entries = extractFaviconEntries(tabs, "url", "favIconUrl");
      await store.enqueueSaveEntries(entries);
    } catch (_) {
      // ignore tabs query errors
    }
  }

  function initBackground(extApi) {
    if (!extApi || !extApi.storage || !extApi.storage.local) {
      return null;
    }

    const store = createFaviconStore(extApi.storage.local);
    const seedAll = () =>
      Promise.all([
        seedFaviconsFromTopSites(extApi, store),
        seedFaviconsFromOpenTabs(extApi, store)
      ]);

    // Seed favicons from Firefox's local topSites cache and currently open tabs on startup
    seedAll();

    // Re-seed on install/update and browser startup
    if (extApi.runtime && extApi.runtime.onInstalled && typeof extApi.runtime.onInstalled.addListener === "function") {
      extApi.runtime.onInstalled.addListener(() => {
        seedAll();
      });
    }
    if (extApi.runtime && extApi.runtime.onStartup && typeof extApi.runtime.onStartup.addListener === "function") {
      extApi.runtime.onStartup.addListener(() => {
        seedAll();
      });
    }

    // Capture favicons whenever any tab finishes loading or updates its favIconUrl
    if (extApi.tabs && extApi.tabs.onUpdated && typeof extApi.tabs.onUpdated.addListener === "function") {
      extApi.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
        if (changeInfo.favIconUrl || changeInfo.status === "complete") {
          const entries = extractFaviconEntries([tab], "url", "favIconUrl");
          store.enqueueSaveEntries(entries);
        }
      });
    }

    return {
      store,
      seedAll
    };
  }

  const runtimeApi =
    typeof browser !== "undefined"
      ? browser
      : typeof chrome !== "undefined"
        ? chrome
        : null;

  if (runtimeApi) {
    initBackground(runtimeApi);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      STORAGE_KEY,
      TOP_SITES_LIMIT,
      getOrigin,
      isCacheableFaviconUrl,
      extractFaviconEntries,
      createFaviconStore,
      seedFaviconsFromTopSites,
      seedFaviconsFromOpenTabs,
      initBackground
    };
  }
})();
