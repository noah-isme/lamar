import { classifyQuestion, isSensitiveCategory, type QuestionCategory } from "@lamar/core";
import { createOrUpdateAnswerBankItem, listAnswerBankItems } from "@lamar/database";
import { NextResponse } from "next/server";
import { answerBankInputSchema } from "@/lib/server/schemas";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const items = await listAnswerBankItems({
    query: url.searchParams.get("q") ?? undefined,
    category: url.searchParams.get("category") || undefined,
    sensitiveOnly: url.searchParams.get("sensitiveOnly") === "true"
  });

  return NextResponse.json(items);
}

export async function POST(request: Request) {
  const parsed = answerBankInputSchema.parse(await request.json());
  const category = (parsed.category || classifyQuestion(parsed.question)) as QuestionCategory;
  const item = await createOrUpdateAnswerBankItem({
    ...parsed,
    category,
    isSensitive: parsed.isSensitive || isSensitiveCategory(category)
  });

  return NextResponse.json(item, {
    status: 200
  });
}
