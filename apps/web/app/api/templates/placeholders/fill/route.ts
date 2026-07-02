import { fillDocxTemplate } from "@lamar/document";
import { getTemplateDocumentFile, updateTemplateDocument } from "@lamar/database";
import { NextResponse } from "next/server";
import { placeholderValuesSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const templateId = formData.get("templateId");
    const rawValues = formData.get("values");

    if (typeof templateId !== "string") {
      return NextResponse.json({ error: "Template session is required." }, { status: 400 });
    }

    if (typeof rawValues !== "string") {
      return NextResponse.json({ error: "Placeholder values are required." }, { status: 400 });
    }

    const values = placeholderValuesSchema.parse(JSON.parse(rawValues));
    const template = await getTemplateDocumentFile(templateId);
    const output = fillDocxTemplate(new Uint8Array(template.originalDocx), values);
    const filledCount = Object.values(values).filter((value) => value.trim()).length;
    await updateTemplateDocument(templateId, {
      mappings: values
    });

    const outputName = template.fileName.replace(/\.docx$/i, "-filled.docx");
    const responseBody = output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength) as ArrayBuffer;
    return new NextResponse(responseBody, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${outputName}"`,
        "X-Lamar-Filled-Count": filledCount.toString()
      }
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fill DOCX placeholders."
      },
      { status: 500 }
    );
  }
}
