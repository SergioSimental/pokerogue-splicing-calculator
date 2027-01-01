/**
 * Which moves a fused Pokémon can learn, following PokeRogue (getLevelMoves in src/field/learnsets.ts and
 * Pokemon.getCompatibleTms): it has both Pokémon's level moves, at its own level, and can use both Pokémon's TMs.
 * Egg moves come from the primary alone.
 */

/** Level numbers with a special meaning in the data. */
const EVOLVE = 0;
const RELEARN = -1;

export interface Learnset {
  /** [level, number in `MoveData.moves`]. Level 0 is learned on evolving, -1 from a move relearner. */
  level: [level: number, move: number][];
  tms: number[];
  /** The four egg moves of the starter this Pokémon evolves from (or is); the last one is the rare one. */
  egg?: { from: string; moves: number[] };
}

/** data/moves.json. An entry that learns the same as an earlier one gives that one's name instead of a list. */
export interface MoveData {
  moves: string[];
  learnsets: Record<string, Learnset | string>;
}

/** Which of the two Pokémon a move comes from. */
export type MoveSource = "both" | "primary" | "secondary";

export interface LevelMove { level: number; move: string; from: MoveSource }
export interface SpecialMove { move: string; how: "evolve" | "relearn"; from: MoveSource }

export interface FusedMoves {
  /** Moves learned by level, lowest level first. A move the two learn at different levels is listed at each. */
  level: LevelMove[];
  /** Moves with no level: learned on evolving, or from a move relearner (a Memory Mushroom), which teaches both kinds at any level. */
  special: SpecialMove[];
  /** TM moves in alphabetical order, by which Pokémon can use them. */
  tms: Record<MoveSource, string[]>;
  /**
   * The primary's egg moves, and the starter they belong to. The secondary's are never offered: the game looks them up
   * for the primary only (getUnlockedEggMoves), and only if it was in the party at the start of the run.
   */
  egg: { from: string; moves: string[] } | undefined;
}

function learnsetOf(data: MoveData, name: string): Learnset | undefined {
  const entry = data.learnsets[name];
  if (typeof entry !== "string") return entry;
  const shared = data.learnsets[entry];
  return typeof shared === "string" ? undefined : shared;
}

/** The moves of a fusion of these two entries, or undefined when the data does not have one of them. */
export function fusedMoves(data: MoveData, primary: string, secondary: string): FusedMoves | undefined {
  const a = learnsetOf(data, primary);
  const b = learnsetOf(data, secondary);
  if (!a || !b) return undefined;
  const nameOf = (move: number) => data.moves[move] ?? "?";

  // The same move at the same level from both Pokémon is one line.
  const lines = new Map<string, { level: number; move: string; from: MoveSource }>();
  for (const [from, list] of [["primary", a.level], ["secondary", b.level]] as const) {
    for (const [level, move] of list) {
      const key = `${level} ${move}`;
      const line = lines.get(key);
      if (!line) lines.set(key, { level, move: nameOf(move), from });
      else if (line.from !== from) line.from = "both";
    }
  }
  const all = [...lines.values()];
  const byName = (x: { move: string }, y: { move: string }) => x.move.localeCompare(y.move);

  const tms: FusedMoves["tms"] = { both: [], primary: [], secondary: [] };
  const [tmsA, tmsB] = [new Set(a.tms), new Set(b.tms)];
  for (const move of new Set([...a.tms, ...b.tms])) {
    tms[tmsA.has(move) ? (tmsB.has(move) ? "both" : "primary") : "secondary"].push(nameOf(move));
  }
  for (const list of Object.values(tms)) list.sort((x, y) => x.localeCompare(y));

  return {
    level: all.filter(line => line.level > 0).sort((x, y) => x.level - y.level || byName(x, y)),
    special: all.filter(line => line.level === EVOLVE || line.level === RELEARN)
      .map(({ level, move, from }): SpecialMove => ({ move, how: level === EVOLVE ? "evolve" : "relearn", from })).sort(byName),
    tms,
    egg: a.egg && { from: a.egg.from, moves: a.egg.moves.map(nameOf) },
  };
}
