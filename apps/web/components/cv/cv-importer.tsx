"use client";

import { FileText, Upload } from "lucide-react";
import { useEffect, useState } from "react";

type CvDocument = {
  id: string;
  fileName: string;
  rawText: string;
  createdAt: string;
};

export function CvImporter() {
  const [documents, setDocuments] = useState<CvDocument[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewText, setPreviewText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadDocuments() {
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/cv");

      if (!response.ok) {
        throw new Error("Failed to load CV documents.");
      }

      const data = (await response.json()) as CvDocument[];
      setDocuments(data);
      setPreviewText(data[0]?.rawText ?? "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load CV documents.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
  }, []);

  async function uploadCv() {
    if (!selectedFile) {
      setError("Choose a DOCX file first.");
      return;
    }

    setIsUploading(true);
    setError("");
    setNotice("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/cv", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errorPayload?.error ?? "Failed to import CV.");
      }

      const document = (await response.json()) as CvDocument;
      setDocuments((current) => [document, ...current]);
      setPreviewText(document.rawText);
      setSelectedFile(null);
      setNotice("CV text extracted and saved.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Failed to import CV.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-950">CV</h1>
        <p className="mt-1 text-sm text-slate-600">Upload a DOCX CV, extract raw text, and review it before using it as evidence.</p>
      </div>

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block flex-1">
            <span className="text-sm font-medium text-slate-700">DOCX file</span>
            <input
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
            />
          </label>
          <button
            type="button"
            onClick={uploadCv}
            disabled={isUploading}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {isUploading ? "Importing" : "Import"}
          </button>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-950">Saved CV Documents</h2>
          <div className="mt-4 space-y-2">
            {isLoading ? <p className="text-sm text-slate-600">Loading CV documents...</p> : null}
            {!isLoading && documents.length === 0 ? <p className="text-sm text-slate-600">No CV documents imported.</p> : null}
            {documents.map((document) => (
              <button
                key={document.id}
                type="button"
                onClick={() => setPreviewText(document.rawText)}
                className="flex w-full items-start gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-left hover:bg-white"
              >
                <FileText className="mt-0.5 h-4 w-4 text-sky-700" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-medium text-slate-950">{document.fileName}</span>
                  <span className="mt-1 block text-xs text-slate-500">{new Date(document.createdAt).toLocaleString()}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-950">Raw Text Preview</h2>
          <textarea
            value={previewText}
            readOnly
            placeholder="Imported CV text will appear here."
            className="mt-4 min-h-[480px] w-full resize-y rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800"
          />
        </section>
      </div>
    </div>
  );
}
