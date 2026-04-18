/**
 * specs/actor-schema.ts
 *
 * The complete TypeScript interface for a valid Foundry dnd5e Actor JSON document.
 * This is the OUTPUT shape of the entire application. Everything the app does
 * ultimately results in a value conforming to FoundryActorJSON.
 *
 * Target: Foundry VTT v12, dnd5e system 3.x–4.x
 *
 * IMPORTANT: This file must have zero imports. It is the root of the type graph.
 */

// ─── Primitive helpers ────────────────────────────────────────────────────────

export type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha";
export type SkillKey =
  | "acr" | "ani" | "arc" | "ath" | "dec" | "his"
  | "ins" | "itm" | "inv" | "med" | "nat" | "prc"
  | "prf" | "per" | "rel" | "slt" | "ste" | "sur";

export type FoundryItemType =
  | "weapon" | "equipment" | "consumable" | "tool" | "loot"
  | "class" | "subclass" | "spell" | "feat" | "race" | "background"
  | "container";

export type SpellLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type SpellSchool = "abj" | "con" | "div" | "enc" | "evo" | "ill" | "nec" | "trs";
export type ActivationType = "action" | "bonus" | "reaction" | "minute" | "hour" | "day" | "special" | "legendary" | "lair" | "none";
export type DistanceUnit = "ft" | "mi" | "m" | "km" | "self" | "touch" | "spec" | "any" | "none";
export type AreaTargetType = "cone" | "cube" | "cylinder" | "line" | "radius" | "sphere" | "square" | "wall" | "creature" | "object" | "space" | "point";
export type DurationUnit = "inst" | "turn" | "round" | "minute" | "hour" | "day" | "month" | "year" | "perm" | "spec";
export type ActorSize = "tiny" | "sm" | "med" | "lg" | "huge" | "grg";
export type CreatureType = "aberration" | "beast" | "celestial" | "construct" | "dragon" | "elemental" | "fey" | "fiend" | "giant" | "humanoid" | "monstrosity" | "ooze" | "plant" | "undead";
export type DamageType = "acid" | "bludgeoning" | "cold" | "fire" | "force" | "lightning" | "necrotic" | "piercing" | "poison" | "psychic" | "radiant" | "slashing" | "thunder";
export type ConditionType = "blinded" | "charmed" | "deafened" | "diseased" | "exhaustion" | "frightened" | "grappled" | "incapacitated" | "invisible" | "paralyzed" | "petrified" | "poisoned" | "prone" | "restrained" | "stunned" | "unconscious";
export type Language = "common" | "elvish" | "dwarvish" | "gnomish" | "halfling" | "orc" | "abyssal" | "celestial" | "draconic" | "deep" | "infernal" | "primordial" | "sylvan" | "undercommon" | string;
export type WeaponProficiency = "sim" | "mar" | string;
export type ArmorProficiency = "lgt" | "med" | "hvy" | "shl" | string;

// ─── Advancement types ────────────────────────────────────────────────────────

export interface FoundryAdvancement {
  _id: string;
  type: "HitPoints" | "AbilityScoreImprovement" | "Trait" | "ItemGrant" | "ScaleValue" | "Size" | "Subclass" | string;
  title?: string;
  icon?: string;
  level?: number;
  configuration: Record<string, unknown>;
  value: Record<string, unknown>;
  classRestriction?: "primary" | "multiclass";
}

// ─── Active Effects ───────────────────────────────────────────────────────────

export interface FoundryActiveEffect {
  _id?: string | null;
  name: string;
  img?: string;
  origin?: string;
  disabled?: boolean;
  transfer?: boolean;
  duration?: {
    startTime?: number | null;
    seconds?: number | null;
    combat?: string | null;
    rounds?: number | null;
    turns?: number | null;
    startRound?: number | null;
    startTurn?: number | null;
  };
  changes?: Array<{
    key: string;
    mode: 0 | 1 | 2 | 3 | 4 | 5; // CUSTOM, MULTIPLY, ADD, DOWNGRADE, UPGRADE, OVERRIDE
    value: string;
    priority?: number;
  }>;
  flags?: Record<string, unknown>;
}

// ─── Item system data ─────────────────────────────────────────────────────────

interface FoundryItemSystemBase {
  description: { value: string; chat?: string };
  source?: { book?: string; page?: string; custom?: string };
}

export interface FoundryItemSystemSpell extends FoundryItemSystemBase {
  level: SpellLevel;
  school: SpellSchool;
  components: {
    vocal: boolean;
    somatic: boolean;
    material: boolean;
    ritual: boolean;
    concentration: boolean;
  };
  materials: { value: string; consumed: boolean; cost: number; supply?: number };
  preparation: { mode: "prepared" | "always" | "atwill" | "innate" | "pact" | "ritual"; prepared: boolean };
  scaling: { mode: "none" | "cantrip" | "level"; formula: string };
  activation: { type: ActivationType; cost: number; condition?: string };
  duration: { value: string; units: DurationUnit };
  target: { value: number | null; width?: number | null; units: DistanceUnit | ""; type: AreaTargetType | "self" | "creature" | "object" | "space" | "" };
  range: { value: number | null; long?: number | null; units: DistanceUnit };
  damage: { parts: Array<[string, DamageType | ""]>; versatile?: string };
  formula?: string;
  save?: { ability: string; dc: number | null; scaling: "spell" | "flat" | string };
  consume?: { type: string; target: string | null; amount: number | null };
  uses?: { value: number; max: string; per: "sr" | "lr" | "day" | "charges" | null };
}

export interface FoundryItemSystemClass extends FoundryItemSystemBase {
  identifier: string;
  levels: number;
  hitDice: `d${number}`;
  hitDiceUsed: number;
  saves: AbilityKey[];
  skills: {
    number: number;
    choices: SkillKey[];
    value?: SkillKey[];
  };
  spellcasting: {
    progression: "none" | "full" | "half" | "third" | "pact" | "artificer";
    ability: AbilityKey | "";
  };
  primaryAbility?: { value: AbilityKey[]; all?: boolean };
}

export interface FoundryItemSystemSubclass extends FoundryItemSystemBase {
  identifier: string;
  classIdentifier: string;
  spellcasting?: {
    progression: "none" | "full" | "half" | "third";
    ability: AbilityKey | "";
  };
}

export interface FoundryItemSystemFeat extends FoundryItemSystemBase {
  activation?: { type: ActivationType; cost: number };
  duration?: { value: string; units: DurationUnit };
  target?: { value: number | null; type: string };
  range?: { value: number | null; units: DistanceUnit };
  damage?: { parts: Array<[string, DamageType | ""]> };
  save?: { ability: string; dc: number | null; scaling: string };
  uses?: { value: number; max: string; per: string | null };
  requirements?: string;
  recharge?: { value: number | null; charged: boolean };
  type?: { value: string; subtype?: string };
}

export interface FoundryItemSystemWeapon extends FoundryItemSystemBase {
  quantity: number;
  weight: number;
  price: { value: number; denomination: "pp" | "gp" | "ep" | "sp" | "cp" };
  attunement: 0 | 1 | 2;
  equipped: boolean;
  rarity: "" | "common" | "uncommon" | "rare" | "veryRare" | "legendary" | "artifact";
  identified: boolean;
  activation: { type: ActivationType; cost: number };
  duration: { value: string; units: DurationUnit };
  target: { value: number | null; type: string };
  range: { value: number | null; long: number | null; units: DistanceUnit };
  damage: { parts: Array<[string, DamageType]>; versatile: string };
  formula: string;
  save?: { ability: string; dc: number | null; scaling: string };
  weaponType: "simpleM" | "simpleR" | "martialM" | "martialR" | "natural" | "improv" | "siege";
  baseItem?: string;
  properties?: Record<string, boolean>;
  proficient?: boolean;
}

export interface FoundryItemSystemEquipment extends FoundryItemSystemBase {
  quantity: number;
  weight: number;
  price: { value: number; denomination: string };
  attunement: 0 | 1 | 2;
  equipped: boolean;
  rarity: string;
  identified: boolean;
  armor?: { type: "light" | "medium" | "heavy" | "natural" | "shield"; value: number; dex?: number | null };
  speed?: { value: number | null; conditions: string; units: string };
  strength?: number;
  stealth?: boolean;
}

export interface FoundryItemSystemBackground extends FoundryItemSystemBase {
  // Mostly empty system data — content is in advancement
}

export interface FoundryItemSystemRace extends FoundryItemSystemBase {
  // Mostly empty system data — content is in advancement
  movement?: { walk: number; burrow?: number; climb?: number; fly?: number; swim?: number; hover?: boolean; units?: "ft" | "m" };
  senses?: { darkvision?: number; blindsight?: number; tremorsense?: number; truesight?: number; units?: "ft" | "m" };
  type?: { value: CreatureType; subtype?: string; swarm?: string; custom?: string };
}

// ─── Item document ────────────────────────────────────────────────────────────

export interface FoundryItem {
  _id?: string | null;
  name: string;
  type: FoundryItemType;
  img: string;
  system:
    | FoundryItemSystemSpell
    | FoundryItemSystemClass
    | FoundryItemSystemSubclass
    | FoundryItemSystemFeat
    | FoundryItemSystemWeapon
    | FoundryItemSystemEquipment
    | FoundryItemSystemBackground
    | FoundryItemSystemRace
    | Record<string, unknown>;
  advancement?: FoundryAdvancement[];
  effects?: FoundryActiveEffect[];
  flags?: Record<string, unknown>;
  sort?: number;
}

// Typed item variants
export interface FoundryItemSpell extends FoundryItem { type: "spell"; system: FoundryItemSystemSpell }
export interface FoundryItemClass extends FoundryItem { type: "class"; system: FoundryItemSystemClass; advancement: FoundryAdvancement[] }
export interface FoundryItemSubclass extends FoundryItem { type: "subclass"; system: FoundryItemSystemSubclass }
export interface FoundryItemFeat extends FoundryItem { type: "feat"; system: FoundryItemSystemFeat }
export interface FoundryItemWeapon extends FoundryItem { type: "weapon"; system: FoundryItemSystemWeapon }
export interface FoundryItemEquipment extends FoundryItem { type: "equipment"; system: FoundryItemSystemEquipment }
export interface FoundryItemBackground extends FoundryItem { type: "background"; system: FoundryItemSystemBackground; advancement: FoundryAdvancement[] }
export interface FoundryItemRace extends FoundryItem { type: "race"; system: FoundryItemSystemRace; advancement: FoundryAdvancement[] }

// ─── Actor system data ────────────────────────────────────────────────────────

export interface FoundryActorSystem {
  abilities: Record<AbilityKey, {
    value: number;
    proficient?: 0 | 1;
    bonuses?: { check: string; save: string };
    min?: number;
  }>;

  attributes: {
    hp: { value: number; min: number; max: number; temp?: number; tempmax?: number; formula?: string };
    ac: { flat: number | null; calc: "default" | "flat" | "natural" | string; formula: string };
    init: { ability?: AbilityKey; bonus?: string };
    movement: { walk: number; burrow?: number; climb?: number; fly?: number; swim?: number; hover?: boolean; units: "ft" | "m" };
    attunement?: { max: number };
    senses: { darkvision: number; blindsight?: number; tremorsense?: number; truesight?: number; units: "ft" | "m"; special?: string };
    spellcasting: AbilityKey | "";
    prof: number;
    hd: { spent: number };
    death: { success: number; failure: number };
    exhaustion: number;
    inspiration: boolean;
  };

  details: {
    level?: number;      // character total level (derived; set on export)
    xp?: { value: number; min?: number; max?: number };
    background: string;
    originalClass?: string;
    race: string;
    alignment: string;
    appearance: string;
    biography: { value: string; public?: string };
    bond?: string;
    flaw?: string;
    ideal?: string;
    trait?: string;
    type?: { value: CreatureType | ""; subtype?: string; custom?: string };
    environment?: string;
    cr?: number;
    spellLevel?: number;
  };

  traits: {
    size: ActorSize;
    di: { value: DamageType[]; bypasses?: string[]; custom: string };
    dr: { value: DamageType[]; bypasses?: string[]; custom: string };
    dv: { value: DamageType[]; bypasses?: string[]; custom: string };
    ci: { value: ConditionType[]; custom: string };
    languages: { value: Language[]; communication?: string[]; custom: string };
    weaponProf: { value: WeaponProficiency[]; mastery?: string[]; custom: string };
    armorProf: { value: ArmorProficiency[]; custom: string };
    toolProf: { value: string[]; custom: string };
  };

  skills: Partial<Record<SkillKey, {
    value: 0 | 1 | 2;           // 0 = none, 1 = proficient, 2 = expertise
    ability: AbilityKey;
    bonuses?: { check: string; passive: string };
  }>>;

  spells: {
    spell1?: { value: number; override: number | null; max: number };
    spell2?: { value: number; override: number | null; max: number };
    spell3?: { value: number; override: number | null; max: number };
    spell4?: { value: number; override: number | null; max: number };
    spell5?: { value: number; override: number | null; max: number };
    spell6?: { value: number; override: number | null; max: number };
    spell7?: { value: number; override: number | null; max: number };
    spell8?: { value: number; override: number | null; max: number };
    spell9?: { value: number; override: number | null; max: number };
    pact?:   { value: number; override: number | null; max: number; level?: number };
  };

  currency: { pp: number; gp: number; ep: number; sp: number; cp: number };
  resources?: {
    primary?:   { value: number; max: number; sr: boolean; lr: boolean; label: string };
    secondary?: { value: number; max: number; sr: boolean; lr: boolean; label: string };
    tertiary?:  { value: number; max: number; sr: boolean; lr: boolean; label: string };
  };
}

// ─── Top-level Actor document ─────────────────────────────────────────────────

export interface FoundryActorJSON {
  _id: string | null;
  name: string;
  type: "character" | "npc";
  img: string;
  system: FoundryActorSystem;
  items: FoundryItem[];
  effects: FoundryActiveEffect[];
  folder: string | null;
  sort: number;
  ownership: { default: number; [userId: string]: number };
  flags: {
    [moduleName: string]: unknown;
    "actor-editor"?: { exportedAt?: string; version?: string };
    plutonium?: { sourceIdentifier?: string; version?: string };
  };
}

// ─── Default factory ──────────────────────────────────────────────────────────

export function createDefaultActor(name = "New Character"): FoundryActorJSON {
  return {
    _id: null,
    name,
    type: "character",
    img: "icons/svg/mystery-man.svg",
    system: {
      abilities: {
        str: { value: 10, proficient: 0, bonuses: { check: "", save: "" } },
        dex: { value: 10, proficient: 0, bonuses: { check: "", save: "" } },
        con: { value: 10, proficient: 0, bonuses: { check: "", save: "" } },
        int: { value: 10, proficient: 0, bonuses: { check: "", save: "" } },
        wis: { value: 10, proficient: 0, bonuses: { check: "", save: "" } },
        cha: { value: 10, proficient: 0, bonuses: { check: "", save: "" } },
      },
      attributes: {
        hp: { value: 0, min: 0, max: 0, formula: "" },
        ac: { flat: null, calc: "default", formula: "" },
        init: { ability: "dex", bonus: "" },
        movement: { walk: 30, units: "ft" },
        senses: { darkvision: 0, units: "ft" },
        spellcasting: "",
        prof: 2,
        hd: { spent: 0 },
        death: { success: 0, failure: 0 },
        exhaustion: 0,
        inspiration: false,
      },
      details: {
        background: "",
        race: "",
        alignment: "",
        appearance: "",
        biography: { value: "" },
      },
      traits: {
        size: "med",
        di: { value: [], custom: "" },
        dr: { value: [], custom: "" },
        dv: { value: [], custom: "" },
        ci: { value: [], custom: "" },
        languages: { value: ["common"], custom: "" },
        weaponProf: { value: [], custom: "" },
        armorProf: { value: [], custom: "" },
        toolProf: { value: [], custom: "" },
      },
      skills: {
        acr: { value: 0, ability: "dex" },
        ani: { value: 0, ability: "wis" },
        arc: { value: 0, ability: "int" },
        ath: { value: 0, ability: "str" },
        dec: { value: 0, ability: "cha" },
        his: { value: 0, ability: "int" },
        ins: { value: 0, ability: "wis" },
        itm: { value: 0, ability: "cha" },
        inv: { value: 0, ability: "int" },
        med: { value: 0, ability: "wis" },
        nat: { value: 0, ability: "int" },
        prc: { value: 0, ability: "wis" },
        prf: { value: 0, ability: "cha" },
        per: { value: 0, ability: "cha" },
        rel: { value: 0, ability: "int" },
        slt: { value: 0, ability: "dex" },
        ste: { value: 0, ability: "dex" },
        sur: { value: 0, ability: "wis" },
      },
      spells: {},
      currency: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 },
    },
    items: [],
    effects: [],
    folder: null,
    sort: 0,
    ownership: { default: 0 },
    flags: {},
  };
}
