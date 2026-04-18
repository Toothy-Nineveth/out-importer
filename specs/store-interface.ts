/**
 * specs/store-interface.ts
 *
 * Zustand store shape contracts.
 * The ADE implements these in src/store/.
 * UI components read from these stores; wizards dispatch to them.
 */

import type { FoundryActorJSON, FoundryItem, FoundryItemType, FoundryActiveEffect, AbilityKey, SkillKey } from "./actor-schema";
import type { FiveEtoolsSpell, FiveEtoolsClass, FiveEtoolsSubclass, FiveEtoolsBackground, FiveEtoolsRace, FiveEtoolsFeat, FiveEtoolsItem, FiveEtoolsOptionalFeature, FiveEtoolsClassFeature } from "./5etools-schema";

// ─── Actor store ──────────────────────────────────────────────────────────────

export interface ActorStore {
  actor: FoundryActorJSON;

  // ── Ability scores
  setAbilityScore: (ability: AbilityKey, value: number) => void;
  setAbilityProficiency: (ability: AbilityKey, proficient: 0 | 1) => void;

  // ── Skills
  setSkillProficiency: (skill: SkillKey, value: 0 | 1 | 2) => void;

  // ── Items
  addItems: (items: FoundryItem[]) => void;
  removeItem: (itemId: string) => void;
  updateItem: (itemId: string, patch: Partial<FoundryItem>) => void;
  hasItemOfType: (type: FoundryItemType, identifier?: string) => boolean;
  getClassLevel: (classIdentifier: string) => number;

  // ── Effects
  addEffects: (effects: FoundryActiveEffect[]) => void;

  // ── System fields (deep patch)
  patchSystem: (patch: Record<string, unknown>) => void;

  // ── Details
  setName: (name: string) => void;
  setPortrait: (imgUrl: string, exportImgUrl: string) => void;
  setAlignment: (alignment: string) => void;
  setBiography: (html: string) => void;
  setAppearance: (text: string) => void;

  // ── Spell slots (recalculated after class import)
  recalculateSpellSlots: () => void;

  // ── Lifecycle
  newCharacter: () => void;
  loadFromJSON: (json: FoundryActorJSON) => void;
  getExportJSON: () => FoundryActorJSON;  // applies sanitization before export
}

// ─── UI store ─────────────────────────────────────────────────────────────────

export type WizardType =
  | "class"
  | "spell"
  | "background"
  | "race"
  | "feat"
  | "item"
  | "optionalFeature";

export interface SpellFilterState {
  search: string;
  levels: number[];
  schools: string[];
  classes: string[];
  sources: string[];
  concentration: boolean | null;
  ritual: boolean | null;
  castingTimes: string[];
  damageTypes: string[];
}

export interface EntityFilterState {
  search: string;
  sources: string[];
}

export interface UIStore {
  // ── Wizard state
  activeWizard: WizardType | null;
  wizardStep: number;
  wizardData: Record<string, unknown>;  // wizard-specific transient state

  openWizard: (type: WizardType) => void;
  closeWizard: () => void;
  nextStep: () => void;
  prevStep: () => void;
  setWizardData: (key: string, value: unknown) => void;
  resetWizardData: () => void;

  // ── Filters
  spellFilters: SpellFilterState;
  classFilters: EntityFilterState;
  backgroundFilters: EntityFilterState;
  raceFilters: EntityFilterState;
  featFilters: EntityFilterState;
  itemFilters: EntityFilterState;

  setSpellFilter: <K extends keyof SpellFilterState>(key: K, value: SpellFilterState[K]) => void;
  setFilter: (type: Exclude<WizardType, "spell">, key: keyof EntityFilterState, value: string) => void;
  resetFilters: (type: WizardType) => void;

  // ── Source selection
  activeSources: string[];
  toggleSource: (source: string) => void;
  setActiveSources: (sources: string[]) => void;

  // ── Rules version
  rulesVersion: "2014" | "2024";
  setRulesVersion: (v: "2014" | "2024") => void;

  // ── Toast / notification
  toasts: Toast[];
  addToast: (toast: Omit<Toast, "id">) => void;
  removeToast: (id: string) => void;
}

export interface Toast {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  durationMs?: number;
}

// ─── Data store ───────────────────────────────────────────────────────────────

export type DataType =
  | "spells"
  | "classes"
  | "subclasses"
  | "classFeatures"
  | "backgrounds"
  | "races"
  | "feats"
  | "items"
  | "optionalFeatures";

export type LoadStatus = "idle" | "loading" | "cached" | "fresh" | "error";

export interface DataStore {
  spells: FiveEtoolsSpell[];
  classes: FiveEtoolsClass[];
  subclasses: FiveEtoolsSubclass[];
  classFeatures: FiveEtoolsClassFeature[];
  backgrounds: FiveEtoolsBackground[];
  races: FiveEtoolsRace[];
  feats: FiveEtoolsFeat[];
  items: FiveEtoolsItem[];
  optionalFeatures: FiveEtoolsOptionalFeature[];
  homebrewEntities: Record<DataType, unknown[]>;

  loadStatus: Record<DataType, LoadStatus>;
  errors: Partial<Record<DataType, string>>;

  setData: (type: DataType, data: unknown[]) => void;
  appendData: (type: DataType, data: unknown[]) => void;
  setStatus: (type: DataType, status: LoadStatus) => void;
  setError: (type: DataType, message: string) => void;
  addHomebrew: (type: DataType, data: unknown[]) => void;
  clearHomebrew: () => void;

  // Convenience selectors (memoized in practice with selectors)
  getSpellsBySource: (sources: string[]) => FiveEtoolsSpell[];
  getClassByName: (name: string) => FiveEtoolsClass | undefined;
  getSubclassesForClass: (className: string) => FiveEtoolsSubclass[];
  getFeaturesForClass: (className: string, upToLevel: number) => FiveEtoolsClassFeature[];
}
