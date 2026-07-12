import type { Page, TestInfo } from "@playwright/test";

export async function captureStep(testInfo: TestInfo, page: Page, name: string) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({
    path,
    fullPage: true
  });
  await testInfo.attach(name, {
    path,
    contentType: "image/png"
  });
}
