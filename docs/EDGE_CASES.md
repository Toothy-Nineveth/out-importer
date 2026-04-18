# Edge Cases Reference

## EC-01 — Multiclass spell slots

When a character has more than one spellcasting class, spell slots are NOT the sum of individual class progressions. They use a unified multiclass table.

**Implementation location**: `src/core/spellSlots.ts`

**Algorithm**:
1. For each class in `actor.items` where `type === "class"`:
   - If full caster (Bard, Cleric, Druid, Sorcerer, Wizard): contribute `classLevel` levels
   - If half caster (Paladin, Ranger): contribute `Math.floor(classLevel / 2)` levels
   - If third caster (Arcane Trickster Rogue, Eldritch Knight Fighter): contribute `Math.floor(classLevel / 3)` levels
   - If pact magic (Warlock): handle separately (see EC-02)
2. Sum all contributions → `totalSpellcastingLevel`
3. Look up `totalSpellcastingLevel` in the multiclass slot table → slot counts for levels 1–9
4. Write into `actor.system.spells.spell1..spell9.max`

```typescript
// Multiclass spell slot table (PHB p.165)
export const MULTICLASS_SLOT_TABLE: Record<number, Record<`spell${1|2|3|4|5|6|7|8|9}`, number>> = {
  1:  { spell1:2, spell2:0, spell3:0, spell4:0, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  2:  { spell1:3, spell2:0, spell3:0, spell4:0, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  3:  { spell1:4, spell2:2, spell3:0, spell4:0, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  4:  { spell1:4, spell2:3, spell3:0, spell4:0, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  5:  { spell1:4, spell2:3, spell3:2, spell4:0, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  6:  { spell1:4, spell2:3, spell3:3, spell4:0, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  7:  { spell1:4, spell2:3, spell3:3, spell4:1, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  8:  { spell1:4, spell2:3, spell3:3, spell4:2, spell5:0, spell6:0, spell7:0, spell8:0, spell9:0 },
  9:  { spell1:4, spell2:3, spell3:3, spell4:3, spell5:1, spell6:0, spell7:0, spell8:0, spell9:0 },
  10: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:0, spell7:0, spell8:0, spell9:0 },
  11: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:0, spell8:0, spell9:0 },
  12: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:0, spell8:0, spell9:0 },
  13: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:1, spell8:0, spell9:0 },
  14: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:1, spell8:0, spell9:0 },
  15: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:1, spell8:1, spell9:0 },
  16: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:1, spell8:1, spell9:0 },
  17: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:2, spell6:1, spell7:1, spell8:1, spell9:1 },
  18: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:3, spell6:1, spell7:1, spell8:1, spell9:1 },
  19: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:3, spell6:2, spell7:1, spell8:1, spell9:1 },
  20: { spell1:4, spell2:3, spell3:3, spell4:3, spell5:3, spell6:2, spell7:1, spell8:1, spell9:1 },
};
```

---

## EC-02 — Warlock pact magic

Warlock spell slots are **not** in the multiclass table above. They use a separate `pact` pool:

- All Warlock slots are the same level (equal to the Warlock's pact slot level)
- 2 slots at levels 1–10, increasing to 3, 4 slots at higher levels
- Short rest recovery (not long rest like normal slots)

**In exported JSON**: Write to `system.spells.pact`, not `system.spells.spell1..9`.

```typescript
const PACT_SLOT_TABLE: Record<number, { slots: number; level: number }> = {
  1:  { slots: 1, level: 1 }, 2:  { slots: 2, level: 1 },
  3:  { slots: 2, level: 2 }, 4:  { slots: 2, level: 2 },
  5:  { slots: 2, level: 3 }, 6:  { slots: 2, level: 3 },
  7:  { slots: 2, level: 4 }, 8:  { slots: 2, level: 4 },
  9:  { slots: 2, level: 5 }, 10: { slots: 2, level: 5 },
  11: { slots: 3, level: 5 }, 12: { slots: 3, level: 5 },
  13: { slots: 3, level: 5 }, 14: { slots: 3, level: 5 },
  15: { slots: 3, level: 5 }, 16: { slots: 3, level: 5 },
  17: { slots: 4, level: 5 }, 18: { slots: 4, level: 5 },
  19: { slots: 4, level: 5 }, 20: { slots: 4, level: 5 },
};
```

When a Warlock is in the actor: add its pact slots to `system.spells.pact`, and if multiclassing also add their spell slot contribution (`Math.floor(warlockLevel / 2)` rounds up for half-caster multiclass purposes — check PHB).

---

## EC-03 — Half-caster and third-caster multiclass contributions

| Class | Caster type | Multiclass contribution |
|---|---|---|
| Bard, Cleric, Druid, Sorcerer, Wizard | Full | `classLevel` |
| Paladin, Ranger | Half | `Math.floor(classLevel / 2)` |
| Arcane Trickster (Rogue), Eldritch Knight (Fighter) | Third | `Math.floor(classLevel / 3)` |
| Warlock | Pact | Separate pool (EC-02) |
| Barbarian, Fighter (non-EK), Monk, Rogue (non-AT) | Non-caster | `0` |

Half and third casters do NOT gain any spell slots until they reach the minimum level threshold:
- Half-casters: first slot at class level 2 (contribution = 1)
- Third-casters: first slot at class level 3 (contribution = 1)

---

## EC-04 — Variant Human feat at level 1

In 2014 rules, Variant Human (if `race5e.name === "Human" && race5e.raceName === "Human (Variant)"` or checked via trait entries) grants a feat at level 1.

The race converter should return:
```typescript
{
  item: raceItem,
  actorUpdates: { ... },
  pendingActions: [{ type: "openFeatPicker", message: "Variant Human: choose 1 feat" }]
}
```

The store checks for `pendingActions` after applying a race and triggers the feat importer wizard automatically.

---

## EC-05 — Subclass name matching for advancement links

5etools uses `subclassShortName` (e.g. `"Divination"`) internally. Foundry's dnd5e system identifies subclasses by the full subclass item name (e.g. `"School of Divination"`).

Mapping: `subclassName = class5e.subclasses.find(s => s.shortName === subclassShortName)?.name`

If the subclass name used in the class item's advancement doesn't match the subclass item's name exactly, the advancement link breaks in Foundry.

---

## EC-06 — Optional features (TCE) replacement logic

`optionalfeature` entries in 5etools have a `featureType` field:
- `"OF"` — generic optional feature
- `"AI"` — Artificer infusion
- `"ED"` — Eldritch Invocation
- `"EI"` — Eldritch Invocation (deprecated)
- `"MM"` — Metamagic option
- `"AS"` — Arcane Shot
- `"MV"` — Maneuver

Some optional features have a `replaces` field naming a base class feature they substitute. When `replaces` is present, the wizard should:
1. Show the replacement candidate prominently
2. Ask "Replace [base feature] with [optional]?" or "Add as additional?"
3. If replacing: remove the base feature item from the actor, add the optional feature item

---

## EC-07 — Known spells vs. prepared spells

| Class | Spell learning type | How to handle in wizard |
|---|---|---|
| Bard, Ranger, Sorcerer, Warlock | Known (fixed list) | Show "pick N spells known" selector |
| Wizard | Spellbook (prepared from known) | Show "add spells to spellbook"; prepared = up to Int mod + level |
| Cleric, Druid, Paladin | Prepared (any on class list) | Mark all class spells as available; no explicit selection needed |
| Artificer | Prepared (any on class list) | Same as Cleric |

For "known" classes, the wizard must cap selection: e.g. Bard at level 4 knows 5 spells (not cantrips).

**Known spells table**: Look up in the class's `spellsKnownProgressTable` field in 5etools class data.

---

## EC-08 — 2014 vs 2024 rules version

The dnd5e system 4.x+ defaults to 2024 rules. Many class features, spell lists, and advancement structures differ.

Gate all rule-version-specific logic behind:
```typescript
// src/core/rulesVersion.ts
export type RulesVersion = "2014" | "2024";
let _rulesVersion: RulesVersion = "2014"; // default
export const getRulesVersion = () => _rulesVersion;
export const setRulesVersion = (v: RulesVersion) => { _rulesVersion = v; };
```

In converters:
```typescript
if (getRulesVersion() === "2024") {
  // Use 2024 class feature structure
} else {
  // Use 2014 class feature structure
}
```

The UI exposes a toggle "Rules version: 2014 / 2024" in the toolbar. This setting persists in `localStorage`.

---

## EC-09 — Adding levels to an existing class (multiclassing levels up)

When a class already exists in `actor.items`, the class wizard enters "level up" mode:
- Step 1 shows the current level and lets user pick a target level (must be > current)
- Only features gained between `currentLevel + 1` and `targetLevel` are added
- Existing class item's `system.levels` is updated (not replaced)
- New feature items are appended to `actor.items`

Check for existing class:
```typescript
const existingClass = actor.items.find(
  i => i.type === "class" && i.system.identifier === class5e.name.toLowerCase()
);
const startLevel = existingClass ? existingClass.system.levels : 0;
```

---

## EC-10 — renderEntries edge cases

5etools entry types that are commonly missed:

| Type | Description | HTML output |
|---|---|---|
| `"abilityDc"` | Spell save DC formula | `<p>DC {8 + prof + modifier}</p>` (render as text) |
| `"abilityAttackMod"` | Attack modifier | `<p>+{prof + modifier} to attack</p>` |
| `"attack"` | Creature attack entry | `<p><strong>[name]:</strong> ...stats...</p>` |
| `"inline"` | Inline entries (not block) | wrap in `<span>` not `<p>` |
| `"options"` | Choose N from list | `<ul class="choose">` with header |
| `"optfeature"` | Optional feature link | render name + summary |
| `"statblock"` | Embedded stat block | simplified `<table>` |
| `"section"` | Major section break | `<hr><h2>` |
| `"gallery"` | Image gallery | skip or render as `<figure>` |
| `"flowchart"` | Decision flowchart | render entries as numbered list |
