// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

import { describe, it, expect } from "vitest";
import { slotToken } from "../src/token";

describe("slotToken", () => {
  it("formats as text-<slideIdx>-<id>", () => {
    expect(slotToken(3, "42")).toBe("text-3-42");
  });

  it("namespaces by slide so identical shape ids on different slides do NOT collide", () => {
    // OOXML cNvPr/@id restarts per slide, so id='2' is common across slides.
    expect(slotToken(0, "2")).not.toBe(slotToken(1, "2"));
  });
});
