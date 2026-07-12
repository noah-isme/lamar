import { expect, test } from "@playwright/test";
import { basename } from "node:path";
import { docxMime, extractDocxBufferText, readDocxFixture } from "./support/docx";
import { buildFullManifestMappings, type SmartCandidate } from "./support/form-fill-mappings";
import { formFillTargets, skippedFormTargets } from "./support/form-manifest";
import { localFixturePaths, missingLocalFixtureNames } from "./support/local-fixtures";
import { seedE2eAnswerBank, seedE2eProfile } from "./support/seed";

type ExtractedCvFacts = {
  personal: Record<string, string>;
  education: unknown[];
  experiences: unknown[];
  projects: unknown[];
  skills: unknown[];
};

const missingFixtures = missingLocalFixtureNames();

test.skip(
  missingFixtures.length > 0,
  `Local DOCX fixture(s) missing: ${missingFixtures.join(", ")}. Keep fixtures local at repo root to run this e2e.`
);

function allIndexes(items: unknown[]) {
  return items.map((_, index) => index);
}

function selectedFacts(facts: ExtractedCvFacts) {
  return {
    personal: {
      fullName: Boolean(facts.personal.fullName),
      headline: Boolean(facts.personal.headline),
      email: Boolean(facts.personal.email),
      phone: Boolean(facts.personal.phone),
      address: Boolean(facts.personal.address)
    },
    education: allIndexes(facts.education),
    experiences: allIndexes(facts.experiences),
    projects: allIndexes(facts.projects),
    skills: allIndexes(facts.skills)
  };
}

function normalizedDocxText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

test("fills the local applicant DOCX from local CV DOCX plus reviewed seed data", async ({ request }) => {
  await seedE2eProfile(request);
  await seedE2eAnswerBank(request);

  const cvBuffer = await readDocxFixture(localFixturePaths.cvDocx);
  const importCvResponse = await request.post("/api/cv", {
    multipart: {
      file: {
        name: basename(localFixturePaths.cvDocx),
        mimeType: docxMime,
        buffer: cvBuffer
      }
    }
  });
  expect(importCvResponse.status()).toBe(201);
  const cvDocument = await importCvResponse.json();

  const extractCvResponse = await request.post("/api/cv/extract", {
    data: {
      cvDocumentId: cvDocument.id
    }
  });
  expect(extractCvResponse.status()).toBe(200);
  const extractedCv = await extractCvResponse.json();
  const facts = extractedCv.facts as ExtractedCvFacts;
  expect(facts.personal.fullName).toBe("MOHAMMAD NOOR WAHID");
  expect(facts.personal.email).toBe("noorwahid717@gmail.com");

  const mergeCvResponse = await request.post("/api/cv/merge", {
    data: {
      facts,
      selected: selectedFacts(facts)
    }
  });
  expect(mergeCvResponse.status()).toBe(200);

  const formBuffer = await readDocxFixture(localFixturePaths.formDocx);
  const detectResponse = await request.post("/api/templates/smart-detect", {
    multipart: {
      file: {
        name: basename(localFixturePaths.formDocx),
        mimeType: docxMime,
        buffer: formBuffer
      }
    }
  });
  expect(detectResponse.status()).toBe(200);
  const detected = await detectResponse.json();
  const candidates = detected.candidates as SmartCandidate[];
  expect(candidates.length).toBeGreaterThan(50);

  const { selectedTargets, approvedDetectedIds, mappings, approvedMappings } = buildFullManifestMappings(candidates);

  expect(selectedTargets).toHaveLength(formFillTargets.length);
  expect(approvedMappings).toHaveLength(formFillTargets.length);
  expect(skippedFormTargets).toContainEqual({
    name: "pas photo 3x4",
    skipReason: "skip_non_text"
  });
  expect(selectedTargets.some(({ candidate }) => candidate?.isSensitive)).toBe(true);
  expect(candidates.some((candidate) => candidate.confidence === "low" && !approvedDetectedIds.has(candidate.id))).toBe(true);

  const fillResponse = await request.post("/api/templates/smart-fill", {
    multipart: {
      templateId: detected.templateId,
      mappings: JSON.stringify(mappings)
    }
  });
  expect(fillResponse.status()).toBe(200);
  expect(fillResponse.headers()["x-lamar-filled-count"]).toBe(String(formFillTargets.length));

  const filledDocx = await fillResponse.body();
  const filledText = await extractDocxBufferText(filledDocx);
  const normalizedFilledText = normalizedDocxText(filledText);
  for (const { target } of selectedTargets) {
    expect(normalizedFilledText, `Filled DOCX should contain ${target.name} from ${target.source}`).toContain(normalizedDocxText(target.expectedText));
  }

  for (const { target } of selectedTargets.filter((item) => item.target.expectedText.includes("☑"))) {
    expect(normalizedFilledText, `Filled DOCX should contain checked value for ${target.name}`).toContain(normalizedDocxText(target.expectedText));
  }

  expect(filledText).toContain("FORMULIR DATA PELAMAR");
  expect(filledText).toContain("MOHAMMAD NOOR WAHID");
  expect(filledText).toContain("Buroq Sakti");
});
