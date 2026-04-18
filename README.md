# Foundry Actor Editor — ADE Deployment Package

A standalone web application that replicates Plutonium's character import UX outside of Foundry VTT. Build a character using 5etools data, then export a valid Foundry dnd5e Actor JSON.

## For the ADE

Read in this order before generating any code:

1. `.ade/manifest.json` — project overview and constraints
2. `.ade/tasks.md` — ordered implementation tasks
3. `specs/actor-schema.ts` — the output shape everything must produce
4. `specs/5etools-schema.ts` — the input shape from 5etools data
5. `specs/converter-interface.ts` — the converter function contracts
6. `docs/ARCHITECTURE.md` — the full system design and data flow
7. `docs/IMAGE_STRATEGY.md` — how images are handled (critical for export correctness)
8. `docs/EDGE_CASES.md` — known hard cases with solutions

## Quick start (human developer)

```bash
npm install
npm run dev        # → http://localhost:5173
npm test           # run all tests
npm run build      # production build → dist/
```

## What's already implemented

| File | Status |
|---|---|
| `specs/` — all type definitions | ✅ Complete |
| `src/core/renderEntries.ts` | ✅ Complete |
| `src/core/index.ts` — spellSlots, validator, exporter, profBonus | ✅ Complete |
| `src/converters/convertSpell.ts` | ✅ Complete |
| `src/store/actorStore.ts` | ✅ Complete |
| `src/store/uiStore.ts` | ✅ Complete |
| `src/store/dataStore.ts` (in uiStore.ts) | ✅ Complete |
| `src/lib/imageResolver.ts` | ✅ Complete |
| `src/ui/components/index.tsx` — Badge, SearchInput, AbilityBlock, PreviewCard, ItemList, ProgressSteps | ✅ Scaffolded |
| `src/ui/wizards/SpellImporter/index.tsx` | ✅ Scaffolded |
| `src/ui/layout/AppShell.tsx` + Toolbar | ✅ Scaffolded |
| `tests/tests.ts` — all test suites | ✅ Written |

## What the ADE must implement

| File | Priority |
|---|---|
| `src/converters/convertClass.ts` | P0 — most complex, see EDGE_CASES.md |
| `src/converters/convertBackground.ts` | P0 |
| `src/converters/convertRace.ts` | P0 |
| `src/converters/convertFeat.ts` | P1 |
| `src/converters/convertItem.ts` | P1 |
| `src/converters/convertOptionalFeature.ts` | P1 |
| `src/hooks/useDataLoader.ts` — IndexedDB + fetch logic | P0 |
| `src/ui/wizards/ClassWizard/` — 6-step wizard | P0 |
| `src/ui/wizards/BackgroundImporter/` | P1 |
| `src/ui/wizards/RaceImporter/` | P1 |
| `src/ui/wizards/FeatImporter/` | P1 |
| `src/ui/wizards/ItemImporter/` | P1 |
| `src/ui/layout/` — all sheet panels | P1 |

## Image asset strategy (answer to strategic question)

See `docs/IMAGE_STRATEGY.md` for the full answer. Summary:

**Never bundle images. Keep two URL fields: `displayImg` (for the app) and `exportImg` (for Foundry JSON).**

- System SVG icons: fetched from dnd5e GitHub CDN at display time; stored as Foundry-relative paths in exported JSON
- 5etools CDN images: used for in-app display only — never in exported JSON
- User-uploaded portraits: stored as blob URLs for display; replaced with `icons/svg/mystery-man.svg` in the export
- 11 bundled SVG fallbacks in `public/icons/items/` for offline use (~22KB total)

Total bundle size target: **< 220KB gzipped** (no images bundled, no 5etools data bundled).

## Deployment

Static site — no backend needed.

```bash
npm run build
# Deploy dist/ to: GitHub Pages, Netlify, Vercel, Cloudflare Pages
```
