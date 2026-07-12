import { expect, test } from "@playwright/test";

test("CV PDF import is explicitly unsupported for the current scope", async ({ request }) => {
  const response = await request.post("/api/cv", {
    multipart: {
      file: {
        name: "cv-scope-check.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n%LAMAR E2E\n")
      }
    }
  });

  expect(response.status()).toBe(400);
  const payload = await response.json();
  expect(payload).toEqual(
    expect.objectContaining({
      error: expect.stringContaining("PDF CV import is not supported yet")
    })
  );
});
