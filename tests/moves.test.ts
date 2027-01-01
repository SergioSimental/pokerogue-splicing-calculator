import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fusedMoves, type Learnset, type MoveData } from "../src/moves.js";
import type { Pokemon } from "../src/types.js";

const read = <T>(file: string) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8")) as T;

const data: MoveData = {
  moves: ["Bite", "Dig", "Ember", "Fly", "Roar"],
  learnsets: {
    One: { level: [[-1, 4], [0, 3], [5, 2], [9, 0]], tms: [1, 3], egg: { from: "Baby", moves: [3, 0, 4, 1] } },
    Two: { level: [[0, 3], [5, 2], [7, 0]], tms: [4, 1] },
    "One (Mega)": "One",
  },
};

describe("fusedMoves", () => {
  it("lists both Pokémon's level moves in order, joining only a move they learn at the same level", () => {
    expect(fusedMoves(data, "One", "Two")?.level).toEqual([
      { level: 5, move: "Ember", from: "both" },
      { level: 7, move: "Bite", from: "secondary" },
      { level: 9, move: "Bite", from: "primary" },
    ]);
  });

  it("keeps moves without a level apart", () => {
    expect(fusedMoves(data, "One", "Two")?.special).toEqual([
      { move: "Fly", how: "evolve", from: "both" },
      { move: "Roar", how: "relearn", from: "primary" },
    ]);
  });

  it("splits the TMs by who can use them", () => {
    expect(fusedMoves(data, "One", "Two")?.tms).toEqual({ both: ["Dig"], primary: ["Fly"], secondary: ["Roar"] });
    expect(fusedMoves(data, "Two", "One")?.tms).toEqual({ both: ["Dig"], primary: ["Roar"], secondary: ["Fly"] });
  });

  it("offers the primary's egg moves only, in their own order", () => {
    expect(fusedMoves(data, "One", "Two")?.egg).toEqual({ from: "Baby", moves: ["Fly", "Bite", "Roar", "Dig"] });
    expect(fusedMoves(data, "Two", "One")?.egg).toBeUndefined();
  });

  it("follows an entry that shares another's moves, and says so when there is no data", () => {
    expect(fusedMoves(data, "One (Mega)", "Two")).toEqual(fusedMoves(data, "One", "Two"));
    expect(fusedMoves(data, "One", "Nobody")).toBeUndefined();
  });
});

describe("data/moves.json", () => {
  const real = read<MoveData>("moves.json");
  const dex = read<Pokemon[]>("pokemon.json");
  const own = Object.values(real.learnsets).filter((l): l is Learnset => typeof l !== "string");

  it("covers exactly the Pokémon in data/pokemon.json", () => {
    expect(Object.keys(real.learnsets)).toEqual(dex.map(p => p.name));
    for (const p of dex) expect(fusedMoves(real, p.name, p.name)?.level.length, p.name).toBeGreaterThan(0);
  });

  it("points only at entries and moves that exist", () => {
    for (const l of Object.values(real.learnsets)) if (typeof l === "string") expect(typeof real.learnsets[l], l).toBe("object");
    for (const l of own) for (const move of [...l.level.map(m => m[1]), ...l.tms, ...(l.egg?.moves ?? [])]) expect(real.moves[move]).toBeTruthy();
    expect(new Set(real.moves).size).toBe(real.moves.length);
  });

  it("gives every Pokémon four egg moves from a starter that is in the data", () => {
    for (const l of own) {
      expect(l.egg?.moves).toHaveLength(4);
      expect(real.learnsets).toHaveProperty([l.egg?.from ?? ""]);
    }
    expect(fusedMoves(real, "Raichu", "Charizard")?.egg?.from).toBe("Pichu");
  });

  it("uses whole levels from -1 up, and lists no TM twice", () => {
    for (const l of own) {
      for (const [level] of l.level) expect(Number.isInteger(level) && level >= -1).toBe(true);
      expect(new Set(l.tms).size).toBe(l.tms.length);
    }
  });
});
