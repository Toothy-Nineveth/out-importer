# ADE Task List — Foundry Actor Editor

## Reading order
Before generating any code, read these files in order:
1. `specs/actor-schema.ts` — the output shape everything must conform to
2. `specs/5etools-schema.ts` — the input shape from 5etools data
3. `specs/converter-interface.ts` — the contract all converters must satisfy
4. `docs/ARCHITECTURE.md` — the full system design
5. `docs/IMAGE_STRATEGY.md` — how images are handled (important for export correctness)

---

## Phase 1 — Foundation (no UI yet)

### Task 1.1 — Project scaffold
- [ ] Run: `npm create vite@latest . -- --template react-ts`
- [ ] Install deps: `npm i zustand idb @radix-ui/react-dialog @radix-ui/react-select @radix-ui/react-checkbox nanoid`
- [ ] Install dev deps: `npm i -D tailwindcss postcss autoprefixer @types/node vitest @vitest/ui`
- [ ] Init Tailwind: `npx tailwindcss init -p`
- [ ] Copy `public/icons/` directory (or set up remote icon fetching per IMAGE_STRATEGY.md)
- [ ] Verify: `npm run dev` starts without errors

### Task 1.2 — Type definitions
- [ ] Implement `src/types/actor.ts` from `specs/actor-schema.ts`
- [ ] Implement `src/types/fiveEtools.ts` from `specs/5etools-schema.ts`
- [ ] Implement `src/types/converters.ts` from `specs/converter-interface.ts`
- [ ] Verify: `npx tsc --noEmit` passes with zero errors

### Task 1.3 — Core utilities
- [ ] Implement `src/core/renderEntries.ts` — 5etools entry JSON → HTML string
- [ ] Implement `src/core/idGenerator.ts` — `generateId(): string` (16-char hex)
- [ ] Implement `src/core/spellSlots.ts` — multiclass spell slot table lookup
- [ ] Implement `src/core/proficiencyBonus.ts` — `profBonus(level: number): number`
- [ ] Implement `src/core/abilityModifier.ts` — `abilityMod(score: number): number`
- [ ] Implement `src/core/validator.ts` — validates a FoundryActorJSON before export
- [ ] Test: run `src/core/__tests__/renderEntries.test.ts`

### Task 1.4 — Converter functions
Implement each in `src/converters/`. Each must be a pure function.
- [ ] `convertSpell.ts` — `convertSpell(spell: FiveEtoolsSpell): FoundryItemSpell`
- [ ] `convertClass.ts` — `convertClass(cls: FiveEtoolsClass, level: number, subclass?: FiveEtoolsSubclass): ClassConversionResult`
- [ ] `convertBackground.ts` — `convertBackground(bg: FiveEtoolsBackground): BackgroundConversionResult`
- [ ] `convertRace.ts` — `convertRace(race: FiveEtoolsRace): RaceConversionResult`
- [ ] `convertFeat.ts` — `convertFeat(feat: FiveEtoolsFeat): FoundryItemFeat`
- [ ] `convertItem.ts` — `convertItem(item: FiveEtoolsItem): FoundryItemEquipment`
- [ ] `convertOptionalFeature.ts`
- [ ] `index.ts` — barrel export
- [ ] Test: run all tests in `tests/unit/converters/`

### Task 1.5 — Store
- [ ] Implement `src/store/actorStore.ts` — Zustand store, shape = `FoundryActorJSON`
- [ ] Implement `src/store/uiStore.ts` — Zustand store for UI state (active wizard, filter state)
- [ ] Implement `src/store/dataStore.ts` — Zustand store for loaded 5etools data

### Task 1.6 — Data hooks
- [ ] Implement `src/hooks/useDataLoader.ts` — loads + caches 5etools data in IndexedDB
- [ ] Implement `src/hooks/useSpells.ts` — filtered spell list from store
- [ ] Implement `src/hooks/useClasses.ts` — filtered class list
- [ ] Implement `src/hooks/useFeats.ts`
- [ ] Implement `src/hooks/useItems.ts`
- [ ] Implement `src/hooks/useHomebrew.ts` — handles user-uploaded JSON homebrew files

### Task 1.7 — Exporter
- [ ] Implement `src/core/exporter.ts` — validates then triggers JSON download

---

## Phase 2 — UI Components (bottom-up)

### Task 2.1 — Primitive components
Build these with no business logic — pure presentation:
- [ ] `src/ui/components/Badge.tsx` — source badge (PHB, XGE, etc.)
- [ ] `src/ui/components/SchoolIcon.tsx` — spell school icon (SVG inline)
- [ ] `src/ui/components/DiceChip.tsx` — styled die notation display
- [ ] `src/ui/components/SearchInput.tsx` — debounced search input
- [ ] `src/ui/components/FilterPill.tsx` — toggle pill for multi-select filters
- [ ] `src/ui/components/FilterPanel.tsx` — collapsible filter sidebar
- [ ] `src/ui/components/ItemRow.tsx` — single row in any import list
- [ ] `src/ui/components/ItemList.tsx` — virtualized list of ItemRow
- [ ] `src/ui/components/PreviewCard.tsx` — right-panel entity preview
- [ ] `src/ui/components/SourceSelector.tsx` — multi-select source picker
- [ ] `src/ui/components/ProgressSteps.tsx` — wizard step indicator
- [ ] `src/ui/components/AbilityBlock.tsx` — 6-ability-score display/edit grid
- [ ] `src/ui/components/StatBar.tsx` — HP/AC/Speed display bar
- [ ] `src/ui/components/ItemChip.tsx` — small removable chip for added items

### Task 2.2 — Import wizard steps
Each step is a self-contained component that reads from `uiStore` and dispatches to `actorStore`:
- [ ] `src/ui/wizards/ClassWizard/` — 6-step class import wizard (see docs/ARCHITECTURE.md §8)
  - [ ] `Step1_ClassLevel.tsx`
  - [ ] `Step2_Subclass.tsx`
  - [ ] `Step3_OptionalFeatures.tsx`
  - [ ] `Step4_ASIFeat.tsx`
  - [ ] `Step5_SpellSelection.tsx`
  - [ ] `Step6_Confirm.tsx`
  - [ ] `index.tsx` — wizard shell with step routing
- [ ] `src/ui/wizards/SpellImporter/` — filterable spell list with bulk select
  - [ ] `SpellList.tsx`
  - [ ] `SpellFilters.tsx`
  - [ ] `SpellPreview.tsx`
  - [ ] `index.tsx`
- [ ] `src/ui/wizards/BackgroundImporter/` — background list + skill prof picker
- [ ] `src/ui/wizards/RaceImporter/` — race/species list
- [ ] `src/ui/wizards/FeatImporter/` — feat list with prereq display
- [ ] `src/ui/wizards/ItemImporter/` — equipment/weapon/consumable list

### Task 2.3 — Character sheet panels
- [ ] `src/ui/layout/Header.tsx` — character name, portrait, level pill
- [ ] `src/ui/layout/AbilitiesPanel.tsx` — ability scores + saving throws
- [ ] `src/ui/layout/SkillsPanel.tsx` — skills list with proficiency toggles
- [ ] `src/ui/layout/SpellcastingPanel.tsx` — spell slots + prepared spells
- [ ] `src/ui/layout/ItemsPanel.tsx` — inventory list with chips
- [ ] `src/ui/layout/FeaturesPanel.tsx` — class/race features
- [ ] `src/ui/layout/DetailsPanel.tsx` — background, race, alignment, biography
- [ ] `src/ui/layout/TraitsPanel.tsx` — resistances, immunities, languages, profs

### Task 2.4 — Top-level layout
- [ ] `src/ui/layout/AppShell.tsx` — two-column layout: sheet left, importer right
- [ ] `src/ui/layout/ImporterDrawer.tsx` — slide-in importer panel
- [ ] `src/ui/layout/Toolbar.tsx` — New / Import JSON / Export JSON buttons
- [ ] `src/App.tsx` — top-level router between sheet view and wizard views

---

## Phase 3 — Integration & Polish

### Task 3.1 — Wire everything together
- [ ] Connect `ImporterDrawer` → wizard components → store dispatch → sheet re-render
- [ ] Connect `Toolbar` export button → `src/core/exporter.ts`
- [ ] Connect `Toolbar` import button → parse existing Actor JSON → populate store
- [ ] Add loading states for data fetch (IndexedDB miss / network fetch)

### Task 3.2 — Validation & error handling
- [ ] Show validation errors before export (missing required fields)
- [ ] Handle 5etools fetch failures gracefully (offline mode using IndexedDB)
- [ ] Handle malformed homebrew JSON uploads

### Task 3.3 — Tests
- [ ] `tests/unit/converters/convertSpell.test.ts`
- [ ] `tests/unit/converters/convertClass.test.ts`
- [ ] `tests/unit/core/renderEntries.test.ts`
- [ ] `tests/unit/core/validator.test.ts`
- [ ] `tests/unit/core/spellSlots.test.ts`
- [ ] `tests/integration/fullCharacterExport.test.ts` — build a full character, export, validate shape

---

## Definition of Done

A task is complete when:
1. TypeScript compiles with zero errors (`npx tsc --noEmit`)
2. All tests in `tests/` pass (`npm test`)
3. The exported JSON passes `src/core/validator.ts`
4. The exported JSON can be imported into a Foundry world via right-click → "Import Data" on a character actor
