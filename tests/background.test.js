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

test("extractFaviconEntries filters invalid URLs and chrome:// icons", () => {
  const entries = extractFaviconEntries(
    [
      { url: "https://example.com/a", favicon: "data:image/png;base64,AAA" },
      { url: "http://local.test/b", favicon: "data:image/svg+xml;base64,BBB" },
      { url: "about:debugging", favicon: "data:image/png;base64,CCC" },
      { url: "https://chrome-icon.test", favicon: "chrome://branding/content/icon.png" },
      { url: "https://missing-icon.test", favicon: null },
      null
    ],
    "url",
    "favicon"
  );

  assert.deepEqual(entries, [
    {
      url: "https://example.com/a",
      origin: "https://example.com",
      faviconUrl: "data:image/png;base64,AAA"
    },
    {
      url: "http://local.test/b",
      origin: "http://local.test",
      faviconUrl: "data:image/svg+xml;base64,BBB"
    }
  ]);
});

test("createFaviconStore serializes concurrent writes without losing entries", async () => {
  const storageLocal = createMockStorage({}, { delayMs: 5 });
  const store = createFaviconStore(storageLocal);

  await Promise.all([
    store.enqueueSaveEntries([
      {
        url: "https://one.example/page",
        origin: "https://one.example",
        faviconUrl: "data:image/png;base64,ONE"
      }
    ]),
    store.enqueueSaveEntries([
      {
        url: "https://two.example/page",
        origin: "https://two.example",
        faviconUrl: "data:image/png;base64,TWO"
      }
    ]),
    store.enqueueSaveEntries([
      {
        url: "https://three.example/page",
        origin: "https://three.example",
        faviconUrl: "data:image/png;base64,THREE"
      }
    ])
  ]);

  assert.deepEqual(storageLocal.state[STORAGE_KEY], {
    "https://one.example": "data:image/png;base64,ONE",
    "https://one.example/page": "data:image/png;base64,ONE",
    "https://two.example": "data:image/png;base64,TWO",
    "https://two.example/page": "data:image/png;base64,TWO",
    "https://three.example": "data:image/png;base64,THREE",
    "https://three.example/page": "data:image/png;base64,THREE"
  });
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
    "https://mozilla.org/en-US/": "data:image/png;base64,MOZ",
    "https://github.com": "data:image/png;base64,GH",
    "https://github.com/reasir": "data:image/png;base64,GH"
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
    "https://a.example/1": "data:image/png;base64,A1",
    "https://b.example": "data:image/png;base64,B2",
    "https://b.example/2": "data:image/png;base64,B2"
  });
});

test("initBackground seeds from both topSites and open tabs and wires listeners", async () => {
  const storageLocal = createMockStorage({}, { delayMs: 2 });
  let onUpdatedListener = null;
  let onInstalledListener = null;
  let topSitesCalls = 0;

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
      onUpdated: {
        addListener(fn) {
          onUpdatedListener = fn;
        }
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
      }
    }
  };

  const controller = initBackground(extApi);
  await controller.seedAll();

  assert.equal(storageLocal.state[STORAGE_KEY]["https://top.example"], "data:image/png;base64,TOP");
  assert.equal(storageLocal.state[STORAGE_KEY]["https://tab.example"], "data:image/png;base64,TAB");
  assert.equal(typeof onUpdatedListener, "function");
  assert.equal(typeof onInstalledListener, "function");

  onUpdatedListener(
    1,
    { favIconUrl: "data:image/png;base64,LIVE" },
    { url: "https://live.example/page", favIconUrl: "data:image/png;base64,LIVE" }
  );
  await controller.store.enqueueSaveEntries([]);
  assert.equal(storageLocal.state[STORAGE_KEY]["https://live.example"], "data:image/png;base64,LIVE");

  const callsBeforeInstall = topSitesCalls;
  onInstalledListener();
  await controller.store.enqueueSaveEntries([]);
  assert.ok(topSitesCalls > callsBeforeInstall);
});
