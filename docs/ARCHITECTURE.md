# Architecture: Foundry Actor Editor

## What this app does

This is a standalone web application that replicates the Plutonium FoundryVTT module's character import workflow — specifically the "import to actor" path — without requiring Foundry to be running. Users build a character by importing classes, spells, backgrounds, feats, and items from 5etools data, then export a valid Foundry dnd5e Actor JSON that can be dragged straight into a Foundry world.

## The core insight from reverse-engineering Plutonium

Plutonium's importer has two halves:

```
┌─────────────────────────────────────────────┐
│  HALF 1 — Pure conversion (no Foundry needed) │
│                                               │
│  ImportListActor.js   ← UI                   │
│  DataConverter*.js    ← 5etools → dnd5e schema│
└──────────────────────┬──────────────────────┘
                       │ plain JS object
┌──────────────────────▼──────────────────────┐
│  HALF 2 — Foundry write (Foundry required)   │
│                                               │
│  actor.createEmbeddedDocuments()             │
│  Actor.create()                              │
└─────────────────────────────────────────────┘
```

This app **is** Half 1. The export button **replaces** Half 2 — instead of writing to Foundry's DB, we write to a JSON file which Foundry then reads via its native "Import Data" right-click menu.

---

## Layer architecture

```
src/
├── types/            ← TypeScript interfaces (no logic)
├── core/             ← Pure utility functions (no React, no network)
├── converters/       ← Pure transform functions: 5etools → Foundry schema
├── store/            ← Zustand stores (state management)
├── hooks/            ← React hooks (data fetching, IndexedDB, derived state)
└── ui/
    ├── components/   ← Presentational components (no store access)
    ├── wizards/      ← Import wizard flows (read uiStore, dispatch to actorStore)
    └── layout/       ← Character sheet panels (read actorStore, display only)
```

### Layer rules (strict)

| Layer | Can import from | Cannot import from |
|---|---|---|
| `types/` | nothing | — |
| `core/` | `types/` | everything else |
| `converters/` | `types/`, `core/` | `store/`, `hooks/`, `ui/` |
| `store/` | `types/`, `core/`, `converters/` | `hooks/`, `ui/` |
| `hooks/` | `types/`, `core/`, `converters/`, `store/` | `ui/` |
| `ui/components/` | `types/`, `core/` | `store/`, `hooks/` (props only) |
| `ui/wizards/` | everything except other `wizards/` | — |
| `ui/layout/` | `types/`, `core/`, `store/`, `hooks/` | `wizards/` |

This keeps the converter layer fully testable in Node without any browser globals.

---

## Data flow

```
5etools CDN (network / IndexedDB cache)
        │
        │  raw 5etools JSON
        ▼
  src/hooks/useDataLoader.ts
        │
        │  stores in dataStore (Zustand)
        ▼
  src/ui/wizards/*   ← user selects entities, configures options
        │
        │  selected 5etools entity + user config
        ▼
  src/converters/*   ← pure transform
        │
        │  FoundryItem document object
        ▼
  src/store/actorStore.ts   ← push into actor.items[]
        │
        │  full FoundryActorJSON
        ▼
  src/ui/layout/*    ← render the character sheet
        │
        │  (on export click)
        ▼
  src/core/exporter.ts → validate → Blob → download
```

---

## State stores

### actorStore (Zustand)

Shape exactly mirrors a Foundry Actor document. This is the central invariant of the whole app.

```typescript
interface ActorStore {
  actor: FoundryActorJSON;

  // Ability scores
  setAbility: (ability: AbilityKey, value: number) => void;
  setProficiency: (ability: AbilityKey, proficient: 0 | 1) => void;

  // Items
  addItem: (item: FoundryItem) => void;
  removeItem: (itemName: string, itemType: FoundryItemType) => void;
  updateItem: (itemName: string, patch: Partial<FoundryItem>) => void;

  // System fields
  setDetail: (key: keyof FoundryActorSystem['details'], value: unknown) => void;
  setSkillProficiency: (skill: SkillKey, value: 0 | 1 | 2) => void;
  addLanguage: (lang: string) => void;
  addTrait: (traitKey: TraitKey, value: string) => void;

  // Portrait
  setPortrait: (url: string) => void;

  // Reset
  newCharacter: () => void;
  loadFromJSON: (json: FoundryActorJSON) => void;
}
```

### uiStore (Zustand)

```typescript
interface UIStore {
  activeWizard: WizardType | null;   // 'class' | 'spell' | 'background' | etc.
  wizardStep: number;
  spellFilters: SpellFilterState;
  itemFilters: ItemFilterState;
  featFilters: FeatFilterState;
  selectedSources: string[];

  openWizard: (type: WizardType) => void;
  closeWizard: () => void;
  nextStep: () => void;
  prevStep: () => void;
  setSpellFilter: (key: keyof SpellFilterState, value: unknown) => void;
  toggleSource: (source: string) => void;
}
```

### dataStore (Zustand)

```typescript
interface DataStore {
  spells: FiveEtoolsSpell[];
  classes: FiveEtoolsClass[];
  subclasses: FiveEtoolsSubclass[];
  classFeatures: FiveEtoolsClassFeature[];
  backgrounds: FiveEtoolsBackground[];
  races: FiveEtoolsRace[];
  feats: FiveEtoolsFeat[];
  items: FiveEtoolsItem[];
  optionalFeatures: FiveEtoolsOptionalFeature[];

  loadStatus: Record<DataType, 'idle' | 'loading' | 'ready' | 'error'>;
  setData: (type: DataType, data: unknown[]) => void;
  setStatus: (type: DataType, status: LoadStatus) => void;
}
```

---

## The converter contract

Every converter is a pure function with this shape:

```typescript
// Simple converters — return a single item
type SimpleConverter<TIn, TOut> = (entity: TIn) => TOut;

// Complex converters — return items + actor-level updates
interface ConversionResult {
  items: FoundryItem[];                         // items to push into actor.items[]
  actorUpdates: Partial<FoundryActorSystem>;    // fields to merge into actor.system
  effects?: FoundryActiveEffect[];              // active effects (advanced use)
}
type ComplexConverter<TIn> = (entity: TIn, options?: ConvertOptions) => ConversionResult;
```

Converters never call `fetch()`, never access the DOM, never mutate their input.

---

## Import wizard flow (§8 from architecture doc)

### Class wizard — 6 steps

```
Step 1 — Class + Level
  • Display: class list (grid with art, filtered by source)
  • Inputs: class selection, target level slider (1-20)
  • Validation: if class already exists in actor, enforce "add levels" mode

Step 2 — Subclass
  • Display: subclass list for selected class
  • Condition: only shown if targetLevel >= subclass unlock level
  • Inputs: subclass selection (or "not yet / skip")

Step 3 — Optional Features
  • Display: list of optional features available at each level up to targetLevel
  • Inputs: checkbox per feature; shows "replaces: X" for substitutions (TCE)

Step 4 — ASI / Feat
  • Display: one panel per ASI level (4, 8, 12, 16, 19)
  • Inputs per panel: "Ability Score Improvement" (+2 to one / +1+1 to two) vs. "Feat" (opens feat sub-picker)
  • Condition: only shown for ASI levels ≤ targetLevel

Step 5 — Spell Selection
  • Display: spell list pre-filtered to selected class
  • Condition: only shown for spellcasting classes
  • Inputs: select known spells (or cantrips for cantrip-progressors)
  • For prepared casters: show spell list but mark as "all prepared" (Wizard/Cleric/etc.)

Step 6 — Confirm
  • Display: summary of everything being added
  • Action: on Confirm → run convertClass() → dispatch addItem() calls to actorStore
```

### Spell importer — single-step with rich filters

```
Left panel: FilterPanel
  • Source multi-select (PHB, XGE, SCAG, TCE, ERLW, etc.)
  • Level checkboxes (0–9, labeled "Cantrip" for 0)
  • School checkboxes (Abjuration, Conjuration, etc.)
  • Class filter (pre-populated from classes already in actor.items)
  • Casting time filter (Action / Bonus / Reaction / Minute / Hour)
  • Toggle: Concentration only
  • Toggle: Ritual only
  • Toggle: Damage spells only

Centre panel: ItemList (virtualized)
  • Each row: name, level, school icon, source badge, concentration/ritual badges
  • Checkbox for selection
  • Click row → populate right panel

Right panel: PreviewCard
  • Full spell description (renderEntries output, HTML)
  • Components, range, duration, casting time
  • Damage/save info
  • "Add" button (or "Already added" if in actor.items)

Bottom bar: "Add X selected spells" button
```

---

## The export pipeline

```typescript
// src/core/exporter.ts

export function exportActor(actor: FoundryActorJSON): void {
  // 1. Validate
  const errors = validateActor(actor);
  if (errors.length > 0) throw new ExportValidationError(errors);

  // 2. Sanitize image paths
  const sanitized = sanitizeImagePaths(actor);

  // 3. Add Foundry metadata
  const exportReady: FoundryActorJSON = {
    ...sanitized,
    _id: null,
    folder: null,
    sort: 0,
    ownership: { default: 0 },
    flags: {
      ...sanitized.flags,
      "actor-editor": { exportedAt: new Date().toISOString(), version: APP_VERSION },
    },
  };

  // 4. Serialize + download
  const json = JSON.stringify(exportReady, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${actor.name.replace(/\s+/g, "_")}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
```

---

## IndexedDB schema (data cache)

Database name: `actor-editor-data-cache`

| Store name | Key | Value | TTL |
|---|---|---|---|
| `spells` | `source` (e.g. `"PHB"`) | `FiveEtoolsSpell[]` | 24h |
| `classes` | `"all"` | `FiveEtoolsClass[]` | 24h |
| `subclasses` | `"all"` | `FiveEtoolsSubclass[]` | 24h |
| `classFeatures` | `"all"` | `FiveEtoolsClassFeature[]` | 24h |
| `backgrounds` | `"all"` | `FiveEtoolsBackground[]` | 24h |
| `races` | `"all"` | `FiveEtoolsRace[]` | 24h |
| `feats` | `"all"` | `FiveEtoolsFeat[]` | 24h |
| `items` | `"all"` | `FiveEtoolsItem[]` | 24h |
| `meta` | `key` | `{ fetchedAt: number }` | — |

Cache strategy: stale-while-revalidate. On app load, return cached data immediately if present, then re-fetch in background if TTL has expired. This gives instant startup after first use.

---

## Known hard edge cases (§13 from architecture doc)

See `docs/EDGE_CASES.md` for the full treatment. Summary:

- **Multiclassing spell slots** — use the multiclass table in `src/core/spellSlots.ts`, not individual class progressions
- **Warlock pact magic** — separate `spells.pact` pool; class identifier `"warlock"` triggers special branch in `convertClass.ts`
- **Half-casters** — `spellcastingLevel = Math.floor(classLevel / 2)` for Paladin/Ranger
- **Variant human** — feat selection fires at race import time, not class time
- **2014 vs 2024 rules** — gated by `RULES_2024` feature flag; all converters read `getRulesVersion()` from a context singleton
- **Optional features (TCE)** — `optionalfeature` entries have a `featureType` field; "OF" = optional, "AI" = artificer infusion, "ED" = Eldritch Invocation, etc.
