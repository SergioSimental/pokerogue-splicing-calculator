import { abilityChoices } from "./abilities.js";
import { h } from "./dom.js";
/** The "Ability of the fused Pokémon" select: its options follow the secondary Pokémon. */
export function createAbilityPick(select, secondaryIndex) {
    let listFor = -1;
    let list = [];
    /** Set when a partner is chosen from the Best partner list while an ability is asked for: the Ability box then shows that one. */
    let onPick;
    return {
        sync(secondary) {
            if (listFor !== secondaryIndex()) {
                listFor = secondaryIndex();
                list = abilityChoices(secondary);
                select.replaceChildren(...list.map((choice, i) => {
                    const option = h("option", undefined, choice.label);
                    option.value = String(i);
                    return option;
                }));
                select.selectedIndex = 0; // explicit, so the reset is the same in every browser and in jsdom
                select.disabled = list.length === 0;
            }
            if (onPick !== undefined) {
                const index = list.findIndex(choice => choice.name === onPick);
                if (index >= 0)
                    select.selectedIndex = index;
                onPick = undefined;
            }
        },
        request(name) {
            onPick = name;
        },
        list: () => list,
    };
}
