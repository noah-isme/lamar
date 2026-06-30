import { describe, expect, it } from "vitest";
import { classifyQuestion } from "../src/classification";

describe("classifyQuestion", () => {
  it("classifies legal questions", () => {
    expect(classifyQuestion("Have you ever dealt with the police?")).toBe("legal_history");
  });

  it("classifies health questions", () => {
    expect(classifyQuestion("Have you ever had serious illness or intensive care?")).toBe("health_history");
  });

  it("classifies availability questions", () => {
    expect(classifyQuestion("If accepted, when can you start working?")).toBe("availability");
  });

  it("classifies relocation questions", () => {
    expect(classifyQuestion("Are you willing to be assigned outside the city?")).toBe("relocation");
  });

  it("classifies skill questions", () => {
    expect(classifyQuestion("Which programming languages and frameworks do you use?")).toBe("technical_skill");
  });
});
