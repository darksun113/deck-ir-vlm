// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

/**
 * The editable-slot token for a text shape. Single source of truth shared by
 * build-vlm-slide (the VLM input) and emit-editable (the skeleton) so the two
 * can never drift apart.
 *
 * Namespaced by `slideIdx` because a shape's OOXML `cNvPr/@id` is only unique
 * within its own slide — without the slide prefix, two representative slides
 * that both contain e.g. a shape `id="2"` would emit the same `{{text-2}}`
 * token and collide when their text is merged into one `textCatalog`.
 */
export function slotToken(slideIdx: number, id: string): string {
  return `text-${slideIdx}-${id}`;
}
