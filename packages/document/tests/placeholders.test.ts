import { describe, expect, it } from "vitest";
import { detectPlaceholders, replacePlaceholders } from "../src/placeholders";

describe("placeholder helpers", () => {
  it("detects unique placeholders", () => {
    expect(detectPlaceholders("Hello {{ full_name }}. Apply for {{position}}. {{full_name}}")).toEqual([
      "full_name",
      "position"
    ]);
  });

  it("replaces placeholder values", () => {
    expect(
      replacePlaceholders("Name: {{full_name}}\nAvailability: {{availability_answer}}", {
        full_name: "Noah",
        availability_answer: "Available after administrative process."
      })
    ).toContain("Name: Noah");
  });

  it("supports checkbox text values", () => {
    expect(
      replacePlaceholders("Male {{gender_male}} Female {{gender_female}}", {
        gender_male: "☑",
        gender_female: "☐"
      })
    ).toBe("Male ☑ Female ☐");
  });
});
