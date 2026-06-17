// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

// 按 layoutLabelZh(trim 后)把 N 页聚成 M 组,每组一个 SlideType 的元信息。
// isTemplate=false 的页(字体说明/版权页)跳过。
// Grouping is by trimmed label only; merging synonymous labels is future work.
import type { PerSlideClassification } from "./types";

export interface LabelGroup {
  type: string;                    // layout-<序号>-<labelZh>
  label: string;                   // labelZh(trim 后)
  usageCount: number;              // 组内页数
  description: string;             // 组内第一页的 layoutDescription
  representativeSlideIdx: number;  // 组内第一页 slideIdx(代表页,出 htmlSkeleton)
}

export function clusterByLabelZh(classifications: PerSlideClassification[]): LabelGroup[] {
  const order: string[] = [];
  const byLabel = new Map<string, PerSlideClassification[]>();
  for (const c of classifications) {
    if (!c.isTemplate) continue;
    const label = c.layoutLabelZh.trim();
    if (!byLabel.has(label)) { byLabel.set(label, []); order.push(label); }
    byLabel.get(label)!.push(c);
  }
  return order.map((label, i) => {
    const group = byLabel.get(label)!;
    return {
      type: `layout-${i + 1}-${label}`,
      label,
      usageCount: group.length,
      description: group[0].layoutDescription,
      representativeSlideIdx: group[0].slideIdx,
    };
  });
}
