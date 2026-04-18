const SOURCE_METADATA_BASES = [
  import.meta.env.VITE_5ETOOLS_BASE,
  "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main",
  "https://cdn.jsdelivr.net/gh/5etools-mirror-3/5etools-src@main",
  "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/master",
  "https://cdn.jsdelivr.net/gh/5etools-mirror-3/5etools-src@master",
  "https://5e.tools",
].filter((value, index, array): value is string => Boolean(value) && array.indexOf(value) === index);

export interface SourceMetadata {
  abbreviation: string;
  className: string;
  date: string | null;
  full: string;
  json: string;
  year: number | null;
}

let sourceMetadataCache: Record<string, SourceMetadata> | null = null;
let sourceMetadataPromise: Promise<Record<string, SourceMetadata>> | null = null;

export async function loadSourceMetadata() {
  if (sourceMetadataCache) {
    return sourceMetadataCache;
  }

  if (!sourceMetadataPromise) {
    sourceMetadataPromise = fetchParserSourceMetadata().then((metadata) => {
      sourceMetadataCache = metadata;
      return metadata;
    }).catch((error) => {
      sourceMetadataPromise = null;
      throw error;
    });
  }

  return sourceMetadataPromise;
}

export function getCachedSourceMetadata() {
  return sourceMetadataCache;
}

export function getSourceMetadata(source: string): SourceMetadata {
  const normalized = `${source ?? ""}`.trim();
  const cached = normalized ? sourceMetadataCache?.[normalized] : null;
  if (cached) {
    return cached;
  }

  return {
    abbreviation: normalized || "Unknown",
    className: sourceJsonToSourceClassname(normalized || "unknown"),
    date: null,
    full: normalized || "Unknown Source",
    json: normalized,
    year: inferSourceYear(normalized),
  };
}

export function sourceJsonToAbv(source: string) {
  return getSourceMetadata(source).abbreviation;
}

export function sourceJsonToFull(source: string) {
  return getSourceMetadata(source).full;
}

export function sourceJsonToSourceClassname(source: string, { sourceJson = null }: { sourceJson?: string | null } = {}) {
  const normalized = `${sourceJson ?? source ?? ""}`.trim() || "unknown";
  return `ve-source__${normalized.replace(/[^A-Za-z0-9-_]/g, "_")}`;
}

export function getNameAsIdentifier(name: string) {
  return slugifyStrict(name.replace(/(\w+)([\\|/])(\w+)/g, "$1-$3"));
}

function slugifyStrict(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function fetchParserSourceMetadata() {
  const parserText = await fetchParserText();
  const { sourceAbv, sourceDate, sourceFull } = parseSourceMetadata(parserText);

  const keys = Array.from(new Set([...Object.keys(sourceFull), ...Object.keys(sourceAbv), ...Object.keys(sourceDate)])).sort();
  return Object.fromEntries(
    keys.map((key) => {
      const date = sourceDate[key] ?? null;
      return [
        key,
        {
          abbreviation: (sourceAbv[key] ?? key).replace(/'/g, "\u2019"),
          className: sourceJsonToSourceClassname(key),
          date,
          full: (sourceFull[key] ?? key).replace(/'/g, "\u2019"),
          json: key,
          year: date ? Number.parseInt(date.slice(0, 4), 10) || null : inferSourceYear(key),
        } satisfies SourceMetadata,
      ];
    }),
  );
}

async function fetchParserText() {
  const failures: string[] = [];

  for (const base of SOURCE_METADATA_BASES) {
    try {
      const response = await fetch(`${base}/js/parser.js`, {
        credentials: "omit",
        mode: "cors",
      });

      if (!response.ok) {
        failures.push(`${base}/js/parser.js -> ${response.status}`);
        continue;
      }

      return response.text();
    } catch (error) {
      failures.push(`${base}/js/parser.js -> ${error instanceof Error ? error.message : "NetworkError"}`);
    }
  }

  throw new Error(`Failed to fetch parser.js. Tried: ${failures.join(" ; ")}`);
}

function parseSourceMetadata(parserText: string) {
  const parserState: Record<string, unknown> = {
    SOURCE_JSON_TO_ABV: {},
    SOURCE_JSON_TO_DATE: {},
    SOURCE_JSON_TO_FULL: {},
  };

  const sourceFull = parserState.SOURCE_JSON_TO_FULL as Record<string, string>;
  const sourceAbv = parserState.SOURCE_JSON_TO_ABV as Record<string, string>;
  const sourceDate = parserState.SOURCE_JSON_TO_DATE as Record<string, string>;

  const lines = parserText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();

    const constantMatch = trimmed.match(/^Parser\.([A-Za-z0-9_]+)\s*=\s*(.+?);(?:\s*\/\/.*)?$/);
    if (constantMatch && !constantMatch[1].startsWith("SOURCE_JSON_TO_")) {
      const [, key, expression] = constantMatch;
      if (!key.startsWith("SRC_") && !/_NAME$/.test(key) && !/_PREFIX$/.test(key)) {
        continue;
      }

      const resolved = evaluateParserExpression(expression, parserState);
      if (typeof resolved === "string") {
        parserState[key] = resolved;
      }
      continue;
    }

    const sourceMatch = trimmed.match(/^Parser\.SOURCE_JSON_TO_(FULL|ABV|DATE)\[Parser\.([A-Za-z0-9_]+)\]\s*=\s*(.+?);(?:\s*\/\/.*)?$/);
    if (!sourceMatch) {
      continue;
    }

    const [, kind, sourceKeyRef, expression] = sourceMatch;
    const sourceKey = parserState[sourceKeyRef];
    if (typeof sourceKey !== "string") {
      continue;
    }

    const resolved = evaluateParserExpression(expression, parserState);
    if (typeof resolved !== "string") {
      continue;
    }

    if (kind === "FULL") {
      sourceFull[sourceKey] = resolved;
    } else if (kind === "ABV") {
      sourceAbv[sourceKey] = resolved;
    } else {
      sourceDate[sourceKey] = resolved;
    }
  }

  return {
    sourceAbv,
    sourceDate,
    sourceFull,
  };
}

function evaluateParserExpression(expression: string, parserState: Record<string, unknown>) {
  try {
    return Function("Parser", `"use strict"; return (${expression});`)({
      ...parserState,
      SOURCE_JSON_TO_ABV: { ...(parserState.SOURCE_JSON_TO_ABV as Record<string, string>) },
      SOURCE_JSON_TO_DATE: { ...(parserState.SOURCE_JSON_TO_DATE as Record<string, string>) },
      SOURCE_JSON_TO_FULL: { ...(parserState.SOURCE_JSON_TO_FULL as Record<string, string>) },
    });
  } catch {
    return null;
  }
}

function inferSourceYear(source: string) {
  const normalized = source.trim().toUpperCase();
  if (/^X[A-Z0-9]/.test(normalized) && normalized !== "XGE") {
    return 2024;
  }
  return null;
}
