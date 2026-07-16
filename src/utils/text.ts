export function normalizeWhitespace(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeKey(value: string): string {
  return normalizeWhitespace(value).toLowerCase();
}

export function truncate(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return value.slice(0, maxChars).trimEnd() + "\n\n... (truncated)";
}

export function toSlug(value: string): string {
  return normalizeKey(value)
    .replace(/[^\p{L}\p{N}_]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export function splitKeywords(value: string): string[] {
  const stopWords = new Set([
    "the", "and", "for", "with", "how", "use", "using", "what", "are",
    "cách", "dùng", "với", "làm", "như", "thế", "nào", "trong",
  ]);

  return normalizeKey(value)
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .split(" ")
    .filter((word) => word.length > 2 && !stopWords.has(word));
}
