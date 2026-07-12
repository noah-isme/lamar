import type { APIRequestContext } from "@playwright/test";

export async function seedE2eProfile(request: APIRequestContext) {
  const response = await request.put("/api/profile", {
    data: {
      fullName: "MOHAMMAD NOOR WAHID",
      headline: "Programmer | Backend & Full Stack Developer",
      email: "noorwahid717@gmail.com",
      phone: "+62 813 3584 3507",
      address: "Kudus, Jawa Tengah",
      education: [
        {
          institution: "Universitas Muria Kudus",
          degree: "Sarjana",
          major: "Teknik Informatika",
          startYear: "2019",
          endYear: "2023"
        }
      ],
      experiences: [
        {
          company: "Buroq Sakti",
          role: "Web Developer",
          description: "Mengembangkan backend, API, sistem data, monitoring, dan modul analitik internal.",
          startDate: "2024-05-01",
          endDate: ""
        }
      ],
      projects: [
        {
          name: "Toko POS",
          description: "Sistem point-of-sale dengan Laravel, MySQL, modul transaksi, inventaris, laporan, dan manajemen pengguna.",
          techStack: "Laravel, MySQL, React",
          role: "Backend Developer"
        }
      ],
      skills: [
        { name: "Node.js", category: "Backend" },
        { name: "Laravel", category: "Backend" },
        { name: "Go", category: "Backend" },
        { name: "TypeScript", category: "Programming" },
        { name: "React", category: "Frontend" },
        { name: "MySQL", category: "Database" },
        { name: "PostgreSQL", category: "Database" }
      ],
      availability: "Saya dapat mulai bekerja setelah proses administrasi penerimaan selesai.",
      expectedSalary: "Dapat didiskusikan sesuai tanggung jawab posisi dan ketentuan perusahaan.",
      relocationPreference: "Saya bersedia mobile dan bertugas keluar kota jika dibutuhkan perusahaan.",
      currentEmployment: "Saat ini saya masih bekerja sebagai Web Developer dan terbuka untuk kesempatan yang sesuai.",
      contractStatus: "Saya tidak sedang terikat kontrak kerja yang menghalangi proses penerimaan kerja.",
      partTimeStatus: "Saya tidak memiliki pekerjaan part-time yang mengganggu komitmen kerja utama."
    }
  });

  if (!response.ok()) {
    throw new Error(`Failed to seed profile: ${await response.text()}`);
  }
}

export async function seedE2eAnswerBank(request: APIRequestContext) {
  const answers = [
    {
      question: "Apakah Anda pernah melamar di perusahaan ini?",
      answer: "Saya belum pernah melamar di perusahaan ini sebelumnya.",
      category: "company_history",
      isSensitive: false
    },
    {
      question: "Apakah Anda sedang melamar di perusahaan lain?",
      answer: "Saya sedang terbuka untuk peluang kerja yang sesuai dengan pengalaman saya sebagai Backend dan Full Stack Developer.",
      category: "current_employment",
      isSensitive: true
    },
    {
      question: "Apakah Anda pernah mengalami sakit keras atau perawatan intensif?",
      answer: "Tidak ada riwayat sakit keras atau perawatan intensif yang perlu saya laporkan.",
      category: "health_history",
      isSensitive: true
    },
    {
      question: "Apakah Anda pernah mengalami kecelakaan?",
      answer: "Tidak ada riwayat kecelakaan yang berdampak pada kemampuan saya untuk bekerja.",
      category: "health_history",
      isSensitive: true
    },
    {
      question: "Apakah Anda pernah berurusan dengan polisi karena tindakan tertentu?",
      answer: "Saya tidak pernah berurusan dengan polisi karena tindakan hukum tertentu.",
      category: "legal_history",
      isSensitive: true
    },
    {
      question: "Apakah Anda memiliki teman atau saudara yang bekerja di perusahaan ini?",
      answer: "Saat ini saya tidak memiliki teman atau saudara yang bekerja di perusahaan ini.",
      category: "reference_contact",
      isSensitive: true
    }
  ];

  for (const answer of answers) {
    const response = await request.post("/api/answer-bank", {
      data: answer
    });

    if (!response.ok()) {
      throw new Error(`Failed to seed answer bank item: ${await response.text()}`);
    }
  }
}
