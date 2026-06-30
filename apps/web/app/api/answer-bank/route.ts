import { classifyQuestion, isSensitiveCategory, type QuestionCategory } from "@lamar/core";
import { createAnswerBankItem, listAnswerBankItems } from "@lamar/database";
import { NextResponse } from "next/server";
import { answerBankInputSchema } from "@/lib/server/schemas";

export async function GET() {
  const items = await listAnswerBankItems();

  return NextResponse.json(items);
}

export async function POST(request: Request) {
  const parsed = answerBankInputSchema.parse(await request.json());
  const category = (parsed.category || classifyQuestion(parsed.question)) as QuestionCategory;
  const item = await createAnswerBankItem({
    ...parsed,
    category,
    isSensitive: parsed.isSensitive || isSensitiveCategory(category)
  });

  return NextResponse.json(item, {
    status: 201
  });
}
