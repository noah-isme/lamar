import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { docxMime, extractDocxBufferText } from "./support/docx";
import { loadRootEnvFile, hasGeminiApiKey, selectedE2eAiProvider } from "./support/env";
import { buildFullManifestMappings, type SmartCandidate } from "./support/form-fill-mappings";
import { formFillTargets, skippedFormTargets } from "./support/form-manifest";
import { localFixturePaths, missingLocalFixtureNames } from "./support/local-fixtures";
import { seedE2eAnswerBank, seedE2eProfile } from "./support/seed";
import { captureStep } from "./support/visual";

loadRootEnvFile();

const missingFixtures = missingLocalFixtureNames();
const shouldRunGeminiVisual = selectedE2eAiProvider() === "gemini";

test.skip(!shouldRunGeminiVisual, 'Set LAMAR_E2E_AI_PROVIDER="gemini" or run pnpm e2e:visual to run the Gemini visual flow.');
test.skip(!hasGeminiApiKey(), "GEMINI_API_KEY is not configured. The Gemini visual E2E is skipped without exposing secrets.");
test.skip(
  missingFixtures.length > 0,
  `Local DOCX fixture(s) missing: ${missingFixtures.join(", ")}. Keep fixtures local at repo root to run this e2e.`
);

test("proves the applicant form can be filled through the browser with Gemini live", async ({ page, request }, testInfo) => {
  test.setTimeout(300_000);

  await seedE2eProfile(request);
  await seedE2eAnswerBank(request);

  await page.goto("/settings");
  await expect(page.getByText("AI provider")).toBeVisible();
  await expect(page.getByText("gemini", { exact: true })).toBeVisible();
  await expect(page.getByText("configured")).toBeVisible();
  await captureStep(testInfo, page, "00-settings-gemini-provider");

  await page.goto("/cv");
  await page.locator('input[type="file"]').setInputFiles(localFixturePaths.cvDocx);
  await Promise.all([
    page.waitForResponse((response) => response.url().includes("/api/cv") && response.request().method() === "POST"),
    page.getByRole("button", { name: "Import" }).click()
  ]);
  await expect(page.getByText("CV text extracted and saved.")).toBeVisible();
  await expect(page.getByText(basename(localFixturePaths.cvDocx)).first()).toBeVisible();
  await captureStep(testInfo, page, "01-cv-imported");

  const [extractResponse] = await Promise.all([
    page.waitForResponse((response) => response.url().includes("/api/cv/extract") && response.request().method() === "POST", {
      timeout: 180_000
    }),
    page.getByRole("button", { name: "Extract facts" }).click()
  ]);
  expect(extractResponse.ok(), await extractResponse.text()).toBe(true);
  const extractedPayload = await extractResponse.json();
  const facts = extractedPayload.facts as {
    personal: Record<string, string>;
    skills: unknown[];
    experiences: unknown[];
  };
  expect(facts.personal.fullName.toLowerCase()).toContain("wahid");
  expect(facts.personal.email).toBe("noorwahid717@gmail.com");
  expect(facts.personal.phone.trim().length).toBeGreaterThan(0);
  expect(facts.skills.length).toBeGreaterThan(0);
  expect(facts.experiences.length).toBeGreaterThan(0);

  await expect(page.getByRole("heading", { name: "Review Extracted Facts" })).toBeVisible();
  await captureStep(testInfo, page, "02-cv-facts-review");

  await Promise.all([
    page.waitForResponse((response) => response.url().includes("/api/cv/merge") && response.request().method() === "POST"),
    page.getByRole("button", { name: "Merge reviewed facts" }).click()
  ]);
  await expect(page.getByText(/Profile updated:/)).toBeVisible();
  await captureStep(testInfo, page, "03-cv-merged");

  await page.goto("/templates");
  const smartSection = page.locator("section").filter({ hasText: "Smart Field Detection Mode" }).first();
  await smartSection.locator('input[type="file"]').setInputFiles(localFixturePaths.formDocx);
  const [detectResponse] = await Promise.all([
    page.waitForResponse((response) => response.url().includes("/api/templates/smart-detect") && response.request().method() === "POST", {
      timeout: 120_000
    }),
    smartSection.getByRole("button", { name: "Analyze" }).click()
  ]);
  expect(detectResponse.ok(), await detectResponse.text()).toBe(true);
  const detected = await detectResponse.json();
  const candidates = detected.candidates as SmartCandidate[];
  expect(detected.templateId).toEqual(expect.any(String));
  expect(candidates.length).toBeGreaterThan(50);

  await expect(page.getByText("Smart fields detected and saved as a template session.")).toBeVisible();
  await expect(smartSection.getByRole("table")).toBeVisible();
  await captureStep(testInfo, page, "04-template-smart-detected");

  const { selectedTargets, approvedDetectedIds, mappings, approvedMappings } = buildFullManifestMappings(candidates);
  expect(selectedTargets).toHaveLength(formFillTargets.length);
  expect(approvedMappings).toHaveLength(formFillTargets.length);
  expect(skippedFormTargets).toContainEqual({
    name: "pas photo 3x4",
    skipReason: "skip_non_text"
  });
  expect(candidates.some((candidate) => candidate.confidence === "low" && !approvedDetectedIds.has(candidate.id))).toBe(true);

  const uiApprovedCount = await approveVisibleMappings(smartSection);
  expect(uiApprovedCount).toBeGreaterThan(0);
  await captureStep(testInfo, page, "05-template-approved-review");

  let filledDocx: Buffer | null = null;
  let filledCountHeader = "";
  await page.route("**/api/templates/smart-fill", async (route) => {
    const fillResponse = await request.post("/api/templates/smart-fill", {
      multipart: {
        templateId: detected.templateId as string,
        mappings: JSON.stringify(mappings)
      }
    });
    filledDocx = await fillResponse.body();
    filledCountHeader = fillResponse.headers()["x-lamar-filled-count"] ?? "";

    await route.fulfill({
      status: fillResponse.status(),
      headers: fillResponse.headers(),
      body: filledDocx
    });
  });

  page.on("dialog", (dialog) => dialog.accept());
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    smartSection.getByRole("button", { name: /^Fill \d+$/ }).click()
  ]);
  await expect(page.getByText(`Filled DOCX generated with ${formFillTargets.length} field(s).`)).toBeVisible();
  await captureStep(testInfo, page, "06-template-filled-result");

  const downloadedPath = await download.path();
  const downloadedDocx = downloadedPath ? await readFile(downloadedPath) : filledDocx;
  expect(downloadedDocx).toBeTruthy();
  expect(filledCountHeader).toBe(String(formFillTargets.length));

  const outputBuffer = Buffer.from(downloadedDocx as Buffer);
  const outputDocxPath = testInfo.outputPath("filled-applicant-form.docx");
  await writeFile(outputDocxPath, outputBuffer);
  await testInfo.attach("filled-applicant-form.docx", {
    path: outputDocxPath,
    contentType: docxMime
  });

  const filledText = normalizeDocxText(await extractDocxBufferText(outputBuffer));
  for (const { target } of selectedTargets) {
    expect(filledText, `Filled DOCX should contain ${target.name} from ${target.source}`).toContain(normalizeDocxText(target.expectedText));
  }
  for (const { target } of selectedTargets.filter((item) => item.target.expectedText.includes("☑"))) {
    expect(filledText, `Filled DOCX should contain checked value for ${target.name}`).toContain(normalizeDocxText(target.expectedText));
  }
  expect(filledText).toContain("FORMULIR DATA PELAMAR");
  expect(filledText).toContain("MOHAMMAD NOOR WAHID");
  expect(filledText).toContain("Buroq Sakti");
});

async function approveVisibleMappings(section: Locator) {
  const buttons = section.getByRole("button", { name: "Approve" });
  const count = await buttons.count();
  let approved = 0;

  for (let index = 0; index < count && approved < 5; index += 1) {
    const button = buttons.nth(index);
    if (!(await button.isEnabled())) {
      continue;
    }

    await button.click();
    approved += 1;
  }

  return approved;
}

function normalizeDocxText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}
