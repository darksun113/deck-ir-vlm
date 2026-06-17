// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import { hasRenderableText, type SemanticSlide } from "deck-ir";
import type { VlmSlideInput } from "./types";
import { slotToken } from "./token";

// 从 run 的 rStyle(`font-size: 40pt`)取真实字号(pt 取整);取不到给默认 16。
// 之前 runner/regenerate 写死 16
function fontSizePtFromRStyle(rStyle: string): number {
  const m = rStyle.match(/font-size:\s*([\d.]+)pt/);
  return m ? Math.round(parseFloat(m[1])) : 16;
}

export function buildVlmSlide(slide: SemanticSlide, slideIdx: number, png: Uint8Array): VlmSlideInput {
  return {
    slideIdx,
    png,
    elements: slide.elements
      .filter((el): el is Extract<typeof el, { kind: 'shape' }> => el.kind === 'shape' && !!el.text && hasRenderableText(el.text))
      .map((el) => {
        const firstRun = el.text!.paragraphs.flatMap((p) => p.runs).find((r) => r.text.trim().length > 0) ?? el.text!.paragraphs[0]?.runs[0];
        return {
          token: slotToken(slideIdx, el.id),
          bbox: el.bbox,
          text: el.text!.paragraphs.flatMap((p) => p.runs.map((r) => r.text)).join(''),
          fontSize: firstRun ? fontSizePtFromRStyle(firstRun.rStyle) : 16,
        };
      }),
  };
}
