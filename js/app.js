/**
 * 特殊属性装备 · 页面渲染与交互
 * 依赖：window.SPECIAL_EQUIPMENT_DATA（数据）、window.QSQuery（查询核心）、window.QSEquipmentCompare（装备对比）
 */
(function () {
  "use strict";

  const DATA = window.SPECIAL_EQUIPMENT_DATA;
  const Q = window.QSQuery;
  const EQUIP_COMPARE = window.QSEquipmentCompare;
  const EQUIP_FORGING = window.EquipmentForging;
  const ITEM_NAV = window.ItemNavigation;
  const FDATA = window.FORGING_DATA;
  const FORG = window.FORGING;
  const DROP_DATA = window.DROP_DATA;
  const DROPS = window.DROPS;
  const PROG = window.PROGRESS;
  const PROG_STORE_KEY = "qinshi_forging_progress_v1";
  const progressEquipmentCatalog = EQUIP_FORGING.buildProgressEquipmentCatalog(FDATA.items, DATA.items);
  const sharedForgingSearch = EQUIP_FORGING.createSharedForgingSearchContext(progressEquipmentCatalog);
  const ATLAS_DATA = window.ATLAS_DATA;
  const ATLAS = window.ATLAS;
  const QUIZ_DATA = window.QUIZ_DATA;
  const QUIZ = window.QUIZ;
  const UI_PERFORMANCE = window.UI_PERFORMANCE;
  const ZHULU = window.ZHULU;
  const ZHULU_UI = window.ZHULU_UI;
  const ACCOUNT_STORAGE = window.QinshiAccounts;
  const ATLAS_LEVELS_KEY = "qinshi_atlas_levels_v1";
  const ATLAS_TARGET_LEVEL_KEY = "qinshi_atlas_target_level_v1";
  const ATLAS_FAVORITES_KEY = "qinshi_atlas_favorites_v1";
  const ATLAS_INVENTORY_KEY = "qinshi_atlas_inventory_v1";
  const ATLAS_PINS_KEY = "qinshi_atlas_pins_v1";
  const EQUIPMENT_FAVORITES_KEY = "qinshi_equipment_favorites_v1";
  const EQUIPMENT_FAVORITES_CATEGORY = "收藏装备";
  const QUIZ_STORE_KEY = "qinshi_quiz_items_v1";
  const PARTITION_TITLES = {
    atlas: "图鉴",
    drops: "关卡掉落",
    equipment: "装备属性",
    forbidden: "禁地魂店",
    "secret-realm": "秘境",
    forging: "锻造",
    inscription: "铭文",
    "machine-beasts": "机关兽",
    pilots: "机师",
    tactics: "兵法",
    "battle-box-pill-pouch": "战匣丹囊",
    "wooden-man-alley": "木人巷",
    formations: "合阵",
    "six-halls": "六堂",
    quiz: "答题",
    loulan: "楼兰棋阵",
    zhulu: "逐鹿",
    settings: "设置",
    "other-reference": "其他资料"
  };

  const state = {
    search: "", category: null, main: null, showMain: false, filters: [], sortAttr: null, valueSource: "max", activated: false,
    favorites: loadEquipmentFavorites(),
    favoritesOnly: false,
    comparison: { itemIds: [], group: null, tier: "红金", dimensions: [], expanded: false, started: false }
  };
  const forgeState = { mode: "main", query: "" };
  const equipmentRefresh = UI_PERFORMANCE.createRefreshQueue(apply);
  const atlasRefresh = UI_PERFORMANCE.createRefreshQueue(applyAtlas);
  const forgingRefresh = UI_PERFORMANCE.createRefreshQueue(applyForging);
  const progressRefresh = UI_PERFORMANCE.createRefreshQueue(applyProgressSearch);
  const dropsRefresh = UI_PERFORMANCE.createRefreshQueue(applyDrops);
  const quizRefresh = UI_PERFORMANCE.createRefreshQueue(applyQuiz);
  const equipmentMobileQuery = window.matchMedia("(max-width: 1024px)");
  let activeBookDetail = null;
  let forgeReturnSession = null;
  let progressReturnSession = null;
  let zhuluJumpSession = null;
  let dropJumpSession = null;
  let dropActionItem = "";
  let dropActionTrigger = null;
  const itemNavigationStack = ITEM_NAV ? ITEM_NAV.createStack() : null;
  let itemMenuContext = null;
  let itemNavigationRequest = 0;
  let navigationIntent = 0;
  let switchPartition = function () {};

  const el = {
    search: document.getElementById("search"),
    categoryBtns: document.getElementById("category-filter"),
    mainBtns: document.getElementById("main-filter"),
    showMain: document.getElementById("show-main-attribute"),
    chips: document.getElementById("chips"),
    sortPanel: document.getElementById("sort-panel"),
    sortAttrBtns: document.getElementById("sort-attr"),
    sortTierBtns: document.getElementById("sort-tier"),
    pageTitle: document.getElementById("page-title"),
    results: document.getElementById("results"),
    tableWrap: document.getElementById("table-wrap"),
    cards: document.getElementById("cards"),
    empty: document.getElementById("empty"),
    clearAll: document.getElementById("clear-all"),
    emptyClear: document.getElementById("empty-clear"),
    comparePanel: document.getElementById("equipment-compare-panel"),
    compareToggle: document.getElementById("equipment-compare-toggle"),
    compareBody: document.getElementById("equipment-compare-body"),
    compareSelected: document.getElementById("equipment-compare-selected"),
    compareControls: document.getElementById("equipment-compare-controls"),
    compareMessage: document.getElementById("equipment-compare-message"),
    compareResult: document.getElementById("equipment-compare-result"),
    bookDetailPopover: document.getElementById("book-detail-popover"),
    bookDetailTitle: document.getElementById("book-detail-popover-title"),
    bookDetailBody: document.getElementById("book-detail-popover-body"),
    bookDetailClose: document.querySelector(".book-detail-close"),
    error: document.getElementById("data-error"),
    forgeMode: document.getElementById("forge-mode"),
    forgeSearch: document.getElementById("forge-search"),
    forgeResults: document.getElementById("forge-results"),
    forgeSummaryHead: document.getElementById("forging-summary-head"),
    forgeSummary: document.getElementById("forging-summary"),
    dropSearch: document.getElementById("drop-search"),
    dropDefaultOrange: document.getElementById("drop-default-orange"),
    dropResults: document.getElementById("drop-results"),
    dropPartition: document.getElementById("partition-drops"),
    itemNavigationMenu: document.getElementById("item-navigation-menu"),
    itemNavigationTitle: document.getElementById("item-navigation-title"),
    itemNavigationActions: document.getElementById("item-navigation-actions"),
    itemNavigationClose: document.getElementById("item-navigation-close"),
    forgeView: document.getElementById("forge-view"),
    forgeQuery: document.getElementById("forge-query"),
    forgeProgress: document.getElementById("forge-progress"),
    progAddDisciple: document.getElementById("prog-add-disciple"),
    progSaveTip: document.getElementById("prog-save-tip"),
    progSearch: document.getElementById("prog-search"),
    progSearchResults: document.getElementById("prog-search-results"),
    progPager: document.getElementById("prog-pager"),
    progPrev: document.getElementById("prog-prev"),
    progNext: document.getElementById("prog-next"),
    progPageTitle: document.getElementById("prog-page-title"),
    progReorderToggle: document.getElementById("prog-reorder-toggle"),
    progReorderPanel: document.getElementById("prog-reorder-panel"),
    progReorderList: document.getElementById("prog-reorder-list"),
    progReorderTip: document.getElementById("prog-reorder-tip"),
    progReorderSave: document.getElementById("prog-reorder-save"),
    progReorderCancel: document.getElementById("prog-reorder-cancel"),
    progOverall: document.getElementById("prog-overall"),
    progDisciples: document.getElementById("prog-disciples"),
    atlasTabs: document.getElementById("atlas-tabs"),
    atlasSearchField: document.getElementById("atlas-search-field"),
    atlasSearch: document.getElementById("atlas-search"),
    atlasLevelMin: document.getElementById("atlas-level-min"),
    atlasLevelMax: document.getElementById("atlas-level-max"),
    atlasTargetLevel: document.getElementById("atlas-target-level"),
    atlasFavoriteTypeWrap: document.getElementById("atlas-favorite-type-wrap"),
    atlasFavoriteType: document.getElementById("atlas-favorite-type"),
    atlasSoulFilter: document.getElementById("atlas-soul-filter"),
    atlasEquipmentFilter: document.getElementById("atlas-equipment-filter"),
    atlasNoteFilter: document.getElementById("atlas-note-filter"),
    atlasNoteToggle: document.getElementById("atlas-note-toggle"),
    atlasNoteMenu: document.getElementById("atlas-note-menu"),
    atlasSortField: document.getElementById("atlas-sort-field"),
    atlasSortDirectionWrap: document.getElementById("atlas-sort-direction-wrap"),
    atlasSortDirection: document.getElementById("atlas-sort-direction"),
    atlasFilterClear: document.getElementById("atlas-filter-clear"),
    atlasUpgradeSummary: document.getElementById("atlas-upgrade-summary"),
    atlasResults: document.getElementById("atlas-results"),
    quizSearch: document.getElementById("quiz-search"),
    quizResults: document.getElementById("quiz-results")
  };
  el.itemNavigationReturns = Array.from(document.querySelectorAll("[data-item-navigation-return]"));

  const progState = {
    view: "query",
    page: 0,
    query: "",
    familyKey: null,
    disciples: loadProgress()
  };
  const progReorderState = { active: false, draft: [], selectedId: null };
  const PROG_CAT_ORDER = ["武器", "盔甲", "首饰", "典籍"];
  const atlasState = {
    activated: false,
    tab: "全部",
    query: "",
    searchField: "all",
    levelMin: 0,
    levelMax: 20,
    targetLevel: loadAtlasTargetLevel(),
    favorites: loadAtlasFavorites(),
    pins: loadAtlasPins(),
    levels: loadAtlasLevels(),
    inventory: loadAtlasInventory(),
    favoriteType: "all",
    soulFilter: "all",
    equipmentFilter: "all",
    noteSources: [],
    sortField: "default",
    sortDirection: "asc",
    exactQuery: null,
    inventoryEditingId: "",
    inventoryDraft: null,
    inventoryError: ""
  };
  const quizState = { query: "", items: loadQuizItems() };
  let atlasLevelCommitInProgress = false;
  let atlasPointerDown = false;
  let atlasDeferredLevelRender = null;
  const atlasRenderedMarkup = new WeakMap();
  let forgingViewRendered = false;

  function initManualNumberInputs() {
    document.addEventListener("keydown", (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "number") return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") event.preventDefault();
    });

    document.addEventListener("wheel", (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "number") return;
      if (document.activeElement === input) input.blur();
    }, { capture: true, passive: true });
  }

  function init() {
    initManualNumberInputs();
    bindTabs();
    initMobileDisclosures();
    initForging();
    initDrops();
    initProgress();
    initAtlas();
    initQuiz();
    if (window.FORBIDDEN_UI) window.FORBIDDEN_UI.init();
    if (window.SOUL_SHOP_UI) window.SOUL_SHOP_UI.init();
    initItemNavigation();
    if (window.FORMATIONS_UI) window.FORMATIONS_UI.init();
    if (!DATA || !Q || !EQUIP_COMPARE) {
      el.error.hidden = false;
      return;
    }
    renderCategoryButtons();
    renderChips();
    bindEvents();
    apply();
  }

  function bindMobileDisclosure(toggleId, contentId) {
    const toggle = document.getElementById(toggleId);
    const content = document.getElementById(contentId);
    if (!toggle || !content) return;
    const mobileQuery = window.matchMedia("(max-width: 767px), (max-width: 932px) and (max-height: 500px) and (orientation: landscape)");
    let mobileExpanded = false;

    function sync() {
      const collapsed = mobileQuery.matches && !mobileExpanded;
      content.classList.toggle("is-collapsed", collapsed);
      toggle.setAttribute("aria-expanded", String(!collapsed));
      const marker = toggle.querySelector("[aria-hidden='true']");
      if (marker) marker.textContent = collapsed ? "▾" : "▴";
    }

    toggle.addEventListener("click", function () {
      mobileExpanded = !mobileExpanded;
      sync();
    });
    if (typeof mobileQuery.addEventListener === "function") mobileQuery.addEventListener("change", sync);
    else if (typeof mobileQuery.addListener === "function") mobileQuery.addListener(sync);
    sync();
  }

  function initMobileDisclosures() {
    bindMobileDisclosure("equipment-advanced-toggle", "equipment-advanced-content");
    bindMobileDisclosure("atlas-advanced-toggle", "atlas-advanced-content");
  }

  function captureEquipmentView() {
    return {
      search: state.search,
      category: state.category,
      favoritesOnly: state.favoritesOnly,
      main: state.main,
      showMain: state.showMain,
      filters: state.filters.slice(),
      sortAttr: state.sortAttr,
      valueSource: state.valueSource,
      activated: state.activated,
      comparison: JSON.parse(JSON.stringify(state.comparison))
    };
  }

  function restoreEquipmentView(view) {
    state.search = view.search || "";
    state.category = view.category === undefined ? null : view.category;
    state.favoritesOnly = Boolean(view.favoritesOnly);
    state.main = view.main === undefined ? null : view.main;
    state.showMain = Boolean(view.showMain);
    state.filters = Array.isArray(view.filters) ? view.filters.slice() : [];
    state.sortAttr = view.sortAttr || null;
    state.valueSource = view.valueSource || "max";
    state.activated = Boolean(view.activated);
    state.comparison = view.comparison ? JSON.parse(JSON.stringify(view.comparison)) : state.comparison;
    el.search.value = state.search;
  }

  function captureProgressView() {
    return {
      view: progState.view,
      page: progState.page,
      query: progState.query,
      familyKey: progState.familyKey,
      searchValue: el.progSearch.value
    };
  }

  function restoreProgressView(view) {
    const saved = view || {};
    progState.view = saved.view || "progress";
    progState.page = Number.isInteger(saved.page) ? saved.page : 0;
    progState.query = saved.query || "";
    progState.familyKey = saved.familyKey || null;
    el.progSearch.value = saved.searchValue === undefined ? progState.query : saved.searchValue;
  }

  function captureAtlasQueryView() {
    return {
      activated: atlasState.activated,
      tab: atlasState.tab,
      query: atlasState.query,
      searchField: atlasState.searchField,
      levelMin: atlasState.levelMin,
      levelMax: atlasState.levelMax,
      favoriteType: atlasState.favoriteType,
      soulFilter: atlasState.soulFilter,
      equipmentFilter: atlasState.equipmentFilter,
      noteSources: atlasState.noteSources.slice(),
      sortField: atlasState.sortField,
      sortDirection: atlasState.sortDirection,
      exactQuery: atlasState.exactQuery ? cloneNavigationValue(atlasState.exactQuery) : null
    };
  }

  function restoreAtlasQueryView(view) {
    const saved = view || {};
    atlasState.activated = Boolean(saved.activated);
    atlasState.tab = saved.tab || "全部";
    atlasState.query = saved.query || "";
    atlasState.searchField = saved.searchField || "all";
    atlasState.levelMin = Number.isFinite(Number(saved.levelMin)) ? Number(saved.levelMin) : 0;
    atlasState.levelMax = Number.isFinite(Number(saved.levelMax)) ? Number(saved.levelMax) : 20;
    atlasState.favoriteType = saved.favoriteType || "all";
    atlasState.soulFilter = saved.soulFilter || "all";
    atlasState.equipmentFilter = saved.equipmentFilter || "all";
    atlasState.noteSources = Array.isArray(saved.noteSources) ? saved.noteSources.slice() : [];
    atlasState.sortField = saved.sortField || "default";
    atlasState.sortDirection = saved.sortDirection || "asc";
    atlasState.exactQuery = saved.exactQuery ? cloneNavigationValue(saved.exactQuery) : null;
    el.atlasSearch.value = atlasState.query;
  }

  function captureForgingView() {
    return {
      view: progState.view,
      sharedSearch: sharedForgingSearch.capture(),
      progress: captureProgressView(),
      query: {
        mode: forgeState.mode,
        value: forgeState.query,
        searchValue: el.forgeSearch.value
      }
    };
  }

  function restoreForgingView(view) {
    const saved = view || {};
    sharedForgingSearch.restore(saved.sharedSearch);
    restoreProgressView(saved.progress || { view: saved.view });
    progState.view = saved.view || progState.view;
    const query = saved.query || {};
    forgeState.mode = query.mode || "main";
    forgeState.query = query.value || "";
    el.forgeSearch.value = query.searchValue === undefined ? forgeState.query : query.searchValue;
    applyForgeView();
    if (progState.view === "progress") applyProgressSearch();
    else applyForging();
  }

  function applySharedForgingSearch(view, shared) {
    const targetView = view || progState.view;
    const context = shared || sharedForgingSearch.capture();
    if (!context.active) return;
    if (targetView === "progress") {
      progState.page = 0;
      progState.query = context.query;
      progState.familyKey = context.familyKey;
      el.progSearch.value = context.query;
      return;
    }
    forgeState.query = context.query;
    el.forgeSearch.value = context.query;
  }

  function syncSharedForgingSearchFrom(view) {
    const current = sharedForgingSearch.capture();
    if (!current.active) return current;
    const keyword = view === "progress" ? el.progSearch.value : el.forgeSearch.value;
    return sharedForgingSearch.update(keyword);
  }

  function cloneNavigationValue(value) {
    return JSON.parse(JSON.stringify(value == null ? {} : value));
  }

  function navigationFingerprintView(value) {
    function stripScroll(entry) {
      if (Array.isArray(entry)) return entry.map(stripScroll);
      if (!entry || typeof entry !== "object") return entry;
      return Object.keys(entry).reduce((result, key) => {
        if (!/scroll/i.test(key)) result[key] = stripScroll(entry[key]);
        return result;
      }, {});
    }
    return stripScroll(cloneNavigationValue(value));
  }

  function captureDropView() {
    return { query: el.dropSearch ? el.dropSearch.value : "" };
  }

  function restoreDropView(view) {
    if (el.dropSearch) el.dropSearch.value = view && view.query || "";
    applyDrops();
  }

  function applyEquipmentNavigation(item) {
    restoreEquipmentView(EQUIP_FORGING.buildReverseEquipmentView(captureEquipmentView(), item.equipmentName));
    apply();
    return captureEquipmentView();
  }

  function applyForgingNavigation(item, options) {
    const target = options || {};
    const shared = sharedForgingSearch.activate(item.forgeKey);
    if (target.view === "progress") {
      progState.view = "progress";
      applySharedForgingSearch("progress", shared);
      applyForgeView();
      applyProgressSearch();
    } else {
      progState.view = "query";
      forgeState.mode = target.mode || "main";
      applySharedForgingSearch("query", shared);
      applyForgeView();
      applyForging();
    }
    return captureForgingView();
  }

  function applyAtlasNavigation(item) {
    atlasState.activated = true;
    atlasState.tab = "全部";
    atlasState.exactQuery = item.atlasExact ? cloneNavigationValue(item.atlasExact) : null;
    atlasState.query = atlasState.exactQuery
      ? (atlasState.exactQuery.names.length ? atlasState.exactQuery.names.join("＋") : atlasState.exactQuery.label)
      : item.forgeKey;
    atlasState.searchField = "all";
    atlasState.levelMin = 0;
    atlasState.levelMax = 20;
    atlasState.favoriteType = "all";
    atlasState.soulFilter = "all";
    atlasState.equipmentFilter = "all";
    atlasState.noteSources = [];
    atlasState.sortField = "default";
    atlasState.sortDirection = "asc";
    el.atlasSearch.value = atlasState.query;
    applyAtlas();
    return captureAtlasQueryView();
  }

  function normalizeAtlasExactName(name) {
    return String(name == null ? "" : name).trim().toLowerCase().replace(/[\s·•・]/g, "");
  }

  function filterAtlasExactItems(items) {
    if (!atlasState.exactQuery) return items;
    const targets = Array.isArray(atlasState.exactQuery.names) ? atlasState.exactQuery.names : [];
    const names = new Set(targets.map(normalizeAtlasExactName).filter(Boolean));
    if (!names.size) return [];
    return items.filter((item) => names.has(normalizeAtlasExactName(item && item.name)));
  }

  function atlasExactQueryStatusHtml(items) {
    if (!atlasState.exactQuery) return "";
    const targets = Array.isArray(atlasState.exactQuery.names) ? atlasState.exactQuery.names : [];
    const found = new Set((ATLAS_DATA.items || []).map((item) => normalizeAtlasExactName(item && item.name)));
    const namesHtml = targets.length
      ? targets.map((name) => {
        const missing = !found.has(normalizeAtlasExactName(name));
        return `<strong${missing ? ' class="is-missing"' : ""}>${escapeHtml(name)}</strong>`;
      }).join("、")
      : `<strong class="is-missing">${escapeHtml(atlasState.exactQuery.label || atlasState.query)}</strong>`;
    return `<div class="atlas-exact-query-status">精确查询：${namesHtml}${items.length ? "" : "（未找到图鉴）"}</div>`;
  }

  function applyDropQueryNavigation(item) {
    el.dropSearch.value = item.forgeKey;
    applyDrops();
    return captureDropView();
  }

  function capturePartitionView(partition) {
    if (partition === "equipment") return captureEquipmentView();
    if (partition === "forging") return captureForgingView();
    if (partition === "atlas") return captureAtlasQueryView();
    if (partition === "other-reference" && window.OTHER_REFERENCE_UI) return window.OTHER_REFERENCE_UI.captureView(window);
    if (partition === "drops") return captureDropView();
    if (partition === "forbidden" && window.SOUL_SHOP_UI && window.SOUL_SHOP_UI.active()) return window.SOUL_SHOP_UI.captureView();
    if (partition === "forbidden" && window.FORBIDDEN_UI) return window.FORBIDDEN_UI.captureView();
    if (partition === "machine-beasts" && window.MACHINE_BEAST_UI) return window.MACHINE_BEAST_UI.captureView();
    if (partition === "wooden-man-alley" && window.WOODEN_MAN_ALLEY_UI) return window.WOODEN_MAN_ALLEY_UI.captureView();
    if (partition === "secret-realm" && window.SECRET_REALM_UI) return window.SECRET_REALM_UI.captureView();
    if (partition === "zhulu" && ZHULU_UI) return ZHULU_UI.captureView();
    return {};
  }

  function restorePartitionView(partition, view, afterRestore) {
    if (partition === "equipment") {
      restoreEquipmentView(view);
      apply();
    } else if (partition === "forging") {
      restoreForgingView(view);
    } else if (partition === "atlas") {
      restoreAtlasQueryView(view);
      applyAtlas();
    } else if (partition === "other-reference" && window.OTHER_REFERENCE_UI) {
      window.OTHER_REFERENCE_UI.restoreView(window, view);
    } else if (partition === "drops") {
      restoreDropView(view);
    } else if (partition === "forbidden" && window.FORBIDDEN_UI) {
      if (window.SOUL_SHOP_UI) {
        if (view && view.soulShop) { window.SOUL_SHOP_UI.restoreView(view, afterRestore); return; }
        window.SOUL_SHOP_UI.show('forbidden', false);
      }
      window.FORBIDDEN_UI.restoreView(view, afterRestore);
      return;
    } else if (partition === "machine-beasts" && window.MACHINE_BEAST_UI) {
      window.MACHINE_BEAST_UI.restoreView(view);
    } else if (partition === "wooden-man-alley" && window.WOODEN_MAN_ALLEY_UI) {
      window.WOODEN_MAN_ALLEY_UI.restoreView(view);
    } else if (partition === "secret-realm" && window.SECRET_REALM_UI) {
      window.SECRET_REALM_UI.restoreView(view);
    } else if (partition === "zhulu" && ZHULU_UI) {
      ZHULU_UI.restoreView(view);
    }
    if (typeof afterRestore === "function") afterRestore();
  }

  function applyPartitionNavigation(partition, item, options) {
    if (partition === "equipment") return applyEquipmentNavigation(item);
    if (partition === "forging") return applyForgingNavigation(item, options);
    if (partition === "atlas") return applyAtlasNavigation(item);
    if (partition === "drops") return applyDropQueryNavigation(item);
    if (partition === "forbidden" && window.FORBIDDEN_UI) {
      if (window.SOUL_SHOP_UI) window.SOUL_SHOP_UI.show('forbidden', false);
      return window.FORBIDDEN_UI.applyNavigationQuery(item.forgeKey);
    }
    if (partition === "machine-beasts" && window.MACHINE_BEAST_UI) return window.MACHINE_BEAST_UI.applyNavigationQuery(item.machineBeastName || item.forgeKey);
    if (partition === "zhulu" && ZHULU_UI) return ZHULU_UI.applyNavigationQuery(item.forgeKey);
    return capturePartitionView(partition);
  }

  function navigationTarget(source, action) {
    if (action === "forging-progress") return { partition: "forging", view: "progress" };
    if (action === "forging") {
      return source === "equipment"
        ? { partition: "forging", view: "query", mode: "main" }
        : { partition: "forging", view: "progress" };
    }
    return { partition: action };
  }

  function closeItemNavigationMenu(restoreFocus) {
    if (!el.itemNavigationMenu || el.itemNavigationMenu.hidden) return;
    el.itemNavigationMenu.hidden = true;
    el.itemNavigationMenu.style.left = "";
    el.itemNavigationMenu.style.top = "";
    if (restoreFocus && itemMenuContext && itemMenuContext.trigger && typeof itemMenuContext.trigger.focus === "function") {
      itemMenuContext.trigger.focus();
    }
    itemMenuContext = null;
  }

  function openItemNavigationMenu(source, itemName, trigger, navigationName) {
    if (!ITEM_NAV || !el.itemNavigationMenu || !trigger) return;
    const actions = ITEM_NAV.actionsForSource(source);
    if (!actions.length) return;
    itemMenuContext = { source: source, itemName: navigationName || itemName, displayName: itemName, trigger: trigger,
      scrollX: window.scrollX, scrollY: window.scrollY };
    el.itemNavigationTitle.textContent = itemName;
    el.itemNavigationActions.innerHTML = actions.map((action) =>
      `<button type="button" class="seg" data-item-navigation-action="${escapeHtml(action.id)}">${escapeHtml(action.label)}</button>`
    ).join("");
    el.itemNavigationMenu.hidden = false;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(340, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
    el.itemNavigationMenu.style.width = width + "px";
    el.itemNavigationMenu.style.left = left + "px";
    const top = Math.min(rect.bottom + 8, window.innerHeight - el.itemNavigationMenu.offsetHeight - 12);
    el.itemNavigationMenu.style.top = Math.max(12, top) + "px";
    const first = el.itemNavigationActions.querySelector("button");
      if (first) first.focus({ preventScroll: true });
  }

  function updateItemNavigationReturn() {
    if (!el.itemNavigationReturns) return;
    el.itemNavigationReturns.forEach((banner) => { banner.hidden = true; });
    if (!itemNavigationStack) return;
    const frame = itemNavigationStack.peek();
    if (!frame) return;
    const banner = el.itemNavigationReturns.find((entry) => entry.dataset.itemNavigationReturn === frame.destinationPartition);
    if (!banner) return;
    const sourceTitle = frame.sourcePartition === "other-reference" && frame.sourceView.section === "origins"
      ? "橙弟子来源" : PARTITION_TITLES[frame.sourcePartition] || "上一页";
    const context = banner.querySelector("[data-item-navigation-context]");
    const button = banner.querySelector("[data-item-navigation-back]");
    if (context) context.textContent = `由${sourceTitle}查询：${frame.item.clickedName}`;
    if (button) button.textContent = `返回${sourceTitle}`;
    banner.hidden = false;
  }

  function clearItemNavigation() {
    itemNavigationRequest += 1;
    if (itemNavigationStack) itemNavigationStack.clear();
    sharedForgingSearch.deactivate();
    updateItemNavigationReturn();
    closeItemNavigationMenu(false);
  }

  async function navigateResolvedItem(sourcePartition, target, item) {
    if (!ITEM_NAV || !itemNavigationStack) return;
    if (!item || !target.partition) return;
    const navigationRequest = ++itemNavigationRequest;
    const intent = ++navigationIntent;
    const sourceView = capturePartitionView(sourcePartition);
    if (window.QinshiPartitionLoader) {
      try { await window.QinshiPartitionLoader.ensure(target.partition); }
      catch (error) { window.alert(error.message); return; }
      if (navigationRequest !== itemNavigationRequest || intent !== navigationIntent) return;
      const sourcePanel = document.getElementById("partition-" + sourcePartition);
      if (sourcePanel && sourcePanel.hidden) return;
    }
    const destinationViewBeforeJump = capturePartitionView(target.partition);
    const sourceScrollY = window.scrollY;
    switchPartition(target.partition, { source: "item-navigation", preserveEquipment: true, _requestIntent: intent });
    const destinationAppliedView = applyPartitionNavigation(target.partition, item, target);
    itemNavigationStack.push({
      sourcePartition: sourcePartition,
      sourceView: sourceView,
      sourceScrollY: sourceScrollY,
      destinationPartition: target.partition,
      destinationViewBeforeJump: destinationViewBeforeJump,
      destinationAppliedFingerprint: ITEM_NAV.captureFingerprint(navigationFingerprintView(destinationAppliedView)),
      item: item
    });
    updateItemNavigationReturn();
    requestAnimationFrame(function () {
      const banner = el.itemNavigationReturns.find((entry) => entry.dataset.itemNavigationReturn === target.partition);
      if (banner) banner.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function navigateItem(source, action, clickedName, displayName) {
    if (!ITEM_NAV || !itemNavigationStack) return;
    const item = ITEM_NAV.resolveItem(clickedName, DATA.items, FDATA.items);
    const target = navigationTarget(source, action);
    if (item && displayName) item.clickedName = displayName;
    navigateResolvedItem(source === "drops" ? "drops" : source, target, item);
  }

  async function returnFromItemNavigation() {
    if (!ITEM_NAV || !itemNavigationStack) return;
    const frame = itemNavigationStack.pop();
    if (!frame) return;
    const currentDestinationView = capturePartitionView(frame.destinationPartition);
    const unchanged = frame.destinationAppliedFingerprint === ITEM_NAV.captureFingerprint(navigationFingerprintView(currentDestinationView));
    if (unchanged && frame.destinationPartition !== frame.sourcePartition) {
      restorePartitionView(frame.destinationPartition, frame.destinationViewBeforeJump);
    }
    let sourceView = frame.sourceView;
    if (!unchanged && frame.destinationPartition === "forging" && frame.sourcePartition === "forging") {
      sourceView = cloneNavigationValue(frame.sourceView);
      sourceView.progress = cloneNavigationValue(currentDestinationView.progress);
    }
    if (await switchPartition(frame.sourcePartition, { source: "item-navigation-return", preserveEquipment: true }) === false) return;
    restorePartitionView(frame.sourcePartition, sourceView, function () {
      if (frame.sourcePartition === "forbidden" && !sourceView.soulShop && window.FORBIDDEN_UI && typeof window.FORBIDDEN_UI.restoreScrollPosition === "function") {
        window.FORBIDDEN_UI.restoreScrollPosition(sourceView.scrollPosition, frame.sourceScrollY);
        return;
      }
      requestAnimationFrame(function () {
        window.scrollTo({ top: Number(frame.sourceScrollY) || 0, behavior: "auto" });
      });
    });
    updateItemNavigationReturn();
  }

  function initItemNavigation() {
    if (!ITEM_NAV || !el.itemNavigationMenu) return;
    document.addEventListener("qinshi:item-menu", function (event) {
      const detail = event.detail || {};
      openItemNavigationMenu(detail.source, detail.itemName, detail.trigger);
    });
    document.addEventListener("click", function (event) {
      const back = event.target.closest("[data-item-navigation-back]");
      if (back) {
        returnFromItemNavigation();
        return;
      }
      const action = event.target.closest("[data-item-navigation-action]");
      if (action && itemMenuContext) {
        const context = itemMenuContext;
        const actionName = action.dataset.itemNavigationAction;
        closeItemNavigationMenu(false);
        if (actionName === "seasons" && context.source === "zhulu" && ZHULU_UI) {
          ZHULU_UI.applyNavigationQuery(context.itemName);
          return;
        }
        navigateItem(context.source, actionName, context.itemName, context.displayName);
        return;
      }
      if (event.target.closest("#item-navigation-close")) {
        closeItemNavigationMenu(true);
        return;
      }
      const trigger = event.target.closest("[data-item-menu-source]");
      if (trigger) {
        openItemNavigationMenu(trigger.dataset.itemMenuSource, trigger.dataset.itemName, trigger);
        return;
      }
      const dropItem = event.target.closest("#partition-drops [data-drop-item]");
      if (dropItem) {
        openItemNavigationMenu("drops", dropItem.dataset.dropItem, dropItem);
        return;
      }
      if (event.target.closest("[data-forbidden-name-action]")) return;
      if (event.target.closest("[data-zhulu-book]")) return;
      if (!event.target.closest("#item-navigation-menu")) closeItemNavigationMenu(false);
    });
    document.addEventListener("qinshi:forbidden-navigate", function (event) {
      const detail = event.detail || {};
      if (!detail.trigger || !detail.kind) return;
      if (detail.kind === "equipment") {
        openItemNavigationMenu("forbidden", detail.label || detail.name, detail.trigger, detail.name);
        return;
      }
      if (detail.kind === "disciple") {
        navigateResolvedItem("forbidden", { partition: "atlas" }, {
          clickedName: detail.label || detail.name,
          forgeKey: detail.name,
          equipmentName: detail.name,
          familyKey: detail.name,
          atlasExact: {
            label: detail.label || detail.name,
            names: Array.isArray(detail.targets) ? detail.targets.slice() : []
          }
        });
        return;
      }
      if (detail.kind === "machine-beast") {
        navigateResolvedItem("forbidden", { partition: "machine-beasts" }, {
          clickedName: detail.label || detail.name,
          forgeKey: detail.name,
          equipmentName: detail.name,
          familyKey: detail.name,
          machineBeastName: detail.name
        });
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeItemNavigationMenu(true);
    });
    window.addEventListener("resize", function () { closeItemNavigationMenu(false); });
    window.addEventListener("scroll", function (event) {
      if (el.itemNavigationMenu.contains(event.target)) return;
      // A trigger can scroll into view before click; its queued scroll event
      // must not dismiss the menu that was just opened at that same position.
      if (event.target === document && itemMenuContext && window.scrollX === itemMenuContext.scrollX && window.scrollY === itemMenuContext.scrollY) return;
      closeItemNavigationMenu(false);
    }, true);
  }

  function captureDropTargetView(target) {
    return target === "atlas" ? captureAtlasQueryView() : captureForgingView();
  }

  function restoreDropTargetView(target, view) {
    if (target === "atlas") {
      restoreAtlasQueryView(view);
      applyAtlas();
      return;
    }
    restoreForgingView(view);
  }

  function hideDropReturnBanners() {
    [el.dropAtlasReturn, el.dropForgingReturn].forEach((banner) => {
      if (banner) banner.hidden = true;
    });
  }

  function showDropReturnBanner(partition, item) {
    hideDropReturnBanners();
    const banner = partition === "atlas" ? el.dropAtlasReturn : el.dropForgingReturn;
    if (!banner) return;
    const name = banner.querySelector("strong");
    if (name) name.textContent = item;
    banner.hidden = false;
  }

  function clearDropJumpSession() {
    dropJumpSession = null;
    hideDropReturnBanners();
  }

  function captureDropSourceView() {
    return { query: el.dropSearch.value, scrollY: window.scrollY };
  }

  function applyDropNavigationTarget(navigation) {
    if (navigation.target === "atlas") {
      atlasState.activated = true;
      atlasState.tab = "全部";
      atlasState.exactQuery = null;
      atlasState.query = navigation.item;
      atlasState.searchField = "all";
      atlasState.levelMin = 0;
      atlasState.levelMax = 20;
      atlasState.favoriteType = "all";
      atlasState.soulFilter = "all";
      atlasState.equipmentFilter = "all";
      atlasState.noteSources = [];
      atlasState.sortField = "default";
      atlasState.sortDirection = "asc";
      el.atlasSearch.value = navigation.item;
      return;
    }
    if (navigation.view === "progress") {
      progState.view = "progress";
      progState.page = 0;
      progState.query = navigation.item;
      el.progSearch.value = navigation.item;
      return;
    }
    progState.view = "query";
    forgeState.mode = navigation.mode;
    forgeState.query = navigation.item;
    el.forgeSearch.value = navigation.item;
  }

  function openDropTarget(action, item) {
    if (!DROPS) return;
    const navigation = DROPS.resolveNavigationTarget(action, item);
    if (!navigation) return;
    const sourceView = captureDropSourceView();
    const targetView = captureDropTargetView(navigation.target);
    clearDropJumpSession();
    if (zhuluJumpSession) clearZhuluJumpSession();
    invalidateForgeReturnSession("drop-link");
    invalidateProgressReturnSession("drop-link");
    applyDropNavigationTarget(navigation);
    const appliedTargetView = captureDropTargetView(navigation.target);
    dropJumpSession = DROPS.createNavigationSession(navigation.target, sourceView, targetView, appliedTargetView);
    dropJumpSession.item = navigation.item;
    switchPartition(navigation.partition, { source: "drop-link", preserveEquipment: true });
    if (navigation.partition === "atlas") applyAtlas();
    else if (navigation.view === "progress") {
      applyForgeView();
      applyProgressSearch();
    } else {
      applyForgeView();
      applyForging();
    }
    showDropReturnBanner(navigation.partition, navigation.item);
    requestAnimationFrame(function () {
      const banner = navigation.partition === "atlas" ? el.dropAtlasReturn : el.dropForgingReturn;
      if (banner) banner.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function returnFromDropTarget() {
    const session = dropJumpSession;
    if (!session || !DROPS) return;
    const currentTargetView = captureDropTargetView(session.target);
    if (DROPS.shouldRestoreNavigationTarget(session, currentTargetView)) {
      restoreDropTargetView(session.target, session.targetView);
    }
    const sourceView = session.sourceView || {};
    clearDropJumpSession();
    switchPartition("drops", { source: "drop-return", preserveEquipment: true });
    el.dropSearch.value = sourceView.query || "";
    applyDrops();
    requestAnimationFrame(function () {
      window.scrollTo({ top: Number(sourceView.scrollY) || 0, behavior: "auto" });
    });
  }

  function closeDropActionMenu(restoreFocus) {
    if (!el.dropActionMenu || el.dropActionMenu.hidden) return;
    el.dropActionMenu.hidden = true;
    el.dropActionMenu.style.left = "";
    el.dropActionMenu.style.top = "";
    if (restoreFocus && dropActionTrigger && typeof dropActionTrigger.focus === "function") dropActionTrigger.focus();
    dropActionTrigger = null;
    dropActionItem = "";
  }

  function openDropActionMenu(button) {
    dropActionItem = button.dataset.dropItem || "";
    if (!dropActionItem || !el.dropActionMenu) return;
    dropActionTrigger = button;
    el.dropActionTitle.textContent = dropActionItem;
    el.dropActionMenu.hidden = false;
    const rect = button.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
    const top = rect.bottom + 8;
    el.dropActionMenu.style.width = width + "px";
    el.dropActionMenu.style.left = left + "px";
    el.dropActionMenu.style.top = Math.max(12, Math.min(top, window.innerHeight - el.dropActionMenu.offsetHeight - 12)) + "px";
    const first = el.dropActionMenu.querySelector("[data-drop-action]");
    if (first) first.focus();
  }

  function initDropNavigation() {
    if (!DROPS || !el.dropPartition || !el.dropActionMenu) return;
    el.dropPartition.addEventListener("click", function (event) {
      const action = event.target.closest("[data-drop-action]");
      if (action && dropActionItem) {
        const item = dropActionItem;
        closeDropActionMenu(false);
        openDropTarget(action.dataset.dropAction, item);
        return;
      }
      if (event.target.closest("#drop-action-close")) {
        closeDropActionMenu(true);
        return;
      }
      const item = event.target.closest("[data-drop-item]");
      if (item) openDropActionMenu(item);
    });
    [el.dropAtlasReturn, el.dropForgingReturn].forEach((banner) => {
      if (banner) banner.addEventListener("click", function (event) {
        if (event.target.closest("[data-drop-return]")) returnFromDropTarget();
      });
    });
    document.addEventListener("click", function (event) {
      if (el.dropActionMenu.hidden) return;
      if (!event.target.closest("#drop-action-menu") && !event.target.closest("[data-drop-item]")) closeDropActionMenu(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeDropActionMenu(true);
    });
    window.addEventListener("resize", function () { closeDropActionMenu(false); });
    window.addEventListener("scroll", function () { closeDropActionMenu(false); }, true);
  }

  function zhuluTargetPartition(target) {
    return target === "atlas" ? "atlas" : "forging";
  }

  function captureZhuluTargetView(target) {
    return target === "atlas" ? captureAtlasQueryView() : captureProgressView();
  }

  function restoreZhuluTargetView(target, view) {
    if (target === "atlas") {
      restoreAtlasQueryView(view);
      applyAtlas();
      return;
    }
    restoreProgressView(view);
    applyForgeView();
    applyProgressSearch();
  }

  function hideZhuluReturnBanners() {
    [el.zhuluAtlasReturn, el.zhuluForgingReturn].forEach((banner) => {
      if (banner) banner.hidden = true;
    });
  }

  function showZhuluReturnBanner(target, bookName) {
    hideZhuluReturnBanners();
    const banner = target === "atlas" ? el.zhuluAtlasReturn : el.zhuluForgingReturn;
    if (!banner) return;
    const name = banner.querySelector("strong");
    if (name) name.textContent = bookName;
    const options = banner.querySelector(".zhulu-forging-match-options");
    if (options) {
      const matches = EQUIP_FORGING.searchProgressEquipmentCatalog(progressEquipmentCatalog, bookName)
        .filter((item, index, items) => items.findIndex((candidate) => candidate.equipmentName === item.equipmentName) === index)
        .slice(0, 8);
      options.innerHTML = matches.length
        ? '<span>可匹配装备：</span>' + matches.map((item) => `<button type="button" class="link-btn" data-zhulu-progress-choice="${escapeHtml(item.equipmentName)}">${escapeHtml(item.equipmentName)}</button>`).join("")
        : '<span>未找到普通版或神兵版目录结果</span>';
    }
    banner.hidden = false;
  }

  function clearZhuluJumpSession() {
    zhuluJumpSession = null;
    hideZhuluReturnBanners();
  }

  function openZhuluTarget(detail) {
    if (!ZHULU || !ZHULU_UI || !detail || !detail.bookName) return;
    const target = detail.target === "atlas" ? "atlas" : "forging-progress";
    const targetView = captureZhuluTargetView(target);
    clearZhuluJumpSession();
    if (dropJumpSession) clearDropJumpSession();

    if (target === "atlas") {
      atlasState.activated = true;
      atlasState.tab = "全部";
      atlasState.exactQuery = null;
      atlasState.query = detail.bookName;
      atlasState.searchField = "all";
      atlasState.levelMin = 0;
      atlasState.levelMax = 20;
      atlasState.favoriteType = "all";
      atlasState.soulFilter = "all";
      atlasState.equipmentFilter = "all";
      atlasState.noteSources = [];
      atlasState.sortField = "default";
      atlasState.sortDirection = "asc";
      el.atlasSearch.value = detail.bookName;
    } else {
      progState.view = "progress";
      progState.page = 0;
      progState.query = detail.bookName;
      el.progSearch.value = detail.bookName;
    }

    const appliedTargetView = captureZhuluTargetView(target);
    zhuluJumpSession = ZHULU.createJumpSession(target, detail.zhuluView || ZHULU_UI.captureView(), targetView, appliedTargetView);
    zhuluJumpSession.bookName = detail.bookName;
    switchPartition(zhuluTargetPartition(target), { source: "zhulu-link", preserveEquipment: true });
    if (target === "atlas") applyAtlas();
    else {
      applyForgeView();
      applyProgressSearch();
    }
    showZhuluReturnBanner(target, detail.bookName);
    requestAnimationFrame(function () {
      const banner = target === "atlas" ? el.zhuluAtlasReturn : el.zhuluForgingReturn;
      if (banner) banner.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function returnFromZhuluTarget() {
    const session = zhuluJumpSession;
    if (!session || !ZHULU || !ZHULU_UI) return;
    const currentTargetView = captureZhuluTargetView(session.target);
    if (ZHULU.shouldRestoreJumpTarget(session, currentTargetView)) {
      restoreZhuluTargetView(session.target, session.targetView);
    }
    const zhuluView = session.zhuluView;
    clearZhuluJumpSession();
    switchPartition("zhulu", { source: "zhulu-return", preserveEquipment: true });
    ZHULU_UI.restoreView(zhuluView);
  }

  function initZhuluNavigation() {
    if (!ZHULU_UI || !ZHULU) return;
    document.addEventListener("qinshi:zhulu-navigate", function (event) {
      openZhuluTarget(event.detail);
    });
    [el.zhuluAtlasReturn, el.zhuluForgingReturn].forEach((banner) => {
      if (!banner) return;
      banner.addEventListener("click", function (event) {
        const choice = event.target.closest("[data-zhulu-progress-choice]");
        if (choice) {
          progState.page = 0;
          progState.query = choice.dataset.zhuluProgressChoice;
          el.progSearch.value = progState.query;
          applyProgressSearch();
          return;
        }
        if (event.target.closest("[data-zhulu-return]")) returnFromZhuluTarget();
      });
    });
  }

  function invalidateForgeReturnSession(reason) {
    if (forgeReturnSession) forgeReturnSession.valid = false;
    forgeReturnSession = null;
  }

  function invalidateProgressReturnSession(reason) {
    if (progressReturnSession) progressReturnSession.valid = false;
    progressReturnSession = null;
  }

  function returnToEquipmentFromForge(session) {
    forgeReturnSession = null;
    restoreEquipmentView(session.equipmentView);
    switchPartition("equipment", { source: "forge-return", preserveEquipment: true });
    apply();
    requestAnimationFrame(function () {
      window.scrollTo({ top: session.scrollY, behavior: "auto" });
    });
  }

  function returnToProgressFromEquipment(session) {
    progressReturnSession = null;
    restoreProgressView(session.progressView);
    switchPartition("forging", { source: "progress-return" });
    applyForgeView();
    requestAnimationFrame(function () {
      window.scrollTo({ top: session.scrollY, behavior: "auto" });
    });
  }

  function bindTabs() {
    const partitionButtons = Array.prototype.slice.call(document.querySelectorAll("[data-partition]"));
    const mobileMoreToggle = document.getElementById("mobile-more-toggle");
    const mobileMoreLayer = document.getElementById("mobile-more-layer");
    const mobileMoreClose = document.getElementById("mobile-more-close");
    const appShell = document.querySelector(".app-shell");
    const secondaryPartitions = ["forbidden", "secret-realm", "inscription", "machine-beasts", "pilots", "tactics", "battle-box-pill-pouch", "wooden-man-alley", "formations", "six-halls", "loulan", "zhulu", "quiz", "other-reference", "settings"];
    const referencePartitions = ["pilots", "battle-box-pill-pouch", "quiz", "zhulu", "settings"];
    const partitionScrollPositions = Object.create(null);
    let activePartition = "atlas";
    let mobileMoreRestoreTarget = null;
    let mobileMoreFocusRequest = 0;
    let partitionRequest = 0;
    let manualReturnSession = null;
    let manualPending = false;
    const manualReturn = document.createElement("div");
    manualReturn.className = "item-navigation-return manual-return";
    manualReturn.hidden = true;
    manualReturn.innerHTML = '<span>正在查看说明书关联功能</span><button type="button" class="seg" data-manual-return>返回使用说明书</button>';
    document.getElementById("app").prepend(manualReturn);
    const loadStatus = document.createElement("div");
    loadStatus.className = "panel partition-load-status";
    loadStatus.setAttribute("role", "status");
    loadStatus.hidden = true;
    document.querySelector(".top").insertAdjacentElement("afterend", loadStatus);
    const parts = {
      equipment: document.getElementById("partition-equipment"),
      loulan: document.getElementById("partition-loulan"),
      forging: document.getElementById("partition-forging"),
      drops: document.getElementById("partition-drops"),
      atlas: document.getElementById("partition-atlas"),
      forbidden: document.getElementById("partition-forbidden"),
      quiz: document.getElementById("partition-quiz"),
      inscription: document.getElementById("partition-inscription"),
      "machine-beasts": document.getElementById("partition-machine-beasts"),
      pilots: document.getElementById("partition-pilots"),
      tactics: document.getElementById("partition-tactics"),
      "battle-box-pill-pouch": document.getElementById("partition-battle-box-pill-pouch"),
      "wooden-man-alley": document.getElementById("partition-wooden-man-alley"),
      formations: document.getElementById("partition-formations"),
      "six-halls": document.getElementById("partition-six-halls"),
      "secret-realm": document.getElementById("partition-secret-realm"),
      zhulu: document.getElementById("partition-zhulu"),
      settings: document.getElementById("partition-settings"),
      "other-reference": document.getElementById("partition-other-reference")
    };

    function ensureReferenceHeading(name) {
      const partition = parts[name];
      if (!partition || partition.querySelector(".reference-module-heading")) return;
      const heading = document.createElement("header");
      heading.className = "reference-module-heading";
      const title = partition.querySelector(".pilots-heading h2") || document.createElement("h2");
      if (!title.textContent) title.textContent = PARTITION_TITLES[name] || name;
      title.tabIndex = -1;
      const back = document.createElement("button");
      back.type = "button";
      back.className = "seg";
      back.dataset.referenceReturn = "true";
      back.textContent = "返回目录";
      heading.append(title, back);
      (partition.querySelector(".pilots-workbench") || partition).prepend(heading);
    }

    function mobileMoreFocusable() {
      if (!mobileMoreLayer) return [];
      return Array.from(mobileMoreLayer.querySelectorAll("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])"))
        .filter((node) => node.getClientRects().length > 0);
    }

    function trapMobileMoreFocus(event) {
      if (event.key !== "Tab" || !mobileMoreLayer || mobileMoreLayer.hidden) return;
      const focusable = mobileMoreFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    function setMoreOpen(open) {
      if (!mobileMoreLayer || !mobileMoreToggle) return;
      const focusRequest = ++mobileMoreFocusRequest;
      const wasOpen = !mobileMoreLayer.hidden;
      if (open && !wasOpen) mobileMoreRestoreTarget = document.activeElement;
      mobileMoreLayer.hidden = !open;
      mobileMoreToggle.setAttribute("aria-expanded", String(open));
      document.body.classList.toggle("mobile-menu-open", open);
      if (appShell) appShell.inert = open;
      if (open) {
        requestAnimationFrame(function () {
          if (focusRequest !== mobileMoreFocusRequest || mobileMoreLayer.hidden) return;
          const focusable = mobileMoreFocusable();
          if (focusable.length) focusable[0].focus({ preventScroll: true });
        });
      } else if (wasOpen) {
        if (mobileMoreRestoreTarget && typeof mobileMoreRestoreTarget.focus === "function") {
          mobileMoreRestoreTarget.focus({ preventScroll: true });
        }
        mobileMoreRestoreTarget = null;
      }
    }

    function setPartitionTitle(name) {
      const title = PARTITION_TITLES[name] || "图鉴";
      if (el.pageTitle) el.pageTitle.textContent = title;
      document.title = "秦时攻略站 · " + title;
    }

    switchPartition = function (name, options) {
      const navigationOptions = options || {};
      if (name === "six-halls") {
        const switched = switchPartition("other-reference", navigationOptions);
        const requestedIntent = navigationIntent;
        return Promise.resolve(switched).then(function (result) {
          if (result === false || requestedIntent !== navigationIntent || activePartition !== "other-reference") return false;
          if (window.OTHER_REFERENCE_UI) window.OTHER_REFERENCE_UI.openSection(window, "six-halls");
          if (window.location.hash === "#six-halls") window.history.replaceState({ partition: "other-reference" }, "", "#other-reference");
          return true;
        });
      }
      if (!parts[name]) return;
      const source = navigationOptions.source || "user";
      const intent = navigationOptions._requestIntent === undefined ? ++navigationIntent : navigationOptions._requestIntent;
      if (intent !== navigationIntent) return false;
      if (source === "user" && navigationOptions._requestIntent === undefined) clearItemNavigation();
      const request = ++partitionRequest;
      document.documentElement.dataset.manualPreview = source === "manual-link" ? "true" : "false";
      loadStatus.hidden = true;
      if (window.QinshiPartitionLoader && !window.QinshiPartitionLoader.isReady(name)) {
        setMoreOpen(false);
        loadStatus.textContent = "正在加载" + (PARTITION_TITLES[name] || name) + "…";
        loadStatus.hidden = false;
        return window.QinshiPartitionLoader.ensure(name).then(function () {
          if (request !== partitionRequest || intent !== navigationIntent) return false;
          return switchPartition(name, Object.assign({}, navigationOptions, { _requestIntent: intent }));
        }).catch(function () {
          if (request !== partitionRequest) return false;
          loadStatus.textContent = "分区加载失败，请检查连接后再次点击该分区重试。";
          loadStatus.hidden = false;
          return false;
        });
      }
      if (name === "loulan" && window.QinshiPartitionLoader) window.QinshiPartitionLoader.ensure(name);
      const previousPartition = activePartition;
      if (name !== "equipment") equipmentRefresh.cancel();
      if (name !== "atlas") atlasRefresh.cancel();
      if (name !== "drops") dropsRefresh.cancel();
      if (name !== "quiz") quizRefresh.cancel();
      if (name !== "forging") {
        forgingRefresh.cancel();
        progressRefresh.cancel();
      }
      if (activePartition && activePartition !== name) partitionScrollPositions[activePartition] = window.scrollY;
      if (source === "user") {
        if (zhuluJumpSession) clearZhuluJumpSession();
        if (dropJumpSession) clearDropJumpSession();
        if (name !== "forging") invalidateForgeReturnSession("partition");
        invalidateProgressReturnSession("partition");
      } else if (dropJumpSession && source !== "drop-link" && source !== "drop-return") {
        const targetPartition = dropJumpSession.target === "atlas" ? "atlas" : "forging";
        if (name !== targetPartition) clearDropJumpSession();
      }
      closeBookDetailPopover();
      if (referencePartitions.includes(name)) ensureReferenceHeading(name);
      setPartitionTitle(name);
      if (name === "equipment" && !navigationOptions.preserveEquipment) resetEquipmentView();
      partitionButtons.forEach((button) => {
        button.classList.toggle("active", button.dataset.partition === (referencePartitions.includes(name) ? "other-reference" : name));
        if (button.dataset.partition === "other-reference" && referencePartitions.includes(name)) button.dataset.referencePartition = name;
        else delete button.dataset.referencePartition;
      });
      Object.keys(parts).forEach((key) => {
        if (parts[key]) parts[key].hidden = key !== name;
      });
      if (mobileMoreToggle) {
        mobileMoreToggle.classList.toggle("active", secondaryPartitions.includes(name));
        const title = referencePartitions.includes(name) ? "其他资料" : secondaryPartitions.includes(name) ? (PARTITION_TITLES[name] || "更多") : "更多";
        mobileMoreToggle.textContent = title;
        mobileMoreToggle.setAttribute("aria-label", secondaryPartitions.includes(name) ? title + "，打开更多分区" : "打开更多分区");
      }
      setMoreOpen(false);
      activePartition = name;
      if (name === "drops") applyDrops();
      if (name === "quiz") applyQuiz();
      document.dispatchEvent(new CustomEvent("qinshi:partitionchange", {
        detail: { name: name, previous: previousPartition, source: source }
      }));
      if (source === "user") {
        if (window.location.hash !== "#" + name) window.history.pushState({ partition: name }, "", "#" + name);
        // Commit visibility, rendering and scroll in one task. A queued scroll
        // can paint the destination at the old offset or affect a newer view.
        window.scrollTo({ top: 0, behavior: "instant" });
      } else if (source === "history") {
        window.scrollTo({ top: partitionScrollPositions[name] || 0, behavior: "instant" });
      }
      return true;
    };

    partitionButtons.forEach((button) => {
      button.addEventListener("click", () => switchPartition(button.dataset.partition, { source: "user" }));
    });
    document.addEventListener("qinshi:manual-opened", function () { manualReturnSession = null; manualReturn.hidden = true; });
    document.addEventListener("qinshi:reference-sectionchange", function () {
      if (!manualPending) return;
      manualPending = false;
      navigationIntent++;
      partitionRequest++;
      document.documentElement.dataset.manualPreview = "false";
      loadStatus.hidden = true;
    });
    document.addEventListener("qinshi:partitionchange", function (event) {
      manualReturn.hidden = !manualReturnSession || event.detail.name === "other-reference" && event.detail.source !== "manual-link" && Boolean(parts["other-reference"].querySelector(".tool-manual"));
    });
    document.addEventListener("qinshi:manual-navigate", function (event) {
      const api = window.TOOL_MANUAL, data = window.TOOL_MANUAL_DATA;
      if (!api || !data || activePartition !== "other-reference" || !parts["other-reference"].querySelector(".tool-manual")) return;
      const target = api.getDestination(data, event.detail && event.detail.articleId);
      if (!target || !parts[target.partition]) return;
      manualReturnSession = api.capture(window);
      manualReturn.hidden = false;
      manualPending = true;
      const pending = switchPartition(target.partition, { source: "manual-link" });
      const requestedIntent = navigationIntent;
      Promise.resolve(pending).then(function (result) {
        if (result === false || requestedIntent !== navigationIntent || activePartition !== target.partition) return;
        manualPending = false;
        if (target.partition === "other-reference" && window.OTHER_REFERENCE_UI) {
          if (!parts["other-reference"].querySelector(".tool-manual")) return;
          window.OTHER_REFERENCE_UI.openSection(window, target.section || "");
        }
        manualReturn.hidden = false;
        const heading = parts[target.partition].querySelector("h2") || parts[target.partition];
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "instant" });
      });
    });
    manualReturn.addEventListener("click", function (event) {
      if (!event.target.closest("[data-manual-return]") || !manualReturnSession) return;
      const snapshot = manualReturnSession;
      const pending = switchPartition("other-reference", { source: "manual-return", preserveEquipment: true });
      const requestedIntent = navigationIntent;
      Promise.resolve(pending).then(function (result) {
        if (result === false || requestedIntent !== navigationIntent || activePartition !== "other-reference" || !window.OTHER_REFERENCE_UI) return;
        window.OTHER_REFERENCE_UI.openSection(window, "tool-manual");
        window.TOOL_MANUAL.restore(window, snapshot);
        manualReturnSession = null;
        manualReturn.hidden = true;
      });
    });
    document.addEventListener("qinshi:reference-navigate", function (event) {
      if (!event.detail || !referencePartitions.includes(event.detail.name)) return;
      const name = event.detail.name;
      Promise.resolve(switchPartition(name, { source: "user" })).then(function (result) {
        if (result === false || activePartition !== name) return;
        const back = parts[name].querySelector("[data-reference-return]");
        if (back) back.focus({ preventScroll: true });
      });
    });
    document.addEventListener("qinshi:origin-atlas", function (event) {
      const name = event.detail && event.detail.name;
      if (!name || !window.WORKBOOK_REFERENCE) return;
      const names = window.WORKBOOK_REFERENCE.originTargets(name, ATLAS_DATA.items);
      navigateResolvedItem("other-reference", { partition: "atlas" }, {
        clickedName: name, atlasExact: { label: name, names: names }, forgeKey: name
      });
    });
    document.addEventListener("click", function (event) {
      if (!event.target.closest("[data-reference-return]")) return;
      if (window.OTHER_REFERENCE_UI) window.OTHER_REFERENCE_UI.openSection(window, "");
      Promise.resolve(switchPartition("other-reference", { source: "user" })).then(function (result) {
        if (result === false || activePartition !== "other-reference") return;
        const title = parts["other-reference"].querySelector("h2");
        if (title) title.focus({ preventScroll: true });
      });
    });
    if (mobileMoreToggle) {
      mobileMoreToggle.addEventListener("click", () => {
        setMoreOpen(mobileMoreToggle.getAttribute("aria-expanded") !== "true");
      });
    }
    if (mobileMoreClose) mobileMoreClose.addEventListener("click", () => setMoreOpen(false));
    if (mobileMoreLayer) {
      mobileMoreLayer.addEventListener("click", (event) => {
        if (event.target === mobileMoreLayer) setMoreOpen(false);
      });
      mobileMoreLayer.addEventListener("keydown", trapMobileMoreFocus);
    }
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMoreOpen(false);
    });
    window.addEventListener("popstate", function () {
      const name = window.location.hash.replace(/^#/, "") || "atlas";
      switchPartition(parts[name] ? name : "atlas", { source: "history", preserveEquipment: true });
    });

    const initialPartition = window.location.hash.replace(/^#/, "");
    if (parts[initialPartition]) switchPartition(initialPartition, { source: "history", preserveEquipment: true });
    else window.history.replaceState({ partition: "atlas" }, "", "#atlas");
  }

  function initForging() {
    if (!FDATA || !FORG) return;
    bindForging();
    const partition = document.getElementById("partition-forging");
    const activateForging = (event) => {
      if (event && (!event.detail || event.detail.name !== "forging")) return;
      if (!forgingViewRendered) {
        renderForgingSummary();
        applyForging();
      }
    };
    document.addEventListener("qinshi:partitionchange", activateForging);
    if (partition && !partition.hidden) activateForging();
  }

  function initDrops() {
    if (!DROP_DATA || !DROPS) return;
    UI_PERFORMANCE.bindInput(el.dropSearch, () => {}, dropsRefresh);
    applyDrops();
  }

  function loadAtlasLevels() {
    const defaults = Object.fromEntries((ATLAS_DATA && ATLAS_DATA.items || []).map((item) => [item.id, 0]));
    try {
      const raw = ACCOUNT_STORAGE.getItem(ATLAS_LEVELS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ...defaults, ...parsed } : defaults;
    } catch (e) {
      return defaults;
    }
  }

  function saveAtlasLevels() {
    try {
      ACCOUNT_STORAGE.setItem(ATLAS_LEVELS_KEY, JSON.stringify(atlasState.levels));
    } catch (e) {
      // 忽略存储失败
    }
  }

  function atlasMaxLevel() {
    return Number(ATLAS_DATA && ATLAS_DATA.meta && ATLAS_DATA.meta.maxLevel) || 20;
  }

  function defaultAtlasTargetLevel() {
    const raw = Number(ATLAS_DATA && ATLAS_DATA.meta && ATLAS_DATA.meta.defaultTargetLevel) || 20;
    return Math.max(1, Math.min(raw, atlasMaxLevel()));
  }

  function normalizeAtlasTargetLevel(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > atlasMaxLevel()) return defaultAtlasTargetLevel();
    return n;
  }

  function normalizeAtlasFilterLevel(value, fallback) {
    const n = Number(value);
    if (!Number.isInteger(n)) return fallback;
    return Math.max(0, Math.min(n, atlasMaxLevel()));
  }

  function loadAtlasTargetLevel() {
    try {
      return normalizeAtlasTargetLevel(ACCOUNT_STORAGE.getItem(ATLAS_TARGET_LEVEL_KEY));
    } catch (e) {
      return defaultAtlasTargetLevel();
    }
  }

  function saveAtlasTargetLevel() {
    try {
      ACCOUNT_STORAGE.setItem(ATLAS_TARGET_LEVEL_KEY, String(atlasState.targetLevel));
    } catch (e) {
      // 忽略存储失败
    }
  }

  function loadAtlasFavorites() {
    try {
      const parsed = JSON.parse(ACCOUNT_STORAGE.getItem(ATLAS_FAVORITES_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return Array.from(new Set(parsed.map((id) => String(id || "").trim()).filter(Boolean)));
    } catch (e) {
      return [];
    }
  }

  function loadEquipmentFavorites() {
    try {
      const parsed = JSON.parse(ACCOUNT_STORAGE.getItem(EQUIPMENT_FAVORITES_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return Array.from(new Set(parsed.map((id) => String(id || "").trim()).filter(Boolean)));
    } catch (e) {
      return [];
    }
  }

  function saveEquipmentFavorites() {
    try {
      ACCOUNT_STORAGE.setItem(EQUIPMENT_FAVORITES_KEY, JSON.stringify(state.favorites));
    } catch (e) {
      // 忽略存储失败
    }
  }

  function saveAtlasFavorites() {
    try {
      ACCOUNT_STORAGE.setItem(ATLAS_FAVORITES_KEY, JSON.stringify(atlasState.favorites));
    } catch (e) {
      // 忽略存储失败
    }
  }

  function loadAtlasPins() {
    try {
      const parsed = JSON.parse(ACCOUNT_STORAGE.getItem(ATLAS_PINS_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return Array.from(new Set(parsed.map((id) => String(id || "").trim()).filter(Boolean)));
    } catch (e) {
      return [];
    }
  }

  function saveAtlasPins() {
    try {
      ACCOUNT_STORAGE.setItem(ATLAS_PINS_KEY, JSON.stringify(atlasState.pins));
    } catch (e) {
      // 忽略存储失败
    }
  }

  function loadAtlasInventory() {
    try {
      const parsed = JSON.parse(ACCOUNT_STORAGE.getItem(ATLAS_INVENTORY_KEY) || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      return Object.keys(parsed).reduce((result, id) => {
        const cleanId = String(id || "").trim();
        if (cleanId) result[cleanId] = ATLAS.normalizeInventoryRecord(parsed[id]);
        return result;
      }, {});
    } catch (e) {
      return {};
    }
  }

  function saveAtlasInventory() {
    try {
      ACCOUNT_STORAGE.setItem(ATLAS_INVENTORY_KEY, JSON.stringify(atlasState.inventory));
    } catch (e) {
      // 忽略存储失败
    }
  }

  function closeAtlasInventoryEditor() {
    atlasState.inventoryEditingId = "";
    atlasState.inventoryDraft = null;
    atlasState.inventoryError = "";
  }

  function atlasNoteSourceInputs() {
    return Array.prototype.slice.call(el.atlasNoteMenu.querySelectorAll("[data-atlas-note-source]"));
  }

  function closeAtlasNoteFilter() {
    el.atlasNoteMenu.hidden = true;
    el.atlasNoteToggle.setAttribute("aria-expanded", "false");
  }

  function positionAtlasNoteFilter() {
    if (el.atlasNoteMenu.hidden) return;
    const viewport = window.visualViewport;
    const left = viewport ? viewport.offsetLeft : 0;
    const top = viewport ? viewport.offsetTop : 0;
    const width = viewport ? viewport.width : innerWidth;
    let bottom = top + (viewport ? viewport.height : innerHeight) - 8;
    const nav = document.querySelector(".tabs");
    if (nav && getComputedStyle(nav).position === "fixed") {
      const rect = nav.getBoundingClientRect();
      if (rect.top > top + 80) bottom = Math.min(bottom, rect.top - 8);
    }
    const trigger = el.atlasNoteToggle.getBoundingClientRect();
    const menu = el.atlasNoteMenu;
    const menuWidth = Math.min(360, Math.max(224, trigger.width), Math.max(0, width - 16));
    menu.style.width = menuWidth + "px";
    menu.style.left = Math.max(left + 8, Math.min(trigger.left, left + width - menuWidth - 8)) + "px";
    const below = Math.max(0, bottom - trigger.bottom - 5);
    const above = Math.max(0, Math.min(trigger.top - 5, bottom) - top - 8);
    const upward = below < Math.min(menu.scrollHeight + 2, 300) && above > below;
    const height = Math.min(menu.scrollHeight + 2, upward ? above : below);
    menu.style.maxHeight = height + "px";
    menu.style.top = Math.max(top + 8, upward ? Math.min(trigger.top - 5, bottom) - height : trigger.bottom + 5) + "px";
  }

  function syncAtlasFilterControls() {
    el.atlasFavoriteTypeWrap.hidden = atlasState.tab !== "已收藏";
    el.atlasFavoriteType.value = atlasState.favoriteType;
    el.atlasSoulFilter.value = atlasState.soulFilter;
    el.atlasEquipmentFilter.value = atlasState.equipmentFilter;
    el.atlasSortField.value = atlasState.sortField;
    el.atlasSortDirection.value = atlasState.sortDirection;
    const noteEnabled = atlasState.equipmentFilter === "missing";
    el.atlasNoteToggle.disabled = !noteEnabled;
    el.atlasNoteFilter.classList.toggle("is-disabled", !noteEnabled);
    el.atlasNoteToggle.textContent = noteEnabled
      ? (atlasState.noteSources.length ? atlasState.noteSources.join("、") : "全部来源")
      : "需先选择装备未齐全";
    atlasNoteSourceInputs().forEach((input) => {
      input.checked = atlasState.noteSources.includes(input.dataset.atlasNoteSource);
    });
    if (!noteEnabled) closeAtlasNoteFilter();
    el.atlasSortDirectionWrap.hidden = !["knots", "souls"].includes(atlasState.sortField);
  }

  function clearAtlasAdvancedFilters() {
    atlasState.favoriteType = "all";
    atlasState.soulFilter = "all";
    atlasState.equipmentFilter = "all";
    atlasState.noteSources = [];
    atlasState.sortField = "default";
    atlasState.sortDirection = "asc";
    closeAtlasNoteFilter();
  }

  function initAtlas() {
    if (!ATLAS_DATA || !ATLAS) return;
    atlasState.levelMax = atlasMaxLevel();
    el.atlasLevelMin.max = String(atlasMaxLevel());
    el.atlasLevelMax.max = String(atlasMaxLevel());
    el.atlasLevelMin.value = String(atlasState.levelMin);
    el.atlasLevelMax.value = String(atlasState.levelMax);
    el.atlasTargetLevel.min = "1";
    el.atlasTargetLevel.max = String(atlasMaxLevel());
    el.atlasTargetLevel.value = String(atlasState.targetLevel);
    el.atlasTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-atlas]");
      if (!btn) return;
      atlasState.activated = true;
      if (btn.dataset.atlas === "已收藏" && atlasState.tab !== "已收藏") {
        atlasState.sortField = "knots";
        atlasState.sortDirection = "asc";
      }
      atlasState.tab = btn.dataset.atlas;
      applyAtlas();
    });
    UI_PERFORMANCE.bindInput(el.atlasSearch, () => {
      atlasState.exactQuery = null;
      atlasState.query = el.atlasSearch.value;
      if (atlasState.query.trim()) atlasState.activated = true;
    }, atlasRefresh);
    el.atlasSearchField.addEventListener("change", () => {
      atlasState.activated = true;
      atlasState.searchField = el.atlasSearchField.value;
      applyAtlas();
    });
    [el.atlasLevelMin, el.atlasLevelMax].forEach((input) => {
      UI_PERFORMANCE.bindInput(input, () => {
        atlasState.activated = true;
        atlasState.levelMin = normalizeAtlasFilterLevel(el.atlasLevelMin.value, 0);
        atlasState.levelMax = normalizeAtlasFilterLevel(el.atlasLevelMax.value, atlasMaxLevel());
      }, atlasRefresh);
      input.addEventListener("change", () => {
        el.atlasLevelMin.value = String(atlasState.levelMin);
        el.atlasLevelMax.value = String(atlasState.levelMax);
        atlasRefresh.flush();
      });
    });
    el.atlasTargetLevel.addEventListener("change", () => {
      closeAtlasInventoryEditor();
      atlasState.activated = true;
      atlasState.targetLevel = normalizeAtlasTargetLevel(el.atlasTargetLevel.value);
      el.atlasTargetLevel.value = String(atlasState.targetLevel);
      saveAtlasTargetLevel();
      applyAtlas();
    });
    el.atlasFavoriteType.addEventListener("change", () => {
      atlasState.activated = true;
      atlasState.favoriteType = el.atlasFavoriteType.value;
      applyAtlas();
    });
    el.atlasSoulFilter.addEventListener("change", () => {
      atlasState.activated = true;
      atlasState.soulFilter = el.atlasSoulFilter.value;
      applyAtlas();
    });
    el.atlasEquipmentFilter.addEventListener("change", () => {
      atlasState.activated = true;
      atlasState.equipmentFilter = el.atlasEquipmentFilter.value;
      applyAtlas();
    });
    el.atlasSortField.addEventListener("change", () => {
      atlasState.activated = true;
      atlasState.sortField = el.atlasSortField.value;
      applyAtlas();
    });
    el.atlasSortDirection.addEventListener("change", () => {
      atlasState.activated = true;
      atlasState.sortDirection = el.atlasSortDirection.value;
      applyAtlas();
    });
    el.atlasNoteToggle.addEventListener("click", () => {
      if (el.atlasNoteToggle.disabled) return;
      const open = el.atlasNoteToggle.getAttribute("aria-expanded") === "true";
      el.atlasNoteMenu.hidden = open;
      el.atlasNoteToggle.setAttribute("aria-expanded", String(!open));
      if (!open) positionAtlasNoteFilter();
    });
    el.atlasNoteMenu.addEventListener("change", (event) => {
      const input = event.target.closest("[data-atlas-note-source]");
      if (!input) return;
      atlasState.activated = true;
      atlasState.noteSources = atlasNoteSourceInputs()
        .filter((checkbox) => checkbox.checked)
        .map((checkbox) => checkbox.dataset.atlasNoteSource);
      applyAtlas();
    });
    el.atlasFilterClear.addEventListener("click", () => {
      atlasState.activated = true;
      clearAtlasAdvancedFilters();
      applyAtlas();
    });
    document.addEventListener("click", (event) => {
      if (!el.atlasNoteFilter.contains(event.target)) closeAtlasNoteFilter();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !el.atlasNoteMenu.hidden) {
        closeAtlasNoteFilter();
        el.atlasNoteToggle.focus({ preventScroll: true });
      }
    });
    window.addEventListener("resize", positionAtlasNoteFilter, { passive: true });
    document.addEventListener("scroll", positionAtlasNoteFilter, { capture: true, passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", positionAtlasNoteFilter, { passive: true });
      window.visualViewport.addEventListener("scroll", positionAtlasNoteFilter, { passive: true });
    }
    el.atlasResults.addEventListener("pointerdown", (event) => {
      if (event.button === 0) atlasPointerDown = true;
    }, { capture: true });
    // A blur commit can change cost sorting. Do not move a pointer's target
    // between press and click; saving still occurs synchronously on change.
    function finishAtlasPointerInteraction() {
      if (!atlasPointerDown && !atlasDeferredLevelRender) return;
      atlasPointerDown = false;
      setTimeout(() => {
        if (atlasPointerDown || !atlasDeferredLevelRender) return;
        const pending = atlasDeferredLevelRender;
        atlasDeferredLevelRender = null;
        applyAtlas(pending.id, pending.previousEditor);
      }, 0);
    }
    document.addEventListener("pointerup", finishAtlasPointerInteraction, { capture: true });
    document.addEventListener("pointercancel", finishAtlasPointerInteraction, { capture: true });
    window.addEventListener("blur", finishAtlasPointerInteraction);
    el.atlasResults.addEventListener("change", (e) => {
      if (e.target.classList.contains("atlas-level")) {
        // Removing/moving a focused number input can synchronously emit change
        // again in Chromium. One user commit must only enter the render once.
        if (atlasLevelCommitInProgress) return;
        atlasLevelCommitInProgress = true;
        try {
          const previousEditor = atlasState.inventoryEditingId;
          closeAtlasInventoryEditor();
          atlasState.levels[e.target.dataset.id] = parseInt(e.target.value, 10) || 0;
          e.target.value = String(atlasState.levels[e.target.dataset.id]);
          saveAtlasLevels();
          if (atlasPointerDown) atlasDeferredLevelRender = { id: e.target.dataset.id, previousEditor };
          else applyAtlas(e.target.dataset.id, previousEditor);
        } finally {
          atlasLevelCommitInProgress = false;
        }
        return;
      }
      if (e.target.matches("[data-atlas-inventory-owned]")) {
        const key = e.target.dataset.atlasInventoryOwned;
        if (atlasState.inventoryDraft && atlasState.inventoryDraft.equipment[key]) {
          atlasState.inventoryDraft.equipment[key].owned = e.target.value === "owned";
          if (atlasState.inventoryDraft.equipment[key].owned) atlasState.inventoryDraft.equipment[key].note = "";
          const note = e.target.closest(".atlas-inventory-equipment-row").querySelector("[data-atlas-inventory-note]");
          note.hidden = atlasState.inventoryDraft.equipment[key].owned;
          note.value = atlasState.inventoryDraft.equipment[key].note;
        }
      }
    });
    el.atlasResults.addEventListener("input", (e) => {
      if (!atlasState.inventoryDraft) return;
      if (e.target.matches("[data-atlas-inventory-souls]")) {
        atlasState.inventoryDraft.soulsOwned = e.target.value;
        if (atlasState.inventoryError && (!e.target.value.trim() || /^\d+$/.test(e.target.value.trim()))) {
          atlasState.inventoryError = "";
          showAtlasInventoryError();
        }
      } else if (e.target.matches("[data-atlas-inventory-note]")) {
        const key = e.target.dataset.atlasInventoryNote;
        if (atlasState.inventoryDraft.equipment[key]) atlasState.inventoryDraft.equipment[key].note = e.target.value;
      }
    });
    el.atlasResults.addEventListener("click", (e) => {
      const favoriteButton = e.target.closest("button[data-atlas-favorite]");
      if (favoriteButton) {
        const id = favoriteButton.dataset.atlasFavorite;
        const index = atlasState.favorites.indexOf(id);
        if (index >= 0) {
          atlasState.favorites.splice(index, 1);
          atlasState.pins = atlasState.pins.filter((pinId) => pinId !== id);
          saveAtlasPins();
          if (atlasState.inventoryEditingId === id) closeAtlasInventoryEditor();
        } else {
          atlasState.favorites.push(id);
        }
        saveAtlasFavorites();
        applyAtlas();
        return;
      }
      const pinButton = e.target.closest("button[data-atlas-pin]");
      if (pinButton) {
        const id = pinButton.dataset.atlasPin;
        if (!atlasState.favorites.includes(id)) return;
        const index = atlasState.pins.indexOf(id);
        if (index >= 0) atlasState.pins.splice(index, 1);
        else atlasState.pins.push(id);
        saveAtlasPins();
        applyAtlas();
        return;
      }
      const editButton = e.target.closest("button[data-atlas-inventory-edit]");
      if (editButton) {
        const id = editButton.dataset.atlasInventoryEdit;
        const item = ATLAS_DATA.items.find((candidate) => String(candidate.id) === id);
        if (!item || !atlasState.favorites.includes(id)) return;
        const plan = ATLAS.upgradePlan(item, ATLAS.levelOf(item, atlasState.levels), atlasState.targetLevel, ATLAS_DATA.meta.upgradeStages);
        const previousId = atlasState.inventoryEditingId;
        atlasState.inventoryEditingId = id;
        atlasState.inventoryDraft = makeAtlasInventoryDraft(id, plan);
        atlasState.inventoryError = "";
        if (previousId && previousId !== id) refreshAtlasCard(previousId);
        refreshAtlasCard(id);
        return;
      }
      if (e.target.closest("button[data-atlas-inventory-cancel]")) {
        const id = atlasState.inventoryEditingId;
        closeAtlasInventoryEditor();
        refreshAtlasCard(id);
        return;
      }
      const saveButton = e.target.closest("button[data-atlas-inventory-save]");
      if (saveButton && atlasState.inventoryDraft) {
        const rawSouls = String(atlasState.inventoryDraft.soulsOwned == null ? "" : atlasState.inventoryDraft.soulsOwned).trim();
        if (rawSouls && !/^\d+$/.test(rawSouls)) {
          atlasState.inventoryError = "已有魂魄只能填写大于或等于 0 的整数";
          showAtlasInventoryError();
          return;
        }
        const id = saveButton.dataset.atlasInventorySave;
        atlasState.inventory[id] = ATLAS.normalizeInventoryRecord(atlasState.inventoryDraft);
        saveAtlasInventory();
        closeAtlasInventoryEditor();
        applyAtlas();
      }
    });
    el.atlasUpgradeSummary.addEventListener("click", (e) => {
      const button = e.target.closest(".atlas-summary-equipment-toggle");
      if (!button) return;
      const summaryCard = button.closest(".atlas-upgrade-summary");
      if (!summaryCard) return;
      const equipment = summaryCard.querySelector(".atlas-summary-equipment");
      if (!equipment) return;
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      button.textContent = expanded ? "展开所需装备" : "收起所需装备";
      equipment.classList.toggle("is-expanded", !expanded);
    });
    applyAtlas();
  }

  function atlasIndexedEquipment(items) {
    return ATLAS.sortEquipment((items || []).map((token, index) => ({ ...token, inventoryIndex: index })));
  }

  function makeAtlasInventoryDraft(itemId, plan) {
    const saved = ATLAS.normalizeInventoryRecord(atlasState.inventory[itemId]);
    const draft = {
      soulsOwned: saved.soulsOwned == null ? "" : String(saved.soulsOwned),
      equipment: {}
    };
    plan.equipmentStages.forEach((stage) => {
      (stage.items || []).forEach((token, index) => {
        const key = ATLAS.equipmentRecordKey(stage.key, index);
        const prior = saved.equipment[key];
        draft.equipment[key] = prior && prior.name === token.n
          ? { name: token.n, owned: prior.owned === true, note: prior.note || "" }
          : { name: token.n, owned: false, note: "" };
      });
    });
    return draft;
  }

  function atlasInventoryEquipmentStatus(itemId, stage, token, favorite) {
    if (!favorite) return "";
    const record = ATLAS.normalizeInventoryRecord(atlasState.inventory[itemId]);
    const key = ATLAS.equipmentRecordKey(stage.key, token.inventoryIndex);
    const saved = record.equipment[key];
    if (!saved || saved.name !== token.n) return "";
    if (saved.owned) return '<strong class="atlas-equipment-owned" title="已拥有">√</strong>';
    return `<span class="atlas-equipment-note">${escapeHtml(saved.note || "未拥有")}</span>`;
  }

  function atlasEquipmentHtml(itemId, plan, favorite) {
    if (!plan.equipmentStages.length) return '<div class="muted-tip">该目标区间无需装备</div>';
    return `<div class="atlas-equipment-stage-list">${plan.equipmentStages.map((stage) => `<div class="atlas-equipment-stage">
      <span class="atlas-stage-key">${escapeHtml(stage.key)}</span>
      <span class="atlas-equipment-items">${atlasIndexedEquipment(stage.items).map((token) => `<span class="atlas-equipment-entry"><span class="mat material-token ${token.q === "紫" ? "mat-purple" : "mat-orange"}">${escapeHtml(token.n)}</span>${atlasInventoryEquipmentStatus(itemId, stage, token, favorite)}</span>`).join("") || '<span class="mat-dash">无</span>'}</span>
    </div>`).join("")}</div>`;
  }

  function atlasInventoryEditorHtml(itemId, plan) {
    if (atlasState.inventoryEditingId !== itemId || !atlasState.inventoryDraft) return "";
    const draft = atlasState.inventoryDraft;
    const equipmentRows = plan.equipmentStages.flatMap((stage) => atlasIndexedEquipment(stage.items).map((token) => {
      const key = ATLAS.equipmentRecordKey(stage.key, token.inventoryIndex);
      const value = draft.equipment[key] || { name: token.n, owned: false, note: "" };
      draft.equipment[key] = value;
      return `<div class="atlas-inventory-equipment-row">
        <span class="atlas-stage-key">${escapeHtml(stage.key)}</span>
        <span class="mat material-token ${token.q === "紫" ? "mat-purple" : "mat-orange"}">${escapeHtml(token.n)}</span>
        <select data-atlas-inventory-owned="${escapeHtml(key)}" aria-label="${escapeHtml(token.n)}拥有状态">
          <option value="missing"${value.owned ? "" : " selected"}>未拥有</option>
          <option value="owned"${value.owned ? " selected" : ""}>已拥有</option>
        </select>
        <input type="text" data-atlas-inventory-note="${escapeHtml(key)}" value="${escapeHtml(value.note)}" placeholder="未拥有备注（可选）"${value.owned ? " hidden" : ""}>
      </div>`;
    })).join("");
    return `<div class="atlas-inventory-editor">
      <div class="atlas-inventory-title">个人库存</div>
      <label class="atlas-inventory-souls">已有魂魄
        <input type="number" min="0" step="1" data-atlas-inventory-souls value="${escapeHtml(draft.soulsOwned)}" placeholder="未填写" aria-invalid="${Boolean(atlasState.inventoryError)}" aria-describedby="atlas-souls-error-${escapeHtml(itemId)}">
        <span id="atlas-souls-error-${escapeHtml(itemId)}" class="atlas-inventory-error" role="alert"${atlasState.inventoryError ? "" : " hidden"}>${escapeHtml(atlasState.inventoryError)}</span>
      </label>
      <div class="atlas-inventory-equipment-list">${equipmentRows || '<span class="muted-tip">当前目标区间没有所需装备</span>'}</div>
      <div class="atlas-inventory-actions">
        <button type="button" class="seg active" data-atlas-inventory-save="${escapeHtml(itemId)}">保存库存</button>
        <button type="button" class="seg" data-atlas-inventory-cancel>取消</button>
      </div>
    </div>`;
  }

  function atlasSoulHtml(itemId, souls, favorite) {
    const base = `魂魄 <b>${souls}</b>`;
    if (!favorite) return base;
    const record = ATLAS.normalizeInventoryRecord(atlasState.inventory[itemId]);
    const status = ATLAS.soulInventoryStatus(souls, record.soulsOwned);
    if (status.state === "unset") return base;
    if (status.state === "enough") return `${base}<span class="atlas-inventory-suffix">（库存达标）</span>`;
    return `${base}<span class="atlas-inventory-suffix is-short">（已有${status.owned}，还差<span class="atlas-inventory-missing">${status.missing}</span>）</span>`;
  }

  function atlasItemHtml(item, derived) {
    const derivedState = derived && derived.item === item ? derived : null;
    const L = ATLAS.levelOf(item, atlasState.levels);
    const itemId = String(item.id);
    const element = ATLAS.elementOfDisciple(item.name);
    const favorite = atlasState.favorites.includes(itemId);
    const pinned = favorite && atlasState.pins.includes(itemId);
    const plan = derivedState ? derivedState.plan : ATLAS.upgradePlan(item, L, atlasState.targetLevel, ATLAS_DATA.meta.upgradeStages);
    const equipmentHtml = atlasEquipmentHtml(itemId, plan, favorite);
    const upgradeHtml = plan.reached
      ? `<div class="atlas-upgrade done">已达到目标等级（${plan.currentLevel} / ${plan.targetLevel}级）</div>`
      : `<div class="atlas-upgrade">
          <div class="atlas-upgrade-title">升至 ${plan.targetLevel} 级</div>
          <div class="atlas-upgrade-cost">
            <span class="atlas-cost-knots">明鬼绳结 <b>${plan.knots}</b></span>
            <span>${atlasSoulHtml(itemId, plan.souls, favorite)}</span>
            <span class="atlas-cost-growth">成长值 <b>+${plan.growth}</b></span>
          </div>
          
          <div class="atlas-upgrade-equipment"><div class="atlas-equipment-title">所需装备</div>${equipmentHtml}</div>
        </div>`;
    return `<div class="atlas-item${favorite ? " atlas-item-favorite" : ""}${pinned ? " atlas-item-pinned" : ""}${atlasState.inventoryEditingId === itemId ? " atlas-item-editing" : ""}" data-atlas-item="${escapeHtml(itemId)}">
      <div class="atlas-head">
        <div class="atlas-head-primary">
          ${pinned ? '<span class="atlas-pin-badge">置顶</span>' : ""}
          <span class="q-badge q-orange">${item.atlas}图鉴</span>
          <span class="forge-name">${escapeHtml(item.name)}</span>
          <button type="button" class="atlas-favorite-toggle${favorite ? " is-favorite" : ""}" data-atlas-favorite="${escapeHtml(itemId)}" aria-pressed="${favorite}" title="${favorite ? "取消收藏" : "收藏图鉴"}" aria-label="${favorite ? "取消收藏" : "收藏图鉴"}">${favorite ? "★" : "☆"}</button>
        </div>
        <div class="atlas-head-secondary">
          ${favorite ? `<button type="button" class="seg atlas-pin-toggle${pinned ? " is-pinned" : ""}" data-atlas-pin="${escapeHtml(itemId)}" aria-pressed="${pinned}">${pinned ? "取消置顶" : "置顶"}</button>` : ""}
          ${favorite ? `<button type="button" class="seg atlas-inventory-edit" data-atlas-inventory-edit="${escapeHtml(itemId)}">编辑库存</button>` : ""}
          <label class="atlas-level-label">图鉴等级
            <input type="number" class="atlas-level" data-id="${item.id}" value="${L}" min="0" max="${atlasMaxLevel()}" aria-label="${escapeHtml(item.name)}图鉴等级">
          </label>
        </div>
      </div>
      <div class="atlas-meta">
        <span>获取途径：${escapeHtml(item.acquire) || "—"}</span>
        <span>所属图鉴：${item.group ? `<span class="atlas-group">${escapeHtml(item.group)}</span>` : "—"}</span>
        ${element ? `<span>五行属性：${escapeHtml(element)}</span>` : ""}
      </div>
      ${upgradeHtml}
      ${atlasInventoryEditorHtml(itemId, plan)}
    </div>`;
  }

  function initQuiz() {
    if (!QUIZ_DATA || !QUIZ) return;
    UI_PERFORMANCE.bindInput(el.quizSearch, function () {
      quizState.query = el.quizSearch.value;
    }, quizRefresh);
    applyQuiz();
  }

  function loadQuizItems() {
    var defaults = QUIZ_DATA && QUIZ_DATA.items ? QUIZ_DATA.items : [];
    var saved;
    try { saved = JSON.parse(ACCOUNT_STORAGE.getItem(QUIZ_STORE_KEY) || "null"); } catch (error) { saved = null; }
    return QUIZ.mergeItems(defaults, saved);
  }

  function applyQuiz() {
    quizRefresh.cancel();
    if (!QUIZ.hasQuery(quizState.query)) {
      el.quizResults.innerHTML = "";
      el.quizResults.hidden = true;
      return;
    }
    el.quizResults.hidden = false;
    var items = QUIZ.search(quizState.items, quizState.query);
    el.quizResults.innerHTML = items.length
      ? '<div class="mobile-result-summary">找到 ' + items.length + ' 道题</div>' + items.map(function (item) {
          return `<article class="quiz-item">
            <div class="quiz-question">${escapeHtml(item.question)}</div>
            <div class="quiz-answer"><span>正确答案</span>${escapeHtml(item.answer)}</div>
          </article>`;
        }).join("")
      : '<div class="empty"><p>未找到匹配的题目</p></div>';
  }

  function atlasUpgradeSummaryHtml(summary) {
    if (summary.total === 0) {
      return '<div class="atlas-upgrade-summary"><div class="drop-item-title">当前筛选结果汇总</div><div class="muted-tip">当前条件下没有符合的图鉴</div></div>';
    }
    if (summary.pending === 0) {
      return `<div class="atlas-upgrade-summary"><div class="drop-item-title">当前结果升至 ${summary.targetLevel} 级汇总</div><div class="muted-tip">当前结果已全部达到目标等级</div></div>`;
    }
    const hasEquipment = summary.equipment.length > 0;
    const equipment = hasEquipment
      ? summary.equipment.map((item) => `<span class="mat material-token ${item.q === "紫" ? "mat-purple" : "mat-orange"}">${escapeHtml(item.n)} ×${item.count}</span>`).join("")
      : '<span class="muted-tip">无需装备</span>';
    return `<div class="atlas-upgrade-summary">
      <div class="drop-item-title">当前结果升至 ${summary.targetLevel} 级汇总<span class="drop-count">${summary.pending}/${summary.total} 名未达标</span></div>
      <div class="atlas-upgrade-cost">
        <span class="atlas-cost-knots">明鬼绳结 <b>${summary.knots}</b></span>
        <span>魂魄 <b>${summary.souls}</b></span>
        <span class="atlas-cost-growth">成长值 <b>+${summary.growth}</b></span>
      </div>
      ${hasEquipment ? '<button type="button" class="seg atlas-summary-equipment-toggle" aria-expanded="false">展开所需装备</button>' : ""}
      <div class="atlas-summary-equipment"><div class="atlas-equipment-title">所需装备</div><div class="atlas-summary-equipment-list">${equipment}</div></div>
      
    </div>`;
  }

  function refreshAtlasCard(id) {
    const card = Array.from(el.atlasResults.querySelectorAll("[data-atlas-item]"))
      .find((node) => node.dataset.atlasItem === id);
    const item = ATLAS_DATA.items.find((candidate) => String(candidate.id) === id);
    if (card && item) updateAtlasCardBody(card, item);
  }

  function showAtlasInventoryError() {
    const editor = el.atlasResults.querySelector(".atlas-inventory-editor");
    if (!editor) return;
    const input = editor.querySelector("[data-atlas-inventory-souls]");
    const error = editor.querySelector(".atlas-inventory-error");
    input.setAttribute("aria-invalid", String(Boolean(atlasState.inventoryError)));
    error.textContent = atlasState.inventoryError;
    error.hidden = !atlasState.inventoryError;
    if (atlasState.inventoryError) {
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }

  function updateAtlasCardBody(card, item, derived, markup) {
    const template = document.createElement("template");
    const html = markup || atlasItemHtml(item, derived);
    template.innerHTML = html;
    const replacement = template.content.firstElementChild;
    const oldHeader = card.querySelector('.atlas-head'), nextHeader = replacement.querySelector('.atlas-head');
    const status = header => ['[data-atlas-favorite]', '[data-atlas-pin]'].map(selector => {
      const control = header.querySelector(selector); return control ? control.getAttribute('aria-pressed') : null;
    }).join(':');
    if (status(oldHeader) !== status(nextHeader)) oldHeader.replaceWith(nextHeader);
    // Keep the header and its live controls: a level's change often fires
    // between pointerdown and click on favorite/edit buttons in this header.
    card.className = replacement.className;
    const details = card.querySelector(".atlas-card-details");
    Array.from(card.children).forEach(child => {
      if (!child.classList.contains("atlas-head") && child !== details) child.remove();
    });
    Array.from(replacement.children).forEach(child => {
      if (child.classList.contains("atlas-head")) return;
      if (details && child.classList.contains("atlas-card-details")) {
        details.replaceChildren(...Array.from(child.children));
      } else if (details && child.classList.contains("atlas-upgrade")) {
        card.insertBefore(child, details);
      } else {
        card.append(child);
      }
    });
    atlasRenderedMarkup.set(card, html);
  }

  function captureAtlasFocus() {
    const node = document.activeElement;
    const card = node && node.closest("[data-atlas-item]");
    if (!card || !el.atlasResults.contains(card)) return null;
    const selector = [".atlas-level", "[data-atlas-favorite]", "[data-atlas-pin]", "[data-atlas-inventory-edit]"]
      .find(candidate => node.matches(candidate));
    if (selector) return { node, id: card.dataset.atlasItem, selector };
    if (node.matches("[data-atlas-inventory-save]")) return { id: card.dataset.atlasItem, selector: "[data-atlas-inventory-edit]" };
    return null;
  }

  function restoreAtlasFocus(focus) {
    if (!focus) return;
    const card = Array.from(el.atlasResults.querySelectorAll("[data-atlas-item]"))
      .find(node => node.dataset.atlasItem === focus.id);
    const control = focus.node && focus.node.isConnected ? focus.node : card && card.querySelector(focus.selector);
    if (control && document.activeElement !== control) control.focus({ preventScroll: true });
  }

  function applyAtlas(changedId, previousEditor) {
    const searchHints = {
      all: "搜索弟子、图鉴、装备或获取途径；等级如：10级以下",
      disciple: "搜索图鉴弟子姓名，如：盖聂 / 端木蓉",
      atlas: "搜索所属图鉴名称或组别",
      equipment: "搜索当前至目标等级所需的装备名称",
      acquire: "搜索弟子获取途径，如：禁地 / 商店",
      level: "搜索当前图鉴等级，如：9 / 9级 / 10级以下"
    };
    el.atlasSearch.placeholder = searchHints[atlasState.searchField] || searchHints.all;
    const focus = captureAtlasFocus();
    const equipmentExpanded = Boolean(el.atlasUpgradeSummary.querySelector('.atlas-summary-equipment-toggle[aria-expanded="true"]'));
    atlasRefresh.cancel();
    el.atlasTabs.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.atlas === atlasState.tab);
    });
    syncAtlasFilterControls();
    if (!atlasState.activated) {
      el.atlasUpgradeSummary.innerHTML = "";
      el.atlasResults.innerHTML = "";
      el.atlasUpgradeSummary.hidden = true;
      el.atlasResults.hidden = true;
      return;
    }
    el.atlasUpgradeSummary.hidden = false;
    el.atlasResults.hidden = false;
    const states = ATLAS.queryAtlas(ATLAS_DATA.items, {
      category: atlasState.tab,
      minLevel: atlasState.levelMin,
      maxLevel: atlasState.levelMax,
      query: atlasState.exactQuery ? "" : atlasState.query,
      field: atlasState.searchField,
      targetLevel: atlasState.targetLevel,
      favorites: atlasState.favorites,
      pins: atlasState.pins,
      levels: atlasState.levels,
      inventory: atlasState.inventory,
      upgradeStages: ATLAS_DATA.meta.upgradeStages,
      favoriteType: atlasState.favoriteType,
      soulFilter: atlasState.soulFilter,
      equipmentFilter: atlasState.equipmentFilter,
      noteSources: atlasState.noteSources,
      sortField: atlasState.sortField,
      sortDirection: atlasState.sortDirection
    });
    const items = filterAtlasExactItems(states.map(state => state.item));
    const visibleItems = new Set(items);
    const visibleStates = states.filter(state => visibleItems.has(state.item));
    const stateByItem = new Map(visibleStates.map(state => [state.item, state]));
    el.atlasUpgradeSummary.innerHTML = atlasExactQueryStatusHtml(items) + atlasUpgradeSummaryHtml(
      ATLAS.summarizeAtlasStates(visibleStates, atlasState.targetLevel)
    );
    if (equipmentExpanded) {
      const toggle = el.atlasUpgradeSummary.querySelector(".atlas-summary-equipment-toggle");
      if (toggle) {
        toggle.setAttribute("aria-expanded", "true");
        toggle.textContent = "收起所需装备";
        el.atlasUpgradeSummary.querySelector(".atlas-summary-equipment").classList.add("is-expanded");
      }
    }
    positionAtlasNoteFilter();
    // Query remains authoritative; reconcile identities without rebuilding the
    // other 176 cards for a favorite/pin/local inventory change.
    if (items.length) {
      const cards = new Map(Array.from(el.atlasResults.querySelectorAll("[data-atlas-item]"))
        .map(node => [node.dataset.atlasItem, node]));
      const visibleIds = new Set(items.map(item => String(item.id)));
      cards.forEach((card, id) => { if (!visibleIds.has(id)) card.remove(); });
      el.atlasResults.querySelectorAll('.empty').forEach(node => node.remove());
        items.forEach((item, index) => {
          const id = String(item.id);
          let card = cards.get(id);
          const markup = atlasItemHtml(item, stateByItem.get(item));
          if (!card) {
            const template = document.createElement('template'); template.innerHTML = markup;
            card = template.content.firstElementChild;
            atlasRenderedMarkup.set(card, markup);
          } else if (atlasRenderedMarkup.get(card) !== markup) {
            updateAtlasCardBody(card, item, stateByItem.get(item), markup);
          }
          if (el.atlasResults.children[index] !== card) el.atlasResults.insertBefore(card, el.atlasResults.children[index] || null);
        });
        restoreAtlasFocus(focus);
        return;
    }
    el.atlasResults.innerHTML = items.length
      ? items.map(item => atlasItemHtml(item, stateByItem.get(item))).join("")
      : '<div class="empty"><p>未找到匹配的图鉴弟子</p></div>';
    restoreAtlasFocus(focus);
  }

  function loadProgress() {
    try {
      const raw = ACCOUNT_STORAGE.getItem(PROG_STORE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return PROG.normalizeProgressStore(parsed, progressEquipmentCatalog, FDATA.items).disciples;
    } catch (e) {
      return [];
    }
  }

  function saveProgress() {
    try {
      const saved = ACCOUNT_STORAGE.setItem(PROG_STORE_KEY, JSON.stringify({ version: 2, disciples: progState.disciples }));
      if (saved === false) {
        el.progSaveTip.textContent = "未保存：当前账号不可写入";
        return;
      }
      el.progSaveTip.textContent = "已保存 " + new Date().toLocaleTimeString();
    } catch (e) {
      el.progSaveTip.textContent = "保存失败：浏览器本地存储不可用";
    }
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function findDisciple(id) {
    return progState.disciples.find((d) => d.id === id);
  }

  function setProgressStage(button) {
    if (button.disabled) return;
    const disciple = findDisciple(button.dataset.disciple);
    const item = disciple && disciple.items.find((entry) => entry.id === button.dataset.item);
    const stage = Number(button.dataset.idx);
    if (!item || !Number.isInteger(stage) || stage < 0 || stage > PROG.qualityStageLimit(item.quality)) return;
    item.progress = stage;
    saveProgress();
    renderProgress();
  }

  function closeProgressReorder() {
    progReorderState.active = false;
    progReorderState.draft = [];
    progReorderState.selectedId = null;
  }

  function renderProgressReorder() {
    if (!el.progReorderPanel) return;
    el.progReorderToggle.setAttribute("aria-expanded", String(progReorderState.active));
    el.progReorderPanel.hidden = !progReorderState.active;
    if (!progReorderState.active) {
      el.progReorderList.innerHTML = "";
      return;
    }
    el.progReorderTip.textContent = progReorderState.selectedId
      ? "已选择一名弟子，请选择要与其调换的另一名弟子"
      : "先选择一名弟子，再选择另一名弟子进行调换";
    el.progReorderList.innerHTML = progReorderState.draft.map((disciple, index) => {
      const selected = disciple.id === progReorderState.selectedId;
      return `<button type="button" class="seg prog-reorder-disciple${selected ? " active" : ""}" data-prog-reorder-disciple="${escapeHtml(disciple.id)}" aria-pressed="${selected}"><span>${index + 1}</span><strong>${escapeHtml(disciple.name || "未命名弟子")}</strong></button>`;
    }).join("");
  }

  function beginProgressReorder() {
    if (progState.disciples.length < 2) return;
    progReorderState.active = true;
    progReorderState.draft = progState.disciples.slice();
    progReorderState.selectedId = null;
    renderProgressReorder();
  }

  function saveProgressReorder() {
    if (!progReorderState.active) return;
    const currentId = progState.page > 0 && progState.disciples[progState.page - 1]
      ? progState.disciples[progState.page - 1].id
      : null;
    progState.disciples = progReorderState.draft.slice();
    progState.page = currentId
      ? Math.max(0, progState.disciples.findIndex((disciple) => disciple.id === currentId) + 1)
      : 0;
    closeProgressReorder();
    saveProgress();
    renderProgress();
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function initProgress() {
    if (!PROG || !FDATA) return;
    el.forgeView.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-view]");
      if (!btn) return;
      const nextView = btn.dataset.view;
      if (progState.view !== nextView) {
        invalidateForgeReturnSession("forge-view");
        const shared = syncSharedForgingSearchFrom(progState.view);
        progState.view = nextView;
        applySharedForgingSearch(nextView, shared);
      }
      applyForgeView();
      if (progState.view === "query" && sharedForgingSearch.capture().active) applyForging();
    });
    el.progAddDisciple.addEventListener("click", () => {
      progState.disciples.push({ id: uid(), name: "弟子" + (progState.disciples.length + 1), items: [] });
      progState.page = progState.disciples.length;
      saveProgress();
      renderProgress();
    });
    UI_PERFORMANCE.bindInput(el.progSearch, () => {
      progState.query = el.progSearch.value;
      progState.familyKey = EQUIP_FORGING.resolveProgressFamily(progressEquipmentCatalog, progState.query);
      if (sharedForgingSearch.capture().active) {
        const shared = sharedForgingSearch.update(progState.query);
        progState.query = shared.query;
        progState.familyKey = shared.familyKey;
      }
    }, progressRefresh);
    el.progSearchResults.addEventListener("click", (e) => {
      const stageButton = e.target.closest('button[data-act="set-stage"]');
      if (stageButton) {
        setProgressStage(stageButton);
        return;
      }
      const btn = e.target.closest("button[data-prog-disciple-index]");
      if (!btn) return;
      openProgressDisciple(Number(btn.dataset.progDiscipleIndex));
    });
    el.progPrev.addEventListener("click", () => {
      if (progState.page > 0) {
        progState.page -= 1;
        renderProgress();
      }
    });
    el.progNext.addEventListener("click", () => {
      if (progState.page < progState.disciples.length) {
        progState.page += 1;
        renderProgress();
      }
    });
    el.progReorderToggle.addEventListener("click", () => {
      if (progReorderState.active) closeProgressReorder();
      else beginProgressReorder();
      renderProgressReorder();
    });
    el.progReorderList.addEventListener("click", (e) => {
      const button = e.target.closest("[data-prog-reorder-disciple]");
      if (!button || !progReorderState.active) return;
      const discipleId = button.dataset.progReorderDisciple;
      if (!progReorderState.selectedId) {
        progReorderState.selectedId = discipleId;
      } else if (progReorderState.selectedId === discipleId) {
        progReorderState.selectedId = null;
      } else {
        progReorderState.draft = PROG.swapDisciples(progReorderState.draft, progReorderState.selectedId, discipleId);
        progReorderState.selectedId = null;
      }
      renderProgressReorder();
    });
    el.progReorderSave.addEventListener("click", saveProgressReorder);
    el.progReorderCancel.addEventListener("click", () => {
      closeProgressReorder();
      renderProgressReorder();
    });
    el.progDisciples.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === "pick-item") {
        const form = btn.closest("[data-add-form]");
        if (form) {
          form.querySelector(".prog-item-search").value = btn.dataset.equipmentName;
          form.dataset.selected = btn.dataset.optionKey;
          form.querySelector(".prog-item-list").hidden = true;
          const tip = form.querySelector(".prog-add-tip");
          if (tip) tip.textContent = "";
        }
        return;
      }
      const dId = btn.dataset.disciple;
      const d = findDisciple(dId);
      if (!d) return;
      if (act === "set-stage") {
        setProgressStage(btn);
      } else if (act === "toggle-add") {
        const form = el.progDisciples.querySelector(`[data-add-form="${dId}"]`);
        if (form) {
          form.hidden = !form.hidden;
          if (!form.hidden) renderItemOptions(form, "");
        }
      } else if (act === "add-item") {
        const form = el.progDisciples.querySelector(`[data-add-form="${dId}"]`);
        const selected = progressEquipmentCatalog.find((option) => `${option.forgeName}::${option.equipmentName}` === form.dataset.selected);
        const tip = form.querySelector(".prog-add-tip");
        if (!selected) {
          if (tip) tip.textContent = "未找到该装备，请从匹配列表中选择";
          return;
        }
        d.items.push({
          id: uid(), forgeName: selected.forgeName, equipmentName: selected.equipmentName,
          equipmentId: selected.equipmentId, cat: selected.cat, quality: "red", progress: 0
        });
        resetAddForm(form);
        saveProgress();
        renderProgress();
      } else if (act === "remove-item") {
        if (confirm("确定移除该装备？")) {
          d.items = d.items.filter((x) => x.id !== btn.dataset.item);
          saveProgress();
          renderProgress();
        }
      } else if (act === "switch-quality") {
        const it = d.items.find((x) => x.id === btn.dataset.item);
        if (!it) return;
        const nextQuality = it.quality === "orange" ? "red" : "orange";
        if (PROG.requiresQualityDowngradeConfirmation(it, nextQuality) &&
          !confirm("当前红色高锻进度将折算为橙金，原高锻进度无法恢复，是否继续？")) return;
        Object.assign(it, PROG.convertQuality(it, nextQuality));
        saveProgress();
        renderProgress();
      } else if (act === "remove-disciple") {
        if (confirm("确定移除该弟子及其全部装备？")) {
          progState.disciples = progState.disciples.filter((x) => x.id !== dId);
          saveProgress();
          renderProgress();
        }
      }
    });
    el.progDisciples.addEventListener("input", (e) => {
      if (e.target.classList.contains("prog-item-search")) {
        const form = e.target.closest("[data-add-form]");
        if (form) {
          form.dataset.selected = "";
          renderItemOptions(form, e.target.value);
        }
      }
    });
    el.progDisciples.addEventListener("change", (e) => {
      if (e.target.classList.contains("prog-name")) {
        const d = findDisciple(e.target.dataset.disciple);
        if (d) {
          d.name = e.target.value.trim() || d.name;
          saveProgress();
          renderProgress();
        }
      }
    });
    applyForgeView();
  }

  function applyForgeView() {
    el.forgeView.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === progState.view);
    });
    el.forgeQuery.hidden = progState.view !== "query";
    el.forgeProgress.hidden = progState.view !== "progress";
    let purpleHost = document.getElementById("forge-purple-reference");
    if (!purpleHost) {
      purpleHost = document.createElement("section");
      purpleHost.id = "forge-purple-reference";
      el.forgeQuery.after(purpleHost);
    }
    purpleHost.hidden = progState.view !== "purple";
    if (progState.view === "purple") window.WORKBOOK_REFERENCE_UI.mount(window, purpleHost, "forging");
    if (progState.view === "progress") renderProgress();
  }

  function matchOrangeItems(keyword) {
    return EQUIP_FORGING.searchProgressEquipmentCatalog(progressEquipmentCatalog, keyword).slice(0, 20);
  }

  function renderItemOptions(form, keyword) {
    const list = form.querySelector(".prog-item-list");
    const matches = matchOrangeItems(keyword);
    list.innerHTML = matches.map((i) =>
      `<button type="button" class="prog-item-opt" data-act="pick-item" data-option-key="${escapeHtml(`${i.forgeName}::${i.equipmentName}`)}" data-equipment-name="${escapeHtml(i.equipmentName)}"><span class="progress-equipment-name progress-equipment-red">${escapeHtml(i.equipmentName)}</span><span class="muted">${escapeHtml(i.cat)}</span></button>`
    ).join("");
    list.hidden = matches.length === 0;
  }

  function resetAddForm(form) {
    form.querySelector(".prog-item-search").value = "";
    form.querySelector(".prog-item-list").innerHTML = "";
    form.querySelector(".prog-item-list").hidden = true;
    form.dataset.selected = "";
    const tip = form.querySelector(".prog-add-tip");
    if (tip) tip.textContent = "";
  }

  function stageTokensHtml(tokens) {
    return PROG.sortMaterialTokens(tokens).map((tk) => forgingTokenHtml(tk, false, true, true)).join("");
  }

  function progressSummaryHtml(materials, overall) {
    return `<div class="prog-material-grid${overall ? " prog-material-grid-overall" : ""}">${materials.map((material) => {
      const q = material.q === "紫" ? "mat-purple" : "mat-orange";
      return `<span class="mat material-token ${q}">${escapeHtml(material.n)} ×${material.count}</span>`;
    }).join("")}</div>`;
  }

  function equipmentHtml(d, it, options) {
    const opts = options || {};
    const hitStageIndexes = opts.hitStageIndexes || new Set();
    const readOnly = opts.readOnly === true;
    const stageReadOnly = readOnly && opts.editStage !== true;
    const item = PROG.findItem(FDATA, it.forgeName || it.name);
    if (!item) {
      return `<div class="prog-equip"><span class="forge-name">${escapeHtml(it.equipmentName || it.name)}</span><span class="muted">（锻造数据缺失）</span></div>`;
    }
    const limit = PROG.qualityStageLimit(it.quality);
    const chips = item.stages.slice(0, limit).map((st, i) => {
      let cls = "prog-stage";
      if (i < it.progress) cls += " done";
      if (i === it.progress) cls += " next";
      if (hitStageIndexes.has(i)) cls += " search-hit";
      const label = escapeHtml(FORG.stageLabel(st.stage));
      return `<button type="button" class="${cls}" data-act="set-stage" data-disciple="${d.id}" data-item="${it.id}" data-idx="${i}" title="${stageReadOnly ? label : `点击设为当前锻造阶段：${label}`}"${stageReadOnly ? " disabled" : ""}>${label}</button>`;
    }).join("") + `<button type="button" class="prog-stage done-all${it.progress >= limit ? " next" : ""}" data-act="set-stage" data-disciple="${d.id}" data-item="${it.id}" data-idx="${limit}" title="${stageReadOnly ? "全部完成" : "点击设为全部完成"}"${stageReadOnly ? " disabled" : ""}>全部完成</button>`;
    const next = PROG.nextStage(item, it.progress, it.quality);
    const remaining = PROG.remainingStages(item, it.progress, it.quality);
    const status = PROG.progressStatus(it);
    const displayName = it.equipmentName || item.name;
    const nameHtml = `<button type="button" class="progress-equipment-name progress-equipment-${status.tier} progress-equipment-link" data-item-menu-source="forging" data-item-name="${escapeHtml(displayName)}" data-progress-record="${escapeHtml(it.id)}" title="打开${escapeHtml(displayName)}查询选项">${escapeHtml(displayName)}</button>`;
    const unavailableHtml = it.equipmentId ? "" : '<span class="muted progress-equipment-unavailable">暂无装备属性</span>';
    const nextHtml = next ? `${escapeHtml(FORG.stageLabel(next.stage))}：${stageTokensHtml(next.tokens)}` : "全部锻造完成";
    const remRows = remaining.map((st, remainingIndex) => {
      const stageIndex = Math.max(0, it.progress | 0) + remainingIndex;
      return `<tr${hitStageIndexes.has(stageIndex) ? ' class="search-hit-row"' : ""}><td><div class="prog-stage-label">${escapeHtml(FORG.stageLabel(st.stage))}</div></td><td><div class="prog-stage-materials">${stageTokensHtml(st.tokens)}</div></td></tr>`;
    }).join("");
    return `<div class="prog-equip" data-prog-card-key="${escapeHtml(opts.context || "disciple")}:${escapeHtml(d.id)}:${escapeHtml(it.id)}">
      <div class="prog-equip-head">
        <span class="cat">${item.cat}</span>
        ${nameHtml}
        ${unavailableHtml}
        <span class="muted progress-forge-status">${status.label}</span>
        ${readOnly ? "" : `<button type="button" class="seg progress-quality-toggle" data-act="switch-quality" data-disciple="${d.id}" data-item="${it.id}" aria-label="切换${escapeHtml(displayName)}品质">切换品质</button>`}
        ${readOnly ? "" : `<button type="button" class="seg danger" data-act="remove-item" data-disciple="${d.id}" data-item="${it.id}">移除</button>`}
      </div>
      <div class="prog-stages">${chips}</div>
      <div class="prog-next">下一阶段：${nextHtml}</div>
      <details class="prog-material-details"${hitStageIndexes.size ? " open" : ""}>
      <summary>剩余材料 · ${remaining.length} 阶段</summary>
      <table class="mini-table prog-material-table">
        <colgroup><col class="prog-stage-col"><col class="prog-material-col"></colgroup>
        <tbody>${remRows || '<tr><td colspan="2">已完成全部阶段</td></tr>'}</tbody>
      </table>
      </details>
    </div>`;
  }

  function discipleHtml(d) {
    const itemsHtml = d.items.slice().sort((a, b) => {
      const ia = PROG_CAT_ORDER.indexOf(a.cat);
      const ib = PROG_CAT_ORDER.indexOf(b.cat);
      return (ia === -1 ? PROG_CAT_ORDER.length : ia) - (ib === -1 ? PROG_CAT_ORDER.length : ib);
    }).map((it) => equipmentHtml(d, it)).join("");
    const summary = PROG.discipleSummary(FDATA, d);
    return `<div class="prog-disciple" data-disciple="${d.id}">
      <div class="prog-disciple-head">
        <input class="prog-name" data-disciple="${d.id}" aria-label="弟子名称" value="${escapeHtml(d.name)}">
        <button type="button" class="seg" data-act="toggle-add" data-disciple="${d.id}">+ 添加装备</button>
        <button type="button" class="seg danger" data-act="remove-disciple" data-disciple="${d.id}">移除弟子</button>
      </div>
      <div class="prog-add-form" data-add-form="${d.id}" hidden>
        <div class="prog-pick">
        <input class="prog-item-search" aria-label="添加装备名称" placeholder="输入普通名或神兵名自动匹配装备…" autocomplete="off">
          <div class="prog-item-list" hidden></div>
        </div>
        <button type="button" class="seg" data-act="add-item" data-disciple="${d.id}">添加</button>
        <span class="prog-add-tip muted-tip"></span>
      </div>
      ${itemsHtml || '<div class="muted-tip">该弟子还没有装备</div>'}
      <div class="prog-summary">
        <h4 class="drop-title">该弟子剩余材料汇总<span class="drop-count">${summary.materials.length} 种</span></h4>
        ${summary.materials.length ? progressSummaryHtml(summary.materials) : '<div class="muted-tip">无</div>'}
      </div>
    </div>`;
  }

  function renderOverallSummary() {
    const mats = PROG.overallSummary(FDATA, progState.disciples);
    el.progOverall.innerHTML = `<div class="drop-item-title">全体弟子剩余材料汇总（${progState.disciples.length} 名弟子）</div>` +
      (mats.length
        ? progressSummaryHtml(mats, true)
        : '<div class="muted-tip">暂无数据，添加弟子和装备后自动汇总</div>');
  }

  function progressSearchSection(title, count, body, emptyText) {
    return `<section class="prog-search-section">
      <h3 class="drop-title">${title}<span class="drop-count">${count} 条</span></h3>
      ${body || `<div class="muted-tip">${emptyText}</div>`}
    </section>`;
  }

  function openProgressDisciple(index) {
    if (!Number.isInteger(index) || index < 0 || index >= progState.disciples.length) return;
    progState.query = "";
    progState.familyKey = null;
    el.progSearch.value = "";
    progState.page = index + 1;
    renderProgress();
  }

  function renderProgressSearch() {
    const disciples = PROG.searchDisciples(progState.disciples, progState.query);
    const result = PROG.searchEquipment(FDATA, progState.disciples, progState.query, progressEquipmentCatalog, progState.familyKey);
    if (!disciples.length && !result.owned.length && !result.required.length) {
      el.progSearchResults.innerHTML = '<div class="empty"><p>未找到匹配的弟子或装备</p></div>';
      return;
    }

    const discipleHtml = disciples.length ? `<section class="prog-search-section prog-disciple-results">
      <h3 class="drop-title">匹配弟子<span class="drop-count">${disciples.length} 名</span></h3>
      <div class="prog-disciple-matches">${disciples.map((entry) => `<button type="button" class="seg" data-prog-disciple-index="${entry.index}">${escapeHtml(entry.disciple.name || "未命名弟子")}</button>`).join("")}</div>
    </section>` : "";

    const ownedHtml = result.owned.map((entry) => `<div class="prog-search-relation">
      <div class="prog-search-context">${escapeHtml(PROG.buildOwnedSearchLabel(entry))}</div>
      ${equipmentHtml(entry.disciple, entry.progressItem, { readOnly: true, editStage: true, context: "owned" })}
    </div>`).join("");

    const requiredHtml = result.required.map((entry) => {
      const presentation = PROG.buildRequiredSearchPresentation(entry);
      const hitsHtml = presentation.segments.map((segment) => `<span class="prog-search-hit">
        <b>${escapeHtml(FORG.stageLabel(segment.stage))}</b>
        ${segment.tokens.map((token) => forgingTokenHtml({ n: token.name, q: token.quality }, true, true, true)).join("")}
      </span>`).join('<span class="prog-search-separator">；</span>');
      return `<div class="prog-search-relation">
        <div class="prog-search-requirement"><strong class="prog-search-owner">${escapeHtml(presentation.ownerLabel)}</strong><span>的锻造需要该装备：</span><span class="prog-search-hits">${hitsHtml}</span></div>
        ${equipmentHtml(entry.disciple, entry.progressItem, {
          readOnly: true,
          editStage: true,
          context: "required",
          hitStageIndexes: new Set(presentation.hitStageIndexes)
        })}
      </div>`;
    }).join("");

    el.progSearchResults.innerHTML = discipleHtml +
      progressSearchSection("弟子直接持有", result.owned.length, ownedHtml, "没有弟子直接持有匹配装备") +
      progressSearchSection("尚未完成的锻造材料需求", result.required.length, requiredHtml, "没有尚未完成的材料需求");
  }

  function applyProgressSearch() {
    const exact = progState.familyKey ? null : PROG.searchDisciples(progState.disciples, progState.query).find((entry) => entry.exact);
    if (exact) openProgressDisciple(exact.index);
    else renderProgress();
  }

  function renderProgress() {
    // These snapshots are ephemeral DOM state, never part of account storage.
    const roots = [el.progDisciples, el.progSearchResults];
    const forms = Array.from(el.progDisciples.querySelectorAll("[data-add-form]")).map((form) => ({
      id: form.dataset.addForm,
      hidden: form.hidden,
      value: form.querySelector(".prog-item-search").value,
      selected: form.dataset.selected,
      listHidden: form.querySelector(".prog-item-list").hidden,
      listScroll: form.querySelector(".prog-item-list").scrollTop,
      tip: form.querySelector(".prog-add-tip").textContent
    }));
    const names = Array.from(el.progDisciples.querySelectorAll(".prog-name")).map((input) => ({ id: input.dataset.disciple, value: input.value }));
    const expanded = roots.map((root) => Array.from(root.querySelectorAll("[data-prog-card-key]")).map((card) => ({
      id: card.dataset.progCardKey,
      open: card.querySelector("details").open
    })));
    const active = document.activeElement;
    const rootIndex = roots.findIndex((root) => root.contains(active));
    const focus = rootIndex < 0 ? null : {
      rootIndex,
      tag: active.tagName,
      classes: active.className,
      data: JSON.stringify(Object.assign({}, active.dataset)),
      card: active.closest("[data-prog-card-key]")?.dataset.progCardKey,
      form: active.closest("[data-add-form]")?.dataset.addForm,
      start: active.selectionStart,
      end: active.selectionEnd,
      top: active.getBoundingClientRect().top
    };
    renderProgressContent();
    forms.forEach((draft) => {
      const form = Array.from(el.progDisciples.querySelectorAll("[data-add-form]")).find((node) => node.dataset.addForm === draft.id);
      if (!form) return;
      form.hidden = draft.hidden;
      form.querySelector(".prog-item-search").value = draft.value;
      if (draft.selected) form.dataset.selected = draft.selected;
      if (!draft.hidden) renderItemOptions(form, draft.value);
      const list = form.querySelector(".prog-item-list");
      list.hidden = draft.listHidden;
      list.scrollTop = draft.listScroll;
      form.querySelector(".prog-add-tip").textContent = draft.tip;
    });
    names.forEach((draft) => {
      const input = Array.from(el.progDisciples.querySelectorAll(".prog-name")).find((node) => node.dataset.disciple === draft.id);
      if (input) input.value = draft.value;
    });
    roots.forEach((root, index) => {
      const cards = Array.from(root.querySelectorAll("[data-prog-card-key]"));
      expanded[index].forEach((entry) => {
        const card = cards.find((node) => node.dataset.progCardKey === entry.id);
        if (card) card.querySelector("details").open = entry.open;
      });
    });
    if (!focus) return;
    const target = Array.from(roots[focus.rootIndex].querySelectorAll("button,input,summary")).find((node) =>
      node.tagName === focus.tag && (focus.data !== "{}" || node.className === focus.classes) &&
      JSON.stringify(Object.assign({}, node.dataset)) === focus.data &&
      node.closest("[data-prog-card-key]")?.dataset.progCardKey === focus.card &&
      node.closest("[data-add-form]")?.dataset.addForm === focus.form);
    if (!target || target.disabled) return;
    target.focus({ preventScroll: true });
    if (typeof focus.start === "number") target.setSelectionRange(focus.start, focus.end);
    if (focus.top >= 0 && focus.top < window.innerHeight) window.scrollBy(0, target.getBoundingClientRect().top - focus.top);
  }

  function renderProgressContent() {
    progressRefresh.cancel();
    const total = progState.disciples.length;
    if (progState.page > total) progState.page = total;
    if (progState.page < 0) progState.page = 0;
    const page = progState.page;
    const searching = progState.query.trim() !== "";
    if ((searching || total < 2) && progReorderState.active) closeProgressReorder();
    el.progPager.hidden = searching;
    el.progReorderToggle.hidden = total < 2;
    renderProgressReorder();
    el.progSearchResults.hidden = !searching;
    if (searching) {
      el.progOverall.hidden = true;
      el.progDisciples.hidden = true;
      el.progOverall.innerHTML = "";
      el.progDisciples.innerHTML = "";
      renderProgressSearch();
      return;
    }
    el.progSearchResults.innerHTML = "";
    el.progPrev.hidden = total === 0;
    el.progNext.hidden = total === 0;
    el.progPageTitle.textContent = page === 0
      ? "全体弟子剩余材料汇总"
      : (progState.disciples[page - 1] ? progState.disciples[page - 1].name : "弟子");
    el.progPrev.disabled = page === 0;
    el.progNext.disabled = page >= total;
    el.progOverall.hidden = page !== 0;
    el.progDisciples.hidden = page === 0;
    if (page === 0) {
      renderOverallSummary();
      el.progDisciples.innerHTML = "";
    } else {
      const d = progState.disciples[page - 1];
      el.progOverall.innerHTML = "";
      el.progDisciples.innerHTML = d ? discipleHtml(d) : "";
    }
  }

  function dropSectionHtml(title, entries, fmt) {
    if (!entries.length) return "";
    const body = entries.map(fmt).join("");
    return `<div class="drop-block">
      <h3 class="drop-title">${title}<span class="drop-count">${entries.length} 处</span></h3>
      <div class="drop-pos">${body}</div>
    </div>`;
  }

  function dropItemHtml(g) {
    const fmtStage = (e) => `<span class="drop-chip">${e.chapter}-${e.stage}</span>`;
    const fmtReward = (e) => `<span class="drop-chip">第${e.chapter}章</span>`;
    return `<div class="drop-item">
      <h3 class="drop-item-title"><button type="button" class="drop-result-item-link" data-drop-item="${escapeHtml(g.item)}" title="打开${escapeHtml(g.item)}查询选项">${escapeHtml(g.item)}</button></h3>
      ${dropSectionHtml("普通关卡", g.normal, fmtStage)}
      ${dropSectionHtml("英雄关卡", g.hero, fmtStage)}
      ${dropSectionHtml("声望奖励", g.reward, fmtReward)}
    </div>`;
  }

  function applyDrops() {
    dropsRefresh.cancel();
    const q = DROPS.normalize(el.dropSearch.value);
    el.dropDefaultOrange.hidden = Boolean(q);
    if (!q) {
      el.dropResults.innerHTML = "";
      return;
    }
    const groups = DROPS.groupRelatedDrops(DROP_DATA, q);
    el.dropResults.innerHTML = groups.length
      ? groups.map(dropItemHtml).join("")
      : '<div class="empty"><p>未找到匹配道具</p></div>';
  }

  function renderForgingSummary() {
    el.forgeSummaryHead.innerHTML = "<tr><th>装备名称</th>" +
      FDATA.meta.stageNames.map((s) => `<th>${escapeHtml(FORG.stageLabel(s))}</th>`).join("") +
      "<th>合计</th></tr>";
    el.forgeSummary.innerHTML = FDATA.summary.map((s) => "<tr><td class=\"cat\">" + s.cat + "</td>" +
      s.stages.map((v, index) => `<td data-label="${escapeHtml(FORG.stageLabel(FDATA.meta.stageNames[index]))}"><div class="forge-summary-materials">${FORG.splitMaterials(v).map((p) => `<div class="mat-line">${p}</div>`).join("")}</div></td>`).join("") +
      `<td class="badge" data-label="合计"><div class="forge-summary-materials">${FORG.splitMaterials(s.total).map((p) => `<div class="mat-line">${p}</div>`).join("")}</div></td></tr>`).join("");
    forgingViewRendered = true;
  }

  function bindForging() {
    el.forgeMode.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-mode]");
      if (!btn) return;
      if (forgeState.mode !== btn.dataset.mode) invalidateForgeReturnSession("forge-mode");
      forgeState.mode = btn.dataset.mode;
      applyForging();
    });
    UI_PERFORMANCE.bindInput(el.forgeSearch, () => {
      invalidateForgeReturnSession("forge-search");
      forgeState.query = el.forgeSearch.value;
      if (sharedForgingSearch.capture().active) sharedForgingSearch.update(forgeState.query);
    }, forgingRefresh);
  }

  function forgingTokenHtml(tk, hit, materialMode, navigable) {
    if (tk.dash) return '<span class="mat-dash">—</span>';
    const q = tk.q === "紫" ? "mat-purple" : "mat-orange";
    const classes = `mat ${q}${materialMode ? " material-token" : ""}${hit ? " hit" : ""}`;
    return navigable
      ? `<button type="button" class="${classes} forging-material-link" data-item-menu-source="forging" data-item-name="${escapeHtml(tk.n)}" title="打开${escapeHtml(tk.n)}查询选项">${escapeHtml(tk.n)}</button>`
      : `<span class="${classes}">${escapeHtml(tk.n)}</span>`;
  }

  function forgingRowHtml(item, hits) {
    const eqClass = item.quality === "紫" ? "eq-purple" : "eq-orange";
    const stageHit = hits ? new Set(hits.map((h) => h.stageIdx)) : null;
    const tokenHit = hits ? new Map(hits.map((h) => [`${h.stageIdx}:${h.tokenIdx}`, true])) : null;
    const equipmentName = `${escapeHtml(item.cat)}-${escapeHtml(item.name)}`;
    const equipmentNameHtml = `<button type="button" class="eq-block ${eqClass} forging-equipment-link" data-item-menu-source="forging" data-item-name="${escapeHtml(item.name)}" title="打开${escapeHtml(item.name)}查询选项">${equipmentName}</button>`;
    return `<tr${stageHit ? ' class="hit-row"' : ""}>
      <td class="forge-eq">
        ${equipmentNameHtml}
      </td>
      ${item.stages.map((st, si) => {
        const cellHit = stageHit ? stageHit.has(si) : false;
        return `<td data-label="${escapeHtml(FORG.stageLabel(FDATA.meta.stageNames[si]))}"${cellHit ? ' class="hit-cell"' : ""}><div class="forge-stage-materials">${st.tokens.map((tk, ti) => {
          const hit = tokenHit ? tokenHit.has(`${si}:${ti}`) : false;
          return `<div class="mat-line">${forgingTokenHtml(tk, hit, true, true)}</div>`;
        }).join("")}</div></td>`;
      }).join("")}
    </tr>`;
  }

  function applyForging() {
    forgingRefresh.cancel();
    const q = FORG.normalizeName(forgeState.query);
    const tableHead = `<tr><th>装备</th>${FDATA.meta.stageNames.map((s) => `<th>${escapeHtml(FORG.stageLabel(s))}</th>`).join("")}</tr>`;
    el.forgeMode.querySelectorAll("button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === forgeState.mode);
    });
    if (!q) {
      el.forgeResults.innerHTML = "";
      el.forgeResults.hidden = true;
      return;
    }
    el.forgeResults.hidden = false;
    if (forgeState.mode === "main") {
      const items = FORG.findMain(FDATA.items, q);
      el.forgeResults.innerHTML = items.length
        ? `<div class="forge-scroll forge-scroll-main mobile-scroll-region" tabindex="0" aria-label="主锻造装备材料表，可左右滑动"><table class="forge-h-table"><thead>${tableHead}</thead><tbody>${items.map((i) => forgingRowHtml(i, null)).join("")}</tbody></table></div>`
        : '<div class="empty"><p>未找到该主锻造装备</p></div>';
    } else {
      const found = FORG.findAsMaterial(FDATA.items, q);
      el.forgeResults.innerHTML = found.length
        ? `<div class="forge-scroll forge-scroll-material mobile-scroll-region" tabindex="0" aria-label="素材装备匹配表，可左右滑动"><table class="forge-h-table"><thead>${tableHead}</thead><tbody>${found.map((r) => forgingRowHtml(r.item, r.hits)).join("")}</tbody></table></div>`
        : '<div class="empty"><p>未找到使用该素材的主锻造装备</p></div>';
    }
  }

  function renderChips() {
    const compactLabels = { "敌方减攻": "减攻", "敌方减防": "减防", "敌方减血": "减血" };
    el.chips.innerHTML = DATA.meta.attrTypes
      .map((a) => `<button type="button" class="chip" data-attr="${escapeHtml(a)}" aria-label="${escapeHtml(a)}" title="${escapeHtml(a)}"><span class="equipment-chip-full">${escapeHtml(a)}</span><span class="equipment-chip-short" aria-hidden="true">${escapeHtml(compactLabels[a] || a)}</span></button>`)
      .join("");
  }

  function renderCategoryButtons() {
    const categories = Array.isArray(DATA.meta.categories) ? DATA.meta.categories : [];
    el.categoryBtns.innerHTML = '<button type="button" class="seg" data-category="">除典籍外</button>' +
      categories.map((category) => `<button type="button" class="seg" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("") +
      `<button type="button" class="seg equipment-favorites-category" data-category="${EQUIPMENT_FAVORITES_CATEGORY}">${EQUIPMENT_FAVORITES_CATEGORY}</button>`;
  }

  function bindEvents() {
    UI_PERFORMANCE.bindInput(el.search, () => {
      invalidateProgressReturnSession("equipment-filter");
      state.search = el.search.value;
      state.activated = hasEquipmentConditions();
    }, equipmentRefresh);
    equipmentMobileQuery.addEventListener("change", () => {
      if (state.activated) apply();
    });
    el.categoryBtns.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-category]");
      if (!btn) return;
      invalidateProgressReturnSession("equipment-filter");
      const nextSelection = Q.nextEquipmentCategoryState(state, btn.dataset.category, EQUIPMENT_FAVORITES_CATEGORY);
      state.category = nextSelection.category;
      state.favoritesOnly = nextSelection.favoritesOnly;
      state.activated = hasEquipmentConditions();
      apply();
    });
    el.mainBtns.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-main]");
      if (!btn) return;
      invalidateProgressReturnSession("equipment-filter");
      state.main = btn.dataset.main;
      state.activated = true;
      apply();
    });
    el.showMain.addEventListener("change", () => {
      state.showMain = el.showMain.checked;
      apply();
    });
    el.chips.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      invalidateProgressReturnSession("equipment-filter");
      const attr = btn.dataset.attr;
      const idx = state.filters.indexOf(attr);
      if (idx >= 0) {
        state.filters.splice(idx, 1);
      } else {
        state.filters.push(attr);
      }
      if (state.filters.indexOf(state.sortAttr) === -1) {
        state.sortAttr = state.filters.length ? state.filters[0] : null;
      }
      state.activated = hasEquipmentConditions();
      apply();
    });
    el.sortAttrBtns.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-attr]");
      if (!btn) return;
      invalidateProgressReturnSession("equipment-filter");
      state.sortAttr = btn.dataset.attr;
      apply();
    });
    el.sortTierBtns.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-tier]");
      if (!btn) return;
      invalidateProgressReturnSession("equipment-filter");
      state.valueSource = btn.dataset.tier;
      apply();
    });
    el.clearAll.addEventListener("click", () => {
      invalidateProgressReturnSession("equipment-filter");
      resetEquipmentView();
    });
    el.emptyClear.addEventListener("click", () => {
      invalidateProgressReturnSession("equipment-filter");
      resetEquipmentView();
    });
    el.results.addEventListener("click", (event) => {
      const favoriteButton = event.target.closest("[data-equipment-favorite]");
      if (favoriteButton) {
        toggleEquipmentFavorite(favoriteButton.dataset.equipmentFavorite);
        return;
      }
      const compareButton = event.target.closest("[data-compare-add]");
      if (compareButton) {
        toggleEquipmentComparison(compareButton.dataset.compareAdd);
        return;
      }
      const button = event.target.closest(".book-detail-toggle");
      if (!button) return;
      event.stopPropagation();
      toggleBookDetailPopover(button);
    });
    el.compareToggle.addEventListener("click", () => {
      state.comparison.expanded = !state.comparison.expanded;
      renderEquipmentComparison();
    });
    el.comparePanel.addEventListener("click", handleEquipmentCompareClick);
    el.comparePanel.addEventListener("change", handleEquipmentCompareChange);
    el.bookDetailClose.addEventListener("click", closeBookDetailPopover);
    el.bookDetailPopover.addEventListener("click", (event) => event.stopPropagation());
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".book-detail-toggle")) closeBookDetailPopover();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeBookDetailPopover();
    });
    window.addEventListener("resize", closeBookDetailPopover);
    window.addEventListener("scroll", closeBookDetailPopover, true);
  }

  function selectedComparisonItems() {
    return state.comparison.itemIds.map((id) => DATA.items.find((item) => item.id === id)).filter(Boolean);
  }

  function reconcileComparisonDimensions() {
    const available = EQUIP_COMPARE.availableDimensions(selectedComparisonItems(), state.comparison.tier);
    state.comparison.dimensions = state.comparison.dimensions.filter((dimension) => available.indexOf(dimension) >= 0);
    return available;
  }

  function toggleEquipmentComparison(itemId) {
    const item = DATA.items.find((entry) => entry.id === itemId);
    if (!item) return;
    const next = EQUIP_COMPARE.toggleSelection(state.comparison.itemIds, state.comparison.group, item);
    if (!next.changed) return;
    invalidateProgressReturnSession("equipment-filter");
    state.comparison.itemIds = next.itemIds;
    state.comparison.group = next.group;
    if (next.selected) state.comparison.expanded = true;
    if (!next.itemIds.length) {
      state.comparison.dimensions = [];
      state.comparison.started = false;
    }
    reconcileComparisonDimensions();
    apply();
  }

  function toggleEquipmentFavorite(itemId) {
    const item = DATA.items.find((entry) => entry.id === itemId);
    if (!item) return;
    invalidateProgressReturnSession("equipment-filter");
    const index = state.favorites.indexOf(itemId);
    if (index >= 0) state.favorites.splice(index, 1);
    else state.favorites.push(itemId);
    saveEquipmentFavorites();
    apply();
  }

  function removeEquipmentFromComparison(itemId) {
    invalidateProgressReturnSession("equipment-filter");
    state.comparison.itemIds = state.comparison.itemIds.filter((id) => id !== itemId);
    if (!state.comparison.itemIds.length) {
      state.comparison.group = null;
      state.comparison.dimensions = [];
      state.comparison.started = false;
    }
    reconcileComparisonDimensions();
    apply();
  }

  function clearEquipmentComparison() {
    invalidateProgressReturnSession("equipment-filter");
    state.comparison.itemIds = [];
    state.comparison.group = null;
    state.comparison.dimensions = [];
    state.comparison.started = false;
    state.comparison.expanded = false;
    apply();
  }

  function equipmentCompareActionHtml(item) {
    const action = EQUIP_COMPARE.selectionAction(state.comparison.itemIds, state.comparison.group, item);
    const title = action.incompatible ? ' title="仅可加入同一大类装备"' : action.selected ? ' title="再次点击取消加入"' : "";
    return `<button type="button" class="seg equipment-compare-add${action.selected ? " is-added" : ""}" data-compare-add="${escapeHtml(item.id)}"${action.disabled ? " disabled" : ""}${title}>${action.label}</button>`;
  }

  function compareCellValueHtml(row, dimension) {
    if (!row.available) return '<span class="equipment-compare-unavailable">该档位无数据</span>';
    const entry = row.values[dimension];
    if (!entry) return '<span class="equipment-compare-unavailable">—</span>';
    const value = `<span class="${entry.isMax ? "equipment-compare-highest" : "equipment-compare-value"}">${escapeHtml(entry.display)}</span>`;
    const difference = entry.differenceDisplay
      ? `（<span class="equipment-compare-difference">${escapeHtml(entry.differenceDisplay)}</span>）`
      : "";
    return value + difference;
  }

  function renderEquipmentComparisonResult(items) {
    if (!state.comparison.started) return "";
    if (items.length < 2) return '<div class="equipment-compare-empty">至少选择2件同类装备</div>';
    if (!state.comparison.dimensions.length) return '<div class="equipment-compare-empty">请选择一个或多个对比维度</div>';
    const model = EQUIP_COMPARE.compareItems(items, state.comparison.tier, state.comparison.dimensions);
    if (!model.rows.some((row) => row.available)) {
      return '<div class="equipment-compare-empty">所选装备在该档位均无属性数据</div>';
    }
    const desktop = `<div class="equipment-compare-table-wrap"><table class="equipment-compare-table"><thead><tr><th>对比维度</th>${model.rows.map((row) =>
      `<th>${equipmentNameHtml(row.item)}</th>`
    ).join("")}</tr></thead><tbody>${model.dimensions.map((dimension) => `<tr><th>${escapeHtml(dimension)}</th>${model.rows.map((row) =>
      `<td>${compareCellValueHtml(row, dimension)}</td>`
    ).join("")}</tr>`).join("")}</tbody></table></div>`;
    const mobile = `<div class="equipment-compare-cards">${model.rows.map((row) => `<article class="equipment-compare-card"><header>${equipmentNameHtml(row.item)}</header>${row.available
      ? `<dl>${model.dimensions.map((dimension) => `<div><dt>${escapeHtml(dimension)}</dt><dd>${compareCellValueHtml(row, dimension)}</dd></div>`).join("")}</dl>`
      : '<div class="equipment-compare-unavailable">该档位无数据</div>'}</article>`).join("")}</div>`;
    return desktop + mobile;
  }

  function renderEquipmentComparison() {
    const items = selectedComparisonItems();
    const availableDimensions = reconcileComparisonDimensions();
    el.comparePanel.classList.toggle("is-empty", items.length === 0);
    el.compareToggle.setAttribute("aria-expanded", String(state.comparison.expanded));
    el.compareToggle.innerHTML = `<span>装备对比（${items.length}）</span><span aria-hidden="true">${state.comparison.expanded ? "▾" : "▸"}</span>`;
    el.compareBody.hidden = !state.comparison.expanded;
    if (!state.comparison.expanded) return;
    el.compareSelected.innerHTML = items.length
      ? `<div class="equipment-compare-selected-head"><strong>${escapeHtml(state.comparison.group)}大类</strong><button type="button" class="link-btn" data-compare-action="clear-items">清空全部</button></div><div class="equipment-compare-selected-list">${items.map((item) =>
        `<span class="equipment-compare-selected-item">${equipmentNameHtml(item)}<button type="button" data-compare-remove="${escapeHtml(item.id)}" aria-label="移除${escapeHtml(item.name)}">×</button></span>`
      ).join("")}</div>`
      : '<p class="muted-tip">从下方搜索或筛选结果中加入同一大类装备。</p>';
    const tiers = ["紫色", "橙色", "橙金", "红色", "红金"];
    el.compareControls.innerHTML = items.length ? `<div class="equipment-compare-control-row"><label><span>对比档位</span><select data-compare-tier>${tiers.map((tier) =>
      `<option value="${tier}"${tier === state.comparison.tier ? " selected" : ""}>${tier}</option>`
    ).join("")}</select></label><div class="equipment-compare-dimension-actions"><button type="button" class="link-btn" data-compare-action="select-all">全选维度</button><button type="button" class="link-btn" data-compare-action="clear-dimensions">清空维度</button></div></div><div class="equipment-compare-dimensions">${availableDimensions.map((dimension) =>
      `<button type="button" class="chip${state.comparison.dimensions.indexOf(dimension) >= 0 ? " active" : ""}" data-compare-dimension="${escapeHtml(dimension)}">${escapeHtml(dimension)}</button>`
    ).join("") || '<span class="muted-tip">当前档位没有可比较的副属性</span>'}</div><button type="button" class="seg active equipment-compare-start" data-compare-action="start">开始对比</button>` : "";
    el.compareMessage.textContent = items.length < 2 ? "至少选择2件同类装备" : state.comparison.dimensions.length ? "" : "请选择一个或多个对比维度";
    el.compareResult.innerHTML = renderEquipmentComparisonResult(items);
  }

  function handleEquipmentCompareClick(event) {
    const removeButton = event.target.closest("[data-compare-remove]");
    if (removeButton) {
      removeEquipmentFromComparison(removeButton.dataset.compareRemove);
      return;
    }
    const dimensionButton = event.target.closest("[data-compare-dimension]");
    if (dimensionButton) {
      invalidateProgressReturnSession("equipment-filter");
      const dimension = dimensionButton.dataset.compareDimension;
      const index = state.comparison.dimensions.indexOf(dimension);
      if (index >= 0) state.comparison.dimensions.splice(index, 1);
      else state.comparison.dimensions.push(dimension);
      renderEquipmentComparison();
      return;
    }
    const actionButton = event.target.closest("[data-compare-action]");
    if (!actionButton) return;
    const action = actionButton.dataset.compareAction;
    if (action === "clear-items") clearEquipmentComparison();
    else if (action === "select-all") {
      invalidateProgressReturnSession("equipment-filter");
      state.comparison.dimensions = EQUIP_COMPARE.availableDimensions(selectedComparisonItems(), state.comparison.tier);
      renderEquipmentComparison();
    } else if (action === "clear-dimensions") {
      invalidateProgressReturnSession("equipment-filter");
      state.comparison.dimensions = [];
      renderEquipmentComparison();
    } else if (action === "start") {
      invalidateProgressReturnSession("equipment-filter");
      state.comparison.started = true;
      renderEquipmentComparison();
    }
  }

  function handleEquipmentCompareChange(event) {
    if (!event.target.matches("[data-compare-tier]")) return;
    invalidateProgressReturnSession("equipment-filter");
    state.comparison.tier = event.target.value;
    reconcileComparisonDimensions();
    renderEquipmentComparison();
  }

  function hasEquipmentConditions() {
    return state.search.trim() !== "" || state.category !== null ||
      state.favoritesOnly || state.main !== null || state.filters.length > 0;
  }

  function resetEquipmentView() {
    state.search = "";
    state.category = null;
    state.favoritesOnly = false;
    state.main = null;
    state.showMain = false;
    state.filters = [];
    state.sortAttr = null;
    state.valueSource = "max";
    state.activated = false;
    el.search.value = "";
    apply();
  }

  function apply() {
    equipmentRefresh.cancel();
    closeBookDetailPopover();
    renderControls();
    renderEquipmentComparison();
    if (!state.activated) {
      el.results.hidden = true;
      el.empty.hidden = true;
      return;
    }
    let items = Q.queryItems(DATA.items, {
      search: state.search,
      category: state.category,
      main: state.main == null ? "" : state.main,
      filters: state.filters,
      sortAttr: state.sortAttr,
      valueSource: state.valueSource
    });
    if (state.favoritesOnly) {
      items = items.filter((item) => state.favorites.includes(item.id));
    }
    if (equipmentMobileQuery.matches) {
      el.tableWrap.innerHTML = "";
      renderCards(items);
    } else {
      el.cards.innerHTML = "";
      renderTable(items);
    }
    const isEmpty = items.length === 0;
    el.results.hidden = isEmpty;
    el.empty.hidden = !isEmpty;
  }

  function renderControls() {
    el.categoryBtns.querySelectorAll("button").forEach((btn) => {
      const isFavoritesButton = btn.dataset.category === EQUIPMENT_FAVORITES_CATEGORY;
      btn.classList.toggle("active", isFavoritesButton
        ? state.favoritesOnly
        : state.category !== null && btn.dataset.category === state.category);
    });
    el.mainBtns.querySelectorAll("button").forEach((btn) => {
      btn.classList.toggle("active", state.main !== null && btn.dataset.main === state.main);
    });
    el.showMain.checked = state.showMain;
    document.querySelectorAll(".chip").forEach((btn) => {
      const attr = btn.dataset.attr;
      const active = state.filters.indexOf(attr) >= 0;
      btn.classList.toggle("active", active);
    });
    const hasFilter = state.filters.length > 0;
    el.sortPanel.hidden = !hasFilter;
    el.sortAttrBtns.innerHTML = state.filters
      .map((a) => `<button type="button" class="seg${state.sortAttr === a ? " active" : ""}" data-attr="${a}">${a}</button>`)
      .join("");
    el.sortTierBtns.querySelectorAll("button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tier === state.valueSource);
    });
  }

  function tokenHtml(tokens, separator) {
    if (!tokens || tokens.length === 0) return '<span class="tier-none">—</span>';
    const joiner = separator === undefined ? '<span class="plus"> + </span>' : separator;
    return tokens.map((tk) => {
      if (tk.s) return `<span class="tier-status">${tk.s}</span>`;
      const hit = state.filters.some((attr) => Q.tokenMatches(tk, attr));
      return `<span class="tier-attr${hit ? " hit" : ""}">${tk.raw}</span>`;
    }).join(joiner);
  }

  function sortBadge(item) {
    if (state.filters.length === 0) return "";
    const token = Q.sortToken(item, state.sortAttr, state.valueSource);
    if (!token) return "—";
    if (token.raw) return token.raw;
    return token.t === "速" ? `${token.v}速` : `${token.v}%${token.t}`;
  }

  function tableHeaderHtml(tiers, hasFilter) {
    const mainHeader = state.showMain ? '<th class="equipment-main-cell">主属性</th>' : "";
    return `<tr><th class="equipment-category-cell">分类</th><th class="equipment-name-cell">装备名</th>${mainHeader}${tiers.map((tier) => `<th class="equipment-tier-cell">${tier}</th>`).join("")}${hasFilter ? '<th class="badge equipment-sort-cell">排序值</th>' : ""}<th class="equipment-compare-action-head">对比</th></tr>`;
  }

  function bookPopoverStageRowsHtml(stages) {
    return `<div class="book-popover-stage-list">${stages.map((stage) =>
      `<div class="book-popover-stage-row"><span class="book-popover-stage-label">${stage.stage}阶：</span><span class="book-popover-stage-values">${tokenHtml(stage.tokens, "、")}</span></div>`
    ).join("")}</div>`;
  }

  function positionBookDetailPopover(trigger) {
    const margin = 12;
    const gap = 10;
    const triggerRect = trigger.getBoundingClientRect();
    const popoverRect = el.bookDetailPopover.getBoundingClientRect();
    let placement = "top";
    let top = triggerRect.top - popoverRect.height - gap;
    if (top < margin) {
      placement = "bottom";
      top = triggerRect.bottom + gap;
    }
    top = Math.max(margin, Math.min(top, window.innerHeight - popoverRect.height - margin));
    let left = triggerRect.left + triggerRect.width / 2 - popoverRect.width / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - popoverRect.width - margin));
    const arrowLeft = Math.max(18, Math.min(triggerRect.left + triggerRect.width / 2 - left, popoverRect.width - 18));
    el.bookDetailPopover.dataset.placement = placement;
    el.bookDetailPopover.style.top = `${Math.round(top)}px`;
    el.bookDetailPopover.style.left = `${Math.round(left)}px`;
    el.bookDetailPopover.style.setProperty("--book-arrow-left", `${Math.round(arrowLeft)}px`);
  }

  function closeBookDetailPopover() {
    if (!el.bookDetailPopover) return;
    if (activeBookDetail && activeBookDetail.trigger) {
      activeBookDetail.trigger.textContent = "进阶详情";
      activeBookDetail.trigger.setAttribute("aria-expanded", "false");
    }
    activeBookDetail = null;
    el.bookDetailPopover.hidden = true;
    el.bookDetailPopover.style.visibility = "";
    el.bookDetailPopover.style.top = "";
    el.bookDetailPopover.style.left = "";
    el.bookDetailPopover.style.removeProperty("--book-arrow-left");
  }

  function openBookDetailPopover(button) {
    const item = DATA.items.find((entry) => entry.id === button.dataset.bookId);
    const tier = button.dataset.tier;
    if (!item || !tier) return;
    const stages = Q.cumulativeBookStages(item, tier);
    if (!stages.length) return;
    closeBookDetailPopover();
    activeBookDetail = { itemId: item.id, tier: tier, trigger: button };
    button.textContent = "收起";
    button.setAttribute("aria-expanded", "true");
    el.bookDetailTitle.textContent = `${item.name} · ${tier}`;
    el.bookDetailBody.innerHTML = bookPopoverStageRowsHtml(stages);
    el.bookDetailPopover.style.visibility = "hidden";
    el.bookDetailPopover.hidden = false;
    positionBookDetailPopover(button);
    el.bookDetailPopover.style.visibility = "visible";
  }

  function toggleBookDetailPopover(button) {
    if (activeBookDetail && activeBookDetail.trigger === button) {
      closeBookDetailPopover();
      return;
    }
    openBookDetailPopover(button);
  }

  function bookTierSummaryHtml(item, tier) {
    const finalStage = Q.finalBookStage(item, tier);
    if (!finalStage) return `<span class="tier-none">${item.stageDetailsIncomplete ? "暂无资料" : "—"}</span>`;
    const label = item.summaryLabels && item.summaryLabels[tier] || `${finalStage.stage}阶累计`;
    return `<div class="book-tier-summary"><span class="book-tier-summary-label">${escapeHtml(label)}</span><span class="book-stage-values">${tokenHtml(finalStage.tokens, "")}</span></div>`;
  }

  function bookTierDetailsHtml(item, tier) {
    if (item.stageDetailsIncomplete && Q.finalBookStage(item, tier)) {
      return "";
    }
    const stages = item.stages && item.stages[tier];
    if (!Array.isArray(stages) || !stages.length) return "";
    return `<button type="button" class="book-detail-toggle" data-book-id="${escapeHtml(item.id)}" data-tier="${escapeHtml(tier)}" aria-controls="book-detail-popover" aria-expanded="false">进阶详情</button>`;
  }

  function bookTierHtml(item, tier) {
    return `<div class="book-tier-block">${bookTierSummaryHtml(item, tier)}${bookTierDetailsHtml(item, tier)}</div>`;
  }

  function bookDisplayTiers(item) {
    const tiers = item.bookGroup === "初始紫色典籍"
      ? ["紫色"].concat(Q.TIER_ORDER)
      : Q.TIER_ORDER.slice();
    return tiers.filter((tier) => item.stageDetailsIncomplete || Q.finalBookStage(item, tier));
  }

  function bookCardTiersHtml(item) {
    const tiers = bookDisplayTiers(item);
    return tiers.map((tier) => equipmentMobileTierHtml(item, tier, bookTierHtml(item, tier), equipmentCardTierExpanded(tier))).join("");
  }

  function equipmentCardTierExpanded(tier) {
    const mobile = window.matchMedia("(max-width: 1024px)").matches;
    return !mobile || tier === "红色" || tier === "红金";
  }

  function equipmentMobileTierHtml(item, tier, content, expanded) {
    return `<details class="equipment-mobile-tier"${expanded ? " open" : ""}>
      <summary><span class="tier-label">${escapeHtml(tier)}</span><span class="equipment-mobile-tier-hint">查看属性</span></summary>
      <div class="equipment-mobile-tier-body"><span class="equipment-mobile-tier-body-label">${escapeHtml(tier)}</span>${content}</div>
    </details>`;
  }

  function equipmentNameHtml(item) {
    const purple = item.bookGroup === "初始紫色典籍";
    return `<span class="equipment-name-badge ${purple ? "equipment-name-purple" : "equipment-name-orange"}">${escapeHtml(item.name)}</span>`;
  }

  function equipmentResultNameHtml(item) {
    const favorite = state.favorites.includes(item.id);
    const name = `<button type="button" class="equipment-forge-link" data-item-menu-source="equipment" data-item-name="${escapeHtml(item.name)}" title="打开${escapeHtml(item.name)}查询选项" aria-label="打开${escapeHtml(item.name)}查询选项">${equipmentNameHtml(item)}</button>`;
    return `<span class="equipment-result-name">${name}<button type="button" class="equipment-favorite-toggle${favorite ? " is-favorite" : ""}" data-equipment-favorite="${escapeHtml(item.id)}" aria-pressed="${favorite}" title="${favorite ? "取消收藏" : "收藏装备"}" aria-label="${favorite ? "取消收藏" : "收藏装备"}">${favorite ? "★" : "☆"}</button></span>`;
  }

  function equipmentTierHtml(item, tier) {
    if (Array.isArray(item.unknownTiers) && item.unknownTiers.includes(tier)) {
      return '<span class="tier-none">暂无资料</span>';
    }
    return tokenHtml(item.tiers[tier]);
  }

  function equipmentEffectHtml(item) {
    if (!item.exclusiveEffect) return "";
    return `<details class="equipment-exclusive-effect"><summary>专属效果</summary><p>${escapeHtml(item.exclusiveEffect)}</p></details>`;
  }

  function equipmentTableHtml(items, tiers, title) {
    const hasFilter = state.filters.length > 0;
    if (!items.length) return "";
    const body = items.map((item) => {
      return `<tr>
      <td class="equipment-category-cell"><span class="cat">${item.cat}</span></td>
      <td class="name equipment-name-cell">${equipmentResultNameHtml(item)}${equipmentEffectHtml(item)}</td>
      ${state.showMain ? `<td class="main equipment-main-cell">${escapeHtml(Q.mainDisplay(item, state.valueSource))}</td>` : ""}
      ${tiers.map((tier) => `<td class="equipment-tier-cell${item.bookGroup ? " book-tier-cell" : ""}">${item.bookGroup ? bookTierHtml(item, tier) : equipmentTierHtml(item, tier)}</td>`).join("")}
      ${hasFilter ? `<td class="badge equipment-sort-cell">${sortBadge(item)}</td>` : ""}
      <td class="equipment-compare-action">${equipmentCompareActionHtml(item)}</td>
    </tr>`;
    }).join("");
    const tableClasses = `equipment-result-table ${state.showMain ? "show-main" : "hide-main"}${title ? " book-equipment-table" : ""}`;
    return `<section class="equipment-result-group${title ? " book-result-group" : ""}">${title ? `<h3 class="equipment-group-title">${title}<span>${items.length} 件</span></h3>` : ""}<div class="table-wrap"><table class="${tableClasses}"><thead>${tableHeaderHtml(tiers, hasFilter)}</thead><tbody>${body}</tbody></table></div></section>`;
  }

  function renderTable(items) {
    if (state.category === null) {
      const nonBooks = items.filter((item) => !item.bookGroup);
      const orangeBooks = items.filter((item) => item.bookGroup === "初始橙色典籍");
      const purpleBooks = items.filter((item) => item.bookGroup === "初始紫色典籍");
      const divineBooks = items.filter((item) => item.bookGroup === "神兵典籍");
      el.tableWrap.innerHTML = equipmentTableHtml(nonBooks, Q.TIER_ORDER, "") +
        equipmentTableHtml(orangeBooks, Q.TIER_ORDER, "初始橙色典籍") +
        equipmentTableHtml(purpleBooks, ["紫色"].concat(Q.TIER_ORDER), "初始紫色典籍") +
        equipmentTableHtml(divineBooks, Q.TIER_ORDER, "神兵典籍");
      return;
    }
    if (state.category === "典籍") {
      const orangeBooks = items.filter((item) => item.bookGroup === "初始橙色典籍");
      const purpleBooks = items.filter((item) => item.bookGroup === "初始紫色典籍");
      el.tableWrap.innerHTML = equipmentTableHtml(orangeBooks, Q.TIER_ORDER, "初始橙色典籍") +
        equipmentTableHtml(purpleBooks, ["紫色"].concat(Q.TIER_ORDER), "初始紫色典籍");
      return;
    }
    if (state.category === "神兵典籍") {
      el.tableWrap.innerHTML = equipmentTableHtml(items, Q.TIER_ORDER, "神兵典籍");
      return;
    }
    el.tableWrap.innerHTML = equipmentTableHtml(items, Q.TIER_ORDER, "");
  }

  function renderCards(items) {
    const hasFilter = state.filters.length > 0;
    el.cards.innerHTML = `<div class="mobile-result-summary">共 ${items.length} 件装备</div>` + items.map((item) => {
      const badge = hasFilter ? sortBadge(item) : "";
      const tierHtml = item.bookGroup
        ? bookCardTiersHtml(item)
        : Q.TIER_ORDER.map((tier) => equipmentMobileTierHtml(item, tier, equipmentTierHtml(item, tier), equipmentCardTierExpanded(tier))).join("");
      return `<div class="card${item.bookGroup ? " book-card" : ""}">
        <div class="card-head">
          <span class="cat">${item.cat}</span>
          ${equipmentResultNameHtml(item)}
          ${badge ? `<span class="badge">${badge}</span>` : ""}
        </div>
        ${state.showMain ? `<div class="card-main">主属性：<b>${escapeHtml(Q.mainDisplay(item, state.valueSource))}</b></div>` : ""}
        ${tierHtml}
        ${equipmentEffectHtml(item)}
        <div class="equipment-compare-card-action">${equipmentCompareActionHtml(item)}</div>
      </div>`;
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
