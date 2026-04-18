import type { FoundryItemFeat } from "../../specs/actor-schema";
import type { ConvertOptionalFeature } from "../../specs/converter-interface";
import { generateId } from "../core";
import { renderEntries } from "../core/renderEntries";

export const convertOptionalFeature: ConvertOptionalFeature = (feature) => {
  const featureType = feature.featureType ? `<p><strong>Type:</strong> ${feature.featureType}</p>` : "";
  return {
    _id: generateId(),
    name: feature.name,
    type: "feat",
    img: "systems/dnd5e/icons/svg/items/feature.svg",
    system: {
      description: {
        value: [featureType, renderEntries(feature.entries ?? [])].filter(Boolean).join("\n"),
      },
      requirements: "",
      source: {
        book: feature.source,
        page: feature.page ? String(feature.page) : "",
      },
      type: { value: "class" },
    },
    effects: [],
    flags: {
      "actor-editor": {
        optionalFeature: true,
        source5e: feature.source,
      },
    },
  } as FoundryItemFeat;
};
