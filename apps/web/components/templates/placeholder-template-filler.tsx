"use client";

import { AlertTriangle, Download, FileDown, FileSearch, Save, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type TemplateSession = {
  id: string;
  fileName: string;
  mode: "smart" | "placeholder";
  placeholders: unknown;
  mappings: unknown;
};

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function toPlaceholderValues(placeholders: unknown, mappings: unknown) {
  const values: Record<string, string> = {};
  if (Array.isArray(placeholders)) {
    for (const placeholder of placeholders) {
      if (typeof placeholder === "string") {
        values[placeholder] = "";
      }
    }
  }

  if (mappings && typeof mappings === "object" && !Array.isArray(mappings)) {
    for (const [key, value] of Object.entries(mappings)) {
      values[key] = typeof value === "string" ? value : "";
    }
  }

  return values;
}

export function PlaceholderTemplateFiller() {
  const [file, setFile] = useState<File | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [sessions, setSessions] = useState<TemplateSession[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isFilling, setIsFilling] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [lastDocx, setLastDocx] = useState<{ blob: Blob; fileName: string } | null>(null);

  const placeholderSessions = sessions.filter((session) => session.mode === "placeholder");
  const placeholderNames = Object.keys(values);
  const emptyPlaceholderCount = useMemo(
    () => placeholderNames.filter((placeholder) => !(values[placeholder] ?? "").trim()).length,
    [placeholderNames, values]
  );

  useEffect(() => {
    void loadSessions();
  }, []);

  async function loadSessions() {
    const response = await fetch("/api/templates");
    if (response.ok) {
      setSessions((await response.json()) as TemplateSession[]);
    }
  }

  function restoreSession(session: TemplateSession) {
    setTemplateId(session.id);
    setFile(null);
    setFileName(session.fileName);
    setValues(toPlaceholderValues(session.placeholders, session.mappings));
    setLastDocx(null);
    setError(null);
    setNotice(`Loaded saved placeholder session for ${session.fileName}.`);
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
        setFileName("");
        setValues({});
        setLastDocx(null);
      }

      await loadSessions();
      setNotice(`Archived ${session.fileName}.`);
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Failed to archive template session.");
    }
  }

  async function detectPlaceholders() {
    if (!file) {
      setError("Choose a .docx template first.");
      return;
    }

    setIsDetecting(true);
    setError(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/templates/placeholders/detect", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json()) as { id?: string; fileName?: string; placeholders?: string[]; error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to detect placeholders.");
      }

      setTemplateId(payload.id ?? null);
      setFileName(payload.fileName ?? file.name);
      setValues(Object.fromEntries((payload.placeholders ?? []).map((placeholder) => [placeholder, ""])));
      setLastDocx(null);
      setNotice("Placeholders detected and saved as a template session.");
      await loadSessions();
    } catch (detectError) {
      setError(detectError instanceof Error ? detectError.message : "Failed to detect placeholders.");
    } finally {
      setIsDetecting(false);
    }
  }

  async function saveProgress() {
    if (!templateId) {
      setError("Detect placeholders before saving progress.");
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
          placeholders: placeholderNames,
          mappings: values
        })
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to save placeholder progress.");
      }

      setNotice("Placeholder progress saved.");
      await loadSessions();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save placeholder progress.");
    } finally {
      setIsSaving(false);
    }
  }

  async function fillTemplate() {
    if (!templateId) {
      setError("Detect placeholders or load a saved session first.");
      return;
    }

    setIsFilling(true);
    setError(null);
    setNotice(null);

    try {
      if (
        emptyPlaceholderCount > 0 &&
        !window.confirm(`${emptyPlaceholderCount} placeholder value(s) are empty. They will be rendered blank in the filled DOCX.`)
      ) {
        return;
      }

      const formData = new FormData();
      formData.append("templateId", templateId);
      formData.append("values", JSON.stringify(values));
      const response = await fetch("/api/templates/placeholders/fill", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Failed to fill placeholders.");
      }

      const outputName = (fileName || file?.name || "template.docx").replace(/\.docx$/i, "-filled.docx");
      const blob = await response.blob();
      const filledCount = response.headers.get("X-Lamar-Filled-Count");
      setLastDocx({ blob, fileName: outputName });
      downloadBlob(blob, outputName);
      setNotice(
        filledCount
          ? `Filled DOCX generated with ${filledCount} placeholder value(s). You can export it to PDF if LibreOffice is available.`
          : "Filled DOCX generated. You can export it to PDF if LibreOffice is available."
      );
      await loadSessions();
    } catch (fillError) {
      setError(fillError instanceof Error ? fillError.message : "Failed to fill placeholders.");
    } finally {
      setIsFilling(false);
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
          <h2 className="text-sm font-semibold text-slate-950">Placeholder Template Filler</h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Detect double-curly placeholders, save values, and generate a filled DOCX from the stored template.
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
                const selectedFile = event.target.files?.[0] ?? null;
                setFile(selectedFile);
                setFileName(selectedFile?.name ?? "");
                setTemplateId(null);
                setValues({});
                setLastDocx(null);
                setError(null);
                setNotice(null);
              }}
            />
          </label>
          <button
            type="button"
            onClick={detectPlaceholders}
            disabled={!file || isDetecting}
            className="inline-flex items-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <FileSearch className="h-4 w-4" aria-hidden="true" />
            {isDetecting ? "Detecting..." : "Detect"}
          </button>
          <button
            type="button"
            onClick={saveProgress}
            disabled={!templateId || placeholderNames.length === 0 || isSaving}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {isSaving ? "Saving..." : "Save progress"}
          </button>
          <button
            type="button"
            onClick={fillTemplate}
            disabled={!templateId || placeholderNames.length === 0 || isFilling}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-700 bg-emerald-700 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {isFilling ? "Filling..." : "Fill DOCX"}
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

      {placeholderSessions.length > 0 ? (
        <div className="flex flex-wrap gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          <span className="py-1 text-xs font-medium uppercase tracking-wide text-slate-500">Saved sessions</span>
          {placeholderSessions.slice(0, 5).map((session) => (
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

      {fileName || templateId ? (
        <p className="text-xs text-slate-500">
          Selected: <span className="font-medium text-slate-700">{fileName || "saved template session"}</span>
          {templateId ? ` · Session: ${templateId}` : ""}
        </p>
      ) : null}

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p> : null}

      {placeholderNames.length > 0 && emptyPlaceholderCount > 0 ? (
        <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            {emptyPlaceholderCount} placeholder value{emptyPlaceholderCount === 1 ? "" : "s"} still empty and will be rendered blank unless
            filled before export.
          </p>
        </div>
      ) : null}

      {placeholderNames.length === 0 ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          No placeholders loaded. Detect a DOCX template or open a saved placeholder session.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {placeholderNames.map((placeholder) => (
            <label key={placeholder} className="grid gap-1">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{`{{${placeholder}}}`}</span>
              <textarea
                value={values[placeholder] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [placeholder]: event.target.value }))}
                rows={3}
                className="min-h-20 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
