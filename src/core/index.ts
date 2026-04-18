import type { FoundryActorJSON } from "../../specs/actor-schema";

type NumberRange = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;
type CasterType = "full" | "half" | "third" | "pact" | "artificer" | "none";

export function generateId(): string {
  const buffer = new Uint8Array(8);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (value) => value.toString(16).padStart(2, "0")).join("");
}

export function proficiencyBonus(characterLevel: number): 2 | 3 | 4 | 5 | 6 {
  if (characterLevel <= 4) return 2;
  if (characterLevel <= 8) return 3;
  if (characterLevel <= 12) return 4;
  if (characterLevel <= 16) return 5;
  return 6;
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export type SpellSlotKey =
  | "spell1"
  | "spell2"
  | "spell3"
  | "spell4"
  | "spell5"
  | "spell6"
  | "spell7"
  | "spell8"
  | "spell9";

const FULL_CASTER_SLOTS: Record<NumberRange, Record<SpellSlotKey, number>> = {
  1: { spell1: 2, spell2: 0, spell3: 0, spell4: 0, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  2: { spell1: 3, spell2: 0, spell3: 0, spell4: 0, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  3: { spell1: 4, spell2: 2, spell3: 0, spell4: 0, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  4: { spell1: 4, spell2: 3, spell3: 0, spell4: 0, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  5: { spell1: 4, spell2: 3, spell3: 2, spell4: 0, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  6: { spell1: 4, spell2: 3, spell3: 3, spell4: 0, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  7: { spell1: 4, spell2: 3, spell3: 3, spell4: 1, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  8: { spell1: 4, spell2: 3, spell3: 3, spell4: 2, spell5: 0, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  9: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 1, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  10: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 0, spell7: 0, spell8: 0, spell9: 0 },
  11: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 0, spell8: 0, spell9: 0 },
  12: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 0, spell8: 0, spell9: 0 },
  13: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 1, spell8: 0, spell9: 0 },
  14: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 1, spell8: 0, spell9: 0 },
  15: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 1, spell8: 1, spell9: 0 },
  16: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 1, spell8: 1, spell9: 0 },
  17: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 2, spell6: 1, spell7: 1, spell8: 1, spell9: 1 },
  18: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 3, spell6: 1, spell7: 1, spell8: 1, spell9: 1 },
  19: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 3, spell6: 2, spell7: 1, spell8: 1, spell9: 1 },
  20: { spell1: 4, spell2: 3, spell3: 3, spell4: 3, spell5: 3, spell6: 2, spell7: 1, spell8: 1, spell9: 1 },
};

export const PACT_SLOT_TABLE: Record<NumberRange, { slots: number; level: number }> = {
  1: { slots: 1, level: 1 },
  2: { slots: 2, level: 1 },
  3: { slots: 2, level: 2 },
  4: { slots: 2, level: 2 },
  5: { slots: 2, level: 3 },
  6: { slots: 2, level: 3 },
  7: { slots: 2, level: 4 },
  8: { slots: 2, level: 4 },
  9: { slots: 2, level: 5 },
  10: { slots: 2, level: 5 },
  11: { slots: 3, level: 5 },
  12: { slots: 3, level: 5 },
  13: { slots: 3, level: 5 },
  14: { slots: 3, level: 5 },
  15: { slots: 3, level: 5 },
  16: { slots: 3, level: 5 },
  17: { slots: 4, level: 5 },
  18: { slots: 4, level: 5 },
  19: { slots: 4, level: 5 },
  20: { slots: 4, level: 5 },
};

const CASTER_TYPE: Record<string, CasterType> = {
  artificer: "artificer",
  bard: "full",
  barbarian: "none",
  cleric: "full",
  druid: "full",
  fighter: "none",
  monk: "none",
  paladin: "half",
  ranger: "half",
  rogue: "none",
  sorcerer: "full",
  warlock: "pact",
  wizard: "full",
};

export function getCasterContribution(
  identifier: string,
  classLevel: number,
  subclassIdentifier?: string,
): number {
  const casterType = subclassIdentifier === "eldritch-knight" || subclassIdentifier === "arcane-trickster"
    ? "third"
    : (CASTER_TYPE[identifier] ?? "none");

  switch (casterType) {
    case "full":
      return classLevel;
    case "half":
      return Math.floor(classLevel / 2);
    case "third":
      return Math.floor(classLevel / 3);
    case "artificer":
      return Math.ceil(classLevel / 2);
    case "pact":
    case "none":
      return 0;
  }
}

export function getSlotsFromCasterLevel(
  casterLevel: number,
): Record<SpellSlotKey, { value: number; max: number; override: null }> {
  const boundedLevel = Math.min(Math.max(casterLevel, 1), 20) as NumberRange;
  const row = FULL_CASTER_SLOTS[boundedLevel];
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      { value, max: value, override: null },
    ]),
  ) as Record<SpellSlotKey, { value: number; max: number; override: null }>;
}

export interface ValidationError {
  field: string;
  message: string;
  severity: "error" | "warning";
}

export function validateActor(actor: FoundryActorJSON): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!actor.name.trim()) {
    errors.push({ field: "name", message: "Character name is required.", severity: "error" });
  }

  if (actor.type !== "character" && actor.type !== "npc") {
    errors.push({ field: "type", message: "Actor type must be character or npc.", severity: "error" });
  }

  for (const [ability, data] of Object.entries(actor.system.abilities)) {
    if (data.value < 1 || data.value > 30) {
      errors.push({
        field: `system.abilities.${ability}.value`,
        message: `${ability.toUpperCase()} must be between 1 and 30.`,
        severity: "error",
      });
    }
  }

  if (actor.img.startsWith("blob:") || actor.img.startsWith("data:")) {
    errors.push({
      field: "img",
      message: "Portrait uses a temporary URL and will be replaced on export.",
      severity: "warning",
    });
  }

  for (const item of actor.items) {
    if (item.img.startsWith("blob:") || item.img.startsWith("data:")) {
      errors.push({
        field: `items.${item.name}.img`,
        message: `${item.name} uses a temporary image URL and will be sanitized on export.`,
        severity: "warning",
      });
    }
  }

  return errors;
}

const APP_VERSION = "1.0.0";

export class ExportValidationError extends Error {
  constructor(public readonly validationErrors: ValidationError[]) {
    super(`Export blocked by ${validationErrors.length} validation error(s).`);
  }
}

export function exportActor(actor: FoundryActorJSON): void {
  const blockingErrors = validateActor(actor).filter((error) => error.severity === "error");
  if (blockingErrors.length) {
    throw new ExportValidationError(blockingErrors);
  }

  const sanitized = structuredClone(actor);
  sanitized._id = null;
  sanitized.folder = null;
  sanitized.sort = 0;
  sanitized.ownership = { default: 0 };
  sanitized.img = sanitizeImagePath(sanitized.img, "icons/svg/mystery-man.svg");
  sanitized.items = sanitized.items.map((item) => ({
    ...item,
    img: sanitizeImagePath(item.img, getSystemIconPath(item.type)),
  }));
  sanitized.flags = {
    ...sanitized.flags,
    "actor-editor": {
      exportedAt: new Date().toISOString(),
      version: APP_VERSION,
    },
  };

  const blob = new Blob([JSON.stringify(sanitized, null, 2)], { type: "application/json" });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = `${actor.name.replace(/[^a-z0-9_-]+/gi, "_") || "actor"}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(downloadUrl);
}

function sanitizeImagePath(path: string, fallback: string): string {
  return path.startsWith("blob:") || path.startsWith("data:") ? fallback : path;
}

function getSystemIconPath(type: string): string {
  return (
    {
      background: "systems/dnd5e/icons/svg/items/background.svg",
      class: "systems/dnd5e/icons/svg/items/class.svg",
      consumable: "systems/dnd5e/icons/svg/items/consumable.svg",
      equipment: "systems/dnd5e/icons/svg/items/equipment.svg",
      feat: "systems/dnd5e/icons/svg/items/feature.svg",
      loot: "systems/dnd5e/icons/svg/items/loot.svg",
      race: "systems/dnd5e/icons/svg/items/race.svg",
      spell: "systems/dnd5e/icons/svg/items/spell.svg",
      subclass: "systems/dnd5e/icons/svg/items/subclass.svg",
      tool: "systems/dnd5e/icons/svg/items/tool.svg",
      weapon: "systems/dnd5e/icons/svg/items/weapon.svg",
    }[type] ?? "icons/svg/mystery-man.svg"
  );
}
