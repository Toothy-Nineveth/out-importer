import type { FoundryItem, FoundryItemEquipment, FoundryItemWeapon } from "../../specs/actor-schema";
import type { ConvertItem, ItemConvertOptions } from "../../specs/converter-interface";
import type { FiveEtoolsItem } from "../../specs/5etools-schema";
import { generateId } from "../core";
import { renderEntries } from "../core/renderEntries";
import { resolveEntityImages } from "../lib/imageResolver";

export const convertItem: ConvertItem = (
  item: FiveEtoolsItem,
  options: ItemConvertOptions = {},
) => {
  const quantity = options.quantity ?? item.quantity ?? 1;
  const description = renderEntries([...(item.entries ?? []), ...(item.additionalEntries ?? [])]);
  const { exportImg } = resolveEntityImages(item, getFoundryItemType(item));
  const price = toPrice(item.value ?? 0);

  if (isWeapon(item)) {
    return {
      _id: generateId(),
      effects: [],
      flags: {
        "actor-editor": {
          source5e: item.source,
        },
      },
      img: exportImg,
      name: item.name,
      system: {
        activation: { cost: 1, type: "action" },
        attunement: options.attunement ?? 0,
        baseItem: undefined,
        damage: {
          parts: item.dmg1 && item.dmgType ? [[item.dmg1, item.dmgType as any]] : [],
          versatile: item.dmg2 ?? "",
        },
        description: { value: description },
        duration: { units: "inst", value: "" },
        equipped: options.equipped ?? false,
        formula: "",
        identified: true,
        price,
        proficient: true,
        properties: Object.fromEntries((item.property ?? []).map((property) => [property, true])),
        quantity,
        range: {
          long: null,
          units: item.range ? "ft" : "touch",
          value: parseRangeValue(item.range),
        },
        rarity: mapRarity(item.rarity),
        source: {
          book: item.source,
          page: item.page ? String(item.page) : "",
        },
        target: { type: "", value: null },
        weaponType: item.weaponCategory === "martial"
          ? isRangedWeapon(item) ? "martialR" : "martialM"
          : isRangedWeapon(item) ? "simpleR" : "simpleM",
        weight: item.weight ?? 0,
      },
      type: "weapon",
    } satisfies FoundryItemWeapon;
  }

  if (isArmor(item)) {
    return {
      _id: generateId(),
      effects: [],
      flags: {
        "actor-editor": {
          source5e: item.source,
        },
      },
      img: exportImg,
      name: item.name,
      system: {
        armor: {
          dex: null,
          type: getArmorType(item),
          value: item.ac ?? 10,
        },
        attunement: options.attunement ?? 0,
        description: { value: description },
        equipped: options.equipped ?? false,
        identified: true,
        price,
        quantity,
        rarity: mapRarity(item.rarity),
        source: {
          book: item.source,
          page: item.page ? String(item.page) : "",
        },
        stealth: item.stealth,
        strength: item.strength,
        weight: item.weight ?? 0,
      },
      type: "equipment",
    } satisfies FoundryItemEquipment;
  }

  return {
    _id: generateId(),
    effects: [],
    flags: {
      "actor-editor": {
        source5e: item.source,
      },
    },
    img: exportImg,
    name: item.name,
    system: {
      attunement: options.attunement ?? 0,
      description: { value: description },
      equipped: options.equipped ?? false,
      identified: true,
      price,
      quantity,
      rarity: mapRarity(item.rarity),
      source: {
        book: item.source,
        page: item.page ? String(item.page) : "",
      },
      weight: item.weight ?? 0,
    },
    type: getFoundryItemType(item),
  } satisfies FoundryItem;
};

function getFoundryItemType(item: FiveEtoolsItem): FoundryItem["type"] {
  if (isWeapon(item)) {
    return "weapon";
  }
  if (isArmor(item)) {
    return "equipment";
  }
  if (item.poison) {
    return "consumable";
  }
  if (item.type === "T" || normalize(item.name).includes("tools") || normalize(item.name).includes("instrument")) {
    return "tool";
  }
  return "loot";
}

function isWeapon(item: FiveEtoolsItem) {
  return Boolean(item.weaponCategory || item.dmg1);
}

function isArmor(item: FiveEtoolsItem) {
  return ["LA", "MA", "HA", "S", "SHP"].includes(item.type ?? "") || item.ac != null;
}

function getArmorType(item: FiveEtoolsItem): "light" | "medium" | "heavy" | "natural" | "shield" {
  switch (item.type) {
    case "LA":
      return "light";
    case "MA":
      return "medium";
    case "HA":
      return "heavy";
    case "S":
    case "SHP":
      return "shield";
    default:
      return "natural";
  }
}

function isRangedWeapon(item: FiveEtoolsItem) {
  return Boolean(item.range && /\d/.test(item.range));
}

function parseRangeValue(range?: string) {
  if (!range) {
    return null;
  }
  const match = range.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function toPrice(valueInCopper: number) {
  if (!valueInCopper) {
    return { denomination: "gp" as const, value: 0 };
  }

  if (valueInCopper % 100 === 0) {
    return { denomination: "gp" as const, value: valueInCopper / 100 };
  }
  if (valueInCopper % 10 === 0) {
    return { denomination: "sp" as const, value: valueInCopper / 10 };
  }
  return { denomination: "cp" as const, value: valueInCopper };
}

function mapRarity(rarity: FiveEtoolsItem["rarity"]) {
  switch (rarity) {
    case "very rare":
      return "veryRare";
    case "common":
    case "uncommon":
    case "rare":
    case "legendary":
    case "artifact":
      return rarity;
    default:
      return "";
  }
}

function normalize(value: string) {
  return value.trim().toLowerCase();
}
