(function () {
  "use strict";

  var APP_VERSION = "1.1.72";
  var VERSION_URL = "./version.json";
  var UPDATE_CHECK_INTERVAL = 30 * 60 * 1000;
  var RETRY_DELAYS = [0, 500, 1500];
  var CACHE_PREFIX = "qinshi-site-";
  var registration = null;
  var waitingWorker = null;
  var deferredInstallPrompt = null;
  var reloadAfterUpdate = false;
  var updateCheckPromise = null;
  var watchedInstallingWorker = null;
  var galleryStatusPromise = null;
  var repairInProgress = false;

  function byId(id) { return document.getElementById(id); }

  function setStatus(message, isError) {
    var status = byId("pwa-status");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("error-text", Boolean(isError));
  }

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function setModeStatus(message) {
    var mode = byId("pwa-mode-status");
    if (mode) mode.textContent = message;
  }

  function refreshGalleryStatus() {
    if (galleryStatusPromise) return galleryStatusPromise;
    var detail = byId("pwa-gallery-status");
    var worker = registration && registration.active;
    if (!worker) return Promise.resolve(false);
    if (detail) detail.textContent = "图库仍在准备，核心工具已可离线使用。";
    setModeStatus(isStandalone() ? "已安装 · 核心可离线" : "网页模式 · 核心可离线");
    if (typeof MessageChannel !== "function") return Promise.resolve(false);
    galleryStatusPromise = new Promise(function (resolve) {
      var channel = new MessageChannel();
      var timer = setTimeout(function () { finish(null); }, 15000);
      var settled = false;
      function finish(state) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        channel.port1.close();
        channel.port2.close();
        var ready = Boolean(state && state.status === "ready" && state.cached === state.total && state.total > 0);
        if (detail) detail.textContent = ready ? "楼兰棋阵完整图库已准备离线使用。" : "图库尚未完整缓存；联网后将自动重试，也可重新进入楼兰棋阵重试。";
        if (ready) setModeStatus(isStandalone() ? "已安装 · 可离线使用" : "网页模式 · 可离线使用");
        resolve(ready);
      }
      channel.port1.onmessage = function (event) { finish(event.data); };
      try { worker.postMessage({ type: "PRECACHE_GALLERY" }, [channel.port2]); }
      catch (_) { finish(null); }
    }).then(function (ready) { galleryStatusPromise = null; return ready; });
    return galleryStatusPromise;
  }

  function showUpdate(worker) {
    waitingWorker = worker;
    var notice = byId("pwa-update-notice");
    if (notice) notice.hidden = false;
    setStatus("发现新版本，点击“立即更新”后生效。", false);
  }

  function syncWaitingWorker() {
    var worker = registration && registration.waiting;
    if (worker && worker.state === "installed" && navigator.serviceWorker.controller) {
      showUpdate(worker);
    } else {
      waitingWorker = null;
      var notice = byId("pwa-update-notice");
      if (notice) notice.hidden = true;
    }
    return Boolean(waitingWorker);
  }

  function watchInstalling(worker) {
    if (!worker) return;
    function handleStateChange() {
      syncWaitingWorker();
    }
    if (worker === watchedInstallingWorker) {
      handleStateChange();
      return;
    }
    watchedInstallingWorker = worker;
    worker.addEventListener("statechange", handleStateChange);
    handleStateChange();
  }

  function syncRegistrationState() {
    syncWaitingWorker();
    if (!registration) return false;
    watchInstalling(registration.installing);
    return Boolean(waitingWorker);
  }

  function watchRegistration(nextRegistration) {
    if (repairInProgress) return;
    if (registration === nextRegistration) { syncRegistrationState(); return; }
    registration = nextRegistration;
    syncRegistrationState();
    registration.addEventListener("updatefound", function () {
      watchInstalling(registration.installing);
    });
  }

  function wait(delay) {
    return new Promise(function (resolve) { setTimeout(resolve, delay); });
  }

  function withRetry(operation) {
    var attempt = 0;
    function run() {
      return Promise.resolve().then(operation).catch(function (error) {
        attempt += 1;
        if (attempt >= RETRY_DELAYS.length) throw error;
        return wait(RETRY_DELAYS[attempt]).then(run);
      });
    }
    return run();
  }

  function fetchRemoteVersion() {
    var url = VERSION_URL + "?t=" + Date.now();
    return fetch(url, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" }
    }).then(function (response) {
      if (!response.ok) throw new Error("版本信息请求失败（HTTP " + response.status + "）");
      return response.json();
    }).then(function (payload) {
      if (!payload || typeof payload.version !== "string" || !payload.version.trim()) {
        throw new Error("版本信息格式无效");
      }
      return payload.version.trim();
    });
  }

  function updateRegistration() {
    return withRetry(function () {
      if (repairInProgress) return false;
      return Promise.resolve().then(function () {
        if (!registration) return recoverRegistration();
        return registration.update();
      }).catch(function (error) {
        if (repairInProgress) return false;
        if (error && (error.name === 'InvalidStateError' || /invalid state/i.test(error.message || ''))) {
          // A detached/unregistered object cannot be repaired by update() retries.
          registration = null; waitingWorker = null; watchedInstallingWorker = null;
          return recoverRegistration();
        }
        throw error;
      });
    }).then(function () {
      if (repairInProgress) return false;
      return syncRegistrationState();
    });
  }

  function recoverRegistration() {
    if (repairInProgress) return Promise.resolve(false);
    return navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).then(function (next) {
      if (!repairInProgress) watchRegistration(next);
      // register() performs the update job itself; do not immediately update a new, worker-less registration.
      return next;
    });
  }

  function performUpdateCheck(manual) {
    if (repairInProgress) return Promise.resolve(false);
    if (!registration) {
      if (manual && 'serviceWorker' in navigator && window.location.protocol !== 'file:') {
        return withRetry(recoverRegistration).then(function () {
          if (repairInProgress) return false;
          var ready = syncRegistrationState();
          if (!ready) setStatus('离线服务已重新注册，正在准备资源，请稍后查看更新提示。', false);
          return ready;
        }).catch(function (error) {
          if (repairInProgress) return false;
          setStatus('离线服务重新注册失败：' + error.message, true); return false;
        });
      }
      if (manual) {
        setStatus(window.location.protocol === "file:" ? "本地文件模式不支持自动更新。" : "离线服务尚未准备完成。", false);
      }
      return Promise.resolve(false);
    }
    if (syncRegistrationState()) return Promise.resolve(true);
    if (manual) setStatus("正在检查新版本…", false);

    return withRetry(fetchRemoteVersion).then(function (remoteVersion) {
      if (remoteVersion !== APP_VERSION) {
        if (repairInProgress) return false;
        setStatus("检测到新版本 " + remoteVersion + "，正在准备更新…", false);
        return updateRegistration().then(function (hasWaitingWorker) {
          if (repairInProgress) return false;
          if (!hasWaitingWorker && registration.installing) {
            setStatus("新版本正在下载，完成后会显示更新提示。", false);
          } else if (!hasWaitingWorker) {
            setStatus("已检测到新版本，浏览器正在同步资源，请稍后再试。", false);
          }
          return hasWaitingWorker;
        });
      }
      if (!manual) return false;
      return updateRegistration().then(function (hasWaitingWorker) {
        if (repairInProgress) return false;
        if (!hasWaitingWorker) setStatus("当前已是最新版本 " + APP_VERSION + "。", false);
        return hasWaitingWorker;
      });
    }).catch(function (error) {
      if (repairInProgress) return false;
      if (manual) setStatus("检查更新失败，已自动重试：" + error.message, true);
      return false;
    });
  }

  function requestUpdateCheck(manual) {
    if (updateCheckPromise) {
      if (!manual) return updateCheckPromise;
      return updateCheckPromise.then(function () { return requestUpdateCheck(true); });
    }
    updateCheckPromise = performUpdateCheck(Boolean(manual)).finally(function () {
      updateCheckPromise = null;
    });
    return updateCheckPromise;
  }

  function checkForUpdate() {
    return requestUpdateCheck(true);
  }

  function checkForUpdateSilently() {
    return requestUpdateCheck(false);
  }

  function compareVersions(left, right) {
    function parts(version) {
      if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
        throw new Error("版本格式不正确。");
      }
      return version.split(".").map(function (part) { return part.replace(/^0+(?=\d)/, ""); });
    }
    var a = parts(left);
    var b = parts(right);
    for (var index = 0; index < 3; index += 1) {
      if (a[index].length !== b[index].length) return a[index].length < b[index].length ? -1 : 1;
      if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1;
    }
    return 0;
  }

  function ensureCurrentForSync(workerLimits) {
    var updateRequired = false;
    setStatus("正在检查同步所需版本…", false);
    return withRetry(fetchRemoteVersion).then(function (remoteVersion) {
      var limits = workerLimits || {};
      // Validate every requirement before deciding; missing limits must fail closed.
      var publicVersion = compareVersions(APP_VERSION, remoteVersion);
      var readVersion = compareVersions(APP_VERSION, limits.minimumReadVersion);
      var writeVersion = compareVersions(APP_VERSION, limits.minimumWriteVersion);
      updateRequired = publicVersion < 0 || readVersion < 0 || writeVersion < 0;
      if (!updateRequired) {
        setStatus("当前版本满足同步要求。", false);
        return { ready: true, updateRequired: false };
      }
      setStatus("同步前需要更新工具，正在准备更新…", false);
      var preparation = registration ? updateRegistration() : Promise.resolve(false);
      return preparation.then(function (hasWaitingWorker) {
        if (!hasWaitingWorker) setStatus("同步前需要更新工具；更新尚未就绪，请稍后重试或使用“强制修复更新”。", true);
        return { ready: false, updateRequired: true };
      });
    }).catch(function () {
      setStatus(updateRequired ?
        "同步前需要更新工具；准备更新失败，请稍后重试或使用“强制修复更新”。" :
        "同步版本检查失败，请检查网络和版本信息后重试。", true);
      return { ready: false, updateRequired: updateRequired };
    });
  }

  function registerServiceWorker() {
    if (window.location.protocol === "file:") {
      setModeStatus("本地文件模式");
      setStatus("Windows 双击模式可正常使用；PWA 安装和自动更新仅在 HTTPS 地址启用。", false);
      return;
    }
    if (!("serviceWorker" in navigator)) {
      setModeStatus("浏览器不支持离线安装");
      setStatus("当前浏览器不支持 Service Worker，请改用较新的 Safari、Chrome 或 Edge。", true);
      return;
    }
    navigator.serviceWorker.register("./service-worker.js", { updateViaCache: "none" }).then(function (nextRegistration) {
      watchRegistration(nextRegistration);
      return navigator.serviceWorker.ready;
    }).then(function () {
      if (repairInProgress) return false;
      if (!waitingWorker) setStatus("核心工具资源已准备离线使用。", false);
      refreshGalleryStatus();
      return checkForUpdateSilently();
    }).catch(function (error) {
      if (repairInProgress) return;
      setModeStatus("离线缓存未启用");
      setStatus("离线功能初始化失败：" + error.message, true);
    });
  }

  function applyUpdate() {
    syncRegistrationState();
    if (!waitingWorker) {
      reloadAfterUpdate = false;
      setStatus("更新尚未就绪，同步操作仍待继续；请稍后重试或使用“强制修复更新”。", true);
      return false;
    }
    reloadAfterUpdate = true;
    setStatus("正在切换到新版本…", false);
    try {
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
      return true;
    } catch (error) {
      reloadAfterUpdate = false;
      setStatus("切换版本失败，同步操作仍待继续；请稍后重试或使用“强制修复更新”。", true);
      return false;
    }
  }

  function repairUpdate() {
    if (repairInProgress) return Promise.resolve(false);
    if (!("serviceWorker" in navigator) || typeof caches === "undefined") {
      setStatus("当前浏览器不支持自动修复，请清除该网站缓存后重新打开。", true);
      return Promise.resolve(false);
    }
    repairInProgress = true;
    setStatus("正在修复更新；个人进度不会被删除…", false);
    var appScope = new URL("./", window.location.href).href;
    return navigator.serviceWorker.getRegistrations().then(function (registrations) {
      return Promise.all(registrations.filter(function (item) {
        return item.scope === appScope;
      }).map(function (item) { return item.unregister(); }));
    }).then(function () {
      registration = null; waitingWorker = null; watchedInstallingWorker = null;
      return caches.keys();
    }).then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf(CACHE_PREFIX) === 0;
      }).map(function (key) { return caches.delete(key); }));
    }).then(function () {
      var target = new URL(window.location.href);
      target.searchParams.set("pwa-repair", String(Date.now()));
      window.location.replace(target.href);
      return true;
    }).catch(function (error) {
      repairInProgress = false;
      setStatus("修复更新失败：" + error.message, true);
      return false;
    });
  }

  function bindInstall() {
    var installButton = byId("pwa-install");
    var help = byId("pwa-install-help");
    if (isStandalone()) {
      if (help) help.textContent = "秦时攻略站已安装到当前设备。";
      return;
    }
    window.addEventListener("beforeinstallprompt", function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
      if (installButton) installButton.hidden = false;
    });
    window.addEventListener("appinstalled", function () {
      deferredInstallPrompt = null;
      if (installButton) installButton.hidden = true;
      setModeStatus("已安装");
      setStatus("秦时攻略站已安装到设备。", false);
      refreshGalleryStatus();
    });
    if (installButton) {
      installButton.addEventListener("click", function () {
        if (!deferredInstallPrompt) {
          setStatus("请使用浏览器菜单中的“安装应用”或“添加到主屏幕”。", false);
          return;
        }
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function () {
          deferredInstallPrompt = null;
          installButton.hidden = true;
        });
      });
    }
  }

  function init() {
    var version = byId("pwa-version");
    var applyButton = byId("pwa-apply-update");
    var checkButton = byId("pwa-check-update");
    var repairButton = byId("pwa-repair-update");
    if (version) version.textContent = APP_VERSION;
    if (applyButton) applyButton.addEventListener("click", applyUpdate);
    if (checkButton) checkButton.addEventListener("click", checkForUpdate);
    if (repairButton) repairButton.addEventListener("click", repairUpdate);
    bindInstall();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!reloadAfterUpdate) return;
        reloadAfterUpdate = false;
        window.location.reload();
      });
      window.addEventListener("online", function () { checkForUpdateSilently(); refreshGalleryStatus(); });
      document.addEventListener("qinshi:partitionchange", function (event) {
        if (event.detail && event.detail.name === "loulan") refreshGalleryStatus();
      });
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) checkForUpdateSilently();
      });
      setInterval(checkForUpdateSilently, UPDATE_CHECK_INTERVAL);
    }
    window.addEventListener("load", registerServiceWorker, { once: true });
  }

  window.QinshiPWA = {
    checkForUpdate: checkForUpdate,
    ensureCurrentForSync: ensureCurrentForSync,
    applyWaitingUpdate: applyUpdate,
    repairUpdate: repairUpdate,
    version: APP_VERSION
  };
  document.addEventListener("DOMContentLoaded", init);
})();
