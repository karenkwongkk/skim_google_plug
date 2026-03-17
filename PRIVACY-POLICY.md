# Skim Privacy Policy

Last updated: 2026-03-17

Skim is a Chrome extension that summarizes YouTube videos. This policy explains what data is processed and why.

## What Skim stores locally
- User configuration in `chrome.storage.local`:
  - ASR provider
  - LLM provider/model
  - User-entered API keys
  - Preferred language
  - Panel size mode
- Latest generated summary (for local UX continuity)
- Local debug metadata (for parser diagnostics)

These items are stored locally in the browser profile and are not sent to Skim-owned servers.

## What Skim sends to third-party APIs
- To user-selected ASR provider (OpenAI Whisper or Groq Whisper):
  - Audio segments (only when subtitle extraction is unavailable and ASR fallback is used)
- To user-selected LLM provider (OpenAI / DeepSeek / Qwen-compatible endpoint):
  - Video transcript text (subtitle or ASR transcript)
  - Prompt instructions required for summary generation

These requests are sent directly from the extension to the provider chosen and configured by the user.

## Analytics
Skim uses PostHog for product analytics to understand feature usage.

Collected analytics fields include:
- Event names (for example: popup opened, generate clicked, generation succeeded/failed)
- Non-sensitive context (language, provider name, model name, site host, platform, success/failure status, timing)

Skim does **not** intentionally include:
- API keys
- Passwords
- Full transcript text in analytics
- Full page URL in analytics

## Data sharing
- Skim does not run its own backend for summary generation.
- Data is shared only with the third-party APIs that the user configures in the extension.

## Security note
Because this is a client-side browser extension, local files and packaged code can be inspected by advanced users.

## Contact
For privacy questions, contact: `YOUR_CONTACT_EMAIL`

