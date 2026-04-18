# Image Asset Strategy

## The strategic question answered

**Q: What are the best steps for handling image assets to ensure the web app remains lightweight and easily distributable?**

The answer is a three-tier strategy: never bundle images, resolve them at the right moment, and make exported paths Foundry-compatible regardless of where the image actually lives.

---

## The fundamental constraint

Images appear in two contexts with completely different requirements:

| Context | Who sees it | What format works |
|---|---|---|
| **In-app display** (your builder UI) | Browser | Any URL — blob:, http:, data:, relative |
| **In exported JSON** (Foundry import) | Foundry server | Must be Foundry-relative (`systems/dnd5e/icons/...`) OR an absolute public URL that Foundry's server can reach |

A `blob:` URL in the exported JSON will break in Foundry. A `data:` URI will inflate the JSON by megabytes and may exceed Foundry's document size limits. This means the image path stored in `actor.system.img` and each `item.img` must be chosen carefully.

---

## Tier 1 — System default icons (zero weight, always work)

The dnd5e game system ships with a full set of type-default SVG icons. These are the safest images to use because they resolve inside Foundry without any network call.

**In-app display**: Fetch from the dnd5e GitHub raw URL and cache in the browser.
**In exported JSON**: Store the Foundry-relative path (no domain, no scheme).

```typescript
// src/lib/icons.ts

const FOUNDRY_ICON_BASE = "https://raw.githubusercontent.com/foundryvtt/dnd5e/master/icons/svg";

// These paths are what goes in the exported JSON
export const SYSTEM_ICON_PATHS: Record<FoundryItemType | "character", string> = {
  character:    "icons/svg/mystery-man.svg",         // Foundry core
  spell:        "systems/dnd5e/icons/svg/items/spell.svg",
  class:        "systems/dnd5e/icons/svg/items/class.svg",
  subclass:     "systems/dnd5e/icons/svg/items/subclass.svg",
  feat:         "systems/dnd5e/icons/svg/items/feature.svg",
  weapon:       "systems/dnd5e/icons/svg/items/weapon.svg",
  equipment:    "systems/dnd5e/icons/svg/items/equipment.svg",
  consumable:   "systems/dnd5e/icons/svg/items/consumable.svg",
  tool:         "systems/dnd5e/icons/svg/items/tool.svg",
  loot:         "systems/dnd5e/icons/svg/items/loot.svg",
  background:   "systems/dnd5e/icons/svg/items/background.svg",
  race:         "systems/dnd5e/icons/svg/items/race.svg",
};

// For in-app display, prepend the raw GitHub base
export function getDisplayUrl(foundryPath: string): string {
  if (foundryPath.startsWith("systems/dnd5e/")) {
    const relPath = foundryPath.replace("systems/dnd5e/", "");
    return `${FOUNDRY_ICON_BASE}/${relPath}`;
  }
  if (foundryPath.startsWith("icons/")) {
    // Foundry core icons — use a CDN mirror or local copy
    return `/icons/${foundryPath.replace("icons/", "")}`;
  }
  return foundryPath; // absolute URL, use as-is
}
```

**Weight impact**: Zero. No bundled images. The SVG fetch is a one-time browser cache hit (< 2KB each).

---

## Tier 2 — 5etools CDN images (display only, never exported as-is)

5etools hosts class art, creature tokens, and spell illustrations. These are great for in-app display but must never appear verbatim in exported JSON because:
- 5etools may rate-limit Foundry's server-side image fetch
- The URL structure may change
- Users may not have network access when running Foundry

**Rule**: Use 5etools URLs for in-app display in the builder. On export, fall back to the Tier 1 system icon for that item type, unless the user has explicitly uploaded their own image.

```typescript
// src/lib/imageResolver.ts

const FIVETOOLS_IMG_BASE = "https://5e.tools/img";

// Class portraits for in-app display only
export const CLASS_PORTRAITS: Record<string, string> = {
  "Artificer":  `${FIVETOOLS_IMG_BASE}/classes/TCE/artificer.webp`,
  "Barbarian":  `${FIVETOOLS_IMG_BASE}/classes/PHB/barbarian.webp`,
  "Bard":       `${FIVETOOLS_IMG_BASE}/classes/PHB/bard.webp`,
  "Cleric":     `${FIVETOOLS_IMG_BASE}/classes/PHB/cleric.webp`,
  "Druid":      `${FIVETOOLS_IMG_BASE}/classes/PHB/druid.webp`,
  "Fighter":    `${FIVETOOLS_IMG_BASE}/classes/PHB/fighter.webp`,
  "Monk":       `${FIVETOOLS_IMG_BASE}/classes/PHB/monk.webp`,
  "Paladin":    `${FIVETOOLS_IMG_BASE}/classes/PHB/paladin.webp`,
  "Ranger":     `${FIVETOOLS_IMG_BASE}/classes/PHB/ranger.webp`,
  "Rogue":      `${FIVETOOLS_IMG_BASE}/classes/PHB/rogue.webp`,
  "Sorcerer":   `${FIVETOOLS_IMG_BASE}/classes/PHB/sorcerer.webp`,
  "Warlock":    `${FIVETOOLS_IMG_BASE}/classes/PHB/warlock.webp`,
  "Wizard":     `${FIVETOOLS_IMG_BASE}/classes/PHB/wizard.webp`,
};

/**
 * Resolves an image for IN-APP DISPLAY.
 * Never use the return value in exported JSON.
 */
export function resolveDisplayImage(
  entity: FiveEtoolsEntity,
  itemType: FoundryItemType,
): string {
  // 1. Entity has a specific 5etools image
  const fluffImg = entity.fluff?.images?.[0]?.href?.url;
  if (fluffImg) return fluffImg;

  // 2. Class portrait lookup
  if (itemType === "class") {
    return CLASS_PORTRAITS[entity.name] ?? SYSTEM_ICON_PATHS.class;
  }

  // 3. Fall back to system default (display version)
  return getDisplayUrl(SYSTEM_ICON_PATHS[itemType] ?? SYSTEM_ICON_PATHS.feat);
}

/**
 * Resolves an image path for EXPORT (must be Foundry-compatible).
 * Returns either a system-relative path or a stable absolute URL.
 */
export function resolveExportImage(
  entity: FiveEtoolsEntity,
  itemType: FoundryItemType,
  userUploadedUrl?: string,
): string {
  // 1. User explicitly uploaded an image (stored as a stable HTTPS URL)
  if (userUploadedUrl && isStableUrl(userUploadedUrl)) return userUploadedUrl;

  // 2. Fall back to system icon (always works in Foundry)
  return SYSTEM_ICON_PATHS[itemType] ?? "icons/svg/mystery-man.svg";
}

function isStableUrl(url: string): boolean {
  // Reject blob: and data: URLs — they only work in the current browser session
  return url.startsWith("https://") || url.startsWith("http://");
}
```

---

## Tier 3 — User-uploaded portraits (explicit user action)

When users upload a portrait for their character, it should be:

1. **Stored** as a data URL or object URL in the actor store (for display)
2. **On export**: the user is warned that the image won't transfer automatically, and given two options:
   - Export with `img: "icons/svg/mystery-man.svg"` (safe, blank portrait in Foundry)
   - Export with the raw data URL embedded (works but inflates JSON; user's choice)

```typescript
// src/core/exporter.ts — portrait handling

function sanitizeImagePaths(actor: FoundryActorJSON): FoundryActorJSON {
  const sanitized = structuredClone(actor);

  // Sanitize actor portrait
  if (isBlobOrDataUrl(sanitized.img)) {
    sanitized.img = "icons/svg/mystery-man.svg";
  }

  // Sanitize each item image
  for (const item of sanitized.items) {
    if (isBlobOrDataUrl(item.img)) {
      item.img = SYSTEM_ICON_PATHS[item.type as FoundryItemType]
               ?? "icons/svg/mystery-man.svg";
    }
  }

  return sanitized;
}

function isBlobOrDataUrl(url: string): boolean {
  return url.startsWith("blob:") || url.startsWith("data:");
}
```

---

## Bundled icon fallbacks (for offline use)

Bundle a minimal set of SVG icons as static assets in `public/icons/items/`. These serve as offline fallbacks when the dnd5e GitHub CDN is unreachable.

```
public/
└── icons/
    └── items/
        ├── class.svg         (copy from dnd5e repo)
        ├── subclass.svg
        ├── spell.svg
        ├── feat.svg          (feature.svg renamed)
        ├── weapon.svg
        ├── equipment.svg
        ├── consumable.svg
        ├── tool.svg
        ├── loot.svg
        ├── background.svg
        └── race.svg
```

Total size: ~11 SVG files × ~2KB = ~22KB uncompressed (~4KB gzipped). Negligible.

The `getDisplayUrl()` function should check `document.location.origin + /icons/...` first (offline fallback), then fall through to the CDN URL.

---

## Summary — image decision tree

```
On item creation in the store:
  → store TWO image fields:
     displayImg: string   (may be 5etools URL, blob:, or system SVG display URL)
     exportImg: string    (always system-relative or stable HTTPS — never blob:)

On rendering in the UI:
  → use displayImg

On export:
  → use exportImg
  → run sanitizeImagePaths() as a final safety net
```

This cleanly separates the concerns. The builder looks great with rich images. The exported JSON is always clean and Foundry-compatible.

---

## Distribution weight budget

| Asset type | Strategy | Bundle size contribution |
|---|---|---|
| App JS/TS | Vite tree-shaken bundle | ~150–200KB gzipped |
| App CSS | Tailwind purged | ~15KB gzipped |
| Bundled SVG icons | 11 files static | ~4KB gzipped |
| 5etools data | Not bundled — IndexedDB cached on first use | 0 in bundle |
| 5etools images | Not bundled — CDN URLs | 0 in bundle |
| dnd5e system icons | Not bundled — CDN URLs with local fallback | 0 in bundle |
| **Total initial bundle** | | **~170–220KB gzipped** |

This is lightweight enough to deploy as a static site on GitHub Pages, Netlify, Vercel, or Cloudflare Pages with zero backend.
