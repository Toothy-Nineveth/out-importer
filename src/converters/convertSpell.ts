import type { ActivationType, DamageType, DistanceUnit, DurationUnit, FoundryItemSpell } from "../../specs/actor-schema";
import type { ConvertSpell, SpellConvertOptions } from "../../specs/converter-interface";
import type { FiveEtoolsSpell } from "../../specs/5etools-schema";
import { generateId } from "../core";
import { renderEntries } from "../core/renderEntries";
import { resolveSpellExportImage } from "../lib/imageResolver";

const SCHOOL_MAP = {
  A: "abj",
  C: "con",
  D: "div",
  E: "enc",
  EV: "evo",
  I: "ill",
  N: "nec",
  T: "trs",
} as const;

type SpellDuration = NonNullable<FiveEtoolsSpell["duration"]>[number];

export const convertSpell: ConvertSpell = (
  spell: FiveEtoolsSpell,
  options: SpellConvertOptions = {},
): FoundryItemSpell => {
  const {
    includeCitation = true,
    isAlwaysPrepared = false,
    isPrepared = false,
    parentClassName,
    parentClassSource,
    parentSubclassName,
    parentSubclassSource,
    preparationMode = "prepared",
  } = options;
  const activation = mapActivation(spell.time?.[0]);
  const duration = mapDuration(spell.duration?.[0]);
  const range = mapRange(spell.range);
  const target = mapTarget(spell.range);
  const materialText = typeof spell.components?.m === "string"
    ? spell.components.m
    : spell.components?.m?.text ?? "";

  const descriptionParts = [renderEntries(spell.entries)];
  if (spell.entriesHigherLevel?.length) {
    descriptionParts.push("<h3>At Higher Levels</h3>");
    descriptionParts.push(renderEntries(spell.entriesHigherLevel));
  }
  if (includeCitation) {
    descriptionParts.push(
      `<p><em>Source: ${spell.source}${spell.page ? `, p. ${spell.page}` : ""}</em></p>`,
    );
  }

  const firstDamageType = spell.damageInflict?.[0] ?? "";
  const damageFormula = extractDamageFormula(spell.entries);

  return {
    _id: generateId(),
    name: spell.name,
    type: "spell",
    img: resolveSpellExportImage(spell),
    system: {
      activation,
      components: {
        concentration: Boolean(spell.concentration),
        material: Boolean(spell.components?.m),
        ritual: Boolean(spell.ritual),
        somatic: Boolean(spell.components?.s),
        vocal: Boolean(spell.components?.v),
      },
      damage: {
        parts: firstDamageType && damageFormula ? [[damageFormula, firstDamageType as DamageType]] : [],
      },
      description: {
        value: descriptionParts.filter(Boolean).join("\n"),
      },
      duration,
      level: spell.level,
      materials: {
        consumed: Boolean(typeof spell.components?.m === "object" && spell.components.m.consume),
        cost: typeof spell.components?.m === "object" && typeof spell.components.m.cost === "number"
          ? spell.components.m.cost
          : 0,
        supply: 0,
        value: materialText,
      },
      preparation: {
        mode: preparationMode,
        prepared: isPrepared || isAlwaysPrepared,
      },
      range,
      save: spell.savingThrow?.[0]
        ? {
            ability: spell.savingThrow[0].toLowerCase().slice(0, 3),
            dc: null,
            scaling: "spell",
          }
        : {
            ability: "",
            dc: null,
            scaling: "spell",
          },
      scaling: spell.scalingLevelDice
        ? {
            formula: spell.scalingLevelDice.scaling,
            mode: "level",
          }
        : {
            formula: "",
            mode: spell.level === 0 ? "cantrip" : "none",
          },
      school: SCHOOL_MAP[spell.school],
      source: {
        book: spell.source,
        page: spell.page ? String(spell.page) : "",
      },
      target,
    },
    effects: [],
    flags: {
      "actor-editor": {
        parentClassName,
        parentClassSource,
        parentSubclassName,
        parentSubclassSource,
        preparedMode: preparationMode,
        source5e: spell.source,
      },
    },
  };
};

function mapActivation(
  time: FiveEtoolsSpell["time"][number] | undefined,
): { cost: number; type: ActivationType; condition?: string } {
  if (!time) {
    return { cost: 1, type: "action" };
  }

  const mappedType: ActivationType = time.unit === "bonus"
    ? "bonus"
    : time.unit === "reaction"
      ? "reaction"
      : time.unit === "minute"
        ? "minute"
        : time.unit === "hour"
          ? "hour"
          : time.unit === "day"
            ? "day"
            : "action";

  return {
    condition: time.condition,
    cost: time.number,
    type: mappedType,
  };
}

function mapDuration(duration: SpellDuration | undefined): { value: string; units: DurationUnit } {
  if (!duration || duration.type === "instant") {
    return { value: "instantaneous", units: "inst" };
  }
  if (duration.type === "permanent") {
    return { value: "until dispelled", units: "perm" };
  }
  if (duration.type === "special") {
    return { value: "special", units: "spec" };
  }

  const amount = duration.duration?.amount ?? 1;
  const units = duration.duration?.type ?? "round";

  return {
    value: String(amount),
    units: units === "round"
      ? "round"
      : units === "minute"
        ? "minute"
        : units === "hour"
          ? "hour"
          : units === "day"
            ? "day"
            : "year",
  };
}

function mapRange(
  range: FiveEtoolsSpell["range"],
): { value: number | null; long: number | null; units: DistanceUnit } {
  if (range.type === "self") return { value: null, long: null, units: "self" };
  if (range.type === "touch") return { value: null, long: null, units: "touch" };
  if (range.type === "special") return { value: null, long: null, units: "spec" };

  return {
    long: null,
    units: range.distance?.type === "miles" ? "mi" : "ft",
    value: range.distance?.amount ?? null,
  };
}

function mapTarget(
  range: FiveEtoolsSpell["range"],
): { value: number | null; width?: number | null; units: DistanceUnit | ""; type: "self" | "creature" | "object" | "space" | "" } {
  if (range.type === "self") {
    return { type: "self", units: "", value: null };
  }

  return {
    type: "",
    units: range.distance?.amount ? "ft" : "",
    value: range.distance?.amount ?? null,
    width: null,
  };
}

function extractDamageFormula(entries: unknown[]): string {
  const serialized = JSON.stringify(entries);
  const match = serialized.match(/\{@damage ([^}]+)\}/);
  return match?.[1] ?? "";
}
