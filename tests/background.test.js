"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  STORAGE_KEY,
  TOP_SITES_LIMIT,
  extractFaviconEntries,
  createFaviconStore,
  seedFaviconsFromTopSites,
  seedFaviconsFromOpenTabs,
  initBackground
} = require("../src/background.js");

function createMockStorage(initial = {}, { delayMs = 0 } = {}) {
  const state = Object.assign({}, initial);
  let setCalls = 0;

  return {
    state,
    get setCalls() {
      return setCalls;
    },
    async get(key) {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      return { [key]: state[key] };
    },
    async set(obj) {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      setCalls += 1;
      Object.assign(state, obj);
    }
  };
}

test("extractFaviconEntries filters invalid URLs, chrome:// icons, and non-data URLs", () => {
  const entries = extractFaviconEntries(
    [
      { url: "https://www.linux.org.ru/", favicon: "data:image/x-icon;base64,AAA" },
      { url: "http://local.test/b", favicon: "data:image/svg+xml;base64,BBB" },
      {
        url: "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c/validator/validator.html",
        favicon: "data:image/png;base64,EXTDATA"
      },
      {
        url: "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/page.html",
        favicon: "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/icons/icon.svg"
      },
      { url: "about:debugging", favicon: "data:image/png;base64,CCC" },
      { url: "https://chrome-icon.test", favicon: "chrome://branding/content/icon.png" },
      { url: "https://www.linux.org.ru/", favicon: "https://www.linux.org.ru/favicon.ico" },
      { url: "https://missing-icon.test", favicon: null },
      null
    ],
    "url",
    "favicon"
  );

  assert.deepEqual(entries, [
    {
      url: "https://www.linux.org.ru/",
      origin: "https://www.linux.org.ru",
      canonicalHost: "linux.org.ru",
      faviconUrl: "data:image/x-icon;base64,AAA"
    },
    {
      url: "http://local.test/b",
      origin: "http://local.test",
      canonicalHost: "local.test",
      faviconUrl: "data:image/svg+xml;base64,BBB"
    },
    {
      url: "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c/validator/validator.html",
      origin: "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c",
      canonicalHost: null,
      faviconUrl: "data:image/png;base64,EXTDATA"
    },
    {
      url: "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/page.html",
      origin: "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      canonicalHost: null,
      faviconUrl: "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/icons/icon.svg"
    }
  ]);
});

test("createFaviconStore serializes concurrent writes, indexes canonical hosts, and prunes non-data URLs", async () => {
  const storageLocal = createMockStorage(
    {
      [STORAGE_KEY]: {
        "https://stale.example": "https://stale.example/favicon.ico"
      }
    },
    { delayMs: 5 }
  );
  const store = createFaviconStore(storageLocal);

  await Promise.all([
    store.enqueueSaveEntries([
      {
        url: "https://one.example/page",
        origin: "https://one.example",
        canonicalHost: "one.example",
        faviconUrl: "data:image/png;base64,ONE"
      }
    ]),
    store.enqueueSaveEntries([
      {
        url: "https://www.two.example/page",
        origin: "https://www.two.example",
        canonicalHost: "two.example",
        faviconUrl: "data:image/png;base64,TWO"
      }
    ]),
    store.enqueueSaveEntries([
      {
        url: "https://three.example/page",
        origin: "https://three.example",
        canonicalHost: "three.example",
        faviconUrl: "data:image/png;base64,THREE"
      }
    ])
  ]);

  assert.deepEqual(storageLocal.state[STORAGE_KEY], {
    "https://one.example": "data:image/png;base64,ONE",
    "host:one.example": "data:image/png;base64,ONE",
    "https://www.two.example": "data:image/png;base64,TWO",
    "host:two.example": "data:image/png;base64,TWO",
    "https://three.example": "data:image/png;base64,THREE",
    "host:three.example": "data:image/png;base64,THREE"
  });
});

test("createFaviconStore evicts oldest entries when maxEntries or maxBytes is exceeded and skips oversized favicons", async () => {
  const storageLocal = createMockStorage();
  const store = createFaviconStore(storageLocal, { maxEntries: 4, maxBytes: 180 });

  const hugeFavicon = "data:image/png;base64," + "A".repeat(300 * 1024);
  await store.enqueueSaveEntries([
    {
      url: "https://huge.example/page",
      origin: "https://huge.example",
      canonicalHost: "huge.example",
      faviconUrl: hugeFavicon
    },
    {
      url: "https://first.example/page",
      origin: "https://first.example",
      canonicalHost: "first.example",
      faviconUrl: "data:image/png;base64,FIRST"
    },
    {
      url: "https://second.example/page",
      origin: "https://second.example",
      canonicalHost: "second.example",
      faviconUrl: "data:image/png;base64,SECOND"
    },
    {
      url: "https://third.example/page",
      origin: "https://third.example",
      canonicalHost: "third.example",
      faviconUrl: "data:image/png;base64,THIRD"
    }
  ]);

  const saved = storageLocal.state[STORAGE_KEY];
  assert.equal(saved["https://huge.example"], undefined);
  assert.equal(saved["https://first.example"], undefined);
  assert.equal(saved["host:first.example"], undefined);
  assert.ok(Object.keys(saved).length <= 4);
  assert.equal(saved["https://third.example"], "data:image/png;base64,THIRD");
  assert.equal(saved["host:third.example"], "data:image/png;base64,THIRD");
});

test("seedFaviconsFromTopSites queries Firefox topSites with includeFavicon and caches results", async () => {
  const storageLocal = createMockStorage();
  const store = createFaviconStore(storageLocal);
  let receivedOptions = null;

  const extApi = {
    topSites: {
      async get(options) {
        receivedOptions = options;
        return [
          { url: "https://mozilla.org/en-US/", favicon: "data:image/png;base64,MOZ" },
          { url: "https://github.com/reasir", favicon: "data:image/png;base64,GH" },
          { url: "https://no-icon.example/" }
        ];
      }
    }
  };

  await seedFaviconsFromTopSites(extApi, store);

  assert.deepEqual(receivedOptions, {
    includeFavicon: true,
    limit: TOP_SITES_LIMIT
  });
  assert.deepEqual(storageLocal.state[STORAGE_KEY], {
    "https://mozilla.org": "data:image/png;base64,MOZ",
    "host:mozilla.org": "data:image/png;base64,MOZ",
    "https://github.com": "data:image/png;base64,GH",
    "host:github.com": "data:image/png;base64,GH"
  });
});

test("seedFaviconsFromOpenTabs batches all open tabs into a single storage write", async () => {
  const storageLocal = createMockStorage();
  const store = createFaviconStore(storageLocal);

  const extApi = {
    tabs: {
      async query() {
        return [
          { url: "https://a.example/1", favIconUrl: "data:image/png;base64,A1" },
          { url: "https://b.example/2", favIconUrl: "data:image/png;base64,B2" },
          { url: "about:newtab", favIconUrl: "chrome://branding/icon.png" }
        ];
      }
    }
  };

  await seedFaviconsFromOpenTabs(extApi, store);

  assert.equal(storageLocal.setCalls, 1);
  assert.deepEqual(storageLocal.state[STORAGE_KEY], {
    "https://a.example": "data:image/png;base64,A1",
    "host:a.example": "data:image/png;base64,A1",
    "https://b.example": "data:image/png;base64,B2",
    "host:b.example": "data:image/png;base64,B2"
  });
});

test("createFaviconStore caches storage snapshot in memory and avoids redundant storage reads on subsequent writes", async () => {
  let getCalls = 0;
  const state = {};
  const storageLocal = {
    async get(key) {
      getCalls += 1;
      return { [key]: state[key] };
    },
    async set(obj) {
      Object.assign(state, obj);
    }
  };
  const store = createFaviconStore(storageLocal);

  await store.enqueueSaveEntries([
    {
      url: "https://a.example/",
      origin: "https://a.example",
      canonicalHost: "a.example",
      faviconUrl: "data:image/png;base64,AAA"
    }
  ]);
  await store.enqueueSaveEntries([
    {
      url: "https://b.example/",
      origin: "https://b.example",
      canonicalHost: "b.example",
      faviconUrl: "data:image/png;base64,BBB"
    }
  ]);

  assert.equal(getCalls, 1);
  assert.equal(state[STORAGE_KEY]["https://a.example"], "data:image/png;base64,AAA");
  assert.equal(state[STORAGE_KEY]["https://b.example"], "data:image/png;base64,BBB");
});

test("initBackground retries delayed favicon capture after complete and handles syncFavicons", async () => {
  const storageLocal = createMockStorage({}, { delayMs: 2 });
  let onUpdatedListener = null;
  let onInstalledListener = null;
  let onActivatedListener = null;
  let onMessageListener = null;
  let topSitesCalls = 0;

  const tabsById = {
    42: {
      id: 42,
      url: "https://www.linux.org.ru/",
      favIconUrl: "data:image/x-icon;base64,LOR"
    },
    77: {
      id: 77,
      url: "https://activated.example/",
      favIconUrl: "data:image/png;base64,ACT"
    }
  };

  const extApi = {
    storage: { local: storageLocal },
    topSites: {
      async get() {
        topSitesCalls += 1;
        return [
          { url: "https://top.example/", favicon: "data:image/png;base64,TOP" }
        ];
      }
    },
    tabs: {
      async query() {
        return [
          { url: "https://tab.example/home", favIconUrl: "data:image/png;base64,TAB" }
        ];
      },
      async get(tabId) {
        return tabsById[tabId];
      },
      onUpdated: {
        addListener(fn) {
          onUpdatedListener = fn;
        }
      },
      onActivated: {
        addListener(fn) {
          onActivatedListener = fn;
        }
      },
      onRemoved: {
        addListener() {}
      }
    },
    runtime: {
      onInstalled: {
        addListener(fn) {
          onInstalledListener = fn;
        }
      },
      onStartup: {
        addListener() {}
      },
      onMessage: {
        addListener(fn) {
          onMessageListener = fn;
        }
      }
    }
  };

  const controller = initBackground(extApi, { delayedCaptureMs: 10 });
  await controller.seedAll();

  assert.equal(storageLocal.state[STORAGE_KEY]["https://top.example"], "data:image/png;base64,TOP");
  assert.equal(storageLocal.state[STORAGE_KEY]["https://tab.example"], "data:image/png;base64,TAB");

  // Simulate status=complete arriving while favIconUrl is still an external https:// URL
  onUpdatedListener(
    42,
    { status: "complete" },
    { url: "https://www.linux.org.ru/", favIconUrl: "https://www.linux.org.ru/favicon.ico" }
  );

  // Wait for delayed tabs.get(42) retry to capture the settled data:image URI
  await new Promise((resolve) => setTimeout(resolve, 35));
  await controller.store.enqueueSaveEntries([]);
  assert.equal(
    storageLocal.state[STORAGE_KEY]["https://www.linux.org.ru"],
    "data:image/x-icon;base64,LOR"
  );
  assert.equal(
    storageLocal.state[STORAGE_KEY]["host:linux.org.ru"],
    "data:image/x-icon;base64,LOR"
  );

  // Tab activation captures favicon too
  await onActivatedListener({ tabId: 77 });
  await controller.store.enqueueSaveEntries([]);
  assert.equal(
    storageLocal.state[STORAGE_KEY]["https://activated.example"],
    "data:image/png;base64,ACT"
  );

  // syncFavicons message triggers seedAll
  const callsBeforeSync = topSitesCalls;
  await onMessageListener({ type: "syncFavicons" });
  assert.ok(topSitesCalls > callsBeforeSync);

  const callsBeforeInstall = topSitesCalls;
  onInstalledListener();
  await controller.store.enqueueSaveEntries([]);
  assert.ok(topSitesCalls > callsBeforeInstall);
});
