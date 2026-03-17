const STORAGE_KEYS = {
  config: "skim_config_v1",
  lastResult: "skim_last_result_v1",
  lastLlmRaw: "skim_last_llm_raw_v1",
  lastLlmStats: "skim_last_llm_stats_v1"
};

const MODEL_OPTIONS = {
  openai: ["gpt-4o", "gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"],
  deepseek: ["deepseek-chat", "deepseek-reasoner"],
  qwen: ["qwen-plus", "qwen-turbo", "qwen-max"]
};

const DEFAULT_CONFIG = {
  language: "en",
  asrProvider: "groq_whisper",
  asrApiKey: "",
  llmProvider: "openai",
  llmApiKey: "",
  llmModel: "gpt-4o-mini",
  panelSizeMode: "auto"
};

const I18N = {
  zh: {
    settings: "配置",
    panelSize: "高度",
    panelSizeAuto: "自动",
    panelSizeSmall: "紧凑",
    panelSizeMedium: "标准",
    panelSizeLarge: "扩展",
    generate: "生成概要",
    supportHint: "当前支持 YouTube（B站即将支持）",
    unsupportedUrl: "请先打开 YouTube 视频页（B站即将支持）",
    progressHeadline: "AI正在生成内容概要",
    progressTitle: "内容概要",
    progressNote: "AI 正在努力工作中,请稍等片刻",
    progressAsrFallback: "未找到字幕，正在自动启用 ASR 转写...",
    progressDone: "生成完成，正在展示结果...",
    retry: "重试",
    resultTitle: "内容概要",
    outputLangPrefix: "当前输出语言：",
    outputLangLabel: "简体中文",
    asrGroup: "ASR 配置",
    asrProvider: "ASR 服务商",
    asrKey: "ASR API Key",
    llmGroup: "LLM 配置",
    llmProvider: "LLM 服务商",
    llmKey: "LLM API Key",
    llmModel: "LLM Model",
    testConnection: "测试连接",
    saveConfig: "保存配置",
    storageHint: "数据仅写入 <code>chrome.storage.local</code>，不会上传到服务端。",
    download: "下载 Markdown",
    failedFmt: (reason) => `任务失败：${reason}，请稍后重试`,
    failedLabel: "处理失败",
    reasonVideoMismatch: "当前页面视频与读取到的视频不一致，请刷新页面后重试",
    reasonTranscriptMissing: "未获取到字幕，请确认视频有字幕后重试",
    reasonAsrMissingKey: "未获取到字幕，且未配置 ASR API Key，请在配置页填写",
    reasonAsrFallbackFailed: "字幕不可用，且 ASR 兜底失败",
    reasonMissingConfig: "请先在设置页填写并保存 LLM API Key",
    configSaved: "配置已保存",
    testPending: "正在测试连接，请稍候...",
    testSuccess: "连接测试成功：ASR 与 LLM 配置均可用",
    testFail: (reason) => `连接测试失败：${reason}`,
    testFailGeneric: "API Key 无效或服务不可达"
  },
  en: {
    settings: "Settings",
    panelSize: "Size",
    panelSizeAuto: "Auto",
    panelSizeSmall: "Compact",
    panelSizeMedium: "Standard",
    panelSizeLarge: "Expanded",
    generate: "Generate Summary",
    supportHint: "YouTube supported for now (Bilibili coming soon)",
    unsupportedUrl: "Open a YouTube video page first (Bilibili coming soon)",
    progressHeadline: "AI is generating the content summary",
    progressTitle: "Content Summary",
    progressNote: "AI is working, please wait a moment",
    progressAsrFallback: "No captions found. Running ASR fallback automatically...",
    progressDone: "Done. Opening result...",
    retry: "Retry",
    resultTitle: "Content Summary",
    outputLangPrefix: "Output language: ",
    outputLangLabel: "English",
    asrGroup: "ASR Settings",
    asrProvider: "ASR Provider",
    asrKey: "ASR API Key",
    llmGroup: "LLM Settings",
    llmProvider: "LLM Provider",
    llmKey: "LLM API Key",
    llmModel: "LLM Model",
    testConnection: "Test Connection",
    saveConfig: "Save Settings",
    storageHint: "Data is stored only in <code>chrome.storage.local</code> and never uploaded to a server.",
    download: "Download Markdown",
    failedFmt: (reason) => `Task failed: ${reason}. Please try again later.`,
    failedLabel: "Failed",
    reasonVideoMismatch: "video context mismatch, refresh the page and retry",
    reasonTranscriptMissing: "captions not found, retry on a video with subtitles",
    reasonAsrMissingKey: "captions missing and ASR API key is not configured",
    reasonAsrFallbackFailed: "captions unavailable and ASR fallback failed",
    reasonMissingConfig: "Fill in and save the LLM API key in Settings first",
    configSaved: "Settings saved",
    testPending: "Testing connection, please wait...",
    testSuccess: "Connection successful: ASR and LLM settings are valid",
    testFail: (reason) => `Connection failed: ${reason}`,
    testFailGeneric: "invalid API key or endpoint unavailable"
  }
};

function emptyResult() {
  return {
    overview: "",
    sections: []
  };
}

const analytics = window.SkimAnalytics;
const IS_EMBED = new URLSearchParams(window.location.search).get("embed") === "1";
const SYSTEM_PROMPT_FILES = {
  zh: "summarizer_json_zh.md",
  en: "summarizer_json_en.md"
};
const systemPromptCache = {};

if (IS_EMBED) {
  document.body.classList.add("embed");
}

const state = {
  config: { ...DEFAULT_CONFIG },
  currentLang: "en",
  activeTab: {
    id: null,
    url: "",
    platform: "unknown",
    isSupported: false,
    title: ""
  },
  generation: {
    id: "",
    attempt: 0,
    startedAt: 0,
    progressValue: 0,
    failed: false,
    status: "idle",
    transcriptSource: "unknown"
  },
  lastVideoTitle: "",
  result: emptyResult(),
  timers: {
    progress: null
  }
};

const el = {
  screens: {
    trigger: document.getElementById("screen-trigger"),
    progress: document.getElementById("screen-progress"),
    result: document.getElementById("screen-result"),
    settings: document.getElementById("screen-settings")
  },
  settingsBtn: document.getElementById("settings-btn"),
  settingsBtnLabel: document.getElementById("settings-btn-label"),
  panelSizeLabel: document.getElementById("panel-size-label"),
  panelSizeSelect: document.getElementById("panel-size-select"),
  langBtns: Array.from(document.querySelectorAll(".lang-btn")),
  supportHint: document.getElementById("support-hint"),
  generateBtn: document.getElementById("generate-btn"),
  progressHeadlineText: document.getElementById("progress-headline-text"),
  percent: document.getElementById("percent"),
  barFill: document.getElementById("bar-fill"),
  barWrap: document.querySelector(".bar[role='progressbar']"),
  progressNote: document.getElementById("progress-note"),
  progressMainTitle: document.getElementById("progress-main-title"),
  errorBox: document.getElementById("error-box"),
  retryWrap: document.getElementById("retry-wrap"),
  retryBtn: document.getElementById("retry-btn"),
  resultTitle: document.getElementById("result-title"),
  summaryOutput: document.getElementById("summary-output"),
  resultSections: document.getElementById("result-sections"),
  downloadBtn: document.getElementById("download-btn"),
  outputLangPrefix: document.getElementById("output-lang-prefix"),
  outputLangLabel: document.getElementById("output-lang-label"),
  asrGroupTitle: document.getElementById("asr-group-title"),
  asrProviderLabel: document.getElementById("asr-provider-label"),
  asrKeyLabel: document.getElementById("asr-key-label"),
  llmGroupTitle: document.getElementById("llm-group-title"),
  llmProviderLabel: document.getElementById("llm-provider-label"),
  llmKeyLabel: document.getElementById("llm-key-label"),
  llmModelLabel: document.getElementById("llm-model-label"),
  testConnectionBtn: document.getElementById("test-connection-btn"),
  saveConfigBtn: document.getElementById("save-config-btn"),
  storageHint: document.getElementById("storage-hint"),
  testStatus: document.getElementById("test-status"),
  asrProvider: document.getElementById("asr-provider"),
  asrKey: document.getElementById("asr-key"),
  llmProvider: document.getElementById("llm-provider"),
  llmKey: document.getElementById("llm-key"),
  llmModel: document.getElementById("llm-model")
};

const PANEL_SIZE_MODES = new Set(["auto", "small", "medium", "large"]);

function t() {
  return I18N[state.currentLang];
}

function hasChromeApi() {
  return typeof chrome !== "undefined" && !!chrome.storage;
}

async function storageGet(key) {
  if (!hasChromeApi()) {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }
  return await new Promise((resolve) => {
    chrome.storage.local.get([key], (items) => resolve(items[key] || null));
  });
}

async function storageSet(key, value) {
  if (!hasChromeApi()) {
    localStorage.setItem(key, JSON.stringify(value));
    return;
  }
  await new Promise((resolve) => {
    chrome.storage.local.set({ [key]: value }, resolve);
  });
}

async function getActiveTab() {
  if (!hasChromeApi() || !chrome.tabs) {
    return null;
  }
  const tabsByLastFocused = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tabsByLastFocused[0]) return tabsByLastFocused[0];
  const tabsByCurrent = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabsByCurrent[0] || null;
}

function detectPlatform(url) {
  if (!url) return "unknown";
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    if ((host.includes("youtube.com") || host.includes("youtu.be")) && (parsed.pathname.includes("watch") || host.includes("youtu.be"))) {
      return "youtube";
    }
  } catch (_) {
    return "unknown";
  }
  return "unknown";
}

function videoIdentity(url, platformHint = "") {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    const platform = platformHint || detectPlatform(url);

    if (platform === "youtube" || host.includes("youtube.com") || host.includes("youtu.be")) {
      const id = host.includes("youtu.be")
        ? parsed.pathname.split("/").filter(Boolean)[0]
        : parsed.searchParams.get("v");
      return id ? `yt:${id}` : "";
    }

    if (platform === "bilibili" || host.includes("bilibili.com")) {
      const match = parsed.pathname.match(/\/video\/([^/?]+)/i);
      return match?.[1] ? `bili:${match[1].toUpperCase()}` : "";
    }
  } catch (_) {
    return "";
  }
  return "";
}

function isSameVideoUrl(expectedUrl, actualUrl, platform = "") {
  const expectedIdentity = videoIdentity(expectedUrl, platform);
  const actualIdentity = videoIdentity(actualUrl, platform);
  if (expectedIdentity && actualIdentity) {
    return expectedIdentity === actualIdentity;
  }
  return expectedUrl === actualUrl;
}

function toTimestampLabel(seconds) {
  const sec = Math.max(0, Math.floor(Number(seconds) || 0));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function transcriptItemsToText(items) {
  return (Array.isArray(items) ? items : [])
    .map((x) => `[${toTimestampLabel(x.timeSec)}] ${String(x.text || "").trim()}`)
    .filter(Boolean)
    .join("\n");
}

function normalizeValue(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "_");
}

function providerContext() {
  return {
    asr_provider: normalizeValue(state.config.asrProvider),
    llm_provider: normalizeValue(state.config.llmProvider),
    llm_model: state.config.llmModel
  };
}

function siteContext() {
  let siteHost = "unknown";
  try {
    siteHost = state.activeTab.url ? new URL(state.activeTab.url).hostname : "unknown";
  } catch (_) {
    siteHost = "unknown";
  }
  return {
    source_platform: state.activeTab.platform,
    site_supported: state.activeTab.isSupported,
    site_host: siteHost
  };
}

function trackEvent(eventName, properties = {}) {
  if (!analytics || typeof analytics.capture !== "function") return;
  analytics
    .capture(eventName, {
      language: state.currentLang,
      ...siteContext(),
      ...properties
    })
    .catch(() => {});
}

function notifyEmbedHeight() {
  if (!IS_EMBED || window.top === window.self) return;
  const next = Math.max(
    document.body.scrollHeight,
    document.documentElement.scrollHeight
  );
  window.parent.postMessage(
    {
      source: "skim-panel-resize",
      height: next
    },
    "*"
  );
}

function switchScreen(name) {
  Object.entries(el.screens).forEach(([key, node]) => {
    node.classList.toggle("active", key === name);
  });
  requestAnimationFrame(notifyEmbedHeight);
}

function setNodeText(node, value) {
  if (!node) return;
  node.textContent = value;
}

function setNodeHtml(node, value) {
  if (!node) return;
  node.innerHTML = value;
}

function applyLanguage(lang) {
  state.currentLang = lang;
  const copy = t();

  setNodeText(el.settingsBtnLabel, copy.settings);
  setNodeText(el.panelSizeLabel, copy.panelSize);
  if (el.panelSizeSelect) {
    const options = el.panelSizeSelect.options;
    if (options[0]) options[0].text = copy.panelSizeAuto;
    if (options[1]) options[1].text = copy.panelSizeSmall;
    if (options[2]) options[2].text = copy.panelSizeMedium;
    if (options[3]) options[3].text = copy.panelSizeLarge;
  }
  setNodeText(el.generateBtn, copy.generate);
  setNodeText(el.supportHint, copy.supportHint);
  setNodeText(el.progressHeadlineText, copy.progressHeadline);
  setNodeText(el.progressMainTitle, copy.progressTitle);
  if (!state.generation.failed) setNodeText(el.progressNote, copy.progressNote);
  setNodeText(el.retryBtn, copy.retry);
  setNodeText(el.resultTitle, copy.resultTitle);
  setNodeText(el.downloadBtn, copy.download);
  setNodeText(el.outputLangPrefix, copy.outputLangPrefix);
  setNodeText(el.outputLangLabel, copy.outputLangLabel);
  setNodeText(el.asrGroupTitle, copy.asrGroup);
  setNodeText(el.asrProviderLabel, copy.asrProvider);
  setNodeText(el.asrKeyLabel, copy.asrKey);
  setNodeText(el.llmGroupTitle, copy.llmGroup);
  setNodeText(el.llmProviderLabel, copy.llmProvider);
  setNodeText(el.llmKeyLabel, copy.llmKey);
  setNodeText(el.llmModelLabel, copy.llmModel);
  setNodeText(el.testConnectionBtn, copy.testConnection);
  setNodeText(el.saveConfigBtn, copy.saveConfig);
  setNodeHtml(el.storageHint, copy.storageHint);

  el.langBtns.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
  });

  renderResult(state.result);
  storageSet(STORAGE_KEYS.config, { ...state.config, language: lang }).catch(() => {});
  requestAnimationFrame(notifyEmbedHeight);
}

function applyPanelSizeMode(mode, { persist = true, emit = true } = {}) {
  const nextMode = PANEL_SIZE_MODES.has(mode) ? mode : "auto";
  state.config.panelSizeMode = nextMode;
  if (el.panelSizeSelect && el.panelSizeSelect.value !== nextMode) {
    el.panelSizeSelect.value = nextMode;
  }

  if (emit && IS_EMBED && window.top !== window.self) {
    window.parent.postMessage(
      {
        source: "skim-panel-size",
        mode: nextMode
      },
      "*"
    );
  }

  if (persist) {
    storageSet(STORAGE_KEYS.config, { ...state.config }).catch(() => {});
    trackEvent("panel_size_changed", { panel_size_mode: nextMode });
  }
}

function renderProgress(value) {
  state.generation.progressValue = value;
  el.barFill.style.width = `${value}%`;
  el.barWrap.setAttribute("aria-valuenow", String(value));
  if (!state.generation.failed) {
    el.percent.textContent = `${Math.floor(value)}%`;
  }
}

function clearTimers() {
  clearInterval(state.timers.progress);
  state.timers.progress = null;
}

function resetProgressUI() {
  clearTimers();
  state.generation.failed = false;
  state.generation.status = "running";
  state.generation.transcriptSource = "unknown";
  el.errorBox.style.display = "none";
  el.retryWrap.style.display = "none";
  setNodeText(el.progressNote, t().progressNote);
  setNodeText(el.percent, "0%");
  renderProgress(0);
}

function createGenerationId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function startProgressTicker() {
  state.timers.progress = setInterval(() => {
    if (state.generation.failed) return;
    let value = state.generation.progressValue;
    if (value < 70) {
      value += 7 + Math.random() * 6;
      if (value > 70) value = 70;
    } else {
      value = Math.min(94, value + Math.random() * 1.5);
    }
    renderProgress(value);
  }, 220);
}

async function extractVideoContextFromActiveTab() {
  if (!hasChromeApi() || !chrome.scripting || !state.activeTab.id) {
    throw new Error("active tab unavailable");
  }

  const injected = await chrome.scripting.executeScript({
    target: { tabId: state.activeTab.id },
    func: async () => {
      const host = location.hostname;
      const platform = host.includes("youtube") || host.includes("youtu.be")
        ? "youtube"
        : host.includes("bilibili")
        ? "bilibili"
        : "unknown";
      const pageUrl = new URL(location.href);

      const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
      const title =
        clean(document.querySelector("h1.ytd-watch-metadata yt-formatted-string")?.textContent) ||
        clean(document.querySelector("h1.video-title")?.textContent) ||
        clean(document.title);
      const durationSec = Number(Math.floor(document.querySelector("video")?.duration || 0));
      const identity =
        platform === "youtube"
          ? (window.ytInitialPlayerResponse?.videoDetails?.videoId ||
            (host.includes("youtu.be")
              ? pageUrl.pathname.split("/").filter(Boolean)[0]
              : pageUrl.searchParams.get("v") ||
                ""))
          : (() => {
              const match = pageUrl.pathname.match(/\/video\/([^/?]+)/i);
              return match?.[1] || "";
            })();

      const transcript = [];

      if (platform === "youtube") {
        const pr = window.ytInitialPlayerResponse || {};
        const tracks = pr?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
        const picked =
          tracks.find((t) => !String(t?.vssId || "").startsWith("a.")) ||
          tracks[0] ||
          null;
        if (picked?.baseUrl) {
          const sep = picked.baseUrl.includes("?") ? "&" : "?";
          const capUrl = `${picked.baseUrl}${sep}fmt=json3`;
          const resp = await fetch(capUrl, { credentials: "include" });
          if (resp.ok) {
            const data = await resp.json();
            for (const ev of data?.events || []) {
              if (!ev?.segs || typeof ev?.tStartMs !== "number") continue;
              const text = clean(ev.segs.map((s) => s.utf8 || "").join(""));
              if (!text) continue;
              transcript.push({
                timeSec: Math.max(0, Math.floor(ev.tStartMs / 1000)),
                text
              });
            }
          }
        }
      }

      if (platform === "bilibili") {
        const st = window.__INITIAL_STATE__ || {};
        const bvid = st?.bvid || st?.videoData?.bvid || "";
        const cid = st?.videoData?.cid || st?.cid || "";
        if (bvid && cid) {
          const api = `https://api.bilibili.com/x/player/v2?bvid=${encodeURIComponent(
            bvid
          )}&cid=${encodeURIComponent(cid)}`;
          const resp = await fetch(api, { credentials: "include" });
          if (resp.ok) {
            const data = await resp.json();
            const subUrlRaw = data?.data?.subtitle?.subtitles?.[0]?.subtitle_url || "";
            if (subUrlRaw) {
              const subUrl = subUrlRaw.startsWith("//") ? `https:${subUrlRaw}` : subUrlRaw;
              const subResp = await fetch(subUrl, { credentials: "include" });
              if (subResp.ok) {
                const subJson = await subResp.json();
                for (const item of subJson?.body || []) {
                  const text = clean(item?.content);
                  if (!text) continue;
                  transcript.push({
                    timeSec: Math.max(0, Math.floor(Number(item?.from || 0))),
                    text
                  });
                }
              }
            }
          }
        }
      }

      const transcriptText = transcript
        .map((x) => `[${String(Math.floor(x.timeSec / 60)).padStart(2, "0")}:${String(
          x.timeSec % 60
        ).padStart(2, "0")}] ${x.text}`)
        .join("\n");
      const transcriptSource = transcript.length ? "captions" : "none";

      return {
        url: location.href,
        platform,
        identity,
        title,
        durationSec,
        transcript,
        transcriptText,
        transcriptSource
      };
    }
  });

  const context = injected?.[0]?.result;
  if (!context || !context.url) {
    throw new Error("failed to read current video context");
  }
  return context;
}

function buildSummarizePrompt(videoCtx) {
  const transcript = String(videoCtx.transcriptText || "").slice(0, 120000);
  const transcriptSource = String(videoCtx.transcriptSource || "unknown");
  return [
    `Video URL: ${videoCtx.url}`,
    `Video title: ${videoCtx.title || ""}`,
    `Duration seconds: ${videoCtx.durationSec || 0}`,
    `Transcript source: ${transcriptSource}`,
    `Output quality rules:`,
    `- Keep section -> timeline as one-to-many; each section should usually contain 2-4 timeline points when evidence exists.`,
    `- Only use one timeline point for a section when the source truly has a single core point.`,
    `Subtitle transcript (may be partial):`,
    transcript || "(empty)"
  ].join("\n");
}

async function loadSystemPrompt(lang) {
  if (systemPromptCache[lang]) {
    return systemPromptCache[lang];
  }

  const fileName = SYSTEM_PROMPT_FILES[lang] || SYSTEM_PROMPT_FILES.en;
  const fileUrl =
    hasChromeApi() && chrome.runtime?.getURL
      ? chrome.runtime.getURL(fileName)
      : `./${fileName}`;
  const response = await fetch(fileUrl);
  if (!response.ok) {
    throw new Error(`failed to load ${fileName}`);
  }

  const text = (await response.text()).trim();
  if (!text) {
    throw new Error(`empty prompt file: ${fileName}`);
  }
  systemPromptCache[lang] = text;
  return text;
}

function timestampToSeconds(label) {
  const parts = String(label || "")
    .trim()
    .split(":")
    .map((x) => Number(x));

  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return Math.max(0, Math.floor(parts[0] * 60 + parts[1]));
  }
  if (
    parts.length === 3 &&
    Number.isFinite(parts[0]) &&
    Number.isFinite(parts[1]) &&
    Number.isFinite(parts[2])
  ) {
    return Math.max(0, Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2]));
  }
  return 0;
}

function parseNdjsonToResult(content, fallbackTitle = "") {
  const lines = String(content || "")
    .replace(/```(?:json)?/gi, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const nodes = [];
  for (const line of lines) {
    if (!line.startsWith("{") || !line.endsWith("}")) continue;
    try {
      const parsed = JSON.parse(line);
      if (parsed && typeof parsed === "object") {
        nodes.push(parsed);
      }
    } catch (_) {
      // skip invalid line
    }
  }

  if (!nodes.length) {
    throw new Error("invalid NDJSON response");
  }

  const overviewNode = nodes.find((x) => String(x.type || "").toLowerCase() === "overview");
  const sections = [];
  const timelines = [];

  nodes.forEach((node, idx) => {
    const type = String(node.type || "").toLowerCase();
    if (type === "section") {
      const stamp = String(node.timestamp || "00:00");
      sections.push({
        seq: idx,
        stamp,
        stampSec: timestampToSeconds(stamp),
        title: String(node.title || "").trim(),
        summary: String(node.summary || "").trim(),
        timeline: []
      });
      return;
    }

    if (type === "timeline") {
      const timeLabel = String(node.timestamp || "00:00");
      timelines.push({
        seq: idx,
        timeLabel,
        timeSec: timestampToSeconds(timeLabel),
        title: String(node.title || "").trim(),
        details: String(node.details || "").trim()
      });
    }
  });

  if (!sections.length) {
    throw new Error("NDJSON response missing section layer");
  }

  const sortedSectionsByTime = [...sections].sort((a, b) => a.stampSec - b.stampSec);
  const allSectionsHaveTime = sortedSectionsByTime.every((s) => Number.isFinite(s.stampSec));

  for (const point of timelines) {
    if (!point.title || !point.details) continue;
    let targetSection = null;

    if (allSectionsHaveTime && Number.isFinite(point.timeSec)) {
      for (let i = 0; i < sortedSectionsByTime.length; i += 1) {
        const current = sortedSectionsByTime[i];
        const next = sortedSectionsByTime[i + 1];
        const inCurrentRange =
          point.timeSec >= current.stampSec &&
          (!next || point.timeSec < next.stampSec);
        if (inCurrentRange) {
          targetSection = current;
          break;
        }
      }
      if (!targetSection) {
        targetSection =
          point.timeSec < sortedSectionsByTime[0].stampSec
            ? sortedSectionsByTime[0]
            : sortedSectionsByTime[sortedSectionsByTime.length - 1];
      }
    }

    if (!targetSection) {
      const byOrder =
        [...sections]
          .filter((s) => s.seq <= point.seq)
          .sort((a, b) => b.seq - a.seq)[0] || sections[0];
      targetSection = byOrder;
    }

    targetSection.timeline.push({
      timeLabel: point.timeLabel,
      timeSec: point.timeSec,
      title: point.title,
      details: point.details
    });
  }

  const normalized = sections
    .map((section) => ({
      stamp: section.stamp,
      title: section.title,
      summary: section.summary,
      timeline: section.timeline.filter((x) => x.title && x.details)
    }))
    .filter((section) => section.title && section.summary && section.timeline.length);

  if (!normalized.length) {
    throw new Error("NDJSON response has no valid sections");
  }

  const overview = String(overviewNode?.content || "").trim() || fallbackTitle;
  if (!overview) {
    throw new Error("NDJSON response missing overview");
  }

  return {
    overview,
    sections: normalized
  };
}

function timelineStats(result) {
  const sectionCount = Array.isArray(result?.sections) ? result.sections.length : 0;
  const timelineTotal = (result?.sections || []).reduce(
    (sum, section) => sum + (Array.isArray(section.timeline) ? section.timeline.length : 0),
    0
  );
  const avg = sectionCount ? Number((timelineTotal / sectionCount).toFixed(2)) : 0;
  return {
    sectionCount,
    timelineTotal,
    timelineAvgPerSection: avg
  };
}

function toResultShape(parsed, fallbackTitle = "") {
  if (!parsed || typeof parsed !== "object") {
    throw new Error("invalid summary json");
  }
  const sections = Array.isArray(parsed.sections) ? parsed.sections : [];
  if (!sections.length || typeof parsed.overview !== "string") {
    throw new Error("summary json missing required fields");
  }

  const normalizedSections = sections
    .map((sec) => {
      const timeline = Array.isArray(sec.timeline) ? sec.timeline : [];
      return {
        stamp: String(sec.stamp || "00:00"),
        title: String(sec.title || "").trim(),
        summary: String(sec.summary || "").trim(),
        timeline: timeline
          .map((it) => ({
            timeLabel: String(it.timeLabel || "00:00"),
            timeSec: Number.isFinite(Number(it.timeSec)) ? Number(it.timeSec) : 0,
            title: String(it.title || "").trim(),
            details: String(it.details || "").trim()
          }))
          .filter((x) => x.title && x.details)
      };
    })
    .filter((x) => x.title && x.summary && x.timeline.length);

  if (!normalizedSections.length) {
    throw new Error("summary has no valid sections");
  }

  return {
    overview: parsed.overview.trim() || fallbackTitle,
    sections: normalizedSections
  };
}

async function summarizeVideo(videoCtx) {
  const apiKey = state.config.llmApiKey;
  if (!apiKey) throw new Error("missing LLM API key");

  const endpoint = llmEndpoint(state.config.llmProvider);
  const systemPrompt = await loadSystemPrompt(state.currentLang);
  const payload = {
    model: state.config.llmModel,
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content: systemPrompt
      },
      {
        role: "user",
        content: buildSummarizePrompt(videoCtx)
      }
    ]
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("invalid LLM response format");
  }
  storageSet(STORAGE_KEYS.lastLlmRaw, {
    at: Date.now(),
    language: state.currentLang,
    platform: state.activeTab.platform,
    video_url: videoCtx.url,
    transcript_source: videoCtx.transcriptSource,
    content: content.slice(0, 200000)
  }).catch(() => {});

  try {
    const result = parseNdjsonToResult(content, videoCtx.title);
    const stats = timelineStats(result);
    storageSet(STORAGE_KEYS.lastLlmStats, {
      at: Date.now(),
      parser: "ndjson",
      section_count: stats.sectionCount,
      timeline_total: stats.timelineTotal,
      timeline_avg_per_section: stats.timelineAvgPerSection
    }).catch(() => {});
    trackEvent("llm_ndjson_parsed", {
      generation_id: state.generation.id,
      section_count: stats.sectionCount,
      timeline_total: stats.timelineTotal,
      timeline_avg_per_section: stats.timelineAvgPerSection
    });
    return result;
  } catch (_) {
    const parsed = parseJsonFromContent(content);
    const result = toResultShape(parsed, videoCtx.title);
    const stats = timelineStats(result);
    storageSet(STORAGE_KEYS.lastLlmStats, {
      at: Date.now(),
      parser: "json_fallback",
      section_count: stats.sectionCount,
      timeline_total: stats.timelineTotal,
      timeline_avg_per_section: stats.timelineAvgPerSection
    }).catch(() => {});
    trackEvent("llm_json_parsed_fallback", {
      generation_id: state.generation.id,
      section_count: stats.sectionCount,
      timeline_total: stats.timelineTotal,
      timeline_avg_per_section: stats.timelineAvgPerSection
    });
    return result;
  }
}

function asrEndpointAndModel(provider) {
  if (provider === "openai_whisper") {
    return {
      endpoint: "https://api.openai.com/v1/audio/transcriptions",
      model: "whisper-1"
    };
  }
  return {
    endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3-turbo"
  };
}

function base64ToBlob(base64, mimeType = "audio/webm") {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

async function captureAudioSamplesFromActiveTab() {
  if (!hasChromeApi() || !chrome.scripting || !state.activeTab.id) {
    throw new Error("active tab unavailable");
  }

  const injected = await chrome.scripting.executeScript({
    target: { tabId: state.activeTab.id },
    func: async () => {
      const video = document.querySelector("video");
      if (!video) {
        return { ok: false, reason: "no_video_element", samples: [] };
      }

      const seekTo = async (sec) =>
        new Promise((resolve) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            video.removeEventListener("seeked", done);
            resolve();
          };
          video.addEventListener("seeked", done, { once: true });
          try {
            video.currentTime = Math.max(0, Number(sec) || 0);
          } catch (_) {
            done();
            return;
          }
          setTimeout(done, 2200);
        });

      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const pickMimeType = () => {
        const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
        for (const mime of candidates) {
          if (window.MediaRecorder?.isTypeSupported?.(mime)) return mime;
        }
        return "";
      };

      const original = {
        paused: video.paused,
        currentTime: video.currentTime,
        muted: video.muted,
        volume: video.volume,
        playbackRate: video.playbackRate
      };

      const duration = Number(video.duration || 0);
      const clipDurationSec = duration > 0 && duration < 240 ? 7 : 9;
      const maxStart = duration > 0 ? Math.max(0, duration - clipDurationSec - 0.5) : 0;
      const sampleRatios = duration > 0 ? [0.06, 0.32, 0.6, 0.86] : [0];
      const samplePoints = sampleRatios.map((r) => Math.min(maxStart, Math.max(0, duration * r)));
      const samples = [];

      try {
        video.muted = true;
        video.volume = 0;
        video.playbackRate = 1;

        for (const point of samplePoints) {
          await seekTo(point);
          await video.play().catch(() => {});
          await wait(180);

          const stream = video.captureStream ? video.captureStream() : null;
          if (!stream) continue;
          const audioTracks = stream.getAudioTracks();
          if (!audioTracks.length) continue;
          const audioOnly = new MediaStream(audioTracks);

          const chunkList = [];
          const mimeType = pickMimeType();
          const recorder = mimeType
            ? new MediaRecorder(audioOnly, { mimeType })
            : new MediaRecorder(audioOnly);

          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              chunkList.push(event.data);
            }
          };

          const stopped = new Promise((resolve) => {
            recorder.onstop = resolve;
          });

          recorder.start();
          await wait(clipDurationSec * 1000);
          recorder.stop();
          await stopped;

          audioTracks.forEach((track) => track.stop());
          stream.getVideoTracks().forEach((track) => track.stop());

          const blob = new Blob(chunkList, { type: recorder.mimeType || "audio/webm" });
          if (!blob.size) continue;

          const buffer = await blob.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const piece = 0x8000;
          let binary = "";
          for (let i = 0; i < bytes.length; i += piece) {
            binary += String.fromCharCode(...bytes.subarray(i, i + piece));
          }
          samples.push({
            startSec: Math.floor(point),
            durationSec: clipDurationSec,
            mimeType: blob.type || "audio/webm",
            base64: btoa(binary)
          });
        }
      } finally {
        try {
          video.currentTime = original.currentTime;
        } catch (_) {
          // no-op
        }
        video.playbackRate = original.playbackRate;
        video.muted = original.muted;
        video.volume = original.volume;
        if (original.paused) {
          video.pause();
        } else {
          video.play().catch(() => {});
        }
      }

      return {
        ok: samples.length > 0,
        reason: samples.length > 0 ? "" : "no_audio_samples",
        durationSec: duration,
        samples
      };
    }
  });

  return injected?.[0]?.result || { ok: false, reason: "capture_failed", samples: [] };
}

async function transcribeAsrSample(sample) {
  const asrKey = state.config.asrApiKey;
  if (!asrKey) {
    throw new Error(t().reasonAsrMissingKey);
  }

  const { endpoint, model } = asrEndpointAndModel(state.config.asrProvider);
  const audioBlob = base64ToBlob(sample.base64, sample.mimeType);
  const body = new FormData();
  body.append("file", audioBlob, `skim-segment-${sample.startSec}.webm`);
  body.append("model", model);
  body.append("temperature", "0");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${asrKey}`
    },
    body
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const payload = await response.json();
  const text = String(payload?.text || "").trim();
  return text;
}

async function runAsrFallback() {
  if (!state.config.asrApiKey) {
    throw new Error(t().reasonAsrMissingKey);
  }

  setNodeText(el.progressNote, t().progressAsrFallback);

  trackEvent("asr_fallback_started", {
    generation_id: state.generation.id,
    ...providerContext()
  });

  try {
    const capture = await captureAudioSamplesFromActiveTab();
    if (!capture.ok || !Array.isArray(capture.samples) || !capture.samples.length) {
      throw new Error(t().reasonAsrFallbackFailed);
    }

    const transcript = [];
    for (let i = 0; i < capture.samples.length; i += 1) {
      const sample = capture.samples[i];
      const text = await transcribeAsrSample(sample);
      sample.base64 = "";
      if (text) {
        transcript.push({
          timeSec: Number(sample.startSec) || 0,
          text
        });
      }
      const ratio = (i + 1) / capture.samples.length;
      renderProgress(Math.max(state.generation.progressValue, 74 + ratio * 16));
    }

    if (!transcript.length) {
      throw new Error(t().reasonAsrFallbackFailed);
    }

    transcript.sort((a, b) => a.timeSec - b.timeSec);
    trackEvent("asr_fallback_succeeded", {
      generation_id: state.generation.id,
      asr_segments: capture.samples.length,
      transcript_segments: transcript.length,
      ...providerContext()
    });

    return {
      transcript,
      transcriptText: transcriptItemsToText(transcript),
      transcriptSource: "asr_fallback"
    };
  } catch (error) {
    trackEvent("asr_fallback_failed", {
      generation_id: state.generation.id,
      error_message: String(error?.message || "asr_fallback_failed").slice(0, 180),
      ...providerContext()
    });
    throw error;
  }
}

async function startGeneration({ retry = false } = {}) {
  resetProgressUI();
  switchScreen("progress");
  state.generation.startedAt = performance.now();

  trackEvent("generation_started", {
    generation_id: state.generation.id,
    attempt: state.generation.attempt,
    retry,
    ...providerContext()
  });

  startProgressTicker();

  try {
    await refreshActiveTabContext();
    const videoCtx = await extractVideoContextFromActiveTab();
    if (!isSameVideoUrl(state.activeTab.url, videoCtx.url, videoCtx.platform)) {
      throw new Error(t().reasonVideoMismatch);
    }
    state.lastVideoTitle = String(videoCtx.title || state.activeTab.title || "").trim();

    if (!Array.isArray(videoCtx.transcript) || videoCtx.transcript.length < 1) {
      const asrData = await runAsrFallback();
      videoCtx.transcript = asrData.transcript;
      videoCtx.transcriptText = asrData.transcriptText;
      videoCtx.transcriptSource = asrData.transcriptSource;
    }

    if (!Array.isArray(videoCtx.transcript) || videoCtx.transcript.length < 1) {
      throw new Error(t().reasonTranscriptMissing);
    }

    state.generation.transcriptSource = String(videoCtx.transcriptSource || "unknown");
    const summary = await summarizeVideo(videoCtx);
    completeGeneration(summary);
  } catch (error) {
    const reason = String(error?.message || "summary_failed").slice(0, 180);
    failGeneration("summary_failed", reason);
  }
}

function completeGeneration(summary) {
  if (state.generation.failed || state.generation.status === "done") return;
  clearTimers();
  state.generation.status = "done";
  state.generation.failed = false;
  renderProgress(100);
  setNodeText(el.progressNote, t().progressDone);

  const durationMs = Math.round(performance.now() - state.generation.startedAt);
  trackEvent("generation_succeeded", {
    generation_id: state.generation.id,
    attempt: state.generation.attempt,
    duration_ms: durationMs,
    transcript_source: state.generation.transcriptSource,
    ...providerContext()
  });

  state.result = summary;
  storageSet(STORAGE_KEYS.lastResult, state.result).catch(() => {});
  renderResult(state.result);

  setTimeout(() => {
    switchScreen("result");
  }, 260);
}

function failGeneration(reasonCode, displayReason) {
  if (state.generation.failed) return;
  clearTimers();
  state.generation.failed = true;
  state.generation.status = "failed";
  setNodeText(el.percent, t().failedLabel);
  setNodeText(el.progressNote, "");
  el.errorBox.style.display = "block";
  el.retryWrap.style.display = "block";
  el.errorBox.textContent = t().failedFmt(displayReason);

  const durationMs = Math.round(performance.now() - state.generation.startedAt);
  trackEvent("generation_failed", {
    generation_id: state.generation.id,
    attempt: state.generation.attempt,
    duration_ms: durationMs,
    transcript_source: state.generation.transcriptSource,
    reason_code: reasonCode,
    ...providerContext()
  });
}

async function refreshActiveTabContext() {
  const tab = await getActiveTab();
  const tabUrl = tab?.url || "";
  let platform = detectPlatform(tabUrl);
  let isSupported = platform !== "unknown";

  if (!isSupported && hasChromeApi() && chrome.scripting && tab?.id) {
    try {
      const probe = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const href = location.href;
          const host = location.hostname;
          const hasVideo = !!document.querySelector("video");
          const isYtHost = /youtube\.com|youtu\.be/.test(host);
          if (hasVideo && isYtHost) return { platform: "youtube", supported: true, href };
          return { platform: "unknown", supported: false, href };
        }
      });
      const result = probe?.[0]?.result;
      if (result?.supported) {
        platform = result.platform;
        isSupported = true;
      }
    } catch (_) {
      // keep default unsupported state
    }
  }

  state.activeTab = {
    id: tab?.id ?? null,
    url: tabUrl,
    platform,
    isSupported,
    title: String(tab?.title || "").trim()
  };

  el.generateBtn.disabled = !isSupported;
  setNodeText(el.supportHint, isSupported ? t().supportHint : t().unsupportedUrl);
  requestAnimationFrame(notifyEmbedHeight);
}

function updateModelOptions(provider, modelValue) {
  const models = MODEL_OPTIONS[provider] || [];
  el.llmModel.innerHTML = "";
  models.forEach((model) => {
    const option = document.createElement("option");
    option.value = model;
    option.textContent = model;
    el.llmModel.appendChild(option);
  });

  const nextValue = models.includes(modelValue) ? modelValue : models[0] || "";
  el.llmModel.value = nextValue;
  state.config.llmModel = nextValue;
}

function renderResult(result) {
  setNodeText(el.summaryOutput, result.overview);
  el.resultSections.innerHTML = "";

  result.sections.forEach((section) => {
    const card = document.createElement("article");
    card.className = "section-card";

    const head = document.createElement("header");
    head.className = "section-head";
    const stamp = document.createElement("span");
    stamp.className = "stamp";
    stamp.textContent = section.stamp;
    const title = document.createElement("span");
    title.className = "section-title";
    title.textContent = section.title;
    head.append(stamp, title);

    const summary = document.createElement("p");
    summary.className = "section-summary";
    summary.textContent = section.summary;

    const list = document.createElement("ul");
    list.className = "timeline-list";

    section.timeline.forEach((item) => {
      const li = document.createElement("li");
      const line = document.createElement("div");
      const link = document.createElement("a");
      link.href = "#";
      link.className = "time-link";
      link.textContent = item.timeLabel;
      link.addEventListener("click", async (event) => {
        event.preventDefault();
        trackEvent("result_timestamp_clicked", { time_sec: item.timeSec });
        const ok = await seekToTimestamp(item.timeSec);
        if (!ok) {
          await fallbackJumpByUrl(item.timeSec);
        }
      });

      const point = document.createElement("strong");
      point.textContent = item.title;
      line.append(link, point);

      const details = document.createElement("span");
      details.className = "hint";
      details.textContent = item.details;
      li.append(line, details);
      list.appendChild(li);
    });

    card.append(head, summary, list);
    el.resultSections.appendChild(card);
  });
  requestAnimationFrame(notifyEmbedHeight);
}

async function seekToTimestamp(seconds) {
  if (hasChromeApi() && chrome.tabs?.sendMessage && state.activeTab.id) {
    try {
      const response = await chrome.tabs.sendMessage(state.activeTab.id, {
        type: "SKIM_SEEK",
        seconds
      });
      if (response?.ok) return true;
    } catch (_) {
      // continue to scripting fallback
    }
  }

  if (!hasChromeApi() || !chrome.scripting || !state.activeTab.id) return false;
  try {
    const result = await chrome.scripting.executeScript({
      target: { tabId: state.activeTab.id },
      args: [seconds],
      func: (sec) => {
        const v = document.querySelector("video");
        if (!v) return false;
        v.currentTime = sec;
        const maybePromise = v.play && v.play();
        if (maybePromise && typeof maybePromise.catch === "function") {
          maybePromise.catch(() => {});
        }
        return true;
      }
    });
    return Boolean(result && result[0] && result[0].result);
  } catch (_) {
    return false;
  }
}

async function fallbackJumpByUrl(seconds) {
  if (!hasChromeApi() || !chrome.tabs || !state.activeTab.id || !state.activeTab.url) return;
  try {
    const url = new URL(state.activeTab.url);
    if (state.activeTab.platform === "youtube") {
      url.searchParams.set("t", `${Math.floor(seconds)}s`);
    } else if (state.activeTab.platform === "bilibili") {
      url.searchParams.set("t", String(Math.floor(seconds)));
    }
    await chrome.tabs.update(state.activeTab.id, { url: url.toString() });
  } catch (_) {
    // no-op
  }
}

function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function sanitizeFilename(name) {
  const value = String(name || "")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.+$/g, "");
  if (!value) return "";
  return value.slice(0, 96);
}

function buildMarkdown(result) {
  const lines = [];
  lines.push(`# ${t().resultTitle}`);
  lines.push("");
  lines.push(result.overview);
  lines.push("");

  result.sections.forEach((section) => {
    lines.push(`## ${section.stamp} ${section.title}`);
    lines.push(section.summary);
    lines.push("");
    section.timeline.forEach((item) => {
      lines.push(`- [${item.timeLabel}] ${item.title}`);
      lines.push(`  - ${item.details}`);
    });
    lines.push("");
  });

  return lines.join("\n");
}

async function downloadMarkdown() {
  const markdown = buildMarkdown(state.result);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const fallback = `skim-shownotes-${formatTimestamp()}`;
  const nameFromTitle = sanitizeFilename(state.lastVideoTitle);
  const filename = `${nameFromTitle || fallback}.md`;

  trackEvent("download_markdown_clicked", {
    section_count: state.result.sections.length
  });

  if (hasChromeApi() && chrome.downloads) {
    try {
      await chrome.downloads.download({
        url: objectUrl,
        filename,
        saveAs: true
      });
    } catch (_) {
      // fallback below
    }
  }

  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.click();

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 15000);
}

function readConfigFromForm() {
  state.config = {
    ...state.config,
    asrProvider: el.asrProvider.value,
    asrApiKey: el.asrKey.value.trim(),
    llmProvider: el.llmProvider.value,
    llmApiKey: el.llmKey.value.trim(),
    llmModel: el.llmModel.value,
    panelSizeMode: state.config.panelSizeMode || "auto",
    language: state.currentLang
  };
}

function writeConfigToForm() {
  el.asrProvider.value = state.config.asrProvider;
  el.asrKey.value = state.config.asrApiKey || "";
  el.llmProvider.value = state.config.llmProvider;
  el.llmKey.value = state.config.llmApiKey || "";
  updateModelOptions(state.config.llmProvider, state.config.llmModel);
}

function setTestStatus(type, text) {
  el.testStatus.className = `test-status ${type}`;
  el.testStatus.textContent = text;
  requestAnimationFrame(notifyEmbedHeight);
}

function createSilentWav(durationSec = 1, sampleRate = 16000) {
  const sampleCount = Math.floor(durationSec * sampleRate);
  const buffer = new ArrayBuffer(44 + sampleCount * 2);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + sampleCount * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, sampleCount * 2, true);

  return new Blob([buffer], { type: "audio/wav" });
}

async function parseError(response) {
  try {
    const json = await response.json();
    return json?.error?.message || json?.message || `${response.status}`;
  } catch (_) {
    return `${response.status}`;
  }
}

async function testAsrConnectivity() {
  const provider = state.config.asrProvider;
  const apiKey = state.config.asrApiKey;
  if (!apiKey) throw new Error("missing ASR API key");

  let endpoint = "https://api.groq.com/openai/v1/audio/transcriptions";
  let model = "whisper-large-v3-turbo";
  if (provider === "openai_whisper") {
    endpoint = "https://api.openai.com/v1/audio/transcriptions";
    model = "whisper-1";
  }

  const body = new FormData();
  body.append("file", createSilentWav(1), "sample.wav");
  body.append("model", model);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = await response.json();
  if (!data || typeof data.text !== "string") {
    throw new Error("invalid ASR response format");
  }
}

function parseJsonFromContent(content) {
  try {
    return JSON.parse(content);
  } catch (_) {
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch (__ ) {
      return null;
    }
  }
}

function llmEndpoint(provider) {
  if (provider === "openai") return "https://api.openai.com/v1/chat/completions";
  if (provider === "deepseek") return "https://api.deepseek.com/chat/completions";
  return "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
}

async function testLlmConnectivity() {
  const apiKey = state.config.llmApiKey;
  if (!apiKey) throw new Error("missing LLM API key");

  const endpoint = llmEndpoint(state.config.llmProvider);
  const payload = {
    model: state.config.llmModel,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: "Return ONLY a JSON object: {\"ok\":true,\"provider\":\"test\"}."
      },
      { role: "user", content: "ping" }
    ]
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("invalid LLM response format");
  }

  const parsed = parseJsonFromContent(content);
  if (!parsed || parsed.ok !== true) {
    throw new Error("LLM format check failed");
  }
}

async function handleConnectionTest() {
  readConfigFromForm();
  const started = performance.now();
  setTestStatus("pending", t().testPending);
  trackEvent("connection_test_started", providerContext());

  try {
    await testAsrConnectivity();
    await testLlmConnectivity();
    setTestStatus("success", t().testSuccess);
    trackEvent("connection_test_succeeded", {
      ...providerContext(),
      duration_ms: Math.round(performance.now() - started)
    });
  } catch (error) {
    setTestStatus("fail", t().testFail(error?.message || t().testFailGeneric));
    trackEvent("connection_test_failed", {
      ...providerContext(),
      duration_ms: Math.round(performance.now() - started),
      error_message: String(error?.message || t().testFailGeneric).slice(0, 240)
    });
  }
}

async function saveSettings() {
  readConfigFromForm();
  await storageSet(STORAGE_KEYS.config, state.config);
  setTestStatus("success", t().configSaved);
  trackEvent("settings_saved", providerContext());
}

function bindEvents() {
  el.settingsBtn.addEventListener("click", () => {
    const inSettings = el.screens.settings.classList.contains("active");
    switchScreen(inSettings ? "trigger" : "settings");
    trackEvent("settings_opened");
  });

  el.langBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const toLang = btn.dataset.lang;
      const fromLang = state.currentLang;
      if (toLang === fromLang) return;
      applyLanguage(toLang);
      trackEvent("language_switched", { from_language: fromLang, to_language: toLang });
    });
  });

  el.llmProvider.addEventListener("change", () => {
    updateModelOptions(el.llmProvider.value, "");
  });

  el.panelSizeSelect.addEventListener("change", () => {
    applyPanelSizeMode(el.panelSizeSelect.value, { persist: true, emit: true });
  });

  el.generateBtn.addEventListener("click", () => {
    if (el.generateBtn.disabled) {
      switchScreen("trigger");
      setNodeText(el.supportHint, t().unsupportedUrl);
      trackEvent("generate_blocked_unsupported", {
        unsupported_host: (() => {
          try {
            return state.activeTab.url ? new URL(state.activeTab.url).hostname : "unknown";
          } catch (_) {
            return "unknown";
          }
        })()
      });
      return;
    }

    readConfigFromForm();
    if (!state.config.llmApiKey) {
      switchScreen("settings");
      setTestStatus("fail", t().reasonMissingConfig);
      trackEvent("generation_failed", {
        reason_code: "missing_config",
        ...providerContext()
      });
      return;
    }

    state.generation.id = createGenerationId();
    state.generation.attempt = 1;

    trackEvent("generate_clicked", {
      generation_id: state.generation.id,
      attempt: state.generation.attempt,
      ...providerContext()
    });

    startGeneration({ retry: false }).catch(() => {});
  });

  el.retryBtn.addEventListener("click", () => {
    trackEvent("generation_retried", {
      previous_generation_id: state.generation.id,
      previous_attempt: state.generation.attempt
    });
    state.generation.id = createGenerationId();
    state.generation.attempt += 1;
    startGeneration({ retry: true }).catch(() => {});
  });

  el.downloadBtn.addEventListener("click", () => {
    downloadMarkdown().catch(() => {});
  });

  el.testConnectionBtn.addEventListener("click", () => {
    handleConnectionTest().catch(() => {});
  });

  el.saveConfigBtn.addEventListener("click", () => {
    saveSettings().catch(() => {});
  });
}

async function bootstrap() {
  if (analytics && typeof analytics.init === "function") {
    await analytics.init().catch(() => {});
  }

  const storedConfig = (await storageGet(STORAGE_KEYS.config)) || {};
  state.config = {
    ...DEFAULT_CONFIG,
    ...storedConfig
  };

  if (!MODEL_OPTIONS[state.config.llmProvider]) {
    state.config.llmProvider = DEFAULT_CONFIG.llmProvider;
  }

  updateModelOptions(state.config.llmProvider, state.config.llmModel);
  writeConfigToForm();

  const initialLang = state.config.language === "zh" ? "zh" : "en";
  applyLanguage(initialLang);
  applyPanelSizeMode(state.config.panelSizeMode || "auto", { persist: false, emit: true });

  await refreshActiveTabContext();
  switchScreen("trigger");
  bindEvents();
  notifyEmbedHeight();

  trackEvent("popup_opened", {
    initial_language: initialLang,
    ...providerContext()
  });
}

bootstrap().catch(() => {
  // no-op
});
