import { describe, expect, it } from "vitest";
import { ALL_TYPES, defensiveMatchups, typeMultiplier } from "../src/typeChart.js";

const groups = (types: Parameters<typeof defensiveMatchups>[0]) => Object.fromEntries(defensiveMatchups(types).map((g) => [g.multiplier, g.types]));

describe("typeMultiplier", () => {
  it("has the 18 types", () => {
    expect(ALL_TYPES).toHaveLength(18);
  });

  it("has the same number of special pairings as the game's chart (51 double, 61 half, 8 none)", () => {
    const counts: Record<number, number> = { 2: 0, 0.5: 0, 0: 0 };
    for (const a of ALL_TYPES) for (const d of ALL_TYPES) {
      const m = typeMultiplier(a, d);
      if (m !== 1) counts[m] = (counts[m] ?? 0) + 1;
    }
    expect(counts).toEqual({ 2: 51, 0.5: 61, 0: 8 });
  });

  it("gives well-known pairings", () => {
    expect(typeMultiplier("Water", "Fire")).toBe(2);
    expect(typeMultiplier("Fire", "Water")).toBe(0.5);
    expect(typeMultiplier("Ground", "Flying")).toBe(0);
    expect(typeMultiplier("Normal", "Ghost")).toBe(0);
    expect(typeMultiplier("Dragon", "Fairy")).toBe(0);
    expect(typeMultiplier("Fairy", "Dragon")).toBe(2);
    expect(typeMultiplier("Poison", "Steel")).toBe(0);
    expect(typeMultiplier("Psychic", "Dark")).toBe(0);
    expect(typeMultiplier("Electric", "Normal")).toBe(1);
  });

  it("is neutral for a type against itself unless the chart says otherwise", () => {
    expect(typeMultiplier("Fire", "Fire")).toBe(0.5);
    expect(typeMultiplier("Dragon", "Dragon")).toBe(2);
    expect(typeMultiplier("Ghost", "Ghost")).toBe(2);
    expect(typeMultiplier("Normal", "Normal")).toBe(1);
  });
});

describe("defensiveMatchups", () => {
  it("lists a single type's weaknesses, resistances and immunities, weak to first, normal damage last", () => {
    expect(groups(["Ghost"])).toMatchObject({ 2: ["Ghost", "Dark"], 0.5: ["Poison", "Bug"], 0: ["Normal", "Fighting"] });
    expect(defensiveMatchups(["Ghost"]).map((g) => g.multiplier)).toEqual([2, 0.5, 0, 1]);
  });

  it("multiplies the two types, so a shared weakness takes 4x", () => {
    // Fire/Flying (Charizard) takes 4x from Rock; Ground is an immunity of Flying.
    const g = groups(["Fire", "Flying"]);
    expect(g[4]).toEqual(["Rock"]);
    expect(g[2]).toEqual(["Water", "Electric"]);
    expect(g[0]).toEqual(["Ground"]);
    expect(g[0.25]).toEqual(["Grass", "Bug"]);
  });

  it("lets an immunity win over a weakness", () => {
    // Ground is super effective on Fire and has no effect on Flying: 2 x 0 = 0.
    expect(groups(["Fire", "Flying"])[0]).toContain("Ground");
    expect(groups(["Fire", "Flying"])[2]).not.toContain("Ground");
  });

  it("lets a resistance cancel a weakness (back to normal damage)", () => {
    // Grass hits Water for 2 and Fire for 0.5, so it nets out to 1.
    expect(groups(["Fire", "Water"])[1]).toContain("Grass");
    expect(groups(["Fire", "Water"])[2]).toEqual(["Electric", "Ground", "Rock"]);
  });

  it("puts each of the 18 attacking types in exactly one group", () => {
    const all = defensiveMatchups(["Steel", "Fairy"]).flatMap((g) => g.types);
    expect(all).toHaveLength(18);
    expect(new Set(all)).toEqual(new Set(ALL_TYPES));
  });
});
