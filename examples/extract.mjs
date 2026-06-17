// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

// 用法 / Usage:
//   OPENAI_BASE_URL=... OPENAI_API_KEY=... MODEL=... node examples/extract.mjs <input.pptx> [out.json]
//
// OPENAI_BASE_URL / OPENAI_API_KEY: an OpenAI/Gemini-compatible vision chat endpoint.
// MODEL: a multimodal model id (default: gpt-4o). Requires puppeteer installed.
import { pptxToTemplate } from "../dist/index.js";
import { puppeteerRenderer } from "../dist/render-puppeteer.js";
import { openaiVlm } from "../dist/vlm-openai.js";
import { readFileSync, writeFileSync } from "node:fs";

const [, , inPath, outPath = "template.json"] = process.argv;
if (!inPath) {
  console.error("Usage: node examples/extract.mjs <input.pptx> [out.json]");
  process.exit(1);
}

const baseURL = process.env.OPENAI_BASE_URL;
const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.MODEL ?? "gpt-4o";
if (!baseURL || !apiKey) {
  console.error(
    "Set OPENAI_BASE_URL and OPENAI_API_KEY (an OpenAI/Gemini-compatible vision endpoint), optionally MODEL.",
  );
  process.exit(1);
}

const template = await pptxToTemplate(new Uint8Array(readFileSync(inPath)), {
  render: puppeteerRenderer(),
  vlm: openaiVlm({ baseURL, apiKey, model }),
  model,
});

writeFileSync(outPath, JSON.stringify(template, null, 2));
console.log(
  `✓ ${template.metadata.totalSlideCount} slides → ${template.slideTypeLibrary.length} layout templates → ${outPath}`,
);
for (const t of template.slideTypeLibrary) {
  console.log(`  - ${t.type}  (×${t.usageCount})  ${t.label}`);
}
