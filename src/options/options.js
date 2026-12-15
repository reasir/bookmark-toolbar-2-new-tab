"use strict";

(function () {
  const DEFAULT_FOLDER_ID = "toolbar_____";
  const STORAGE_FOLDER_ID_KEY = "selectedFolderId";
  const STORAGE_REMEMBER_EXPANDED_KEY = "rememberExpandedFolders";
  const DEFAULT_REMEMBER_EXPANDED = true;
  const ROOT_ID = "root________";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CHEVRON_ICON_PATH =
    "m 7 13 c 0.265625 0 0.519531 -0.101562 0.707031 -0.292969 l 4 -4 c 0.390625 -0.390625 0.390625 -1.023437 0 -1.414062 l -4.003906 -4 c -0.390625 -0.386719 -1.023437 -0.386719 -1.414063 0 c -0.386718 0.394531 -0.386718 1.027343 0.003907 1.414062 l 3.292969 3.292969 l -3.292969 3.292969 c -0.390625 0.390625 -0.390625 1.027343 0 1.414062 c 0.1875 0.191407 0.441406 0.292969 0.707031 0.292969 z m 0 0";
  const BUILTIN_ROOT_TITLES = {
    toolbar_____: "Bookmarks Toolbar",
    menu________: "Bookmarks Menu",
    unfiled_____: "Other Bookmarks",
    mobile______: "Mobile Bookmarks"
  };

  function getThemeHelper() {
    if (typeof globalThis !== "undefined" && globalThis.BookmarksTheme) {
      return globalThis.BookmarksTheme;
    }
    if (typeof require === "function") {
      try {
        return require("../theme.js");
      } catch (_) {
        return null;
      }
    }
    return null;
  }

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

  function countDirectItems(node) {
    if (!node || !Array.isArray(node.children)) return 0;
    let count = 0;
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child && child.type !== "separator") {
        count += 1;
      }
    }
    return count;
  }

  /**
   * Build a hierarchical tree of selectable bookmark folders while skipping root and non-folders.
   */
  function buildFolderTree(tree) {
    const roots = [];
    if (!Array.isArray(tree)) return roots;

    const visit = (node, depth, ancestors, ancestorIds) => {
      if (!isFolderNode(node)) return null;

      const isRootContainer = node.id === ROOT_ID || (!node.parentId && !node.title);
      if (isRootContainer) {
        const children = Array.isArray(node.children) ? node.children : [];
        for (let i = 0; i < children.length; i++) {
          const built = visit(children[i], 0, [], []);
          if (built) roots.push(built);
        }
        return null;
      }

      const title = getFolderTitle(node);
      const path = ancestors.length > 0 ? `${ancestors.join(" / ")} / ${title}` : title;
      const children = Array.isArray(node.children) ? node.children : [];
      const nextAncestors = ancestors.concat(title);
      const nextAncestorIds = ancestorIds.concat(node.id);
      const childFolders = [];

      for (let i = 0; i < children.length; i++) {
        const child = visit(children[i], depth + 1, nextAncestors, nextAncestorIds);
        if (child) childFolders.push(child);
      }

      return {
        id: node.id,
        title,
        depth,
        path,
        ancestorIds: ancestorIds.slice(),
        itemCount: countDirectItems(node),
        children: childFolders
      };
    };

    for (let i = 0; i < tree.length; i++) {
      const built = visit(tree[i], 0, [], []);
      if (built) roots.push(built);
    }

    return roots;
  }

  function flattenFolderTree(folderTree) {
    const flat = [];
    const walk = (nodes) => {
      for (let i = 0; i < nodes.length; i++) {
        flat.push(nodes[i]);
        if (nodes[i].children && nodes[i].children.length > 0) {
          walk(nodes[i].children);
        }
      }
    };
    if (Array.isArray(folderTree)) {
      walk(folderTree);
    }
    return flat;
  }

  /**
   * Flatten the Firefox bookmark tree into an ordered list of selectable folders
   * with indentation depth, item count, and full breadcrumb path.
   */
  function collectBookmarkFolders(tree) {
    return flattenFolderTree(buildFolderTree(tree));
  }

  function resolveEffectiveFolderId(folders, selectedFolderId) {
    const targetId =
      typeof selectedFolderId === "string" && selectedFolderId.trim()
        ? selectedFolderId.trim()
        : DEFAULT_FOLDER_ID;

    let hasTarget = false;
    let hasDefault = false;

    for (let i = 0; i < folders.length; i++) {
      if (folders[i].id === targetId) hasTarget = true;
      if (folders[i].id === DEFAULT_FOLDER_ID) hasDefault = true;
    }

    if (hasTarget) return targetId;
    if (hasDefault) return DEFAULT_FOLDER_ID;
    if (folders.length > 0) return folders[0].id;
    return DEFAULT_FOLDER_ID;
  }

  function createSvgElement(doc, tag) {
    return typeof doc.createElementNS === "function"
      ? doc.createElementNS(SVG_NS, tag)
      : doc.createElement(tag);
  }

  function createChevronIcon(doc) {
    const svg = createSvgElement(doc, "svg");
    svg.setAttribute("class", "subfolder-chevron");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = createSvgElement(doc, "path");
    path.setAttribute("fill", "currentColor");
    path.setAttribute("d", CHEVRON_ICON_PATH);
    svg.appendChild(path);
    return svg;
  }

  function createCheckIcon(doc) {
    const svg = createSvgElement(doc, "svg");
    svg.setAttribute("class", "folder-option-check");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = createSvgElement(doc, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", "M3.25 8.5 6.5 11.75 12.75 4.75");
    svg.appendChild(path);
    return svg;
  }

  function walkElements(root, callback) {
    if (!root) return;
    const children = Array.isArray(root.children)
      ? root.children
      : Array.from(root.children || []);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      callback(child);
      walkElements(child, callback);
    }
  }

  function updateSelectedListOption(listEl, selectedId) {
    if (!listEl) return;
    let activeDomId = "";
    walkElements(listEl, (el) => {
      if (!el || typeof el.getAttribute !== "function") return;
      if (el.getAttribute("role") !== "treeitem") return;
      const optionFolderId = el.getAttribute("data-folder-id");
      if (!optionFolderId) return;
      const isSelected = optionFolderId === selectedId;
      el.setAttribute("aria-selected", isSelected ? "true" : "false");
      if (isSelected && el.id) {
        activeDomId = el.id;
      }
    });
    if (activeDomId) {
      listEl.setAttribute("aria-activedescendant", activeDomId);
    } else if (typeof listEl.removeAttribute === "function") {
      listEl.removeAttribute("aria-activedescendant");
    }
  }

  function getVisibleFolders(folderTree, expandedSet) {
    const visible = [];
    const walk = (nodes) => {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        visible.push(node);
        if (
          node.children &&
          node.children.length > 0 &&
          expandedSet &&
          expandedSet.has(node.id)
        ) {
          walk(node.children);
        }
      }
    };
    if (Array.isArray(folderTree)) {
      walk(folderTree);
    }
    return visible;
  }

  function createOptionMain(folder, onSelect, doc) {
    const main = doc.createElement("span");
    main.className = "folder-option-main";

    const icon = doc.createElement("span");
    icon.className = "folder-option-icon";
    icon.setAttribute("aria-hidden", "true");
    main.appendChild(icon);

    const label = doc.createElement("span");
    label.className = "folder-option-label";
    label.textContent = folder.title;
    main.appendChild(label);

    if (typeof folder.itemCount === "number") {
      const meta = doc.createElement("span");
      meta.className = "folder-option-meta";
      meta.textContent = String(folder.itemCount);
      main.appendChild(meta);
    }

    main.appendChild(createCheckIcon(doc));

    if (typeof onSelect === "function") {
      main.addEventListener("click", (event) => {
        // Prevent clicking the folder label inside <summary> from toggling <details>
        if (event && typeof event.preventDefault === "function") {
          event.preventDefault();
        }
        if (event && typeof event.stopPropagation === "function") {
          event.stopPropagation();
        }
        return onSelect(folder.id);
      });
    }

    return main;
  }

  /**
   * Populate the expandable folder tree (`<details>` / `<summary>`, collapsed by default)
   * and mark the active folder. Returns the effective selected folder ID.
   */
  function populateFolderList(
    listEl,
    folderTreeOrFlat,
    selectedFolderId,
    onSelect,
    doc = document,
    expandedSet = null,
    onToggle = null
  ) {
    if (!listEl) return DEFAULT_FOLDER_ID;
    listEl.textContent = "";

    const folderTree = Array.isArray(folderTreeOrFlat) ? folderTreeOrFlat : [];
    const flatFolders = flattenFolderTree(folderTree);
    const effectiveId = resolveEffectiveFolderId(flatFolders, selectedFolderId);

    if (!flatFolders.length) {
      const empty = doc.createElement("div");
      empty.className = "folder-list-empty";
      empty.textContent = "No bookmark folders found.";
      listEl.appendChild(empty);
      return effectiveId;
    }

    // Auto-expand ancestors of the selected folder so the active selection is visible
    const selectedNode = flatFolders.find((f) => f.id === effectiveId);
    if (selectedNode && expandedSet && Array.isArray(selectedNode.ancestorIds)) {
      for (let i = 0; i < selectedNode.ancestorIds.length; i++) {
        expandedSet.add(selectedNode.ancestorIds[i]);
      }
    }

    let optionIndex = 0;

    const renderList = (nodes, isRoot) => {
      const ul = doc.createElement("ul");
      ul.className = isRoot ? "folder-tree-root" : "folder-tree-children";
      if (!isRoot) {
        ul.setAttribute("role", "group");
      }

      for (let i = 0; i < nodes.length; i++) {
        const folder = nodes[i];
        const li = doc.createElement("li");
        li.className = "folder-tree-item";
        const domId = `folder-option-${optionIndex++}`;
        const hasSubfolders = Array.isArray(folder.children) && folder.children.length > 0;
        const isSelected = folder.id === effectiveId;

        if (hasSubfolders) {
          const details = doc.createElement("details");
          details.className = "folder-tree-details";
          details.setAttribute("data-folder-id", folder.id);
          const isOpen = Boolean(expandedSet && expandedSet.has(folder.id));
          if (isOpen) {
            details.open = true;
            details.setAttribute("open", "");
          }

          const summary = doc.createElement("summary");
          summary.id = domId;
          summary.className = "folder-tree-summary";
          summary.setAttribute("role", "treeitem");
          summary.setAttribute("data-folder-id", folder.id);
          summary.setAttribute("aria-selected", isSelected ? "true" : "false");
          summary.setAttribute("aria-expanded", isOpen ? "true" : "false");
          summary.title = folder.path;

          const toggle = doc.createElement("span");
          toggle.className = "folder-toggle";
          toggle.setAttribute("aria-hidden", "true");
          toggle.appendChild(createChevronIcon(doc));
          summary.appendChild(toggle);
          summary.appendChild(createOptionMain(folder, onSelect, doc));

          if (typeof details.addEventListener === "function") {
            details.addEventListener("toggle", () => {
              const openNow = Boolean(details.open);
              summary.setAttribute("aria-expanded", openNow ? "true" : "false");
              if (expandedSet) {
                if (openNow) {
                  expandedSet.add(folder.id);
                } else {
                  expandedSet.delete(folder.id);
                }
              }
              if (typeof onToggle === "function") {
                onToggle(folder.id, openNow);
              }
            });
          }

          details.appendChild(summary);
          details.appendChild(renderList(folder.children, false));
          li.appendChild(details);
        } else {
          const row = doc.createElement("div");
          row.id = domId;
          row.className = "folder-option";
          row.setAttribute("role", "treeitem");
          row.setAttribute("data-folder-id", folder.id);
          row.setAttribute("aria-selected", isSelected ? "true" : "false");
          row.title = folder.path;

          const spacer = doc.createElement("span");
          spacer.className = "folder-toggle-spacer";
          spacer.setAttribute("aria-hidden", "true");
          row.appendChild(spacer);
          row.appendChild(createOptionMain(folder, onSelect, doc));
          li.appendChild(row);
        }

        if (isSelected) {
          listEl.setAttribute("aria-activedescendant", domId);
        }

        ul.appendChild(li);
      }

      return ul;
    };

    listEl.appendChild(renderList(folderTree, true));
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

  async function loadRememberExpanded(storageLocal) {
    if (!storageLocal || typeof storageLocal.get !== "function") {
      return DEFAULT_REMEMBER_EXPANDED;
    }
    try {
      const data = await storageLocal.get(STORAGE_REMEMBER_EXPANDED_KEY);
      if (data && typeof data[STORAGE_REMEMBER_EXPANDED_KEY] === "boolean") {
        return data[STORAGE_REMEMBER_EXPANDED_KEY];
      }
    } catch (_) {
      // fall back to default
    }
    return DEFAULT_REMEMBER_EXPANDED;
  }

  async function saveRememberExpanded(storageLocal, enabled) {
    if (!storageLocal || typeof storageLocal.set !== "function") return;
    await storageLocal.set({ [STORAGE_REMEMBER_EXPANDED_KEY]: Boolean(enabled) });
  }

  async function initOptions(extApiOverride, doc = document, win = typeof window !== "undefined" ? window : null) {
    if (!doc) return null;
    const listEl = doc.getElementById("folder-list");
    const resetButton = doc.getElementById("reset-button");
    const statusEl = doc.getElementById("folder-status");
    const rememberExpandedToggle = doc.getElementById("remember-expanded-toggle");
    if (!listEl) return null;

    const extApi =
      extApiOverride ||
      (typeof browser !== "undefined"
        ? browser
        : typeof chrome !== "undefined"
          ? chrome
          : null);

    const themeHelper = getThemeHelper();
    if (themeHelper && typeof themeHelper.initThemeSync === "function") {
      await themeHelper.initThemeSync(extApi, doc, win);
    }

    let currentFolderTree = [];
    let currentFolders = [];
    let selectedFolderId = DEFAULT_FOLDER_ID;
    const expandedFolders = new Set();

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

    const setFolderExpanded = (folderId, shouldOpen) => {
      let targetDetails = null;
      let targetSummary = null;
      walkElements(listEl, (el) => {
        if (!el || typeof el.getAttribute !== "function") return;
        if (el.tagName === "details" && el.getAttribute("data-folder-id") === folderId) {
          targetDetails = el;
        } else if (
          el.getAttribute("role") === "treeitem" &&
          el.getAttribute("data-folder-id") === folderId
        ) {
          targetSummary = el;
        }
      });

      if (!targetDetails) return false;
      if (shouldOpen) {
        targetDetails.open = true;
        targetDetails.setAttribute("open", "");
        expandedFolders.add(folderId);
      } else {
        targetDetails.open = false;
        if (typeof targetDetails.removeAttribute === "function") {
          targetDetails.removeAttribute("open");
        }
        expandedFolders.delete(folderId);
      }
      if (targetSummary) {
        targetSummary.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
      }
      return true;
    };

    const scrollSelectedIntoView = () => {
      let active = null;
      walkElements(listEl, (el) => {
        if (
          !active &&
          el &&
          typeof el.getAttribute === "function" &&
          el.getAttribute("role") === "treeitem" &&
          el.getAttribute("aria-selected") === "true"
        ) {
          active = el;
        }
      });
      if (active && typeof active.scrollIntoView === "function") {
        active.scrollIntoView({ block: "nearest" });
      }
    };

    const handleSelectionChange = async (nextId) => {
      const targetId =
        typeof nextId === "string" && nextId.trim() ? nextId.trim() : DEFAULT_FOLDER_ID;
      selectedFolderId = targetId;
      await saveSelectedFolderId(extApi && extApi.storage && extApi.storage.local, targetId);
      const matched = currentFolders.find((f) => f.id === targetId);
      if (matched && Array.isArray(matched.ancestorIds)) {
        for (let i = 0; i < matched.ancestorIds.length; i++) {
          setFolderExpanded(matched.ancestorIds[i], true);
        }
      }
      updateSelectedListOption(listEl, targetId);
      updateResetState(targetId);
      scrollSelectedIntoView();
      const label = matched ? matched.path : BUILTIN_ROOT_TITLES[targetId] || targetId;
      setStatus(`Saved: ${label}`);
    };

    const refreshFolders = async () => {
      const [tree, storedId] = await Promise.all([
        extApi && extApi.bookmarks && typeof extApi.bookmarks.getTree === "function"
          ? extApi.bookmarks.getTree()
          : Promise.resolve([]),
        loadSelectedFolderId(extApi && extApi.storage && extApi.storage.local)
      ]);
      currentFolderTree = buildFolderTree(tree);
      currentFolders = flattenFolderTree(currentFolderTree);
      selectedFolderId = populateFolderList(
        listEl,
        currentFolderTree,
        storedId,
        handleSelectionChange,
        doc,
        expandedFolders
      );
      updateResetState(selectedFolderId);
      return selectedFolderId;
    };

    await refreshFolders();

    if (rememberExpandedToggle) {
      rememberExpandedToggle.checked = await loadRememberExpanded(
        extApi && extApi.storage && extApi.storage.local
      );
      rememberExpandedToggle.addEventListener("change", () =>
        saveRememberExpanded(
          extApi && extApi.storage && extApi.storage.local,
          Boolean(rememberExpandedToggle.checked)
        )
      );
    }

    listEl.addEventListener("keydown", (event) => {
      const visibleFolders = getVisibleFolders(currentFolderTree, expandedFolders);
      if (!visibleFolders.length) return undefined;
      const currentIdx = Math.max(
        0,
        visibleFolders.findIndex((f) => f.id === selectedFolderId)
      );
      const currentFolder = visibleFolders[currentIdx];

      if (event.key === "ArrowRight" && currentFolder) {
        if (currentFolder.children && currentFolder.children.length > 0) {
          if (typeof event.preventDefault === "function") {
            event.preventDefault();
          }
          if (!expandedFolders.has(currentFolder.id)) {
            setFolderExpanded(currentFolder.id, true);
            return undefined;
          }
          return handleSelectionChange(currentFolder.children[0].id);
        }
        return undefined;
      }

      if (event.key === "ArrowLeft" && currentFolder) {
        if (
          currentFolder.children &&
          currentFolder.children.length > 0 &&
          expandedFolders.has(currentFolder.id)
        ) {
          if (typeof event.preventDefault === "function") {
            event.preventDefault();
          }
          setFolderExpanded(currentFolder.id, false);
          return undefined;
        }
        if (currentFolder.ancestorIds && currentFolder.ancestorIds.length > 0) {
          if (typeof event.preventDefault === "function") {
            event.preventDefault();
          }
          return handleSelectionChange(
            currentFolder.ancestorIds[currentFolder.ancestorIds.length - 1]
          );
        }
        return undefined;
      }

      let nextIdx = -1;
      if (event.key === "ArrowDown") {
        nextIdx = Math.min(visibleFolders.length - 1, currentIdx + 1);
      } else if (event.key === "ArrowUp") {
        nextIdx = Math.max(0, currentIdx - 1);
      } else if (event.key === "Home") {
        nextIdx = 0;
      } else if (event.key === "End") {
        nextIdx = visibleFolders.length - 1;
      }
      if (nextIdx >= 0 && nextIdx !== currentIdx) {
        if (typeof event.preventDefault === "function") {
          event.preventDefault();
        }
        return handleSelectionChange(visibleFolders[nextIdx].id);
      }
      return undefined;
    });

    if (resetButton) {
      resetButton.addEventListener("click", () => handleSelectionChange(DEFAULT_FOLDER_ID));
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
        if (area !== "local") return;
        if (changes[STORAGE_FOLDER_ID_KEY]) {
          const nextId = changes[STORAGE_FOLDER_ID_KEY].newValue || DEFAULT_FOLDER_ID;
          selectedFolderId = resolveEffectiveFolderId(currentFolders, nextId);
          updateSelectedListOption(listEl, selectedFolderId);
          updateResetState(selectedFolderId);
        }
        if (changes[STORAGE_REMEMBER_EXPANDED_KEY] && rememberExpandedToggle) {
          const nextVal = changes[STORAGE_REMEMBER_EXPANDED_KEY].newValue;
          rememberExpandedToggle.checked =
            typeof nextVal === "boolean" ? nextVal : DEFAULT_REMEMBER_EXPANDED;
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
      STORAGE_REMEMBER_EXPANDED_KEY,
      DEFAULT_REMEMBER_EXPANDED,
      buildFolderTree,
      collectBookmarkFolders,
      resolveEffectiveFolderId,
      populateFolderList,
      updateSelectedListOption,
      loadSelectedFolderId,
      saveSelectedFolderId,
      loadRememberExpanded,
      saveRememberExpanded,
      initOptions
    };
  }
})();
