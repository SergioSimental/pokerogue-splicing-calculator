import { Combobox, normalize } from "./ui/combobox.js";
import { COLORS, el, fmt, h } from "./dom.js";
import { NATURES, natureMultiplier } from "./natures.js";
import { countedNote, rankPartners } from "./partners.js";
import { STAT_NAMES } from "./types.js";
/** The Best partner panel: its filters and the ranked list of partners for the primary Pokémon. */
export function createPartnerPanel({ getDex, secondaryBox, passiveToggle, ability, onChange }) {
    const rankSel = el("rank-by");
    const typeSel = el("rank-type");
    const maxChk = el("rank-hidemax");
    const megaChk = el("rank-hidemega");
    const specialChk = el("rank-hidespecial");
    const partnerBody = el("partner-body");
    const abilityFilterBox = new Combobox(el("rank-ability"), el("rank-ability-list"), onChange);
    const ANY_ABILITY = "Any ability";
    /** Every ability in the data, after "Any ability", in the order the filter's list shows them. */
    let abilityNames = [ANY_ABILITY];
    const wantedAbility = () => (abilityFilterBox.index > 0 ? abilityNames[abilityFilterBox.index] : undefined);
    for (const t of Object.keys(COLORS))
        typeSel.append(new Option(t, t));
    for (const c of [rankSel, typeSel, maxChk, megaChk, specialChk])
        c.addEventListener("change", () => onChange());
    /** The partner whose button was just used, so focus can return to it after the list is redrawn. */
    let refocusPartner;
    function render(primary, level, ivs, held, nature) {
        const dex = getDex();
        const by = rankSel.value === "total" ? "total" : Number(rankSel.value);
        const top = rankPartners(primary, dex, {
            level, ivs, rankBy: by, hideMax: maxChk.checked, hideMega: megaChk.checked, hideSpecial: specialChk.checked, limit: 10,
            type: (typeSel.value || undefined),
            ability: wantedAbility(),
            passive: primary.passive,
            passiveUnlocked: passiveToggle.checked,
            natureMultiplier: i => natureMultiplier(NATURES[nature], i),
            baseItems: { sweetJuice: held.sweetJuice, foulJuice: held.foulJuice, oldGateau: held.oldGateau },
            heldFor: i => ({ vitamin: held.vitamins[i], machoBrace: held.machoBrace, soulDew: held.soulDew }),
        });
        const wanted = wantedAbility();
        const passiveLine = h("p", "hint", passiveToggle.checked
            ? `Passive (from ${primary.name}, so the same for every partner): ${primary.passive}`
            : "Passive: tick “Passive ability unlocked” above to include the primary's passive.");
        const table = h("table", "partners");
        table.setAttribute("role", "table"); // keeps the table meaning when the narrow-screen layout stops drawing it as a table
        const rankedBy = by === "total" ? "total" : STAT_NAMES[by] ?? "total";
        table.append(h("caption", "sr-only", `Best partners for ${primary.name}, ranked by ${rankedBy}. Choose a name to use it as the secondary.`));
        const head = h("tr");
        head.append(h("th", undefined, "#"), h("th", undefined, "Partner"), h("th", undefined, "Types"), h("th", undefined, "Abilities"));
        STAT_NAMES.forEach((n, i) => head.append(h("th", by === i ? "hot" : undefined, n)));
        head.append(h("th", by === "total" ? "hot" : undefined, "Total"));
        head.setAttribute("role", "row");
        Array.from(head.children).forEach(th => { th.setAttribute("scope", "col"); th.setAttribute("role", "columnheader"); });
        table.append(head);
        const current = dex[secondaryBox.index];
        top.forEach((p, n) => {
            const tr = h("tr", "prow");
            tr.setAttribute("role", "row");
            // The name is a real button, so keyboards and screen readers can use it. Clicking anywhere else in the row works too.
            const choose = h("button", "pickbtn", p.secondary.name);
            choose.type = "button";
            choose.dataset.name = p.secondary.name;
            choose.setAttribute("aria-label", `Use ${p.secondary.name} as the secondary`);
            if (p.secondary === current)
                choose.setAttribute("aria-current", "true");
            tr.onclick = () => {
                refocusPartner = p.secondary.name;
                ability.request(wantedAbility()); // the list counted this ability for the partner, so the card should too
                secondaryBox.setIndex(getDex().indexOf(p.secondary));
                onChange();
            };
            const name = h("td", "pname");
            name.append(choose);
            const types = h("td", "ptypes");
            for (const t of p.types) {
                const c = h("span", "type", t);
                c.style.background = COLORS[t];
                types.append(c);
            }
            const abilities = h("td", "pabilities");
            p.abilities.forEach((a, k) => {
                if (k > 0)
                    abilities.append(", ");
                const span = h("span", a.hidden ? "hiddenab" : undefined, a.name);
                if (a.hidden) {
                    span.title = "Hidden ability"; // for hovering; the hidden text below is what screen readers and touch screens get
                    span.append(h("span", "sr-only", " (hidden ability)"));
                }
                if (a.name === wanted)
                    span.classList.add("wantedab");
                abilities.append(span);
            });
            tr.append(h("td", undefined, String(n + 1)), name, types, abilities);
            // The labels are only drawn on narrow screens, where each partner becomes a small card.
            p.stats.forEach((v, i) => {
                const cell = h("td", by === i ? "hot" : undefined, fmt(v));
                cell.dataset.label = STAT_NAMES[i] ?? "";
                tr.append(cell);
            });
            const totalCell = h("td", by === "total" ? "hot" : undefined, fmt(p.total));
            totalCell.dataset.label = "Total";
            tr.append(totalCell);
            Array.from(tr.children).forEach(cell => cell.setAttribute("role", "cell"));
            table.append(tr);
        });
        // With no matches the message stands alone, so the passive line does not distract from it.
        const counted = countedNote(wanted, primary.passive, passiveToggle.checked);
        const countedLine = counted ? [h("p", "hint partnote", counted)] : [];
        partnerBody.replaceChildren(...(top.length ? [passiveLine, ...countedLine, table] : [h("p", undefined, "No partners match these filters.")]));
        // Picking a partner redraws the list, so keyboard focus goes back to the button that was used.
        if (refocusPartner !== undefined) {
            const name = refocusPartner;
            refocusPartner = undefined;
            Array.from(partnerBody.querySelectorAll("button.pickbtn")).find(b => b.dataset.name === name)?.focus();
        }
    }
    return {
        render,
        filters: () => ({
            rankBy: rankSel.value === "total" ? "total" : Number(rankSel.value),
            type: typeSel.value,
            ability: wantedAbility() ?? "",
            hideMax: maxChk.checked,
            hideMega: megaChk.checked,
            hideSpecial: specialChk.checked,
        }),
        setFilters(filters) {
            const unused = [];
            rankSel.value = String(filters.rankBy);
            const wantedType = Object.keys(COLORS).find(t => t.toLowerCase() === filters.type.toLowerCase());
            if (filters.type && !wantedType)
                unused.push(`type "${filters.type}"`);
            typeSel.value = wantedType ?? "";
            const abilityIndex = filters.ability ? abilityNames.findIndex(n => n.toLowerCase() === filters.ability.toLowerCase()) : 0;
            if (filters.ability && abilityIndex < 1)
                unused.push(`partner ability "${filters.ability}"`);
            abilityFilterBox.setIndex(Math.max(0, abilityIndex));
            maxChk.checked = filters.hideMax;
            megaChk.checked = filters.hideMega;
            specialChk.checked = filters.hideSpecial;
            return unused;
        },
        setAbilityNames(names) {
            abilityNames = [ANY_ABILITY, ...names];
            abilityFilterBox.setChoices(abilityNames.map(label => ({ label, text: normalize(label) })), 0);
        },
    };
}
