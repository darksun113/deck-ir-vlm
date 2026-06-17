// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import { describe, it, expect } from "vitest";
import { clusterByLabelZh } from "../src/cluster";
import type { PerSlideClassification } from "../src/types";

// Helper: build a minimal PerSlideClassification
function makeClassification(
  slideIdx: number,
  layoutLabelZh: string,
  layoutDescription: string,
  isTemplate: boolean,
): PerSlideClassification {
  return {
    slideIdx,
    slideType: "content",
    layoutLabelZh,
    layoutDescription,
    isTemplate,
    elements: [],
  };
}

describe("clusterByLabelZh", () => {
  it("two slides with same label (with whitespace variants) → one group, usageCount 2", () => {
    const classifications: PerSlideClassification[] = [
      makeClassification(0, "封面", "第一封面", true),
      makeClassification(1, " 封面 ", "第二封面", true), // leading/trailing whitespace
    ];

    const groups = clusterByLabelZh(classifications);

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("封面");
    expect(groups[0].usageCount).toBe(2);
    // type uses 1-based index
    expect(groups[0].type).toBe("layout-1-封面");
    // description from first slide
    expect(groups[0].description).toBe("第一封面");
    // representativeSlideIdx from first slide
    expect(groups[0].representativeSlideIdx).toBe(0);
  });

  it("isTemplate=false slides excluded from grouping", () => {
    const classifications: PerSlideClassification[] = [
      makeClassification(0, "封面", "封面描述", true),
      makeClassification(1, "字体说明", "字体页", false), // not a template
      makeClassification(2, "封面", "又一封面", true),
    ];

    const groups = clusterByLabelZh(classifications);

    // Only the two "封面" template slides should be grouped
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("封面");
    expect(groups[0].usageCount).toBe(2);
    // "字体说明" must not appear
    expect(groups.map((g) => g.label)).not.toContain("字体说明");
  });

  it("two distinct labels preserve first-seen order → layout-1-... and layout-2-...", () => {
    const classifications: PerSlideClassification[] = [
      makeClassification(0, "封面", "封面描述", true),
      makeClassification(1, "正文", "正文描述", true),
      makeClassification(2, "正文", "正文描述2", true),
    ];

    const groups = clusterByLabelZh(classifications);

    expect(groups).toHaveLength(2);
    // First-seen order preserved
    expect(groups[0].type).toBe("layout-1-封面");
    expect(groups[0].label).toBe("封面");
    expect(groups[0].usageCount).toBe(1);
    expect(groups[0].representativeSlideIdx).toBe(0);

    expect(groups[1].type).toBe("layout-2-正文");
    expect(groups[1].label).toBe("正文");
    expect(groups[1].usageCount).toBe(2);
    expect(groups[1].representativeSlideIdx).toBe(1);
  });
});
