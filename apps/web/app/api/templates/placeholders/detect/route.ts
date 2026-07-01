import { detectDocxPlaceholders } from "@lamar/document";
import { createTemplateDocument } from "@lamar/database";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Upload a .docx template file." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".docx")) {
      return NextResponse.json({ error: "Only .docx files are supported." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const placeholders = detectDocxPlaceholders(bytes);
    const template = await createTemplateDocument({
      fileName: file.name,
      mode: "placeholder",
      originalDocx: bytes,
      placeholders,
      mappings: {}
    });

    return NextResponse.json({
      ...template,
      placeholders
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to detect DOCX placeholders."
      },
      { status: 500 }
    );
  }
}
