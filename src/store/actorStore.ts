/**
 * src/store/actorStore.ts
 *
 * The central state store. Shape always mirrors FoundryActorJSON.
 * This is the single source of truth for the character being built.
 *
 * ADE: Implement the action bodies. The interface is fully specified in
 * specs/store-interface.ts. The FoundryActorJSON shape is in specs/actor-schema.ts.
 */

import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { ActorStore } from "../../specs/store-interface";
import { createDefaultActor } from "../../specs/actor-schema";
import { getSlotsFromCasterLevel, getCasterContribution, PACT_SLOT_TABLE } from "../core/index";
import { generateId } from "../core/index";

export const useActorStore = create<ActorStore>()(
  subscribeWithSelector((set, get) => ({
    actor: createDefaultActor(),

    setAbilityScore: (ability, value) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            abilities: {
              ...s.actor.system.abilities,
              [ability]: { ...s.actor.system.abilities[ability], value },
            },
          },
        },
      })),

    setAbilityProficiency: (ability, proficient) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            abilities: {
              ...s.actor.system.abilities,
              [ability]: { ...s.actor.system.abilities[ability], proficient },
            },
          },
        },
      })),

    setSkillProficiency: (skill, value) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            skills: {
              ...s.actor.system.skills,
              [skill]: { ...s.actor.system.skills[skill], value },
            },
          },
        },
      })),

    addItems: (items) =>
      set(s => ({
        actor: {
          ...s.actor,
          items: [
            ...s.actor.items,
            ...items.map(item => ({ ...item, _id: item._id ?? generateId() })),
          ],
        },
      })),

    removeItem: (itemId) =>
      set(s => ({
        actor: {
          ...s.actor,
          items: s.actor.items.filter(i => i._id !== itemId),
        },
      })),

    updateItem: (itemId, patch) =>
      set(s => ({
        actor: {
          ...s.actor,
          items: s.actor.items.map(i =>
            i._id === itemId ? { ...i, ...patch } : i
          ),
        },
      })),

    hasItemOfType: (type, identifier) => {
      const items = get().actor.items;
      if (identifier) {
        return items.some(i => i.type === type &&
          (i.system as Record<string, unknown>)["identifier"] === identifier);
      }
      return items.some(i => i.type === type);
    },

    getClassLevel: (classIdentifier) => {
      const classItem = get().actor.items.find(
        i => i.type === "class" &&
          (i.system as Record<string, unknown>)["identifier"] === classIdentifier
      );
      return (classItem?.system as Record<string, unknown>)?.["levels"] as number ?? 0;
    },

    addEffects: (effects) =>
      set(s => ({
        actor: {
          ...s.actor,
          effects: [...s.actor.effects, ...effects],
        },
      })),

    patchSystem: (patch) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: deepMerge(s.actor.system, patch) as typeof s.actor.system,
        },
      })),

    setName: (name) =>
      set(s => ({ actor: { ...s.actor, name } })),

    setPortrait: (_displayUrl, exportImgUrl) =>
      set(s => ({ actor: { ...s.actor, img: exportImgUrl } })),

    setAlignment: (alignment) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            details: { ...s.actor.system.details, alignment },
          },
        },
      })),

    setBiography: (value) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            details: {
              ...s.actor.system.details,
              biography: { ...s.actor.system.details.biography, value },
            },
          },
        },
      })),

    setAppearance: (appearance) =>
      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            details: { ...s.actor.system.details, appearance },
          },
        },
      })),

    recalculateSpellSlots: () => {
      const { actor } = get();
      const classItems = actor.items.filter(i => i.type === "class");
      let totalCasterLevel = 0;
      let warlockLevel = 0;

      for (const item of classItems) {
        const sys = item.system as Record<string, unknown>;
        const identifier = sys["identifier"] as string ?? "";
        const levels = sys["levels"] as number ?? 0;
        const subclassId = ""; // TODO: find subclass identifier from actor.items

        if (identifier === "warlock") {
          warlockLevel = levels;
        } else {
          totalCasterLevel += getCasterContribution(identifier, levels, subclassId);
        }
      }

      const baseSlots = totalCasterLevel > 0
        ? getSlotsFromCasterLevel(totalCasterLevel)
        : {};

      const pactSlots = warlockLevel > 0
        ? {
            pact: {
              value: PACT_SLOT_TABLE[warlockLevel as keyof typeof PACT_SLOT_TABLE]?.slots ?? 0,
              max: PACT_SLOT_TABLE[warlockLevel as keyof typeof PACT_SLOT_TABLE]?.slots ?? 0,
              level: PACT_SLOT_TABLE[warlockLevel as keyof typeof PACT_SLOT_TABLE]?.level ?? 1,
              override: null,
            },
          }
        : {};

      set(s => ({
        actor: {
          ...s.actor,
          system: {
            ...s.actor.system,
            spells: { ...baseSlots, ...pactSlots },
          },
        },
      }));
    },

    newCharacter: () =>
      set({ actor: createDefaultActor() }),

    loadFromJSON: (json) =>
      set({ actor: json }),

    getExportJSON: () => get().actor,
  }))
);

// Simple recursive merge (plain objects only, arrays are replaced not merged)
function deepMerge(target: unknown, source: unknown): unknown {
  if (
    typeof target !== "object" || target === null ||
    typeof source !== "object" || source === null ||
    Array.isArray(source)
  ) {
    return source;
  }
  const result: Record<string, unknown> = { ...(target as Record<string, unknown>) };
  for (const [key, val] of Object.entries(source as Record<string, unknown>)) {
    result[key] = deepMerge(result[key], val);
  }
  return result;
}
