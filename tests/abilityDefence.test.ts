import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ABILITY_DEFENCE_NOTES, abilityDefenceNote } from "../src/abilityDefence.js";
import type { Pokemon } from "../src/types.js";

const pokemon = JSON.parse(readFileSync(new URL("../data/pokemon.json", import.meta.url), "utf8")) as Pokemon[];

describe("abilityDefenceNote", () => {
  it("notes immunities, resistances and the downside that comes with some of them", () => {
    expect(abilityDefenceNote("Levitate")).toBe("immune to Ground");
    expect(abilityDefenceNote("Thick Fat")).toBe("\u00bd\u00d7 damage from Fire and Ice");
    expect(abilityDefenceNote("Dry Skin")).toBe("immune to Water, 1.25\u00d7 damage from Fire");
    expect(abilityDefenceNote("Fluffy")).toBe("\u00bd\u00d7 damage from contact moves, 2\u00d7 from Fire");
  });

  it("has no note for other abilities, weather abilities, or ones a fused Pok\u00e9mon loses", () => {
    for (const name of ["Blaze", "Huge Power", "Desolate Land", "Primordial Sea", "Disguise", "Ice Face"]) {
      expect(abilityDefenceNote(name)).toBeUndefined();
    }
  });

  it("spells every ability the way the Pok\u00e9mon data does", () => {
    const known = new Set(pokemon.flatMap((p) => [...p.abilities.regular, p.abilities.hidden, p.passive]));
    expect(Object.keys(ABILITY_DEFENCE_NOTES).filter((name) => !known.has(name))).toEqual([]);
  });
});
