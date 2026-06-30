export type PlaceholderValues = Record<string, string | number | boolean | null | undefined>;

const PLACEHOLDER_PATTERN = /{{\s*([a-zA-Z0-9_.-]+)\s*}}/g;

export function detectPlaceholders(text: string): string[] {
  const placeholders = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = PLACEHOLDER_PATTERN.exec(text)) !== null) {
    placeholders.add(match[1]);
  }

  return [...placeholders].sort();
}

export function stringifyPlaceholderValue(value: PlaceholderValues[string]): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  return String(value);
}

export function replacePlaceholders(text: string, values: PlaceholderValues): string {
  return text.replace(PLACEHOLDER_PATTERN, (_, key: string) => stringifyPlaceholderValue(values[key]));
}
