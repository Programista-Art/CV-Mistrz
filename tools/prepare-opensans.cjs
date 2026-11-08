"use strict";
// Bundle static Open Sans fonts for offline CSS and PDF use.
// Usage: node tools/prepare-opensans.cjs <directory-containing-the-TTF-files>
const fs = require("node:fs");
const path = require("node:path");
const source = process.argv[2];
if (!source) throw new Error("Podaj katalog z plikami Open Sans TTF.");
const vendor = path.resolve(__dirname, "../vendor");
const destination = path.join(vendor, "fonts");
fs.mkdirSync(destination, { recursive: true });
const vfs = {};
for (const style of ["Regular", "Semibold", "Bold"]) {
  const name = "OpenSans-" + style + ".ttf";
  const bytes = fs.readFileSync(path.join(source, name));
  fs.writeFileSync(path.join(destination, name), bytes);
  if (style !== "Semibold") vfs[name] = bytes.toString("base64");
}
const fonts = {
  Roboto: {
    normal: "Roboto-Regular.ttf",
    bold: "Roboto-Medium.ttf",
    italics: "Roboto-Italic.ttf",
    bolditalics: "Roboto-MediumItalic.ttf",
  },
  OpenSans: {
    normal: "OpenSans-Regular.ttf",
    bold: "OpenSans-Bold.ttf",
    italics: "OpenSans-Regular.ttf",
    bolditalics: "OpenSans-Bold.ttf",
  },
};
fs.writeFileSync(
  path.join(vendor, "open-sans-fonts.js"),
  '/* Open Sans. Digitized data copyright 2010-2011 Google Corporation. Apache-2.0; see LICENSE-OpenSans.txt. */\n"use strict";\n' +
    "Object.assign(pdfMake.vfs, " +
    JSON.stringify(vfs) +
    ");\n" +
    "pdfMake.fonts = " +
    JSON.stringify(fonts) +
    ";\n",
);
console.log("Przygotowano lokalne fonty Open Sans do nagłówków i PDF.");
