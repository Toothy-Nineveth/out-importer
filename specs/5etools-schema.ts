/**
 * specs/5etools-schema.ts
 *
 * TypeScript interfaces for 5etools JSON data format.
 * These are the INPUT types that converters receive.
 *
 * Source: https://github.com/TheGiddyLimit/5etools-mirror-1
 * Reference: https://5e.tools/renderdemo.html for entry types
 *
 * IMPORTANT: This file must have zero imports.
 */

// ─── Shared ───────────────────────────────────────────────────────────────────

export type FiveEtoolsSource = string; // "PHB", "XGE", "TCE", "SCAG", etc.

/** A 5etools "entry" — the rich text format used for descriptions */
export type FiveEtoolsEntry =
  | string
  | FiveEtoolsEntryEntries
  | FiveEtoolsEntryList
  | FiveEtoolsEntryTable
  | FiveEtoolsEntryInset
  | FiveEtoolsEntryQuote
  | FiveEtoolsEntryAbilityDc
  | FiveEtoolsEntryAbilityAttackMod
  | FiveEtoolsEntryAttack
  | FiveEtoolsEntryOptions
  | FiveEtoolsEntrySection
  | FiveEtoolsEntryInline
  | { type: string; [key: string]: unknown }; // catch-all for unknown types

export interface FiveEtoolsEntryEntries {
  type: "entries";
  name?: string;
  source?: string;
  page?: number;
  entries: FiveEtoolsEntry[];
}

export interface FiveEtoolsEntryList {
  type: "list";
  style?: "list-hang-notitle" | "list-decimal" | string;
  items: FiveEtoolsEntry[];
}

export interface FiveEtoolsEntryTable {
  type: "table";
  caption?: string;
  colLabels?: string[];
  colStyles?: string[];
  rows: FiveEtoolsEntry[][];
}

export interface FiveEtoolsEntryInset {
  type: "inset";
  name?: string;
  entries: FiveEtoolsEntry[];
}

export interface FiveEtoolsEntryQuote {
  type: "quote";
  entries: FiveEtoolsEntry[];
  by?: string;
}

export interface FiveEtoolsEntryAbilityDc {
  type: "abilityDc";
  name: string;
  attributes: string[];
}

export interface FiveEtoolsEntryAbilityAttackMod {
  type: "abilityAttackMod";
  name: string;
  attributes: string[];
}

export interface FiveEtoolsEntryAttack {
  type: "attack";
  attackType: "MW" | "RW" | "MS" | "RS";
  attackEntries: FiveEtoolsEntry[];
  hitEntries: FiveEtoolsEntry[];
}

export interface FiveEtoolsEntryOptions {
  type: "options";
  count?: number;
  entries: FiveEtoolsEntry[];
}

export interface FiveEtoolsEntrySection {
  type: "section";
  name?: string;
  entries: FiveEtoolsEntry[];
}

export interface FiveEtoolsEntryInline {
  type: "inline";
  entries: FiveEtoolsEntry[];
}

// ─── Spell ────────────────────────────────────────────────────────────────────

export interface FiveEtoolsSpell {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  school: "A" | "C" | "D" | "E" | "EV" | "I" | "N" | "T";
  time: Array<{
    number: number;
    unit: "action" | "bonus" | "reaction" | "minute" | "hour" | "day";
    condition?: string;
  }>;
  range: {
    type: "point" | "radius" | "cone" | "line" | "cube" | "sphere" | "hemisphere" | "cylinder" | "special" | "touch" | "self";
    distance?: { type: "feet" | "miles" | "self" | "touch" | "sight" | "unlimited"; amount?: number };
  };
  components?: {
    v?: boolean;
    s?: boolean;
    m?: string | { text: string; cost?: number; consume?: boolean };
    r?: boolean; // royalty component (Acquisitions Inc)
  };
  duration?: Array<{
    type: "instant" | "timed" | "permanent" | "special";
    duration?: { type: "round" | "minute" | "hour" | "day" | "year"; amount: number; upTo?: boolean };
    concentration?: boolean;
    ends?: string[];
  }>;
  entries: FiveEtoolsEntry[];
  entriesHigherLevel?: FiveEtoolsEntry[];
  ritual?: boolean;
  concentration?: boolean;
  damageInflict?: string[];
  damageResist?: string[];
  damageImmune?: string[];
  damageVulnerable?: string[];
  conditionInflict?: string[];
  savingThrow?: string[];
  spellAttack?: Array<"M" | "R" | "O">;
  miscTags?: string[];
  areaTags?: string[];
  scalingLevelDice?: { label: string; scaling: string };
  classes?: {
    fromClassList?: Array<{ name: string; source: string }>;
    fromSubclass?: Array<{ class: { name: string; source: string }; subclass: { name: string; source: string } }>;
  };
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
  srd?: boolean;
  basicRules?: boolean;
}

// ─── Class ────────────────────────────────────────────────────────────────────

export interface FiveEtoolsClassFeatureRef {
  classFeature: string; // "Action Surge|Fighter|PHB|1"
  gainSubclassFeature?: boolean;
}

export interface FiveEtoolsClassTableGroup {
  title?: string;
  subclasses?: Array<{ name: string; source: string }>;
  colLabels: string[];
  rows: Array<Array<string | number | { type: string; toRoll?: Array<{ faces: number; number: number }> }>>;
  rowsSpellProgression?: Array<Array<string | number | { type: string; toRoll?: Array<{ faces: number; number: number }> }>>;
}

export interface FiveEtoolsOptionalFeatureProgression {
  name: string;
  featureType: string[];
  progression: number[] | Record<string, number>;
}

export interface FiveEtoolsClass {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  edition?: string;
  hd: { number: number; faces: number };
  proficiency: string[]; // ability abbreviations e.g. ["str", "con"]
  spellcastingAbility?: string;
  primaryAbility?: Array<Record<string, boolean>>;
  casterProgression?: "full" | "1/2" | "1/3" | "pact" | "artificer";
  spellsKnownProgression?: number[];
  spellsKnownProgressTable?: number[];
  spellsKnownProgressionFixed?: number[];
  spellsKnownProgressionFixedByLevel?: Record<string, Record<string, number>>;
  cantripProgression?: number[];
  preparedSpells?: string;
  preparedSpellsProgression?: number[];
  optionalfeatureProgression?: FiveEtoolsOptionalFeatureProgression[];
  startingProficiencies?: {
    armor?: string[];
    weapons?: string[];
    tools?: string[];
    skills?: Array<{ choose: { from: string[]; count: number } }>;
  };
  startingEquipment?: {
    additionalFromBackground?: boolean;
    default?: string[];
    goldAlternative?: string;
    defaultData?: unknown[];
  };
  classTableGroups?: FiveEtoolsClassTableGroup[];
  classFeatures?: Array<FiveEtoolsClassFeatureRef | string>;
  additionalSpells?: unknown[];
  classSpells?: Array<{ source?: string; [key: string]: unknown }>;
  subclassTitle?: string;
  subclasses?: FiveEtoolsSubclass[];
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
  srd?: boolean;
  basicRules?: boolean;
}

export interface FiveEtoolsSubclass {
  name: string;
  shortName: string;
  source: FiveEtoolsSource;
  page?: number;
  className: string;
  classSource: FiveEtoolsSource;
  subclassFeatures?: Array<FiveEtoolsClassFeatureRef | string>;
  spellcastingAbility?: string;
  casterProgression?: "full" | "1/2" | "1/3";
  additionalSpells?: unknown[];
  subclassTableGroups?: FiveEtoolsClassTableGroup[];
  cantripProgression?: number[];
  spellsKnownProgression?: number[];
  spellsKnownProgressionFixed?: number[];
  preparedSpells?: string;
  preparedSpellsProgression?: number[];
  subclassSpells?: Array<{ source?: string; [key: string]: unknown }>;
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
}

export interface FiveEtoolsClassFeature {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  className: string;
  classSource: FiveEtoolsSource;
  subclassShortName?: string;
  subclassSource?: FiveEtoolsSource;
  level: number;
  header?: number;
  entries: FiveEtoolsEntry[];
  isClassFeatureVariant?: boolean;
  optionalFeature?: boolean;
  consumes?: { name: string; amount?: number };
}

// ─── Background ───────────────────────────────────────────────────────────────

export interface FiveEtoolsBackground {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  skillProficiencies?: Array<Record<string, boolean | { choose: { from: string[]; count: number } }>>;
  languageProficiencies?: Array<Record<string, boolean | { anyStandard: number }>>;
  toolProficiencies?: Array<Record<string, boolean | { choose: { from: string[]; count: number } }>>;
  startingEquipment?: unknown[];
  entries: FiveEtoolsEntry[];
  feats?: Array<Record<string, boolean>>;
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
  srd?: boolean;
}

// ─── Race / Species ───────────────────────────────────────────────────────────

export interface FiveEtoolsRace {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  size?: string[];
  speed?: number | {
    walk?: number; fly?: number; swim?: number; climb?: number; burrow?: number;
    hover?: boolean; equal?: boolean; choose?: unknown;
  };
  ability?: Array<Record<string, number | { choose: unknown }>>;
  languageProficiencies?: Array<Record<string, boolean | { anyStandard: number }>>;
  skillProficiencies?: Array<Record<string, boolean | { choose: unknown }>>;
  darkvision?: number;
  traitTags?: string[];
  entries: FiveEtoolsEntry[];
  subraces?: FiveEtoolsRace[];
  raceName?: string; // for variants
  raceSource?: string;
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
  feats?: Array<Record<string, boolean>>;
  srd?: boolean;
}

// ─── Feat ─────────────────────────────────────────────────────────────────────

export interface FiveEtoolsFeat {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  prerequisite?: Array<{
    level?: { level: number; class?: { name: string } };
    ability?: Array<Record<string, number>>;
    proficiency?: Array<{ armor: string } | { weapon: string }>;
    spellcasting?: boolean;
    race?: Array<{ name: string; subrace?: string }>;
  }>;
  ability?: Array<Record<string, number | { choose: { from: string[]; count: number; amount: number } }>>;
  skillProficiencies?: Array<Record<string, boolean | { choose: unknown }>>;
  languageProficiencies?: Array<Record<string, boolean | { anyStandard: number }>>;
  toolProficiencies?: Array<Record<string, boolean | { choose: unknown }>>;
  entries: FiveEtoolsEntry[];
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
  srd?: boolean;
}

// ─── Optional Feature ─────────────────────────────────────────────────────────

export interface FiveEtoolsOptionalFeature {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  featureType?: Array<"OF" | "AI" | "ED" | "EI" | "MM" | "AS" | "MV" | "FS" | string>;
  prerequisite?: Array<Record<string, unknown>>;
  additionalSpells?: unknown[];
  entries: FiveEtoolsEntry[];
  consumes?: { name: string; amount?: number };
  isClassFeatureVariant?: boolean;
}

// ─── Item / Equipment ─────────────────────────────────────────────────────────

export interface FiveEtoolsItem {
  name: string;
  source: FiveEtoolsSource;
  page?: number;
  type?: string; // "$A", "G", "HA", "LA", "MA", "SHP", "T", "TG", "VEH", "WD", "WO", etc.
  typeAlt?: string;
  rarity?: "none" | "common" | "uncommon" | "rare" | "very rare" | "legendary" | "artifact" | "varies" | "unknown";
  weight?: number;
  value?: number; // in copper pieces
  weaponCategory?: "simple" | "martial";
  property?: string[];
  dmg1?: string;
  dmg2?: string;
  dmgType?: string;
  range?: string;
  reload?: number;
  ac?: number;
  strength?: number;
  stealth?: boolean;
  entries?: FiveEtoolsEntry[];
  additionalEntries?: FiveEtoolsEntry[];
  fluff?: { images?: Array<{ type: "image"; href: { type: "external"; url: string } }> };
  attunement?: boolean | string;
  reqAttune?: string;
  srd?: boolean;
  wondrous?: boolean;
  tattoo?: boolean;
  staff?: boolean;
  rod?: boolean;
  ring?: boolean;
  poison?: boolean;
  ammunition?: boolean;
  quantity?: number;
}

// ─── Data index files ─────────────────────────────────────────────────────────

export interface FiveEtoolsSpellIndex { [source: string]: string }   // source → filename
export interface FiveEtoolsSpellFile { spell: FiveEtoolsSpell[] }

export interface FiveEtoolsClassFile {
  class: FiveEtoolsClass[];
  subclass?: FiveEtoolsSubclass[];
  classFeature?: FiveEtoolsClassFeature[];
  subclassFeature?: FiveEtoolsClassFeature[];
}
export interface FiveEtoolsClassIndex { [className: string]: string }

export interface FiveEtoolsBackgroundFile { background: FiveEtoolsBackground[] }
export interface FiveEtoolsRaceFile { race: FiveEtoolsRace[] }
export interface FiveEtoolsFeatFile { feat: FiveEtoolsFeat[] }
export interface FiveEtoolsItemFile { item: FiveEtoolsItem[]; baseitem?: FiveEtoolsItem[] }
export interface FiveEtoolsOptionalFeatureFile { optionalfeature: FiveEtoolsOptionalFeature[] }

// ─── Generic entity type ──────────────────────────────────────────────────────

export type FiveEtoolsEntity =
  | FiveEtoolsSpell
  | FiveEtoolsClass
  | FiveEtoolsSubclass
  | FiveEtoolsBackground
  | FiveEtoolsRace
  | FiveEtoolsFeat
  | FiveEtoolsItem
  | FiveEtoolsOptionalFeature;
