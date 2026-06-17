// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

// Default RenderProvider: screenshot HTML → PNG via puppeteer.
// puppeteer is an OPTIONAL peer dependency, imported lazily at call time so the
// core library has no hard dependency on it. Install puppeteer to use this.
import type { RenderProvider } from "../types";

export interface PuppeteerRendererOptions {
  /** Path to a Chromium/Chrome binary (e.g. a system install). Default: puppeteer's bundled browser. */
  executablePath?: string;
}

/** Build a RenderProvider backed by a fresh headless puppeteer browser per call. */
export function puppeteerRenderer(opts: PuppeteerRendererOptions = {}): RenderProvider {
  return async (html, size) => {
    // Lazy import: optional peer dep, only required when this provider is actually used.
    const puppeteer = (await import("puppeteer")).default;
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox"],
      executablePath: opts.executablePath,
    });
    try {
      const page = await browser.newPage();
      await page.setViewport({
        width: Math.ceil(size.w),
        height: Math.ceil(size.h),
        deviceScaleFactor: 1,
      });
      await page.setContent(
        `<!doctype html><meta charset=utf-8><body style="margin:0">${html}</body>`,
        // All media is inlined as data: URLs (no network), so "load" suffices.
        { waitUntil: "load", timeout: 20000 },
      );
      const buf = await page.screenshot({
        type: "png",
        clip: { x: 0, y: 0, width: size.w, height: size.h },
      });
      return new Uint8Array(buf);
    } finally {
      await browser.close().catch(() => {});
    }
  };
}
