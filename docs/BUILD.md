# Build & Setup Guide

## Prerequisites

- Node.js 18+ (LTS)
- npm 9+
- Git

## Initial setup

```bash
# 1. Clone / extract the package
cd actor-editor

# 2. Install dependencies
npm install

# 3. Start dev server
npm run dev
# → http://localhost:5173

# 4. Run tests
npm test

# 5. Build for production
npm run build
# → dist/ contains a fully static site, no backend needed
```

## Deployment

The build output (`dist/`) is a static site. Deploy to any static host:

```bash
# GitHub Pages (using gh-pages package)
npm run deploy

# Netlify — drag dist/ folder to netlify.com/drop

# Vercel
npx vercel --prod

# Cloudflare Pages
npx wrangler pages deploy dist/
```

No server-side component required. All data is fetched from 5etools CDN and cached in the user's browser IndexedDB.

## Environment variables

Create `.env.local` (not committed):

```env
# Optional: override 5etools base URL (e.g. for self-hosted 5etools mirror)
VITE_5ETOOLS_BASE=https://5e.tools

# Optional: disable 5etools CDN fetching (use only bundled/local data)
VITE_OFFLINE_MODE=false

# Optional: default rules version
VITE_DEFAULT_RULES_VERSION=2014
```

## Project structure

```
actor-editor/
├── .ade/
│   ├── manifest.json        ← ADE project manifest
│   └── tasks.md             ← Ordered build task list
├── docs/
│   ├── ARCHITECTURE.md      ← System design (read first)
│   ├── IMAGE_STRATEGY.md    ← Image handling strategy
│   ├── EDGE_CASES.md        ← Known hard cases with solutions
│   └── BUILD.md             ← This file
├── specs/
│   ├── actor-schema.ts      ← FoundryActorJSON TypeScript interface
│   ├── 5etools-schema.ts    ← 5etools entity TypeScript interfaces
│   ├── converter-interface.ts ← Converter function contracts
│   └── store-interface.ts   ← Zustand store contracts
├── src/
│   ├── types/               ← Re-exports from specs/ (runtime)
│   ├── core/                ← Pure utility functions
│   ├── converters/          ← 5etools → Foundry converters
│   ├── store/               ← Zustand stores
│   ├── hooks/               ← React data hooks
│   ├── lib/                 ← Image resolver, icon map, etc.
│   ├── ui/
│   │   ├── components/      ← Presentational components
│   │   ├── wizards/         ← Import wizard flows
│   │   └── layout/          ← Sheet panels
│   ├── App.tsx
│   └── main.tsx
├── tests/
│   ├── unit/
│   └── integration/
├── public/
│   └── icons/items/         ← Bundled SVG fallback icons
├── package.json
├── tsconfig.json
├── vite.config.ts
└── tailwind.config.ts
```

## Running tests

```bash
# All tests
npm test

# Watch mode
npm run test:watch

# UI test runner
npm run test:ui

# Coverage
npm run test:coverage
```

## Type checking

```bash
npx tsc --noEmit
```

Run this before every commit. Zero TypeScript errors is a hard requirement.
