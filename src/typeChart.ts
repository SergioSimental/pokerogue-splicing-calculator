import type { PokemonType } from "./types.js";

/**
 * The type chart as PokeRogue has it (getTypeDamageMultiplier in the game's src/data/type.ts, version 1.12.3.3):
 * for each attacking type, the defending types it hits for double damage, for half damage and for none.
 * Every other pairing is neutral. It is the standard chart from Generation 6 on.
 */
const ATTACKS: Record<PokemonType, { strong: PokemonType[]; weak: PokemonType[]; none: PokemonType[] }> = {
  Normal: { strong: [], weak: ["Rock", "Steel"], none: ["Ghost"] },
  Fire: { strong: ["Grass", "Ice", "Bug", "Steel"], weak: ["Fire", "Water", "Rock", "Dragon"], none: [] },
  Water: { strong: ["Fire", "Ground", "Rock"], weak: ["Water", "Grass", "Dragon"], none: [] },
  Electric: { strong: ["Water", "Flying"], weak: ["Electric", "Grass", "Dragon"], none: ["Ground"] },
  Grass: { strong: ["Water", "Ground", "Rock"], weak: ["Fire", "Grass", "Poison", "Flying", "Bug", "Dragon", "Steel"], none: [] },
  Ice: { strong: ["Grass", "Ground", "Flying", "Dragon"], weak: ["Fire", "Water", "Ice", "Steel"], none: [] },
  Fighting: { strong: ["Normal", "Ice", "Rock", "Dark", "Steel"], weak: ["Poison", "Flying", "Psychic", "Bug", "Fairy"], none: ["Ghost"] },
  Poison: { strong: ["Grass", "Fairy"], weak: ["Poison", "Ground", "Rock", "Ghost"], none: ["Steel"] },
  Ground: { strong: ["Fire", "Electric", "Poison", "Rock", "Steel"], weak: ["Grass", "Bug"], none: ["Flying"] },
  Flying: { strong: ["Grass", "Fighting", "Bug"], weak: ["Electric", "Rock", "Steel"], none: [] },
  Psychic: { strong: ["Fighting", "Poison"], weak: ["Psychic", "Steel"], none: ["Dark"] },
  Bug: { strong: ["Grass", "Psychic", "Dark"], weak: ["Fire", "Fighting", "Poison", "Flying", "Ghost", "Steel", "Fairy"], none: [] },
  Rock: { strong: ["Fire", "Ice", "Flying", "Bug"], weak: ["Fighting", "Ground", "Steel"], none: [] },
  Ghost: { strong: ["Psychic", "Ghost"], weak: ["Dark"], none: ["Normal"] },
  Dragon: { strong: ["Dragon"], weak: ["Steel"], none: ["Fairy"] },
  Dark: { strong: ["Psychic", "Ghost"], weak: ["Fighting", "Dark", "Fairy"], none: [] },
  Steel: { strong: ["Ice", "Rock", "Fairy"], weak: ["Fire", "Water", "Electric", "Steel"], none: [] },
  Fairy: { strong: ["Fighting", "Dragon", "Dark"], weak: ["Fire", "Poison", "Steel"], none: [] },
};

export const ALL_TYPES = Object.keys(ATTACKS) as PokemonType[];

/** How hard an attack of one type hits a single defending type: 0, 0.5, 1 or 2. */
export function typeMultiplier(attack: PokemonType, defence: PokemonType): number {
  const a = ATTACKS[attack];
  if (a.none.includes(defence)) return 0;
  if (a.strong.includes(defence)) return 2;
  if (a.weak.includes(defence)) return 0.5;
  return 1;
}

/** One line of the defensive chart: every attacking type that hits for this multiplier. */
export interface MatchupGroup {
  multiplier: number;
  types: PokemonType[];
}

/** Every multiplier a type pair can give, in the order the card lists them: weak to, resistant to, immune to, normal. */
const SHOWN = [4, 2, 0.5, 0.25, 0, 1];

/**
 * What each attacking type does to a Pokémon with these types (one or two): the multipliers of both types multiply,
 * so a pair can take 4x, 2x, 1x, 0.5x, 0.25x or nothing. Only the groups that have a type in them are returned,
 * in the order 4, 2, 0.5, 0.25, 0, 1.
 * This is the type chart only. Abilities such as Levitate or Thick Fat are not counted.
 */
export function defensiveMatchups(types: readonly PokemonType[]): MatchupGroup[] {
  const groups = new Map<number, PokemonType[]>(SHOWN.map((m) => [m, []]));
  for (const attack of ALL_TYPES) {
    const m = types.reduce((x, d) => x * typeMultiplier(attack, d), 1);
    groups.get(m)?.push(attack);
  }
  return SHOWN.map((multiplier) => ({ multiplier, types: groups.get(multiplier) ?? [] })).filter((g) => g.types.length > 0);
}
