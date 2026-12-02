(function (root) {
  "use strict";
  // Static paths also work when index.html is opened directly (file:).
  var version = "1.1.71";
  var registry = {
    "other-reference": { scripts: ["data/other-reference-data.js", "data/other-reference-tables-a.js", "data/other-reference-tables-b.js", "data/other-reference-tables-c.js", "data/reference-expansion.js", "js/reference-calculators.js", "js/reference-expansion-ui.js", "data/tool-manual.js", "js/tool-manual.js", "js/other-reference-ui.js"], api: "OTHER_REFERENCE_UI", rootArgument: true },
    pilots: { scripts: ["data/pilots.js", "js/pilots.js", "js/pilots-ui.js"], api: "PILOTS_UI" },
    "secret-realm": { scripts: ["data/secret-realm.js", "js/secret-realm-core.js", "js/secret-realm-planner.js", "js/secret-realm-ui.js"], api: "SECRET_REALM_UI", rootArgument: true },
    tactics: { scripts: ["js/tactics.js", "js/tactics-ui.js"], api: "TACTICS_UI" },
    formations: { scripts: ["data/formation-max-reference.js", "js/formations.js", "js/formation-progress-store.js", "js/formation-limit-adapter.js", "js/formation-recommendation-ui.js", "js/formations-ui.js"], api: "FORMATIONS_UI" },
    "six-halls": { scripts: ["data/six-halls-reference.js", "js/six-halls.js", "js/six-halls-ui.js"], api: "SIX_HALLS_UI", rootArgument: true },
    "machine-beasts": { scripts: ["js/machine-beasts.js", "js/machine-beast-equivalents.js", "js/machine-beast-school-planner.js", "js/machine-beasts-ui.js"], api: "MACHINE_BEAST_UI" },
    "battle-box-pill-pouch": { scripts: ["js/battle-box-pill-pouch.js", "js/battle-box-pill-pouch-ui.js"], api: "BATTLE_BOX_PILL_POUCH_UI" },
    "wooden-man-alley": { scripts: ["data/wooden-man-alley.js", "js/wooden-man-alley.js", "js/wooden-man-alley-planner.js", "js/wooden-man-alley-ui.js"], api: "WOODEN_MAN_ALLEY_UI", rootArgument: true }
  };
  var scripts = Object.create(null);
  var partitions = Object.create(null);
  var readyPartitions = Object.create(null);
  function retryGallery() {
    if (!root.navigator || !root.navigator.serviceWorker || root.location.protocol === "file:") return;
    root.navigator.serviceWorker.ready.then(function (registration) {
      var worker = registration.active;
      if (worker) worker.postMessage({ type: "PRECACHE_GALLERY" });
    }).catch(function () { /* PWA unavailable: regular image loading still works. */ });
  }
  function loadScript(path) {
    if (scripts[path]) return scripts[path];
    scripts[path] = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = path + "?v=" + version;
      script.async = false;
      script.onload = resolve;
      script.onerror = function () {
        script.remove();
        delete scripts[path];
        reject(new Error("分区脚本加载失败：" + path));
      };
      document.head.appendChild(script);
    });
    return scripts[path];
  }
  function ensure(name) {
    if (partitions[name]) return partitions[name];
    if (name === "loulan") {
      retryGallery();
      document.querySelectorAll("#partition-loulan img[data-src]").forEach(function (image) {
        image.src = image.dataset.src;
        image.removeAttribute("data-src");
      });
      return Promise.resolve();
    }
    var entry = registry[name];
    if (!entry) return Promise.resolve();
    partitions[name] = entry.scripts.reduce(function (ready, path) {
      return ready.then(function () { return loadScript(path); });
    }, Promise.resolve()).then(function () {
      var api = root[entry.api];
      if (!api || typeof api.init !== "function") throw new Error("分区初始化不可用：" + name);
      api.init(entry.rootArgument ? root : undefined);
      readyPartitions[name] = true;
    }).catch(function (error) { delete partitions[name]; throw error; });
    return partitions[name];
  }
  root.QinshiPartitionLoader = { ensure: ensure, isReady: function (name) { return !registry[name] || readyPartitions[name] === true; } };
  root.addEventListener("online", retryGallery);
  retryGallery();
})(window);
