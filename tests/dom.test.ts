// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { COLORS, el, fmt, h, marker, restrictToDigits } from "../src/dom.js";

const TYPES = [
  "Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Ground",
  "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy",
] as const;

describe("el", () => {
  beforeEach(() => { document.body.innerHTML = `<input id="box">`; });

  it("returns the element with that id", () => {
    expect(el<HTMLInputElement>("box")).toBe(document.getElementById("box"));
  });

  it("throws, naming the id, when the page does not have it", () => {
    expect(() => el("nope")).toThrow("Missing element #nope");
  });
});

describe("fmt", () => {
  it("adds thousands separators", () => {
    expect(fmt(1234567)).toBe("1,234,567");
    expect(fmt(999)).toBe("999");
  });
});

describe("h", () => {
  it("sets the class and the text", () => {
    const node = h("p", "hint", "Hello");
    expect(node.tagName).toBe("P");
    expect(node.className).toBe("hint");
    expect(node.textContent).toBe("Hello");
  });

  it("leaves the class and text unset when not given", () => {
    const node = h("div");
    expect(node.className).toBe("");
    expect(node.textContent).toBe("");
  });

  it("keeps an empty string as the text, and never parses markup", () => {
    expect(h("span", undefined, "").textContent).toBe("");
    const node = h("span", undefined, `<img src=x onerror="alert(1)">`);
    expect(node.children).toHaveLength(0);
    expect(node.textContent).toBe(`<img src=x onerror="alert(1)">`);
  });
});

describe("marker", () => {
  it("sets the class, the hover title and the position", () => {
    const node = marker("tick p", "Charizard: 84", "33%");
    expect(node.className).toBe("tick p");
    expect(node.title).toBe("Charizard: 84");
    expect(node.style.getPropertyValue("--pos")).toBe("33%");
  });
});

describe("COLORS", () => {
  it("has a colour for every type", () => {
    for (const type of TYPES) expect(COLORS[type]).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(COLORS).sort()).toEqual([...TYPES].sort());
  });
});

describe("restrictToDigits", () => {
  const box = () => {
    const input = document.createElement("input");
    restrictToDigits(input);
    return input;
  };
  const key = (input: HTMLInputElement, init: KeyboardEventInit) => {
    const event = new KeyboardEvent("keydown", { cancelable: true, ...init });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("lets digits through and blocks other characters", () => {
    const input = box();
    for (const k of ["0", "5", "9"]) expect(key(input, { key: k })).toBe(false);
    for (const k of ["a", "-", ".", "e", " "]) expect(key(input, { key: k })).toBe(true);
  });

  it("lets editing and navigation keys through", () => {
    const input = box();
    for (const k of ["Backspace", "Delete", "Tab", "Enter", "Escape", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]) {
      expect(key(input, { key: k })).toBe(false);
    }
  });

  it("lets other named keys through, such as Shift and F5", () => {
    const input = box();
    for (const k of ["Shift", "F5", "CapsLock"]) expect(key(input, { key: k })).toBe(false);
  });

  it("lets shortcuts like Ctrl+V and Cmd+A through", () => {
    const input = box();
    expect(key(input, { key: "v", ctrlKey: true })).toBe(false);
    expect(key(input, { key: "a", metaKey: true })).toBe(false);
    expect(key(input, { key: "x", altKey: true })).toBe(false);
  });

  it("blocks non-digit text from on-screen keyboards", () => {
    const input = box();
    const typed = (data: string) => {
      const event = new Event("beforeinput", { cancelable: true }) as Event & { data: string };
      event.data = data;
      input.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(typed("7")).toBe(false);
    expect(typed("x")).toBe(true);
    expect(typed("1a")).toBe(true);
  });

  it("keeps only the digits of pasted text and reports the change", () => {
    const input = box();
    let inputs = 0;
    input.addEventListener("input", () => inputs++);
    const paste = (text: string) => {
      const event = new Event("paste", { cancelable: true }) as Event & { clipboardData: { getData: () => string } };
      event.clipboardData = { getData: () => text };
      input.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(paste("a1b2 c3")).toBe(true);
    expect(input.value).toBe("123");
    expect(inputs).toBe(1);
    input.value = "9";
    paste("no digits");
    expect(input.value).toBe("9"); // nothing to keep, so the box is left alone
    expect(inputs).toBe(1);
  });
});
