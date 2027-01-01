// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MoveData } from "../src/moves.js";
import { createMovesPanel } from "../src/movesPanel.js";

const HOSTILE = `<img src=x onerror="alert(1)">`;
const data: MoveData = {
  moves: ["Bite", "Dig", "Ember", "Fly", HOSTILE],
  learnsets: {
    One: { level: [[0, 3], [5, 2], [60, 4]], tms: [1], egg: { from: "Baby", moves: [0, 1, 2, 3] } },
    Two: { level: [[5, 2], [30, 0]], tms: [1, 3] },
    Baby: "One",
    Ditto: { level: [[1, 0]], tms: [] },
  },
};
const target = { fusedName: "Onwo", primary: "One", secondary: "Two", level: 30 };

const fetchMock = vi.fn();
const section = () => document.getElementById("moves") as HTMLDetailsElement;
const headings = () => [...section().querySelectorAll("h3, h4")].map(n => n.textContent);
const items = (n: number) => [...(section().querySelectorAll(".movelist")[n]?.children ?? [])].map(i => i.textContent);
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
const open = async (on = true) => { section().open = on; await settle(); };

beforeEach(() => {
  document.body.innerHTML = `<a id="moves-link" href="#moves"></a><details id="moves"><summary id="moves-title"></summary><div id="moves-body"></div></details>`;
  section().scrollIntoView = vi.fn();
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: () => Promise.resolve(data) });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("moves panel", () => {
  it("downloads the moves once, and only when the section is opened", async () => {
    const panel = createMovesPanel();
    panel.show(target);
    await settle();
    expect(document.getElementById("moves-title")?.textContent).toBe("Moves Onwo can learn");
    expect(fetchMock).not.toHaveBeenCalled();
    await open();
    await open(false);
    await open();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("data/moves.json");
  });

  it("splits the level moves at the fused Pokémon's level and says where each comes from", async () => {
    createMovesPanel().show(target);
    await open();
    expect(headings()).toEqual(["Learned after Lv 30", "Learned by Lv 30", "From a Memory Mushroom at any level", "Egg moves (from One only)", "TMs (2)", "Both Pokémon (1)", "Only from Two (1)"]);
    expect(items(0)).toEqual([`Lv 60 ${HOSTILE} One`]);
    expect(items(1)).toEqual(["Lv 5 Ember Both", "Lv 30 Bite Two"]);
    expect(items(2)).toEqual(["Fly (on evolving) One"]);
    expect(items(3)).toEqual(["Bite", "Dig", "Ember", "Fly (rare)"]);
    expect(section().querySelector("img")).toBeNull();
  });

  it("names the starter the run has to begin with, unless it is the primary itself", async () => {
    const panel = createMovesPanel();
    panel.show(target);
    await open();
    expect(section().textContent).toContain("if One started the run with you as Baby and you have");
    panel.show({ ...target, primary: "Baby" });
    expect(section().textContent).toContain("if Baby started the run with you and you have");
    panel.show({ ...target, primary: "Two", secondary: "One" });
    expect(headings().some(t => t?.startsWith("Egg moves"))).toBe(false);
  });

  it("follows a new pair or level while open, and catches up when opened later", async () => {
    const panel = createMovesPanel();
    panel.show(target);
    await open();
    panel.show({ ...target, level: 4 });
    expect(headings()[0]).toBe("Learned after Lv 4");
    expect(headings()).not.toContain("Learned by Lv 4");
    await open(false);
    panel.show({ fusedName: "Ditto", primary: "Ditto", secondary: "Ditto", level: 1 });
    await open();
    expect(headings()).toEqual(["Learned by Lv 1", "TMs"]);
    expect(section().textContent).toContain("Neither Pokémon can use any TMs.");
  });

  it("says so when the download fails, and tries again the next time it is opened", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
    createMovesPanel().show(target);
    await open();
    expect(section().textContent).toContain("Could not load the moves.");
    await open(false);
    await open();
    expect(headings()[0]).toBe("Learned after Lv 30");
  });

  it("opens from the link by the card, and scrolls once the list is there", async () => {
    createMovesPanel().show(target);
    document.getElementById("moves-link")?.click();
    expect(section().open).toBe(true);
    await settle();
    expect(headings()).toHaveLength(7);
    expect(section().scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
