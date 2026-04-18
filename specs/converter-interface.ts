/**
 * specs/converter-interface.ts
 *
 * The contracts that all converter functions must satisfy.
 * Read this before implementing anything in src/converters/.
 *
 * KEY RULE: All converters are PURE FUNCTIONS.
 * - No network calls
 * - No DOM access
 * - No global state reads or writes
 * - No mutations of input arguments
 * - Given the same inputs, always return the same output
 */

import type {
  FoundryItem, FoundryItemSpell, FoundryItemClass, FoundryItemSubclass,
  FoundryItemFeat, FoundryItemWeapon, FoundryItemEquipment,
  FoundryItemBackground, FoundryItemRace, FoundryActiveEffect,
} from "./actor-schema";

import type {
  FiveEtoolsSpell, FiveEtoolsClass, FiveEtoolsSubclass,
  FiveEtoolsClassFeature, FiveEtoolsBackground, FiveEtoolsRace,
  FiveEtoolsFeat, FiveEtoolsItem, FiveEtoolsOptionalFeature,
} from "./5etools-schema";

// ─── Shared result types ──────────────────────────────────────────────────────

/**
 * A simple converter returns a single Foundry item.
 * Used for spells, feats, and individual items/equipment.
 */
export type SimpleConversionResult<T extends FoundryItem = FoundryItem> = T;

/**
 * A complex converter returns items + actor-level system updates.
 * Used for class, background, and race imports which touch actor.system
 * in addition to creating items.
 */
export interface ComplexConversionResult {
  /** Items to push into actor.items[] */
  items: FoundryItem[];
  /** Fields to deep-merge into actor.system */
  actorSystemUpdates: Record<string, unknown>;
  /** Active effects to push into actor.effects[] */
  effects?: FoundryActiveEffect[];
  /**
   * Pending wizard actions triggered by this import.
   * The UI checks this after applying the result and opens the relevant wizard.
   * Example: Variant Human feat grant, ASI at level 4.
   */
  pendingActions?: PendingAction[];
}

export type PendingAction =
  | { type: "openFeatPicker"; message: string; count: number }
  | { type: "openSpellPicker"; message: string; classIdentifier: string; spellLevel: number; count: number }
  | { type: "openASIPicker"; message: string; level: number }
  | { type: "resolveLanguageChoice"; message: string; count: number };

// ─── Options types ────────────────────────────────────────────────────────────

export type RulesVersion = "2014" | "2024";

export interface BaseConvertOptions {
  rulesVersion?: RulesVersion;
  /** Whether to include source/page citation in item description */
  includeCitation?: boolean;
}

export interface SpellConvertOptions extends BaseConvertOptions {
  preparationMode?: "prepared" | "always" | "atwill" | "innate" | "pact" | "ritual";
  isPrepared?: boolean;
  isAlwaysPrepared?: boolean;
  parentClassName?: string;
  parentClassSource?: string;
  parentSubclassName?: string;
  parentSubclassSource?: string;
}

export interface ClassConvertOptions extends BaseConvertOptions {
  targetLevel: number;
  /** Current level if class already exists in actor (for level-up mode) */
  currentLevel?: number;
  subclass?: FiveEtoolsSubclass;
  classFeatures?: FiveEtoolsClassFeature[];
  selectedOptionalFeatures?: FiveEtoolsOptionalFeature[];
  /** ASI choices: map from level → { type: "asi", assignments: Record<AbilityKey, number> } | { type: "feat", featName: string } */
  asiChoices?: Record<number, ASIChoice>;
  selectedSpells?: FiveEtoolsSpell[];
  selectedEquipmentItems?: FoundryItem[];
}

export type ASIChoice =
  | { type: "asi"; assignments: Partial<Record<string, 1 | 2>> }
  | { type: "feat"; featItem: FoundryItemFeat };

export interface BackgroundConvertOptions extends BaseConvertOptions {
  selectedSkills?: string[];      // skill keys chosen (for "choose 2 from" backgrounds)
  selectedLanguages?: string[];
  selectedTools?: string[];
}

export interface RaceConvertOptions extends BaseConvertOptions {
  selectedSubrace?: FiveEtoolsRace;
  abilityIncreases?: Partial<Record<string, number>>;  // for choose-your-own ASI races
  selectedLanguages?: string[];
  selectedSkills?: string[];
}

export interface FeatConvertOptions extends BaseConvertOptions {
  abilityIncrease?: { ability: string; amount: number }; // for feats that grant +1 to a stat
}

export interface ItemConvertOptions extends BaseConvertOptions {
  quantity?: number;
  equipped?: boolean;
  attunement?: 0 | 1 | 2;
}

// ─── Converter function signatures ───────────────────────────────────────────

/**
 * Convert a 5etools spell to a Foundry spell item.
 * Pure function. No side effects.
 */
export type ConvertSpell = (
  spell: FiveEtoolsSpell,
  options?: SpellConvertOptions
) => FoundryItemSpell;

/**
 * Convert a 5etools class to a Foundry class item + feature items + actor updates.
 * This is the most complex converter. See ARCHITECTURE.md §5.2 and EDGE_CASES.md.
 */
export type ConvertClass = (
  cls: FiveEtoolsClass,
  options: ClassConvertOptions
) => ComplexConversionResult & {
  classItem: FoundryItemClass;
  featureItems: FoundryItemFeat[];
  subclassItem?: FoundryItemSubclass;
};

/**
 * Convert a 5etools subclass to a Foundry subclass item.
 * Called separately if user picks a subclass later.
 */
export type ConvertSubclass = (
  subclass: FiveEtoolsSubclass,
  parentClass: FiveEtoolsClass,
  options?: BaseConvertOptions
) => FoundryItemSubclass;

/**
 * Convert a 5etools class feature to a Foundry feat item.
 */
export type ConvertClassFeature = (
  feature: FiveEtoolsClassFeature,
  options?: BaseConvertOptions
) => FoundryItemFeat;

/**
 * Convert a 5etools background to a Foundry background item + actor updates.
 */
export type ConvertBackground = (
  background: FiveEtoolsBackground,
  options?: BackgroundConvertOptions
) => ComplexConversionResult & { backgroundItem: FoundryItemBackground };

/**
 * Convert a 5etools race to a Foundry race item + actor updates.
 */
export type ConvertRace = (
  race: FiveEtoolsRace,
  options?: RaceConvertOptions
) => ComplexConversionResult & { raceItem: FoundryItemRace };

/**
 * Convert a 5etools feat to a Foundry feat item.
 */
export type ConvertFeat = (
  feat: FiveEtoolsFeat,
  options?: FeatConvertOptions
) => FoundryItemFeat;

/**
 * Convert a 5etools optional feature to a Foundry feat item.
 */
export type ConvertOptionalFeature = (
  feature: FiveEtoolsOptionalFeature,
  options?: BaseConvertOptions
) => FoundryItemFeat;

/**
 * Convert a 5etools item/equipment to the appropriate Foundry item type.
 * May return a weapon, equipment, consumable, tool, or loot item.
 */
export type ConvertItem = (
  item: FiveEtoolsItem,
  options?: ItemConvertOptions
) => FoundryItemWeapon | FoundryItemEquipment | FoundryItem;

// ─── Helper function signatures (also pure) ───────────────────────────────────

/**
 * Render a 5etools entry array to an HTML string.
 * Used inside all converters for the description field.
 * See ARCHITECTURE.md for the full entry type list.
 */
export type RenderEntries = (entries: unknown[]) => string;

/**
 * Generate a Foundry-compatible 16-character hex ID.
 * Must be cryptographically random.
 */
export type GenerateId = () => string;

/**
 * Look up multiclass spell slots for a given caster level.
 * See EDGE_CASES.md EC-01.
 */
export type GetMulticlassSpellSlots = (totalCasterLevel: number) => Record<string, { max: number; value: number; override: null }>;

/**
 * Get proficiency bonus for a character level.
 */
export type GetProficiencyBonus = (characterLevel: number) => 2 | 3 | 4 | 5 | 6;

// ─── Converter index (the public API of src/converters/) ─────────────────────

export interface ConverterAPI {
  convertSpell: ConvertSpell;
  convertClass: ConvertClass;
  convertSubclass: ConvertSubclass;
  convertClassFeature: ConvertClassFeature;
  convertBackground: ConvertBackground;
  convertRace: ConvertRace;
  convertFeat: ConvertFeat;
  convertOptionalFeature: ConvertOptionalFeature;
  convertItem: ConvertItem;
}
