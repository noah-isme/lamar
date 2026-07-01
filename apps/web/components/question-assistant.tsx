"use client";

import { type AnswerEvidence, type GeneratedAnswer, type GeneratedAnswerStatus } from "@lamar/core";
import { Check, Copy, RefreshCcw, Save } from "lucide-react";
import { useState } from "react";
import { ConfidenceBadge, ReviewStatusBadge, SensitivityBadge } from "@/components/status-badge";

type EditableAnswer = GeneratedAnswer & {
  id: string;
  editedAnswer: string;
};

type GenerateResponse = {
  contextCount: number;
  answers: Array<GeneratedAnswer & { id: string }>;
};

const initialQuestions = [
  "When can you start working?",
  "What programming skills do you have?",
  "Are you willing to work outside the city?"
].join("\n");

function splitQuestions(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((question) => question.trim())
    .filter(Boolean);
}

function evidenceLabel(sourceType: AnswerEvidence["sourceType"]): string {
  const labels: Record<AnswerEvidence["sourceType"], string> = {
    profile: "Profile",
    cv: "CV",
    answer_bank: "Answer bank",
    job_description: "Job description",
    manual: "Manual"
  };

  return labels[sourceType];
}

export function QuestionAssistant() {
  const [questions, setQuestions] = useState(initialQuestions);
  const [answers, setAnswers] = useState<EditableAnswer[]>([]);
  const [contextCount, setContextCount] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function generateAnswers() {
    setIsGenerating(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/questions/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          questions: splitQuestions(questions)
        })
      });

      if (!response.ok) {
        throw new Error("Failed to generate draft answers.");
      }

      const data = (await response.json()) as GenerateResponse;
      setContextCount(data.contextCount);
      setAnswers(
        data.answers.map((generated) => ({
          ...generated,
          editedAnswer: generated.answer
        }))
      );
    } catch (generateError) {
      setError(generateError instanceof Error ? generateError.message : "Failed to generate draft answers.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function regenerateAnswer(index: number, question: string) {
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/questions/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          questions: [question]
        })
      });

      if (!response.ok) {
        throw new Error("Failed to regenerate draft answer.");
      }

      const data = (await response.json()) as GenerateResponse;
      const regenerated = data.answers[0];

      if (!regenerated) {
        throw new Error("No regenerated answer returned.");
      }

      setContextCount(data.contextCount);
      setAnswers((current) =>
        current.map((answer, answerIndex) =>
          answerIndex === index
            ? {
                ...regenerated,
                editedAnswer: regenerated.answer
              }
            : answer
        )
      );
      setNotice("Draft answer regenerated.");
    } catch (regenerateError) {
      setError(regenerateError instanceof Error ? regenerateError.message : "Failed to regenerate draft answer.");
    }
  }

  function updateAnswer(index: number, editedAnswer: string) {
    setAnswers((current) =>
      current.map((answer, answerIndex) => (answerIndex === index ? { ...answer, editedAnswer } : answer))
    );
  }

  function updateStatus(index: number, status: GeneratedAnswerStatus) {
    setAnswers((current) =>
      current.map((answer, answerIndex) => (answerIndex === index ? { ...answer, status } : answer))
    );
  }

  async function copyAnswer(answer: string) {
    await navigator.clipboard.writeText(answer);
  }

  async function saveToAnswerBank(answer: EditableAnswer) {
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/answer-bank", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          question: answer.question,
          id: answer.id,
          answer: answer.editedAnswer,
          category: answer.category,
          isSensitive: answer.sensitivity === "sensitive"
        })
      });

      if (!response.ok) {
        throw new Error("Failed to save answer to answer bank.");
      }

      setNotice("Saved to answer bank.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save answer to answer bank.");
    }
  }

  async function approveAnswer(index: number, answer: EditableAnswer) {
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/generated-answers/approve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          question: answer.question,
          answer: answer.editedAnswer,
          category: answer.category,
          confidence: answer.confidence,
          sensitivity: answer.sensitivity,
          evidence: answer.evidence
        })
      });

      if (!response.ok) {
        throw new Error("Failed to approve generated answer.");
      }

      updateStatus(index, "approved");
      setNotice("Approved answer saved.");
    } catch (approveError) {
      setError(approveError instanceof Error ? approveError.message : "Failed to approve generated answer.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Questions</h1>
          <p className="mt-1 text-sm text-slate-600">Draft answers from confirmed profile context.</p>
        </div>
        <button
          type="button"
          onClick={generateAnswers}
          disabled={isGenerating}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <RefreshCcw className="h-4 w-4" aria-hidden="true" />
          {isGenerating ? "Generating" : "Generate"}
        </button>
      </div>

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Application questions</span>
          <textarea
            value={questions}
            onChange={(event) => setQuestions(event.target.value)}
            className="mt-2 min-h-40 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1">{contextCount} context items</span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1">AI provider: mock</span>
        </div>
      </section>

      <div className="space-y-4">
        {answers.map((answer, index) => (
          <article key={`${answer.question}-${index}`} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-950">{answer.question}</p>
                <p className="mt-1 text-xs text-slate-500">Category: {answer.category.replaceAll("_", " ")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ReviewStatusBadge status={answer.status} />
                <ConfidenceBadge confidence={answer.confidence} />
                <SensitivityBadge sensitivity={answer.sensitivity} />
              </div>
            </div>

            <textarea
              value={answer.editedAnswer}
              onChange={(event) => updateAnswer(index, event.target.value)}
              placeholder="No confirmed data found. Please enter your answer manually."
              className="mt-4 min-h-28 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
            />

            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {answer.evidence.length > 0 ? (
                <div className="space-y-2">
                  <p className="font-medium text-slate-700">Evidence</p>
                  <div className="space-y-1">
                    {answer.evidence.map((item, evidenceIndex) => (
                      <div key={`${item.sourceType}-${item.sourceId ?? evidenceIndex}`} className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-6 items-center rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700">
                          {evidenceLabel(item.sourceType)}
                        </span>
                        <span>{item.summary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                "No confirmed data found."
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => approveAnswer(index, answer)}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => copyAnswer(answer.editedAnswer)}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => regenerateAnswer(index, answer.question)}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCcw className="h-4 w-4" aria-hidden="true" />
                Regenerate
              </button>
              <button
                type="button"
                onClick={() => saveToAnswerBank(answer)}
                disabled={answer.status !== "approved"}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Save to bank
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
