import { describe, expect, it } from "vitest";
import { createLearnsets, readEggMoves, readMoveLists } from "../scripts/learnsets.mjs";

const block = (over: Partial<Record<"evolutions" | "level" | "tms" | "forms" | "extra", string>> = {}) => `
    ${over.forms ?? ""}
    evolutions: [${over.evolutions ?? ""}],
    levelMoves: [${over.level ?? "[1, MoveId.TACKLE]"}],
    ${over.extra ?? ""}
    tms: [${over.tms ?? ""}],
  };`;
const evolution = (id: string, extra = "") => `new SpeciesEvolution({ speciesId: SpeciesId.${id}, level: 16${extra} })`;
const form = (key: string) => `new PokemonForm({ formName: "x", formKey: ${key}, type1: PokemonType.FIRE })`;
const learnsets = (blocks: Record<string, string>) => createLearnsets(new Map(Object.entries(blocks).map(([id, text]) => [id, readMoveLists(text, id)])));

describe("readMoveLists", () => {
  it("reads levels, the two special levels and TMs, and skips comments", () => {
    const lists = readMoveLists(block({
      level: "\n [EVOLVE_MOVE, MoveId.EMBER],\n [RELEARN_MOVE, MoveId.ROAR], // [9, MoveId.OLD]\n [12, MoveId.BITE],\n",
      tms: "MoveId.TOXIC, /* MoveId.GONE, */ MoveId.REST",
    }), "X");
    expect(lists.level).toEqual([[0, "EMBER"], [-1, "ROAR"], [12, "BITE"]]);
    expect(lists.tms).toEqual(["TOXIC", "REST"]);
  });

  it("reads a form's own lists, whichever way its key is written", () => {
    const { formLevel, formTms } = readMoveLists(block({
      extra: `formLevelMoves: { "": [[50, MoveId.A]], partner: [[20, MoveId.B], [30, MoveId.C]], [SpeciesFormKey.GIGANTAMAX]: [], "cool-cosplay": [[1, MoveId.D]] },
        formTms: { heat: [MoveId.OVERHEAT], wash: [MoveId.HYDRO_PUMP] },`,
    }), "X");
    expect([...formLevel]).toEqual([["", [[50, "A"]]], ["partner", [[20, "B"], [30, "C"]]], ["gigantamax", []], ["cool-cosplay", [[1, "D"]]]]);
    expect([...formTms]).toEqual([["heat", ["OVERHEAT"]], ["wash", ["HYDRO_PUMP"]]]);
  });

  it("does not count a Mega form as an evolution", () => {
    const evolutions = `${evolution("B")}, new SpeciesFormEvolution({ speciesId: SpeciesId.C, evoFormKey: SpeciesFormKey.MEGA_X })`;
    expect(readMoveLists(block({ evolutions }), "A").evolvesInto).toEqual(["B"]);
  });

  it("stops with a clear error instead of losing moves when the format changes", () => {
    expect(() => readMoveLists("tms: [],", "X")).toThrow(/X: no levelMoves/);
    expect(() => readMoveLists(block({ level: "[SOME_LEVEL, MoveId.A]" }), "X")).toThrow(/unknown level "SOME_LEVEL"/);
    expect(() => readMoveLists(block({ level: "{ level: 3, move: MoveId.A }" }), "X")).toThrow(/could not read every level move/);
    expect(() => readMoveLists(block({ extra: "formTms: { [SpeciesFormKey.NEW_KIND]: [MoveId.A] }," }), "X")).toThrow(/unknown form key/);
  });
});

describe("createLearnsets", () => {
  it("adds every earlier evolution's TMs once, but not their level moves", () => {
    const get = learnsets({
      A: block({ evolutions: evolution("B"), level: "[1, MoveId.TACKLE]", tms: "MoveId.TOXIC, MoveId.REST" }),
      B: block({ evolutions: evolution("C"), tms: "MoveId.DIG" }),
      C: block({ level: "[5, MoveId.BITE], [1, MoveId.ROAR]", tms: "MoveId.FLY, MoveId.REST" }),
    });
    expect(get("C").tms.sort()).toEqual(["DIG", "FLY", "REST", "TOXIC"]);
    expect(get("C").level).toEqual([[1, "ROAR"], [5, "BITE"]]);
    expect(get("A").tms).toEqual(["TOXIC", "REST"]);
  });

  it("uses the asked-for form's lists, and the first form's for the plain species or an unknown form", () => {
    const get = learnsets({ A: block({
      forms: `forms: [${form('"plant"')}, ${form('"sandy"')}],`,
      extra: "formLevelMoves: { plant: [[2, MoveId.LEAF]], sandy: [[2, MoveId.SAND]] }, formTms: { plant: [MoveId.SEED], sandy: [MoveId.DIG] },",
    }) });
    expect(get("A")).toEqual({ level: [[1, "TACKLE"], [2, "LEAF"]], tms: ["SEED"] });
    expect(get("A", "sandy")).toEqual({ level: [[1, "TACKLE"], [2, "SAND"]], tms: ["DIG"] });
    expect(get("A", "nope")).toEqual(get("A"));
  });
});

describe("egg moves", () => {
  const file = `
    export const speciesEggMoves = {
      [SpeciesId.A]: [MoveId.ONE, MoveId.TWO, MoveId.THREE, MoveId.RARE],
      // [SpeciesId.OLD]: [MoveId.X],
      [SpeciesId.D]: [
        MoveId.DIG, MoveId.FLY, MoveId.CUT, MoveId.SURF,
      ],
    } as const satisfies Record<Exclude<StarterSpeciesId, SpeciesId.PIKACHU>, [MoveId, MoveId]>;`;

  it("reads each starter's four moves in order, so the rare one stays last", () => {
    expect([...readEggMoves(file)]).toEqual([["A", ["ONE", "TWO", "THREE", "RARE"]], ["D", ["DIG", "FLY", "CUT", "SURF"]]]);
  });

  it("stops with a clear error when the format changes", () => {
    expect(() => readEggMoves("export const moved = {};")).toThrow(/every starter's egg moves/);
    expect(() => readEggMoves("[SpeciesId.A]: eggMoves(1), [SpeciesId.B]: [MoveId.X]")).toThrow(/every starter's egg moves/);
    expect(() => readEggMoves("[SpeciesId.A]: [MoveId.ONE]")).toThrow(/A: expected 4 egg moves, found 1/);
  });

  it("gives every later evolution the egg moves of its starter", () => {
    const blocks = { A: block({ evolutions: evolution("B") }), B: block({ evolutions: evolution("C") }), C: block(), E: block() };
    const get = createLearnsets(new Map(Object.entries(blocks).map(([id, text]) => [id, readMoveLists(text, id)])), readEggMoves(file));
    expect(get("C").egg).toEqual({ from: "A", moves: ["ONE", "TWO", "THREE", "RARE"] });
    expect(get("A").egg).toEqual(get("C").egg);
    expect(get("E").egg).toBeUndefined();
  });
});
