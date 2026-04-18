import type {
  AbilityKey,
  FoundryItemClass,
  FoundryItemFeat,
  FoundryItemSystemClass,
  FoundryItemSystemSubclass,
  SkillKey,
} from "../../specs/actor-schema";
import type {
  ConvertClass,
  ConvertClassFeature,
  ConvertSubclass,
} from "../../specs/converter-interface";
import type {
  FiveEtoolsClass,
  FiveEtoolsClassFeature,
  FiveEtoolsSubclass,
} from "../../specs/5etools-schema";
import { generateId } from "../core";
import { renderEntries } from "../core/renderEntries";
import { toIdentifier } from "../lib/classProgression";
import { resolveEntityImages } from "../lib/imageResolver";
import { convertOptionalFeature } from "./convertOptionalFeature";
import { convertSpell } from "./convertSpell";

const ASI_LEVELS = [4, 8, 12, 16, 19];

export const convertClassFeature: ConvertClassFeature = (feature) => {
  return {
    _id: generateId(),
    name: feature.name,
    type: "feat",
    img: "systems/dnd5e/icons/svg/items/feature.svg",
    system: {
      description: {
        value: renderEntries(feature.entries ?? []),
      },
      requirements: `Level ${feature.level} ${feature.className}`,
      source: {
        book: feature.source,
        page: feature.page ? String(feature.page) : "",
      },
      type: { value: "class" },
    },
    effects: [],
    flags: {
      "actor-editor": {
        classFeature: true,
        source5e: feature.source,
      },
    },
  };
};

export const convertSubclass: ConvertSubclass = (subclass, parentClass) => {
  const { exportImg } = resolveEntityImages(subclass, "subclass");
  const subclassSpellcasting = subclass.casterProgression
    ? {
        ability: mapAbility(subclass.spellcastingAbility),
        progression: mapSubclassSpellcastingProgression(subclass.casterProgression),
      }
    : undefined;

  const system: FoundryItemSystemSubclass = {
    classIdentifier: toIdentifier(parentClass.name),
    description: {
      value: `<p><strong>${subclass.className} Subclass</strong></p>`,
    },
    identifier: toIdentifier(subclass.name),
    source: {
      book: subclass.source,
      page: subclass.page ? String(subclass.page) : "",
    },
    spellcasting: subclassSpellcasting,
  };

  return {
    _id: generateId(),
    name: subclass.name,
    type: "subclass",
    img: exportImg,
    system,
    effects: [],
    flags: {
      "actor-editor": {
        source5e: subclass.source,
      },
    },
  };
};

export const convertClass: ConvertClass = (cls, options) => {
  const currentLevel = options.currentLevel ?? 0;
  const identifier = toIdentifier(cls.name);
  const subclassItem = options.subclass ? convertSubclass(options.subclass, cls, options) : undefined;

  const classItem = buildClassItem(cls, options.targetLevel);
  const featureItems = buildFeatureItems(cls, currentLevel, options.targetLevel, options.classFeatures);
  const optionalFeatureItems = (options.selectedOptionalFeatures ?? []).map((feature) => convertOptionalFeature(feature, options));
  const selectedFeatItems = Object.values(options.asiChoices ?? {})
    .filter((choice): choice is Extract<typeof choice, { type: "feat" }> => choice.type === "feat")
    .map((choice) => choice.featItem);
  const selectedSpellItems = (options.selectedSpells ?? []).map((spell) =>
    convertSpell(spell, {
      includeCitation: options.includeCitation,
      parentClassName: cls.name,
      parentClassSource: cls.source,
      parentSubclassName: options.subclass?.name,
      parentSubclassSource: options.subclass?.source,
      isPrepared: isPreparedClass(identifier),
      preparationMode: getPreparationMode(identifier),
    }),
  );

  const actorSystemUpdates = buildActorSystemUpdates(cls, currentLevel);

  return {
    actorSystemUpdates,
    classItem,
    effects: [],
    featureItems: [...featureItems, ...optionalFeatureItems],
    items: [
      classItem,
      ...(subclassItem ? [subclassItem] : []),
      ...featureItems,
      ...optionalFeatureItems,
      ...selectedFeatItems,
      ...(options.selectedEquipmentItems ?? []),
      ...selectedSpellItems,
    ],
    pendingActions: buildPendingActions(cls, currentLevel, options.targetLevel),
    subclassItem,
  };
};

function buildClassItem(cls: FiveEtoolsClass, targetLevel: number): FoundryItemClass {
  const { exportImg } = resolveEntityImages(cls, "class");
  const primaryAbility = mapAbility(cls.spellcastingAbility);
  const saves = (cls.proficiency ?? []).map(mapAbility).filter((value): value is AbilityKey => Boolean(value));
  const system: FoundryItemSystemClass = {
    description: {
      value: [
        `<p><strong>Hit Dice:</strong> ${cls.hd.number}d${cls.hd.faces}</p>`,
        cls.startingEquipment?.default?.length ? `<p><strong>Starting Equipment:</strong> ${cls.startingEquipment.default.join("; ")}</p>` : "",
      ].filter(Boolean).join("\n"),
    },
    hitDice: `d${cls.hd.faces}` as `d${number}`,
    hitDiceUsed: 0,
    identifier: toIdentifier(cls.name),
    levels: targetLevel,
    primaryAbility: primaryAbility ? { value: [primaryAbility] } : undefined,
    saves,
    skills: {
      choices: getClassSkillChoices(cls),
      number: getClassSkillCount(cls),
    },
    source: {
      book: cls.source,
      page: cls.page ? String(cls.page) : "",
    },
    spellcasting: {
      ability: primaryAbility,
      progression: mapClassSpellcastingProgression(cls.casterProgression),
    },
  };

  return {
    _id: generateId(),
    advancement: [],
    img: exportImg,
    name: cls.name,
    system,
    type: "class",
    effects: [],
    flags: {
      "actor-editor": {
        source5e: cls.source,
      },
    },
  };
}

function buildFeatureItems(
  cls: FiveEtoolsClass,
  currentLevel: number,
  targetLevel: number,
  explicitFeatures?: FiveEtoolsClassFeature[],
): FoundryItemFeat[] {
  if (explicitFeatures?.length) {
    return explicitFeatures.map((feature) => convertClassFeature(feature));
  }

  return (cls.classFeatures ?? [])
    .map((reference) => parseFeatureRef(reference))
    .filter((reference): reference is ParsedFeatureRef => Boolean(reference))
    .filter((reference) => reference.level > currentLevel && reference.level <= targetLevel)
    .map((reference) => {
      const syntheticFeature: FiveEtoolsClassFeature = {
        className: cls.name,
        classSource: cls.source,
        entries: [
          `${reference.name} is part of ${cls.name}'s level ${reference.level} progression.`,
        ],
        level: reference.level,
        name: reference.name,
        source: reference.source,
      };
      return convertClassFeature(syntheticFeature);
    });
}

function buildActorSystemUpdates(
  cls: FiveEtoolsClass,
  currentLevel: number,
): Record<string, unknown> {
  const detailsPatch: Record<string, unknown> = {
    originalClass: currentLevel === 0 ? cls.name : undefined,
  };

  const attributesPatch: Record<string, unknown> = {
    spellcasting: cls.spellcastingAbility ? mapAbility(cls.spellcastingAbility) : "",
  };

  return {
    attributes: attributesPatch,
    details: detailsPatch,
    traits: {},
    // Saves are granted on initial import only; true multiclass save rules can be refined in later passes.
    ...(currentLevel === 0
      ? {
          abilities: {
            ...Object.fromEntries(
              (cls.proficiency ?? []).map((ability) => [mapAbility(ability), { proficient: 1 }]),
            ),
          },
        }
      : {}),
  };
}

function buildPendingActions(
  cls: FiveEtoolsClass,
  currentLevel: number,
  targetLevel: number,
) {
  const pending: Array<
    | { type: "openASIPicker"; message: string; level: number }
    | { type: "openSpellPicker"; message: string; classIdentifier: string; spellLevel: number; count: number }
  > = [];

  ASI_LEVELS.filter((level) => level > currentLevel && level <= targetLevel).forEach((level) => {
    pending.push({
      type: "openASIPicker",
      level,
      message: `${cls.name} gains an Ability Score Improvement at level ${level}.`,
    });
  });

  const identifier = toIdentifier(cls.name);
  const spellCount = getSpellSelectionCount(cls, currentLevel, targetLevel);
  if (spellCount > 0) {
    pending.push({
      classIdentifier: identifier,
      count: spellCount,
      message: `${cls.name} can add ${spellCount} spell${spellCount === 1 ? "" : "s"} for this import.`,
      spellLevel: Math.max(targetLevel, 1),
      type: "openSpellPicker",
    });
  }

  return pending.length ? pending : undefined;
}

function getClassSkillChoices(cls: FiveEtoolsClass): SkillKey[] {
  const skills = cls.startingProficiencies?.skills?.[0]?.choose?.from ?? [];
  return skills.map(mapSkill).filter((value): value is SkillKey => Boolean(value));
}

function getClassSkillCount(cls: FiveEtoolsClass): number {
  return cls.startingProficiencies?.skills?.[0]?.choose?.count ?? 0;
}

function getSpellSelectionCount(cls: FiveEtoolsClass, currentLevel: number, targetLevel: number): number {
  const identifier = toIdentifier(cls.name);
  if (!cls.spellcastingAbility && !cls.casterProgression) return 0;

  if (identifier === "wizard") {
    const start = currentLevel <= 0 ? 0 : 6 + Math.max((currentLevel - 1) * 2, 0);
    const end = 6 + Math.max((targetLevel - 1) * 2, 0);
    return Math.max(end - start, 0);
  }

  const progression = cls.spellsKnownProgression ?? cls.spellsKnownProgressTable;
  if (progression?.length) {
    const start = currentLevel > 0 ? progression[currentLevel - 1] ?? 0 : 0;
    const end = progression[targetLevel - 1] ?? 0;
    return Math.max(end - start, 0);
  }

  return 0;
}

function isPreparedClass(identifier: string) {
  return ["artificer", "cleric", "druid", "paladin", "wizard"].includes(identifier);
}

function getPreparationMode(identifier: string) {
  if (identifier === "warlock") return "pact" as const;
  return isPreparedClass(identifier) ? "prepared" as const : "always" as const;
}

function mapClassSpellcastingProgression(progression?: FiveEtoolsClass["casterProgression"]): FoundryItemSystemClass["spellcasting"]["progression"] {
  switch (progression) {
    case "full":
      return "full";
    case "1/2":
      return "half";
    case "1/3":
      return "third";
    case "pact":
      return "pact";
    case "artificer":
      return "artificer";
    default:
      return "none";
  }
}

function mapSubclassSpellcastingProgression(progression: NonNullable<FiveEtoolsSubclass["casterProgression"]>): "full" | "half" | "third" {
  switch (progression) {
    case "full":
      return "full";
    case "1/2":
      return "half";
    case "1/3":
    default:
      return "third";
  }
}

function mapAbility(value?: string): AbilityKey | "" {
  const normalized = value?.toLowerCase().slice(0, 3) as AbilityKey | undefined;
  return normalized && ["str", "dex", "con", "int", "wis", "cha"].includes(normalized) ? normalized : "";
}

function mapSkill(value: string): SkillKey | null {
  const skillMap: Record<string, SkillKey> = {
    acrobatics: "acr",
    animalhandling: "ani",
    arcana: "arc",
    athletics: "ath",
    deception: "dec",
    history: "his",
    insight: "ins",
    intimidation: "itm",
    investigation: "inv",
    medicine: "med",
    nature: "nat",
    perception: "prc",
    performance: "per",
    persuasion: "prf",
    religion: "rel",
    sleightofhand: "slt",
    stealth: "ste",
    survival: "sur",
  };
  const cleaned = value.toLowerCase().replace(/\s+/g, "");
  return skillMap[cleaned] ?? null;
}

interface ParsedFeatureRef {
  name: string;
  source: string;
  level: number;
}

function parseFeatureRef(reference: string | { classFeature: string }): ParsedFeatureRef | null {
  const raw = typeof reference === "string" ? reference : reference.classFeature;
  const [name, , source, level] = raw.split("|");
  if (!name || !level) return null;
  return {
    level: Number(level),
    name,
    source: source ?? "",
  };
}
