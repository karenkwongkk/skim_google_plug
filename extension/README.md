# Skim Chrome Extension (MV3)

## Load in Chrome
1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this folder:
   `/Users/kuangjinger/Documents/codex/skim-public-new/extension`

## Quick test checklist
1. Open a YouTube video page.
2. Wait for the Skim side panel to appear in the right column automatically.
   - YouTube: rendered in the `#secondary` sidebar area (not toolbar popup).
3. In Settings, fill and save the LLM key (ASR key is only needed for ASR fallback tests).
4. Click **Test Connection**.
5. Return to trigger page and click **Generate Summary**.
6. In result page:
   - click timestamps (seek current video)
   - click **Download Markdown**

## Notes
- PostHog key is configured in `posthog-analytics.js` (`HARD_CODED_CONFIG`).
- For open-source/public use, keep `enabled: false` and replace `apiKey` with your own project key.
- Telemetry is sent to `https://app.posthog.com/capture/`.
- No API keys are uploaded in analytics payload.
- The trigger page has no URL input. It always summarizes the current video page URL.
- Current public build supports YouTube. Bilibili is marked as coming soon.
- Panel height can be adjusted by the user from the header size dropdown.
- Progress page no longer shows staged stream hint lines.
- If captions are unavailable, Skim automatically runs ASR fallback once (no extra click required).
- System prompts are loaded from `extension/summarizer_json_zh.md` and `extension/summarizer_json_en.md`.
- Downloaded markdown file name uses the current video title.
