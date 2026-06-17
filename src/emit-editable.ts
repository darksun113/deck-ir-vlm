// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import {
  emitElementHtml,
  textShapeStyle,
  hasRenderableText,
  type ResolveMedia,
  type SemanticSlide,
  type SemanticTextBody,
  type SemanticElement,
} from "deck-ir";
import type { CategoryV, PerSlideClassification } from "./types";
import { slotToken } from "./token";

const CATEGORY_TAG: Record<CategoryV, { editable: boolean; cat: string }> = {
  title:      { editable: true,  cat: 'title' },
  subtitle:   { editable: true,  cat: 'subtitle' },
  body:       { editable: true,  cat: 'body' },
  footer:     { editable: false, cat: 'footer' },
  pageNumber: { editable: false, cat: 'pageNumber' },
  logo:       { editable: false, cat: 'fixedBrand' },
  fixedBrand: { editable: false, cat: 'fixedBrand' },
  image:      { editable: false, cat: 'decoration' }, // text shape shouldn't be 'image'; fall back to decoration
  decoration: { editable: false, cat: 'decoration' },
};

export interface EditableSlideResult {
  html: string;                                  // the <section>…</section> skeleton
  textCatalog: Record<string, SemanticTextBody>; // token → original text body, for editable slots only
}

/**
 * One slide + its classification → editable HTML skeleton.
 * Editable text shapes (title/subtitle/body) → `{{token}}` slot div (data-cat/data-editable=true),
 * keeping deck-ir's exact textShapeStyle. All other elements → deck-ir emitElementHtml (faithful render).
 */
export function emitEditableSlide(
  slide: SemanticSlide,
  slideSize: { w: number; h: number },
  slideType: string,
  classification: PerSlideClassification,
  resolveMedia: ResolveMedia,
): EditableSlideResult {
  const catByToken = new Map(classification.elements.map((e) => [e.token, e]));
  const textCatalog: Record<string, SemanticTextBody> = {};
  const inner = slide.elements.map((el) => {
    if (el.kind === 'shape' && el.text && hasRenderableText(el.text)) {
      const token = slotToken(classification.slideIdx, el.id); // shared rule — matches build-vlm-slide
      const cls = catByToken.get(token);
      const map = cls ? CATEGORY_TAG[cls.category] : undefined;
      if (map && map.editable) {
        textCatalog[token] = el.text;
        return `<div data-id="${el.id}" data-token="${token}" data-source="${el.sourceLayer}" data-cat="${map.cat}" data-editable="true" style="${textShapeStyle(el)}">{{${token}}}</div>`;
      }
    }
    return emitElementHtml(el, resolveMedia);          // non-editable text / lines / images / decoration
  }).join('\n  ');
  const html = `<section class="slide slide--${slideType}" style="position:relative; width:${slideSize.w}px; height:${slideSize.h}px; ${slide.background.css}">\n  ${inner}\n</section>`;
  return { html, textCatalog };
}
