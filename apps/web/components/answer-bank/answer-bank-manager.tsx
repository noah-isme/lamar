"use client";

import { classifyQuestion, isSensitiveCategory, type QuestionCategory } from "@lamar/core";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

type AnswerBankItem = {
  id: string;
  question: string;
  answer: string;
  category: QuestionCategory;
  isSensitive: boolean;
  createdAt: string;
  updatedAt: string;
};

type AnswerBankForm = {
  id?: string;
  question: string;
  answer: string;
  category: QuestionCategory;
  isSensitive: boolean;
};

const emptyForm: AnswerBankForm = {
  question: "",
  answer: "",
  category: "other",
  isSensitive: false
};

const categoryOptions: QuestionCategory[] = [
  "personal_data",
  "education",
  "work_experience",
  "project_experience",
  "technical_skill",
  "availability",
  "salary_expectation",
  "relocation",
  "current_employment",
  "contract_status",
  "part_time_work",
  "legal_history",
  "health_history",
  "company_history",
  "motivation",
  "strength_weakness",
  "reference_contact",
  "other"
];

function categoryLabel(category: string): string {
  return category.replaceAll("_", " ");
}

export function AnswerBankManager() {
  const [items, setItems] = useState<AnswerBankItem[]>([]);
  const [form, setForm] = useState<AnswerBankForm>(emptyForm);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | QuestionCategory>("all");
  const [sensitiveOnly, setSensitiveOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (query.trim()) {
        params.set("q", query.trim());
      }

      if (categoryFilter !== "all") {
        params.set("category", categoryFilter);
      }

      if (sensitiveOnly) {
        params.set("sensitiveOnly", "true");
      }

      const response = await fetch(`/api/answer-bank${params.toString() ? `?${params.toString()}` : ""}`);

      if (!response.ok) {
        throw new Error("Failed to load answer bank.");
      }

      setItems((await response.json()) as AnswerBankItem[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load answer bank.");
    } finally {
      setIsLoading(false);
    }
  }, [categoryFilter, query, sensitiveOnly]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const tokens = normalized.split(/\s+/).filter(Boolean);

    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }

      if (sensitiveOnly && !item.isSensitive) {
        return false;
      }

      if (tokens.length === 0) {
        return true;
      }

      const haystack = [item.question, item.answer, item.category, item.isSensitive ? "sensitive" : "normal"]
        .join(" ")
        .toLowerCase();

      return tokens.every((token) => haystack.includes(token));
    });
  }, [categoryFilter, items, query, sensitiveOnly]);

  function updateQuestion(question: string) {
    const category = classifyQuestion(question);

    setForm((current) => ({
      ...current,
      question,
      category,
      isSensitive: current.isSensitive || isSensitiveCategory(category)
    }));
  }

  function updateCategory(category: QuestionCategory) {
    setForm((current) => ({
      ...current,
      category,
      isSensitive: isSensitiveCategory(category) || current.isSensitive
    }));
  }

  function editItem(item: AnswerBankItem) {
    setForm({
      id: item.id,
      question: item.question,
      answer: item.answer,
      category: item.category,
      isSensitive: item.isSensitive
    });
  }

  function resetForm() {
    setForm(emptyForm);
    setError("");
    setNotice("");
  }

  async function saveItem() {
    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(form.id ? `/api/answer-bank/${form.id}` : "/api/answer-bank", {
        method: form.id ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(form)
      });

      if (!response.ok) {
        throw new Error("Failed to save answer bank item.");
      }

      await loadItems();
      resetForm();
      setNotice("Answer bank item saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save answer bank item.");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteItem(id: string) {
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/answer-bank/${id}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        throw new Error("Failed to delete answer bank item.");
      }

      setItems((current) => current.filter((item) => item.id !== id));

      if (form.id === id) {
        resetForm();
      }

      setNotice("Answer bank item deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete answer bank item.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Answer Bank</h1>
          <p className="mt-1 text-sm text-slate-600">Reusable answers used as high-confidence evidence.</p>
        </div>
        <button
          type="button"
          onClick={resetForm}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New
        </button>
      </div>

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-950">{form.id ? "Edit answer" : "Add answer"}</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_220px]">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Question</span>
            <input
              value={form.question}
              onChange={(event) => updateQuestion(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Category</span>
            <select
              value={form.category}
              onChange={(event) => updateCategory(event.target.value as QuestionCategory)}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950"
            >
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(category)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-4 block">
          <span className="text-sm font-medium text-slate-700">Answer</span>
          <textarea
            value={form.answer}
            onChange={(event) => setForm((current) => ({ ...current, answer: event.target.value }))}
            className="mt-1 min-h-28 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isSensitive}
              onChange={(event) => setForm((current) => ({ ...current, isSensitive: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300"
            />
            Sensitive answer
          </label>
          <div className="flex gap-2">
            {form.id ? (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </button>
            ) : null}
            <button
              type="button"
              onClick={saveItem}
              disabled={isSaving}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-600 px-3 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {isSaving ? "Saving" : "Save"}
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-950">Saved answers</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search words"
                className="h-10 w-full min-w-64 rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950"
              />
            </label>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as "all" | QuestionCategory)}
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950"
            >
              <option value="all">All categories</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(category)}
                </option>
              ))}
            </select>
            <label className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={sensitiveOnly}
                onChange={(event) => setSensitiveOnly(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Sensitive only
            </label>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {isLoading ? <p className="text-sm text-slate-600">Loading answer bank...</p> : null}
          {!isLoading && filteredItems.length === 0 ? <p className="text-sm text-slate-600">No saved answers found.</p> : null}
          {filteredItems.map((item) => (
            <article key={item.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">{item.question}</p>
                  <p className="mt-1 text-xs text-slate-500">{categoryLabel(item.category)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.isSensitive ? (
                    <span className="inline-flex h-7 items-center rounded-md border border-rose-200 bg-rose-50 px-2 text-xs font-medium text-rose-800">
                      Sensitive
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => editItem(item)}
                    className="inline-flex h-8 items-center gap-2 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteItem(item.id)}
                    className="inline-flex h-8 items-center gap-2 rounded-md border border-rose-200 bg-white px-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
