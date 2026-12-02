import { clampCount, HELD_ITEM_LIMITS, SPECIES_ITEMS, speciesItemsOf } from "./heldItems.js";
import { el, h, restrictToDigits } from "./dom.js";
import { STAT_NAMES } from "./types.js";
function heldGroup(prefix) {
    const speciesBox = el(`${prefix}species-items`);
    // One checkbox per species-specific item, built once and shown only while this Pokémon can use it.
    const species = new Map();
    for (const item of SPECIES_ITEMS) {
        const box = h("input");
        box.type = "checkbox";
        box.id = `${prefix}item-${item.id}`;
        const text = h("span");
        text.append(h("b", undefined, item.name));
        const row = h("label", "chip");
        row.title = `${item.name} ${item.effect}`;
        row.hidden = true;
        row.append(box, text);
        species.set(item.id, { row, box });
        speciesBox.append(row);
    }
    return {
        soulDew: el(`${prefix}soul-dew`),
        machoBrace: el(`${prefix}macho-brace`),
        vitamins: STAT_NAMES.map((_, i) => el(`${prefix}vitamin${i}`)),
        sweetJuice: el(`${prefix}sweet-shuckle-juice`),
        foulJuice: el(`${prefix}foul-shuckle-juice`),
        oldGateau: el(`${prefix}old-gateau`),
        eviolite: el(`${prefix}eviolite`),
        speciesBox,
        species,
    };
}
/** Every number box of a group with its limit. Counts are kept to digits and clamped to the game's stack limits. */
function numberBoxes(group, vitaminLimit) {
    return [
        { input: group.soulDew, limit: () => HELD_ITEM_LIMITS.soulDew },
        { input: group.machoBrace, limit: () => HELD_ITEM_LIMITS.machoBrace },
        ...group.vitamins.map((input, i) => ({ input, limit: () => vitaminLimit(i) })),
    ];
}
/** What a Pokémon holds according to its boxes, with every count held to its limit. */
function readHeld(group, vitaminLimit) {
    return {
        soulDew: clampCount(Number(group.soulDew.value), HELD_ITEM_LIMITS.soulDew),
        machoBrace: clampCount(Number(group.machoBrace.value), HELD_ITEM_LIMITS.machoBrace),
        vitamins: group.vitamins.map((input, i) => clampCount(Number(input.value), vitaminLimit(i))),
        sweetJuice: group.sweetJuice.checked,
        foulJuice: group.foulJuice.checked,
        oldGateau: group.oldGateau.checked,
        eviolite: group.eviolite.checked,
        species: [...group.species].filter(([, { box }]) => box.checked).map(([id]) => id),
    };
}
/** Shows the species items this Pokémon can use itself and clears the rest. */
function syncSpeciesItems(group, pokemon) {
    const shown = new Set(speciesItemsOf(pokemon).map(item => item.id));
    for (const [id, { row, box }] of group.species) {
        row.hidden = !shown.has(id);
        if (row.hidden)
            box.checked = false; // a hidden item must not stay ticked
    }
    group.speciesBox.hidden = shown.size === 0;
}
function setHeld(group, items) {
    group.soulDew.value = String(items.soulDew);
    group.machoBrace.value = String(items.machoBrace);
    group.vitamins.forEach((input, i) => {
        input.value = String(items.vitamins[i] ?? 0);
    });
    group.sweetJuice.checked = items.sweetJuice;
    group.foulJuice.checked = items.foulJuice;
    group.oldGateau.checked = items.oldGateau;
    group.eviolite.checked = items.eviolite;
}
/**
 * The held item boxes of both Pokémon.
 * `ivOf` gives the primary Pokémon's IV for a stat: the most vitamins either box takes for it.
 */
export function createHeldPanel(ivOf, onChange) {
    const primaryItems = heldGroup("");
    const secondaryItems = heldGroup("secondary-");
    // The help list under the item boxes also describes each species item.
    const helpList = el("item-help-list");
    for (const item of SPECIES_ITEMS) {
        const line = h("li");
        line.append(h("b", undefined, item.name), ` ${item.effect}, only for ${item.species.join(", ")}.`);
        helpList.append(line);
    }
    const heldBoxes = [...numberBoxes(primaryItems, ivOf), ...numberBoxes(secondaryItems, ivOf)];
    /** Pulls both Pokémon's vitamin boxes down to the primary's IVs (after an IV is lowered or items are swapped in). */
    function clampVitamins() {
        for (const group of [primaryItems, secondaryItems]) {
            group.vitamins.forEach((input, i) => {
                input.value = String(clampCount(Number(input.value), ivOf(i)));
            });
        }
    }
    /** Moves each Pokémon's items to the other box set, so they stay with their Pokémon when the two are swapped. */
    function swapHeldItems() {
        const swapValue = (a, b) => {
            [a.value, b.value] = [b.value, a.value];
        };
        const swapChecked = (a, b) => {
            [a.checked, b.checked] = [b.checked, a.checked];
        };
        swapValue(primaryItems.soulDew, secondaryItems.soulDew);
        swapValue(primaryItems.machoBrace, secondaryItems.machoBrace);
        primaryItems.vitamins.forEach((input, i) => {
            const other = secondaryItems.vitamins[i];
            if (other)
                swapValue(input, other);
        });
        swapChecked(primaryItems.sweetJuice, secondaryItems.sweetJuice);
        swapChecked(primaryItems.foulJuice, secondaryItems.foulJuice);
        swapChecked(primaryItems.oldGateau, secondaryItems.oldGateau);
        swapChecked(primaryItems.eviolite, secondaryItems.eviolite);
        for (const [id, { box }] of primaryItems.species) {
            const other = secondaryItems.species.get(id);
            if (other)
                swapChecked(box, other.box);
        }
        clampVitamins();
    }
    // Attach key blocking immediately, even if the data file fails to load.
    for (const { input, limit } of heldBoxes) {
        restrictToDigits(input);
        input.oninput = onChange;
        input.onchange = () => {
            input.value = String(clampCount(Number(input.value), limit()));
            onChange();
        };
    }
    for (const group of [primaryItems, secondaryItems]) {
        for (const box of [group.sweetJuice, group.foulJuice, group.oldGateau, group.eviolite])
            box.addEventListener("change", onChange);
        for (const { box } of group.species.values())
            box.addEventListener("change", onChange);
    }
    return {
        syncSpecies(primary, secondary) {
            syncSpeciesItems(primaryItems, primary);
            syncSpeciesItems(secondaryItems, secondary);
        },
        limitVitamins(ivs) {
            for (const group of [primaryItems, secondaryItems]) {
                group.vitamins.forEach((input, i) => {
                    input.max = String(ivs[i] ?? 0);
                });
            }
        },
        read: ivs => ({
            primary: readHeld(primaryItems, i => ivs[i] ?? 0),
            secondary: readHeld(secondaryItems, i => ivs[i] ?? 0),
        }),
        set(primary, secondary) {
            setHeld(primaryItems, primary);
            setHeld(secondaryItems, secondary);
        },
        tickSpecies(primaryPokemon, secondaryPokemon, primary, secondary) {
            if (primaryPokemon)
                syncSpeciesItems(primaryItems, primaryPokemon);
            if (secondaryPokemon)
                syncSpeciesItems(secondaryItems, secondaryPokemon);
            const unused = [];
            for (const [group, items, label] of [[primaryItems, primary, "primary"], [secondaryItems, secondary, "secondary"]]) {
                for (const id of items?.species ?? []) {
                    const entry = group.species.get(id);
                    if (entry && !entry.row.hidden)
                        entry.box.checked = true;
                    else
                        unused.push(`${id} for the ${label} Pokémon`);
                }
            }
            return unused;
        },
        clampVitamins,
        swap: swapHeldItems,
    };
}
