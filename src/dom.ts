import type { PokemonType } from "./types.js";

// Small helpers shared by the page's code. They only touch the document when called, never when loaded.

export const COLORS: Record<PokemonType, string> = {
  Normal: "#8a8a72", Fire: "#e2622a", Water: "#4a7fd6", Electric: "#c9a010",
  Grass: "#4f9a3c", Ice: "#5aa9a9", Fighting: "#a5302a", Poison: "#8d3a9a",
  Ground: "#b8935a", Flying: "#7a70d6", Psychic: "#d63f74", Bug: "#829412",
  Rock: "#94802a", Ghost: "#65508a", Dragon: "#5b2fd0", Dark: "#5a463a",
  Steel: "#6d6d8a", Fairy: "#c96a8a",
};

/** The element with this id. Throws if the page does not have it. */
export function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

/** Numbers as the page shows them, with thousands separators. */
export const fmt = (n: number) => n.toLocaleString("en-US");

/** Creates an element whose text is set with textContent (never parsed as HTML). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function marker(className: string, title: string, position: string): HTMLSpanElement {
  const node = h("span", className);
  node.title = title;
  node.style.setProperty("--pos", position);
  return node;
}

const CONTROL_KEYS = new Set([
  "Backspace", "Delete", "Tab", "Enter", "Escape",
  "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End",
]);

/** Block every key except 0-9 (and editing/navigation keys) from reaching the box. */
export function restrictToDigits(input: HTMLInputElement): void {
  input.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || CONTROL_KEYS.has(e.key)) return;
    if (e.key.length === 1 && !/[0-9]/.test(e.key)) e.preventDefault();
  });
  // Covers on-screen keyboards, where keydown does not report the real key.
  input.addEventListener("beforeinput", e => {
    if (e.data && /\D/.test(e.data)) e.preventDefault();
  });
  // Pasted text keeps digits only.
  input.addEventListener("paste", e => {
    e.preventDefault();
    const digits = (e.clipboardData?.getData("text") ?? "").replace(/\D/g, "");
    if (digits) {
      input.value = digits;
      input.dispatchEvent(new Event("input"));
    }
  });
}
