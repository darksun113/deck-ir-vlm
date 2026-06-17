// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

// Public entry point: pptxToTemplate(buffer, { render, vlm }) → EditableTemplate.
// Pipeline: deck-ir parse (semantic + resolveMedia) → per-slide HTML → PNG (RenderProvider)
// → VLM classify (VlmProvider) → cluster by labelZh → editable skeleton per representative slide.
import { parsePptxToSemantic, emitSlideHtml } from "deck-ir";
import type { SemanticTextBody } from "deck-ir";
import { buildVlmSlide } from "./build-vlm-slide";
import { classify } from "./classify";
import { clusterByLabelZh } from "./cluster";
import { emitEditableSlide } from "./emit-editable";
import type { RenderProvider, VlmProvider, EditableTemplate, SlideType } from "./types";

export const DECK_IR_VLM_VERSION = "0.1.0";

export interface PptxToTemplateOptions {
  /** Screenshot a slide's HTML → PNG bytes (e.g. puppeteerRenderer from "deck-ir-vlm/render-puppeteer"). */
  render: RenderProvider;
  /** Multimodal LLM call (e.g. openaiVlm from "deck-ir-vlm/vlm-openai"). */
  vlm: VlmProvider;
  /** Optional model override forwarded to the VlmProvider. */
  model?: string;
}

/**
 * Parse a .pptx and classify+cluster its slides into a library of editable HTML
 * layout templates. Rendering (screenshots) and the VLM are injected as providers,
 * so the core has no hard dependency on puppeteer or any specific LLM SDK.
 */
export async function pptxToTemplate(
  buffer: Uint8Array | ArrayBuffer,
  { render, vlm, model }: PptxToTemplateOptions,
): Promise<EditableTemplate> {
  // 1. deck-ir parse → semantic slides + media resolver (default data: URLs for screenshots).
  const { slideSize, slides, resolveMedia } = await parsePptxToSemantic(buffer);

  // 2. each slide → faithful HTML (deck-ir) → PNG (RenderProvider).
  const pngs = await Promise.all(
    slides.map((slide) => render(emitSlideHtml(slide, slideSize, resolveMedia), slideSize)),
  );

  // 3. build per-slide VLM input → classify (VlmProvider) → reconciled per-token categories.
  const vlmSlides = slides.map((slide, i) => buildVlmSlide(slide, i, pngs[i]));
  const classifications = await classify(vlmSlides, vlm, model);

  // 4. cluster by Chinese layout label → representative slide per group.
  const groups = clusterByLabelZh(classifications);

  // 5. each group's representative slide → editable skeleton + slot text; merge textCatalog.
  const textCatalog: Record<string, SemanticTextBody> = {};
  const slideTypeLibrary: SlideType[] = groups.map((g) => {
    const slide = slides[g.representativeSlideIdx];
    const cls = classifications.find((c) => c.slideIdx === g.representativeSlideIdx)!;
    const { html, textCatalog: slotText } = emitEditableSlide(
      slide,
      slideSize,
      g.type,
      cls,
      resolveMedia,
    );
    Object.assign(textCatalog, slotText);
    return {
      type: g.type,
      label: g.label,
      htmlSkeleton: html,
      description: g.description,
      usageCount: g.usageCount,
      sourceSlideIndex: g.representativeSlideIdx,
    };
  });

  // 6. assemble.
  return {
    slideTypeLibrary,
    textCatalog,
    metadata: {
      totalSlideCount: slides.length,
      selectedSlideCount: slideTypeLibrary.length,
      parserVersion: "deck-ir-vlm/0.1",
    },
  };
}

// Building blocks (re-exported for advanced/custom pipelines).
export { buildVlmSlide } from "./build-vlm-slide";
export { classify } from "./classify";
export { clusterByLabelZh, type LabelGroup } from "./cluster";
export { emitEditableSlide, type EditableSlideResult } from "./emit-editable";
export type {
  RenderProvider,
  VlmProvider,
  EditableTemplate,
  SlideType,
  PerSlideClassification,
  VlmSlideInput,
  SlideTypeV,
  CategoryV,
} from "./types";
