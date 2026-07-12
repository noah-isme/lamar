"use client";

import { AlertTriangle, Check, Download, FileDown, FileSearch, Save, SkipForward, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ConfidenceBadge } from "@/components/status-badge";

type ConfidenceLevel = "high" | "medium" | "low";
type SmartFieldSuggestionStatus = "ready" | "requires_confirmation" | "needs_user_input" | "skipped";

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

type SmartFieldSuggestion = {
  id: string;
  labelText: string;
  category: string;
  answerTarget: SmartAnswerTarget;
  detectionStrategy: string;
  confidence: ConfidenceLevel;
  isSensitive: boolean;
  suggestedAnswer: string;
  status: SmartFieldSuggestionStatus;
  evidence: Array<{
    sourceType: "profile" | "cv" | "answer_bank" | "job_description" | "manual";
    summary: string;
  }>;
};

type EditableField = SmartFieldSuggestion & {
  answer: string;
  approved: boolean;
  skipped: boolean;
  savedToBank: boolean;
};

type CheckboxGroup = {
  key: string;
  label: string;
  fields: EditableField[];
};

type ReviewRow =
  | { kind: "field"; field: EditableField }
  | { kind: "checkbox"; group: CheckboxGroup };

type TemplateSession = {
  id: string;
  fileName: string;
  mode: "smart" | "placeholder";
  detectedFields: unknown;
  mappings: unknown;
  updatedAt: string;
};

const mappingOptions = [
  ["positionApplied", "Position applied"],
  ["fullName", "Full name"],
  ["birthPlace", "Birth place"],
  ["birthDate", "Birth date"],
  ["gender", "Gender"],
  ["religion", "Religion"],
  ["maritalStatus", "Marital status"],
  ["vehicleOwnership", "Vehicle ownership"],
  ["drivingLicense", "Driving license"],
  ["idNumber", "ID number"],
  ["addressKtp", "KTP address"],
  ["addressDomicile", "Domicile address"],
  ["address", "Address"],
  ["phone", "Phone"],
  ["email", "Email"],
  ["education", "Education"],
  ["work_experience", "Work experience"],
  ["project_experience", "Project experience"],
  ["technical_skill", "Technical skill"],
  ["availability", "Availability"],
  ["salary_expectation", "Salary expectation"],
  ["relocation", "Relocation"],
  ["current_employment", "Current employment"],
  ["contract_status", "Contract status"],
  ["part_time_work", "Part-time work"],
  ["legal_history", "Legal history"],
  ["health_history", "Health history"],
  ["company_history", "Company history"],
  ["motivation", "Motivation"],
  ["strength_weakness", "Strength/weakness"],
  ["reference_contact", "Reference contact"],
  ["other", "Other"]
];

function statusLabel(field: EditableField) {
  if (field.skipped) {
    return "Skipped";
  }

  if (field.approved) {
    return "Approved";
  }

  if (field.status === "requires_confirmation") {
    return "Needs confirmation";
  }

  if (field.status === "needs_user_input") {
    return "Needs user input";
  }

  return "Ready";
}

function statusClassName(field: EditableField) {
  if (field.skipped) {
    return "border-slate-200 bg-slate-50 text-slate-600";
  }

  if (field.approved) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (field.status === "requires_confirmation") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  if (field.status === "needs_user_input") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  return "border-sky-200 bg-sky-50 text-sky-700";
}

function formatLocation(target: SmartAnswerTarget) {
  const { location } = target;
  const checkbox = location.checkboxIndex === undefined || location.checkboxIndex === null ? "" : `, checkbox ${location.checkboxIndex + 1}`;
  if (location.blockType === "table") {
    return `Table ${location.blockIndex + 1}, row ${(location.rowIndex ?? 0) + 1}, cell ${(location.cellIndex ?? 0) + 1}${checkbox}`;
  }

  return `Paragraph ${(location.paragraphIndex ?? location.blockIndex) + 1}${checkbox}`;
}

function checkboxOptionLabel(field: EditableField) {
  const parts = field.labelText.split(":");
  return (parts.length > 1 ? parts.slice(1).join(":") : field.labelText).trim();
}

function checkboxGroupLabel(field: EditableField) {
  const prefix = field.labelText.split(":", 1)[0]?.trim();
  const mapped = mappingOptions.find(([value]) => value === field.category)?.[1];
  return prefix && prefix.toLowerCase() !== checkboxOptionLabel(field).toLowerCase() ? prefix : (mapped ?? field.category);
}

function buildReviewRows(fields: EditableField[]): ReviewRow[] {
  const rows: ReviewRow[] = [];
  const groupByKey = new Map<string, CheckboxGroup>();

  for (const field of fields) {
    if (field.detectionStrategy !== "checkbox_group") {
      rows.push({ kind: "field", field });
      continue;
    }

    const location = field.answerTarget.location;
    const key = [location.blockType, location.blockIndex, field.category].join(":");
    const existing = groupByKey.get(key);
    if (existing) {
      existing.fields.push(field);
      continue;
    }

    const group = { key, label: checkboxGroupLabel(field), fields: [field] };
    groupByKey.set(key, group);
    rows.push({ kind: "checkbox", group });
  }

  return rows;
}

function buildSessionMappings(fields: EditableField[]) {
  return fields.map((field) => ({
    id: field.id,
    answer: field.answer,
    approved: field.approved,
    skipped: field.skipped,
    answerTarget: field.answerTarget
  }));
}

function buildApprovedMappings(fields: EditableField[]) {
  return buildSessionMappings(fields).filter((mapping) => mapping.approved && !mapping.skipped && mapping.answer.trim());
}

function answerBankCategory(category: string) {
  if (
    [
      "fullName",
      "birthPlace",
      "birthDate",
      "gender",
      "religion",
      "maritalStatus",
      "vehicleOwnership",
      "drivingLicense",
      "idNumber",
      "addressKtp",
      "addressDomicile",
      "address",
      "phone",
      "email"
    ].includes(category)
  ) {
    return "personal_data";
  }

  return category;
}

function isSmartFieldSuggestion(value: unknown): value is SmartFieldSuggestion {
  return Boolean(value && typeof value === "object" && "id" in value && "labelText" in value && "answerTarget" in value);
}

function hydrateFields(detectedFields: unknown, mappings: unknown): EditableField[] {
  const mappingById = new Map<string, Partial<EditableField>>();

  if (Array.isArray(mappings)) {
    for (const mapping of mappings) {
      if (mapping && typeof mapping === "object" && "id" in mapping && typeof mapping.id === "string") {
        mappingById.set(mapping.id, mapping as Partial<EditableField>);
      }
    }
  }

  if (!Array.isArray(detectedFields)) {
    return [];
  }

  return detectedFields.filter(isSmartFieldSuggestion).map((field) => {
    const mapping = mappingById.get(field.id);
    return {
      ...field,
      answer: typeof mapping?.answer === "string" ? mapping.answer : field.suggestedAnswer,
      approved: Boolean(mapping?.approved),
      skipped: Boolean(mapping?.skipped),
      savedToBank: false
    };
  });
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function SmartFieldDetection() {
  const [file, setFile] = useState<File | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [sessionFileName, setSessionFileName] = useState("");
  const [sessions, setSessions] = useState<TemplateSession[]>([]);
  const [fields, setFields] = useState<EditableField[]>([]);
  const [contextCount, setContextCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isFilling, setIsFilling] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [lastDocx, setLastDocx] = useState<{ blob: Blob; fileName: string } | null>(null);

  const approvedCount = useMemo(() => buildApprovedMappings(fields).length, [fields]);
  const reviewRows = useMemo(() => buildReviewRows(fields), [fields]);
  const reviewSummary = useMemo(() => {
    const activeFields = fields.filter((field) => !field.skipped);
    return {
      approvedLowConfidence: activeFields.filter((field) => field.approved && field.confidence === "low").length,
      approvedSensitive: activeFields.filter((field) => field.approved && field.isSensitive).length,
      pendingLowConfidence: activeFields.filter((field) => !field.approved && field.confidence === "low").length,
      pendingSensitive: activeFields.filter((field) => !field.approved && field.isSensitive).length,
      pendingUnmapped: activeFields.filter((field) => !field.approved && field.category === "other").length,
      emptyAnswers: activeFields.filter((field) => !field.answer.trim()).length
    };
  }, [fields]);
  const hasReviewWarnings = Object.values(reviewSummary).some((count) => count > 0);
  const smartSessions = sessions.filter((session) => session.mode === "smart");

  useEffect(() => {
    void loadSessions();
  }, []);

  function updateField(id: string, updater: (field: EditableField) => EditableField) {
    setFields((current) => current.map((field) => (field.id === id ? updater(field) : field)));
  }

  function selectCheckboxOption(group: CheckboxGroup, selectedId: string) {
    setFields((current) =>
      current.map((field) => {
        if (!group.fields.some((option) => option.id === field.id)) {
          return field;
        }

        const selected = field.id === selectedId;
        return {
          ...field,
          answer: selected ? "selected" : "",
          approved: false,
          skipped: !selected
        };
      })
    );
  }

  function setCheckboxGroupApproval(group: CheckboxGroup, approved: boolean) {
    setFields((current) =>
      current.map((field) =>
        group.fields.some((option) => option.id === field.id) && field.answer.trim()
          ? { ...field, approved, skipped: false }
          : field
      )
    );
  }

  function skipCheckboxGroup(group: CheckboxGroup) {
    setFields((current) =>
      current.map((field) =>
        group.fields.some((option) => option.id === field.id)
          ? { ...field, answer: "", approved: false, skipped: true }
          : field
      )
    );
  }

  async function loadSessions() {
    const response = await fetch("/api/templates");
    if (!response.ok) {
      return;
    }
    setSessions((await response.json()) as TemplateSession[]);
  }

  function restoreSession(session: TemplateSession) {
    setTemplateId(session.id);
    setFile(null);
    setSessionFileName(session.fileName);
    setFields(hydrateFields(session.detectedFields, session.mappings));
    setContextCount(0);
    setLastDocx(null);
    setNotice(`Loaded saved session for ${session.fileName}.`);
    setError(null);
  }

  async function archiveSession(session: TemplateSession) {
    if (!window.confirm(`Archive the saved session for ${session.fileName}?`)) {
      return;
    }

    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/templates/${session.id}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to archive template session.");
      }

      if (templateId === session.id) {
        setTemplateId(null);
        setSessionFileName("");
        setFields([]);
        setLastDocx(null);
      }

      await loadSessions();
      setNotice(`Archived ${session.fileName}.`);
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Failed to archive template session.");
    }
  }

  async function saveProgress() {
    if (!templateId) {
      setError("Analyze a DOCX first before saving progress.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/templates/${templateId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          detectedFields: fields,
          mappings: buildSessionMappings(fields)
        })
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to save template progress.");
      }

      await loadSessions();
      setNotice("Template progress saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save template progress.");
    } finally {
      setIsSaving(false);
    }
  }

  async function analyze() {
    if (!file) {
      setError("Choose a .docx file first.");
      return;
    }

    setError(null);
    setIsAnalyzing(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/templates/smart-detect", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json()) as {
        templateId?: string;
        candidates?: SmartFieldSuggestion[];
        mappings?: Array<{ id: string; answer: string; approved: boolean; skipped: boolean }>;
        contextCount?: number;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to analyze DOCX fields.");
      }

      setTemplateId(payload.templateId ?? null);
      setSessionFileName(file.name);
      setContextCount(payload.contextCount ?? 0);
      setFields(
        (payload.candidates ?? []).map((candidate) => {
          const mapping = payload.mappings?.find((item) => item.id === candidate.id);
          return {
            ...candidate,
            answer: mapping?.answer ?? candidate.suggestedAnswer,
            approved: Boolean(mapping?.approved),
            skipped: Boolean(mapping?.skipped),
            savedToBank: false
          };
        })
      );
      setLastDocx(null);
      setNotice("Smart fields detected and saved as a template session.");
      await loadSessions();
    } catch (analyzeError) {
      setError(analyzeError instanceof Error ? analyzeError.message : "Failed to analyze DOCX fields.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function fillDocument() {
    if (!templateId && !file) {
      setError("Analyze a DOCX or load a saved session first.");
      return;
    }

    const mappings = buildSessionMappings(fields);
    const approvedMappings = buildApprovedMappings(fields);
    if (approvedMappings.length === 0) {
      setError("Approve at least one field with an answer before filling.");
      return;
    }

    const approvedRiskCount = fields.filter(
      (field) => field.approved && !field.skipped && field.answer.trim() && (field.isSensitive || field.confidence === "low")
    ).length;
    if (
      approvedRiskCount > 0 &&
      !window.confirm(
        `${approvedRiskCount} approved field(s) are sensitive or low confidence. Confirm that you reviewed them before generating the DOCX.`
      )
    ) {
      return;
    }

    setError(null);
    setIsFilling(true);

    try {
      const formData = new FormData();
      if (templateId) {
        formData.append("templateId", templateId);
      } else if (file) {
        formData.append("file", file);
      }
      formData.append("mappings", JSON.stringify(mappings));

      const response = await fetch("/api/templates/smart-fill", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to fill DOCX fields.");
      }

      const blob = await response.blob();
      const outputName = ((file?.name ?? sessionFileName) || "smart-template.docx").replace(/\.docx$/i, "-filled.docx");
      const filledCount = response.headers.get("X-Lamar-Filled-Count");
      setLastDocx({ blob, fileName: outputName });
      downloadBlob(blob, outputName);
      await loadSessions();
      setNotice(
        filledCount
          ? `Filled DOCX generated with ${filledCount} field(s). You can export it to PDF if LibreOffice is available.`
          : "Filled DOCX generated. You can export it to PDF if LibreOffice is available."
      );
    } catch (fillError) {
      setError(fillError instanceof Error ? fillError.message : "Failed to fill DOCX fields.");
    } finally {
      setIsFilling(false);
    }
  }

  async function saveToBank(field: EditableField) {
    if (!field.answer.trim()) {
      setError("Write an answer before saving to answer bank.");
      return;
    }

    setError(null);

    try {
      const response = await fetch("/api/answer-bank", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          question: field.labelText,
          answer: field.answer,
          category: answerBankCategory(field.category),
          isSensitive: field.isSensitive
        })
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to save answer to bank.");
      }

      updateField(field.id, (current) => ({ ...current, savedToBank: true }));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save answer to bank.");
    }
  }

  async function exportLastPdf() {
    if (!lastDocx) {
      setError("Generate a filled DOCX before exporting PDF.");
      return;
    }

    setIsExportingPdf(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", new File([lastDocx.blob], lastDocx.fileName));
      const response = await fetch("/api/templates/export-pdf", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "PDF export unavailable.");
      }

      downloadBlob(await response.blob(), lastDocx.fileName.replace(/\.docx$/i, ".pdf"));
    } catch (pdfError) {
      setError(pdfError instanceof Error ? pdfError.message : "PDF export unavailable.");
    } finally {
      setIsExportingPdf(false);
    }
  }

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-950">Smart Field Detection Mode</h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Analyze DOCX tables and paragraphs, preview detected fields, then fill only approved answers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{file ? "Change file" : "Choose DOCX"}</span>
            <input
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setTemplateId(null);
                setSessionFileName(event.target.files?.[0]?.name ?? "");
                setFields([]);
                setLastDocx(null);
                setError(null);
                setNotice(null);
              }}
            />
          </label>
          <button
            type="button"
            onClick={analyze}
            disabled={!file || isAnalyzing}
            className="inline-flex items-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <FileSearch className="h-4 w-4" aria-hidden="true" />
            {isAnalyzing ? "Analyzing..." : "Analyze"}
          </button>
          <button
            type="button"
            onClick={saveProgress}
            disabled={!templateId || fields.length === 0 || isSaving}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {isSaving ? "Saving..." : "Save progress"}
          </button>
          <button
            type="button"
            onClick={fillDocument}
            disabled={approvedCount === 0 || isFilling}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-700 bg-emerald-700 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {isFilling ? "Filling..." : `Fill ${approvedCount || ""}`.trim()}
          </button>
          <button
            type="button"
            onClick={exportLastPdf}
            disabled={!lastDocx || isExportingPdf}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            {isExportingPdf ? "Exporting..." : "Export PDF"}
          </button>
        </div>
      </div>

      {smartSessions.length > 0 ? (
        <div className="flex flex-wrap gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          <span className="py-1 text-xs font-medium uppercase tracking-wide text-slate-500">Saved sessions</span>
          {smartSessions.slice(0, 5).map((session) => (
            <div key={session.id} className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white">
              <button
                type="button"
                onClick={() => restoreSession(session)}
                className="px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {session.fileName}
              </button>
              <Link
                href={`/templates/${session.id}`}
                className="border-l border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Open
              </Link>
              <button
                type="button"
                onClick={() => void archiveSession(session)}
                className="border-l border-slate-200 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                aria-label={`Archive ${session.fileName}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {file || templateId ? (
        <p className="text-xs text-slate-500">
          Selected: <span className="font-medium text-slate-700">{(file?.name ?? sessionFileName) || "saved template session"}</span>
          {templateId ? ` · Session: ${templateId}` : ""}
          {contextCount > 0 ? ` · Context sources: ${contextCount}` : ""}
        </p>
      ) : null}

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p> : null}

      {isAnalyzing ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          Reading DOCX structure and matching fields...
        </p>
      ) : null}

      {!isAnalyzing && file && fields.length === 0 ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          No detected fields yet. Run analysis to preview fillable labels.
        </p>
      ) : null}

      {fields.length > 0 && hasReviewWarnings ? (
        <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">Review warnings before fill</p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              {reviewSummary.approvedSensitive > 0 ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5">
                  {reviewSummary.approvedSensitive} approved sensitive
                </span>
              ) : null}
              {reviewSummary.approvedLowConfidence > 0 ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5">
                  {reviewSummary.approvedLowConfidence} approved low confidence
                </span>
              ) : null}
              {reviewSummary.pendingSensitive > 0 ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5">
                  {reviewSummary.pendingSensitive} sensitive pending
                </span>
              ) : null}
              {reviewSummary.pendingLowConfidence > 0 ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5">
                  {reviewSummary.pendingLowConfidence} low confidence pending
                </span>
              ) : null}
              {reviewSummary.pendingUnmapped > 0 ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5">
                  {reviewSummary.pendingUnmapped} unmapped
                </span>
              ) : null}
              {reviewSummary.emptyAnswers > 0 ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5">
                  {reviewSummary.emptyAnswers} empty answer
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {fields.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="min-w-[1100px] divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-56 px-3 py-2 font-semibold">Detected label</th>
                <th className="w-48 px-3 py-2 font-semibold">Mapped field</th>
                <th className="w-80 px-3 py-2 font-semibold">Suggested answer</th>
                <th className="w-44 px-3 py-2 font-semibold">Target location</th>
                <th className="w-36 px-3 py-2 font-semibold">Confidence</th>
                <th className="w-40 px-3 py-2 font-semibold">Status</th>
                <th className="w-64 px-3 py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {reviewRows.map((row) => {
                if (row.kind === "checkbox") {
                  const { group } = row;
                  const selected = group.fields.find((field) => field.answer.trim());
                  const representative = selected ?? group.fields[0];
                  const allSkipped = group.fields.every((field) => field.skipped);
                  const approved = Boolean(selected?.approved);

                  return (
                    <tr key={group.key} className={allSkipped ? "bg-slate-50 text-slate-500" : undefined}>
                      <td className="align-top px-3 py-3">
                        <p className="font-medium text-slate-900">{group.label}</p>
                        <p className="mt-1 text-xs text-slate-500">checkbox group · {group.fields.length} options</p>
                        {representative.isSensitive ? (
                          <span className="mt-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Sensitive
                          </span>
                        ) : null}
                      </td>
                      <td className="align-top px-3 py-3 text-sm text-slate-700">
                        {mappingOptions.find(([value]) => value === representative.category)?.[1] ?? representative.category}
                      </td>
                      <td className="align-top px-3 py-3">
                        <select
                          aria-label={`${group.label} answer`}
                          value={selected?.id ?? ""}
                          onChange={(event) => selectCheckboxOption(group, event.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800"
                        >
                          <option value="">Choose an option</option>
                          {group.fields.map((option) => (
                            <option key={option.id} value={option.id}>
                              {checkboxOptionLabel(option)}
                            </option>
                          ))}
                        </select>
                        <p className="mt-2 text-xs text-slate-500">Selecting an option checks its original DOCX checkbox.</p>
                      </td>
                      <td className="align-top px-3 py-3 text-xs text-slate-600">
                        {selected ? formatLocation(selected.answerTarget) : `${group.fields.length} checkbox targets`}
                      </td>
                      <td className="align-top px-3 py-3">
                        <ConfidenceBadge confidence={selected?.confidence ?? "low"} />
                      </td>
                      <td className="align-top px-3 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusClassName({
                          ...representative,
                          approved,
                          skipped: allSkipped,
                          status: selected ? representative.status : "needs_user_input"
                        })}`}>
                          {allSkipped ? "Skipped" : approved ? "Approved" : selected ? "Needs confirmation" : "Choose option"}
                        </span>
                      </td>
                      <td className="align-top px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setCheckboxGroupApproval(group, !approved)}
                            disabled={!selected}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {approved ? "Unapprove" : "Approve"}
                          </button>
                          <button
                            type="button"
                            onClick={() => skipCheckboxGroup(group)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                            Skip
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                const field = row.field;
                return (
                <tr key={field.id} className={field.skipped ? "bg-slate-50 text-slate-500" : undefined}>
                  <td className="align-top px-3 py-3">
                    <p className="font-medium text-slate-900">{field.labelText}</p>
                    <p className="mt-1 text-xs text-slate-500">{field.detectionStrategy.replaceAll("_", " ")}</p>
                    {field.isSensitive ? (
                      <span className="mt-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        Sensitive
                      </span>
                    ) : null}
                  </td>
                  <td className="align-top px-3 py-3">
                    <select
                      value={field.category}
                      onChange={(event) => updateField(field.id, (current) => ({ ...current, category: event.target.value }))}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800"
                    >
                      {mappingOptions.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="align-top px-3 py-3">
                    <textarea
                      value={field.answer}
                      onChange={(event) => updateField(field.id, (current) => ({ ...current, answer: event.target.value }))}
                      rows={4}
                      className="min-h-24 w-full resize-y rounded-md border border-slate-300 px-2 py-2 text-sm text-slate-800"
                      placeholder="No confirmed data found. Write the answer manually."
                    />
                    {field.evidence.length > 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Based on: {field.evidence.map((item) => `${item.sourceType} - ${item.summary}`).join("; ")}
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">No evidence found.</p>
                    )}
                  </td>
                  <td className="align-top px-3 py-3 text-xs text-slate-600">{formatLocation(field.answerTarget)}</td>
                  <td className="align-top px-3 py-3">
                    <ConfidenceBadge confidence={field.confidence} />
                  </td>
                  <td className="align-top px-3 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusClassName(field)}`}>
                      {statusLabel(field)}
                    </span>
                  </td>
                  <td className="align-top px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateField(field.id, (current) => ({
                            ...current,
                            approved: !current.approved,
                            skipped: false
                          }))
                        }
                        disabled={!field.answer.trim()}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {field.approved ? "Unapprove" : "Approve"}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateField(field.id, (current) => ({ ...current, skipped: !current.skipped, approved: false }))}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        {field.skipped ? "Use" : "Skip"}
                      </button>
                      <button
                        type="button"
                        onClick={() => saveToBank(field)}
                        disabled={!field.answer.trim() || field.savedToBank}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        {field.savedToBank ? "Saved" : "Save to bank"}
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
