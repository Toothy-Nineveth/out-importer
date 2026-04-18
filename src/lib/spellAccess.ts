import type { FiveEtoolsClass, FiveEtoolsSpell, FiveEtoolsSubclass } from "../../specs/5etools-schema";

interface SpellAccessRecord {
  class?: Record<string, Record<string, boolean>>;
  classVariant?: Record<string, Record<string, boolean>>;
  subclass?: Record<string, Record<string, Record<string, Record<string, boolean>> | Record<string, boolean>>>;
}

export type SpellSourceLookup = Record<string, Record<string, SpellAccessRecord>>;

export function getSpellClassNames(spell: FiveEtoolsSpell, lookup: SpellSourceLookup | null | undefined) {
  const record = getSpellAccessRecord(spell, lookup);
  const names = new Map<string, string>();

  if (record) {
    collectClassNames(record.class, names);
    collectClassNames(record.classVariant, names);
    collectSubclassClassNames(record.subclass, names);
  }

  for (const entry of spell.classes?.fromClassList ?? []) {
    names.set(entry.name.toLowerCase(), entry.name);
  }

  for (const entry of spell.classes?.fromSubclass ?? []) {
    names.set(entry.class.name.toLowerCase(), entry.class.name);
  }

  return Array.from(names.values()).sort((left, right) => left.localeCompare(right));
}

export function spellMatchesClassFilter(
  spell: FiveEtoolsSpell,
  lookup: SpellSourceLookup | null | undefined,
  selectedClasses: string[],
) {
  if (!selectedClasses.length) {
    return true;
  }

  const classNames = getSpellClassNames(spell, lookup).map((entry) => entry.toLowerCase());
  return selectedClasses.some((selected) => classNames.includes(selected));
}

export function spellMatchesClassAccess(
  spell: FiveEtoolsSpell,
  lookup: SpellSourceLookup | null | undefined,
  selectedClass: FiveEtoolsClass,
  selectedSubclass?: FiveEtoolsSubclass | null,
) {
  const record = getSpellAccessRecord(spell, lookup);
  const classSource = selectedClass.source;
  const className = selectedClass.name;

  if (record && (hasClassAccess(record.class, classSource, className) || hasClassAccess(record.classVariant, classSource, className))) {
    return true;
  }

  if (selectedSubclass && record && hasSubclassAccess(record.subclass, classSource, className, selectedSubclass)) {
    return true;
  }

  return Boolean(
    spell.classes?.fromClassList?.some(
      (entry) => equalsIgnoreCase(entry.name, selectedClass.name) && equalsIgnoreCase(entry.source, selectedClass.source),
    ) ||
      (selectedSubclass &&
        spell.classes?.fromSubclass?.some(
          (entry) =>
            equalsIgnoreCase(entry.class.name, selectedClass.name) &&
            equalsIgnoreCase(entry.class.source, selectedClass.source) &&
            equalsIgnoreCase(entry.subclass.name, selectedSubclass.name) &&
            equalsIgnoreCase(entry.subclass.source, selectedSubclass.source),
        )),
  );
}

function getSpellAccessRecord(spell: FiveEtoolsSpell, lookup: SpellSourceLookup | null | undefined) {
  if (!lookup) {
    return null;
  }

  const sourceNode = getLookupValue(lookup, spell.source);
  if (!isRecord(sourceNode)) {
    return null;
  }

  const spellNode = getLookupValue(sourceNode, spell.name);
  return isRecord(spellNode) ? (spellNode as SpellAccessRecord) : null;
}

function collectClassNames(
  branch: Record<string, Record<string, boolean>> | undefined,
  names: Map<string, string>,
) {
  if (!isRecord(branch)) {
    return;
  }

  for (const classEntries of Object.values(branch)) {
    if (!isRecord(classEntries)) {
      continue;
    }

    for (const className of Object.keys(classEntries)) {
      names.set(className.toLowerCase(), className);
    }
  }
}

function collectSubclassClassNames(
  branch: Record<string, Record<string, Record<string, Record<string, boolean>> | Record<string, boolean>>> | undefined,
  names: Map<string, string>,
) {
  if (!isRecord(branch)) {
    return;
  }

  for (const classEntries of Object.values(branch)) {
    if (!isRecord(classEntries)) {
      continue;
    }

    for (const className of Object.keys(classEntries)) {
      names.set(className.toLowerCase(), className);
    }
  }
}

function hasClassAccess(branch: Record<string, Record<string, boolean>> | undefined, source: string, className: string) {
  if (!isRecord(branch)) {
    return false;
  }

  const sourceNode = getLookupValue(branch, source);
  if (!isRecord(sourceNode)) {
    return false;
  }

  return Boolean(getLookupValue(sourceNode, className));
}

function hasSubclassAccess(
  branch: Record<string, Record<string, Record<string, Record<string, boolean>> | Record<string, boolean>>> | undefined,
  classSource: string,
  className: string,
  selectedSubclass: FiveEtoolsSubclass,
) {
  if (!isRecord(branch)) {
    return false;
  }

  const sourceNode = getLookupValue(branch, classSource);
  if (!isRecord(sourceNode)) {
    return false;
  }

  const classNode = getLookupValue(sourceNode, className);
  if (!isRecord(classNode)) {
    return false;
  }

  const subclassNames = [selectedSubclass.name, selectedSubclass.shortName];

  if (subclassNames.some((name) => Boolean(getLookupValue(classNode, name)))) {
    return true;
  }

  const subclassSourceNode = getLookupValue(classNode, selectedSubclass.source);
  return isRecord(subclassSourceNode)
    ? subclassNames.some((name) => Boolean(getLookupValue(subclassSourceNode, name)))
    : false;
}

function getLookupValue(record: Record<string, unknown>, key: string) {
  const normalized = key.trim().toLowerCase();
  return Object.entries(record).find(([entryKey]) => entryKey.toLowerCase() === normalized)?.[1];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function equalsIgnoreCase(left: string, right: string) {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}
