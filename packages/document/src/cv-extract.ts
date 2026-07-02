import { extractDocxText } from "./docx-extract";

export type CvTextExtractionFormat = "docx";

export type ExtractCvTextInput = {
  fileName: string;
  bytes: Uint8Array;
};

export type ExtractCvTextResult = {
  rawText: string;
  format: CvTextExtractionFormat;
};

export type CvTextExtractionErrorCode = "unsupported_format" | "empty_text" | "parse_failed";

export class CvTextExtractionError extends Error {
  constructor(
    message: string,
    readonly code: CvTextExtractionErrorCode,
    readonly cause?: unknown
  ) {
    super(message);
    this.name = "CvTextExtractionError";
  }
}

export async function extractCvText(input: ExtractCvTextInput): Promise<ExtractCvTextResult> {
  const lowerName = input.fileName.toLowerCase();

  if (lowerName.endsWith(".pdf")) {
    throw new CvTextExtractionError("PDF CV import is not supported yet. Upload a DOCX CV for this phase.", "unsupported_format");
  }

  if (!lowerName.endsWith(".docx")) {
    throw new CvTextExtractionError("Only DOCX CV files are supported for now.", "unsupported_format");
  }

  let rawText: string;
  try {
    rawText = await extractDocxText(input.bytes);
  } catch (error) {
    throw new CvTextExtractionError("Unable to extract text from this DOCX CV. Confirm the file is a valid Word document.", "parse_failed", error);
  }

  if (!rawText.trim()) {
    throw new CvTextExtractionError("No readable CV text was found in this DOCX. Upload a text-based DOCX CV.", "empty_text");
  }

  return {
    rawText,
    format: "docx"
  };
}
