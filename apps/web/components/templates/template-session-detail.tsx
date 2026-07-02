"use client";

import { AlertTriangle, ArrowLeft, FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ConfidenceBadge } from "@/components/status-badge";

type ConfidenceLevel = "high" | "medium" | "low";

type DocumentLocation = {
  blockType: "table" | "paragraph";
  blockIndex: number;
  rowIndex?: number | null;
  cellIndex?: number | null;
  paragraphIndex?: number | null;
  checkboxIndex?: number | null;
};

type SmartAnswerTarget = {
  location: DocumentLocation;
  mode: "replace" | "append_after_colon" | "checkbox";
};

type SmartField = {
  id: string;
  labelText: string;
  category: string;
  answerTarget: SmartAnswerTarget;
  detectionStrategy: string;
  confidence: ConfidenceLevel;
  isSensitive: boolean;
  suggestedAnswer: string;
  status: string;
};

type SmartMapping = {
  id: string;
  answer?: string;
  approved?: boolean;
  skipped?: boolean;
};

type TemplateSessionDetailProps = {
  session: {
    id: string;
    fileName: string;
    mode: "smart" | "placeholder";
    detectedFields: unknown;
    mappings: unknown;
    placeholders: unknown;
    createdAt: string;
    updatedAt: string;
  };
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function formatLocation(target: SmartAnswerTarget) {
  const { location } = target;
  const checkbox = location.checkboxIndex === undefined || location.checkboxIndex === null ? "" : `, checkbox ${location.checkboxIndex + 1}`;
  if (location.blockType === "table") {
    return `Table ${location.blockIndex + 1}, row ${(location.rowIndex ?? 0) + 1}, cell ${(location.cellIndex ?? 0) + 1}${checkbox}`;
  }

  return `Paragraph ${(location.paragraphIndex ?? location.blockIndex) + 1}${checkbox}`;
}

function isSmartField(value: unknown): value is SmartField {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      typeof value.id === "string" &&
      "labelText" in value &&
      "answerTarget" in value
  );
}

function isSmartMapping(value: unknown): value is SmartMapping {
  return Boolean(value && typeof value === "object" && "id" in value && typeof value.id === "string");
}

function smartStatus(field: SmartField, mapping?: SmartMapping) {
  if (mapping?.skipped) {
    return "Skipped";
  }

  if (mapping?.approved) {
    return "Approved";
  }

  if (field.status === "requires_confirmation") {
    return "Needs confirmation";
  }

  if (field.status === "needs_user_input") {
    return "Needs user input";
  }

  return "Draft";
}

function smartStatusClassName(status: string) {
  if (status === "Approved") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (status === "Skipped") {
    return "border-slate-200 bg-slate-50 text-slate-600";
  }

  if (status === "Needs user input") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  if (status === "Needs confirmation") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-sky-200 bg-sky-50 text-sky-700";
}

function placeholderValues(placeholders: unknown, mappings: unknown) {
  const values: Array<{ key: string; value: string }> = [];
  const mappingObject = mappings && typeof mappings === "object" && !Array.isArray(mappings) ? mappings : {};

  if (!Array.isArray(placeholders)) {
    return values;
  }

  for (const placeholder of placeholders) {
    if (typeof placeholder !== "string") {
      continue;
    }

    const value = Object.prototype.hasOwnProperty.call(mappingObject, placeholder)
      ? (mappingObject as Record<string, unknown>)[placeholder]
      : "";
    values.push({
      key: placeholder,
      value: typeof value === "string" ? value : ""
    });
  }

  return values;
}

export function TemplateSessionDetail({ session }: TemplateSessionDetailProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const smartFields = useMemo(() => (Array.isArray(session.detectedFields) ? session.detectedFields.filter(isSmartField) : []), [
    session.detectedFields
  ]);
  const smartMappings = useMemo(() => {
    const mappings = new Map<string, SmartMapping>();
    if (Array.isArray(session.mappings)) {
      for (const mapping of session.mappings) {
        if (isSmartMapping(mapping)) {
          mappings.set(mapping.id, mapping);
        }
      }
    }
    return mappings;
  }, [session.mappings]);
  const placeholderRows = useMemo(() => placeholderValues(session.placeholders, session.mappings), [session.placeholders, session.mappings]);
  const summary = useMemo(() => {
    const activeSmartFields = smartFields.filter((field) => !smartMappings.get(field.id)?.skipped);
    return {
      smartDetected: smartFields.length,
      smartApproved: activeSmartFields.filter((field) => smartMappings.get(field.id)?.approved).length,
      smartSensitivePending: activeSmartFields.filter((field) => field.isSensitive && !smartMappings.get(field.id)?.approved).length,
      smartLowConfidencePending: activeSmartFields.filter((field) => field.confidence === "low" && !smartMappings.get(field.id)?.approved).length,
      smartEmptyAnswers: activeSmartFields.filter((field) => {
        const mapping = smartMappings.get(field.id);
        return !((mapping?.answer ?? field.suggestedAnswer) || "").trim();
      }).length,
      placeholders: placeholderRows.length,
      placeholderEmpty: placeholderRows.filter((row) => !row.value.trim()).length
    };
  }, [placeholderRows, smartFields, smartMappings]);

  async function archiveSession() {
    if (!window.confirm(`Archive the saved session for ${session.fileName}?`)) {
      return;
    }

    setError(null);
    setIsArchiving(true);

    try {
      const response = await fetch(`/api/templates/${session.id}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to archive template session.");
      }

      router.push("/templates");
      router.refresh();
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Failed to archive template session.");
      setIsArchiving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/templates" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to templates
          </Link>
          <h1 className="mt-3 text-2xl font-semibold text-slate-950">{session.fileName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {session.mode === "smart" ? "Smart field detection session" : "Placeholder template session"} · Updated{" "}
            {formatDate(session.updatedAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void archiveSession()}
          disabled={isArchiving}
          className="inline-flex items-center gap-2 rounded-md border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:text-rose-300"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {isArchiving ? "Archiving..." : "Archive session"}
        </button>
      </div>

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-slate-100 text-slate-700">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="grid gap-1 text-sm text-slate-600 md:grid-cols-2 lg:grid-cols-4">
            <span>
              Created: <span className="font-medium text-slate-900">{formatDate(session.createdAt)}</span>
            </span>
            <span>
              Updated: <span className="font-medium text-slate-900">{formatDate(session.updatedAt)}</span>
            </span>
            <span>
              Mode: <span className="font-medium text-slate-900">{session.mode}</span>
            </span>
            <span>
              Session: <span className="font-medium text-slate-900">{session.id}</span>
            </span>
          </div>
        </div>
      </section>

      {session.mode === "smart" ? (
        <>
          <section className="grid gap-3 md:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Detected</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">{summary.smartDetected}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Approved</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-700">{summary.smartApproved}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Sensitive pending</p>
              <p className="mt-2 text-2xl font-semibold text-amber-700">{summary.smartSensitivePending}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Empty answers</p>
              <p className="mt-2 text-2xl font-semibold text-rose-700">{summary.smartEmptyAnswers}</p>
            </div>
          </section>

          {summary.smartSensitivePending > 0 || summary.smartLowConfidencePending > 0 ? (
            <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                This session still has {summary.smartSensitivePending} sensitive and {summary.smartLowConfidencePending} low-confidence field(s)
                pending review.
              </p>
            </div>
          ) : null}

          <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-[980px] divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-60 px-3 py-2 font-semibold">Detected label</th>
                  <th className="w-40 px-3 py-2 font-semibold">Mapped field</th>
                  <th className="w-80 px-3 py-2 font-semibold">Answer</th>
                  <th className="w-44 px-3 py-2 font-semibold">Target</th>
                  <th className="w-36 px-3 py-2 font-semibold">Confidence</th>
                  <th className="w-36 px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {smartFields.map((field) => {
                  const mapping = smartMappings.get(field.id);
                  const status = smartStatus(field, mapping);
                  return (
                    <tr key={field.id}>
                      <td className="align-top px-3 py-3">
                        <p className="font-medium text-slate-900">{field.labelText}</p>
                        {field.isSensitive ? (
                          <span className="mt-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Sensitive
                          </span>
                        ) : null}
                      </td>
                      <td className="align-top px-3 py-3 text-slate-700">{field.category}</td>
                      <td className="align-top px-3 py-3 text-slate-700">{(mapping?.answer ?? field.suggestedAnswer) || "No answer"}</td>
                      <td className="align-top px-3 py-3 text-xs text-slate-600">{formatLocation(field.answerTarget)}</td>
                      <td className="align-top px-3 py-3">
                        <ConfidenceBadge confidence={field.confidence} />
                      </td>
                      <td className="align-top px-3 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${smartStatusClassName(status)}`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      ) : (
        <>
          <section className="grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Placeholders</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">{summary.placeholders}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Filled values</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-700">{summary.placeholders - summary.placeholderEmpty}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Empty values</p>
              <p className="mt-2 text-2xl font-semibold text-rose-700">{summary.placeholderEmpty}</p>
            </div>
          </section>

          <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-[720px] divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-64 px-3 py-2 font-semibold">Placeholder</th>
                  <th className="px-3 py-2 font-semibold">Value</th>
                  <th className="w-32 px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {placeholderRows.map((row) => (
                  <tr key={row.key}>
                    <td className="px-3 py-3 font-medium text-slate-900">{`{{${row.key}}}`}</td>
                    <td className="px-3 py-3 text-slate-700">{row.value || "No value"}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                          row.value.trim()
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {row.value.trim() ? "Ready" : "Empty"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
