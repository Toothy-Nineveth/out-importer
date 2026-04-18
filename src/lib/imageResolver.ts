/**
 * src/lib/imageResolver.ts
 *
 * Adapted from Plutonium's ImageFetcherBase/ImageFetcherSpell/VetoolsSaverImagesFromFluff
 * so the standalone importer uses the same image priorities where practical.
 */

export const FIVETOOLS_IMG_BASE = "https://5e.tools/img";

export const SYSTEM_ICON_EXPORT_PATHS: Record<string, string> = {
  background: "systems/dnd5e/icons/svg/items/background.svg",
  character: "icons/svg/mystery-man.svg",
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
};

export const CLASS_DISPLAY_PORTRAITS: Record<string, string> = {
  Artificer: `${FIVETOOLS_IMG_BASE}/classes/TCE/artificer.webp`,
  Barbarian: `${FIVETOOLS_IMG_BASE}/classes/PHB/barbarian.webp`,
  Bard: `${FIVETOOLS_IMG_BASE}/classes/PHB/bard.webp`,
  Cleric: `${FIVETOOLS_IMG_BASE}/classes/PHB/cleric.webp`,
  Druid: `${FIVETOOLS_IMG_BASE}/classes/PHB/druid.webp`,
  Fighter: `${FIVETOOLS_IMG_BASE}/classes/PHB/fighter.webp`,
  Monk: `${FIVETOOLS_IMG_BASE}/classes/PHB/monk.webp`,
  Paladin: `${FIVETOOLS_IMG_BASE}/classes/PHB/paladin.webp`,
  Ranger: `${FIVETOOLS_IMG_BASE}/classes/PHB/ranger.webp`,
  Rogue: `${FIVETOOLS_IMG_BASE}/classes/PHB/rogue.webp`,
  Sorcerer: `${FIVETOOLS_IMG_BASE}/classes/PHB/sorcerer.webp`,
  Warlock: `${FIVETOOLS_IMG_BASE}/classes/PHB/warlock.webp`,
  Wizard: `${FIVETOOLS_IMG_BASE}/classes/PHB/wizard.webp`,
};

export interface ImagePair {
  displayImg: string;
  exportImg: string;
}

type FluffImageEntry = {
  href?: {
    path?: string;
    type?: string;
    url?: string;
  };
};

export type SpellSchoolAbbr = "abj" | "con" | "div" | "enc" | "evo" | "ill" | "nec" | "trs";

export const SPELL_SCHOOL_LABELS: Record<SpellSchoolAbbr, string> = {
  abj: "Abjuration",
  con: "Conjuration",
  div: "Divination",
  enc: "Enchantment",
  evo: "Evocation",
  ill: "Illusion",
  nec: "Necromancy",
  trs: "Transmutation",
};

export const SPELL_SCHOOL_COLORS: Record<SpellSchoolAbbr, string> = {
  abj: "#4a90d9",
  con: "#7b68ee",
  div: "#f0c040",
  enc: "#f08080",
  evo: "#f4a460",
  ill: "#8fbc8f",
  nec: "#9370db",
  trs: "#5f9ea0",
};

export const PLUTONIUM_SPELL_SCHOOL_EXPORT_IMAGES: Record<string, string> = {
  A: "icons/magic/defensive/shield-barrier-blue.webp",
  C: "icons/magic/unholy/silhouette-evil-horned-giant.webp",
  D: "icons/magic/perception/orb-eye-scrying.webp",
  E: "icons/magic/air/wind-vortex-swirl-purple.webp",
  EV: "icons/magic/fire/projectile-fireball-orange-yellow.webp",
  I: "icons/magic/defensive/illusion-evasion-echo-purple.webp",
  N: "icons/magic/unholy/hand-fire-skeleton-pink.webp",
  T: "icons/magic/movement/abstract-ribbons-red-orange.webp",
  V: "icons/magic/fire/projectile-fireball-orange-yellow.webp",
};

export function toDisplayUrl(foundryPath: string): string {
  if (foundryPath.startsWith("systems/dnd5e/icons/")) {
    const rel = foundryPath.replace("systems/dnd5e/", "");
    return `/icons/${rel.replace("icons/", "")}`;
  }

  if (foundryPath.startsWith("icons/svg/")) {
    return `/icons/${foundryPath.replace("icons/svg/", "")}`;
  }

  return foundryPath;
}

export function resolveEntityImages(
  entity: { foundryImg?: string; fluff?: { images?: FluffImageEntry[] }; name?: string },
  itemType: string,
  userUploadedExportUrl?: string,
): ImagePair {
  const exportImg = resolveEntityExportImage(entity, itemType, userUploadedExportUrl);
  const displayImg = resolveEntityDisplayImage(entity, itemType, exportImg);
  return { displayImg, exportImg };
}

export function resolvePortraitImages(uploadedFile?: File, userProvidedUrl?: string): ImagePair {
  if (uploadedFile) {
    return {
      displayImg: URL.createObjectURL(uploadedFile),
      exportImg: "icons/svg/mystery-man.svg",
    };
  }

  if (userProvidedUrl && isStableUrl(userProvidedUrl)) {
    return { displayImg: userProvidedUrl, exportImg: userProvidedUrl };
  }

  const fallback = "icons/svg/mystery-man.svg";
  return { displayImg: toDisplayUrl(fallback), exportImg: fallback };
}

export function resolveSpellExportImage(spell: {
  fluff?: { images?: FluffImageEntry[] };
  foundryImg?: string;
  school: string;
}) {
  if (spell.foundryImg) {
    return spell.foundryImg;
  }

  const fluffImage = getImageUrlFromFluff(spell.fluff);
  if (fluffImage) {
    return fluffImage;
  }

  return PLUTONIUM_SPELL_SCHOOL_EXPORT_IMAGES[spell.school] ?? SYSTEM_ICON_EXPORT_PATHS.spell;
}

export function getImageUrlFromFluff(fluff?: { images?: FluffImageEntry[] }) {
  if (!fluff?.images?.length) {
    return null;
  }

  for (const imageEntry of fluff.images) {
    const url = getImageUrlFromFluffEntry(imageEntry);
    if (url && isValidImageUrl(url)) {
      return url;
    }
  }

  return null;
}

function resolveEntityExportImage(
  entity: { foundryImg?: string; fluff?: { images?: FluffImageEntry[] }; name?: string },
  itemType: string,
  userUploadedExportUrl?: string,
) {
  if (userUploadedExportUrl && isStableUrl(userUploadedExportUrl)) {
    return userUploadedExportUrl;
  }

  if (entity.foundryImg) {
    return entity.foundryImg;
  }

  const fluffImage = getImageUrlFromFluff(entity.fluff);
  if (fluffImage) {
    return fluffImage;
  }

  return SYSTEM_ICON_EXPORT_PATHS[itemType] ?? "icons/svg/mystery-man.svg";
}

function resolveEntityDisplayImage(
  entity: { foundryImg?: string; fluff?: { images?: FluffImageEntry[] }; name?: string },
  _itemType: string,
  exportImg: string,
) {
  if (entity.foundryImg) {
    return isStableUrl(entity.foundryImg) ? entity.foundryImg : toDisplayUrl(entity.foundryImg);
  }

  const fluffImage = getImageUrlFromFluff(entity.fluff);
  if (fluffImage) {
    return fluffImage;
  }

  if (entity.name && CLASS_DISPLAY_PORTRAITS[entity.name]) {
    return CLASS_DISPLAY_PORTRAITS[entity.name];
  }

  return toDisplayUrl(exportImg);
}

function getImageUrlFromFluffEntry(imageEntry?: FluffImageEntry) {
  if (!imageEntry?.href) {
    return null;
  }

  if (imageEntry.href.type === "internal") {
    return imageEntry.href.path ? `${FIVETOOLS_IMG_BASE}/${imageEntry.href.path.replace(/^img\//, "")}` : null;
  }

  if (imageEntry.href.type === "external") {
    return imageEntry.href.url ?? null;
  }

  return imageEntry.href.url ?? imageEntry.href.path ?? null;
}

function isStableUrl(url: string) {
  return url.startsWith("https://") || url.startsWith("http://");
}

function isValidImageUrl(url: string) {
  return /\.(avif|gif|jpe?g|png|svg|webp)([?#].*)?$/i.test(url);
}
