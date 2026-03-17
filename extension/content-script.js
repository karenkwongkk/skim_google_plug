(() => {
  const HOST_ID = "skim-sidecar-host";
  const FRAME_ID = "skim-sidecar-frame";
  const PANEL_URL = chrome.runtime.getURL("popup.html?embed=1");
  const PANEL_HEIGHT_MIN = 640;
  const PANEL_HEIGHT_MAX = 1040;
  const PANEL_PRESET_HEIGHT = {
    small: 640,
    medium: 800,
    large: 980
  };

  let lastHref = location.href;
  let lastVideoIdentity = getVideoIdentity(lastHref);
  let ticking = false;
  let pendingReset = false;
  let navSeq = 0;
  let panelSizeMode = "auto";

  function getVideoIdentity(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname;
      if (host.includes("youtube.com") || host.includes("youtu.be")) {
        const videoId = host.includes("youtu.be")
          ? parsed.pathname.split("/").filter(Boolean)[0]
          : parsed.searchParams.get("v");
        return videoId ? `yt:${videoId}` : "";
      }

      if (host.includes("bilibili.com") || host.includes("b23.tv")) {
        const match = parsed.pathname.match(/\/video\/([^/?]+)/i);
        if (match?.[1]) return `bili:${String(match[1]).toUpperCase()}`;
      }
    } catch (_) {
      return "";
    }
    return "";
  }

  function panelUrlForMount() {
    const url = new URL(PANEL_URL);
    if (lastVideoIdentity) {
      url.searchParams.set("video", lastVideoIdentity);
    }
    url.searchParams.set("nav", String(navSeq));
    return url.toString();
  }

  function isVideoPage() {
    const href = location.href;
    return (
      (/youtube\.com\/watch/.test(href) || /youtu\.be\//.test(href)) ||
      /bilibili\.com\/video\//.test(href) ||
      /bilibili\.com\/bangumi\/play\//.test(href) ||
      /bilibili\.com\/medialist\/play\//.test(href) ||
      /b23\.tv\//.test(href)
    );
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function computePanelHeight() {
    if (/youtube\.com/.test(location.hostname) || /youtu\.be/.test(location.hostname)) {
      const playerRect = document.querySelector("#player")?.getBoundingClientRect();
      const belowRect = document.querySelector("#below")?.getBoundingClientRect();
      let desired = 0;
      if (playerRect?.height) desired += Math.round(playerRect.height);
      if (belowRect?.height) desired += Math.min(360, Math.round(belowRect.height));

      if (desired > 0) {
        return clamp(desired, PANEL_HEIGHT_MIN, PANEL_HEIGHT_MAX);
      }
    }

    const fallbackTop = 80;
    const viewportBased = Math.round(window.innerHeight - fallbackTop - 16);
    return clamp(viewportBased, PANEL_HEIGHT_MIN, PANEL_HEIGHT_MAX);
  }

  function applyPanelGeometry(host, iframe) {
    const panelHeight =
      panelSizeMode === "auto"
        ? computePanelHeight()
        : clamp(PANEL_PRESET_HEIGHT[panelSizeMode] || PANEL_PRESET_HEIGHT.medium, PANEL_HEIGHT_MIN, PANEL_HEIGHT_MAX);
    host.style.position = "relative";
    host.style.top = "0";
    host.style.zIndex = "0";
    iframe.style.height = `${panelHeight}px`;
  }

  function findTargetContainer() {
    if (/youtube\.com/.test(location.hostname) || /youtu\.be/.test(location.hostname)) {
      const watchFlexy = document.querySelector("ytd-watch-flexy");
      if (!watchFlexy) return null;
      const twoColumns =
        watchFlexy.hasAttribute("is-two-columns_") ||
        watchFlexy.getAttribute("is-two-columns_") !== null;
      if (!twoColumns) return null;
      return (
        watchFlexy.querySelector("#secondary #secondary-inner") ||
        watchFlexy.querySelector("#secondary-inner") ||
        watchFlexy.querySelector("#secondary")
      );
    }

    if (/bilibili\.com/.test(location.hostname)) {
      return (
        document.querySelector("#v_right") ||
        document.querySelector(".right-container") ||
        document.querySelector("#app")
      );
    }

    return null;
  }

  function ensureHost(forceReload = false) {
    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = HOST_ID;
      host.className = "skim-sidecar";
      host.style.width = "100%";
      host.style.maxWidth = "none";
      host.style.margin = "0 0 12px 0";
      host.style.display = "block";
    }

    let iframe = host.querySelector(`#${FRAME_ID}`);
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = FRAME_ID;
      iframe.src = panelUrlForMount();
      iframe.style.width = "100%";
      iframe.style.height = `${PANEL_HEIGHT_MIN}px`;
      iframe.style.border = "0";
      iframe.style.borderRadius = "18px";
      iframe.style.background = "transparent";
      iframe.style.display = "block";
      iframe.style.overflow = "auto";
      iframe.allow = "clipboard-read; clipboard-write";
      host.appendChild(iframe);
    } else if (forceReload) {
      iframe.src = panelUrlForMount();
    }

    applyPanelGeometry(host, iframe);

    return { host, iframe };
  }

  function mountPanel(forceReload = false) {
    if (!isVideoPage()) {
      const stale = document.getElementById(HOST_ID);
      if (stale) stale.remove();
      return;
    }

    const target = findTargetContainer();
    if (!target) {
      const stale = document.getElementById(HOST_ID);
      if (stale) stale.remove();
      return;
    }

    const { host } = ensureHost(forceReload);
    if (host.parentElement !== target) {
      target.insertBefore(host, target.firstChild || null);
    }
  }

  function scheduleMount(forceReload = false) {
    if (forceReload) {
      pendingReset = true;
    }
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      mountPanel(pendingReset);
      pendingReset = false;
    });
  }

  function seekVideo(seconds) {
    const video = document.querySelector("video");
    if (!video) return false;
    video.currentTime = seconds;
    const p = video.play && video.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
    return true;
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "SKIM_SEEK") {
      const ok = seekVideo(Number(message.seconds || 0));
      sendResponse({ ok });
      return true;
    }
    return undefined;
  });

  window.addEventListener("message", (event) => {
    if (!event.data) return;
    if (event.data.source === "skim-panel-size") {
      const nextMode = String(event.data.mode || "auto");
      panelSizeMode = /^(auto|small|medium|large)$/.test(nextMode) ? nextMode : "auto";
      scheduleMount();
      return;
    }
    if (event.data.source !== "skim-panel-resize") return;
    const host = document.getElementById(HOST_ID);
    const iframe = host ? host.querySelector(`#${FRAME_ID}`) : null;
    if (!iframe) return;
    applyPanelGeometry(host, iframe);
  });

  window.addEventListener("resize", () => {
    scheduleMount();
  });

  const observer = new MutationObserver(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      const nextIdentity = getVideoIdentity(lastHref);
      if (nextIdentity && nextIdentity !== lastVideoIdentity) {
        lastVideoIdentity = nextIdentity;
        navSeq += 1;
        scheduleMount(true);
        return;
      }
    }
    scheduleMount();
  });

  observer.observe(document.documentElement, { subtree: true, childList: true });

  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      const nextIdentity = getVideoIdentity(lastHref);
      if (nextIdentity && nextIdentity !== lastVideoIdentity) {
        lastVideoIdentity = nextIdentity;
        navSeq += 1;
        scheduleMount(true);
        return;
      }
      scheduleMount();
    }
  }, 1000);

  scheduleMount();
})();
