"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../cv-core.js");
const complete = () => {
  const data = C.empty();
  data.personal.fullName = "Anna Żółkiewska";
  data.personal.email = "anna@example.com";
  return data;
};

test("stare projekty zachowują wszystkie sekcje, daty i linki", () => {
  const legacy = {
    personal: {
      fullName: "Jan Nowak",
      email: "jan@example.com",
      rodo: "Moja klauzula",
    },
    photo: "",
    skills: "SQL",
    experience: [
      {
        "exp-title": "Analityk",
        "exp-company": "Firma",
        "exp-date": "01/2020 – obecnie",
        "exp-desc": "Opis",
        "exp-link": "firma.pl",
      },
    ],
    education: [
      {
        "edu-school": "Uczelnia",
        "edu-city": "Łódź",
        "edu-degree": "Magister",
        "edu-date": "2014–2019",
      },
    ],
    languages: [{ "lang-name": "Polski", "lang-level": "Native" }],
    certificates: [
      {
        "cert-name": "Certyfikat",
        "cert-issuer": "Wydawca",
        "cert-date": "2024",
        "cert-link": "cert.pl",
      },
    ],
    websites: [{ "web-label": "Portfolio", "web-url": "portfolio.pl" }],
  };
  const result = C.normalize(legacy);
  assert.equal(result.version, 2);
  assert.equal(result.photo, null);
  assert.equal(result.experience[0].legacyDate, "01/2020 - obecnie");
  assert.equal(result.experience[0].url, "firma.pl");
  assert.equal(result.education[0].degree, "Magister");
  assert.equal(result.languages[0].level, "Ojczysty");
  assert.equal(result.websites[0].url, "portfolio.pl");
  assert.equal(result.personal.rodo, "Moja klauzula");
});
test("domyślny układ ma dwie kolumny i języki przed umiejętnościami", () => {
  const data = require("./compact-fixture.cjs")();
  assert.equal(data.settings.template, "modern");
  const pdf = C.buildPdfDefinition(data);
  const side = pdf.content.find((node) => node.columns?.[1]?.stack).columns[1];
  assert.deepEqual(
    side.stack
      .filter((node) => node.headlineLevel === 1)
      .map((node) => node.text),
    ["JĘZYKI", "UMIEJĘTNOŚCI", "KOMPETENCJE MIĘKKIE"],
  );
  assert.equal(pdf.defaultStyle.fontSize, 10.5);
});
test("istniejące zapisy przechodzą na nowy układ bez utraty ustawień tekstu", () => {
  const data = complete();
  data.settings = {
    template: "classic",
    fontSize: 11,
    sectionOrder: Object.keys(C.SECTIONS).reverse(),
  };
  const updated = C.normalize(data);
  assert.equal(updated.settings.template, "modern");
  assert.equal(updated.settings.fontSize, 11);
  assert.deepEqual(
    updated.settings.sectionOrder.filter((key) =>
      ["languages", "skills", "softSkills", "certificates"].includes(key),
    ),
    ["languages", "skills", "softSkills", "certificates"],
  );
  assert.deepEqual(
    updated.settings.sectionOrder.filter(
      (key) =>
        !["languages", "skills", "softSkills", "certificates"].includes(key),
    ),
    data.settings.sectionOrder.filter(
      (key) =>
        !["languages", "skills", "softSkills", "certificates"].includes(key),
    ),
  );
  updated.settings.template = "classic";
  updated.settings.sectionOrder.reverse();
  assert.deepEqual(C.normalize(updated).settings, updated.settings);
});
test("zapis i odczyt zachowują kolejność, kilka okresów i ustawienia", () => {
  const data = complete();
  data.experience = [
    {
      ...C.newItem("experience"),
      title: "Druga rola",
      company: "Firma",
      periods: [
        { start: "2019-01", end: "2020-04", current: false },
        { start: "2024-03", end: "", current: true },
      ],
      description: "• Wynik 20%\n1. Pierwszy\n2. Drugi",
      url: "firma.pl",
    },
  ];
  data.settings = {
    ...data.settings,
    layoutRevision: 1,
    template: "modern",
    fontSize: 11,
    sectionOrder: Object.keys(C.SECTIONS).reverse(),
  };
  data.photo = {
    source: "data:image/jpeg;base64,YWJj",
    data: "data:image/jpeg;base64,YWJj",
    crop: { zoom: 1.7, x: -0.5, y: 0.3 },
  };
  assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(data))), data);
  assert.deepEqual(C.periodTexts(data.experience[0]), [
    "01.2019 - 04.2020",
    "03.2024 - obecnie",
  ]);
});
test("niepoprawny projekt jest odrzucany przed podmianą danych", () => {
  for (const bad of [
    null,
    [],
    {},
    { personal: [] },
    { personal: { fullName: 8 } },
    { version: 99, personal: {} },
    { personal: {}, experience: {} },
    { personal: {}, photo: "https://example.com/zdjecie.png" },
    { personal: {}, photo: "data:image/svg+xml;base64,YWJj" },
  ])
    assert.throws(() => C.normalize(bad));
  const bad = complete();
  bad.experience = [
    { ...C.newItem("experience"), periods: [{ start: "2020-25" }] },
  ];
  assert.throws(() => C.normalize(bad));
  assert.throws(() =>
    C.normalize({ ...complete(), experience: Array(101).fill({}) }),
  );
});
test("import bez zdjęcia usuwa zdjęcie poprzedniej osoby", () => {
  const data = complete();
  data.photo = {
    source: "data:image/jpeg;base64,YWJj",
    data: "data:image/jpeg;base64,YWJj",
    crop: { zoom: 1, x: 0, y: 0 },
  };
  const next = C.normalize({ personal: { fullName: "Nowa osoba" }, photo: "" });
  assert.equal(next.photo, null);
  assert.equal(next.personal.email, "");
});
test("URL dopuszcza tylko poprawne strony http/https", () => {
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,hi",
    "file:///C:/plik",
    'example.com" onclick="alert(1)',
    "https://user:pass@example.com",
    "https://example.com/\nhi",
    "https:\\evil.com",
    "ftp://example.com",
    "not-a-url",
  ])
    assert.equal(C.normalizeUrl(value), "", value);
  assert.equal(
    C.normalizeUrl("example.com/portfolio"),
    "https://example.com/portfolio",
  );
  assert.equal(C.normalizeUrl("http://example.com"), "http://example.com/");
});
test("walidacja blokuje puste CV i błędne daty, ale firma jest opcjonalna", () => {
  assert.equal(C.validate(C.empty()).errors.length, 2);
  const data = complete();
  data.experience = [
    {
      ...C.newItem("experience"),
      title: "Rola",
      periods: [{ start: "2024-01", end: "2023-01", current: false }],
    },
  ];
  assert.ok(!C.validate(data).errors.some((e) => e.includes("firma")));
  assert.ok(C.validate(data).errors.some((e) => e.includes("wcześniejszy")));
  data.experience[0].company = "Firma";
  data.experience[0].periods[0].current = true;
  assert.deepEqual(C.validate(data).errors, []);
});
test("puste pozycje są pomijane bez ostrzeżeń i nie blokują stanowiska bez firmy", () => {
  const data = complete();
  data.experience = [
    C.newItem("experience"),
    { ...C.newItem("experience"), title: "Samodzielny specjalista" },
  ];
  data.certificates = [C.newItem("certificates")];
  assert.deepEqual(C.validate(data), { errors: [], warnings: [] });
  const text = JSON.stringify(C.buildPdfDefinition(data));
  assert.ok(text.includes("Samodzielny specjalista"));
  assert.ok(!text.includes("CERTYFIKATY"));
  assert.ok(!text.includes("Uzupełnij nazwę"));
});
test("nowe i stare zakresy dat używają wyłącznie krótkiego myślnika", () => {
  const item = {
    legacyDate: "2010–2015, 2016—2018",
    periods: [
      { start: "2020-01", end: "2021-02", current: false },
      { start: "2024-03", end: "", current: true },
    ],
  };
  assert.deepEqual(C.periodTexts(item), [
    "2010-2015, 2016-2018",
    "01.2020 - 02.2021",
    "03.2024 - obecnie",
  ]);
});
test("mieszane opisy stają się akapitami, punktami i numeracją", () => {
  const blocks = C.parseDescription(
    "Akapit\n• Wynik A\n- Wynik B\n3. Trzeci krok\n4. Czwarty krok\nZakończenie",
  );
  assert.deepEqual(blocks, [
    { type: "text", text: "Akapit" },
    { type: "ul", items: ["Wynik A", "Wynik B"] },
    { type: "ol", items: ["Trzeci krok", "Czwarty krok"], start: 3 },
    { type: "text", text: "Zakończenie" },
  ]);
});
test("oba szablony eksportują te same dane i wszystkie linki", () => {
  const data = complete();
  data.websites = [
    {
      ...C.newItem("websites"),
      label: "Dodatkowy link",
      url: "https://portfolio.example/projekt",
    },
  ];
  data.experience = [
    {
      ...C.newItem("experience"),
      title: "Analityk",
      company: "Firma",
      url: "https://firma.example/praca",
      periods: [
        { start: "2010-01", end: "2012-02", current: false },
        { start: "2018-03", end: "", current: true },
      ],
    },
  ];
  data.certificates = [
    {
      ...C.newItem("certificates"),
      name: "Certyfikat",
      url: "https://cert.example/123",
    },
  ];
  data.skills = "SQL, Excel\nPower BI";
  data.personal.rodo = "Długa klauzula ".repeat(100);
  for (const template of ["classic", "modern"]) {
    data.settings.template = template;
    const pdf = C.buildPdfDefinition(data),
      text = JSON.stringify(pdf);
    for (const value of [
      "portfolio.example/projekt",
      "firma.example/praca",
      "cert.example/123",
      "01.2010 - 02.2012",
      "03.2018 - obecnie",
    ])
      assert.ok(text.includes(value));
    assert.ok(!text.includes("SŁOWA KLUCZOWE"));
    assert.ok(!text.includes("atsKeywords"));
    assert.equal(pdf.content.at(-1).text, data.personal.rodo.trim());
    assert.equal(pdf.footer(1, 2).text, "1 / 2");
  }
});
test("puste wiersze nie są eksportowane, nazwy plików są bezpieczne", () => {
  const data = complete();
  data.experience.push(C.newItem("experience"));
  assert.ok(
    !JSON.stringify(C.buildPdfDefinition(data)).includes(
      "DOŚWIADCZENIE ZAWODOWE",
    ),
  );
  assert.equal(C.filename("Anna / Nowak: test?"), "Anna_Nowak_test_CV");
  assert.deepEqual(C.splitSkills("SQL, Excel\nSQL,  Power BI"), [
    "SQL",
    "Excel",
    "Power BI",
  ]);
});
