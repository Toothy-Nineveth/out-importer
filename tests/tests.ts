/**
 * tests/unit/converters/convertSpell.test.ts
 */
import { describe, it, expect } from "vitest";
import { convertSpell } from "../../../src/converters/convertSpell";
import type { FiveEtoolsSpell } from "../../../specs/5etools-schema";

const FIREBALL: FiveEtoolsSpell = {
  name: "Fireball",
  source: "PHB",
  page: 241,
  level: 3,
  school: "EV",
  time: [{ number: 1, unit: "action" }],
  range: { type: "point", distance: { type: "feet", amount: 150 } },
  components: { v: true, s: true, m: "a tiny ball of bat guano and sulfur" },
  duration: [{ type: "instant" }],
  entries: ["A bright streak flashes from your pointing finger to a point you choose."],
  damageInflict: ["fire"],
  savingThrow: ["Dexterity"],
  areaTags: ["S"],
};

describe("convertSpell", () => {
  it("returns a Foundry spell item with correct type", () => {
    const result = convertSpell(FIREBALL);
    expect(result.type).toBe("spell");
  });

  it("maps evocation school correctly", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.school).toBe("evo");
  });

  it("sets correct spell level", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.level).toBe(3);
  });

  it("sets components correctly", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.components.vocal).toBe(true);
    expect(result.system.components.somatic).toBe(true);
    expect(result.system.components.material).toBe(true);
    expect(result.system.components.ritual).toBe(false);
    expect(result.system.components.concentration).toBe(false);
  });

  it("extracts material component text", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.materials.value).toContain("bat guano");
  });

  it("sets range in feet", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.range.value).toBe(150);
    expect(result.system.range.units).toBe("ft");
  });

  it("sets duration to instantaneous", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.duration.units).toBe("inst");
  });

  it("sets save ability to dex", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.save?.ability).toBe("dex");
  });

  it("sets activation to action", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.activation.type).toBe("action");
    expect(result.system.activation.cost).toBe(1);
  });

  it("generates a unique ID", () => {
    const a = convertSpell(FIREBALL);
    const b = convertSpell(FIREBALL);
    expect(a._id).not.toBe(b._id);
  });

  it("uses system spell icon", () => {
    const result = convertSpell(FIREBALL);
    expect(result.img).toBe("systems/dnd5e/icons/svg/items/spell.svg");
  });

  it("renders description HTML", () => {
    const result = convertSpell(FIREBALL);
    expect(result.system.description.value).toContain("<p>");
    expect(result.system.description.value).toContain("bright streak");
  });

  it("handles concentration spells", () => {
    const spell: FiveEtoolsSpell = {
      ...FIREBALL,
      name: "Bless",
      level: 1,
      school: "EV",
      concentration: true,
      duration: [{ type: "timed", duration: { type: "minute", amount: 1 }, concentration: true }],
    };
    const result = convertSpell(spell);
    expect(result.system.components.concentration).toBe(true);
  });

  it("handles ritual spells", () => {
    const spell: FiveEtoolsSpell = { ...FIREBALL, name: "Detect Magic", level: 1, school: "D", ritual: true };
    const result = convertSpell(spell);
    expect(result.system.components.ritual).toBe(true);
  });

  it("handles cantrips with cantrip scaling mode", () => {
    const cantrip: FiveEtoolsSpell = { ...FIREBALL, name: "Fire Bolt", level: 0 };
    const result = convertSpell(cantrip);
    expect(result.system.level).toBe(0);
    expect(result.system.scaling.mode).toBe("cantrip");
  });

  it("accepts preparation mode option", () => {
    const result = convertSpell(FIREBALL, { preparationMode: "always", isPrepared: true });
    expect(result.system.preparation.mode).toBe("always");
    expect(result.system.preparation.prepared).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * tests/unit/core/renderEntries.test.ts
 */
import { describe as describeRender, it as itRender, expect as expectRender } from "vitest";
import { renderEntries, renderInlineText } from "../../../src/core/renderEntries";

describeRender("renderEntries", () => {
  itRender("renders a plain string as a paragraph", () => {
    const result = renderEntries(["Hello world"]);
    expectRender(result).toContain("<p>Hello world</p>");
  });

  itRender("renders nested entries", () => {
    const result = renderEntries([{ type: "entries", name: "Features", entries: ["Some text"] }]);
    expectRender(result).toContain("<h3>Features</h3>");
    expectRender(result).toContain("Some text");
  });

  itRender("renders a list", () => {
    const result = renderEntries([{ type: "list", items: ["Item A", "Item B"] }]);
    expectRender(result).toContain("<ul>");
    expectRender(result).toContain("<li>");
    expectRender(result).toContain("Item A");
  });

  itRender("renders a table with headers", () => {
    const result = renderEntries([{ type: "table", colLabels: ["Level", "Feature"], rows: [["1", "Extra Attack"]] }]);
    expectRender(result).toContain("<table>");
    expectRender(result).toContain("<th>Level</th>");
    expectRender(result).toContain("Extra Attack");
  });

  itRender("handles empty input", () => {
    expectRender(renderEntries([])).toBe("");
  });
});

describeRender("renderInlineText", () => {
  itRender("renders @damage tags", () => {
    const result = renderInlineText("deals {@damage 8d6} fire damage");
    expectRender(result).toContain("<em>8d6</em>");
  });

  itRender("renders @dc tags", () => {
    const result = renderInlineText("DC {@dc 15} Dexterity saving throw");
    expectRender(result).toContain("DC 15");
  });

  itRender("renders @spell links as italic name", () => {
    const result = renderInlineText("casts {@spell Fireball|PHB}");
    expectRender(result).toContain("<em>Fireball</em>");
  });

  itRender("renders @b as bold", () => {
    const result = renderInlineText("{@b Important}");
    expectRender(result).toContain("<strong>Important</strong>");
  });

  itRender("handles unknown tags with fallback", () => {
    const result = renderInlineText("{@unknowntag FooBar|source}");
    expectRender(result).toContain("FooBar");
  });
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * tests/unit/core/spellSlots.test.ts
 */
import { describe as describeSlots, it as itSlots, expect as expectSlots } from "vitest";
import { getSlotsFromCasterLevel, getCasterContribution, PACT_SLOT_TABLE } from "../../../src/core/index";

describeSlots("getSlotsFromCasterLevel", () => {
  itSlots("level 1 has 2 first-level slots", () => {
    const slots = getSlotsFromCasterLevel(1);
    expectSlots(slots.spell1.max).toBe(2);
    expectSlots(slots.spell2.max).toBe(0);
  });

  itSlots("level 5 has third-level slots", () => {
    const slots = getSlotsFromCasterLevel(5);
    expectSlots(slots.spell3.max).toBe(2);
    expectSlots(slots.spell4.max).toBe(0);
  });

  itSlots("level 20 has ninth-level slot", () => {
    const slots = getSlotsFromCasterLevel(20);
    expectSlots(slots.spell9.max).toBe(1);
  });
});

describeSlots("getCasterContribution", () => {
  itSlots("wizard contributes full levels", () => {
    expectSlots(getCasterContribution("wizard", 5)).toBe(5);
  });

  itSlots("paladin contributes half levels", () => {
    expectSlots(getCasterContribution("paladin", 4)).toBe(2);
    expectSlots(getCasterContribution("paladin", 5)).toBe(2); // floor(5/2)
  });

  itSlots("warlock contributes 0 to multiclass table", () => {
    expectSlots(getCasterContribution("warlock", 5)).toBe(0);
  });

  itSlots("barbarian contributes 0", () => {
    expectSlots(getCasterContribution("barbarian", 10)).toBe(0);
  });

  itSlots("eldritch knight contributes third levels", () => {
    expectSlots(getCasterContribution("fighter", 9, "eldritch-knight")).toBe(3);
  });
});

describeSlots("PACT_SLOT_TABLE", () => {
  itSlots("warlock level 1 has 1 slot of level 1", () => {
    expectSlots(PACT_SLOT_TABLE[1].slots).toBe(1);
    expectSlots(PACT_SLOT_TABLE[1].level).toBe(1);
  });

  itSlots("warlock level 5 has level 3 slots", () => {
    expectSlots(PACT_SLOT_TABLE[5].level).toBe(3);
  });

  itSlots("warlock level 11 has 3 slots", () => {
    expectSlots(PACT_SLOT_TABLE[11].slots).toBe(3);
    expectSlots(PACT_SLOT_TABLE[11].level).toBe(5);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * tests/unit/core/validator.test.ts
 */
import { describe as describeVal, it as itVal, expect as expectVal } from "vitest";
import { validateActor } from "../../../src/core/index";
import { createDefaultActor } from "../../../specs/actor-schema";

describeVal("validateActor", () => {
  itVal("passes a valid default actor", () => {
    const actor = createDefaultActor("Test Character");
    const errors = validateActor(actor);
    const hardErrors = errors.filter(e => e.severity === "error");
    expectVal(hardErrors).toHaveLength(0);
  });

  itVal("errors on missing name", () => {
    const actor = createDefaultActor("");
    const errors = validateActor(actor);
    expectVal(errors.some(e => e.field === "name" && e.severity === "error")).toBe(true);
  });

  itVal("errors on ability score out of range", () => {
    const actor = createDefaultActor("Test");
    actor.system.abilities.str.value = 0;
    const errors = validateActor(actor);
    expectVal(errors.some(e => e.field === "system.abilities.str.value")).toBe(true);
  });

  itVal("warns on blob portrait URL", () => {
    const actor = createDefaultActor("Test");
    actor.img = "blob:http://localhost/123";
    const errors = validateActor(actor);
    expectVal(errors.some(e => e.field === "img" && e.severity === "warning")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * tests/integration/fullCharacterExport.test.ts
 *
 * Builds a minimal wizard character and verifies the exported JSON
 * has the correct shape to be imported into Foundry.
 */
import { describe as describeInt, it as itInt, expect as expectInt, beforeEach } from "vitest";
import { createDefaultActor } from "../../../specs/actor-schema";
import { convertSpell } from "../../../src/converters/convertSpell";
import { validateActor } from "../../../src/core/index";
import type { FiveEtoolsSpell } from "../../../specs/5etools-schema";

const MAGE_ARMOR: FiveEtoolsSpell = {
  name: "Mage Armor",
  source: "PHB",
  page: 256,
  level: 1,
  school: "A",
  time: [{ number: 1, unit: "action" }],
  range: { type: "point", distance: { type: "feet", amount: 0 } },
  components: { v: true, s: true, m: "a piece of cured leather" },
  duration: [{ type: "timed", duration: { type: "hour", amount: 8 } }],
  entries: ["You touch a willing creature who isn't wearing armor."],
};

describeInt("Full character export integration", () => {
  itInt("produces a valid actor JSON from a minimal character", () => {
    const actor = createDefaultActor("Gandalf");
    actor.system.abilities.int.value = 18;

    const spellItem = convertSpell(MAGE_ARMOR);
    actor.items.push(spellItem);

    const errors = validateActor(actor);
    const hardErrors = errors.filter(e => e.severity === "error");

    expectInt(hardErrors).toHaveLength(0);
    expectInt(actor.name).toBe("Gandalf");
    expectInt(actor.type).toBe("character");
    expectInt(actor.items).toHaveLength(1);
    expectInt(actor.items[0].type).toBe("spell");
    expectInt(actor.items[0].name).toBe("Mage Armor");
  });

  itInt("exported JSON is serializable", () => {
    const actor = createDefaultActor("Test");
    const json = JSON.stringify(actor);
    const parsed = JSON.parse(json);
    expectInt(parsed.name).toBe("Test");
    expectInt(Array.isArray(parsed.items)).toBe(true);
  });

  itInt("all item images are Foundry-compatible paths after sanitization", () => {
    const actor = createDefaultActor("Test");
    actor.items.push(convertSpell(MAGE_ARMOR));
    // No blob URLs should be present
    for (const item of actor.items) {
      expectInt(item.img.startsWith("blob:")).toBe(false);
      expectInt(item.img.startsWith("data:")).toBe(false);
    }
  });
});
