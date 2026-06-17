// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

// Default VlmProvider: OpenAI/Gemini-compatible /chat/completions vision endpoint.
// Works with any provider exposing the OpenAI chat-completions shape (OpenAI,
// Gemini's OpenAI-compatible endpoint, and most relays). Uses global fetch.
import type { VlmProvider } from "../types";

export interface OpenAiVlmConfig {
  /** Base URL of the OpenAI-compatible API (without trailing /chat/completions). */
  baseURL: string;
  /** Bearer API key. */
  apiKey: string;
  /** Default model id (overridable per call via the provider's `model` option). */
  model: string;
}

/** Build a VlmProvider that POSTs images + prompt to an OpenAI-compatible chat endpoint. */
export function openaiVlm(cfg: OpenAiVlmConfig): VlmProvider {
  return async ({ images, text }, opts) => {
    const content: Array<Record<string, unknown>> = images.map((img) => ({
      type: "image_url",
      image_url: { url: `data:image/png;base64,${Buffer.from(img).toString("base64")}` },
    }));
    content.push({ type: "text", text });

    const res = await fetch(`${cfg.baseURL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model ?? cfg.model,
        messages: [{ role: "user", content }],
        response_format: opts.schema
          ? { type: "json_schema", json_schema: { name: "classification", schema: opts.schema, strict: false } }
          : { type: "json_object" },
        temperature: 0.2,
      }),
    });
    if (!res.ok) {
      throw new Error(`vlm-openai: ${res.status} ${await res.text().catch(() => "")}`);
    }
    const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return j.choices?.[0]?.message?.content ?? "";
  };
}
