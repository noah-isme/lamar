import type { QuestionCategory } from "./types";

const CATEGORY_PATTERNS: Array<{
  category: QuestionCategory;
  patterns: RegExp[];
}> = [
  {
    category: "legal_history",
    patterns: [
      /\b(police|criminal|crime|court|lawsuit|legal|convicted|arrested)\b/i,
      /\bberurusan dengan polisi\b/i,
      /\bpidana|kriminal|pengadilan|hukum\b/i
    ]
  },
  {
    category: "health_history",
    patterns: [
      /\b(illness|disease|medical|health|hospital|intensive care|disability)\b/i,
      /\b(sakit|penyakit|kesehatan|rumah sakit|rawat inap|disabilitas)\b/i
    ]
  },
  {
    category: "salary_expectation",
    patterns: [
      /\b(salary|compensation|expected pay|expected income)\b/i,
      /\b(gaji|upah|kompensasi|ekspektasi gaji)\b/i
    ]
  },
  {
    category: "relocation",
    patterns: [
      /\b(relocate|relocation|outside (the )?city|assigned outside)\b/i,
      /\b(ditempatkan di luar|relokasi|luar kota|bersedia ditempatkan)\b/i
    ]
  },
  {
    category: "contract_status",
    patterns: [
      /\b(contract|bond|bound by|non[- ]compete)\b/i,
      /\b(kontrak|ikatan kerja|terikat)\b/i
    ]
  },
  {
    category: "part_time_work",
    patterns: [
      /\b(part[- ]time|side job|freelance work)\b/i,
      /\b(paruh waktu|pekerjaan sampingan)\b/i
    ]
  },
  {
    category: "current_employment",
    patterns: [
      /\b(currently employed|current employer|applying to other companies|other companies)\b/i,
      /\b(sedang bekerja|perusahaan lain|melamar ke perusahaan lain)\b/i
    ]
  },
  {
    category: "company_history",
    patterns: [
      /\b(applied to this company|worked for this company|previously applied)\b/i,
      /\b(pernah melamar|pernah bekerja di perusahaan ini)\b/i
    ]
  },
  {
    category: "availability",
    patterns: [
      /\b(start working|available to start|availability|notice period|when can you start)\b/i,
      /\b(kapan mulai|mulai bekerja|ketersediaan|masa pemberitahuan)\b/i
    ]
  },
  {
    category: "technical_skill",
    patterns: [
      /\b(skill|technology|programming|framework|language|tool|stack)\b/i,
      /\b(keahlian|teknologi|pemrograman|bahasa pemrograman|alat)\b/i
    ]
  },
  {
    category: "project_experience",
    patterns: [
      /\b(project|portfolio|built|implemented|developed)\b/i,
      /\b(proyek|portofolio|membangun|mengembangkan)\b/i
    ]
  },
  {
    category: "work_experience",
    patterns: [
      /\b(work experience|employment history|previous role|responsibilities)\b/i,
      /\b(pengalaman kerja|riwayat kerja|tanggung jawab)\b/i
    ]
  },
  {
    category: "education",
    patterns: [
      /\b(education|degree|university|school|major|gpa)\b/i,
      /\b(pendidikan|gelar|universitas|sekolah|jurusan|ipk)\b/i
    ]
  },
  {
    category: "reference_contact",
    patterns: [
      /\b(reference|referee|emergency contact|contact person)\b/i,
      /\b(referensi|kontak darurat|narahubung)\b/i
    ]
  },
  {
    category: "personal_data",
    patterns: [
      /\b(full name|address|phone|email|birth|gender|marital|religion|national id|passport|license)\b/i,
      /\b(nama lengkap|alamat|telepon|lahir|jenis kelamin|status menikah|agama|ktp|paspor|sim)\b/i
    ]
  },
  {
    category: "strength_weakness",
    patterns: [
      /\b(strength|weakness|improve yourself|area for improvement)\b/i,
      /\b(kelebihan|kekurangan|kelemahan)\b/i
    ]
  },
  {
    category: "motivation",
    patterns: [
      /\b(why do you want|motivation|interested in|why should we hire)\b/i,
      /\b(motivasi|mengapa tertarik|kenapa tertarik)\b/i
    ]
  }
];

export function normalizeQuestion(question: string): string {
  return question.trim().replace(/\s+/g, " ").toLowerCase();
}

export function classifyQuestion(question: string): QuestionCategory {
  const normalized = normalizeQuestion(question);

  for (const { category, patterns } of CATEGORY_PATTERNS) {
    if (patterns.some((pattern) => pattern.test(normalized))) {
      return category;
    }
  }

  return "other";
}
