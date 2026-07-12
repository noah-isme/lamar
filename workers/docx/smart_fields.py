#!/usr/bin/env python3
"""Smart DOCX field detection and filling worker for LAMAR."""

from __future__ import annotations

import json
import re
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Iterable, Literal

try:
    from docx import Document
except ModuleNotFoundError as exc:
    print(
        json.dumps(
            {
                "error": "python-docx is not installed. Install workers/docx/requirements.txt before using Smart Field Detection."
            }
        ),
        file=sys.stderr,
    )
    raise SystemExit(2) from exc


Confidence = Literal["high", "medium", "low"]
DetectionStrategy = Literal[
    "same_row_next_empty_cell",
    "next_row_empty_cell",
    "paragraph_after_colon",
    "next_empty_paragraph",
    "checkbox_group",
    "question_followed_by_blank_row",
]


@dataclass
class DocumentLocation:
    blockType: Literal["table", "paragraph"]
    blockIndex: int
    rowIndex: int | None = None
    cellIndex: int | None = None
    paragraphIndex: int | None = None
    checkboxIndex: int | None = None


@dataclass
class AnswerTarget:
    location: DocumentLocation
    mode: Literal["replace", "append_after_colon", "checkbox"]


@dataclass
class FieldCandidate:
    id: str
    labelText: str
    normalizedLabel: str
    category: str
    answerTarget: AnswerTarget
    detectionStrategy: DetectionStrategy
    confidence: Confidence
    isSensitive: bool


PROFILE_ALIASES: dict[str, list[str]] = {
    "positionApplied": ["posisi yang dilamar", "position applied", "applied position"],
    "fullName": ["nama lengkap", "nama pelamar", "full name"],
    "birthPlace": ["tempat lahir", "birth place", "place of birth"],
    "birthDate": ["tanggal lahir", "birth date", "date of birth", "dob"],
    "gender": ["jenis kelamin", "gender", "sex"],
    "religion": ["agama", "religion"],
    "maritalStatus": ["status perkawinan", "status pernikahan", "status marital", "marital status"],
    "vehicleOwnership": ["kendaraan", "kepemilikan kendaraan", "vehicle ownership", "vehicle"],
    "drivingLicense": ["sim", "surat izin mengemudi", "driving license"],
    "idNumber": ["nomor ktp", "no ktp", "nik", "national id", "passport", "license number"],
    "addressKtp": ["alamat ktp", "address ktp", "ktp address"],
    "addressDomicile": ["alamat domisili", "domicile address", "current address"],
    "address": ["alamat", "address"],
    "phone": ["nomor hp", "no hp", "telepon", "phone", "mobile", "whatsapp", "hanphone", "handphone"],
    "email": ["email", "e-mail", "alamat email"],
    "availability": ["kapan mulai", "mulai bekerja", "availability", "available to start", "when can you start"],
    "expectedSalary": ["gaji yang diharapkan", "ekspektasi gaji", "expected salary", "salary expectation"],
    "relocation": ["bersedia ditempatkan", "relokasi", "luar kota", "relocation", "outside city"],
    "currentEmployment": ["sedang bekerja", "current employment", "current employer"],
    "contractStatus": ["kontrak", "ikatan kerja", "terikat kontrak", "contract status"],
    "partTimeStatus": ["part time", "paruh waktu", "pekerjaan sampingan", "side job"],
    "legalHistory": ["polisi", "pidana", "kriminal", "legal history", "criminal", "police"],
    "healthHistory": ["sakit", "penyakit", "kesehatan", "rawat inap", "health history", "medical", "illness"],
    "education": [
        "pendidikan",
        "pendidikan formal",
        "pendidikan terakhir",
        "riwayat pendidikan",
        "nama sekolah",
        "nama universitas",
        "universitas",
        "sekolah",
        "jurusan",
        "ipk",
        "gpa",
    ],
    "work_experience": [
        "pengalaman kerja",
        "riwayat pekerjaan",
        "riwayat kerja",
        "nama perusahaan",
        "perusahaan",
        "jabatan",
        "posisi",
        "pekerjaan terakhir",
    ],
    "technical_skill": [
        "keahlian",
        "keterampilan",
        "skill",
        "bahasa asing",
        "kemampuan bahasa",
        "software",
        "komputer",
        "aplikasi",
    ],
    "reference_contact": ["referensi", "nama referensi", "reference", "contact person"],
    "personal_data": ["susunan keluarga", "data keluarga", "nama ayah", "nama ibu", "nama suami", "nama istri"],
}

QUESTION_CATEGORY_PATTERNS: list[tuple[str, list[re.Pattern[str]]]] = [
    ("education", [re.compile(r"pendidikan|sekolah|universitas|jurusan|ipk", re.I)]),
    ("work_experience", [re.compile(r"pengalaman kerja|riwayat kerja|nama perusahaan|jabatan", re.I)]),
    ("technical_skill", [re.compile(r"bahasa asing|kemampuan bahasa|software|keahlian|keterampilan", re.I)]),
    ("reference_contact", [re.compile(r"referensi|contact person|kontak referensi", re.I)]),
    ("personal_data", [re.compile(r"susunan keluarga|data keluarga|nama ayah|nama ibu|nama suami|nama istri", re.I)]),
    ("company_history", [re.compile(r"pernah melamar.*perusahaan ini", re.I)]),
    ("current_employment", [re.compile(r"melamar.*perusahaan lain", re.I)]),
    ("reference_contact", [re.compile(r"teman|saudara|referensi|hubungan anda", re.I)]),
    ("health_history", [re.compile(r"sakit|perawatan intensif|kecelakaan", re.I)]),
    ("legal_history", [re.compile(r"polisi|pidana|kriminal", re.I)]),
    ("relocation", [re.compile(r"bertugas keluar kota|ditempatkan.*indonesia|luar kota", re.I)]),
    ("availability", [re.compile(r"kapan.*mulai bekerja", re.I)]),
    ("contract_status", [re.compile(r"terikat kontrak", re.I)]),
    ("part_time_work", [re.compile(r"part time|pekerjaan paruh waktu", re.I)]),
]

CHECKBOX_CONTEXT_ALIASES: dict[str, list[str]] = {
    "gender": ["jenis kelamin", "gender", "sex"],
    "religion": ["agama", "religion"],
    "maritalStatus": ["status perkawinan", "status pernikahan", "marital status"],
    "vehicleOwnership": ["kendaraan", "vehicle"],
    "drivingLicense": ["sim", "surat izin mengemudi", "driving license"],
}

CHECKBOX_CATEGORIES = set(CHECKBOX_CONTEXT_ALIASES)

CHECKBOX_OPTION_ALIASES: dict[str, list[str]] = {
    "gender": ["laki laki", "pria", "wanita", "perempuan", "male", "female"],
    "religion": ["islam", "kristen", "katolik", "hindu", "budha", "buddha", "konghucu", "protestan", "christian"],
    "maritalStatus": ["belum menikah", "menikah", "kawin", "single", "married", "duda", "janda"],
    "vehicleOwnership": ["motor", "mobil", "sepeda motor", "kendaraan pribadi", "vehicle"],
    "drivingLicense": ["sim a", "sim b", "sim c", "driving license"],
}

SECTION_CONTEXT_PATTERNS: list[tuple[str, list[re.Pattern[str]]]] = [
    ("education", [re.compile(r"pendidikan|education|sekolah|universitas|akademik", re.I)]),
    ("work_experience", [re.compile(r"pengalaman kerja|riwayat kerja|pekerjaan|employment", re.I)]),
    ("technical_skill", [re.compile(r"keahlian|keterampilan|bahasa|software|komputer|skill", re.I)]),
    ("reference_contact", [re.compile(r"referensi|reference|contact person", re.I)]),
    ("personal_data", [re.compile(r"keluarga|family", re.I)]),
]

SECTION_FIELD_LABELS = {
    "nama",
    "name",
    "tahun",
    "year",
    "periode",
    "period",
    "dari",
    "sampai",
    "from",
    "to",
    "jurusan",
    "major",
    "tingkat",
    "level",
    "keterangan",
    "description",
    "institusi",
    "institution",
    "sekolah",
    "universitas",
    "perusahaan",
    "company",
    "jabatan",
    "position",
    "alamat",
    "address",
    "telepon",
    "phone",
    "hubungan",
    "relationship",
    "bahasa",
    "language",
    "software",
}

CATEGORY_ALIASES: dict[str, str] = {
    "availability": "availability",
    "expectedSalary": "salary_expectation",
    "relocation": "relocation",
    "currentEmployment": "current_employment",
    "contractStatus": "contract_status",
    "partTimeStatus": "part_time_work",
    "legalHistory": "legal_history",
    "healthHistory": "health_history",
}

SENSITIVE_KEYS = {
    "idNumber",
    "addressKtp",
    "addressDomicile",
    "address",
    "phone",
    "email",
    "gender",
    "religion",
    "maritalStatus",
    "vehicleOwnership",
    "drivingLicense",
    "relocation",
    "expectedSalary",
    "currentEmployment",
    "contractStatus",
    "partTimeStatus",
    "legalHistory",
    "healthHistory",
    "legal_history",
    "health_history",
    "salary_expectation",
    "relocation",
    "current_employment",
    "contract_status",
    "part_time_work",
    "reference_contact",
    "personal_data",
}

CHECKBOX_MARK_PATTERN = re.compile(r"[☐□☑]")

QUESTION_HINTS = (
    "?",
    "apakah",
    "bersedia",
    "bersediakah",
    "bila diterima",
    "kapan",
    "mengapa",
    "jelaskan",
    "sebutkan",
    "have you",
    "are you",
    "when can",
    "why",
)


def normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s@+/-]", " ", value.lower())).strip()


def visible_text(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def is_empty(value: str) -> bool:
    cleaned = visible_text(value).replace("_", "").replace(".", "").replace("-", "")
    return cleaned == ""


def split_label(value: str) -> str:
    text = visible_text(value)
    if ":" in text:
        return text.split(":", 1)[0].strip()
    return text


def has_question_hint(label: str) -> bool:
    normalized = normalize_text(label)
    return label.strip().endswith("?") or any(hint in normalized for hint in QUESTION_HINTS if hint != "?")


def alias_matches(normalized: str, alias: str) -> bool:
    normalized_alias = normalize_text(alias)

    if normalized == normalized_alias:
        return True

    normalized_tokens = normalized.split()
    alias_tokens = normalized_alias.split()

    if len(normalized) <= 3 or len(normalized_alias) <= 3:
        return False

    if len(alias_tokens) == 1:
        return normalized_alias in normalized_tokens

    return normalized_alias in normalized


def map_label(label: str) -> tuple[str, Confidence]:
    normalized = normalize_text(split_label(label))

    # Full questions can contain generic aliases such as "perusahaan". Their
    # specific intent must win over the broad structured-field alias.
    if has_question_hint(label):
        for category, patterns in QUESTION_CATEGORY_PATTERNS:
            if any(pattern.search(normalized) for pattern in patterns):
                return category, "medium"

    for key, aliases in PROFILE_ALIASES.items():
        for alias in aliases:
            if normalized == normalize_text(alias):
                return CATEGORY_ALIASES.get(key, key), "high"

    for key, aliases in PROFILE_ALIASES.items():
        for alias in aliases:
            if alias_matches(normalized, alias):
                return CATEGORY_ALIASES.get(key, key), "medium"

    if has_question_hint(label):
        return "other", "low"

    return "other", "low"


def section_category_from_text(text: str) -> str | None:
    normalized = normalize_text(text)
    if not normalized:
        return None

    for category, patterns in SECTION_CONTEXT_PATTERNS:
        if any(pattern.search(normalized) for pattern in patterns):
            return category

    return None


def table_section_category(rows: Any, row_index: int) -> str | None:
    lookback_rows = rows[max(0, row_index - 4) : row_index + 1]
    context = " ".join(visible_text(cell.text) for row in lookback_rows for cell in row.cells)
    return section_category_from_text(context)


def is_section_field_label(label: str) -> bool:
    normalized = normalize_text(split_label(label))
    if normalized in SECTION_FIELD_LABELS:
        return True

    tokens = set(normalized.split())
    return bool(tokens.intersection(SECTION_FIELD_LABELS))


def is_probable_section_heading(label: str, row_context: str) -> bool:
    text = visible_text(label)
    normalized = normalize_text(text)
    if not normalized or ":" in text or has_question_hint(text):
        return False

    if section_category_from_text(normalized) is None:
        return False

    alpha = "".join(character for character in text if character.isalpha())
    is_upper_heading = bool(alpha) and alpha.upper() == alpha
    return is_upper_heading


def unique_cell_indexes(cells: Any) -> list[int]:
    """Return the first grid index for each physical Word table cell.

    python-docx expands horizontally merged cells in ``row.cells`` by returning
    the same underlying XML cell more than once. Treating those aliases as
    separate cells creates duplicate labels, checkbox options, and fill targets.
    """
    seen: set[int] = set()
    indexes: list[int] = []
    for index, cell in enumerate(cells):
        identity = id(cell._tc)
        if identity in seen:
            continue
        seen.add(identity)
        indexes.append(index)
    return indexes


def checkbox_column_context(rows: Any, row_index: int, cell_index: int, fallback: str) -> str:
    """Find the nearest non-checkbox heading above an option cell."""
    for previous_row_index in range(row_index - 1, -1, -1):
        previous_cells = rows[previous_row_index].cells
        if cell_index >= len(previous_cells):
            continue
        text = visible_text(previous_cells[cell_index].text)
        if text and not CHECKBOX_MARK_PATTERN.search(text):
            return text
    return fallback


def has_nearby_checkbox_options(rows: Any, row_index: int) -> bool:
    nearby_rows = rows[row_index : min(len(rows), row_index + 3)]
    return any(CHECKBOX_MARK_PATTERN.search(cell.text) for row in nearby_rows for cell in row.cells)


def strip_checkbox_marks(value: str) -> str:
    return visible_text(CHECKBOX_MARK_PATTERN.sub(" ", value))


def checkbox_option_segments(label: str) -> list[tuple[int, str]]:
    matches = list(CHECKBOX_MARK_PATTERN.finditer(label))
    segments: list[tuple[int, str]] = []

    for index, match in enumerate(matches):
        start = match.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(label)
        option = visible_text(label[start:end])
        segments.append((index, option))

    return segments


def checkbox_context_label(label: str, row_context: str | None = None) -> str:
    before_first_mark = CHECKBOX_MARK_PATTERN.split(label, maxsplit=1)[0]
    context = visible_text(before_first_mark)
    if context:
        return split_label(context)

    if row_context:
        clean_parts = []
        for part in row_context.split(" | "):
            if CHECKBOX_MARK_PATTERN.search(part):
                continue
            clean = visible_text(part)
            if clean:
                clean_parts.append(clean)
        if clean_parts:
            return clean_parts[-1]

    return ""


def map_checkbox(label: str, row_context: str | None = None) -> tuple[str, Confidence, str]:
    context_label = checkbox_context_label(label, row_context)
    option_text = " ".join(option for _, option in checkbox_option_segments(label))
    combined = visible_text(f"{context_label} {option_text} {row_context or ''}")
    normalized_context = normalize_text(context_label)
    normalized_option = normalize_text(option_text)
    normalized_combined = normalize_text(combined)

    for category, aliases in CHECKBOX_CONTEXT_ALIASES.items():
        if any(alias_matches(normalized_context, alias) for alias in aliases):
            return category, "high", context_label

    for category, aliases in CHECKBOX_OPTION_ALIASES.items():
        if any(alias_matches(normalized_option, alias) for alias in aliases):
            return category, "medium", context_label or option_text

    context_category, context_confidence = map_label(context_label or row_context or label)
    if context_category != "other":
        return context_category, context_confidence, context_label

    for category, aliases in CHECKBOX_CONTEXT_ALIASES.items():
        if any(alias_matches(normalized_combined, alias) for alias in aliases):
            return category, "medium", context_label

    return "other", "low", context_label


def checkbox_candidate_label(label: str, option: str, context_label: str) -> str:
    option_text = strip_checkbox_marks(option)
    if context_label and option_text and normalize_text(option_text) not in normalize_text(context_label):
        return f"{context_label}: {option_text}"
    return strip_checkbox_marks(label)


def candidate_id(location: DocumentLocation, strategy: DetectionStrategy) -> str:
    parts = [location.blockType, str(location.blockIndex), strategy]
    if location.rowIndex is not None:
        parts.append(f"r{location.rowIndex}")
    if location.cellIndex is not None:
        parts.append(f"c{location.cellIndex}")
    if location.paragraphIndex is not None:
        parts.append(f"p{location.paragraphIndex}")
    if location.checkboxIndex is not None:
        parts.append(f"cb{location.checkboxIndex}")
    return "-".join(parts)


def make_candidate(
    label: str,
    category: str,
    confidence: Confidence,
    target: AnswerTarget,
    strategy: DetectionStrategy,
) -> FieldCandidate:
    normalized = normalize_text(label if strategy == "checkbox_group" else split_label(label))
    if category == "other" and strategy not in ("paragraph_after_colon", "checkbox_group"):
        confidence = "low"
    return FieldCandidate(
        id=candidate_id(target.location, strategy),
        labelText=visible_text(label),
        normalizedLabel=normalized,
        category=category,
        answerTarget=target,
        detectionStrategy=strategy,
        confidence=confidence,
        isSensitive=category in SENSITIVE_KEYS,
    )


def should_keep_candidate(candidate: FieldCandidate) -> bool:
    if candidate.category != "other":
        return True

    if candidate.detectionStrategy == "checkbox_group":
        return True

    return has_question_hint(candidate.labelText)


def iter_table_candidates(document: Any) -> Iterable[FieldCandidate]:
    for table_index, table in enumerate(document.tables):
        rows = table.rows
        first_row_text = " ".join(visible_text(cell.text) for cell in rows[0].cells) if rows else ""
        if "FORMULIR" in first_row_text.upper() and "PELAMAR" in first_row_text.upper():
            continue

        for row_index, row in enumerate(rows):
            cells = row.cells
            row_context = " | ".join(visible_text(row_cell.text) for row_cell in cells if visible_text(row_cell.text))
            section_category = table_section_category(rows, row_index)
            for cell_index in unique_cell_indexes(cells):
                cell = cells[cell_index]
                label = visible_text(cell.text)
                if not label:
                    continue

                if is_probable_section_heading(label, row_context):
                    continue

                category, confidence = map_label(label)
                normalized_label = normalize_text(label)
                nearby_rows = rows[max(0, row_index - 2) : row_index + 1]
                nearby_text = normalize_text(" ".join(cell.text for nearby_row in nearby_rows for cell in nearby_row.cells))
                if category == "other" and "lahir" in nearby_text:
                    if normalized_label == "tempat":
                        category = "birthPlace"
                        confidence = "medium"
                    elif normalized_label == "tanggal":
                        category = "birthDate"
                        confidence = "medium"

                if category == "other" and section_category and is_section_field_label(label):
                    category = section_category
                    confidence = "medium"

                if (
                    not CHECKBOX_MARK_PATTERN.search(label)
                    and category in CHECKBOX_CATEGORIES
                    and has_nearby_checkbox_options(rows, row_index)
                ):
                    continue

                if CHECKBOX_MARK_PATTERN.search(label):
                    column_context = checkbox_column_context(rows, row_index, cell_index, row_context)
                    checkbox_category, checkbox_confidence, context_label = map_checkbox(label, column_context)
                    segments = checkbox_option_segments(label)
                    if not segments:
                        segments = [(0, strip_checkbox_marks(label))]

                    for checkbox_index, option in segments:
                        option_label = checkbox_candidate_label(label, option, context_label)
                        location = DocumentLocation("table", table_index, row_index, cell_index, checkboxIndex=checkbox_index)
                        target = AnswerTarget(location, "checkbox")
                        yield make_candidate(option_label, checkbox_category, checkbox_confidence, target, "checkbox_group")
                    continue

                next_cell_index = cell_index + 1
                while next_cell_index < len(cells) and cells[next_cell_index]._tc is cell._tc:
                    next_cell_index += 1
                if next_cell_index < len(cells) and is_empty(cells[next_cell_index].text):
                    location = DocumentLocation("table", table_index, row_index, next_cell_index)
                    target = AnswerTarget(location, "replace")
                    yield make_candidate(label, category, confidence, target, "same_row_next_empty_cell")
                    continue

                next_row_index = row_index + 1
                if next_row_index < len(rows):
                    next_row_cells = rows[next_row_index].cells
                    unique_targets = unique_cell_indexes(next_row_cells)
                    preferred_indexes = [cell_index] if cell_index in unique_targets else []
                    preferred_indexes.extend(index for index in unique_targets if index not in preferred_indexes)
                    for target_cell_index in preferred_indexes:
                        if is_empty(next_row_cells[target_cell_index].text):
                            location = DocumentLocation("table", table_index, next_row_index, target_cell_index)
                            target = AnswerTarget(location, "replace")
                            yield make_candidate(label, category, confidence, target, "next_row_empty_cell")
                            break


def iter_paragraph_candidates(document: Any) -> Iterable[FieldCandidate]:
    paragraphs = document.paragraphs
    for paragraph_index, paragraph in enumerate(paragraphs):
        label = visible_text(paragraph.text)
        if not label:
            continue

        category, confidence = map_label(label)

        if is_probable_section_heading(label, label):
            continue

        if CHECKBOX_MARK_PATTERN.search(label):
            checkbox_category, checkbox_confidence, context_label = map_checkbox(label)
            segments = checkbox_option_segments(label)
            if not segments:
                segments = [(0, strip_checkbox_marks(label))]

            for checkbox_index, option in segments:
                option_label = checkbox_candidate_label(label, option, context_label)
                location = DocumentLocation(
                    "paragraph",
                    paragraph_index,
                    paragraphIndex=paragraph_index,
                    checkboxIndex=checkbox_index,
                )
                target = AnswerTarget(location, "checkbox")
                yield make_candidate(option_label, checkbox_category, checkbox_confidence, target, "checkbox_group")
            continue

        if label.endswith(":"):
            location = DocumentLocation("paragraph", paragraph_index, paragraphIndex=paragraph_index)
            target = AnswerTarget(location, "append_after_colon")
            yield make_candidate(label, category, confidence, target, "paragraph_after_colon")
            continue

        next_index = paragraph_index + 1
        if next_index < len(paragraphs) and is_empty(paragraphs[next_index].text):
            strategy: DetectionStrategy = "question_followed_by_blank_row" if label.endswith("?") else "next_empty_paragraph"
            location = DocumentLocation("paragraph", next_index, paragraphIndex=next_index)
            target = AnswerTarget(location, "replace")
            yield make_candidate(label, category, confidence, target, strategy)


def block_snapshot(document: Any) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    for index, table in enumerate(document.tables):
        blocks.append(
            {
                "type": "table",
                "index": index,
                "rows": [[visible_text(cell.text) for cell in row.cells] for row in table.rows],
            }
        )
    for index, paragraph in enumerate(document.paragraphs):
        text = visible_text(paragraph.text)
        if text:
            blocks.append({"type": "paragraph", "index": index, "text": text})
    return blocks


def dedupe_candidates(candidates: Iterable[FieldCandidate]) -> list[FieldCandidate]:
    seen_targets: set[str] = set()
    seen_semantic: set[str] = set()
    results: list[FieldCandidate] = []

    for candidate in candidates:
        if not should_keep_candidate(candidate):
            continue

        target_key = json.dumps(asdict(candidate.answerTarget.location), sort_keys=True)
        if target_key in seen_targets:
            continue

        location = candidate.answerTarget.location
        semantic_key = "|".join(
            [
                candidate.normalizedLabel,
                candidate.category,
                location.blockType,
                str(location.blockIndex),
                str(location.rowIndex),
                str(location.cellIndex),
                str(location.checkboxIndex),
                candidate.detectionStrategy,
                candidate.answerTarget.mode,
            ]
        )
        if semantic_key in seen_semantic:
            continue

        seen_targets.add(target_key)
        seen_semantic.add(semantic_key)
        results.append(candidate)

    return results


def analyze(input_path: Path) -> dict[str, Any]:
    document = Document(input_path)
    candidates = dedupe_candidates([*iter_table_candidates(document), *iter_paragraph_candidates(document)])
    return {
        "blocks": block_snapshot(document),
        "candidates": [asdict(candidate) for candidate in candidates],
    }


def set_paragraph_text(paragraph: Any, text: str) -> None:
    paragraph.text = text


def set_cell_text(cell: Any, text: str) -> None:
    if cell.paragraphs:
        set_paragraph_text(cell.paragraphs[0], text)
        for extra in cell.paragraphs[1:]:
            set_paragraph_text(extra, "")
    else:
        cell.text = text


def check_checkbox_text(text: str, checkbox_index: int | None) -> str:
    target_index = checkbox_index if checkbox_index is not None else 0
    current_index = -1

    def replace_mark(match: re.Match[str]) -> str:
        nonlocal current_index
        current_index += 1
        return "☑" if current_index == target_index else match.group(0)

    return CHECKBOX_MARK_PATTERN.sub(replace_mark, text)


def fill_target(document: Any, target: dict[str, Any], answer: str) -> None:
    location = target["location"]
    mode = target["mode"]
    block_type = location["blockType"]
    checkbox_index = location.get("checkboxIndex")

    if block_type == "table":
        cell = document.tables[location["blockIndex"]].rows[location["rowIndex"]].cells[location["cellIndex"]]
        if mode == "checkbox":
            cell.text = check_checkbox_text(cell.text, checkbox_index)
        else:
            set_cell_text(cell, answer)
        return

    paragraph = document.paragraphs[location["paragraphIndex"]]
    if mode == "append_after_colon":
        prefix = paragraph.text.rstrip()
        separator = " " if prefix.endswith(":") else ": "
        set_paragraph_text(paragraph, f"{prefix}{separator}{answer}".strip())
    elif mode == "checkbox":
        set_paragraph_text(paragraph, check_checkbox_text(paragraph.text, checkbox_index))
    else:
        set_paragraph_text(paragraph, answer)


def fill(input_path: Path, output_path: Path, mappings_path: Path) -> dict[str, Any]:
    document = Document(input_path)
    mappings = json.loads(mappings_path.read_text(encoding="utf-8"))
    filled = 0

    for mapping in mappings:
        if not mapping.get("approved") or mapping.get("skipped"):
            continue
        answer = str(mapping.get("answer", "")).strip()
        if not answer:
            continue
        fill_target(document, mapping["answerTarget"], answer)
        filled += 1

    document.save(output_path)
    return {"filledCount": filled}


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: smart_fields.py analyze input.docx | fill input.docx output.docx mappings.json", file=sys.stderr)
        return 1

    command = sys.argv[1]
    if command == "analyze":
        payload = analyze(Path(sys.argv[2]))
    elif command == "fill" and len(sys.argv) >= 5:
        payload = fill(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
    else:
        print("Invalid command.", file=sys.stderr)
        return 1

    print(json.dumps(payload, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
