/* Make the self-contained PDF.js distributions usable by a double-clicked HTML
 * file as classic scripts. No application or library logic is changed.
 * Usage: node tools/prepare-pdfjs.cjs /path/to/node_modules/pdfjs-dist
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const source = process.argv[2];
if (!source) throw new Error("Podaj katalog pakietu pdfjs-dist.");
const destination = path.join(__dirname, "..", "vendor");
const version = JSON.parse(
  fs.readFileSync(path.join(source, "package.json"), "utf8"),
).version;
for (const [file, globalName] of [
  ["pdf", "pdfjsLib"],
  ["pdf.worker", "pdfjsWorker"],
]) {
  let text = fs.readFileSync(path.join(source, "build", file + ".mjs"), "utf8");
  if (/^import\s/m.test(text))
    throw new Error("Dystrybucja zawiera importy statyczne: " + file);
  let exportsFound = false;
  text = text.replace(/^export \{([^}]+)\};?\s*$/m, (_, names) => {
    exportsFound = true;
    const properties = names.split(",").map((value) => {
      const parts = value.trim().split(/\s+as\s+/);
      return parts.length === 2 ? parts[1] + ": " + parts[0] : parts[0];
    });
    return "globalThis." + globalName + " = { " + properties.join(", ") + " };";
  });
  if (!exportsFound) throw new Error("Nie znaleziono eksportu w " + file);
  text = text
    .replaceAll("import.meta.url", "__pdfScriptUrl")
    .replace(/^\/\/# sourceMappingURL=.*$/gm, "");
  fs.writeFileSync(
    path.join(destination, file + ".js"),
    "/* PDF.js " +
      version +
      ", Apache-2.0. Classic-script compatibility wrapper. */\n" +
      "(function () {\nconst __pdfScriptUrl = document.currentScript.src;\n" +
      text +
      "\n})();\n",
  );
}
fs.copyFileSync(
  path.join(source, "LICENSE"),
  path.join(destination, "LICENSE-pdfjs.txt"),
);
console.log("Przygotowano lokalny PDF.js " + version + ".");
