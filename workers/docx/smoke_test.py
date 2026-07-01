#!/usr/bin/env python3
"""End-to-end smoke test for the DOCX smart field worker."""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

from docx import Document

from smart_fields import analyze, fill


def build_target_form(path: Path) -> None:
    document = Document()
    document.add_paragraph("FORMULIR DATA PELAMAR")

    personal = document.add_table(rows=5, cols=2)
    personal.cell(0, 0).text = "Nama lengkap"
    personal.cell(1, 0).text = "Email"
    personal.cell(2, 0).text = "No. HP"
    personal.cell(3, 0).text = "Alamat KTP"
    personal.cell(4, 0).text = "Kapan mulai bekerja?"

    questions = document.add_table(rows=4, cols=2)
    questions.cell(0, 0).text = "Bersedia ditempatkan di luar kota?"
    questions.cell(1, 0).text = "Apakah pernah berurusan dengan polisi?"
    questions.cell(2, 0).text = "Apakah pernah sakit berat atau rawat inap?"
    questions.cell(3, 0).text = "Apakah sedang terikat kontrak?"

    document.add_paragraph("Motivasi melamar:")
    document.add_paragraph("")
    document.save(path)


def main() -> int:
    with tempfile.TemporaryDirectory() as directory:
        base = Path(directory)
        input_path = base / "target-form.docx"
        output_path = base / "target-form-filled.docx"
        mappings_path = base / "mappings.json"
        build_target_form(input_path)

        analysis = analyze(input_path)
        candidates = analysis["candidates"]
        categories = {candidate["category"] for candidate in candidates}
        assert "fullName" in categories
        assert "email" in categories
        assert "phone" in categories
        assert "availability" in categories
        assert "relocation" in categories
        assert "legal_history" in categories
        assert "health_history" in categories
        assert len(candidates) >= 8

        mappings = []
        answers = {
            "fullName": "Noah Isme",
            "email": "noah@example.com",
            "phone": "08123456789",
            "availability": "Dapat mulai setelah proses administrasi selesai.",
            "relocation": "Bersedia dipertimbangkan setelah menyepakati kondisi kerja.",
        }

        for candidate in candidates:
            answer = answers.get(candidate["category"])
            if answer:
                mappings.append(
                    {
                        "id": candidate["id"],
                        "answer": answer,
                        "approved": True,
                        "skipped": False,
                        "answerTarget": candidate["answerTarget"],
                    }
                )

        mappings_path.write_text(json.dumps(mappings), encoding="utf-8")
        result = fill(input_path, output_path, mappings_path)
        assert result["filledCount"] == len(mappings)

        filled = Document(output_path)
        table_text = "\n".join(cell.text for table in filled.tables for row in table.rows for cell in row.cells)
        assert "Noah Isme" in table_text
        assert "noah@example.com" in table_text
        assert "08123456789" in table_text

    print("Smart DOCX smoke test passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
