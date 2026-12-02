import { createAbilityPick } from "./abilityPick.js";
import { Combobox, normalize } from "./ui/combobox.js";
import { abilityStatNote, activeAbilities, hasHpIsOne } from "./abilityStats.js";
import { clampIv, clampLevel, fuse, statAtLevel } from "./fuse.js";
import { battleMultiplier, battleStat, fusedItemLines, mergeHeldItems } from "./heldItems.js";
import { createHeldPanel } from "./heldPanel.js";
import { fusedSpeciesName } from "./fusionName.js";
import { NATURES, natureLabel, natureMultiplier } from "./natures.js";
import { createPartnerPanel } from "./partnerPanel.js";
import { decodeSetup, defaultFilters, emptyItems, encodeSetup } from "./share.js";
import { COLORS, el, fmt, h, marker, restrictToDigits } from "./dom.js";
import { STAT_NAMES } from "./types.js";
const MAX_STAT = 255;
let dex = [];
const primaryBox = new Combobox(el("primary"), el("primary-list"), render);
const secondaryBox = new Combobox(el("secondary"), el("secondary-list"), render);
const natureBox = new Combobox(el("nature"), el("nature-list"), render);
const levelInput = el("level");
const passiveToggle = el("passive-unlocked");
const abilitySelect = el("ability");
const ivInputs = STAT_NAMES.map((_, i) => el(`iv${i}`));
const result = el("result");
/**
 * The primary Pokémon's IV for a stat, which is the most vitamins either Pokémon's box takes for it: the fused
 * Pokémon keeps the primary's IVs, and the secondary's own IVs are not asked for.
 */
const heldPanel = createHeldPanel(stat => clampIv(Number(ivInputs[stat]?.value)), render);
const natureChoices = NATURES.map(n => ({ label: natureLabel(n), text: normalize(natureLabel(n)) }));
// A stat raised past the bar's scale (Old Gateau, Sweet Shuckle Juice) just fills the bar.
const pct = (v) => `${Math.min(100, (v / MAX_STAT) * 100)}%`;
// The ability list belongs to the secondary Pokémon, so it is rebuilt (and reset to the first
// ability) only when the secondary Pokémon changes, not on every re-render.
const ability = createAbilityPick(abilitySelect, () => secondaryBox.index);
const panel = createPartnerPanel({ getDex: () => dex, secondaryBox, passiveToggle, ability, onChange: render });
function render() {
    const primary = dex[primaryBox.index];
    const secondary = dex[secondaryBox.index];
    if (!primary || !secondary)
        return;
    ability.sync(secondary);
    heldPanel.syncSpecies(primary, secondary);
    const fusedName = fusedSpeciesName(primary.fusionName, secondary.fusionName);
    const level = clampLevel(Number(levelInput.value));
    const ivs = ivInputs.map(input => clampIv(Number(input.value)));
    // Vitamins are held to the primary's IV for that stat, in both boxes.
    heldPanel.limitVitamins(ivs);
    const { primary: primaryHeld, secondary: secondaryHeld } = heldPanel.read(ivs);
    // On fusion the game moves everything the secondary holds onto the primary, so that is what the stats use.
    const held = mergeHeldItems(primaryHeld, secondaryHeld, ivs);
    // Shuckle Juice and Old Gateau change the primary Pokémon's own base stats before the two are averaged.
    const f = fuse(primary, secondary, { sweetJuice: held.sweetJuice, foulJuice: held.foulJuice, oldGateau: held.oldGateau });
    // A fused Pokémon takes its ability from its secondary Pokémon (the one the user picked above) and its passive
    // from the primary Pokémon, once that passive is unlocked.
    const chosenAbility = ability.list()[Number(abilitySelect.value)] ?? ability.list()[0];
    const activeNames = activeAbilities(chosenAbility?.name, primary.passive, passiveToggle.checked);
    // The permanent stat: base stats, level, IV, nature, vitamins, Soul Dew and Macho Brace (and Wonder Guard's 1 HP).
    const atLevel = f.stats.map((v, i) => statAtLevel(i, v, level, ivs[i] ?? 0, natureMultiplier(NATURES[natureBox.index], i), {
        vitamin: held.vitamins[i], machoBrace: held.machoBrace, soulDew: held.soulDew, hpIsOne: hasHpIsOne(activeNames),
    }));
    // Eviolite, species items and abilities like Huge Power change the stat only in battle, so they are worked out on top of it.
    const optional = { eviolite: held.eviolite, species: held.species, abilities: activeNames };
    const inBattle = atLevel.map((v, i) => battleStat(v, battleMultiplier(i, primary, secondary, optional)));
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
    const noted = [
        [abilityLine, chosenAbility?.name],
        [passiveLine, primary.passive === chosenAbility?.name ? undefined : primary.passive],
    ];
    for (const [line, name] of noted) {
        const note = name !== undefined && activeNames.includes(name) ? abilityStatNote(name) : undefined;
        if (note)
            line.append(h("span", "ability-note", ` (${note})`));
    }
    const abilities = h("div", "abilities");
    abilities.append(abilityLine, ...(passiveToggle.checked ? [passiveLine] : []));
    // What the fused Pokémon holds once both Pokémon's items are combined.
    const heldLines = fusedItemLines(primaryHeld, secondaryHeld, held, ivs);
    const holding = h("div", "holding");
    holding.append(h("b", undefined, "Holds after fusing: "), heldLines.join("; "));
    const labels = h("div", "stat labels");
    labels.append(h("span"), h("span"), h("span", "lvl", `Lv ${fmt(level)}`));
    const legend = h("div", "legend");
    legend.append("Markers show the ", h("b", undefined, "primary"), " and ", h("b", undefined, "secondary"), " values.");
    if (boosted)
        legend.append(" An arrow shows the in-battle value with Eviolite, a species item or an ability like Huge Power.");
    const totalAtLevel = atLevel.reduce((x, y) => x + y, 0);
    const totalInBattle = inBattle.reduce((x, y) => x + y, 0);
    const total = `Total at Lv ${fmt(level)}: ${fmt(totalAtLevel)}${boosted ? ` (${fmt(totalInBattle)} in battle)` : ""}`;
    // Everything below is set with textContent, so Pokémon names are never parsed as HTML.
    result.replaceChildren(h("h2", undefined, fusedName), h("div", "parents", `${primary.name} + ${secondary.name}`), types, abilities, ...(heldLines.length > 0 ? [holding] : []), labels, ...rows, h("div", "total", total), legend);
    panel.render(primary, level, ivs, held, natureBox.index);
    writeLink(primary, secondary);
}
// ---- Shareable links: the current build lives in the page's query string ----
const copyButton = el("copy-link");
const shareNote = el("share-note");
/** True while a link is being loaded, so half-loaded states are not written back to the address bar. */
let applying = false;
function currentSetup(primary, secondary) {
    const ivs = ivInputs.map(input => clampIv(Number(input.value)));
    const choice = ability.list()[Number(abilitySelect.value)];
    const held = heldPanel.read(ivs);
    return {
        primary: primary.name,
        secondary: secondary.name,
        level: clampLevel(Number(levelInput.value)),
        nature: NATURES[natureBox.index]?.name ?? "",
        ivs,
        // The first ability is the default, so it is left out of the link.
        ability: choice && Number(abilitySelect.value) > 0 ? choice.name : "",
        passive: passiveToggle.checked,
        primaryItems: held.primary,
        secondaryItems: held.secondary,
        filters: panel.filters(),
    };
}
/**
 * How long the page must be quiet before the address bar is rewritten. Browsers limit how often the address can be
 * changed (Safari allows about 100 calls in 30 seconds), so a burst of typing is written once, not on every key.
 */
const LINK_DELAY_MS = 200;
let linkTimer;
/** The pair shown by the latest redraw. */
let linkParts;
/** The query the page last wrote to the address bar (or found there), to tell a jump link from real navigation. */
let writtenSearch = location.search;
let seenHash = location.hash;
/** The address for the build on screen. */
function buildLink(parts) {
    // The fragment stays, so a jump link (#partners) is not lost when a setting changes.
    return `${location.pathname}?${encodeSetup(currentSetup(...parts))}${location.hash}`;
}
/** Writes the address bar now if a change is waiting to be written. */
function flushLink() {
    if (linkTimer === undefined)
        return;
    clearTimeout(linkTimer);
    linkTimer = undefined;
    if (!linkParts)
        return;
    try {
        history.replaceState(null, "", buildLink(linkParts));
        writtenSearch = location.search;
    }
    catch {
        // Some browsers refuse this (a file:// page, or too many calls in a short time). The page still works without it.
    }
}
/** Keeps the address bar in step with the page, a moment after the last change. */
function writeLink(primary, secondary) {
    if (applying)
        return;
    linkParts = [primary, secondary];
    clearTimeout(linkTimer);
    linkTimer = setTimeout(flushLink, LINK_DELAY_MS);
}
/** The link to copy. It is built from the page, not read from the address bar, which may be a moment behind. */
function shareableLink() {
    flushLink();
    const current = location.href.split("#")[0] ?? location.href;
    if (!linkParts)
        return current;
    return `${current.split("?")[0]}?${encodeSetup(currentSetup(...linkParts))}`;
}
/** Puts a link's setup into the page. Returns what the link asked for that this data does not have. */
function applySetup(setup) {
    const unused = [];
    applying = true;
    try {
        const find = (name, label, box, list) => {
            if (name === undefined)
                return;
            const index = list.findIndex(entry => entry.name.toLowerCase() === name.toLowerCase());
            if (index < 0)
                unused.push(`${label} "${name}"`);
            else
                box.setIndex(index);
        };
        find(setup.primary, "primary", primaryBox, dex);
        find(setup.secondary, "secondary", secondaryBox, dex);
        find(setup.nature, "nature", natureBox, NATURES);
        if (setup.level !== undefined)
            levelInput.value = String(setup.level);
        setup.ivs?.forEach((value, i) => {
            const input = ivInputs[i];
            if (input)
                input.value = String(value);
        });
        passiveToggle.checked = setup.passive ?? false;
        heldPanel.set(setup.primaryItems ?? emptyItems(), setup.secondaryItems ?? emptyItems());
        heldPanel.clampVitamins();
        unused.push(...panel.setFilters(setup.filters ?? defaultFilters()));
        // A first pass builds this secondary's ability list and shows the species items its Pokémon can use.
        render();
        abilitySelect.value = "0"; // a link without an ability means the first one, even when the secondary did not change
        if (setup.ability) {
            const index = ability.list().findIndex(choice => choice.name.toLowerCase() === setup.ability?.toLowerCase());
            if (index < 0)
                unused.push(`ability "${setup.ability}"`);
            else
                abilitySelect.value = String(index);
        }
        unused.push(...heldPanel.tickSpecies(dex[primaryBox.index], dex[secondaryBox.index], setup.primaryItems, setup.secondaryItems));
    }
    finally {
        applying = false;
    }
    render();
    return unused;
}
function showNote(text) {
    shareNote.textContent = text;
    shareNote.hidden = text === "";
}
/** Loads the build in the address bar, if it has one. */
function loadLink() {
    const jumped = location.hash !== seenHash && location.search === writtenSearch;
    seenHash = location.hash;
    if (location.search.length <= 1)
        return;
    // A jump link (#partners) fires this too. Only the fragment changed, so a change still waiting to be written stays.
    if (jumped && linkTimer !== undefined)
        return;
    const unused = applySetup(decodeSetup(location.search));
    flushLink(); // the loaded build is written back straight away
    showNote(unused.length ? `Part of this link could not be used and was left at its default: ${unused.join(", ")}.` : "");
}
let copyTimer;
copyButton.addEventListener("click", async () => {
    // A shared link opens at the top of the page, so the jump fragment is left off.
    const link = shareableLink();
    let label = "Copied!";
    try {
        await navigator.clipboard.writeText(link);
        showNote("");
    }
    catch {
        // No clipboard access (an insecure page, or the browser said no): show the link to copy by hand.
        label = "Copy link";
        showNote(`Copy this link: ${link}`);
    }
    copyButton.textContent = label;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyButton.textContent = "Copy link"; }, 2000);
});
window.addEventListener("popstate", loadLink);
// A change made in the last moment before leaving still reaches the address.
window.addEventListener("pagehide", flushLink);
async function init() {
    try {
        const res = await fetch("data/pokemon.json");
        if (!res.ok)
            throw new Error(String(res.status));
        dex = (await res.json());
    }
    catch {
        result.textContent = "Could not load data/pokemon.json. Serve the folder with a local web server (see README).";
        return;
    }
    dex.sort((a, b) => a.name.localeCompare(b.name));
    const dexChoices = dex.map(p => ({ label: p.name, text: normalize(`${p.name} ${p.types.join(" ")}`) }));
    const names = new Set();
    for (const p of dex) {
        p.abilities.regular.forEach(a => names.add(a));
        if (p.abilities.hidden)
            names.add(p.abilities.hidden);
    }
    panel.setAbilityNames([...names].sort((a, b) => a.localeCompare(b)));
    primaryBox.setChoices(dexChoices, Math.max(0, dex.findIndex(p => p.name === "Charizard")));
    secondaryBox.setChoices(dexChoices, Math.max(0, dex.findIndex(p => p.name === "Garchomp")));
    for (const input of ivInputs) {
        input.oninput = render;
        input.onchange = () => {
            input.value = String(clampIv(Number(input.value)));
            heldPanel.clampVitamins();
            render();
        };
    }
    levelInput.oninput = render;
    levelInput.onchange = () => {
        levelInput.value = String(clampLevel(Number(levelInput.value)));
        render();
    };
    el("swap").onclick = () => {
        const [a, b] = [primaryBox.index, secondaryBox.index];
        if (a < 0 || b < 0)
            return;
        primaryBox.setIndex(b);
        secondaryBox.setIndex(a);
        heldPanel.swap();
        render();
    };
    loadLink();
    render();
}
// Attach key blocking immediately, even if the data file fails to load.
for (const input of [levelInput, ...ivInputs])
    restrictToDigits(input);
passiveToggle.addEventListener("change", render);
abilitySelect.addEventListener("change", render);
natureBox.setChoices(natureChoices, 0);
void init();
