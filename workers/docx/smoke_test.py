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

    personal = document.add_table(rows=5, cols=3)
    personal.cell(0, 0).merge(personal.cell(0, 1)).text = "Nama lengkap"
    personal.cell(0, 2).text = ""
    personal.cell(1, 0).text = "Email"
    personal.cell(2, 0).text = "No. HP"
    personal.cell(3, 0).text = "Alamat KTP"
    personal.cell(4, 0).text = "Kapan mulai bekerja?"

    checkboxes = document.add_table(rows=5, cols=3)
    checkboxes.cell(0, 0).text = "Jenis Kelamin"
    checkboxes.cell(0, 1).text = "□ Laki-laki"
    checkboxes.cell(0, 2).text = "□ Perempuan"
    checkboxes.cell(1, 0).text = "Agama"
    checkboxes.cell(1, 1).text = "□ Islam"
    checkboxes.cell(1, 2).text = "□ Kristen"
    checkboxes.cell(2, 0).text = "Status Pernikahan"
    checkboxes.cell(2, 1).text = "□ Belum menikah"
    checkboxes.cell(2, 2).text = "□ Menikah"
    checkboxes.cell(3, 0).text = "Kendaraan"
    checkboxes.cell(3, 1).text = "□ Motor"
    checkboxes.cell(3, 2).text = "□ Mobil"
    checkboxes.cell(4, 0).text = "SIM"
    checkboxes.cell(4, 1).text = "□ SIM A"
    checkboxes.cell(4, 2).text = "□ SIM C"

    education = document.add_table(rows=3, cols=2)
    education.cell(0, 0).text = "RIWAYAT PENDIDIKAN"
    education.cell(1, 0).text = "Nama"
    education.cell(2, 0).text = "Tahun"

    work = document.add_table(rows=3, cols=2)
    work.cell(0, 0).text = "PENGALAMAN KERJA"
    work.cell(1, 0).text = "Perusahaan"
    work.cell(2, 0).text = "Jabatan"

    skills = document.add_table(rows=2, cols=2)
    skills.cell(0, 0).text = "BAHASA DAN SOFTWARE"
    skills.cell(1, 0).text = "Software"

    references = document.add_table(rows=2, cols=2)
    references.cell(0, 0).text = "REFERENSI"
    references.cell(1, 0).text = "Nama"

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
        assert "gender" in categories
        assert "religion" in categories
        assert "maritalStatus" in categories
        assert "vehicleOwnership" in categories
        assert "drivingLicense" in categories
        assert "education" in categories
        assert "work_experience" in categories
        assert "technical_skill" in categories
        assert "reference_contact" in categories
        assert "availability" in categories
        assert "relocation" in categories
        assert "legal_history" in categories
        assert "health_history" in categories
        full_name_candidates = [candidate for candidate in candidates if candidate["category"] == "fullName"]
        assert len(full_name_candidates) == 1
        assert len(candidates) >= 8
        assert any(candidate["category"] == "education" and candidate["labelText"] == "Nama" for candidate in candidates)
        assert any(candidate["category"] == "work_experience" and candidate["labelText"] == "Jabatan" for candidate in candidates)
        assert any(candidate["category"] == "technical_skill" and candidate["labelText"] == "Software" for candidate in candidates)
        assert any(candidate["category"] == "reference_contact" and candidate["labelText"] == "Nama" for candidate in candidates)

        mappings = []
        answers = {
            "fullName": "Noah Isme",
            "email": "noah@example.com",
            "phone": "08123456789",
            "availability": "Dapat mulai setelah proses administrasi selesai.",
            "relocation": "Bersedia dipertimbangkan setelah menyepakati kondisi kerja.",
        }
        selected_checkbox_options = {
            "gender": "laki laki",
            "religion": "islam",
            "maritalStatus": "belum menikah",
            "vehicleOwnership": "motor",
            "drivingLicense": "sim c",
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
                continue

            selected_option = selected_checkbox_options.get(candidate["category"])
            normalized_label = candidate["normalizedLabel"].replace("-", " ")
            if selected_option and selected_option in normalized_label:
                mappings.append(
                    {
                        "id": candidate["id"],
                        "answer": "selected",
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
        assert "☑ Laki-laki" in table_text
        assert "☑ Islam" in table_text
        assert "☑ Belum menikah" in table_text
        assert "☑ Motor" in table_text
        assert "☑ SIM C" in table_text
        assert "□ Perempuan" in table_text

    print("Smart DOCX smoke test passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
