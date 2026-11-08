"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../cv-core.js");
const W = require("../cv-workspace.js");
function populated() {
  const cv = C.empty();
  cv.personal.fullName = "Anna Nowak";
  cv.personal.email = "anna@example.com";
  cv.personal.summary = "Polski profil";
  return cv;
}
test("migracja starego CV tworzy osobną wersję angielską z kontaktem", () => {
  const project = W.normalize(populated());
  assert.equal(project.version, 3);
  assert.equal(project.documents.pl.personal.summary, "Polski profil");
  assert.equal(project.documents.en.personal.summary, "");
  assert.equal(project.documents.en.personal.email, "anna@example.com");
  project.documents.en.personal.summary = "English summary";
  assert.equal(project.documents.pl.personal.summary, "Polski profil");
  assert.deepEqual(W.normalize(JSON.parse(JSON.stringify(project))), project);
});
test("błędny projekt dwujęzyczny jest odrzucany", () => {
  const p = W.create(populated());
  for (const bad of [
    { ...p, activeLanguage: "de" },
    { ...p, version: 4 },
    { ...p, documents: { pl: p.documents.pl } },
    { ...p, name: 5 },
  ])
    assert.throws(() => W.normalize(bad));
});
test("historia grupuje pisanie, cofa, ponawia i odcina nieaktualną gałąź", () => {
  const h = new W.History({ text: "" });
  h.record({ text: "a" }, { label: "Pisanie", group: "field", now: 10 });
  h.record({ text: "abc" }, { label: "Pisanie", group: "field", now: 300 });
  assert.equal(h.entries.length, 2);
  assert.deepEqual(h.undo(), { text: "" });
  assert.deepEqual(h.redo(), { text: "abc" });
  h.record({ text: "def" }, { label: "Inne pole", group: "other", now: 400 });
  assert.equal(h.entries.length, 3);
  h.undo();
  h.record({ text: "nowa gałąź" }, { label: "Edycja", now: 500 });
  assert.equal(h.canRedo, false);
  assert.equal(h.entries.length, 3);
});
test("historia przechowuje zdjęcia bez powielania ich dla każdej litery", () => {
  const p = W.create(populated());
  p.documents.pl.photo = {
    source: "data:image/jpeg;base64,YWJj",
    data: "data:image/jpeg;base64,YWJj",
    crop: { zoom: 1, x: 0, y: 0 },
  };
  const h = new W.History(p);
  p.documents.pl.personal.summary = "Zmiana";
  h.record(p);
  assert.equal(h.assets.size, 1);
  assert.ok(!h.entries[0].packed.includes("data:image"));
  p.documents.pl.photo = null;
  h.record(p);
  assert.deepEqual(h.undo().documents.pl.photo.crop, { zoom: 1, x: 0, y: 0 });
});
test("ukrywanie sekcji zachowuje dane i nie blokuje PDF ukrytymi niepełnymi polami", () => {
  const data = populated();
  data.experience = [
    {
      ...C.newItem("experience"),
      company: "Tylko firma",
      periods: [{ start: "2024-01", end: "", current: false }],
    },
  ];
  assert.ok(C.validate(data).errors.length > 0);
  data.settings.hiddenSections = ["experience"];
  assert.deepEqual(C.validate(data).errors, []);
  assert.equal(data.experience[0].company, "Tylko firma");
  assert.ok(
    !JSON.stringify(C.buildPdfDefinition(data)).includes("Tylko firma"),
  );
  const restored = C.normalize(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(restored.settings.hiddenSections, ["experience"]);
});
test("angielski PDF ma angielskie nagłówki i present, a treść użytkownika pozostaje osobna", () => {
  const data = populated();
  data.settings.language = "en";
  data.personal.summary = "English summary";
  data.experience = [
    {
      ...C.newItem("experience"),
      title: "Engineer",
      periods: [{ start: "2024-01", end: "", current: true }],
    },
  ];
  data.languages = [
    { ...C.newItem("languages"), name: "Polish", level: "Ojczysty" },
  ];
  const text = JSON.stringify(C.buildPdfDefinition(data));
  for (const part of [
    "PROFESSIONAL SUMMARY",
    "WORK EXPERIENCE",
    "LANGUAGES",
    "01.2024 - present",
    "Native",
    "English summary",
  ])
    assert.ok(text.includes(part), part);
  assert.ok(!text.includes("DOŚWIADCZENIE ZAWODOWE"));
  assert.deepEqual(C.periodTexts(data.experience[0]), ["01.2024 - obecnie"]);
  assert.deepEqual(
    C.periodTexts({ legacyDate: "2018–obecnie", periods: [] }, "en"),
    ["2018-present"],
  );
});
test("linki i zdjęcie mogą być ukryte bez usuwania ich ze stanu", () => {
  const data = populated();
  data.personal.website = "https://portfolio.example/prace";
  data.photo = {
    source: "data:image/jpeg;base64,YWJj",
    data: "data:image/jpeg;base64,YWJj",
    crop: { zoom: 1, x: 0, y: 0 },
  };
  data.settings.hiddenSections = ["links", "photo"];
  const text = JSON.stringify(C.buildPdfDefinition(data));
  assert.ok(!text.includes("portfolio.example"));
  assert.ok(!text.includes("data:image"));
  assert.ok(data.photo);
});
