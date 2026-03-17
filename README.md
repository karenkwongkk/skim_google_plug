# Skim Chrome Extension

Skim is a Chrome extension that generates AI summaries for YouTube videos with timestamped sections and Markdown export.

## Features
- One-click summary generation on YouTube watch pages
- Structured output: overview + sections + timeline points
- Clickable timestamps to seek video
- Markdown download
- User-managed API keys (ASR + LLM)
- Chinese / English UI
- Adjustable panel height (auto / compact / standard / expanded)

## Project Structure
- `extension/` - Chrome extension source code (MV3)

## Local Run
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select `extension/`

## Configuration
Open Skim settings in the side panel and set:
- ASR provider + API key (Groq Whisper or OpenAI Whisper)
- LLM provider + API key + model (OpenAI / DeepSeek / Qwen-compatible)

## Privacy
- Runtime config and results are stored locally in `chrome.storage.local`
- No built-in backend relay for summary generation
- API requests go directly to providers selected by the user

See:
- `extension/README.md`
- `PRIVACY-POLICY.md`

## Security Notes
- Do not commit your personal API keys.
- Default analytics config is disabled. If needed, set your own PostHog key in `extension/posthog-analytics.js`.

