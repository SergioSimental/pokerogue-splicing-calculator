import { el, fmt, h } from "./dom.js";
import { fusedMoves, type LevelMove, type MoveData, type MoveSource, type SpecialMove } from "./moves.js";

/** The fusion the panel shows moves for. */
export interface MovesTarget {
  fusedName: string;
  primary: string;
  secondary: string;
  level: number;
}

export interface MovesPanel {
  /** Shows this fusion's moves, now if the section is open and otherwise when it is opened. */
  show(target: MovesTarget): void;
}

/**
 * The "Moves" section. Its data is a second file, downloaded the first time the section is opened, so the page does not
 * get slower for anyone who never looks at it.
 */
export function createMovesPanel(): MovesPanel {
  const section = el<HTMLDetailsElement>("moves");
  const title = el<HTMLElement>("moves-title");
  const body = el<HTMLElement>("moves-body");
  let target: MovesTarget | undefined;
  let data: MoveData | undefined;
  let loading = false;
  /** Set by the link, whose jump happens before the list is there to scroll to. */
  let jumping = false;
  /** What is drawn now, so typing in a box that does not change the moves does not redraw them. */
  let drawn = "";

  function draw(): void {
    if (!target || !data || !section.open) return;
    const key = JSON.stringify(target);
    if (key !== drawn) {
      drawn = key;
      body.replaceChildren(...content(target, data));
    }
    if (jumping) section.scrollIntoView();
    jumping = false;
  }

  async function load(): Promise<void> {
    if (data || loading) return;
    loading = true;
    body.replaceChildren(h("p", "hint", "Loading moves..."));
    try {
      const res = await fetch("data/moves.json");
      if (!res.ok) throw new Error(String(res.status));
      data = (await res.json()) as MoveData;
      draw();
    } catch {
      body.replaceChildren(h("p", undefined, "Could not load the moves. Close and open this section to try again."));
    } finally {
      loading = false;
    }
  }

  section.addEventListener("toggle", () => {
    if (!section.open) return;
    if (data) draw();
    else void load();
  });
  // The link by the card opens the section as well as scrolling to it.
  el("moves-link").addEventListener("click", () => {
    jumping = !section.open;
    section.open = true;
  });
  if (location.hash === "#moves") section.open = true; // the page was reloaded after using that link

  return {
    show(next) {
      target = next;
      title.textContent = `Moves ${next.fusedName} can learn`;
      draw();
    },
  };
}

function content(target: MovesTarget, data: MoveData): HTMLElement[] {
  const moves = fusedMoves(data, target.primary, target.secondary);
  if (!moves) return [h("p", undefined, "There is no move data for one of these Pokémon.")];
  const label: Record<MoveSource, string> = { both: "Both", primary: target.primary, secondary: target.secondary };
  const from = (source: MoveSource) => h("span", `from ${source}`, label[source]);

  const levelItem = (m: LevelMove) => {
    const item = h("li");
    item.append(h("span", "mlevel", `Lv ${m.level}`), " ", h("span", "mname", m.move), " ", from(m.from));
    return item;
  };
  const specialItem = (m: SpecialMove) => {
    const item = h("li");
    item.append(h("span", "mname", m.move), m.how === "evolve" ? " (on evolving) " : " ", from(m.from));
    return item;
  };
  const list = (items: HTMLElement[], className = "movelist") => {
    const ul = h("ul", className);
    ul.append(...items);
    return ul;
  };
  const group = (heading: string, hint: string, ...rest: HTMLElement[]) => {
    const block = h("section", "movegroup");
    block.append(h("h3", undefined, heading), h("p", "hint", hint), ...rest);
    return block;
  };

  const at = `Lv ${fmt(target.level)}`;
  const later = moves.level.filter(m => m.level > target.level);
  const already = moves.level.filter(m => m.level <= target.level);
  const out: HTMLElement[] = [];
  if (later.length > 0) {
    out.push(group(`Learned after ${at}`, "It learns both Pokémon's moves as it levels up.", list(later.map(levelItem))));
  }
  if (already.length > 0) {
    out.push(group(`Learned by ${at}`, "If it does not know one of these, a Memory Mushroom can teach it.", list(already.map(levelItem))));
  }
  if (moves.special.length > 0) {
    out.push(group("From a Memory Mushroom at any level", "The ones marked \u201con evolving\u201d are also offered when that Pokémon evolves.", list(moves.special.map(specialItem))));
  }

  if (moves.egg) {
    const start = moves.egg.from === target.primary ? "" : ` as ${moves.egg.from}`;
    out.push(group(
      `Egg moves (from ${target.primary} only)`,
      `A Memory Mushroom can teach these if ${target.primary} started the run with you${start} and you have already unlocked the move from eggs. Not in Daily Runs, or with the Fresh Start or Moveset Randomizer challenge.`,
      list(moves.egg.moves.map((name, i) => {
        const item = h("li");
        item.append(h("span", "mname", name), i === 3 ? " (rare)" : "");
        return item;
      })),
    ));
  }

  const { both, primary, secondary } = moves.tms;
  const total = both.length + primary.length + secondary.length;
  const tmLists = ([["both", both], ["primary", primary], ["secondary", secondary]] as const)
    .filter(([, names]) => names.length > 0)
    .flatMap(([source, names]) => {
      const heading = h("h4", source, source === "both" ? `Both Pokémon (${names.length})` : `Only from ${label[source]} (${names.length})`);
      return [heading, list(names.map(name => h("li", undefined, name)), "movelist tms")];
    });
  out.push(total > 0
    ? group(`TMs (${total})`, "It can use every TM that either Pokémon can.", ...tmLists)
    : group("TMs", "Neither Pokémon can use any TMs."));
  out.push(h("p", "hint", "Not listed: moves that only an earlier evolution learns by level."));
  return out;
}
