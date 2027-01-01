# PokeRogue Splicing Calculator

A small TypeScript web app that previews the result of fusing (splicing) two Pokémon in PokeRogue: the fused name, typing, ability and passive, and the stats at your level, nature and IVs, with the held items on both Pokémon. It can also search every Pokémon for the best partner for your primary, and any build can be saved or posted as a link. It is a static site (no server), so it runs on GitHub Pages.

## Run locally
```bash
npm install
npm run build     # compiles src/ to dist/
npm run serve     # http://localhost:8000
```
Browsers block `fetch` on `file://`, so always use the local server. Use `npm run watch` while developing.

## Tests
```bash
npm test
npm run typecheck   # type-checks src/ and tests/ (Vitest itself does not check types)
```
Tests (Vitest) cover the fusion rules, level and IV math (checked against an independent port of the game's stat formula), held items, abilities that change stats or resist attacks, the type chart and defensive matchups, the moves list, natures, the best partner ranking and its filters, the link format and loading a build from a link, the shape of `data/pokemon.json`, the searchable dropdown's keyboard and mouse behavior, and that Pokémon names are always shown as plain text and never parsed as HTML. The UI tests run in a simulated browser (jsdom). They live in the `tests/` folder and are not part of the browser build. A GitHub Actions workflow (`.github/workflows/test.yml`) type-checks the source and the tests, runs them on every push, and checks that the committed `dist/` matches `src/`.

## Deploy
The compiled `dist/` folder is committed, so no CI is needed. Run `npm run build` before pushing, then enable **Settings > Pages > Deploy from branch > main / root**.

## Fusion rules
Implemented in `fuse()` in `src/fuse.ts`:
- Each base stat = average of the primary and secondary Pokémon, rounded up.
- Primary type = primary Pokémon's primary type.
- Secondary type = secondary Pokémon's second type, unless that equals the primary type; then its first type, unless that also equals the primary type; then the primary Pokémon's own second type (as in the game's `getBaseTypes`).
- Defensive matchups come from the game's type chart (`src/typeChart.ts`, from `getTypeDamageMultiplier`): the two types' multipliers multiply, so a pair can take ×4, ×2, ×½, ×¼ or nothing. Abilities are not counted in it; one that makes the Pokémon resist or ignore some attacks says so next to its name (Levitate: immune to Ground), from the list in `src/abilityDefence.ts`.

The type rule, type chart and ability notes were checked against PokeRogue's source (version 1.12.3.3). If the game behaves differently, please open an issue or PR.

## Moves
The Moves section lists what the fused Pokémon can learn, following the game's `getLevelMoves` and `getCompatibleTms`: both Pokémon's level moves at the fused Pokémon's level, the moves a Memory Mushroom can teach, and every TM either Pokémon can use (including its earlier evolutions' TMs). Egg moves come from the primary's starter alone (`getUnlockedEggMoves`), and the game only offers them if the primary was in the party at the start of the run and the move is unlocked. Pikachu and Raichu have Pichu's, so only if they started as Pichu. Moves that only an earlier evolution learns by level are left out: few Pokémon have any, and about half of those are TMs anyway. Toxtricity's Low-Key Form has its own moves but no entry of its own (see Data), so Toxtricity shows the Amped Form's.

## Levels
Level and IVs apply to the **primary** Pokémon only. The calculator first averages the two base stats (rounded up), then applies the primary Pokémon's IVs (0 to 31 per stat), level and nature. The level box accepts any whole number from 1 upward (there is no game-style cap; a ceiling of 1 trillion just keeps the math exact). Stats at that level use the standard formula with the IVs you enter (default 31):
- HP: `floor((2 * base + iv) * level / 100) + level + 10`
- Other stats: `floor((2 * base + iv) * level / 100) + 5`, then multiplied by the nature: 1.1 for the boosted stat, 0.9 for the lowered stat, 1 otherwise. HP is never affected by nature. Like PokeRogue, the result is rounded up when the nature boosts the stat and down when it lowers it (never below 1).

The 25 natures and their order match PokeRogue's `src/data/nature.ts`.

## Data
`data/pokemon.json` holds every species defined in PokeRogue's source (1,084), plus 277 alternate forms (Mega, G-Max, Primal, Unown letters, and others), for 1,361 entries in total. Regional variants such as Alolan and Galarian forms are separate species. It was extracted from `src/data/balance/species/generation-01.ts` through `generation-09.ts` in [pagefaultgames/pokerogue](https://github.com/pagefaultgames/pokerogue) (AGPL-3.0). Alternate forms are listed as `Species (Form)`, and a form is skipped only when its types, base stats and passive are all identical to an earlier entry for the same species (for example Vivillon patterns).

```json
{ "name": "Garchomp", "fusionName": "Garchomp", "stats": [108,130,95,80,85,102], "types": ["Dragon","Ground"], "passive": "Arena Trap",
  "abilities": { "regular": ["Sand Veil"], "hidden": "Rough Skin" }, "canEvolve": false, "isMax": false, "isMega": false, "isSpecial": false }
```
`name` is the label shown in the dropdowns (for example "Alolan Raichu" or "Charizard (Mega X)"). `fusionName` is the name PokeRogue itself feeds into its fusion-name function for that species or form: the species name from the game's English locale file, wrapped as "Mega X", "G-Max X", "Primal X" or "E-Max X" for those forms. Regional forms use the plain species name there (Alolan Raichu is just "Raichu"), which is why it is stored separately. Stats are in order HP, Atk, Def, SpA, SpD, Spe. `passive` is the passive ability PokeRogue gives that species or form. `abilities.regular` lists its one or two regular abilities (an empty second slot is left out) and `abilities.hidden` its hidden ability, or `null` when it has none; for a few species the hidden ability repeats a regular one, as in the game's data. All ability names come from PokeRogue's English locale file ([pagefaultgames/pokerogue-locales](https://github.com/pagefaultgames/pokerogue-locales)). Display names are generated from the game's species IDs, so a few may differ slightly from in-game spelling. `canEvolve` says whether the species still has an evolution (read from the `evolutions` list in the species files; forms share their species' answer), which Eviolite needs. `isMax` is true for Gigantamax and Eternamax forms, which Eviolite does not work on. `isMega` is true for Mega forms and `isSpecial` for every other alternate form (Primal, Origin Forme, Therian Forme and so on, plus Eternal Flower Floette and Battle Bond Greninja, which the game keeps as separate species). At most one of the three is true. `scripts/form-names.mjs` sets them from the game's own form key, and the Hide forms filters use them.

## Held items
There is a **Held items** box for each Pokémon, because PokeRogue moves everything the secondary Pokémon holds onto the primary when they fuse, and the results show the fused Pokémon with both sets of items. The two boxes sit side by side, and what each item does is in its tooltip and under "What do the held items do?". Everything below was checked against PokeRogue's source (`Pokemon.calculateStats`, `getEffectiveStat`, `PlayerPokemon.fuse`, `BattleScene.tryTransferHeldItemModifier` and the item classes).

**Limits** (the most a Pokémon can hold of each):
- Vitamins (HP Up, Protein, Iron, Calcium, Zinc, Carbos): as many as the holder's IV for that stat. The fused Pokémon keeps the primary's IVs and the secondary's own IVs are not asked for, so both Pokémon's boxes stop at the primary's IV for each stat. (A secondary that really holds more than that can't be entered.)
- Soul Dew: 10. Macho Brace: 50. Eviolite and each species item: 1.

**What the items do**
- **Vitamins** raise that stat's *fused* base stat by 10% per stack, rounded down, before the level formula.
- **Soul Dew** widens the nature by 0.1 per stack: a boosted stat goes from 1.1 up to 2.1, a lowered one from 0.9 down to a minimum stat of 1. A stat the nature does not touch, and HP, are unaffected.
- **Macho Brace** adds 2 HP and 1 to every other stat per stack, and at 50 stacks multiplies HP by 1.1 and the other stats by 1.05.
- **Eviolite** multiplies Def and Sp. Def by 1.5 in battle. For a fusion the full boost needs both Pokémon to be able to evolve; if only one can, half the boost applies (1.25); if neither can, or either is a Gigantamax or Eternamax form, there is none.
- **Sweet Shuckle Juice**, **Foul Shuckle Juice** and **Old Gateau** change the primary Pokémon's own base stats *before* the two Pokémon are averaged, so the fused stat only moves by about half as much. Sweet adds 10 to every stat (5 to HP) and Foul takes 15 (7.5 rounded down for HP); with both, the order does not change the result (the rounding works out the same either way) except at the 1 and 999,999 limits. Old Gateau adds 20 to the lower stat of each pair, HP/Speed, Attack/Sp. Atk and Defense/Sp. Def (a tie lifts Speed, Sp. Atk or Sp. Def), chosen from the stats before any juice. Base stats stay between 1 and 999,999. A second juice stack does nothing in the game, so each is a single checkbox. When the secondary holds one, it moves to the primary, but it still works on the primary's stats.
- **Species items** (Light Ball, Thick Club, Metal Powder, Quick Powder, Deep Sea Tooth, Deep Sea Scale) double the stats they list. Each Pokémon's box offers only the items its own species can use, and the fused Pokémon uses them if either Pokémon is that species, as in the game. A Pokémon that holds an item it cannot use itself (for example one left over from an earlier fusion) can't be recorded, but you can tick the item in the box of the Pokémon that can use it: the stats come out the same. Items that boost the same stat stack.

**How the two Pokémon's items combine on fusion**
- If the primary already holds an item, the two stacks add up to the item's limit. A full stack takes nothing more.
- If the primary holds none of it, the secondary's whole stack moves over. The game does not check that stack against the primary's limit, but since both Pokémon's vitamin boxes stop at the primary's IV, the calculator never goes past it.
- Eviolite, species items, Shuckle Juice and Old Gateau count once if either Pokémon holds them.
- The button that swaps the two Pokémon moves their items with them.

"Holds after fusing" on the results card lists what the fused Pokémon ends up with. Vitamins, Soul Dew and Macho Brace change the stat shown. Eviolite and the species items only apply in battle (the game adds them after the stored stat is worked out), so they add an arrow with the in-battle value next to the stat and a second total.

## Best partner
The panel at the bottom of the left column (the "Find the best partner" link under the title jumps to it, and "Back to top" returns) fuses the primary with every Pokémon in the data and lists the ten best. Choose to rank by the total or any one stat, keep only fused Pokémon with a given type, and keep only partners that can give a chosen ability (a searchable list of every ability in the data; a fused Pokémon takes its ability from the secondary, so a partner matches if the ability is one of its regular abilities or its hidden one). Under "Hide forms" there are three boxes of their own: Max, Mega, and special forms (any other alternate form, such as Primal, Origin Forme or Therian Forme; regional forms like Alolan stay), decided by the `isMax`, `isMega` and `isSpecial` flags in the data. Each row lists the partner's abilities (regular first, the hidden one in italics, and the chosen ability in bold), and the primary's passive, which is the same for every partner, is shown once above the table when the passive is unlocked. On a phone each partner becomes a small card, so the panel never scrolls sideways. It uses the level, nature, IVs and held items entered above (the same stats as the result card, before the in-battle effects of Eviolite and species items), so it answers "which secondary gives this primary the most Speed?". Choose a partner's name (each is a real button, so it works with the keyboard and screen readers, and clicking anywhere in the row works too) to use that Pokémon as the secondary; keyboard focus stays on the button you used, and the current secondary is marked. With no ability chosen it ranks the stored stats, so an ability that changes a stat in battle is not counted. Choose an ability and the list counts it the way the result card does: Huge Power and Pure Power double Attack, Hustle multiplies it by 1.5, and Wonder Guard sets max HP to 1. The primary's passive is counted too when it is unlocked (two abilities on the same stat multiply, and the same ability is counted once), and a line above the table says what was counted. Choosing a partner from the list while an ability is chosen also selects that ability in the Ability box, so the result card shows the same numbers. Typing and the rest still matter in a real run, so check the result card.

## Sharing a build
The page's address always holds the build on screen: both Pokémon, level, nature, IVs, the chosen ability, whether the passive is unlocked, both Pokémon's held items (including species items), and the Best partner filters (rank by, type, ability and hidden forms). Copy it from the address bar or press **Copy link** above the results, and anyone who opens it sees the same build. For example, `?p=Thievul&s=Linoone&l=56&n=Modest&iv=31,31,31,31,31,31&pp=1` opens Thievul + Linoone at level 56 with a Modest nature, all IVs at 31 and the passive unlocked. Adding `&rb=spe&rt=Dragon&ra=Intimidate&hf=max,mega` also ranks partners by Speed, keeps Dragon types that can give Intimidate and hides Max and Mega forms (`rb` is a stat name: `hp`, `atk`, `def`, `spa`, `spd` or `spe`; `hf` lists `max`, `mega` and `special`). If the browser will not allow copying, the page shows the link so it can be copied by hand.

- **How it is stored:** in the part of the address after the `?`, so it needs no server. The page rewrites it about 0.2 seconds after you stop changing settings, so fast typing is written once (Safari limits how often the address may be changed). It does not add history entries, it keeps a `#` jump such as `#partners` in the address bar, and **Copy link** and leaving the page always use the latest state. **Copy link** leaves that part off, so a shared link opens at the top of the page.
- **Names, not positions:** a link names Pokémon, natures, abilities, types and stats, so it keeps working when the data is updated. Names are matched without regard to capital letters. If a name is not found (a form the game removed, say), or an item cannot be used by that Pokémon, the page leaves that part at its default and says which parts it could not use.
- **Defaults and limits:** the default ability, an unticked passive, empty item sets and filters left at their defaults (ranked by total, any type, any ability, no forms hidden) are left out of a link, and anything a link leaves out goes back to its default. Levels, IVs and item counts are held to their limits (vitamins stop at the primary's IV, as in the calculator). A damaged or hand-edited link never breaks the page: values that make no sense are dropped, and an unrecognised item code is skipped without a warning.

## Fused name
The big heading on the results card is the fused Pokémon's name, made by `fusedSpeciesName()` in `src/fusionName.ts`. It is a port of PokeRogue's own `getFusedSpeciesName()`, kept identical (quirks included) so the names match the game's: roughly, the start of the primary Pokémon's name joined to the end of the secondary's, with special handling for prefixes like "Mega", suffixes like "X", hyphens, and a Rapidash case. The two names it uses are each entry's `fusionName`, so swapping the Pokémon changes the result. The port was checked against the game's function on every pair of names in the data (about 1.3 million) with no differences. Names are the English ones.

## Ability
A fused Pokémon takes its **ability** from its secondary (fused) Pokémon (in PokeRogue's source, a fusion uses the fusion species' ability slot). Pick it in the **Ability of the fused Pokémon** box under the pickers: it lists the secondary Pokémon's regular abilities and its hidden ability (marked "Hidden"; left out when it only repeats a regular ability). The chosen ability appears on the fused Pokémon's card. The list resets to the first ability whenever the secondary Pokémon changes.

## Passive ability
Tick **Passive ability unlocked** to show the passive of the fused Pokémon. In PokeRogue a fusion uses the passive of its primary (first) Pokémon, so the secondary Pokémon's passive is never shown. Passives are read from `data/pokemon.json`.

## Abilities that change stats
Four abilities change a stat by themselves, with nothing needed from the battle, so the calculator includes them (as the fused Pokémon's ability or as the primary's unlocked passive; checked against PokeRogue's source):
- **Huge Power** and **Pure Power** double Atk, and **Hustle** multiplies it by 1.5. These apply in battle, so they add an arrow with the in-battle value like Eviolite does, and they multiply with each other and with a species item such as Thick Club. If the passive is the same ability as the fused ability, the game applies it once, and so does the calculator.
- **Wonder Guard** sets max HP to 1, whatever the level, vitamins or Macho Brace, so the HP shown is 1.

Abilities that only work under a condition are left out on purpose: weather (Swift Swim, Chlorophyll, Solar Power and others), terrain, status (Guts, Marvel Scale), low HP (Defeatist), another Pokémon on the field (Plus, Minus, the Ruin abilities) and anything that depends on the battle (Slow Start, Unburden, Protosynthesis, Gorilla Tactics, stat stages like Intimidate).

## Updating the data
`data/pokemon.json` and `data/moves.json` (which moves each entry learns by level, by TM and from eggs; the page downloads it only when the Moves section is opened) are generated by `scripts/update-data.mjs`, which reads PokeRogue's source files and its English locale files (species names, form-name templates, ability names and move names) and each species' evolutions list and rewrites the JSON. The script needs internet access (it downloads these files from GitHub; set `POKEROGUE_LOCALE_REF` to read the locale files from a different branch or tag). The species-name and form-name files are required: if either cannot be read, the script stops and leaves the data untouched, because a guessed fusion name would be wrong.

```bash
npm run update-data                      # reads the upstream main branch
POKEROGUE_REF=<branch|tag|sha> npm run update-data   # reads a specific ref (PowerShell: $env:POKEROGUE_REF="beta"; npm run update-data)
```

It prints how many species were added, removed or changed. If anything looks wrong (for example the upstream file layout changes), it stops and leaves `data/pokemon.json` untouched.

A GitHub Actions workflow (`.github/workflows/update-data.yml`) runs the same script every Monday and commits the result if the data changed. You can also run it any time from the repo's **Actions** tab by choosing "Update PokeRogue data" and clicking **Run workflow**.

## Roadmap
- Check the stats with vitamins, Macho Brace, Soul Dew and Shuckle Juice against the real game when a real case is available (PokeRogue's own tests only cover Eviolite and the species items, and those already match)
- Try the page in Safari on an iPhone. It has been checked on a Pixel 9a in Chrome, portrait and landscape (the layout, and the link shown in the address bar), but not in Safari, which limits how often the address may be changed, so check the address bar while typing fast and the Ability box after a partner is chosen from the list
- Try the page with a screen reader (VoiceOver or NVDA). Roles, button names and a screen-reader-only class are in place, but nothing has been listened to; the partner table on a phone is the likeliest place for a surprise

## License
Copyright (c) 2026 SergioSimental. Includes code from PokeRogue, copyright 2024-2026 Pagefault Games (AGPL-3.0-only). Licensed under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0-only). The project includes a port of code from PokeRogue (`src/fusionName.ts`), which is itself AGPL-3.0 licensed, so the whole project is released under the same licence. If you run a modified version of this site for other people, the AGPL requires you to offer them its source code; the page links to this repository for that reason. Earlier versions of this project (before the licence changed) were released under the MIT licence, and copies of those remain under it.

PokeRogue's data files are read at update time and attributed above. Pokémon and PokeRogue are property of their respective owners; this is an unofficial fan project.

## Structure
`src/types.ts` (types), `src/fuse.ts` (fusion rules), `src/natures.ts` (natures), `src/partners.ts` (best partner ranking), `src/share.ts` (build to and from a link), `src/heldItems.ts` (held item limits, how two Pokémon's items combine, Eviolite and species items), `src/abilityStats.ts` (abilities that change a stat by themselves), `src/abilities.ts` (which abilities a fusion can take), `src/fusionName.ts` (fused name rule, ported from PokeRogue), `src/typeChart.ts` (type chart and defensive matchups), `src/abilityDefence.ts` (notes for abilities that resist or ignore attacks), `src/ui/combobox.ts` (searchable dropdown), `src/dom.ts` (small page helpers), `src/abilityPick.ts` (the ability box), `src/heldPanel.ts` (the held item boxes), `src/partnerPanel.ts` (the best partner list), `src/card.ts` (the fused Pokémon's card), `src/moves.ts` (which moves a fusion can learn), `src/movesPanel.ts` (the moves list), `src/main.ts` (ties the page together), `tests/` (tests), `data/pokemon.json` (dex), `data/moves.json` (moves by level, TM and egg), `scripts/update-data.mjs` (data generator), `scripts/abilities-parser.mjs` (reads abilities from PokeRogue's source), `scripts/form-names.mjs` (works out each entry's `fusionName` and whether it is a Max form), `scripts/evolutions.mjs` (whether a species can still evolve), `scripts/learnsets.mjs` (reads each species' moves).
