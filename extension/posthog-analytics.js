(function (global) {
  // Single source of truth for telemetry config in code.
  // Replace apiKey with your PostHog Project API Key.
  const HARD_CODED_CONFIG = {
    enabled: false,
    apiKey: "phc_REPLACE_WITH_YOUR_PROJECT_API_KEY",
    apiHost: "https://app.posthog.com",
    appVersion: "0.1.0",
    debug: false
  };

  const DEFAULTS = {
    enabled: false,
    apiKey: "",
    apiHost: "https://app.posthog.com",
    appVersion: "0.1.0",
    debug: false
  };

  const KEYS = {
    distinctId: "skim_posthog_distinct_id",
    queue: "skim_posthog_queue",
    installSent: "skim_posthog_install_sent",
    lastTransport: "skim_posthog_last_transport"
  };

  const state = {
    initialized: false,
    initPromise: null,
    config: { ...DEFAULTS },
    distinctId: "",
    sessionId: ""
  };

  function hasChromeStorage() {
    return typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  }

  function logDebug(...args) {
    if (state.config.debug) {
      // eslint-disable-next-line no-console
      console.debug("[SkimAnalytics]", ...args);
    }
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function parseStoredValue(value) {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch (_) {
      return value;
    }
  }

  async function storageGet(key) {
    if (hasChromeStorage()) {
      return await new Promise((resolve) => {
        chrome.storage.local.get([key], (items) => resolve(items[key]));
      });
    }
    try {
      return parseStoredValue(localStorage.getItem(key));
    } catch (_) {
      return null;
    }
  }

  async function storageSet(key, value) {
    if (hasChromeStorage()) {
      await new Promise((resolve) => {
        chrome.storage.local.set({ [key]: value }, resolve);
      });
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  }

  function looksSensitiveKey(key) {
    return /token|secret|password|api.?key|authorization|cookie/i.test(key);
  }

  function sanitizeProperties(input) {
    const output = {};
    Object.entries(input || {}).forEach(([key, value]) => {
      if (looksSensitiveKey(key)) return;
      if (typeof value === "string" && value.length > 800) {
        output[key] = value.slice(0, 800);
        return;
      }
      output[key] = value;
    });
    return output;
  }

  function endpoint() {
    return `${String(state.config.apiHost || DEFAULTS.apiHost).replace(/\/$/, "")}/capture/`;
  }

  async function sendPayload(payload) {
    const response = await fetch(endpoint(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      keepalive: true,
      mode: "cors"
    });

    if (!response.ok) {
      throw new Error(`PostHog capture failed: HTTP ${response.status}`);
    }
    return response.status;
  }

  async function setLastTransport(status) {
    try {
      await storageSet(KEYS.lastTransport, {
        ...status,
        at: new Date().toISOString()
      });
    } catch (_) {
      // no-op
    }
  }

  async function getQueue() {
    const queue = await storageGet(KEYS.queue);
    return Array.isArray(queue) ? queue : [];
  }

  async function pushQueue(payload) {
    const queue = await getQueue();
    queue.push(payload);
    const bounded = queue.slice(-200);
    await storageSet(KEYS.queue, bounded);
    logDebug("Queued event", payload.event, "queueSize=", bounded.length);
  }

  async function flushQueue() {
    if (!state.config.enabled || !state.config.apiKey) return;
    const queue = await getQueue();
    if (!queue.length) return;

    const rest = [];
    for (const payload of queue) {
      try {
        await sendPayload(payload);
      } catch (error) {
        rest.push(payload);
      }
    }

    await storageSet(KEYS.queue, rest);
    logDebug("Queue flushed", `remaining=${rest.length}`);
  }

  async function ensureDistinctId() {
    const existing = await storageGet(KEYS.distinctId);
    if (existing) return existing;
    const created = generateId();
    await storageSet(KEYS.distinctId, created);
    return created;
  }

  function buildPayload(event, properties) {
    return {
      api_key: state.config.apiKey,
      event,
      distinct_id: state.distinctId,
      properties: {
        token: state.config.apiKey,
        distinct_id: state.distinctId,
        ...sanitizeProperties(properties),
        app: "skim-extension",
        app_version: state.config.appVersion,
        session_id: state.sessionId,
        $lib: "skim-local-analytics",
        $host: location.host,
        $pathname: location.pathname,
        $locale: navigator.language
      },
      timestamp: new Date().toISOString()
    };
  }

  async function initInternal() {
    // Optional emergency override for local debugging only.
    const runtimeConfig = global.__SKIM_ANALYTICS_OVERRIDE__ || {};
    const resolvedApiKey = String(runtimeConfig.apiKey ?? HARD_CODED_CONFIG.apiKey ?? "");
    state.config = {
      ...DEFAULTS,
      ...HARD_CODED_CONFIG,
      ...runtimeConfig,
      enabled: Boolean(
        (runtimeConfig.enabled ?? HARD_CODED_CONFIG.enabled) &&
          resolvedApiKey.trim() &&
          !resolvedApiKey.includes("REPLACE_WITH_")
      )
    };

    state.distinctId = await ensureDistinctId();
    state.sessionId = generateId();
    state.initialized = true;

    if (!state.config.enabled) {
      logDebug("Analytics disabled. Set HARD_CODED_CONFIG.apiKey in posthog-analytics.js.");
      return;
    }

    await flushQueue();

    const installSent = await storageGet(KEYS.installSent);
    if (!installSent) {
      await capture("extension_installed", { source: "popup" });
      await storageSet(KEYS.installSent, true);
    }
  }

  async function init() {
    if (state.initialized) return;
    if (!state.initPromise) {
      state.initPromise = initInternal().catch((error) => {
        logDebug("init failed", error);
      });
    }
    await state.initPromise;
  }

  async function capture(event, properties = {}) {
    await init();
    if (!state.config.enabled || !state.config.apiKey) return false;

    const payload = buildPayload(event, properties);
    try {
      const status = await sendPayload(payload);
      await setLastTransport({ ok: true, event, http_status: status });
      return true;
    } catch (error) {
      await setLastTransport({
        ok: false,
        event,
        error: String(error?.message || "capture_failed").slice(0, 200)
      });
      await pushQueue(payload);
      return false;
    }
  }

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
      flushQueue().catch(() => {});
    });
  }

  global.SkimAnalytics = {
    init,
    capture,
    flush: flushQueue,
    getLastTransport: async () => {
      await init();
      return (await storageGet(KEYS.lastTransport)) || null;
    },
    getDistinctId: async () => {
      await init();
      return state.distinctId;
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
