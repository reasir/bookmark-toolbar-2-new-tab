"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_FOLDER_ID,
  STORAGE_FOLDER_ID_KEY,
  collectBookmarkFolders,
  populateFolderSelect,
  initOptions
} = require("../src/options/options.js");

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toLowerCase();
    this.children = [];
    this.listeners = {};
    this.value = "";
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

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  addEventListener(event, fn) {
    this.listeners[event] = fn;
  }
}

function createFakeOptionsDocument() {
  const select = new FakeElement("select");
  select.id = "folder-select";
  const reset = new FakeElement("button");
  reset.id = "reset-button";
  const status = new FakeElement("p");
  status.id = "folder-status";

  const elements = {
    "folder-select": select,
    "reset-button": reset,
    "folder-status": status
  };

  return {
    select,
    reset,
    status,
    getElementById(id) {
      return elements[id] || null;
    },
    createElement(tag) {
      return new FakeElement(tag);
    }
  };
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

test("collectBookmarkFolders extracts all folders with depth and breadcrumb paths while skipping root and non-folders", () => {
  const folders = collectBookmarkFolders(SAMPLE_TREE);
  assert.deepEqual(
    folders.map((f) => ({ id: f.id, depth: f.depth, path: f.path })),
    [
      { id: "menu________", depth: 0, path: "Bookmarks Menu" },
      { id: "sub_menu_1", depth: 1, path: "Bookmarks Menu / Reading" },
      { id: "toolbar_____", depth: 0, path: "Bookmarks Toolbar" },
      { id: "sub_tb_1", depth: 1, path: "Bookmarks Toolbar / Work" },
      { id: "sub_tb_2", depth: 2, path: "Bookmarks Toolbar / Work / Docs" },
      { id: "unfiled_____", depth: 0, path: "Other Bookmarks" }
    ]
  );
});

test("populateFolderSelect selects stored folder or falls back to toolbar_____ default", () => {
  const doc = createFakeOptionsDocument();
  const folders = collectBookmarkFolders(SAMPLE_TREE);

  const eff1 = populateFolderSelect(doc.select, folders, "sub_tb_1", doc);
  assert.equal(eff1, "sub_tb_1");
  assert.equal(doc.select.value, "sub_tb_1");
  assert.equal(doc.select.children.length, 6);

  const eff2 = populateFolderSelect(doc.select, folders, "non_existent", doc);
  assert.equal(eff2, DEFAULT_FOLDER_ID);
  assert.equal(doc.select.value, DEFAULT_FOLDER_ID);
});

test("initOptions loads folders, saves user selection, and resets to default", async () => {
  const doc = createFakeOptionsDocument();
  const storageState = {};
  const extApi = {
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

  const controller = await initOptions(extApi, doc);
  assert.equal(doc.select.value, DEFAULT_FOLDER_ID);
  assert.equal(doc.reset.disabled, true);

  // User picks a nested folder
  doc.select.value = "sub_menu_1";
  await controller.handleSelectionChange(doc.select.value);
  assert.equal(storageState[STORAGE_FOLDER_ID_KEY], "sub_menu_1");
  assert.equal(doc.reset.disabled, false);
  assert.ok(doc.status.textContent.includes("Bookmarks Menu / Reading"));

  // User clicks Reset to Default
  await controller.handleSelectionChange(DEFAULT_FOLDER_ID);
  assert.equal(storageState[STORAGE_FOLDER_ID_KEY], DEFAULT_FOLDER_ID);
  assert.equal(doc.select.value, DEFAULT_FOLDER_ID);
  assert.equal(doc.reset.disabled, true);
});
