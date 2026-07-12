import { formFillTargets, type FormFillTarget, type SmartAnswerTarget } from "./form-manifest";

export type SmartCandidate = {
  id: string;
  labelText: string;
  category: string;
  confidence: "high" | "medium" | "low";
  isSensitive: boolean;
  suggestedAnswer: string;
  answerTarget: SmartAnswerTarget;
};

export type ApprovedTarget = {
  target: FormFillTarget;
  candidate?: SmartCandidate;
  id: string;
  answer: string;
  answerTarget: SmartAnswerTarget;
};

export function buildFullManifestMappings(candidates: SmartCandidate[]) {
  const selectedTargets = formFillTargets.map((target) => resolveTarget(target, candidates));
  const approvedDetectedIds = new Set(
    selectedTargets.flatMap((item) => (!item.id.startsWith("override:") && item.candidate ? [item.candidate.id] : []))
  );
  const syntheticMappings = selectedTargets.filter((item) => item.id.startsWith("override:")).map(mappingFor);
  const mappings = candidates.map((candidate) => {
    const selected = selectedTargets.find((item) => item.id === candidate.id);
    return {
      id: candidate.id,
      answer: selected?.answer ?? candidate.suggestedAnswer ?? "",
      approved: approvedDetectedIds.has(candidate.id),
      skipped: !approvedDetectedIds.has(candidate.id),
      answerTarget: candidate.answerTarget
    };
  }).concat(syntheticMappings);
  const approvedMappings = mappings.filter((mapping) => mapping.approved && !mapping.skipped && mapping.answer.trim());

  return {
    selectedTargets,
    approvedDetectedIds,
    mappings,
    approvedMappings
  };
}

function manifestAnswer(target: FormFillTarget, candidate?: SmartCandidate) {
  const answer = target.answer ?? candidate?.suggestedAnswer ?? target.expectedText;
  return answer.trim();
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function resolveTarget(target: FormFillTarget, candidates: SmartCandidate[]): ApprovedTarget {
  const candidate = target.match ? candidates.find((item) => target.match?.(item)) : undefined;

  if (!candidate && !target.answerTargetOverride) {
    throw new Error(`Expected smart field candidate or override for ${target.name}`);
  }

  const answer = manifestAnswer(target, candidate);
  if (!answer) {
    throw new Error(`Expected non-empty answer for ${target.name}`);
  }

  const usesOverride = Boolean(target.answerTargetOverride);

  return {
    target,
    candidate,
    id: usesOverride ? `override:${slug(target.name)}` : (candidate as SmartCandidate).id,
    answer,
    answerTarget: target.answerTargetOverride ?? (candidate as SmartCandidate).answerTarget
  };
}

function mappingFor(target: ApprovedTarget) {
  return {
    id: target.id,
    answer: target.answer,
    approved: true,
    skipped: false,
    answerTarget: target.answerTarget
  };
}
