import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The page's code is split into small modules. These checks keep that tidy: only main.ts wires the pieces together,
// and no module imports another in a circle (a circle makes the load order matter, which is how things break quietly).
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(dir, entry.name)) : entry.name.endsWith(".ts") ? [join(dir, entry.name)] : [],
  );

const graph = new Map<string, string[]>();
for (const file of files(SRC)) {
  const name = relative(SRC, file).replace(/\.ts$/, "");
  // `import ... from "./x.js"`, `export ... from "./x.js"` and a bare `import "./x.js"`.
  const found = [...readFileSync(file, "utf8").matchAll(/^(?:import|export)\b[^;]*?\bfrom\s+"(\.[^"]+)"|^import\s+"(\.[^"]+)"/gms)];
  const imports = found.map(m => relative(SRC, resolve(dirname(file), (m[1] ?? m[2] ?? "").replace(/\.js$/, ""))));
  graph.set(name, imports);
}

describe("module structure", () => {
  it("finds the modules and their imports", () => {
    expect(graph.has("main")).toBe(true);
    expect(graph.get("main")).toContain("partnerPanel");
    expect(graph.get("partnerPanel")).toContain("dom");
  });

  it("has no module that imports main.ts", () => {
    for (const [name, imports] of graph) if (name !== "main") expect(imports, name).not.toContain("main");
  });

  it("only imports files that exist", () => {
    for (const [name, imports] of graph) for (const target of imports) expect(graph.has(target), `${name} imports ${target}`).toBe(true);
  });

  it("has no circular imports", () => {
    const visiting = new Set<string>();
    const done = new Set<string>();
    const visit = (name: string, path: string[]) => {
      if (done.has(name)) return;
      expect(visiting.has(name), `circular import: ${[...path, name].join(" -> ")}`).toBe(false);
      visiting.add(name);
      for (const next of graph.get(name) ?? []) visit(next, [...path, name]);
      visiting.delete(name);
      done.add(name);
    };
    for (const name of graph.keys()) visit(name, []);
  });
});

describe("narrow screens", () => {
  it("draws the stat labels that the partner list writes, so the table can become cards instead of scrolling sideways", () => {
    // The panel puts a data-label on each stat cell only for this layout. The rules were once removed by accident.
    const css = readFileSync(resolve(SRC, "../style.css"), "utf8");
    const narrow = css.slice(css.indexOf("@media(max-width:700px)"));
    expect(css).toContain("@media(max-width:700px)");
    expect(narrow).toMatch(/table\.partners tr\.prow\{display:grid/);
    expect(narrow).toContain("content:attr(data-label)");
  });
});
