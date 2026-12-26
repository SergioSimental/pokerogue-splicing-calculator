/**
 * Abilities that make the fused Pokémon resist or ignore some attacks, with the note shown next to them, checked against
 * PokeRogue 1.12.3.3 (init-abilities.ts and Pokemon.getMoveEffectiveness). The matchup rows stay on the type chart alone.
 * Left out on purpose: abilities that work through the weather (Primordial Sea, Desolate Land, Delta Stream), ones that
 * only matter with an ally (Telepathy, Friend Guard), and Disguise and Ice Face, which do nothing on a fused Pokémon.
 */
export const ABILITY_DEFENCE_NOTES = {
    // Immune to a type
    "Levitate": "immune to Ground",
    "Eelevate": "immune to Ground",
    "Earth Eater": "immune to Ground",
    "Volt Absorb": "immune to Electric",
    "Lightning Rod": "immune to Electric",
    "Motor Drive": "immune to Electric",
    "Water Absorb": "immune to Water",
    "Storm Drain": "immune to Water",
    "Dry Skin": "immune to Water, 1.25\u00d7 damage from Fire",
    "Flash Fire": "immune to Fire",
    "Well-Baked Body": "immune to Fire",
    "Sap Sipper": "immune to Grass",
    "Wonder Guard": "only super-effective attacks hit",
    // Resists a type
    "Thick Fat": "\u00bd\u00d7 damage from Fire and Ice",
    "Heatproof": "\u00bd\u00d7 damage from Fire",
    "Water Bubble": "\u00bd\u00d7 damage from Fire",
    "Purifying Salt": "\u00bd\u00d7 damage from Ghost",
    // Resists by how well the attack hits, or only at full HP
    "Filter": "\u00be\u00d7 damage from super-effective attacks",
    "Solid Rock": "\u00be\u00d7 damage from super-effective attacks",
    "Prism Armor": "\u00be\u00d7 damage from super-effective attacks",
    "Multiscale": "\u00bd\u00d7 damage at full HP",
    "Shadow Shield": "\u00bd\u00d7 damage at full HP",
    "Tera Shell": "resists every type it is not immune to at full HP",
    // Resists or ignores a kind of move
    "Fur Coat": "\u00bd\u00d7 damage from physical moves",
    "Ice Scales": "\u00bd\u00d7 damage from special moves",
    "Fluffy": "\u00bd\u00d7 damage from contact moves, 2\u00d7 from Fire",
    "Aura Guard": "\u00bd\u00d7 damage from contact moves",
    "Punk Rock": "\u00bd\u00d7 damage from sound moves",
    "Soundproof": "immune to sound moves",
    "Bulletproof": "immune to ball and bomb moves",
    "Overcoat": "immune to powder moves",
    "Wind Rider": "immune to damaging wind moves",
    "Good as Gold": "immune to most status moves",
    "Queenly Majesty": "immune to priority moves",
    "Dazzling": "immune to priority moves",
    "Armor Tail": "immune to priority moves",
};
/** The short note for an ability that resists or ignores some attacks, or undefined for any other ability. */
export function abilityDefenceNote(name) {
    return ABILITY_DEFENCE_NOTES[name];
}
