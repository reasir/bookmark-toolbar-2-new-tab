"use strict";

(function () {
  const DEFAULT_FOLDER_ID = "toolbar_____";
  const STORAGE_FOLDER_ID_KEY = "selectedFolderId";
  const ROOT_ID = "root________";
  const BUILTIN_ROOT_TITLES = {
    toolbar_____: "Bookmarks Toolbar",
    menu________: "Bookmarks Menu",
    unfiled_____: "Other Bookmarks",
    mobile______: "Mobile Bookmarks"
  };

  function isFolderNode(node) {
    if (!node) return false;
    if (node.type === "separator") return false;
    if (node.type === "folder") return true;
    return !node.url && Array.isArray(node.children);
  }

  function getFolderTitle(node) {
    const raw = node && typeof node.title === "string" ? node.title.trim() : "";
    if (raw) return raw;
    if (node && BUILTIN_ROOT_TITLES[node.id]) {
      return BUILTIN_ROOT_TITLES[node.id];
    }
    return "Untitled Folder";
  }

  /**
   * Flatten the Firefox bookmark tree into an ordered list of selectable folders
   * with indentation depth and full breadcrumb path.
   */
  function collectBookmarkFolders(tree) {
    const folders = [];
    if (!Array.isArray(tree)) return folders;

    const visit = (node, depth, ancestors) => {
      if (!isFolderNode(node)) return;

      const isRootContainer = node.id === ROOT_ID || (!node.parentId && !node.title);
      if (isRootContainer) {
        const children = Array.isArray(node.children) ? node.children : [];
        for (let i = 0; i < children.length; i++) {
          visit(children[i], 0, []);
        }
        return;
      }

      const title = getFolderTitle(node);
      const path = ancestors.length > 0 ? `${ancestors.join(" / ")} / ${title}` : title;
      folders.push({
        id: node.id,
        title,
        depth,
        path
      });

      const children = Array.isArray(node.children) ? node.children : [];
      const nextAncestors = ancestors.concat(title);
      for (let i = 0; i < children.length; i++) {
        visit(children[i], depth + 1, nextAncestors);
      }
    };

    for (let i = 0; i < tree.length; i++) {
      visit(tree[i], 0, []);
    }

    return folders;
  }

  function formatFolderOptionLabel(folder) {
    const indent = "\u00A0\u00A0".repeat(Math.max(0, folder.depth || 0));
    const prefix = folder.depth > 0 ? `${indent}\u2514\u00A0` : "";
    return `${prefix}${folder.title}`;
  }

  /**
   * Populate the `<select>` element with all bookmark folders and select the active one.
   * Returns the effective selected folder ID.
   */
  function populateFolderSelect(selectEl, folders, selectedFolderId, doc = document) {
    if (!selectEl) return DEFAULT_FOLDER_ID;
    selectEl.textContent = "";

    const targetId =
      typeof selectedFolderId === "string" && selectedFolderId.trim()
        ? selectedFolderId.trim()
        : DEFAULT_FOLDER_ID;

    let hasTarget = false;
    let hasDefault = false;

    for (let i = 0; i < folders.length; i++) {
      const folder = folders[i];
      const option = doc.createElement("option");
      option.value = folder.id;
      option.textContent = formatFolderOptionLabel(folder);
      option.title = folder.path;
      selectEl.appendChild(option);
      if (folder.id === targetId) hasTarget = true;
      if (folder.id === DEFAULT_FOLDER_ID) hasDefault = true;
    }

    let effectiveId = DEFAULT_FOLDER_ID;
    if (hasTarget) {
      effectiveId = targetId;
    } else if (hasDefault) {
      effectiveId = DEFAULT_FOLDER_ID;
    } else if (folders.length > 0) {
      effectiveId = folders[0].id;
    }

    selectEl.value = effectiveId;
    return effectiveId;
  }

  async function saveSelectedFolderId(storageLocal, folderId) {
    if (!storageLocal || typeof storageLocal.set !== "function") return;
    const normalized =
      typeof folderId === "string" && folderId.trim() ? folderId.trim() : DEFAULT_FOLDER_ID;
    await storageLocal.set({ [STORAGE_FOLDER_ID_KEY]: normalized });
  }

  async function loadSelectedFolderId(storageLocal) {
    if (!storageLocal || typeof storageLocal.get !== "function") {
      return DEFAULT_FOLDER_ID;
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
    return DEFAULT_FOLDER_ID;
  }

  async function initOptions(extApiOverride, doc = document) {
    if (!doc) return null;
    const selectEl = doc.getElementById("folder-select");
    const resetButton = doc.getElementById("reset-button");
    const statusEl = doc.getElementById("folder-status");
    if (!selectEl) return null;

    const extApi =
      extApiOverride ||
      (typeof browser !== "undefined"
        ? browser
        : typeof chrome !== "undefined"
          ? chrome
          : null);

    let currentFolders = [];

    const setStatus = (text) => {
      if (statusEl) {
        statusEl.textContent = text || "";
      }
    };

    const updateResetState = (selectedId) => {
      if (resetButton) {
        resetButton.disabled = selectedId === DEFAULT_FOLDER_ID;
      }
    };

    const refreshFolders = async () => {
      const [tree, storedId] = await Promise.all([
        extApi && extApi.bookmarks && typeof extApi.bookmarks.getTree === "function"
          ? extApi.bookmarks.getTree()
          : Promise.resolve([]),
        loadSelectedFolderId(extApi && extApi.storage && extApi.storage.local)
      ]);
      currentFolders = collectBookmarkFolders(tree);
      const effectiveId = populateFolderSelect(selectEl, currentFolders, storedId, doc);
      updateResetState(effectiveId);
      return effectiveId;
    };

    const handleSelectionChange = async (nextId) => {
      const targetId =
        typeof nextId === "string" && nextId.trim() ? nextId.trim() : DEFAULT_FOLDER_ID;
      await saveSelectedFolderId(extApi && extApi.storage && extApi.storage.local, targetId);
      selectEl.value = targetId;
      updateResetState(targetId);
      const matched = currentFolders.find((f) => f.id === targetId);
      const label = matched ? matched.path : BUILTIN_ROOT_TITLES[targetId] || targetId;
      setStatus(`Saved: ${label}`);
    };

    await refreshFolders();

    selectEl.addEventListener("change", () => {
      handleSelectionChange(selectEl.value);
    });

    if (resetButton) {
      resetButton.addEventListener("click", () => {
        handleSelectionChange(DEFAULT_FOLDER_ID);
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
            refreshFolders();
          });
        }
      }
    }

    if (
      extApi &&
      extApi.storage &&
      extApi.storage.onChanged &&
      typeof extApi.storage.onChanged.addListener === "function"
    ) {
      extApi.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes[STORAGE_FOLDER_ID_KEY]) {
          const nextId = changes[STORAGE_FOLDER_ID_KEY].newValue || DEFAULT_FOLDER_ID;
          selectEl.value = nextId;
          updateResetState(nextId);
        }
      });
    }

    return { refreshFolders, handleSelectionChange };
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        initOptions();
      });
    } else {
      initOptions();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      DEFAULT_FOLDER_ID,
      STORAGE_FOLDER_ID_KEY,
      collectBookmarkFolders,
      formatFolderOptionLabel,
      populateFolderSelect,
      loadSelectedFolderId,
      saveSelectedFolderId,
      initOptions
    };
  }
})();
