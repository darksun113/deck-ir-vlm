// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import { describe, it, expect } from "vitest";
import { classify } from "../src/classify";
import type { VlmProvider, VlmSlideInput } from "../src/types";

// Helper: build a minimal VlmSlideInput
function makeInput(slideIdx: number, tokens: string[]): VlmSlideInput {
  return {
    slideIdx,
    png: new Uint8Array([1, 2, 3]),
    elements: tokens.map((token) => ({
      token,
      bbox: { x: 0, y: 0, w: 100, h: 50 },
      text: "示例文字",
      fontSize: 24,
    })),
  };
}

// Helper: build a stub VlmProvider returning fixed JSON text
function makeVlm(responseObj: object): VlmProvider {
  return async () => JSON.stringify(responseObj);
}

describe("classify – reconcile rules", () => {
  it("missing token → appended as decoration/non-editable", async () => {
    const inputs = [makeInput(0, ["text-a", "text-b"])];
    const vlm = makeVlm({
      slides: [
        {
          slideIdx: 0,
          slideType: "cover",
          layoutLabelZh: "封面",
          layoutDescription: "封面版式",
          isTemplate: true,
          elements: [
            { token: "text-a", category: "title", editable: true },
            // text-b is missing from VLM output
          ],
        },
      ],
    });

    const result = await classify(inputs, vlm);

    expect(result).toHaveLength(1);
    const slide = result[0];
    expect(slide.slideIdx).toBe(0);

    const tokenMap = new Map(slide.elements.map((e) => [e.token, e]));
    expect(tokenMap.has("text-a")).toBe(true);
    expect(tokenMap.has("text-b")).toBe(true);

    // text-a preserved as title
    expect(tokenMap.get("text-a")!.category).toBe("title");
    expect(tokenMap.get("text-a")!.editable).toBe(true);

    // text-b synthesized as decoration/non-editable
    expect(tokenMap.get("text-b")!.category).toBe("decoration");
    expect(tokenMap.get("text-b")!.editable).toBe(false);
  });

  it("hallucinated token dropped from output", async () => {
    const inputs = [makeInput(0, ["text-a"])];
    const vlm = makeVlm({
      slides: [
        {
          slideIdx: 0,
          slideType: "content",
          layoutLabelZh: "正文",
          layoutDescription: "正文版式",
          isTemplate: true,
          elements: [
            { token: "text-a", category: "body", editable: true },
            { token: "text-zzz", category: "decoration", editable: false }, // hallucinated
          ],
        },
      ],
    });

    const result = await classify(inputs, vlm);

    expect(result).toHaveLength(1);
    const tokens = result[0].elements.map((e) => e.token);
    expect(tokens).not.toContain("text-zzz");
    expect(tokens).toContain("text-a");
  });

  it("whole slide missing → synthesized 'other' entry", async () => {
    const inputs = [makeInput(0, ["text-a"]), makeInput(1, ["text-x", "text-y"])];
    const vlm = makeVlm({
      slides: [
        {
          slideIdx: 0,
          slideType: "cover",
          layoutLabelZh: "封面",
          layoutDescription: "封面",
          isTemplate: true,
          elements: [{ token: "text-a", category: "title", editable: true }],
        },
        // slide 1 missing entirely
      ],
    });

    const result = await classify(inputs, vlm);

    expect(result).toHaveLength(2);
    const slide1 = result[1];
    expect(slide1.slideIdx).toBe(1);
    expect(slide1.slideType).toBe("other");
    expect(slide1.layoutLabelZh).toBe("其他");
    expect(slide1.layoutDescription).toBe("");
    expect(slide1.isTemplate).toBe(true);

    const tokens = slide1.elements.map((e) => e.token);
    expect(tokens).toContain("text-x");
    expect(tokens).toContain("text-y");
    for (const el of slide1.elements) {
      expect(el.category).toBe("decoration");
      expect(el.editable).toBe(false);
    }
  });

  it("output order follows input order, not VLM return order", async () => {
    const inputs = [makeInput(0, ["text-0"]), makeInput(1, ["text-1"]), makeInput(2, ["text-2"])];

    // VLM returns slides in shuffled order: 2, 0, 1
    const vlm = makeVlm({
      slides: [
        {
          slideIdx: 2,
          slideType: "closing",
          layoutLabelZh: "结尾",
          layoutDescription: "结尾",
          isTemplate: true,
          elements: [{ token: "text-2", category: "decoration", editable: false }],
        },
        {
          slideIdx: 0,
          slideType: "cover",
          layoutLabelZh: "封面",
          layoutDescription: "封面",
          isTemplate: true,
          elements: [{ token: "text-0", category: "title", editable: true }],
        },
        {
          slideIdx: 1,
          slideType: "content",
          layoutLabelZh: "正文",
          layoutDescription: "正文",
          isTemplate: true,
          elements: [{ token: "text-1", category: "body", editable: true }],
        },
      ],
    });

    const result = await classify(inputs, vlm);

    expect(result).toHaveLength(3);
    // Output must be in input order (0, 1, 2) not VLM order (2, 0, 1)
    expect(result[0].slideIdx).toBe(inputs[0].slideIdx);
    expect(result[1].slideIdx).toBe(inputs[1].slideIdx);
    expect(result[2].slideIdx).toBe(inputs[2].slideIdx);
  });

  it("error path: non-JSON VLM response throws /non-JSON/", async () => {
    const inputs = [makeInput(0, ["text-a"])];
    const vlm: VlmProvider = async () => "not json at all";

    await expect(classify(inputs, vlm)).rejects.toThrow(/non-JSON/);
  });

  it("error path: valid JSON missing slides[] throws /missing slides/", async () => {
    const inputs = [makeInput(0, ["text-a"])];
    const vlm: VlmProvider = async () => JSON.stringify({ foo: 1 });

    await expect(classify(inputs, vlm)).rejects.toThrow(/missing slides/);
  });
});
