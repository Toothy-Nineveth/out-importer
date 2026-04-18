import type { FoundryItemFeat } from "../../specs/actor-schema";
import type { ConvertFeat, FeatConvertOptions } from "../../specs/converter-interface";
import type { FiveEtoolsFeat } from "../../specs/5etools-schema";
import { generateId } from "../core";
import { renderEntries } from "../core/renderEntries";

export const convertFeat: ConvertFeat = (
  feat: FiveEtoolsFeat,
  options: FeatConvertOptions = {},
): FoundryItemFeat => {
  const description = renderEntries(feat.entries ?? []);
  const abilityIncrease = options.abilityIncrease
    ? `<p><strong>ASI:</strong> ${options.abilityIncrease.ability.toUpperCase()} +${options.abilityIncrease.amount}</p>`
    : "";

  return {
    _id: generateId(),
    name: feat.name,
    type: "feat",
    img: "systems/dnd5e/icons/svg/items/feature.svg",
    system: {
      description: {
        value: [description, abilityIncrease, buildPrerequisiteText(feat)].filter(Boolean).join("\n"),
      },
      requirements: buildPrerequisiteText(feat),
      source: {
        book: feat.source,
        page: feat.page ? String(feat.page) : "",
      },
      type: { value: "feat" },
    },
    effects: [],
    flags: {
      "actor-editor": {
        source5e: feat.source,
      },
    },
  };
};

function buildPrerequisiteText(feat: FiveEtoolsFeat): string {
  const prereqs = feat.prerequisite ?? [];
  if (!prereqs.length) return "";

  return prereqs
    .map((prereq) => {
      const chunks: string[] = [];
      if (prereq.level?.level) {
        chunks.push(`Level ${prereq.level.level}${prereq.level.class?.name ? ` ${prereq.level.class.name}` : ""}`);
      }
      if (prereq.ability?.length) {
        const abilityReqs = prereq.ability.flatMap((entry) =>
          Object.entries(entry).map(([ability, amount]) => `${ability.toUpperCase()} ${amount}`),
        );
        chunks.push(abilityReqs.join(", "));
      }
      if (prereq.proficiency?.length) {
        chunks.push(
          prereq.proficiency
            .map((entry) => ("armor" in entry ? `${entry.armor} armor proficiency` : `${entry.weapon} weapon proficiency`))
            .join(", "),
        );
      }
      if (prereq.spellcasting) {
        chunks.push("Spellcasting");
      }
      if (prereq.race?.length) {
        chunks.push(prereq.race.map((entry) => entry.subrace ? `${entry.name} (${entry.subrace})` : entry.name).join(", "));
      }
      return chunks.join("; ");
    })
    .filter(Boolean)
    .join(" or ");
}
