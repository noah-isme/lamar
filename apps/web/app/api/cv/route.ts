import { createCvDocument, listCvDocuments } from "@lamar/database";
import { extractDocxText } from "@lamar/document";
import { NextResponse } from "next/server";

export async function GET() {
  const documents = await listCvDocuments();

  return NextResponse.json(documents);
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Upload a DOCX file." }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith(".docx")) {
    return NextResponse.json({ error: "Only DOCX files are supported for now." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const rawText = await extractDocxText(bytes);
  const document = await createCvDocument({
    fileName: file.name,
    rawText
  });

  return NextResponse.json(document, {
    status: 201
  });
}
