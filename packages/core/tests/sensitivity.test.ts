import { describe, expect, it } from "vitest";
import { isSensitiveCategory } from "../src/sensitivity";

describe("isSensitiveCategory", () => {
  it("marks legal and health categories as sensitive", () => {
    expect(isSensitiveCategory("legal_history")).toBe(true);
    expect(isSensitiveCategory("health_history")).toBe(true);
  });

  it("marks availability as normal", () => {
    expect(isSensitiveCategory("availability")).toBe(false);
  });

  it("marks technical skills as normal", () => {
    expect(isSensitiveCategory("technical_skill")).toBe(false);
  });
});
