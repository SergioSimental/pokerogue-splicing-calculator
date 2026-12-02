import { abilityChoices, type AbilityChoice } from "./abilities.js";
import { h } from "./dom.js";
import type { Pokemon } from "./types.js";

export interface AbilityPick {
  /** Rebuilds the options when the secondary Pokémon changed, then applies a pending pick from the Best partner list. */
  sync(secondary: Pokemon): void;
  /** Asks for this ability to be selected the next time `sync` runs (a partner was chosen while an ability was asked for). */
  request(name: string | undefined): void;
  /** The abilities the current secondary Pokémon offers, in the order of the select's options. */
  list(): readonly AbilityChoice[];
}

/** The "Ability of the fused Pokémon" select: its options follow the secondary Pokémon. */
export function createAbilityPick(select: HTMLSelectElement, secondaryIndex: () => number): AbilityPick {
  let listFor = -1;
  let list: AbilityChoice[] = [];
  /** Set when a partner is chosen from the Best partner list while an ability is asked for: the Ability box then shows that one. */
  let onPick: string | undefined;

  return {
    sync(secondary) {
      if (listFor !== secondaryIndex()) {
        listFor = secondaryIndex();
        list = abilityChoices(secondary);
        select.replaceChildren(
          ...list.map((choice, i) => {
            const option = h("option", undefined, choice.label);
            option.value = String(i);
            return option;
          }),
        );
        select.selectedIndex = 0; // explicit, so the reset is the same in every browser and in jsdom
        select.disabled = list.length === 0;
      }
      if (onPick !== undefined) {
        const index = list.findIndex(choice => choice.name === onPick);
        if (index >= 0) select.selectedIndex = index;
        onPick = undefined;
      }
    },
    request(name) {
      onPick = name;
    },
    list: () => list,
  };
}
