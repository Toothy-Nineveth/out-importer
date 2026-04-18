import type { FoundryActorJSON } from "../../specs/actor-schema";
import type {
  FiveEtoolsClass,
  FiveEtoolsClassFeature,
  FiveEtoolsOptionalFeature,
  FiveEtoolsSpell,
  FiveEtoolsSubclass,
} from "../../specs/5etools-schema";
import { getNameAsIdentifier } from "./sourceMetadata";

export const ABILITY_SCORE_LEVELS = [4, 8, 12, 16, 19] as const;
export const PREPARED_CLASS_IDENTIFIERS = new Set(["artificer", "cleric", "druid", "paladin"]);
export const SPELLBOOK_CLASS_IDENTIFIERS = new Set(["wizard"]);
export const DEFAULT_SUBCLASS_UNLOCK_LEVELS: Record<string, number> = {
  artificer: 3,
  barbarian: 3,
  bard: 3,
  cleric: 1,
  druid: 2,
  fighter: 3,
  monk: 3,
  paladin: 3,
  ranger: 3,
  rogue: 3,
  sorcerer: 1,
  warlock: 1,
  wizard: 2,
};

const HIGHEST_SPELL_LEVEL_BY_PROGRESSION: Record<SpellcastingProgression, number[]> = {
  "1/2": [0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5],
  "1/3": [0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5],
  artificer: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  full: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 9, 9],
  none: new Array(20).fill(0),
  pact: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
};

export type SpellcastingMode = "known" | "prepared" | "spellbook" | "none";
type SpellcastingProgression = NonNullable<FiveEtoolsClass["casterProgression"]> | "none";

export interface ParsedFeatureReference {
  className: string;
  classSource?: string;
  gainSubclassFeature: boolean;
  isSubclassFeature: boolean;
  level: number;
  name: string;
  source?: string;
  subclassShortName?: string;
  subclassSource?: string;
}

export interface SpellSelectionMeta {
  cantripDelta: number;
  cantripsKnownTotal: number | null;
  fixedSpellDelta: number[];
  maxPreparedSpells: number | null;
  spellLevelHigh: number;
  spellLevelLow: number;
  spellcastingMode: SpellcastingMode;
  spellsKnownDelta: number;
  spellsKnownTotal: number | null;
}

export interface OptionalFeatureChoiceGroup {
  count: number;
  featureType: string[];
  key: string;
  name: string;
  options: FiveEtoolsOptionalFeature[];
  totalKnown: number;
}

export interface AdditionalSpellReference {
  key: string;
  mode: "expanded" | "known" | "prepared" | "innate";
  name: string;
  source?: string;
}

export function toIdentifier(value: string) {
  return getNameAsIdentifier(value);
}

export function sortByNameThenSource(left: { name: string; source: string }, right: { name: string; source: string }) {
  return left.name.localeCompare(right.name) || left.source.localeCompare(right.source);
}

export function getActorTotalLevel(actor: FoundryActorJSON) {
  return actor.items
    .filter((item) => item.type === "class")
    .reduce((total, item) => total + Number((item.system as { levels?: number }).levels ?? 0), 0);
}

export function getClassKey(cls: FiveEtoolsClass) {
  return `${cls.name}|${cls.source}`;
}

export function getSubclassKey(subclass: FiveEtoolsSubclass) {
  return `${subclass.name}|${subclass.source}|${subclass.className}|${subclass.classSource}`;
}

export function getFeatureKey(feature: FiveEtoolsClassFeature) {
  return `${feature.name}|${feature.source}|${feature.className}|${feature.subclassShortName ?? ""}|${feature.level}`;
}

export function getOptionalFeatureKey(feature: FiveEtoolsOptionalFeature) {
  return `${feature.name}|${feature.source}`;
}

export function getSpellKey(spell: FiveEtoolsSpell) {
  return `${spell.name}|${spell.source}`;
}

export function getClassHitDiceFaces(cls: FiveEtoolsClass) {
  return typeof cls.hd?.faces === "number" ? cls.hd.faces : null;
}

export function getClassHitDiceCount(cls: FiveEtoolsClass) {
  return typeof cls.hd?.number === "number" ? cls.hd.number : null;
}

export function getClassHitDiceLabel(cls: FiveEtoolsClass) {
  const faces = getClassHitDiceFaces(cls);
  return faces ? `d${faces} hit die` : "Special class data";
}

export function isClassSupportedByWizard(cls: FiveEtoolsClass) {
  return getClassHitDiceCount(cls) !== null && getClassHitDiceFaces(cls) !== null;
}

export function matchesSourceFilter(source: string, selectedSources: string[]) {
  return !selectedSources.length || selectedSources.includes(source);
}

export function getSubclassUnlockLevel(cls: FiveEtoolsClass | null) {
  if (!cls) {
    return 99;
  }

  const explicit = (cls.classFeatures ?? [])
    .map((reference) => parseClassFeatureReference(reference))
    .flatMap((reference) => reference && reference.gainSubclassFeature ? [reference.level] : []);

  return explicit.length
    ? Math.min(...explicit)
    : DEFAULT_SUBCLASS_UNLOCK_LEVELS[toIdentifier(cls.name)] ?? 3;
}

export function getSpellcastingMode(cls: FiveEtoolsClass, subclass?: FiveEtoolsSubclass | null): SpellcastingMode {
  const identifier = toIdentifier(cls.name);
  if (SPELLBOOK_CLASS_IDENTIFIERS.has(identifier)) {
    return "spellbook";
  }
  if (
    PREPARED_CLASS_IDENTIFIERS.has(identifier)
    || Boolean(cls.preparedSpells)
    || Boolean(cls.preparedSpellsProgression?.length)
    || Boolean(subclass?.preparedSpells)
    || Boolean(subclass?.preparedSpellsProgression?.length)
  ) {
    return "prepared";
  }
  if (cls.casterProgression || subclass?.casterProgression || cls.spellcastingAbility || subclass?.spellcastingAbility) {
    return "known";
  }
  return "none";
}

export function getSpellSelectionMeta(args: {
  actorAbilityScores?: Partial<Record<string, number>>;
  currentLevel: number;
  selectedClass: FiveEtoolsClass;
  selectedSubclass?: FiveEtoolsSubclass | null;
  targetLevel: number;
}) {
  const {
    actorAbilityScores,
    currentLevel,
    selectedClass,
    selectedSubclass,
    targetLevel,
  } = args;

  const spellcastingMode = getSpellcastingMode(selectedClass, selectedSubclass);
  const cantripsKnownTotal = getMaxLearnedCantrips({ cls: selectedClass, sc: selectedSubclass, targetLevel });
  const spellsKnownTotal = spellcastingMode === "spellbook"
    ? getSpellbookSpellsKnownTotal(targetLevel)
    : getMaxKnownSpells({ cls: selectedClass, sc: selectedSubclass, targetLevel });
  const currentSpellsKnownTotal = spellcastingMode === "spellbook"
    ? getSpellbookSpellsKnownTotal(currentLevel)
    : (currentLevel > 0 ? (getMaxKnownSpells({ cls: selectedClass, sc: selectedSubclass, targetLevel: currentLevel }) ?? 0) : 0);
  const fixedAtTarget = getFixedLearnedProgression({ cls: selectedClass, sc: selectedSubclass, targetLevel });
  const fixedAtCurrent = currentLevel > 0
    ? getFixedLearnedProgression({ cls: selectedClass, sc: selectedSubclass, targetLevel: currentLevel })
    : null;

  return {
    cantripDelta: Math.max(
      0,
      (cantripsKnownTotal ?? 0)
        - (currentLevel > 0 ? (getMaxLearnedCantrips({ cls: selectedClass, sc: selectedSubclass, targetLevel: currentLevel }) ?? 0) : 0),
    ),
    cantripsKnownTotal,
    fixedSpellDelta: fixedAtTarget.map((count, index) => Math.max(count - (fixedAtCurrent?.[index] ?? 0), 0)),
    maxPreparedSpells: getMaxPreparedSpells({
      abilityScores: actorAbilityScores,
      cls: selectedClass,
      sc: selectedSubclass,
      targetLevel,
    }),
    spellcastingMode,
    spellLevelHigh: getHighestSpellLevel(selectedClass, selectedSubclass, targetLevel),
    spellLevelLow: currentLevel > 0 ? getHighestSpellLevel(selectedClass, selectedSubclass, currentLevel) : 0,
    spellsKnownDelta: Math.max(
      0,
      (spellsKnownTotal ?? 0)
        - currentSpellsKnownTotal,
    ),
    spellsKnownTotal,
  } satisfies SpellSelectionMeta;
}

export function getClassSpellTableGroup(cls: FiveEtoolsClass, sc?: FiveEtoolsSubclass | null) {
  const subclassTable = sc?.subclassTableGroups?.find((group) => hasSpellTableColumns(group.colLabels ?? []));
  if (subclassTable) {
    return subclassTable;
  }

  return cls.classTableGroups?.find((group) => hasSpellTableColumns(group.colLabels ?? [])) ?? null;
}

export function getMaxLearnedCantrips(args: { cls: FiveEtoolsClass; sc?: FiveEtoolsSubclass | null; targetLevel: number }) {
  const { cls, sc, targetLevel } = args;
  const progression = getMaxCantripProgression(cls, sc);
  if (!progression.length) {
    return null;
  }
  return progression[Math.max(targetLevel - 1, 0)] ?? null;
}

export function getMaxKnownSpells(args: { cls: FiveEtoolsClass; sc?: FiveEtoolsSubclass | null; targetLevel: number }) {
  const { cls, sc, targetLevel } = args;
  const progression = getKnownSpellProgression(cls, sc);
  if (!progression.length) {
    return null;
  }
  return progression[Math.max(targetLevel - 1, 0)] ?? null;
}

export function getFixedLearnedProgression(args: { cls: FiveEtoolsClass; sc?: FiveEtoolsSubclass | null; targetLevel: number }) {
  const { cls, sc, targetLevel } = args;
  const totalKnownPerLevel = [...new Array(9)].map(() => 0);
  let hasAnyData = false;

  const fixedProgression = toNumberArray((sc as { spellsKnownProgressionFixed?: unknown } | undefined)?.spellsKnownProgressionFixed)
    || toNumberArray((cls as { spellsKnownProgressionFixed?: unknown }).spellsKnownProgressionFixed);
  if (fixedProgression?.length) {
    hasAnyData = true;
    fixedProgression.slice(0, targetLevel).forEach((count, index) => {
      if (index < totalKnownPerLevel.length) {
        totalKnownPerLevel[index] += count;
      }
    });
  }

  if (cls.spellsKnownProgressionFixedByLevel) {
    hasAnyData = true;
    Object.entries(cls.spellsKnownProgressionFixedByLevel).forEach(([level, spellSummary]) => {
      if (Number(level) > targetLevel) {
        return;
      }
      Object.entries(spellSummary).forEach(([spellLevel, count]) => {
        const index = Number(spellLevel) - 1;
        if (index >= 0 && index < totalKnownPerLevel.length) {
          totalKnownPerLevel[index] += count;
        }
      });
    });
  }

  return hasAnyData ? totalKnownPerLevel : totalKnownPerLevel.map(() => 0);
}

export function getHighestSpellLevel(cls: FiveEtoolsClass, sc: FiveEtoolsSubclass | null | undefined, targetLevel: number) {
  if (targetLevel <= 0) {
    return 0;
  }

  const tableGroup = getClassSpellTableGroup(cls, sc);
  if (tableGroup) {
    const ixSlotLevel = tableGroup.colLabels.findIndex((label) => `${label}`.toLowerCase().includes("slot level"));
    if (ixSlotLevel >= 0) {
      const row = (tableGroup.rowsSpellProgression ?? tableGroup.rows)?.[targetLevel - 1];
      const parsed = parseLevelValue(row?.[ixSlotLevel]);
      if (parsed != null) {
        return parsed;
      }
    }
  }

  const progression = getCasterProgression(cls, sc);
  return HIGHEST_SPELL_LEVEL_BY_PROGRESSION[progression]?.[targetLevel - 1] ?? 0;
}

export function getFeaturesForLevel(args: {
  classFeatures: FiveEtoolsClassFeature[];
  cls: FiveEtoolsClass;
  level: number;
  subclass?: FiveEtoolsSubclass | null;
}) {
  const { classFeatures, cls, level, subclass } = args;
  const features = new Map<string, FiveEtoolsClassFeature>();

  getOrderedFeatureReferences(cls, subclass)
    .filter((reference) => reference.level === level)
    .forEach((reference) => {
      const feature = findFeatureByReference(classFeatures, reference);
      if (feature) {
        features.set(getFeatureKey(feature), feature);
      }
    });

  return Array.from(features.values()).sort(sortByNameThenSource);
}

export function getOptionalFeatureChoiceGroups(args: {
  cls: FiveEtoolsClass;
  currentLevel: number;
  knownSpellNames: Set<string>;
  optionalFeatures: FiveEtoolsOptionalFeature[];
  subclass?: FiveEtoolsSubclass | null;
  targetLevel: number;
}) {
  const { cls, currentLevel, knownSpellNames, optionalFeatures, subclass, targetLevel } = args;
  return (cls.optionalfeatureProgression ?? [])
    .map((entry, index) => {
      const totalCurrent = getOptionalFeatureTotalAtLevel(entry.progression, currentLevel);
      const totalTarget = getOptionalFeatureTotalAtLevel(entry.progression, targetLevel);
      const count = Math.max(totalTarget - totalCurrent, 0);
      if (!count) {
        return null;
      }

      const options = optionalFeatures
        .filter((feature) => hasMatchingFeatureType(feature, entry.featureType))
        .filter((feature) => matchesOptionalFeaturePrerequisites(feature, cls, subclass, targetLevel, knownSpellNames))
        .sort(sortByNameThenSource);

      return {
        count,
        featureType: entry.featureType,
        key: `${entry.name}|${entry.featureType.join(",")}|${index}`,
        name: entry.name,
        options,
        totalKnown: totalTarget,
      } satisfies OptionalFeatureChoiceGroup;
    })
    .filter((group): group is OptionalFeatureChoiceGroup => Boolean(group));
}

export function getAdditionalSpellReferencesForLevel(args: {
  entity: Pick<FiveEtoolsClass | FiveEtoolsSubclass | FiveEtoolsOptionalFeature, "additionalSpells" | "name">;
  nextLevel: number;
  nextSpellLevel: number;
  previousLevel: number;
  previousSpellLevel: number;
}) {
  const { entity, nextLevel, nextSpellLevel, previousLevel, previousSpellLevel } = args;
  const references = new Map<string, AdditionalSpellReference>();

  for (const block of entity.additionalSpells ?? []) {
    if (!isRecord(block)) {
      continue;
    }

    const expanded = block.expanded;
    if (isRecord(expanded)) {
      Object.entries(expanded).forEach(([key, value]) => {
        const spellLevel = parseAdditionalSpellLevel(key);
        if (spellLevel == null || spellLevel <= previousSpellLevel || spellLevel > nextSpellLevel) {
          return;
        }
        toSpellReferenceArray(value).forEach((ref) => {
          references.set(ref.key, ref);
        });
      });
    }

    for (const mode of ["known", "prepared", "innate"] as const) {
      const branch = block[mode];
      if (!isRecord(branch)) {
        continue;
      }

      Object.entries(branch).forEach(([key, value]) => {
        const unlockLevel = key === "_" ? nextLevel : Number(key);
        if (!Number.isFinite(unlockLevel)) {
          return;
        }
        if (key !== "_" && (unlockLevel <= previousLevel || unlockLevel > nextLevel)) {
          return;
        }
        if (key === "_" && previousLevel > 0) {
          return;
        }

        toSpellReferenceArray(value, mode).forEach((ref) => {
          references.set(ref.key, ref);
        });
      });
    }
  }

  return Array.from(references.values()).sort((left, right) => left.name.localeCompare(right.name));
}

export function resolveSpellReference(spellRef: string) {
  const [rawWithoutTag] = spellRef.split("#");
  const [name, source] = rawWithoutTag.split("|");
  return {
    key: `${normalizeName(name)}|${normalizeName(source ?? "")}`,
    name: name.trim(),
    source: source?.trim() || undefined,
  };
}

export function findSpellByReference(spells: FiveEtoolsSpell[], spellRef: string) {
  const ref = resolveSpellReference(spellRef);
  return spells.find((spell) => {
    if (normalizeName(spell.name) !== normalizeName(ref.name)) {
      return false;
    }
    return !ref.source || normalizeName(spell.source) === normalizeName(ref.source);
  }) ?? null;
}

export function parseClassFeatureReference(reference: string | { classFeature: string; gainSubclassFeature?: boolean }) {
  const raw = typeof reference === "string" ? reference : reference.classFeature;
  const parts = raw.split("|");
  const level = Number(parts[parts.length - 1]);
  if (!Number.isFinite(level)) {
    return null;
  }

  return {
    className: parts[1] ?? "",
    classSource: parts[2] || undefined,
    gainSubclassFeature: typeof reference === "string" ? false : Boolean(reference.gainSubclassFeature),
    isSubclassFeature: false,
    level,
    name: parts[0] ?? "",
    source: parts[2] || undefined,
  } satisfies ParsedFeatureReference;
}

export function parseSubclassFeatureReference(
  reference: string | { classFeature?: string; subclassFeature?: string; gainSubclassFeature?: boolean },
  subclass?: FiveEtoolsSubclass | null,
) {
  const raw = typeof reference === "string" ? reference : reference.subclassFeature ?? reference.classFeature ?? "";
  const parts = raw.split("|");
  const level = Number(parts[parts.length - 1]);
  if (!Number.isFinite(level)) {
    return null;
  }

  return {
    className: parts[1] ?? subclass?.className ?? "",
    classSource: parts[2] || subclass?.classSource,
    gainSubclassFeature: false,
    isSubclassFeature: true,
    level,
    name: parts[0] ?? "",
    source: parts[4] || parts[2] || undefined,
    subclassShortName: parts[3] || subclass?.shortName,
    subclassSource: parts[4] || subclass?.source,
  } satisfies ParsedFeatureReference;
}

function findFeatureByReference(features: FiveEtoolsClassFeature[], reference: ParsedFeatureReference) {
  return features.find((feature) => {
    if (normalizeName(feature.name) !== normalizeName(reference.name)) {
      return false;
    }
    if (normalizeName(feature.className) !== normalizeName(reference.className)) {
      return false;
    }
    if (feature.level !== reference.level) {
      return false;
    }
    if (reference.classSource && normalizeName(feature.classSource) !== normalizeName(reference.classSource)) {
      return false;
    }
    if (reference.source && normalizeName(feature.source) !== normalizeName(reference.source)) {
      return false;
    }
    if (reference.isSubclassFeature) {
      if (!reference.subclassShortName) {
        return false;
      }
      if (normalizeName(feature.subclassShortName ?? "") !== normalizeName(reference.subclassShortName)) {
        return false;
      }
      if (reference.subclassSource && normalizeName(feature.subclassSource ?? "") !== normalizeName(reference.subclassSource)) {
        return false;
      }
    }
    return true;
  }) ?? null;
}

function getOrderedFeatureReferences(cls: FiveEtoolsClass, subclass?: FiveEtoolsSubclass | null) {
  const ordered: ParsedFeatureReference[] = [];
  const seenSubclassFeatureKeys = new Set<string>();

  const gainSubclassFeatureLevels = (cls.classFeatures ?? []).flatMap((reference) => {
    const parsed = parseClassFeatureReference(reference);
    return parsed?.gainSubclassFeature ? [parsed.level] : [];
  });

  for (const classReference of cls.classFeatures ?? []) {
    const parsedClassFeature = parseClassFeatureReference(classReference);
    if (!parsedClassFeature) {
      continue;
    }

    ordered.push(parsedClassFeature);

    if (!subclass) {
      continue;
    }

    const nextGainLevel = parsedClassFeature.gainSubclassFeature
      ? gainSubclassFeatureLevels[gainSubclassFeatureLevels.indexOf(parsedClassFeature.level) + 1] ?? null
      : null;

    for (const subclassReference of subclass.subclassFeatures ?? []) {
      const parsedSubclassFeature = parseSubclassFeatureReference(subclassReference, subclass);
      if (!parsedSubclassFeature) {
        continue;
      }

      const featureKey = getParsedFeatureReferenceKey(parsedSubclassFeature);
      if (seenSubclassFeatureKeys.has(featureKey)) {
        continue;
      }

      if (isGainAtNextFeatureLevel(subclassReference)) {
        if (!parsedClassFeature.gainSubclassFeature) {
          continue;
        }

        const isFirstSubclassGain = parsedClassFeature.level === gainSubclassFeatureLevels[0];
        const isUnlockedBeforeNextGain = parsedSubclassFeature.level <= parsedClassFeature.level
          && (nextGainLevel == null || parsedSubclassFeature.level < nextGainLevel);
        if (!((isFirstSubclassGain && parsedSubclassFeature.level <= parsedClassFeature.level) || isUnlockedBeforeNextGain)) {
          continue;
        }

        parsedSubclassFeature.level = parsedClassFeature.level;
      } else if (parsedSubclassFeature.level !== parsedClassFeature.level) {
        continue;
      }

      seenSubclassFeatureKeys.add(featureKey);
      ordered.push(parsedSubclassFeature);
    }
  }

  if (subclass) {
    for (const subclassReference of subclass.subclassFeatures ?? []) {
      const parsedSubclassFeature = parseSubclassFeatureReference(subclassReference, subclass);
      if (!parsedSubclassFeature) {
        continue;
      }

      const featureKey = getParsedFeatureReferenceKey(parsedSubclassFeature);
      if (seenSubclassFeatureKeys.has(featureKey)) {
        continue;
      }

      seenSubclassFeatureKeys.add(featureKey);
      const previousLevel = ordered
        .map((feature) => feature.level)
        .filter((featureLevel) => featureLevel <= parsedSubclassFeature.level)
        .sort((left, right) => left - right)
        .pop();

      if (previousLevel == null) {
        ordered.push(parsedSubclassFeature);
        continue;
      }

      const insertIndex = findLastIndex(ordered, (feature) => feature.level === previousLevel);
      if (insertIndex < 0) {
        ordered.push(parsedSubclassFeature);
        continue;
      }

      ordered.splice(insertIndex + 1, 0, parsedSubclassFeature);
    }
  }

  return ordered;
}

function getParsedFeatureReferenceKey(reference: ParsedFeatureReference) {
  return [
    normalizeName(reference.name),
    normalizeName(reference.className),
    normalizeName(reference.classSource ?? ""),
    normalizeName(reference.subclassShortName ?? ""),
    normalizeName(reference.subclassSource ?? ""),
    normalizeName(reference.source ?? ""),
    String(reference.level),
  ].join("|");
}

function isGainAtNextFeatureLevel(reference: string | { gainSubclassFeature?: boolean; isGainAtNextFeatureLevel?: boolean }) {
  return typeof reference === "object" && Boolean((reference as { isGainAtNextFeatureLevel?: boolean }).isGainAtNextFeatureLevel);
}

function findLastIndex<T>(values: T[], matcher: (value: T) => boolean) {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    if (matcher(values[index])) {
      return index;
    }
  }

  return -1;
}

function getMaxCantripProgression(cls: FiveEtoolsClass, sc?: FiveEtoolsSubclass | null) {
  return getNumericProgression(cls.cantripProgression) ?? getNumericProgression(sc?.cantripProgression) ?? getApproximateNumberColumn(cls, sc, "cantrips known");
}

function getKnownSpellProgression(cls: FiveEtoolsClass, sc?: FiveEtoolsSubclass | null) {
  return getNumericProgression(sc?.spellsKnownProgression)
    ?? getNumericProgression(cls.spellsKnownProgression)
    ?? getNumericProgression(cls.spellsKnownProgressTable)
    ?? getApproximateNumberColumn(cls, sc, "spells known");
}

function getApproximateNumberColumn(cls: FiveEtoolsClass, sc: FiveEtoolsSubclass | null | undefined, columnLabel: string) {
  const tableGroups = sc?.subclassTableGroups ?? cls.classTableGroups ?? [];
  for (const group of tableGroups) {
    const index = (group.colLabels ?? []).findIndex((label) => `${label}`.toLowerCase().includes(columnLabel));
    if (index < 0) {
      continue;
    }

    const values = (group.rowsSpellProgression ?? group.rows ?? [])
      .map((row) => row[index])
      .map((value) => (typeof value === "number" ? value : Number.parseInt(`${value}`.replace(/[^\d]+/g, ""), 10)))
      .filter((value) => Number.isFinite(value));

    if (values.length) {
      return values;
    }
  }

  return [];
}

function getCasterProgression(cls: FiveEtoolsClass, sc?: FiveEtoolsSubclass | null): SpellcastingProgression {
  return (sc?.casterProgression ?? cls.casterProgression ?? "none");
}

function getMaxPreparedSpells(args: {
  abilityScores?: Partial<Record<string, number>>;
  cls: FiveEtoolsClass;
  sc?: FiveEtoolsSubclass | null;
  targetLevel: number;
}) {
  const { abilityScores, cls, sc, targetLevel } = args;
  const progression = sc?.preparedSpellsProgression ?? cls.preparedSpellsProgression;
  if (progression?.length) {
    return progression[targetLevel - 1] ?? 0;
  }

  const expression = sc?.preparedSpells ?? cls.preparedSpells;
  if (!expression) {
    return null;
  }

  const totals = abilityScores ?? {};
  const evaluable = expression.replace(/<\$([^$]+)\$>/g, (_match, token: string) => {
    switch (token) {
      case "level":
        return String(targetLevel);
      case "str_mod":
      case "dex_mod":
      case "con_mod":
      case "int_mod":
      case "wis_mod":
      case "cha_mod":
        return String(getAbilityModifier(totals[token.slice(0, 3)] ?? 10));
      default:
        return "0";
    }
  });

  try {
    const result = Function(`"use strict"; return (${evaluable});`)();
    return Number.isFinite(result) ? Math.max(1, Math.floor(result)) : null;
  } catch {
    return null;
  }
}

function hasSpellTableColumns(labels: unknown[]) {
  return labels.some((label) => {
    const normalized = `${label}`.toLowerCase();
    return normalized.includes("spell") || normalized.includes("cantrip");
  });
}

function parseLevelValue(value: unknown) {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value !== "string") {
    return null;
  }
  const match = value.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function getNumericProgression(value: unknown) {
  const numbers = toNumberArray(value);
  return numbers?.length ? numbers : null;
}

function toNumberArray(value: unknown) {
  return Array.isArray(value) && value.every((entry) => typeof entry === "number")
    ? [...value]
    : null;
}

function getOptionalFeatureTotalAtLevel(progression: number[] | Record<string, number>, level: number) {
  if (Array.isArray(progression)) {
    return progression[Math.max(level - 1, 0)] ?? 0;
  }

  return Object.entries(progression).reduce((total, [entryLevel, count]) => (
    Number(entryLevel) <= level ? total + count : total
  ), 0);
}

function hasMatchingFeatureType(feature: FiveEtoolsOptionalFeature, types: string[]) {
  return (feature.featureType ?? []).some((type) => types.includes(type));
}

function matchesOptionalFeaturePrerequisites(
  feature: FiveEtoolsOptionalFeature,
  cls: FiveEtoolsClass,
  subclass: FiveEtoolsSubclass | null | undefined,
  targetLevel: number,
  knownSpellNames: Set<string>,
) {
  if (!feature.prerequisite?.length) {
    return true;
  }

  return feature.prerequisite.some((prerequisite) => {
    const levelMeta = isRecord(prerequisite.level) ? prerequisite.level : null;
    if (levelMeta) {
      const requiredLevel = Number(levelMeta.level ?? 0);
      if (requiredLevel > targetLevel) {
        return false;
      }

      const requiredClass = isRecord(levelMeta.class) ? levelMeta.class : null;
      if (requiredClass?.name && normalizeName(`${requiredClass.name}`) !== normalizeName(cls.name)) {
        return false;
      }
      if (requiredClass?.source && normalizeName(`${requiredClass.source}`) !== normalizeName(cls.source)) {
        return false;
      }
    }

    const prerequisiteSpells = Array.isArray(prerequisite.spell) ? prerequisite.spell : [];
    if (prerequisiteSpells.length) {
      const hasAnySpell = prerequisiteSpells.some((entry) => {
        if (typeof entry === "string") {
          return knownSpellNames.has(normalizeName(resolveSpellReference(entry).name));
        }
        return true;
      });
      if (!hasAnySpell) {
        return false;
      }
    }

    const requiredFeature = Array.isArray(prerequisite.feature) ? prerequisite.feature : [];
    if (requiredFeature.length && !subclass) {
      return false;
    }

    return true;
  });
}

function parseAdditionalSpellLevel(key: string) {
  const match = key.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function toSpellReferenceArray(value: unknown, mode: AdditionalSpellReference["mode"] = "expanded") {
  return toStringArray(value)
    .map((spellRef) => {
      const resolved = resolveSpellReference(spellRef);
      return {
        key: `${resolved.key}|${mode}`,
        mode,
        name: resolved.name,
        source: resolved.source,
      } satisfies AdditionalSpellReference;
    });
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => toStringArray(entry));
  }
  if (typeof value === "string") {
    return [value];
  }
  if (isRecord(value) && typeof value.item === "string") {
    return [value.item];
  }
  return [];
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getAbilityModifier(score: number) {
  return Math.floor((score - 10) / 2);
}

function normalizeName(value: string) {
  return value.trim().toLowerCase();
}

function getSpellbookSpellsKnownTotal(level: number) {
  if (level <= 0) {
    return 0;
  }
  return level === 1 ? 6 : 6 + Math.max(level - 1, 0) * 2;
}
