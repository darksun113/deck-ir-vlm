# Changelog

All notable changes to `deck-ir-vlm` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 0.1.0 — 2026-06-17

Initial public release.

### Added

- **`pptxToTemplate(buffer, { render, vlm, model })` API** — turns a `.pptx` into an `EditableTemplate` (`{ slideTypeLibrary, textCatalog, metadata }`): a library of editable HTML layout templates clustered from the deck's slides.
- **Pluggable providers.** `RenderProvider` (HTML→PNG) and `VlmProvider` (multimodal LLM) are injected interfaces — no hard dependency on a browser or any LLM SDK.
- **Optional default providers**, shipped as separate entry points so their deps stay optional:
  - `deck-ir-vlm/render-puppeteer` → `puppeteerRenderer()` (optional `puppeteer` peer dep).
  - `deck-ir-vlm/vlm-openai` → `openaiVlm({ baseURL, apiKey, model })` (any OpenAI/Gemini-compatible vision endpoint; global `fetch`).
- **Pipeline stages** exported individually: `buildVlmSlide`, `classify` (prompt + JSON schema + fault-tolerant reconcile), `clusterByLabelZh`, `emitEditableSlide` (editable text → `{{token}}` slots, reusing `deck-ir`'s exact styling).
- **Built on [`deck-ir`](https://github.com/darksun113/deck-ir)** via its `parsePptxToSemantic` export (SemanticSlide[] + resolveMedia), reusing the deterministic rendering core.
- **Tests:** classify reconcile, clustering, and editable emit covered with stub providers (no browser / API key needed).
- **CLI example** (`examples/extract.mjs`).
