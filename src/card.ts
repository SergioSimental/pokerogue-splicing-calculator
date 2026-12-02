import { abilityStatNote } from "./abilityStats.js";
import type { AbilityChoice } from "./abilities.js";
import { COLORS, fmt, h, marker } from "./dom.js";
import type { fuse } from "./fuse.js";
import { fusedItemLines, type mergeHeldItems, type HeldItems } from "./heldItems.js";
import { STAT_NAMES, type Pokemon } from "./types.js";

/** The widest stat the bars are drawn for. */
const MAX_STAT = 255;

// A stat raised past the bar's scale (Old Gateau, Sweet Shuckle Juice) just fills the bar.
const pct = (v: number) => `${Math.min(100, (v / MAX_STAT) * 100)}%`;

/** Everything the fused Pokémon's card shows, already worked out. */
export interface CardData {
  fusedName: string;
  primary: Pokemon;
  secondary: Pokemon;
  /** The two Pokémon fused (base stats and types, with any juices or Old Gateau applied). */
  fused: ReturnType<typeof fuse>;
  level: number;
  /** The permanent stat at this level, and the value in battle on top of it, for each stat. */
  atLevel: number[];
  inBattle: number[];
  /** The ability the fused Pokémon has, and every ability and passive that is active (the passive only once unlocked). */
  ability: AbilityChoice | undefined;
  activeNames: string[];
  /** Whether the passive line is shown. */
  passiveShown: boolean;
  primaryHeld: HeldItems;
  secondaryHeld: HeldItems;
  /** Both Pokémon's items combined, as the game does on fusion. */
  held: ReturnType<typeof mergeHeldItems>;
  ivs: number[];
}

/** Draws the fused Pokémon's card into `target`. */
export function renderCard(target: HTMLElement, data: CardData): void {
  const { fusedName, primary, secondary, level, atLevel, inBattle, activeNames, passiveShown, primaryHeld, secondaryHeld, held, ivs } = data;
  const f = data.fused;
  const chosenAbility = data.ability;
  const boosted = inBattle.some((v, i) => v !== atLevel[i]);

  const rows = STAT_NAMES.map((name, i) => {
    const p = primary.stats[i] ?? 0, s = secondary.stats[i] ?? 0, v = f.stats[i] ?? 0;
    const fill = h("div", "fill");
    fill.style.setProperty("--pos", pct(v));
    const track = h("div", "track");
    track.append(fill, marker("tick p", `${primary.name}: ${p}`, pct(p)), marker("tick s", `${secondary.name}: ${s}`, pct(s)));
    const row = h("div", "stat");
    const value = h("span", "lvl", fmt(atLevel[i] ?? 0));
    if (inBattle[i] !== atLevel[i]) {
      const battle = h("span", "battle", `\u2192 ${fmt(inBattle[i] ?? 0)}`);
      battle.title = "Value in battle with Eviolite, a species item or an ability like Huge Power";
      value.append(battle);
    }
    row.append(h("span", undefined, name), track, value);
    return row;
  });

  const types = h("div", "types");
  for (const t of f.types) {
    const chip = h("span", "type", t);
    chip.style.background = COLORS[t];
    types.append(chip);
  }
  const abilityLine = h("div", "ability");
  abilityLine.append(h("b", undefined, "Ability: "), chosenAbility?.label ?? "None");
  const passiveLine = h("div", "passive");
  passiveLine.append(h("b", undefined, "Passive: "), primary.passive);
  // Abilities that change a stat on their own say so (and a passive that repeats the ability does not count twice).
  const noted: [HTMLElement, string | undefined][] = [
    [abilityLine, chosenAbility?.name],
    [passiveLine, primary.passive === chosenAbility?.name ? undefined : primary.passive],
  ];
  for (const [line, name] of noted) {
    const note = name !== undefined && activeNames.includes(name) ? abilityStatNote(name) : undefined;
    if (note) line.append(h("span", "ability-note", ` (${note})`));
  }
  const abilities = h("div", "abilities");
  abilities.append(abilityLine, ...(passiveShown ? [passiveLine] : []));
  // What the fused Pokémon holds once both Pokémon's items are combined.
  const heldLines = fusedItemLines(primaryHeld, secondaryHeld, held, ivs);
  const holding = h("div", "holding");
  holding.append(h("b", undefined, "Holds after fusing: "), heldLines.join("; "));
  const labels = h("div", "stat labels");
  labels.append(h("span"), h("span"), h("span", "lvl", `Lv ${fmt(level)}`));
  const legend = h("div", "legend");
  legend.append("Markers show the ", h("b", undefined, "primary"), " and ", h("b", undefined, "secondary"), " values.");
  if (boosted) legend.append(" An arrow shows the in-battle value with Eviolite, a species item or an ability like Huge Power.");
  const totalAtLevel = atLevel.reduce((x, y) => x + y, 0);
  const totalInBattle = inBattle.reduce((x, y) => x + y, 0);
  const total = `Total at Lv ${fmt(level)}: ${fmt(totalAtLevel)}${boosted ? ` (${fmt(totalInBattle)} in battle)` : ""}`;

  // Everything below is set with textContent, so Pokémon names are never parsed as HTML.
  target.replaceChildren(
    h("h2", undefined, fusedName),
    h("div", "parents", `${primary.name} + ${secondary.name}`),
    types,
    abilities,
    ...(heldLines.length > 0 ? [holding] : []),
    labels,
    ...rows,
    h("div", "total", total),
    legend,
  );
}
