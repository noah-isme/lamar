import { approveGeneratedAnswer } from "@lamar/database";
import { NextResponse } from "next/server";
import { approveGeneratedAnswerSchema } from "@/lib/server/schemas";
import type { QuestionCategory } from "@lamar/core";

export async function POST(request: Request) {
  const parsed = approveGeneratedAnswerSchema.parse(await request.json());
  const generatedAnswer = await approveGeneratedAnswer({
    ...parsed,
    category: parsed.category as QuestionCategory
  });

  return NextResponse.json(generatedAnswer, {
    status: 201
  });
}
