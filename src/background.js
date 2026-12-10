"use strict";

(function () {
  const STORAGE_KEY = "cachedFavicons";
  const TOP_SITES_LIMIT = 100;
  const MAX_CACHE_ENTRIES = 1000;
  const MAX_CACHE_BYTES = 3 * 1024 * 1024;
  const MAX_FAVICON_LENGTH = 256 * 1024;

  function getOrigin(url) {
    if (!url || typeof url !== "string") return null;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
      if (parsed.protocol === "moz-extension:" && parsed.host) {
        return `moz-extension://${parsed.host.toLowerCase()}`;
      }
    } catch (_) {
      // ignore
    }
    return null;
  }

  function getCanonicalHost(url) {
    if (!url || typeof url !== "string") return null;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.host.toLowerCase().replace(/^www\./, "");
      }
    } catch (_) {
      // ignore
    }
    return null;
  }

  function isCacheableFaviconUrl(faviconUrl) {
    if (!faviconUrl || typeof faviconUrl !== "string") return false;
    if (faviconUrl.length > MAX_FAVICON_LENGTH) return false;
    return /^data:image\//i.test(faviconUrl) || /^moz-extension:\/\/[^/\s]+\/.+/i.test(faviconUrl);
  }

  function extractFaviconEntries(items, urlKey, faviconKey) {
    if (!Array.isArray(items)) return [];
    const entries = [];
    for (const item of items) {
      if (!item) continue;
      const url = item[urlKey];
      const faviconUrl = item[faviconKey];
      const origin = getOrigin(url);
      const canonicalHost = getCanonicalHost(url);
      if (!origin || !isCacheableFaviconUrl(faviconUrl)) continue;
      entries.push({ url, origin, canonicalHost, faviconUrl });
    }
    return entries;
  }

  function estimateMapBytes(map) {
    let total = 0;
    for (const [key, value] of Object.entries(map)) {
      total += key.length + (typeof value === "string" ? value.length : 0);
    }
    return total;
  }

  function createFaviconStore(storageLocal, options = {}) {
    const maxEntries =
      typeof options.maxEntries === "number" && options.maxEntries > 0
        ? options.maxEntries
        : MAX_CACHE_ENTRIES;
    const maxBytes =
      typeof options.maxBytes === "number" && options.maxBytes > 0
        ? options.maxBytes
        : MAX_CACHE_BYTES;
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

          for (const [key, value] of Object.entries(map)) {
            if (!isCacheableFaviconUrl(value)) {
              delete map[key];
              updated = true;
            }
          }

          const touchKey = (key, value) => {
            if (!key) return;
            const prev = map[key];
            if (prev === value) return;
            if (prev !== undefined) {
              delete map[key];
            }
            map[key] = value;
            updated = true;
          };

          for (const entry of entries) {
            if (!entry || !entry.origin || !isCacheableFaviconUrl(entry.faviconUrl)) {
              continue;
            }
            touchKey(entry.origin, entry.faviconUrl);
            const canonicalHost = entry.canonicalHost || getCanonicalHost(entry.url || entry.origin);
            if (canonicalHost) {
              touchKey(`host:${canonicalHost}`, entry.faviconUrl);
            }
          }

          // Evict oldest keys first if cache exceeds entry or byte caps
          const keys = Object.keys(map);
          let totalBytes = estimateMapBytes(map);
          let evictIndex = 0;
          while (
            evictIndex < keys.length &&
            (keys.length - evictIndex > maxEntries || totalBytes > maxBytes)
          ) {
            const oldestKey = keys[evictIndex++];
            const val = map[oldestKey];
            totalBytes -= oldestKey.length + (typeof val === "string" ? val.length : 0);
            delete map[oldestKey];
            updated = true;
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

  const DEFAULT_DELAYED_CAPTURE_MS = 1500;

  function initBackground(extApi, options = {}) {
    if (!extApi || !extApi.storage || !extApi.storage.local) {
      return null;
    }

    const delayedCaptureMs =
      typeof options.delayedCaptureMs === "number" && options.delayedCaptureMs >= 0
        ? options.delayedCaptureMs
        : DEFAULT_DELAYED_CAPTURE_MS;
    const pendingTabChecks = new Map();

    const store = createFaviconStore(extApi.storage.local);
    const seedAll = () =>
      Promise.all([
        seedFaviconsFromTopSites(extApi, store),
        seedFaviconsFromOpenTabs(extApi, store)
      ]);

    function captureTabFavicon(tab, overrideFaviconUrl) {
      if (!tab) return false;
      const favIconUrl =
        isCacheableFaviconUrl(overrideFaviconUrl)
          ? overrideFaviconUrl
          : tab.favIconUrl;
      const entries = extractFaviconEntries(
        [{ url: tab.url, favIconUrl }],
        "url",
        "favIconUrl"
      );
      if (entries.length === 0) return false;
      store.enqueueSaveEntries(entries);
      return true;
    }

    function clearPendingTabCheck(tabId) {
      const existing = pendingTabChecks.get(tabId);
      if (existing !== undefined) {
        clearTimeout(existing);
        pendingTabChecks.delete(tabId);
      }
    }

    function scheduleDelayedTabCapture(tabId) {
      if (
        tabId === undefined ||
        tabId === null ||
        !extApi.tabs ||
        typeof extApi.tabs.get !== "function"
      ) {
        return;
      }
      clearPendingTabCheck(tabId);
      const timer = setTimeout(async () => {
        pendingTabChecks.delete(tabId);
        try {
          const freshTab = await extApi.tabs.get(tabId);
          const captured = captureTabFavicon(freshTab);
          if (!captured) {
            await seedFaviconsFromTopSites(extApi, store);
          }
        } catch (_) {
          // tab may have closed
        }
      }, delayedCaptureMs);
      pendingTabChecks.set(tabId, timer);
    }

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

    // Allow the New Tab page to trigger a local sync when opened
    if (extApi.runtime && extApi.runtime.onMessage && typeof extApi.runtime.onMessage.addListener === "function") {
      extApi.runtime.onMessage.addListener((message) => {
        if (message && message.type === "syncFavicons") {
          return seedAll().then(() => ({ ok: true }));
        }
        return undefined;
      });
    }

    // Capture favicons whenever any tab finishes loading or updates its favIconUrl
    if (extApi.tabs && extApi.tabs.onUpdated && typeof extApi.tabs.onUpdated.addListener === "function") {
      extApi.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
        if (changeInfo.favIconUrl || changeInfo.status === "complete") {
          const captured = captureTabFavicon(tab, changeInfo.favIconUrl);
          if (captured) {
            clearPendingTabCheck(tabId);
          } else if (changeInfo.status === "complete") {
            scheduleDelayedTabCapture(tabId);
          }
        }
      });
    }

    // Capture settled favicons when switching tabs
    if (extApi.tabs && extApi.tabs.onActivated && typeof extApi.tabs.onActivated.addListener === "function") {
      extApi.tabs.onActivated.addListener(async (activeInfo) => {
        if (!activeInfo || typeof extApi.tabs.get !== "function") return;
        try {
          const tab = await extApi.tabs.get(activeInfo.tabId);
          captureTabFavicon(tab);
        } catch (_) {
          // ignore closed tab
        }
      });
    }

    if (extApi.tabs && extApi.tabs.onRemoved && typeof extApi.tabs.onRemoved.addListener === "function") {
      extApi.tabs.onRemoved.addListener((tabId) => {
        clearPendingTabCheck(tabId);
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
      MAX_CACHE_ENTRIES,
      MAX_CACHE_BYTES,
      MAX_FAVICON_LENGTH,
      getOrigin,
      getCanonicalHost,
      isCacheableFaviconUrl,
      extractFaviconEntries,
      createFaviconStore,
      seedFaviconsFromTopSites,
      seedFaviconsFromOpenTabs,
      initBackground
    };
  }
})();
