/**
 * Which moves a fused Pokémon can learn, following PokeRogue (getLevelMoves in src/field/learnsets.ts and
 * Pokemon.getCompatibleTms): it has both Pokémon's level moves, at its own level, and can use both Pokémon's TMs.
 * Egg moves come from the primary alone.
 */
/** Level numbers with a special meaning in the data. */
const EVOLVE = 0;
const RELEARN = -1;
function learnsetOf(data, name) {
    const entry = data.learnsets[name];
    if (typeof entry !== "string")
        return entry;
    const shared = data.learnsets[entry];
    return typeof shared === "string" ? undefined : shared;
}
/** The moves of a fusion of these two entries, or undefined when the data does not have one of them. */
export function fusedMoves(data, primary, secondary) {
    const a = learnsetOf(data, primary);
    const b = learnsetOf(data, secondary);
    if (!a || !b)
        return undefined;
    const nameOf = (move) => data.moves[move] ?? "?";
    // The same move at the same level from both Pokémon is one line.
    const lines = new Map();
    for (const [from, list] of [["primary", a.level], ["secondary", b.level]]) {
        for (const [level, move] of list) {
            const key = `${level} ${move}`;
            const line = lines.get(key);
            if (!line)
                lines.set(key, { level, move: nameOf(move), from });
            else if (line.from !== from)
                line.from = "both";
        }
    }
    const all = [...lines.values()];
    const byName = (x, y) => x.move.localeCompare(y.move);
    const tms = { both: [], primary: [], secondary: [] };
    const [tmsA, tmsB] = [new Set(a.tms), new Set(b.tms)];
    for (const move of new Set([...a.tms, ...b.tms])) {
        tms[tmsA.has(move) ? (tmsB.has(move) ? "both" : "primary") : "secondary"].push(nameOf(move));
    }
    for (const list of Object.values(tms))
        list.sort((x, y) => x.localeCompare(y));
    return {
        level: all.filter(line => line.level > 0).sort((x, y) => x.level - y.level || byName(x, y)),
        special: all.filter(line => line.level === EVOLVE || line.level === RELEARN)
            .map(({ level, move, from }) => ({ move, how: level === EVOLVE ? "evolve" : "relearn", from })).sort(byName),
        tms,
        egg: a.egg && { from: a.egg.from, moves: a.egg.moves.map(nameOf) },
    };
}
