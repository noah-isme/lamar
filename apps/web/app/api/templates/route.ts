import { listTemplateDocuments } from "@lamar/database";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const templates = await listTemplateDocuments();
  return NextResponse.json(templates);
}
