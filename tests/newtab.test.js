"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  TOOLBAR_FOLDER_ID,
  STORAGE_FOLDER_ID_KEY,
  STORAGE_REMEMBER_EXPANDED_KEY,
  STORAGE_EXPANDED_FOLDERS_KEY,
  GNOME_FOLDER_ICON_MASK,
  FIREFOX_FOLDER_ICON_MASK,
  parseColorToRgb,
  resolveThemeVariables,
  detectThemeRadii,
  applyThemeToDocument,
  getFaviconUrl,
  getNodeType,
  partitionToolbarChildren,
  fetchToolbarChildren,
  getSelectedFolderId,
  renderToolbarBookmarks,
  updateRenderedFavicons,
  initNewTab,
  createDebouncedLoader,
  isInternalBookmarkUrl,
  getLinkOpenMode,
  openInternalBookmarkUrl,
  attachInternalLinkHandlers
} = require("../src/newtab/newtab.js");

class FakeElement {
  constructor(tagName, isSvg = false) {
    this.tagName = tagName.toLowerCase();
    this._isSvg = isSvg;
    this.className = isSvg ? { baseVal: "", animVal: "" } : "";
    this.children = [];
    this.attributes = {};
    this.style = {
      props: {},
      setProperty(k, v) {
        this.props[k] = v;
      },
      removeProperty(k) {
        delete this.props[k];
      }
    };
    this._textContent = "";
    this.listeners = {};
  }

  set textContent(val) {
    this._textContent = String(val);
    if (val === "") {
      this.children = [];
    }
  }

  get textContent() {
    if (this.children.length === 0) return this._textContent;
    return this._textContent + this.children.map((c) => c.textContent).join("");
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "class") {
      if (this._isSvg) {
        this.className = { baseVal: String(value), animVal: String(value) };
      } else {
        this.className = String(value);
      }
    }
  }

  getAttribute(name) {
    return this.attributes[name];
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  insertBefore(newNode, refNode) {
    const idx = this.children.indexOf(refNode);
    if (idx >= 0) {
      this.children.splice(idx, 0, newNode);
    } else {
      this.children.push(newNode);
    }
    return newNode;
  }

  addEventListener(event, fn) {
    this.listeners[event] = fn;
  }

  querySelectorAll(predicate) {
    const results = [];
    const visit = (el) => {
      if (predicate(el)) results.push(el);
      for (const c of el.children || []) visit(c);
    };
    for (const c of this.children) visit(c);
    return results;
  }
}

function createFakeDocument() {
  return {
    documentElement: new FakeElement("html"),
    createElement(tag) {
      return new FakeElement(tag, false);
    },
    createElementNS(_ns, tag) {
      return new FakeElement(tag, true);
    }
  };
}

test("parseColorToRgb parses hex and rgb strings", () => {
  assert.deepEqual(parseColorToRgb("#1c1b22"), [28, 27, 34]);
  assert.deepEqual(parseColorToRgb("#fff"), [255, 255, 255]);
  assert.deepEqual(parseColorToRgb("rgb(10, 20, 30)"), [10, 20, 30]);
  assert.deepEqual(parseColorToRgb([5, 15, 25]), [5, 15, 25]);
  assert.equal(parseColorToRgb(null), null);
});

test("resolveThemeVariables detects dark/light scheme and maps Firefox theme colors (inactive tab -> page bg, active tab -> card bg)", () => {
  // 1. Theme with explicit frame (inactive tab bg) and tab_selected (active tab bg)
  const darkThemeWithTabs = {
    colors: {
      frame: "#18181b",
      tab_selected: "#2e2e34",
      tab_text: "#fbfbfe",
      ntp_background: "#000000",
      toolbar: "#222226",
      toolbar_field_border_focus: "#00ddff"
    }
  };
  const resolvedTabs = resolveThemeVariables(darkThemeWithTabs, false);
  assert.equal(resolvedTabs.scheme, "dark");
  assert.equal(resolvedTabs.vars["--nt-bg"], "#18181b");
  assert.equal(resolvedTabs.vars["--nt-card-bg"], "#2e2e34");
  assert.equal(resolvedTabs.vars["--nt-text"], "#fbfbfe");
  assert.equal(resolvedTabs.vars["--nt-accent"], "#00ddff");

  // 2. Theme where active tab falls back to toolbar and inactive tab falls back to ntp_background
  const darkTheme = {
    colors: {
      ntp_background: "#1c1b22",
      ntp_text: "#fbfbfe",
      toolbar: "#2b2a33",
      toolbar_field_border_focus: "#00ddff"
    }
  };
  const resolvedDark = resolveThemeVariables(darkTheme, false);
  assert.equal(resolvedDark.scheme, "dark");
  assert.equal(resolvedDark.vars["--nt-bg"], "#1c1b22");
  assert.equal(resolvedDark.vars["--nt-card-bg"], "#2b2a33");
  assert.equal(resolvedDark.vars["--nt-text"], "#fbfbfe");
  assert.equal(resolvedDark.vars["--nt-accent"], "#00ddff");

  // 3. Light theme with frame and translucent toolbar (composited over frame)
  const lightTheme = {
    colors: {
      frame: "#f0f0f4",
      toolbar: "rgba(255, 255, 255, 0.5)",
      toolbar_text: "#15141a"
    }
  };
  const resolvedLight = resolveThemeVariables(lightTheme, true);
  assert.equal(resolvedLight.scheme, "light");
  assert.equal(resolvedLight.vars["--nt-bg"], "#f0f0f4");
  assert.equal(resolvedLight.vars["--nt-card-bg"], "rgb(248, 248, 250)");
  assert.equal(resolvedLight.vars["--nt-text"], "#15141a");
});

test("detectThemeRadii auto-detects custom GNOME theme radii/icons or uses Firefox Nova GUI defaults", () => {
  const doc = createFakeDocument();

  const makeMockWin = (varsMap) => ({
    getComputedStyle() {
      return {
        getPropertyValue(prop) {
          return varsMap[prop] || "";
        }
      };
    }
  });

  // 1. Custom GNOME theme variables present -> GNOME radii and GNOME folder-symbolic mask
  const gnomeRadii = detectThemeRadii(
    doc,
    makeMockWin({
      "--gnome-card-radius": "12px",
      "--gnome-button-radius": "9px"
    })
  );
  assert.equal(gnomeRadii["--nt-card-radius"], "12px");
  assert.equal(gnomeRadii["--nt-item-radius"], "9px");
  assert.equal(gnomeRadii["--nt-folder-icon-mask"], GNOME_FOLDER_ICON_MASK);

  // 2. Clean Firefox (Nova GUI locked on by default, no custom userContent.css vars) -> Nova radii & native Firefox folder.svg mask
  const novaRadii = detectThemeRadii(doc, makeMockWin({}));
  assert.equal(novaRadii["--nt-card-radius"], "16px");
  assert.equal(novaRadii["--nt-item-radius"], "9999px");
  assert.equal(novaRadii["--nt-folder-icon-mask"], FIREFOX_FOLDER_ICON_MASK);
  assert.notEqual(GNOME_FOLDER_ICON_MASK, FIREFOX_FOLDER_ICON_MASK);

  // 3. applyThemeToDocument sets static GNOME tabbar & active-tab colors (unaffected by :-moz-window-inactive)
  const gnomeLightWin = {
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({
      getPropertyValue(prop) {
        if (prop === "--gnome-window-background") return "#fafafb";
        if (prop === "--gnome-card-radius") return "12px";
        return "";
      }
    })
  };
  applyThemeToDocument(null, doc, gnomeLightWin);
  assert.equal(doc.documentElement.style.props["--nt-bg"], "#ffffff");
  assert.equal(
    doc.documentElement.style.props["--nt-card-bg"],
    "color-mix(in srgb, currentColor 10%, #ffffff)"
  );

  const gnomeDarkWin = {
    matchMedia: () => ({ matches: true }),
    getComputedStyle: () => ({
      getPropertyValue(prop) {
        if (prop === "--gnome-window-background") return "#222226";
        if (prop === "--gnome-card-radius") return "12px";
        return "";
      }
    })
  };
  applyThemeToDocument(null, doc, gnomeDarkWin);
  assert.equal(doc.documentElement.style.props["--nt-bg"], "#2e2e32");
  assert.equal(
    doc.documentElement.style.props["--nt-card-bg"],
    "color-mix(in srgb, currentColor 10%, #2e2e32)"
  );
});

test("getFaviconUrl resolves cached Firefox favicons by exact URL, origin, or canonical host without network requests", () => {
  const mockCache = {
    "https://developer.mozilla.org": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "https://github.com/specific": "data:image/svg+xml;utf8,<svg/>",
    "https://www.linux.org.ru": "data:image/x-icon;base64,LOR",
    "host:linux.org.ru": "data:image/x-icon;base64,LOR",
    "https://external.example": "https://external.example/favicon.ico"
  };

  assert.equal(
    getFaviconUrl("https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons", mockCache),
    mockCache["https://developer.mozilla.org"]
  );
  assert.equal(
    getFaviconUrl("https://github.com/specific", mockCache),
    mockCache["https://github.com/specific"]
  );
  assert.equal(
    getFaviconUrl("https://www.linux.org.ru", mockCache),
    mockCache["https://www.linux.org.ru"]
  );
  assert.equal(
    getFaviconUrl("https://www.linux.org.ru/", mockCache),
    mockCache["https://www.linux.org.ru"]
  );
  assert.equal(
    getFaviconUrl("https://linux.org.ru", mockCache),
    mockCache["host:linux.org.ru"]
  );
  assert.equal(
    getFaviconUrl("http://www.linux.org.ru/news/", mockCache),
    mockCache["host:linux.org.ru"]
  );
  // Reject non-data: URLs to uphold the zero-network policy
  assert.equal(getFaviconUrl("https://external.example", mockCache), null);
  assert.equal(getFaviconUrl("https://unvisited.example.com", mockCache), null);
  assert.equal(getFaviconUrl("about:config", mockCache), null);

  // Support moz-extension:// favicons cached by extension origin (data: or moz-extension: icon URLs)
  const extCache = {
    "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c": "data:image/png;base64,EXT_ICON",
    "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee":
      "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/icons/icon.svg"
  };
  assert.equal(
    getFaviconUrl(
      "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c/validator/validator.html",
      extCache
    ),
    "data:image/png;base64,EXT_ICON"
  );
  assert.equal(
    getFaviconUrl("moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/page.html", extCache),
    "moz-extension://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/icons/icon.svg"
  );
});

test("partitionToolbarChildren separates root bookmark links and first-level folders", () => {
  const sample = [
    { id: "1", type: "bookmark", title: "MDN", url: "https://developer.mozilla.org" },
    { id: "2", type: "separator" },
    {
      id: "3",
      type: "folder",
      title: "Work",
      children: [{ id: "4", type: "bookmark", title: "GitHub", url: "https://github.com" }]
    }
  ];

  const { rootItems, firstLevelFolders } = partitionToolbarChildren(sample);
  assert.equal(rootItems.length, 1);
  assert.equal(rootItems[0].title, "MDN");
  assert.equal(firstLevelFolders.length, 1);
  assert.equal(firstLevelFolders[0].title, "Work");
  assert.equal(getNodeType(sample[1]), "separator");
});

test("renderToolbarBookmarks renders first-level folders expanded as titles and sub-directories collapsed by default", () => {
  const doc = createFakeDocument();
  const container = doc.createElement("div");

  const toolbarData = [
    { id: "b1", type: "bookmark", title: "Direct Link", url: "https://example.com" },
    {
      id: "f1",
      type: "folder",
      title: "First Level Folder",
      children: [
        { id: "b2", type: "bookmark", title: "Inside Folder", url: "https://mozilla.org" },
        {
          id: "sub1",
          type: "folder",
          title: "Nested Subfolder",
          children: [
            { id: "b3", type: "bookmark", title: "Deep Link", url: "https://rust-lang.org" }
          ]
        }
      ]
    }
  ];

  renderToolbarBookmarks(toolbarData, container, doc);

  const rootBars = container.querySelectorAll((el) => el.className === "root-links-bar");
  assert.equal(rootBars.length, 1);

  const folderCards = container.querySelectorAll((el) => el.className === "folder-card");
  assert.equal(folderCards.length, 1);

  // First-level folder has an h2 static title (not wrapped in <details>)
  assert.equal(folderCards[0].tagName, "section");
  const cardTitle = folderCards[0].children[0];
  assert.equal(cardTitle.tagName, "h2");
  assert.equal(cardTitle.className, "folder-card-title");
  assert.equal(cardTitle.textContent, "First Level Folder");

  // Sub-directory is rendered as <details> and is collapsed by default (no open attribute/property)
  const detailsEls = folderCards[0].querySelectorAll((el) => el.tagName === "details");
  assert.equal(detailsEls.length, 1);
  assert.equal(detailsEls[0].open, undefined);
  assert.equal(detailsEls[0].getAttribute("open"), undefined);

  const summaries = detailsEls[0].querySelectorAll((el) => el.tagName === "summary");
  assert.equal(summaries.length, 1);
  assert.ok(summaries[0].textContent.includes("Nested Subfolder"));
  const toggleEls = summaries[0].querySelectorAll((el) => el.className === "subfolder-toggle");
  assert.equal(toggleEls.length, 1);
  assert.equal(toggleEls[0].children[0].getAttribute("class"), "subfolder-chevron");
});

test("fetchToolbarChildren queries selected folder and falls back to toolbar_____ when missing", async () => {
  const requestedIds = [];
  const mockApi = {
    async getSubTree(id) {
      requestedIds.push(id);
      if (id === "custom_folder_1") {
        return [
          {
            id: "custom_folder_1",
            children: [{ id: "c1", title: "Custom Item", url: "https://custom.example" }]
          }
        ];
      }
      if (id === "deleted_folder") {
        throw new Error("Bookmark not found");
      }
      return [
        {
          id: TOOLBAR_FOLDER_ID,
          children: [{ id: "1", title: "Toolbar Item", url: "https://example.org" }]
        }
      ];
    }
  };

  // Default queries toolbar_____
  const defaultChildren = await fetchToolbarChildren(mockApi);
  assert.equal(defaultChildren.length, 1);
  assert.equal(defaultChildren[0].title, "Toolbar Item");

  // Custom folder ID queries that folder
  const customChildren = await fetchToolbarChildren(mockApi, "custom_folder_1");
  assert.equal(customChildren.length, 1);
  assert.equal(customChildren[0].title, "Custom Item");

  // Deleted/missing custom folder falls back to toolbar_____
  const fallbackChildren = await fetchToolbarChildren(mockApi, "deleted_folder");
  assert.equal(fallbackChildren.length, 1);
  assert.equal(fallbackChildren[0].title, "Toolbar Item");
  assert.deepEqual(requestedIds, [
    "toolbar_____",
    "custom_folder_1",
    "deleted_folder",
    "toolbar_____"
  ]);

  // getSelectedFolderId returns stored folder ID or defaults to toolbar_____
  const storedCustom = await getSelectedFolderId({
    async get() {
      return { [STORAGE_FOLDER_ID_KEY]: "menu________" };
    }
  });
  assert.equal(storedCustom, "menu________");

  const storedDefault = await getSelectedFolderId({
    async get() {
      return {};
    }
  });
  assert.equal(storedDefault, TOOLBAR_FOLDER_ID);
});

test("renderToolbarBookmarks packs subsequent folders under shorter upper folders (masonry columns)", () => {
  const doc = createFakeDocument();
  const container = doc.createElement("div");

  // 2 columns layout (container width ~600-800 defaults to 1200 in headless, so let's test with 4 folders across columns)
  const toolbarData = [
    {
      id: "tall-col-0",
      type: "folder",
      title: "Tall Folder 1",
      children: Array.from({ length: 12 }, (_, i) => ({
        id: `t_${i}`,
        type: "bookmark",
        title: `Link ${i}`,
        url: `https://example.com/${i}`
      }))
    },
    {
      id: "short-col-1",
      type: "folder",
      title: "Short Folder 2",
      children: [
        { id: "s_1", type: "bookmark", title: "Short Link", url: "https://example.com/s1" }
      ]
    },
    {
      id: "tall-col-2",
      type: "folder",
      title: "Tall Folder 3",
      children: Array.from({ length: 10 }, (_, i) => ({
        id: `t3_${i}`,
        type: "bookmark",
        title: `Link ${i}`,
        url: `https://example.com/3/${i}`
      }))
    },
    {
      id: "tall-col-3",
      type: "folder",
      title: "Tall Folder 4",
      children: Array.from({ length: 10 }, (_, i) => ({
        id: `t4_${i}`,
        type: "bookmark",
        title: `Link ${i}`,
        url: `https://example.com/4/${i}`
      }))
    },
    {
      id: "next-folder-5",
      type: "folder",
      title: "Packed Under Short Folder 2",
      children: [
        { id: "n_1", type: "bookmark", title: "Next Link", url: "https://example.com/n1" }
      ]
    }
  ];

  renderToolbarBookmarks(toolbarData, container, doc);

  const columns = container.querySelectorAll((el) => el.className === "folders-column");
  assert.equal(columns.length, 4);

  // Column 1 had "Short Folder 2" (shortest of the first 4), so the 5th folder must be placed right after it in Column 1
  assert.equal(columns[1].children.length, 2);
  assert.equal(columns[1].children[0].children[0].textContent, "Short Folder 2");
  assert.equal(columns[1].children[1].children[0].textContent, "Packed Under Short Folder 2");
});

test("renderToolbarBookmarks preserves expanded sub-directories and scroll position on bookmark/directory changes", () => {
  const doc = createFakeDocument();
  doc.documentElement.scrollTop = 0;
  doc.documentElement.scrollLeft = 0;
  let lastWindowScroll = null;
  doc.defaultView = {
    scrollX: 0,
    scrollY: 0,
    scrollTo(x, y) {
      lastWindowScroll = [x, y];
      this.scrollX = x;
      this.scrollY = y;
    }
  };

  const container = doc.createElement("div");
  container.scrollTop = 0;
  container.scrollLeft = 0;

  const initialToolbarData = [
    {
      id: "f1",
      type: "folder",
      title: "Work",
      children: [
        {
          id: "sub-open",
          type: "folder",
          title: "Projects",
          children: [
            { id: "b1", type: "bookmark", title: "Repo", url: "https://github.com/example/repo" },
            {
              id: "sub-nested-open",
              type: "folder",
              title: "Deep Docs",
              children: [
                { id: "b2", type: "bookmark", title: "Spec", url: "https://example.com/spec" }
              ]
            }
          ]
        },
        {
          id: "sub-closed",
          type: "folder",
          title: "Archive",
          children: [
            { id: "b3", type: "bookmark", title: "Old", url: "https://example.com/old" }
          ]
        }
      ]
    }
  ];

  renderToolbarBookmarks(initialToolbarData, container, doc);

  // User expands "Projects" and nested "Deep Docs", leaves "Archive" collapsed, and scrolls down
  const allDetailsBefore = container.querySelectorAll((el) => el.tagName === "details");
  assert.equal(allDetailsBefore.length, 3);
  const projectsDetails = allDetailsBefore.find((d) => d.getAttribute("data-folder-id") === "id:sub-open");
  const deepDocsDetails = allDetailsBefore.find((d) => d.getAttribute("data-folder-id") === "id:sub-nested-open");
  const archiveDetails = allDetailsBefore.find((d) => d.getAttribute("data-folder-id") === "id:sub-closed");

  projectsDetails.open = true;
  if (projectsDetails.listeners.toggle) projectsDetails.listeners.toggle();
  deepDocsDetails.open = true;
  if (deepDocsDetails.listeners.toggle) deepDocsDetails.listeners.toggle();

  doc.documentElement.scrollTop = 340;
  doc.defaultView.scrollY = 340;
  container.scrollTop = 180;

  // Simulate a bookmark/directory change triggering a re-render
  const updatedToolbarData = [
    {
      id: "f1",
      type: "folder",
      title: "Work",
      children: [
        {
          id: "sub-open",
          type: "folder",
          title: "Projects (Renamed)",
          children: [
            { id: "b1", type: "bookmark", title: "Repo", url: "https://github.com/example/repo" },
            { id: "b-new", type: "bookmark", title: "New Task", url: "https://example.com/task" },
            {
              id: "sub-nested-open",
              type: "folder",
              title: "Deep Docs",
              children: [
                { id: "b2", type: "bookmark", title: "Spec", url: "https://example.com/spec" }
              ]
            }
          ]
        },
        {
          id: "sub-closed",
          type: "folder",
          title: "Archive",
          children: [
            { id: "b3", type: "bookmark", title: "Old", url: "https://example.com/old" }
          ]
        }
      ]
    }
  ];

  // Simulate browser resetting scrollTop when container is cleared during re-render
  const origSetText = Object.getOwnPropertyDescriptor(FakeElement.prototype, "textContent").set;
  Object.defineProperty(container, "textContent", {
    set(v) {
      origSetText.call(this, v);
      if (v === "") {
        doc.documentElement.scrollTop = 0;
        container.scrollTop = 0;
      }
    },
    get() {
      return this._textContent;
    }
  });

  renderToolbarBookmarks(updatedToolbarData, container, doc);

  const allDetailsAfter = container.querySelectorAll((el) => el.tagName === "details");
  assert.equal(allDetailsAfter.length, 3);
  const projectsAfter = allDetailsAfter.find((d) => d.getAttribute("data-folder-id") === "id:sub-open");
  const deepDocsAfter = allDetailsAfter.find((d) => d.getAttribute("data-folder-id") === "id:sub-nested-open");
  const archiveAfter = allDetailsAfter.find((d) => d.getAttribute("data-folder-id") === "id:sub-closed");

  assert.equal(projectsAfter.open, true);
  assert.equal(projectsAfter.getAttribute("open"), "");
  assert.equal(deepDocsAfter.open, true);
  assert.equal(deepDocsAfter.getAttribute("open"), "");
  assert.equal(archiveAfter.open, undefined);
  assert.equal(archiveAfter.getAttribute("open"), undefined);

  assert.equal(doc.documentElement.scrollTop, 340);
  assert.equal(container.scrollTop, 180);
  assert.deepEqual(lastWindowScroll, [0, 340]);
});

test("updateRenderedFavicons updates bookmark icons in-place without resetting expanded folders or DOM nodes", () => {
  const doc = createFakeDocument();
  const container = doc.createElement("div");

  const toolbarData = [
    {
      id: "f1",
      type: "folder",
      title: "Reading",
      children: [
        {
          id: "sub1",
          type: "folder",
          title: "Blogs",
          children: [
            { id: "b1", type: "bookmark", title: "Site A", url: "https://site-a.example/post" }
          ]
        }
      ]
    }
  ];

  renderToolbarBookmarks(toolbarData, container, doc);

  const detailsBefore = container.querySelectorAll((el) => el.tagName === "details")[0];
  detailsBefore.open = true;

  const linksBefore = container.querySelectorAll((el) => el.className === "bookmark-link");
  assert.equal(linksBefore.length, 1);
  // Initially no cached favicon -> only fallback SVG + title span
  assert.equal(
    linksBefore[0].querySelectorAll((el) => el.className === "bookmark-favicon").length,
    0
  );

  const newFaviconMap = {
    "https://site-a.example": "data:image/png;base64,FAVICON_A"
  };

  // Call repeatedly with empty map first, then with favicon, then again — never duplicate fallback SVGs or imgs
  updateRenderedFavicons(container, doc, {});
  updateRenderedFavicons(container, doc, {});
  assert.equal(
    linksBefore[0].querySelectorAll((el) => el.getAttribute("class") === "bookmark-favicon-fallback").length,
    1
  );

  updateRenderedFavicons(container, doc, newFaviconMap);
  updateRenderedFavicons(container, doc, newFaviconMap);

  const detailsAfter = container.querySelectorAll((el) => el.tagName === "details")[0];
  // Exact same DOM node & open state preserved
  assert.equal(detailsAfter, detailsBefore);
  assert.equal(detailsAfter.open, true);

  const imgs = linksBefore[0].querySelectorAll((el) => el.className === "bookmark-favicon");
  assert.equal(imgs.length, 1);
  assert.equal(imgs[0].src, "data:image/png;base64,FAVICON_A");
  const fallbacks = linksBefore[0].querySelectorAll(
    (el) => el.getAttribute("class") === "bookmark-favicon-fallback"
  );
  assert.equal(fallbacks.length, 1);
  assert.equal(fallbacks[0].style.props.display, "none");
});

test("createDebouncedLoader coalesces rapid bursts and serializes overlapping async runs", async () => {
  let runs = 0;
  let active = 0;
  let maxConcurrent = 0;

  const schedule = createDebouncedLoader(async () => {
    runs += 1;
    active += 1;
    maxConcurrent = Math.max(maxConcurrent, active);
    await new Promise((resolve) => setTimeout(resolve, 20));
    active -= 1;
  }, 15);

  // Rapid burst of 5 events should coalesce into 1 run
  for (let i = 0; i < 5; i++) {
    schedule();
  }
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(runs, 1);
  assert.equal(maxConcurrent, 1);

  // Trigger another event while an async run is already in progress
  schedule();
  await new Promise((resolve) => setTimeout(resolve, 20));
  schedule();
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(runs, 3);
  assert.equal(maxConcurrent, 1);
});

test("isInternalBookmarkUrl distinguishes internal schemes from http/https links", () => {
  assert.equal(isInternalBookmarkUrl("https://example.com"), false);
  assert.equal(isInternalBookmarkUrl("http://localhost:8080"), false);
  assert.equal(isInternalBookmarkUrl("#"), false);
  assert.equal(isInternalBookmarkUrl(""), false);
  assert.equal(
    isInternalBookmarkUrl("moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c/validator/validator.html"),
    true
  );
  assert.equal(isInternalBookmarkUrl("about:translations#src=detect"), true);
  assert.equal(isInternalBookmarkUrl("file:///home/user/notes.html"), true);
});

test("openInternalBookmarkUrl opens via browser.tabs/windows and falls back to clipboard + toast when blocked", async () => {
  const calls = [];
  const extApi = {
    tabs: {
      async update(opts) {
        calls.push(["tabs.update", opts]);
        if (opts.url.startsWith("about:translations")) {
          throw new Error("Illegal URL: about:translations#src=detect");
        }
      },
      async create(opts) {
        calls.push(["tabs.create", opts]);
      }
    },
    windows: {
      async create(opts) {
        calls.push(["windows.create", opts]);
      }
    }
  };

  let copiedText = null;
  const doc = createFakeDocument();
  doc.body = doc.createElement("body");
  doc.getElementById = (id) => doc.body.children.find((c) => c.id === id) || null;
  doc.defaultView = {
    navigator: {
      clipboard: {
        async writeText(text) {
          copiedText = text;
        }
      }
    }
  };

  const mozExtUrl = "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c/validator/validator.html";
  const r1 = await openInternalBookmarkUrl(mozExtUrl, "current-tab", extApi, doc);
  assert.deepEqual(r1, { opened: true, copied: false });
  assert.deepEqual(calls[0], ["tabs.update", { url: mozExtUrl }]);

  const r2 = await openInternalBookmarkUrl(mozExtUrl, "new-tab", extApi, doc);
  assert.deepEqual(r2, { opened: true, copied: false });
  assert.deepEqual(calls[1], ["tabs.create", { url: mozExtUrl, active: false }]);

  const r3 = await openInternalBookmarkUrl(mozExtUrl, "new-window", extApi, doc);
  assert.deepEqual(r3, { opened: true, copied: false });
  assert.deepEqual(calls[2], ["windows.create", { url: mozExtUrl }]);

  // Privileged about: URL rejected by Firefox -> copied to clipboard + toast shown
  const aboutUrl = "about:translations#src=detect";
  const r4 = await openInternalBookmarkUrl(aboutUrl, "current-tab", extApi, doc);
  assert.deepEqual(r4, { opened: false, copied: true });
  assert.equal(copiedText, aboutUrl);
  const toast = doc.getElementById("nt-toast");
  assert.ok(toast);
  assert.equal(toast.getAttribute("data-visible"), "true");
  assert.ok(toast.textContent.includes(aboutUrl));
  if (toast._hideTimer) clearTimeout(toast._hideTimer);
});

test("attachInternalLinkHandlers intercepts internal links only and leaves web links untouched", async () => {
  const doc = createFakeDocument();
  doc.body = doc.createElement("body");
  const container = doc.createElement("div");

  const updatedUrls = [];
  const createdTabs = [];
  const extApi = {
    tabs: {
      async update(opts) {
        updatedUrls.push(opts.url);
      },
      async create(opts) {
        createdTabs.push(opts);
      }
    }
  };

  attachInternalLinkHandlers(container, extApi, doc);

  const webLink = doc.createElement("a");
  webLink.className = "bookmark-link";
  webLink.href = "https://example.com";
  webLink.setAttribute("data-bookmark-url", "https://example.com");

  let webPrevented = false;
  container.listeners.click({
    type: "click",
    button: 0,
    target: webLink,
    preventDefault() {
      webPrevented = true;
    }
  });
  assert.equal(webPrevented, false);
  assert.equal(updatedUrls.length, 0);

  const extLink = doc.createElement("a");
  extLink.className = "bookmark-link";
  const extUrl = "moz-extension://55c90a31-b490-4800-84a7-e9eaba35a32c/validator/validator.html";
  extLink.href = extUrl;
  extLink.setAttribute("data-bookmark-url", extUrl);
  const titleSpan = doc.createElement("span");
  titleSpan.parentElement = extLink;

  // Left-click on nested span inside internal link -> tabs.update
  let extPrevented = false;
  container.listeners.click({
    type: "click",
    button: 0,
    target: titleSpan,
    preventDefault() {
      extPrevented = true;
    }
  });
  assert.equal(extPrevented, true);
  assert.deepEqual(updatedUrls, [extUrl]);

  // Middle-click (auxclick) on internal link -> tabs.create in background
  let auxPrevented = false;
  container.listeners.auxclick({
    type: "auxclick",
    button: 1,
    target: extLink,
    preventDefault() {
      auxPrevented = true;
    }
  });
  assert.equal(auxPrevented, true);
  assert.deepEqual(createdTabs, [{ url: extUrl, active: false }]);

  assert.equal(getLinkOpenMode({ button: 0 }), "current-tab");
  assert.equal(getLinkOpenMode({ button: 1 }), "new-tab");
  assert.equal(getLinkOpenMode({ button: 0, ctrlKey: true }), "new-tab");
  assert.equal(getLinkOpenMode({ button: 0, shiftKey: true }), "new-window");
});

test("layoutMasonryColumns skips DOM rebuild when column distribution is unchanged", () => {
  const { layoutMasonryColumns } = require("../src/newtab/newtab.js");
  const doc = createFakeDocument();
  const grid = doc.createElement("div");
  grid.clientWidth = 900;

  const folders = [
    { id: "f1", title: "One", children: [{ id: "b1", title: "A", url: "https://a.example" }] },
    { id: "f2", title: "Two", children: [{ id: "b2", title: "B", url: "https://b.example" }] }
  ];
  const cards = folders.map((f) => {
    const c = doc.createElement("section");
    c.offsetHeight = 100;
    return c;
  });

  layoutMasonryColumns(grid, cards, folders, doc);
  const firstCols = grid.children.slice();
  assert.equal(firstCols.length, 2);

  // Calling again with identical heights & width must preserve the exact column nodes
  layoutMasonryColumns(grid, cards, folders, doc);
  assert.equal(grid.children[0], firstCols[0]);
  assert.equal(grid.children[1], firstCols[1]);
});

test("initNewTab persists expanded subfolder state across new tabs when rememberExpandedFolders is on (default) and ignores it when off", async () => {
  const storageState = {};
  const storageChangeListeners = [];
  const toolbarTree = [
    {
      id: TOOLBAR_FOLDER_ID,
      children: [
        {
          id: "f1",
          type: "folder",
          title: "Work",
          children: [
            {
              id: "sub-1",
              type: "folder",
              title: "Projects",
              children: [
                { id: "b1", type: "bookmark", title: "Repo", url: "https://example.com/repo" }
              ]
            },
            {
              id: "sub-2",
              type: "folder",
              title: "Archive",
              children: [
                { id: "b2", type: "bookmark", title: "Old", url: "https://example.com/old" }
              ]
            }
          ]
        }
      ]
    }
  ];

  const makeExtApi = () => ({
    bookmarks: {
      async getSubTree() {
        return toolbarTree;
      }
    },
    storage: {
      local: {
        async get(keys) {
          const list = Array.isArray(keys) ? keys : [keys];
          const out = {};
          for (const k of list) {
            if (k in storageState) out[k] = storageState[k];
          }
          return out;
        },
        async set(obj) {
          const changes = {};
          for (const [k, v] of Object.entries(obj)) {
            changes[k] = { oldValue: storageState[k], newValue: v };
            storageState[k] = v;
          }
          for (const listener of storageChangeListeners) {
            listener(changes, "local");
          }
        }
      },
      onChanged: {
        addListener(fn) {
          storageChangeListeners.push(fn);
        }
      }
    }
  });

  const makeDoc = () => {
    const doc = createFakeDocument();
    const root = doc.createElement("div");
    root.id = "bookmarks-root";
    doc.root = root;
    doc.getElementById = (id) => (id === "bookmarks-root" ? root : null);
    return doc;
  };

  // Tab 1: default rememberExpandedFolders=true, expand sub-1
  const doc1 = makeDoc();
  await initNewTab(makeExtApi(), doc1, null);
  const sub1Tab1 = doc1.root
    .querySelectorAll((el) => el.tagName === "details")
    .find((d) => d.getAttribute("data-folder-id") === "id:sub-1");
  assert.equal(sub1Tab1.open, undefined);

  sub1Tab1.open = true;
  sub1Tab1.listeners.toggle();
  await Promise.resolve();
  assert.deepEqual(storageState[STORAGE_EXPANDED_FOLDERS_KEY], ["id:sub-1"]);

  // Tab 2: opens with sub-1 already expanded and sub-2 collapsed
  const doc2 = makeDoc();
  await initNewTab(makeExtApi(), doc2, null);
  const detailsTab2 = doc2.root.querySelectorAll((el) => el.tagName === "details");
  const sub1Tab2 = detailsTab2.find((d) => d.getAttribute("data-folder-id") === "id:sub-1");
  const sub2Tab2 = detailsTab2.find((d) => d.getAttribute("data-folder-id") === "id:sub-2");
  assert.equal(sub1Tab2.open, true);
  assert.equal(sub2Tab2.open, undefined);

  // Expanding sub-2 in Tab 2 syncs to Tab 1 via storage.onChanged
  sub2Tab2.open = true;
  sub2Tab2.listeners.toggle();
  await Promise.resolve();
  const sub2Tab1 = doc1.root
    .querySelectorAll((el) => el.tagName === "details")
    .find((d) => d.getAttribute("data-folder-id") === "id:sub-2");
  assert.equal(sub2Tab1.open, true);

  // Tab 3: rememberExpandedFolders=false starts all subfolders collapsed and does not write state
  storageState[STORAGE_REMEMBER_EXPANDED_KEY] = false;
  const savedBefore = storageState[STORAGE_EXPANDED_FOLDERS_KEY].slice();
  const doc3 = makeDoc();
  await initNewTab(makeExtApi(), doc3, null);
  const detailsTab3 = doc3.root.querySelectorAll((el) => el.tagName === "details");
  assert.equal(detailsTab3.every((d) => !d.open), true);

  detailsTab3[0].open = true;
  detailsTab3[0].listeners.toggle();
  await Promise.resolve();
  assert.deepEqual(storageState[STORAGE_EXPANDED_FOLDERS_KEY], savedBefore);
});
