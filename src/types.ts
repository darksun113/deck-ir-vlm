// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import type { SemanticTextBody } from "deck-ir";

export interface RenderProvider {
  (html: string, size: { w: number; h: number }): Promise<Uint8Array>;
}
export interface VlmProvider {
  /** Multimodal call: images + prompt (+ optional JSON schema) → raw JSON text. */
  (input: { images: Uint8Array[]; text: string }, opts: { schema?: object; model?: string }): Promise<string>;
}
export type SlideTypeV =
  | "cover" | "section" | "content" | "stats" | "split"
  | "image-split" | "image-hero" | "closing" | "fontRef" | "other";
export type CategoryV =
  | "title" | "subtitle" | "body" | "image" | "logo"
  | "footer" | "pageNumber" | "decoration" | "fixedBrand";
export interface PerSlideClassification {
  slideIdx: number;
  slideType: SlideTypeV;
  layoutLabelZh: string;
  layoutDescription: string;
  isTemplate: boolean;
  elements: Array<{ token: string; category: CategoryV; editable: boolean }>;
}
export interface VlmSlideInput {
  slideIdx: number;
  png: Uint8Array;
  elements: Array<{ token: string; bbox: { x: number; y: number; w: number; h: number }; text: string; fontSize: number }>;
}
export interface SlideType {
  type: string;
  label: string;
  htmlSkeleton: string;
  description: string;
  usageCount: number;
  sourceSlideIndex?: number;
}
export interface EditableTemplate {
  slideTypeLibrary: SlideType[];
  /** token (`text-<slideIdx>-<id>`) → the original text body of that editable slot. */
  textCatalog: Record<string, SemanticTextBody>;
  metadata: { totalSlideCount: number; selectedSlideCount: number; parserVersion: "deck-ir-vlm/0.1" };
}
