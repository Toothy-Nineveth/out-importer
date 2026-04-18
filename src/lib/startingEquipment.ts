import type { FiveEtoolsClass, FiveEtoolsItem } from "../../specs/5etools-schema";

export interface StartingEquipmentEntry {
  equipmentType?: string;
  itemRef?: string;
  kind: "equipmentType" | "item" | "text";
  label: string;
  quantity: number;
}

export interface StartingEquipmentOption {
  entries: StartingEquipmentEntry[];
  key: string;
  label: string;
}

export interface StartingEquipmentBlock {
  id: string;
  mode: "choice" | "fixed";
  options: StartingEquipmentOption[];
}

const EQUIPMENT_TYPE_LABELS: Record<string, string> = {
  artisanTool: "any artisan's tool",
  focusSpellcastingArcane: "an arcane focus",
  focusSpellcastingDruidic: "a druidic focus",
  focusSpellcastingHoly: "a holy symbol",
  gamingSet: "a gaming set",
  instrumentMusical: "a musical instrument",
  musicalInstrument: "a musical instrument",
  toolArtisan: "any artisan's tool",
  weaponMartial: "any martial weapon",
  weaponMartialMelee: "any martial melee weapon",
  weaponMartialRanged: "any martial ranged weapon",
  weaponSimple: "any simple weapon",
  weaponSimpleMelee: "any simple melee weapon",
  weaponSimpleRanged: "any simple ranged weapon",
};

export function getStartingEquipmentBlocks(cls: FiveEtoolsClass) {
  const defaultData = Array.isArray(cls.startingEquipment?.defaultData) ? cls.startingEquipment.defaultData : null;
  if (!defaultData?.length) {
    return (cls.startingEquipment?.default ?? []).map((entry, index) => ({
      id: `text-${index}`,
      mode: "fixed",
      options: [
        {
          entries: [{ kind: "text", label: entry, quantity: 1 }],
          key: "_",
          label: entry,
        },
      ],
    })) satisfies StartingEquipmentBlock[];
  }

  return defaultData.map((rawBlock, blockIndex) => {
    if (!isRecord(rawBlock)) {
      return {
        id: `raw-${blockIndex}`,
        mode: "fixed",
        options: [
          {
            entries: [{ kind: "text", label: String(rawBlock), quantity: 1 }],
            key: "_",
            label: String(rawBlock),
          },
        ],
      } satisfies StartingEquipmentBlock;
    }

    const optionKeys = Object.keys(rawBlock);
    const isChoice = optionKeys.some((key) => key !== "_");
    const orderedKeys = isChoice ? optionKeys.filter((key) => key !== "_").sort() : ["_"];

    return {
      id: `block-${blockIndex}`,
      mode: isChoice ? "choice" : "fixed",
      options: orderedKeys.map((key) => {
        const entries = toEntryArray(rawBlock[key]).map((entry) => toStartingEquipmentEntry(entry));
        return {
          entries,
          key,
          label: entries.map((entry) => formatEntryLabel(entry)).join(", "),
        };
      }),
    } satisfies StartingEquipmentBlock;
  });
}

export function findItemByReference(items: FiveEtoolsItem[], itemRef: string) {
  const [name, source] = itemRef.split("|");
  return items.find((item) => {
    if (normalize(item.name) !== normalize(name)) {
      return false;
    }
    return !source || normalize(item.source) === normalize(source);
  }) ?? null;
}

export function resolveStartingEquipmentCandidates(entry: StartingEquipmentEntry, items: FiveEtoolsItem[]) {
  if (entry.kind === "item" && entry.itemRef) {
    const match = findItemByReference(items, entry.itemRef);
    return match ? [match] : [];
  }

  if (entry.kind !== "equipmentType" || !entry.equipmentType) {
    return [];
  }

  switch (entry.equipmentType) {
    case "weaponSimple":
      return items.filter((item) => item.weaponCategory === "simple").sort(sortItems);
    case "weaponSimpleMelee":
      return items.filter((item) => item.weaponCategory === "simple" && !isRangedWeapon(item)).sort(sortItems);
    case "weaponSimpleRanged":
      return items.filter((item) => item.weaponCategory === "simple" && isRangedWeapon(item)).sort(sortItems);
    case "weaponMartial":
      return items.filter((item) => item.weaponCategory === "martial").sort(sortItems);
    case "weaponMartialMelee":
      return items.filter((item) => item.weaponCategory === "martial" && !isRangedWeapon(item)).sort(sortItems);
    case "weaponMartialRanged":
      return items.filter((item) => item.weaponCategory === "martial" && isRangedWeapon(item)).sort(sortItems);
    case "focusSpellcastingArcane":
      return items.filter((item) => ARCANE_FOCUS_NAMES.has(normalize(item.name))).sort(sortItems);
    case "focusSpellcastingDruidic":
      return items.filter((item) => normalize(item.name).includes("druidic focus")).sort(sortItems);
    case "focusSpellcastingHoly":
      return items.filter((item) => HOLY_SYMBOL_NAMES.has(normalize(item.name))).sort(sortItems);
    case "musicalInstrument":
    case "instrumentMusical":
      return items.filter((item) => MUSICAL_INSTRUMENT_NAMES.has(normalize(item.name))).sort(sortItems);
    case "artisanTool":
    case "toolArtisan":
      return items.filter((item) => normalize(item.name).endsWith("tools") && !normalize(item.name).includes("thieves")).sort(sortItems);
    case "gamingSet":
      return items.filter((item) => normalize(item.name).includes("set")).sort(sortItems);
    default:
      return [];
  }
}

export function formatEntryLabel(entry: StartingEquipmentEntry) {
  const quantityText = entry.quantity > 1 ? `${entry.quantity}x ` : "";
  return `${quantityText}${entry.label}`;
}

function toStartingEquipmentEntry(entry: unknown): StartingEquipmentEntry {
  if (typeof entry === "string") {
    return {
      itemRef: entry,
      kind: "item",
      label: formatItemRef(entry),
      quantity: 1,
    };
  }

  if (isRecord(entry)) {
    if (typeof entry.item === "string") {
      return {
        itemRef: entry.item,
        kind: "item",
        label: formatItemRef(entry.item),
        quantity: typeof entry.quantity === "number" ? entry.quantity : 1,
      };
    }

    if (typeof entry.equipmentType === "string") {
      return {
        equipmentType: entry.equipmentType,
        kind: "equipmentType",
        label: EQUIPMENT_TYPE_LABELS[entry.equipmentType] ?? entry.equipmentType,
        quantity: typeof entry.quantity === "number" ? entry.quantity : 1,
      };
    }
  }

  return {
    kind: "text",
    label: String(entry),
    quantity: 1,
  };
}

function toEntryArray(value: unknown) {
  return Array.isArray(value) ? value : [value];
}

function formatItemRef(itemRef: string) {
  const [name] = itemRef.split("|");
  return name.trim();
}

function isRangedWeapon(item: FiveEtoolsItem) {
  return Boolean(item.range && /\d/.test(item.range));
}

function sortItems(left: FiveEtoolsItem, right: FiveEtoolsItem) {
  return left.name.localeCompare(right.name) || left.source.localeCompare(right.source);
}

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const ARCANE_FOCUS_NAMES = new Set([
  "crystal",
  "orb",
  "rod",
  "staff",
  "wand",
  "arcane focus",
]);

const HOLY_SYMBOL_NAMES = new Set([
  "amulet",
  "emblem",
  "holy symbol",
  "reliquary",
]);

const MUSICAL_INSTRUMENT_NAMES = new Set([
  "bagpipes",
  "drum",
  "dulcimer",
  "flute",
  "horn",
  "lute",
  "lyre",
  "pan flute",
  "shawm",
  "viol",
]);
