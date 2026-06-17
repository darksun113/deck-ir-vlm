// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import { describe, it, expect } from "vitest";
import { emitEditableSlide } from "../src/emit-editable";
import type { ResolveMedia, SemanticSlide, SemanticElement } from "deck-ir";
import type { PerSlideClassification } from "../src/types";

const resolveMedia: ResolveMedia = () => "";

// Minimal text shape factory (narrowed to the shape variant so `.text` is accessible).
type ShapeElement = Extract<SemanticElement, { kind: "shape" }>;
function makeTextShape(id: string, text: string): ShapeElement {
  return {
    kind: "shape",
    id,
    sourceLayer: "slide",
    bbox: { x: 10, y: 20, w: 300, h: 80 },
    transform: "",
    fill: null,
    outline: null,
    geometry: { type: "div" },
    text: {
      bodyStyle: "",
      paragraphs: [
        { pStyle: "", runs: [{ text, rStyle: "font-size: 40pt" }] },
      ],
    },
  } as ShapeElement;
}

// Minimal SemanticSlide factory
function makeSlide(elements: SemanticElement[]): SemanticSlide {
  return {
    id: "slide1",
    layoutId: "l1",
    masterId: "m1",
    themeId: "t1",
    background: { css: "background:#fff;" },
    elements,
    warnings: [],
  } as SemanticSlide;
}

// Minimal classification factory
function makeClassification(
  elements: Array<{ token: string; category: string; editable: boolean }>,
): PerSlideClassification {
  return {
    slideIdx: 0,
    slideType: "cover",
    layoutLabelZh: "封面",
    layoutDescription: "封面版式",
    isTemplate: true,
    elements: elements as PerSlideClassification["elements"],
  };
}

const slideSize = { w: 1280, h: 720 };

describe("emitEditableSlide", () => {
  it("body-classified text shape → slot div with {{token}}, data-cat=body, data-editable=true; text in textCatalog", () => {
    const el = makeTextShape("sp1", "标题文字");
    const slide = makeSlide([el]);
    const classification = makeClassification([
      { token: "text-0-sp1", category: "body", editable: true },
    ]);

    const { html, textCatalog } = emitEditableSlide(
      slide,
      slideSize,
      "cover",
      classification,
      resolveMedia,
    );

    // Section class contains slideType
    expect(html).toContain("slide--cover");

    // Editable slot present
    expect(html).toContain("{{text-0-sp1}}");
    expect(html).toContain('data-cat="body"');
    expect(html).toContain('data-editable="true"');

    // text body stored in catalog
    expect(textCatalog["text-0-sp1"]).toBeDefined();
    expect(textCatalog["text-0-sp1"]).toEqual(el.text);
  });

  it("footer-classified text shape → no slot, no data-editable, actual text rendered, not in catalog", () => {
    const el = makeTextShape("sp2", "页脚文字");
    const slide = makeSlide([el]);
    const classification = makeClassification([
      { token: "text-0-sp2", category: "footer", editable: false },
    ]);

    const { html, textCatalog } = emitEditableSlide(
      slide,
      slideSize,
      "content",
      classification,
      resolveMedia,
    );

    // No editable slot for footer
    expect(html).not.toContain("{{text-0-sp2}}");
    expect(html).not.toContain('data-editable="true"');

    // Actual text should be rendered (escaped)
    expect(html).toContain("页脚文字");

    // Not in textCatalog
    expect(textCatalog["text-0-sp2"]).toBeUndefined();
  });

  it("text shape with token absent from classification → rendered as faithful text, not in catalog", () => {
    const el = makeTextShape("sp3", "装饰文字");
    const slide = makeSlide([el]);
    // classification has NO entry for text-0-sp3
    const classification = makeClassification([]);

    const { html, textCatalog } = emitEditableSlide(
      slide,
      slideSize,
      "section",
      classification,
      resolveMedia,
    );

    // No slot
    expect(html).not.toContain("{{text-0-sp3}}");
    expect(html).not.toContain('data-editable="true"');

    // Faithful text rendered
    expect(html).toContain("装饰文字");

    // Not in textCatalog
    expect(textCatalog["text-0-sp3"]).toBeUndefined();
  });
});
