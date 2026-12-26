// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { renderCard, type CardData } from "../src/card.js";
import { COLORS } from "../src/dom.js";
import { fuse } from "../src/fuse.js";
import { mergeHeldItems } from "../src/heldItems.js";
import { emptyItems } from "../src/share.js";
import type { Pokemon } from "../src/types.js";

const mon = (name: string, stats: number[], types: string[], passive = "Passive"): Pokemon => ({
  name, stats: stats as Pokemon["stats"], types: types as Pokemon["types"], passive, abilities: { regular: ["Limber"], hidden: null },
  fusionName: name, canEvolve: false, isMax: false, isMega: false, isSpecial: false,
});
const azumarill = mon("Azumarill", [100, 50, 80, 60, 80, 50], ["Water", "Fairy"], "Huge Power");
const snorlax = mon("Snorlax", [160, 110, 65, 65, 110, 30], ["Normal"], "Hustle");

const ivs = [31, 31, 31, 31, 31, 31];

/** Card data with everything worked out the plain way: the permanent stat equals the base stat, and nothing is boosted. */
const data = (over: Partial<CardData> = {}): CardData => {
  const fused = fuse(azumarill, snorlax);
  const held = mergeHeldItems(emptyItems(), emptyItems(), ivs);
  return {
    fusedName: "Snorlarill", primary: azumarill, secondary: snorlax, fused, level: 50,
    atLevel: [...fused.stats], inBattle: [...fused.stats],
    ability: { name: "Limber", hidden: false, label: "Limber" }, activeNames: ["Limber"], passiveShown: false,
    primaryHeld: emptyItems(), secondaryHeld: emptyItems(), held, ivs, ...over,
  };
};

let target: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = `<section id="result"></section>`;
  target = document.getElementById("result") as HTMLElement;
});
const text = (selector: string) => target.querySelector(selector)?.textContent;

describe("renderCard", () => {
  it("shows the name, the two parents and the fused types in their colours", () => {
    renderCard(target, data());
    expect(text("h2")).toBe("Snorlarill");
    expect(text(".parents")).toBe("Azumarill + Snorlax");
    const chips = [...target.querySelectorAll<HTMLElement>(".types .type")];
    expect(chips.map(c => c.textContent)).toEqual(["Water", "Normal"]);
    expect(chips.map(c => c.style.background)).toEqual(chips.map(c => {
      const probe = document.createElement("span");
      probe.style.background = COLORS[c.textContent as keyof typeof COLORS];
      return probe.style.background;
    }));
    expect(chips[0]?.style.background).not.toBe(chips[1]?.style.background);
  });

  it("draws one row per stat: the name, then the bar, then the value", () => {
    renderCard(target, data());
    const rows = [...target.querySelectorAll(".stat:not(.labels)")];
    expect(rows).toHaveLength(6);
    const first = rows[0] as HTMLElement;
    expect([...first.children].map(c => c.className || c.tagName.toLowerCase())).toEqual(["span", "track", "lvl"]);
    expect(first.children[0]?.textContent).toBe("HP");
    expect(first.children[2]?.textContent).toBe("130"); // (100 + 160) / 2
  });

  it("puts the primary and secondary markers and the fill at the right places on a 255 scale", () => {
    renderCard(target, data());
    const track = target.querySelector(".stat .track") as HTMLElement; // HP: primary 100, secondary 160, fused 130
    const pos = (selector: string) => (track.querySelector(selector) as HTMLElement).style.getPropertyValue("--pos");
    expect(pos(".tick.p")).toBe(`${(100 / 255) * 100}%`);
    expect(pos(".tick.s")).toBe(`${(160 / 255) * 100}%`);
    expect(pos(".fill")).toBe(`${(130 / 255) * 100}%`);
    expect((track.querySelector(".tick.p") as HTMLElement).title).toBe("Azumarill: 100");
    expect((track.querySelector(".tick.s") as HTMLElement).title).toBe("Snorlax: 160");
  });

  it("stops the bar at the end of the scale for a stat above 255", () => {
    const fused = fuse(azumarill, snorlax);
    renderCard(target, data({ fused: { ...fused, stats: [400, 1, 1, 1, 1, 1] as typeof fused.stats } }));
    const fill = target.querySelector(".stat .fill") as HTMLElement;
    expect(fill.style.getPropertyValue("--pos")).toBe("100%");
  });

  it("shows an arrow with the in-battle value only for stats that change, and says what the arrow means", () => {
    const fused = fuse(azumarill, snorlax);
    const inBattle = [...fused.stats];
    inBattle[1] = 2000;
    renderCard(target, data({ inBattle }));
    const arrows = [...target.querySelectorAll<HTMLElement>(".battle")];
    expect(arrows).toHaveLength(1);
    expect(arrows[0]?.textContent).toBe("→ 2,000");
    expect(arrows[0]?.title).toContain("Eviolite");
    expect(text(".legend")).toContain("An arrow shows the in-battle value");
    expect(text(".total")).toBe(`Total at Lv 50: ${fused.stats.reduce((a, b) => a + b, 0)} (${inBattle.reduce((a, b) => a + b, 0).toLocaleString("en-US")} in battle)`);
  });

  it("has no arrow, no legend sentence and no in-battle total when nothing changes", () => {
    renderCard(target, data());
    expect(target.querySelector(".battle")).toBeNull();
    expect(text(".legend")).not.toContain("arrow");
    expect(text(".total")).not.toContain("in battle");
  });

  it("shows the level and formats large numbers with separators", () => {
    const fused = fuse(azumarill, snorlax);
    renderCard(target, data({ level: 100, atLevel: [12345, 1, 1, 1, 1, 1], inBattle: [12345, 1, 1, 1, 1, 1], fused }));
    expect(text(".labels .lvl")).toBe("Lv 100");
    expect(text(".stat:not(.labels) .lvl")).toBe("12,345");
  });

  it("shows the ability's label, and the passive only when it is shown", () => {
    renderCard(target, data({ ability: { name: "Gluttony", hidden: true, label: "Gluttony (Hidden)" }, activeNames: [] }));
    expect(text(".ability")).toBe("Ability: Gluttony (Hidden)");
    expect(target.querySelector(".passive")).toBeNull();
    renderCard(target, data({ passiveShown: true }));
    expect(text(".passive")).toBe("Passive: Huge Power");
    renderCard(target, data({ ability: undefined, activeNames: [] }));
    expect(text(".ability")).toBe("Ability: None");
  });

  it("notes a stat-changing ability only while it is active, and not twice when the passive repeats the ability", () => {
    // Huge Power is the passive here and it is active.
    renderCard(target, data({ passiveShown: true, activeNames: ["Limber", "Huge Power"] }));
    expect(text(".passive .ability-note")).toBe(" (Atk ×2 in battle)");
    expect(target.querySelector(".ability .ability-note")).toBeNull();
    // The same ability named in the list but not active (the passive is locked): no note.
    renderCard(target, data({ passiveShown: true, activeNames: ["Limber"] }));
    expect(target.querySelector(".ability-note")).toBeNull();
    // The ability and the passive are the same: the note is on the ability only.
    const same = mon("Azumarill", [100, 50, 80, 60, 80, 50], ["Water"], "Huge Power");
    renderCard(target, data({
      primary: same, passiveShown: true, activeNames: ["Huge Power"],
      ability: { name: "Huge Power", hidden: false, label: "Huge Power" },
    }));
    expect(target.querySelectorAll(".ability-note")).toHaveLength(1);
    expect(target.querySelector(".ability .ability-note")).not.toBeNull();
  });

  it("lists what the fused Pokémon holds, only when it holds something", () => {
    renderCard(target, data());
    expect(target.querySelector(".holding")).toBeNull();
    const primaryHeld = { ...emptyItems(), soulDew: 2, machoBrace: 3 };
    const held = mergeHeldItems(primaryHeld, emptyItems(), ivs);
    renderCard(target, data({ primaryHeld, held }));
    expect(text(".holding")).toMatch(/^Holds after fusing: /);
    expect(text(".holding")).toContain("; ");
    expect(text(".holding")).toContain("Soul Dew 2;");
    expect(text(".holding")).not.toContain("from the secondary");
  });

  it("says when an item comes from the secondary Pokémon", () => {
    const secondaryHeld = { ...emptyItems(), soulDew: 2 };
    const held = mergeHeldItems(emptyItems(), secondaryHeld, ivs);
    renderCard(target, data({ secondaryHeld, held }));
    expect(text(".holding")).toContain("Soul Dew 2 (from the secondary)");
  });

  it("never parses a name as HTML", () => {
    renderCard(target, data({ fusedName: `<img src=x onerror="alert(1)">` }));
    expect(target.querySelector("img")).toBeNull();
    expect(text("h2")).toBe(`<img src=x onerror="alert(1)">`);
  });

  it("replaces what was there before", () => {
    renderCard(target, data());
    renderCard(target, data());
    expect(target.querySelectorAll("h2")).toHaveLength(1);
  });
});

describe("renderCard: defensive matchups", () => {
  const rowsOf = (target: HTMLElement) =>
    [...target.querySelectorAll(".matchup")].map((l) => [l.querySelector("b")?.textContent, [...l.querySelectorAll(".type")].map((c) => c.textContent)]);

  it("lists what hits the fused type pair in one row per multiplier, worst first", () => {
    const target = document.createElement("div");
    // Azumarill + Snorlax is Water/Normal.
    renderCard(target, data());
    expect(rowsOf(target)).toEqual([
      ["Weak to (2\u00d7):", ["Electric", "Grass", "Fighting"]],
      ["Resistant to (\u00bd\u00d7):", ["Fire", "Water", "Ice", "Steel"]],
      ["Immune to (0\u00d7):", ["Ghost"]],
      ["Damaged normally by (1\u00d7):", ["Normal", "Poison", "Ground", "Flying", "Psychic", "Bug", "Rock", "Dragon", "Dark", "Fairy"]],
    ]);
  });

  it("gives 4\u00d7 and \u00bc\u00d7 their own rows and leaves out a multiplier nothing has", () => {
    const target = document.createElement("div");
    const charizard = mon("Charizard", [78, 84, 78, 109, 85, 100], ["Fire", "Flying"]);
    // Fire/Flying: Rock 4x, Bug and Grass a quarter, Ground no damage.
    renderCard(target, data({ fused: fuse(charizard, charizard) }));
    const rows = rowsOf(target);
    expect(rows[0]).toEqual(["Weak to (4\u00d7):", ["Rock"]]);
    expect(rows.find((r) => r[0] === "Resistant to (\u00bc\u00d7):")?.[1]).toEqual(["Grass", "Bug"]);
    expect(rows.find((r) => r[0] === "Immune to (0\u00d7):")?.[1]).toEqual(["Ground"]);

    // Fire/Rock has no immunity, so that row is not drawn.
    const rock = mon("Onix", [35, 45, 160, 30, 45, 70], ["Rock"]);
    renderCard(target, data({ fused: fuse(mon("Charmeleon", [58, 64, 58, 80, 65, 80], ["Fire"]), rock) }));
    expect(rowsOf(target).map((r) => r[0])).not.toContain("Immune to (0\u00d7):");
  });

  it("puts the ability and passive between the types and the matchups", () => {
    const target = document.createElement("div");
    renderCard(target, data({ passiveShown: true }));
    const order = [...target.children].map((e) => e.className).filter((c) => ["types", "abilities", "matchups"].includes(c));
    expect(order).toEqual(["types", "abilities", "matchups"]);
    expect(target.querySelector(".abilities .passive")).not.toBeNull();
  });
});

describe("renderCard: abilities that resist or ignore attacks", () => {
  const withAbility = (name: string, over: Partial<CardData> = {}) => {
    renderCard(target, data({ ability: { name, hidden: false, label: name }, activeNames: [name], ...over }));
  };

  it("says next to the ability what it is immune to, and leaves the matchup rows on the type chart alone", () => {
    withAbility("Limber");
    const rows = [...target.querySelectorAll(".matchup")].map((r) => r.textContent);
    expect(target.querySelector(".ability-note")).toBeNull();
    withAbility("Levitate");
    expect(text(".ability")).toBe("Ability: Levitate (immune to Ground)");
    expect([...target.querySelectorAll(".matchup")].map((r) => r.textContent)).toEqual(rows);
  });

  it("notes the passive only once it is active", () => {
    const primary = { ...azumarill, passive: "Thick Fat" };
    withAbility("Limber", { primary, passiveShown: true });
    expect(text(".passive")).toBe("Passive: Thick Fat");
    withAbility("Limber", { primary, passiveShown: true, activeNames: ["Limber", "Thick Fat"] });
    expect(text(".passive")).toBe("Passive: Thick Fat (\u00bd\u00d7 damage from Fire and Ice)");
  });

  it("joins the two notes of an ability that also changes a stat", () => {
    withAbility("Wonder Guard");
    expect(text(".ability")).toBe("Ability: Wonder Guard (only super-effective attacks hit; max HP is 1)");
  });
});
