// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { createHeldPanel } from "../src/heldPanel.js";
import { emptyItems } from "../src/share.js";
import type { Pokemon } from "../src/types.js";

const mon = (name: string): Pokemon => ({
  name, stats: [50, 50, 50, 50, 50, 50], types: ["Normal"], passive: "Passive", abilities: { regular: ["Limber"], hidden: null },
  fusionName: name, canEvolve: false, isMax: false, isMega: false, isSpecial: false,
});
const ditto = mon("Ditto");
const pikachu = mon("Pikachu");
const snorlax = mon("Snorlax");

const checked = (id: string) => (document.getElementById(id) as HTMLInputElement).checked;
const withSpecies = (...species: string[]) => ({ ...emptyItems(), species });

beforeEach(() => {
  const html = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../index.html"), "utf8");
  const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
});

describe("tickSpecies", () => {
  it("shows the rows itself, so it works on a panel that was never synced", () => {
    const panel = createHeldPanel(() => 31, () => {});
    const unused = panel.tickSpecies(ditto, pikachu, withSpecies("metal-powder"), withSpecies("light-ball"));
    expect(unused).toEqual([]);
    expect(checked("item-metal-powder")).toBe(true);
    expect(checked("secondary-item-light-ball")).toBe(true);
  });

  it("reports an item the Pokémon cannot use, naming which Pokémon asked for it", () => {
    const panel = createHeldPanel(() => 31, () => {});
    const unused = panel.tickSpecies(ditto, snorlax, withSpecies("light-ball"), withSpecies("metal-powder"));
    expect(unused).toEqual(["light-ball for the primary Pokémon", "metal-powder for the secondary Pokémon"]);
    expect(checked("item-light-ball")).toBe(false);
    expect(checked("secondary-item-metal-powder")).toBe(false);
  });

  it("clears a tick that no longer applies when the Pokémon changed", () => {
    const panel = createHeldPanel(() => 31, () => {});
    panel.tickSpecies(ditto, snorlax, withSpecies("metal-powder"), undefined);
    expect(checked("item-metal-powder")).toBe(true);
    panel.tickSpecies(pikachu, snorlax, undefined, undefined);
    expect(checked("item-metal-powder")).toBe(false);
  });

  it("leaves the rows as they are when a Pokémon is not known yet", () => {
    const panel = createHeldPanel(() => 31, () => {});
    expect(panel.tickSpecies(undefined, undefined, withSpecies("metal-powder"), undefined)).toEqual(["metal-powder for the primary Pokémon"]);
  });
});
