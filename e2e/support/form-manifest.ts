export type DocumentLocation = {
  blockType: "table" | "paragraph";
  blockIndex: number;
  rowIndex?: number | null;
  cellIndex?: number | null;
  paragraphIndex?: number | null;
  checkboxIndex?: number | null;
};

export type SmartAnswerTarget = {
  location: DocumentLocation;
  mode: "replace" | "append_after_colon" | "checkbox";
};

export type SmartFieldSuggestion = {
  id: string;
  labelText: string;
  category: string;
  suggestedAnswer: string;
  answerTarget: SmartAnswerTarget;
};

export type FormFillSource = "cv" | "profile_seed" | "answer_bank" | "manual_seed";

export type FormFillTarget = {
  name: string;
  expectedText: string;
  source: FormFillSource;
  answer?: string;
  required?: boolean;
  answerTargetOverride?: SmartAnswerTarget;
  match?: (candidate: SmartFieldSuggestion) => boolean;
};

export type SkippedFormTarget = {
  name: string;
  skipReason: "skip_non_text" | "skip_not_applicable";
};

function normalized(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function labelIncludes(candidate: SmartFieldSuggestion, text: string) {
  return normalized(candidate.labelText).includes(normalized(text));
}

function tableCell(blockIndex: number, rowIndex: number, cellIndex: number): SmartAnswerTarget {
  return {
    location: {
      blockType: "table",
      blockIndex,
      rowIndex,
      cellIndex
    },
    mode: "replace"
  };
}

function checkbox(blockIndex: number, rowIndex: number, cellIndex: number, checkboxIndex = 0): SmartAnswerTarget {
  return {
    location: {
      blockType: "table",
      blockIndex,
      rowIndex,
      cellIndex,
      checkboxIndex
    },
    mode: "checkbox"
  };
}

function target(
  name: string,
  source: FormFillSource,
  answer: string,
  answerTargetOverride: SmartAnswerTarget,
  expectedText = answer
): FormFillTarget {
  return {
    name,
    source,
    answer,
    expectedText,
    answerTargetOverride
  };
}

function rowTargets(
  prefix: string,
  source: FormFillSource,
  blockIndex: number,
  rowIndex: number,
  values: Array<{ label: string; cellIndex: number; answer: string }>
): FormFillTarget[] {
  return values.map((value) => target(`${prefix} ${value.label}`, source, value.answer, tableCell(blockIndex, rowIndex, value.cellIndex)));
}

const notApplicable = "Tidak ada";
const notProvided = "Tidak dicantumkan";

const formalEducationRows = [
  { row: 1, level: "SD", school: "SD Negeri 1 Kudus", location: "Kudus", major: "-", year: "2013", score: "-" },
  { row: 2, level: "SMP", school: "SMP Negeri 1 Kudus", location: "Kudus", major: "-", year: "2016", score: "-" },
  { row: 3, level: "SMA", school: "SMA Negeri 1 Kudus", location: "Kudus", major: "IPA", year: "2019", score: "-" },
  { row: 4, level: "Diploma", school: notApplicable, location: "-", major: "-", year: "-", score: "-" },
  { row: 5, level: "Sarjana", school: "Universitas Muria Kudus", location: "Kudus", major: "Teknik Informatika", year: "2023", score: "3.50" },
  { row: 6, level: "Magister", school: notApplicable, location: "-", major: "-", year: "-", score: "-" },
  { row: 7, level: "Doktor", school: notApplicable, location: "-", major: "-", year: "-", score: "-" }
];

const nonFormalRows = [
  { row: 1, course: "Dicoding Backend Developer", institution: "Dicoding", period: "2024", certification: "Sertifikat" },
  { row: 2, course: notApplicable, institution: "-", period: "-", certification: "-" },
  { row: 3, course: notApplicable, institution: "-", period: "-", certification: "-" },
  { row: 4, course: notApplicable, institution: "-", period: "-", certification: "-" }
];

const familyRows = [
  { row: 1, relation: "Diri sendiri", name: "Mohammad Noor Wahid", age: "25", gender: "L", address: "Kudus, Jawa Tengah", occupation: "Web Developer" },
  { row: 2, relation: "Ayah", name: notProvided, age: "-", gender: "L", address: "Kudus, Jawa Tengah", occupation: notProvided },
  { row: 3, relation: "Ibu", name: notProvided, age: "-", gender: "P", address: "Kudus, Jawa Tengah", occupation: notProvided },
  { row: 4, relation: notApplicable, name: "-", age: "-", gender: "-", address: "-", occupation: "-" }
];

const skillRows = [
  { row: 2, language: "Indonesia", languageLevel: "Aktif", software: "Node.js, Laravel", softwareLevel: "Mahir" },
  { row: 3, language: "Inggris", languageLevel: "Menengah", software: "Go, TypeScript", softwareLevel: "Mahir" },
  { row: 4, language: "-", languageLevel: "-", software: "React, MySQL, PostgreSQL", softwareLevel: "Mahir" },
  { row: 5, language: "-", languageLevel: "-", software: "Git, REST API", softwareLevel: "Mahir" }
];

const organizationRows = [
  { row: 1, name: notApplicable, role: "-", year: "-" },
  { row: 2, name: notApplicable, role: "-", year: "-" },
  { row: 3, name: notApplicable, role: "-", year: "-" },
  { row: 4, name: notApplicable, role: "-", year: "-" }
];

const experienceBlocks = [
  {
    block: 8,
    prefix: "experience 1",
    company: "Buroq Sakti",
    business: "Teknologi Informasi",
    location: "Kediri",
    role: "Web Developer",
    joined: "Mei 2024",
    ended: "Sekarang",
    salary: "Dapat didiskusikan",
    reason: "Masih bekerja",
    description: "Mengembangkan backend, API, sistem data, monitoring, keamanan aplikasi, dan modul analitik internal.",
    structure: "Bekerja di bawah koordinasi tim teknologi dan operasional."
  },
  {
    block: 9,
    prefix: "experience 2",
    company: "Buroq Sakti",
    business: "Teknologi Informasi",
    location: "Kediri",
    role: "Customer Service Magang",
    joined: "Jan 2022",
    ended: "Apr 2024",
    salary: "-",
    reason: "Selesai masa magang",
    description: "Membantu aktivasi akun, kendala teknis pengguna, konfirmasi operasional, dan update landing page.",
    structure: "Mendukung tim customer service dan operasional."
  },
  {
    block: 10,
    prefix: "experience 3",
    company: "Toko POS",
    business: "Project Point-of-Sale",
    location: "Kudus",
    role: "Backend Developer",
    joined: "Jan 2025",
    ended: "Sekarang",
    salary: "-",
    reason: "Project berjalan",
    description: "Merancang dan mengembangkan sistem POS dengan modul transaksi, inventaris, laporan, dan manajemen pengguna.",
    structure: "Project mandiri dengan koordinasi kebutuhan operasional."
  }
];

const referenceRows = [
  { row: 1, name: "Referensi tersedia bila diminta", relation: "Profesional", phone: "+62 813 3584 3507", company: "Buroq Sakti" },
  { row: 2, name: notApplicable, relation: "-", phone: "-", company: "-" },
  { row: 3, name: notApplicable, relation: "-", phone: "-", company: "-" },
  { row: 4, name: notApplicable, relation: "-", phone: "-", company: "-" }
];

export const skippedFormTargets: SkippedFormTarget[] = [
  {
    name: "pas photo 3x4",
    skipReason: "skip_non_text"
  }
];

export const formFillTargets: FormFillTarget[] = [
  {
    name: "position applied",
    expectedText: "Backend Developer",
    source: "manual_seed",
    answer: "Backend Developer",
    match: (candidate) => candidate.category === "positionApplied",
    answerTargetOverride: tableCell(1, 0, 1)
  },
  {
    name: "full name",
    expectedText: "MOHAMMAD NOOR WAHID",
    source: "cv",
    match: (candidate) => candidate.category === "fullName",
    answerTargetOverride: tableCell(2, 1, 0)
  },
  target("religion Islam checkbox", "manual_seed", "checked", checkbox(2, 1, 4), "☑ISLAM"),
  target("marital single checkbox", "manual_seed", "checked", checkbox(2, 1, 8), "☑LAJANG"),
  target("birth place", "manual_seed", "Kudus", tableCell(2, 3, 1)),
  target("gender male checkbox", "manual_seed", "checked", checkbox(2, 3, 3), "☑ LAKI - LAKI"),
  {
    name: "birth date",
    expectedText: "17 Agustus 1999",
    source: "manual_seed",
    answer: "17 Agustus 1999",
    match: (candidate) => candidate.category === "birthDate",
    answerTargetOverride: tableCell(2, 4, 1)
  },
  {
    name: "id number",
    expectedText: "3276010101900001",
    source: "manual_seed",
    answer: "3276010101900001",
    match: (candidate) => candidate.category === "idNumber",
    answerTargetOverride: tableCell(2, 5, 1)
  },
  target("SIM A number", "manual_seed", "A 1234 NWH", tableCell(2, 6, 2)),
  target("vehicle own checkbox", "manual_seed", "checked", checkbox(2, 6, 4), "☑ MILIK SENDIRI"),
  target("SIM C number", "manual_seed", "C 1234 NWH", tableCell(2, 7, 2)),
  target("KTP address", "profile_seed", "Kudus, Jawa Tengah", tableCell(2, 9, 0)),
  target("domicile address", "profile_seed", "Kudus, Jawa Tengah", tableCell(2, 9, 4)),
  {
    name: "email",
    expectedText: "noorwahid717@gmail.com",
    source: "cv",
    match: (candidate) => candidate.category === "email",
    answerTargetOverride: tableCell(2, 11, 0)
  },
  {
    name: "phone 1",
    expectedText: "+62 813 3584 3507",
    source: "cv",
    match: (candidate) => candidate.category === "phone" && labelIncludes(candidate, "HANPHONE 1"),
    answerTargetOverride: tableCell(2, 11, 4)
  },
  target("phone 2", "manual_seed", "-", tableCell(2, 11, 6)),
  ...formalEducationRows.flatMap((row) =>
    rowTargets(`formal education ${row.level}`, "manual_seed", 3, row.row, [
      { label: "school", cellIndex: 1, answer: row.school },
      { label: "location", cellIndex: 2, answer: row.location },
      { label: "major", cellIndex: 3, answer: row.major },
      { label: "graduation", cellIndex: 4, answer: row.year },
      { label: "score", cellIndex: 5, answer: row.score }
    ])
  ),
  ...nonFormalRows.flatMap((row) =>
    rowTargets(`non formal education row ${row.row}`, "manual_seed", 4, row.row, [
      { label: "course", cellIndex: 0, answer: row.course },
      { label: "institution", cellIndex: 1, answer: row.institution },
      { label: "period", cellIndex: 2, answer: row.period },
      { label: "certification", cellIndex: 3, answer: row.certification }
    ])
  ),
  ...familyRows.flatMap((row) =>
    rowTargets(`family row ${row.row}`, "manual_seed", 5, row.row, [
      { label: "relation", cellIndex: 0, answer: row.relation },
      { label: "name", cellIndex: 1, answer: row.name },
      { label: "age", cellIndex: 2, answer: row.age },
      { label: "gender", cellIndex: 3, answer: row.gender },
      { label: "address", cellIndex: 4, answer: row.address },
      { label: "occupation", cellIndex: 5, answer: row.occupation }
    ])
  ),
  ...skillRows.flatMap((row) =>
    rowTargets(`skill row ${row.row}`, "profile_seed", 6, row.row, [
      { label: "language", cellIndex: 0, answer: row.language },
      { label: "language level", cellIndex: 1, answer: row.languageLevel },
      { label: "software", cellIndex: 2, answer: row.software },
      { label: "software level", cellIndex: 3, answer: row.softwareLevel }
    ])
  ),
  ...organizationRows.flatMap((row) =>
    rowTargets(`organization row ${row.row}`, "manual_seed", 7, row.row, [
      { label: "name", cellIndex: 0, answer: row.name },
      { label: "role", cellIndex: 1, answer: row.role },
      { label: "year", cellIndex: 2, answer: row.year }
    ])
  ),
  ...experienceBlocks.flatMap((experience) => [
    target(`${experience.prefix} company`, "cv", experience.company, tableCell(experience.block, 1, 0)),
    target(`${experience.prefix} business`, "manual_seed", experience.business, tableCell(experience.block, 1, 3)),
    target(`${experience.prefix} location`, "cv", experience.location, tableCell(experience.block, 1, 5)),
    target(`${experience.prefix} role`, "cv", experience.role, tableCell(experience.block, 1, 6)),
    target(`${experience.prefix} joined`, "cv", experience.joined, tableCell(experience.block, 3, 0)),
    target(`${experience.prefix} ended`, "cv", experience.ended, tableCell(experience.block, 3, 1)),
    target(`${experience.prefix} salary`, "manual_seed", experience.salary, tableCell(experience.block, 3, 2)),
    target(`${experience.prefix} reason`, "manual_seed", experience.reason, tableCell(experience.block, 3, 4)),
    target(`${experience.prefix} description`, "cv", experience.description, tableCell(experience.block, 5, 0)),
    target(`${experience.prefix} structure`, "manual_seed", experience.structure, tableCell(experience.block, 7, 0))
  ]),
  target("current remuneration", "manual_seed", "Dapat didiskusikan", tableCell(11, 1, 0)),
  target("expected remuneration", "profile_seed", "Dapat didiskusikan sesuai tanggung jawab posisi dan ketentuan perusahaan.", tableCell(11, 1, 1)),
  ...referenceRows.flatMap((row) =>
    rowTargets(`reference row ${row.row}`, "manual_seed", 12, row.row, [
      { label: "name", cellIndex: 0, answer: row.name },
      { label: "relation", cellIndex: 1, answer: row.relation },
      { label: "phone", cellIndex: 2, answer: row.phone },
      { label: "company", cellIndex: 3, answer: row.company }
    ])
  ),
  target("company application history", "answer_bank", "Saya belum pernah melamar di perusahaan ini sebelumnya.", tableCell(13, 1, 0)),
  target(
    "current applications",
    "answer_bank",
    "Saya sedang terbuka untuk peluang kerja yang sesuai dengan pengalaman saya sebagai Backend dan Full Stack Developer.",
    tableCell(13, 3, 0)
  ),
  {
    name: "contract status",
    expectedText: "Saya tidak sedang terikat kontrak kerja yang menghalangi proses penerimaan kerja.",
    source: "profile_seed",
    match: (candidate) => candidate.category === "contract_status",
    answerTargetOverride: tableCell(13, 5, 0)
  },
  {
    name: "part-time status",
    expectedText: "Saya tidak memiliki pekerjaan part-time yang mengganggu komitmen kerja utama.",
    source: "profile_seed",
    match: (candidate) => candidate.category === "part_time_work",
    answerTargetOverride: tableCell(13, 7, 0)
  },
  target(
    "company friend or relative",
    "answer_bank",
    "Saat ini saya tidak memiliki teman atau saudara yang bekerja di perusahaan ini.",
    tableCell(13, 9, 0)
  ),
  target("serious illness history", "answer_bank", "Tidak ada riwayat sakit keras atau perawatan intensif yang perlu saya laporkan.", tableCell(13, 11, 0)),
  target("accident history", "answer_bank", "Tidak ada riwayat kecelakaan yang berdampak pada kemampuan saya untuk bekerja.", tableCell(13, 13, 0)),
  {
    name: "legal history",
    expectedText: "Saya tidak pernah berurusan dengan polisi karena tindakan hukum tertentu.",
    source: "answer_bank",
    answer: "Saya tidak pernah berurusan dengan polisi karena tindakan hukum tertentu.",
    match: (candidate) => candidate.category === "legal_history",
    answerTargetOverride: tableCell(13, 15, 0)
  },
  {
    name: "relocation outside city",
    expectedText: "Saya bersedia mobile dan bertugas keluar kota jika dibutuhkan perusahaan.",
    source: "profile_seed",
    match: (candidate) => candidate.category === "relocation" && labelIncludes(candidate, "BERTUGAS KELUAR KOTA"),
    answerTargetOverride: tableCell(13, 17, 0)
  },
  target(
    "relocation Indonesia placement",
    "manual_seed",
    "Saya bersedia ditempatkan di seluruh daerah Indonesia, dengan preferensi area Jawa bila memungkinkan.",
    tableCell(13, 19, 0)
  ),
  {
    name: "availability",
    expectedText: "Saya dapat mulai bekerja setelah proses administrasi penerimaan selesai.",
    source: "profile_seed",
    match: (candidate) => candidate.category === "availability",
    answerTargetOverride: tableCell(13, 21, 0)
  }
];
