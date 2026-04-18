/**
 * src/store/uiStore.ts
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UIStore, WizardType, SpellFilterState, EntityFilterState, Toast } from "../../specs/store-interface";
import { nanoid } from "nanoid";

const DEFAULT_SPELL_FILTERS: SpellFilterState = {
  search: "",
  levels: [],
  schools: [],
  classes: [],
  sources: [],
  concentration: null,
  ritual: null,
  castingTimes: [],
  damageTypes: [],
};

const DEFAULT_ENTITY_FILTERS: EntityFilterState = {
  search: "",
  sources: [],
};

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      activeWizard: null,
      wizardStep: 0,
      wizardData: {},

      openWizard: (type: WizardType) =>
        set({ activeWizard: type, wizardStep: 0, wizardData: {} }),
      closeWizard: () =>
        set({ activeWizard: null, wizardStep: 0, wizardData: {} }),
      nextStep: () => set(s => ({ wizardStep: s.wizardStep + 1 })),
      prevStep: () => set(s => ({ wizardStep: Math.max(0, s.wizardStep - 1) })),
      setWizardData: (key, value) =>
        set(s => ({ wizardData: { ...s.wizardData, [key]: value } })),
      resetWizardData: () => set({ wizardData: {}, wizardStep: 0 }),

      spellFilters: DEFAULT_SPELL_FILTERS,
      classFilters: DEFAULT_ENTITY_FILTERS,
      backgroundFilters: DEFAULT_ENTITY_FILTERS,
      raceFilters: DEFAULT_ENTITY_FILTERS,
      featFilters: DEFAULT_ENTITY_FILTERS,
      itemFilters: DEFAULT_ENTITY_FILTERS,

      setSpellFilter: (key, value) =>
        set(s => ({ spellFilters: { ...s.spellFilters, [key]: value } })),
      setFilter: (type, key, value) =>
        set(s => ({ [`${type}Filters`]: { ...(s[`${type}Filters` as keyof UIStore] as EntityFilterState), [key]: value } })),
      resetFilters: (type) =>
        set(type === "spell"
          ? { spellFilters: DEFAULT_SPELL_FILTERS }
          : { [`${type}Filters`]: DEFAULT_ENTITY_FILTERS }
        ),

      activeSources: [],
      toggleSource: (source) =>
        set(s => ({
          activeSources: s.activeSources.includes(source)
            ? s.activeSources.filter(x => x !== source)
            : [...s.activeSources, source],
        })),
      setActiveSources: (sources) => set({ activeSources: sources }),

      rulesVersion: (import.meta.env.VITE_DEFAULT_RULES_VERSION as "2014" | "2024") ?? "2014",
      setRulesVersion: (v) => set({ rulesVersion: v }),

      toasts: [],
      addToast: (toast) =>
        set(s => ({
          toasts: [...s.toasts, { ...toast, id: nanoid() }],
        })),
      removeToast: (id) =>
        set(s => ({ toasts: s.toasts.filter((t: Toast) => t.id !== id) })),
    }),
    {
      name: "actor-editor-ui",
      // Only persist rules version and active sources — not ephemeral wizard state
      partialize: (s) => ({
        rulesVersion: s.rulesVersion,
        activeSources: s.activeSources,
      }),
    }
  )
);

// ─────────────────────────────────────────────────────────────────────────────

/**
 * src/store/dataStore.ts
 */
import { create as createDataStore } from "zustand";
import type { DataStore } from "../../specs/store-interface";
import type { FiveEtoolsSpell, FiveEtoolsClass, FiveEtoolsSubclass, FiveEtoolsClassFeature } from "../../specs/5etools-schema";

export const useDataStore = createDataStore<DataStore>()((set, get) => ({
  spells: [],
  classes: [],
  subclasses: [],
  classFeatures: [],
  backgrounds: [],
  races: [],
  feats: [],
  items: [],
  optionalFeatures: [],
  homebrewEntities: {
    spells: [], classes: [], subclasses: [], classFeatures: [],
    backgrounds: [], races: [], feats: [], items: [], optionalFeatures: [],
  },

  loadStatus: {
    spells: "idle", classes: "idle", subclasses: "idle", classFeatures: "idle",
    backgrounds: "idle", races: "idle", feats: "idle", items: "idle", optionalFeatures: "idle",
  },
  errors: {},

  setData: (type, data) => set({ [type]: data } as Partial<DataStore>),
  appendData: (type, data) =>
    set(s => ({ [type]: [...(s[type as keyof DataStore] as unknown[]), ...data] } as Partial<DataStore>)),
  setStatus: (type, status) =>
    set(s => ({ loadStatus: { ...s.loadStatus, [type]: status } })),
  setError: (type, message) =>
    set(s => ({ errors: { ...s.errors, [type]: message } })),
  addHomebrew: (type, data) =>
    set(s => ({
      homebrewEntities: {
        ...s.homebrewEntities,
        [type]: [...s.homebrewEntities[type], ...data],
      },
    })),
  clearHomebrew: () =>
    set({ homebrewEntities: { spells:[], classes:[], subclasses:[], classFeatures:[], backgrounds:[], races:[], feats:[], items:[], optionalFeatures:[] } }),

  getSpellsBySource: (sources) => {
    const all = [...get().spells, ...(get().homebrewEntities.spells as FiveEtoolsSpell[])];
    if (!sources.length) return all;
    return all.filter((s: FiveEtoolsSpell) => sources.includes(s.source));
  },
  getClassByName: (name) =>
    [...get().classes, ...(get().homebrewEntities.classes as FiveEtoolsClass[])]
      .find((c: FiveEtoolsClass) => c.name === name),
  getSubclassesForClass: (className) =>
    [...get().subclasses, ...(get().homebrewEntities.subclasses as FiveEtoolsSubclass[])]
      .filter((s: FiveEtoolsSubclass) => s.className === className),
  getFeaturesForClass: (className, upToLevel) =>
    [...get().classFeatures, ...(get().homebrewEntities.classFeatures as FiveEtoolsClassFeature[])]
      .filter((f: FiveEtoolsClassFeature) => f.className === className && f.level <= upToLevel),
}));
