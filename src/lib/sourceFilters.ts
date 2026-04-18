import { getSourceMetadata } from "./sourceMetadata";

export type SourceQuickSelectValue = "custom" | "all" | "2014" | "2024" | "clear";

export function getSourceOptions(sources: Iterable<string>) {
  return Array.from(new Set(Array.from(sources).filter(Boolean))).sort((left, right) => {
    const leftMeta = getSourceMetadata(left);
    const rightMeta = getSourceMetadata(right);
    return leftMeta.full.localeCompare(rightMeta.full) || leftMeta.abbreviation.localeCompare(rightMeta.abbreviation);
  });
}

export function getQuickSelectedSources(availableSources: string[], preset: Exclude<SourceQuickSelectValue, "custom">) {
  if (preset === "clear") {
    return [];
  }

  if (preset === "all") {
    return [...availableSources];
  }

  return availableSources.filter((source) => (preset === "2024" ? is2024Source(source) : !is2024Source(source)));
}

export function getSourceQuickSelectValue(availableSources: string[], selectedSources: string[]): SourceQuickSelectValue {
  if (!selectedSources.length) {
    return "clear";
  }

  const sortedSelected = [...selectedSources].sort();
  const sortedAll = [...availableSources].sort();
  const sorted2014 = [...getQuickSelectedSources(availableSources, "2014")].sort();
  const sorted2024 = [...getQuickSelectedSources(availableSources, "2024")].sort();

  if (arraysEqual(sortedSelected, sortedAll)) {
    return "all";
  }

  if (sorted2014.length && arraysEqual(sortedSelected, sorted2014)) {
    return "2014";
  }

  if (sorted2024.length && arraysEqual(sortedSelected, sorted2024)) {
    return "2024";
  }

  return "custom";
}

export function is2024Source(source: string) {
  const metadata = getSourceMetadata(source);
  if (metadata.year != null) {
    return metadata.year >= 2024;
  }

  const normalized = source.trim().toUpperCase();
  return /^X[A-Z0-9]/.test(normalized) && normalized !== "XGE";
}

function arraysEqual(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
