/**
 * Works out which moves each species or form can learn, from its block in PokeRogue's species files.
 * It follows the game's own lookups (getLevelMoves, getTms and getFormKey in src/data/species-data-registry.ts):
 *  - level moves are the species' list plus the form's own list;
 *  - TMs are the species' list plus the form's own list plus everything its earlier evolutions can use;
 *  - egg moves belong to the starter at the bottom of the evolution line (getUnlockedEggMoves in src/field/pokemon.ts).
 * Kept in its own file (no side effects) so tests can import it without running the update script.
 */
import { resolveFormKey } from "./form-names.mjs";

// Upstream names two special "levels" (src/constants.ts).
const SPECIAL_LEVELS = { EVOLVE_MOVE: 0, RELEARN_MOVE: -1 };

const stripComments = text => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

/** The text between the bracket that opens at `start` and the one that closes it. */
function inside(text, start, id) {
  const open = text[start];
  const close = open === "[" ? "]" : "}";
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return text.slice(start + 1, i);
  }
  throw new Error(`${id}: a list of moves never ends. Did the upstream format change?`);
}

/** The contents of one field, or null when the species does not have it. */
function fieldBody(segment, key, bracket, id) {
  const found = [...segment.matchAll(new RegExp(`\\b${key}:\\s*(?=\\${bracket})`, "g"))];
  if (found.length > 1) throw new Error(`${id}: expected one ${key}, found ${found.length}. Did the upstream format change?`);
  return found[0] ? inside(segment, found[0].index + found[0][0].length, id) : null;
}

function readLevelMoves(body, id) {
  const moves = [...body.matchAll(/\[\s*(-?\w+),\s*MoveId\.(\w+),?\s*\]/g)].map(([, raw, move]) => {
    const level = SPECIAL_LEVELS[raw] ?? Number(raw);
    if (!Number.isInteger(level) || level < -1) throw new Error(`${id}: unknown level "${raw}" for ${move}`);
    return [level, move];
  });
  // Every move in the list must have been understood, or some would go missing without a word.
  if (moves.length !== (body.match(/MoveId\./g) ?? []).length) throw new Error(`${id}: could not read every level move. Did the upstream format change?`);
  return moves;
}

const readTms = body => [...body.matchAll(/MoveId\.(\w+)/g)].map(m => m[1]);

/** Reads `{ "": [...], partner: [...], [SpeciesFormKey.MEGA]: [...] }` into a Map from form key to list. */
function readByForm(body, read, id) {
  const lists = new Map();
  if (body === null) return lists;
  let rest = body;
  while (rest.trim() !== "") {
    const key = /^[\s,]*(?:\[([\w.]+)\]|("[^"]*")|(\w+)):\s*(?=\[)/.exec(rest);
    if (!key) {
      if (/^[\s,]*$/.test(rest)) break;
      throw new Error(`${id}: could not read the moves of a form. Did the upstream format change?`);
    }
    const formKey = key[3] ?? resolveFormKey(key[1] ?? key[2]);
    if (formKey === null) throw new Error(`${id}: unknown form key ${key[1]}`);
    const list = inside(rest, key[0].length, id);
    lists.set(formKey, read(list, id));
    rest = rest.slice(key[0].length + list.length + 2);
  }
  return lists;
}

/** One species' move lists and what it evolves into, straight from its block. */
export function readMoveLists(rawSegment, id) {
  const segment = stripComments(rawSegment);
  const level = fieldBody(segment, "levelMoves", "[", id);
  const tms = fieldBody(segment, "tms", "[", id);
  if (level === null || tms === null) throw new Error(`${id}: no levelMoves or tms list found. Did the upstream format change?`);
  const evolutions = fieldBody(segment, "evolutions", "[", id) ?? "";
  // A Mega form listed as an evolution is not a new species, so the game does not count it as one either.
  const evolvesInto = [...evolutions.matchAll(/new Species(?:Form)?Evolution\(\{/g)].flatMap(m => {
    const block = inside(evolutions, m.index + m[0].length - 1, id);
    const target = /\bspeciesId:\s*SpeciesId\.(\w+)/.exec(block);
    if (!target) throw new Error(`${id}: an evolution without a species. Did the upstream format change?`);
    return /\bevoFormKey:\s*SpeciesFormKey\.MEGA/.test(block) ? [] : [target[1]];
  });
  return {
    level: readLevelMoves(level, id),
    tms: readTms(tms),
    formLevel: readByForm(fieldBody(segment, "formLevelMoves", "{", id), readLevelMoves, id),
    formTms: readByForm(fieldBody(segment, "formTms", "{", id), readTms, id),
    formKeys: [...segment.matchAll(/\bformKey:\s*([^,\n]+)/g)]
      .slice(0, (segment.match(/new PokemonForm\(/g) ?? []).length)
      .map(m => resolveFormKey(m[1])),
    evolvesInto,
  };
}

/** Reads src/data/balance/moves/egg-moves.ts into a Map from starter to its four egg moves (the last one is the rare one). */
export function readEggMoves(rawText) {
  const text = stripComments(rawText);
  const found = [...text.matchAll(/\[SpeciesId\.(\w+)\]:\s*\[([^\]]*)\]/g)].map(([, id, list]) => [id, readTms(list)]);
  if (found.length === 0 || found.length !== (text.match(/\[SpeciesId\./g) ?? []).length) throw new Error("Could not read every starter's egg moves. Did the upstream format change?");
  for (const [id, moves] of found) if (moves.length !== 4) throw new Error(`${id}: expected 4 egg moves, found ${moves.length}`);
  return new Map(found);
}

/**
 * Looks up what a species or form can learn, given every species' lists (a Map from species ID to readMoveLists) and
 * every starter's egg moves. `egg.from` is the starter they belong to, and `egg` is undefined when there is none.
 * `formKey` is undefined for the plain species, which uses its first form's lists like the game does.
 */
export function createLearnsets(lists, eggMoves = new Map()) {
  const evolvesFrom = new Map();
  for (const [id, { evolvesInto }] of lists) for (const target of evolvesInto) evolvesFrom.set(target, id);

  const get = id => {
    const found = lists.get(id);
    if (!found) throw new Error(`${id}: no move lists`);
    return found;
  };
  const formKeyOf = (id, form) => {
    const { formKeys } = get(id);
    if (formKeys.length === 0) return "";
    return form !== undefined && formKeys.includes(form) ? form : formKeys[0];
  };
  const tmsOf = (id, form, seen = new Set()) => {
    if (seen.has(id)) throw new Error(`${id}: evolves from itself`);
    seen.add(id);
    const own = get(id);
    const key = formKeyOf(id, form);
    const before = evolvesFrom.get(id);
    return [...new Set([
      ...own.tms, ...(own.formTms.get(key) ?? []),
      ...(before ? tmsOf(before, form ? key : undefined, seen) : []),
    ])];
  };
  const eggOf = id => {
    let from = id;
    while (from !== undefined && !eggMoves.has(from)) from = evolvesFrom.get(from);
    return from === undefined ? undefined : { from, moves: eggMoves.get(from) };
  };
  return (id, form) => {
    const own = get(id);
    const level = [...own.level, ...(own.formLevel.get(formKeyOf(id, form)) ?? [])];
    return { level: level.sort((a, b) => a[0] - b[0]), tms: tmsOf(id, form), egg: eggOf(id) };
  };
}
