import { classifyQuestion, isSensitiveCategory } from "@lamar/core";
import type { AiProvider, ClassifyQuestionInput, ExtractCvFactsInput, GenerateAnswerInput } from "./provider";

function normalizeLine(line: string) {
  return line.trim().replace(/\s+/g, " ");
}

function unique(values: string[]) {
  const seen = new Set<string>();
  const results: string[] = [];

  for (const value of values) {
    const trimmed = value.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      results.push(trimmed);
    }
  }

  return results;
}

function splitList(value: string) {
  return unique(
    value
      .replace(/^[^:：-]+[:：-]\s*/, "")
      .split(/[,;|•]/)
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function yearRange(line: string) {
  const years = [...line.matchAll(/\b(19|20)\d{2}\b/g)].map((match) => match[0]);
  return {
    startYear: years[0] ?? "",
    endYear: years[1] ?? ""
  };
}

function dateRange(line: string) {
  const years = yearRange(line);
  return {
    startDate: years.startYear ? `${years.startYear}-01-01` : "",
    endDate: years.endYear ? `${years.endYear}-01-01` : ""
  };
}

function looksLikeName(line: string) {
  if (/[0-9@]/.test(line)) {
    return false;
  }

  if (/(curriculum|vitae|resume|cv|profile|portfolio|developer|engineer|student|university|universitas)/i.test(line)) {
    return false;
  }

  const words = line.split(/\s+/).filter(Boolean);
  return words.length >= 2 && words.length <= 5;
}

function cleanBullet(line: string) {
  return line.replace(/^[-*•]\s*/, "").trim();
}

export class MockAiProvider implements AiProvider {
  async generateAnswer(input: GenerateAnswerInput) {
    const firstEvidence = input.context[0];

    if (!firstEvidence) {
      return {
        answer: "NEEDS_USER_INPUT",
        confidence: "low" as const,
        requiresUserReview: true,
        evidence: []
      };
    }

    return {
      answer: firstEvidence.summary,
      confidence: firstEvidence.sourceType === "cv" ? ("medium" as const) : ("high" as const),
      requiresUserReview: isSensitiveCategory(input.category),
      evidence: input.context
    };
  }

  async extractCvFacts(input: ExtractCvFactsInput) {
    const lines = input.rawText
      .split(/\r?\n/)
      .map(normalizeLine)
      .filter(Boolean);
    const joined = lines.join("\n");
    const email = joined.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
    const phone =
      joined.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0]?.replace(/\s+/g, " ").trim() ?? "";
    const nameLine = lines.find(looksLikeName) ?? "";
    const headline =
      lines.find((line) => line !== nameLine && /(developer|engineer|designer|analyst|staff|specialist|manager|student)/i.test(line)) ??
      "";

    const skills: Array<{ name: string; category: string }> = [];
    const education: Array<{ institution: string; degree: string; major: string; startYear: string; endYear: string }> = [];
    const experiences: Array<{ company: string; role: string; description: string; startDate: string; endDate: string }> = [];
    const projects: Array<{ name: string; description: string; techStack: string; role: string }> = [];

    for (const line of lines) {
      const cleaned = cleanBullet(line);

      if (/(skills?|keahlian|technical skills?|tech stack|tools?)\s*[:：-]/i.test(cleaned)) {
        for (const skill of splitList(cleaned)) {
          skills.push({
            name: skill,
            category: /language|bahasa/i.test(cleaned) ? "Language" : "Technical"
          });
        }
        continue;
      }

      if (/(languages?|bahasa)\s*[:：-]/i.test(cleaned)) {
        for (const skill of splitList(cleaned)) {
          skills.push({
            name: skill,
            category: "Language"
          });
        }
        continue;
      }

      if (/(universit|university|institute|institut|politeknik|college|school|\bsma\b|\bsmk\b)/i.test(cleaned)) {
        const years = yearRange(cleaned);
        const [institutionPart, majorPart] = cleaned.split(/\s[-–—]\s/);
        education.push({
          institution: institutionPart.trim(),
          degree: /(bachelor|sarjana|s1)/i.test(cleaned) ? "Bachelor" : "",
          major: majorPart?.replace(/\b(19|20)\d{2}\b/g, "").trim() ?? "",
          startYear: years.startYear,
          endYear: years.endYear
        });
        continue;
      }

      const atMatch = cleaned.match(/^(.+?)\s+(?:at|di)\s+(.+?)(?:\s[-–—]\s(.+))?$/i);
      if (atMatch && /(developer|engineer|designer|analyst|staff|intern|manager|specialist)/i.test(atMatch[1])) {
        const dates = dateRange(atMatch[3] ?? "");
        experiences.push({
          role: atMatch[1].trim(),
          company: atMatch[2].trim(),
          description: "",
          startDate: dates.startDate,
          endDate: dates.endDate
        });
        continue;
      }

      if (/^(project|proyek|portfolio)\s*[:：-]/i.test(cleaned)) {
        const content = cleaned.replace(/^(project|proyek|portfolio)\s*[:：-]\s*/i, "");
        const [name, techStack = ""] = content.split(/\s[-–—]\s/);
        projects.push({
          name: name.trim(),
          description: content.trim(),
          techStack: techStack.trim(),
          role: ""
        });
      }
    }

    const warnings = [];
    if (lines.length === 0) {
      warnings.push("No CV text was available for extraction.");
    }

    if (!email) {
      warnings.push("No email address was detected.");
    }

    return {
      facts: {
        personal: {
          fullName: nameLine,
          headline,
          email,
          phone,
          address: ""
        },
        education,
        experiences,
        projects,
        skills: unique(skills.map((skill) => `${skill.name}|${skill.category}`)).map((value) => {
          const [name, category] = value.split("|");
          return { name, category };
        }),
        warnings,
        sourceSummary: `Mock extraction from ${lines.length} CV text lines.`
      }
    };
  }

  async classifyQuestion(input: ClassifyQuestionInput) {
    return {
      category: classifyQuestion(input.question)
    };
  }
}
