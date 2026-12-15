"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_FOLDER_ID,
  STORAGE_FOLDER_ID_KEY,
  STORAGE_REMEMBER_EXPANDED_KEY,
  buildFolderTree,
  collectBookmarkFolders,
  populateFolderList,
  initOptions
} = require("../src/options/options.js");

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toLowerCase();
    this.children = [];
    this.listeners = {};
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
    this.disabled = false;
    this._textContent = "";
  }

  set textContent(val) {
    this._textContent = String(val);
    if (val === "") {
      this.children = [];
    }
  }

  get textContent() {
    return this._textContent;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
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

  addEventListener(event, fn) {
    this.listeners[event] = fn;
  }
}

function createFakeOptionsDocument() {
  const documentElement = new FakeElement("html");
  const list = new FakeElement("div");
  list.id = "folder-list";
  const reset = new FakeElement("button");
  reset.id = "reset-button";
  const status = new FakeElement("p");
  status.id = "folder-status";
  const rememberExpandedToggle = new FakeElement("input");
  rememberExpandedToggle.id = "remember-expanded-toggle";
  rememberExpandedToggle.checked = true;

  const elements = {
    "folder-list": list,
    "reset-button": reset,
    "folder-status": status,
    "remember-expanded-toggle": rememberExpandedToggle
  };

  return {
    documentElement,
    list,
    reset,
    status,
    rememberExpandedToggle,
    getElementById(id) {
      return elements[id] || null;
    },
    createElement(tag) {
      return new FakeElement(tag);
    },
    createElementNS(_ns, tag) {
      return new FakeElement(tag);
    }
  };
}

function findAllElements(root, predicate, out = []) {
  if (!root) return out;
  for (const child of root.children || []) {
    if (predicate(child)) out.push(child);
    findAllElements(child, predicate, out);
  }
  return out;
}

function getSelectedFolderIdFromList(listEl) {
  const selected = findAllElements(
    listEl,
    (el) => el.getAttribute("role") === "treeitem" && el.getAttribute("aria-selected") === "true"
  )[0];
  return selected ? selected.getAttribute("data-folder-id") : null;
}

function findTreeItem(listEl, folderId) {
  return findAllElements(
    listEl,
    (el) => el.getAttribute("role") === "treeitem" && el.getAttribute("data-folder-id") === folderId
  )[0];
}

function findDetails(listEl, folderId) {
  return findAllElements(
    listEl,
    (el) => el.tagName === "details" && el.getAttribute("data-folder-id") === folderId
  )[0];
}

const SAMPLE_TREE = [
  {
    id: "root________",
    title: "",
    type: "folder",
    children: [
      {
        id: "menu________",
        parentId: "root________",
        title: "Bookmarks Menu",
        type: "folder",
        children: [
          {
            id: "sub_menu_1",
            parentId: "menu________",
            title: "Reading",
            type: "folder",
            children: [
              { id: "b1", type: "bookmark", title: "Article", url: "https://example.com" }
            ]
          }
        ]
      },
      {
        id: "toolbar_____",
        parentId: "root________",
        title: "Bookmarks Toolbar",
        type: "folder",
        children: [
          {
            id: "sub_tb_1",
            parentId: "toolbar_____",
            title: "Work",
            type: "folder",
            children: [
              {
                id: "sub_tb_2",
                parentId: "sub_tb_1",
                title: "Docs",
                type: "folder",
                children: []
              }
            ]
          },
          { id: "sep1", type: "separator" },
          { id: "b2", type: "bookmark", title: "MDN", url: "https://developer.mozilla.org" }
        ]
      },
      {
        id: "unfiled_____",
        parentId: "root________",
        title: "Other Bookmarks",
        type: "folder",
        children: []
      }
    ]
  }
];

test("collectBookmarkFolders extracts all folders with depth, itemCount, and breadcrumb paths while skipping root and non-folders", () => {
  const folders = collectBookmarkFolders(SAMPLE_TREE);
  assert.deepEqual(
    folders.map((f) => ({ id: f.id, depth: f.depth, itemCount: f.itemCount, path: f.path })),
    [
      { id: "menu________", depth: 0, itemCount: 1, path: "Bookmarks Menu" },
      { id: "sub_menu_1", depth: 1, itemCount: 1, path: "Bookmarks Menu / Reading" },
      { id: "toolbar_____", depth: 0, itemCount: 2, path: "Bookmarks Toolbar" },
      { id: "sub_tb_1", depth: 1, itemCount: 1, path: "Bookmarks Toolbar / Work" },
      { id: "sub_tb_2", depth: 2, itemCount: 0, path: "Bookmarks Toolbar / Work / Docs" },
      { id: "unfiled_____", depth: 0, itemCount: 0, path: "Other Bookmarks" }
    ]
  );
});

test("populateFolderList renders expandable details tree collapsed by default and auto-expands ancestors of selected folder", () => {
  const doc = createFakeOptionsDocument();
  const folderTree = buildFolderTree(SAMPLE_TREE);

  // Default selection (toolbar_____) leaves all folders with children collapsed
  const expanded1 = new Set();
  const effDefault = populateFolderList(doc.list, folderTree, DEFAULT_FOLDER_ID, null, doc, expanded1);
  assert.equal(effDefault, DEFAULT_FOLDER_ID);
  assert.equal(getSelectedFolderIdFromList(doc.list), DEFAULT_FOLDER_ID);
  assert.equal(findDetails(doc.list, "menu________").open, undefined);
  assert.equal(findDetails(doc.list, "toolbar_____").open, undefined);
  assert.equal(findDetails(doc.list, "sub_tb_1").open, undefined);

  // Deeply nested selection auto-expands its ancestor folders only
  const expanded2 = new Set();
  const effNested = populateFolderList(doc.list, folderTree, "sub_tb_2", null, doc, expanded2);
  assert.equal(effNested, "sub_tb_2");
  assert.equal(getSelectedFolderIdFromList(doc.list), "sub_tb_2");
  assert.equal(findDetails(doc.list, "toolbar_____").open, true);
  assert.equal(findDetails(doc.list, "sub_tb_1").open, true);
  assert.equal(findDetails(doc.list, "menu________").open, undefined);

  // Non-existent selection falls back to toolbar_____
  const effFallback = populateFolderList(doc.list, folderTree, "non_existent", null, doc, new Set());
  assert.equal(effFallback, DEFAULT_FOLDER_ID);
  assert.equal(getSelectedFolderIdFromList(doc.list), DEFAULT_FOLDER_ID);
});

test("initOptions applies theme, loads expandable tree, handles click/keyboard navigation, and resets to default", async () => {
  const doc = createFakeOptionsDocument();
  const storageState = {};
  const extApi = {
    theme: {
      async getCurrent() {
        return {
          colors: {
            frame: "#202024",
            tab_selected: "#34343a",
            tab_text: "#f5f5f7"
          }
        };
      }
    },
    bookmarks: {
      async getTree() {
        return SAMPLE_TREE;
      }
    },
    storage: {
      local: {
        async get(key) {
          return { [key]: storageState[key] };
        },
        async set(obj) {
          Object.assign(storageState, obj);
        }
      }
    }
  };

  await initOptions(extApi, doc, null);
  assert.equal(doc.documentElement.getAttribute("data-theme-scheme"), "dark");
  assert.equal(doc.documentElement.style.props["--nt-bg"], "#202024");
  assert.equal(getSelectedFolderIdFromList(doc.list), DEFAULT_FOLDER_ID);
  assert.equal(doc.reset.disabled, true);
  assert.equal(findDetails(doc.list, "toolbar_____").open, undefined);

  // ArrowRight expands the currently selected folder (toolbar_____); second ArrowRight moves to first child (sub_tb_1)
  await doc.list.listeners.keydown({ key: "ArrowRight", preventDefault() {} });
  assert.equal(findDetails(doc.list, "toolbar_____").open, true);
  assert.equal(getSelectedFolderIdFromList(doc.list), DEFAULT_FOLDER_ID);

  await doc.list.listeners.keydown({ key: "ArrowRight", preventDefault() {} });
  assert.equal(storageState[STORAGE_FOLDER_ID_KEY], "sub_tb_1");
  assert.equal(getSelectedFolderIdFromList(doc.list), "sub_tb_1");
  assert.equal(doc.reset.disabled, false);

  // ArrowLeft from collapsed child moves selection back to parent (toolbar_____)
  await doc.list.listeners.keydown({ key: "ArrowLeft", preventDefault() {} });
  assert.equal(getSelectedFolderIdFromList(doc.list), DEFAULT_FOLDER_ID);

  // ArrowLeft on expanded parent collapses it
  await doc.list.listeners.keydown({ key: "ArrowLeft", preventDefault() {} });
  assert.equal(findDetails(doc.list, "toolbar_____").open, false);

  // Clicking a nested folder's main label selects it and expands its ancestors
  const readingItem = findTreeItem(doc.list, "sub_menu_1");
  assert.ok(readingItem);
  const readingMain = readingItem.children.find((el) => el.className === "folder-option-main");
  assert.ok(readingMain);
  await readingMain.listeners.click({ preventDefault() {}, stopPropagation() {} });
  assert.equal(storageState[STORAGE_FOLDER_ID_KEY], "sub_menu_1");
  assert.equal(getSelectedFolderIdFromList(doc.list), "sub_menu_1");
  assert.equal(findDetails(doc.list, "menu________").open, true);
  assert.equal(doc.reset.disabled, false);
  assert.ok(doc.status.textContent.includes("Bookmarks Menu / Reading"));

  // Clicking Reset to Default resets back to Bookmarks Toolbar
  await doc.reset.listeners.click();
  assert.equal(storageState[STORAGE_FOLDER_ID_KEY], DEFAULT_FOLDER_ID);
  assert.equal(getSelectedFolderIdFromList(doc.list), DEFAULT_FOLDER_ID);
  assert.equal(doc.reset.disabled, true);

  // Remember expanded folders toggle defaults to true and persists changes
  assert.equal(doc.rememberExpandedToggle.checked, true);
  doc.rememberExpandedToggle.checked = false;
  await doc.rememberExpandedToggle.listeners.change();
  assert.equal(storageState[STORAGE_REMEMBER_EXPANDED_KEY], false);

  doc.rememberExpandedToggle.checked = true;
  await doc.rememberExpandedToggle.listeners.change();
  assert.equal(storageState[STORAGE_REMEMBER_EXPANDED_KEY], true);
});
