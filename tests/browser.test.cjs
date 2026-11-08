"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const output = path.resolve(__dirname, "../tmp/pdfs");
const results = [];
function checked(name, condition = true) {
  assert.ok(condition, name);
  results.push(name);
  console.log("OK:", name);
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CV_BROWSER_PATH
      ? { executablePath: process.env.CV_BROWSER_PATH }
      : { channel: "chrome" }),
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1080 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [],
    requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  const ready = () =>
    page.waitForFunction(
      () =>
        session.buffer &&
        session.bufferKey === JSON.stringify(model) &&
        document.querySelector("#pdfPages").getAttribute("aria-busy") ===
          "false",
      null,
      { timeout: 45000 },
    );
  const snapshot = () => page.evaluate(() => structuredClone(model));
  const setModel = async (data) => {
    await page.evaluate((data) => {
      model = Core.normalize(data);
      renderEditor();
      changed();
    }, data);
    await ready();
  };
  const pdfText = () =>
    page.evaluate(async () => {
      const pages = [],
        links = [],
        outOfBounds = [],
        orphans = [],
        itemTitles = [];
      const labels = Object.values(Core.SECTIONS).flatMap((label) => [
        label,
        label.toLocaleUpperCase("pl-PL"),
      ]);
      const margins = Core.buildPdfDefinition(model).pageMargins;
      for (let i = 1; i <= session.pdf.numPages; i++) {
        const page = await session.pdf.getPage(i),
          text = await page.getTextContent();
        const items = text.items.filter(
          (item) => typeof item.str === "string" && item.str.trim(),
        );
        pages.push(items.map((item) => item.str).join(" "));
        itemTitles.push(items.map((item) => item.str));
        (await page.getAnnotations()).forEach((annotation) => {
          if (annotation.url) links.push(annotation.url);
        });
        for (const item of items) {
          const x = item.transform[4],
            y = item.transform[5];
          if (
            x < margins[0] - 2 ||
            x + item.width > 595.28 - margins[2] + 2 ||
            y < 12 ||
            y > 841.89 - margins[1] + 4
          )
            outOfBounds.push({
              page: i,
              text: item.str,
              x,
              y,
              width: item.width,
            });
        }
        const body = items.filter((item) => !/^\d+ \/ \d+$/.test(item.str));
        if (labels.includes(body.at(-1)?.str))
          orphans.push({ page: i, text: body.at(-1).str });
      }
      const orphanItemHeaders = [];
      for (const kind of ["experience", "activities", "projects"])
        for (const item of model[kind]) {
          const first = Core.parseDescription(item.description || "")[0];
          if (!first) continue;
          const introduction = (first.text || first.items[0]).slice(0, 30);
          const page = itemTitles.findIndex((titles) =>
            titles.includes(item.title),
          );
          if (page >= 0 && !pages[page].includes(introduction))
            orphanItemHeaders.push(item.title);
        }
      return { pages, links, outOfBounds, orphans, orphanItemHeaders };
    });
  const pageImage = async (index, name) => {
    const png = await page
      .locator(".pdf-page canvas")
      .nth(index)
      .evaluate((canvas) => canvas.toDataURL("image/png").split(",")[1]);
    await fs.writeFile(
      path.join(output, name + ".png"),
      Buffer.from(png, "base64"),
    );
  };
  const exportPdf = async (name) => {
    await ready();
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#btnDownloadPDF").click();
    const download = await downloadPromise;
    const target = path.join(output, name + ".pdf");
    await download.saveAs(target);
    const expected = Buffer.from(
      await page.evaluate(() => Array.from(session.buffer)),
    );
    const actual = await fs.readFile(target);
    assert.match(
      actual.toString("latin1"),
      /\/BaseFont\s+\/[^\s/]*OpenSans/,
      "Nagłówki muszą mieć osadzony Open Sans",
    );
    assert.match(
      actual.toString("latin1"),
      /\/BaseFont\s+\/[^\s/]*Roboto/,
      "Tekst główny musi zachować osadzony font Roboto",
    );
    assert.deepEqual(
      actual,
      expected,
      "Eksport powinien zawierać dokładnie bajty widoczne w podglądzie",
    );
    return pdfText();
  };
  try {
    await page.goto(
      pathToFileURL(path.resolve(__dirname, "../index.html")).href,
    );
    await ready();
    checked("Podgląd PDF działa po otwarciu index.html z dysku");
    const themeBefore = await page.evaluate(() => ({
      model: JSON.stringify(model),
      revision: session.revision,
      bytes: Array.from(session.buffer),
    }));
    await page.locator("#btnThemeToggle").click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    const darkTheme = await page.evaluate(() => {
      const canvas = document.querySelector(".pdf-page canvas");
      return {
        body: getComputedStyle(document.body).backgroundColor,
        panel: getComputedStyle(document.querySelector(".editor-sidebar"))
          .backgroundColor,
        input: getComputedStyle(document.querySelector("#fullName"))
          .backgroundColor,
        paper: getComputedStyle(document.querySelector(".pdf-page"))
          .backgroundColor,
        pixel: Array.from(
          canvas.getContext("2d").getImageData(0, 0, 1, 1).data,
        ),
        model: JSON.stringify(model),
        revision: session.revision,
        bytes: Array.from(session.buffer),
      };
    });
    assert.equal(darkTheme.body, "rgb(11, 13, 18)");
    assert.equal(darkTheme.panel, "rgb(18, 22, 29)");
    assert.equal(darkTheme.input, "rgb(21, 26, 35)");
    assert.equal(darkTheme.paper, "rgb(255, 255, 255)");
    assert.deepEqual(darkTheme.pixel, [255, 255, 255, 255]);
    assert.deepEqual(
      {
        model: darkTheme.model,
        revision: darkTheme.revision,
        bytes: darkTheme.bytes,
      },
      themeBefore,
    );
    checked(
      "Ciemny motyw zmienia interfejs, zachowując biały papier i identyczny PDF",
    );
    await page.reload();
    await ready();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    await page.locator("#btnThemeToggle").click();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    await page.reload();
    await ready();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    checked("Jasny i ciemny motyw są zapamiętywane po odświeżeniu");
    assert.equal(await page.locator("#validationPanel").count(), 0);
    checked("Panel z komunikatami przed pobraniem jest usunięty");
    assert.equal((await snapshot()).settings.template, "modern");
    await page.locator("#template").selectOption("classic");
    await page.locator("#btnDownloadPDF").click();
    checked(
      "Puste CV jest blokowane przy pobieraniu",
      (await page.locator("#notification").textContent()).includes(
        "nie został pobrany",
      ),
    );
    await page.locator("#fullName").fill("Anna Żółkiewska");
    await page.locator("#email").fill("anna@example.com");
    await page.locator("#jobTitle").fill("Specjalistka ds. projektów");
    await page
      .locator("#summary")
      .fill("Zażółć gęślą jaźń. Wdrażam usprawnienia i mierzę ich efekty.");
    await page.locator("#website").fill("https://portfolio.example/anna");
    await page.locator("#skills").fill("Excel, SQL, Power BI");
    await page.locator("#softSkills").fill("Negocjacje, zarządzanie zespołem");
    await page.locator('[data-add="languages"]').click();
    await page
      .locator('#languagesContainer [data-field="name"]')
      .fill("Angielski");
    const cards = page.locator("#experienceContainer > .dynamic-item");
    for (let i = 1; i <= 3; i++) {
      await page.locator('[data-add="experience"]').click();
      const card = cards.nth(i - 1);
      await card.locator('[data-field="title"]').fill("Stanowisko " + i);
      if (i !== 2)
        await card.locator('[data-field="company"]').fill("Firma " + i);
      await card
        .locator('[data-field="description"]')
        .fill("• Zwiększyłam sprzedaż o 20%.\n• Wdrożyłam nowy proces.");
    }
    await cards
      .nth(0)
      .locator('[data-field="url"]')
      .fill("https://firma.example/projekt");
    await cards.nth(0).locator('[data-action="add-period"]').click();
    let first = cards.nth(0);
    await first
      .locator('[data-period="0"] [data-field="start"]')
      .fill("2019-01");
    await first.locator('[data-period="0"] [data-field="end"]').fill("2020-04");
    await first.locator('[data-action="add-period"]').click();
    first = cards.nth(0);
    await first
      .locator('[data-period="1"] [data-field="start"]')
      .fill("2024-03");
    await first.locator('[data-period="1"] [data-field="current"]').check();
    checked(
      "Kilka okresów zatrudnienia i opcja obecnie działają",
      (await snapshot()).experience[0].periods.length === 2,
    );
    await cards.nth(2).locator('[data-action="up"]').click();
    assert.deepEqual(
      (await snapshot()).experience.map((item) => item.title),
      ["Stanowisko 1", "Stanowisko 3", "Stanowisko 2"],
    );
    checked("Stanowiska można sortować strzałkami");
    await page.setViewportSize({ width: 1440, height: 2600 });
    await cards.first().scrollIntoViewIfNeeded();
    const source = await cards.last().locator(".drag-handle").boundingBox(),
      target = await cards.first().boundingBox();
    assert.ok(source && target);
    await page.mouse.move(
      source.x + source.width / 2,
      source.y + source.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(target.x + 35, target.y + 8, { steps: 15 });
    await page.mouse.up();
    assert.deepEqual(
      (await snapshot()).experience.map((item) => item.title),
      ["Stanowisko 2", "Stanowisko 1", "Stanowisko 3"],
    );
    checked("Przeciąganie stanowiska myszką zmienia kolejność");
    await page.setViewportSize({ width: 1440, height: 1080 });
    const desc = cards.first().locator("textarea");
    await desc.fill("Wynik pierwszy\nWynik drugi");
    await desc.selectText();
    await cards.first().locator('[data-action="bullets"]').click();
    assert.equal(await desc.inputValue(), "• Wynik pierwszy\n• Wynik drugi");
    await desc.focus();
    await desc.press("End");
    await desc.press("Enter");
    await page.keyboard.type("Wynik trzeci");
    assert.ok((await desc.inputValue()).includes("• Wynik trzeci"));
    checked("Punkty w opisie i kontynuacja listy klawiszem Enter");
    await page.locator('[data-add="websites"]').click();
    await page
      .locator('#websitesContainer [data-field="label"]')
      .fill("Dodatkowe portfolio");
    await page
      .locator('#websitesContainer [data-field="url"]')
      .fill("https://dodatkowe.example/projekty");
    await page.locator('[data-add="certificates"]').click();
    await page
      .locator('#certificatesContainer [data-field="name"]')
      .fill("Certyfikat SQL");
    await page
      .locator('#certificatesContainer [data-field="url"]')
      .fill("https://cert.example/123");
    await page.locator('[data-add="projects"]').click();
    await page
      .locator('#projectsContainer [data-field="title"]')
      .fill("Projekt optymalizacji");
    await page
      .locator('#projectsContainer [data-field="url"]')
      .fill("https://projekt.example/456");
    const photo = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 900;
      c.height = 1200;
      const x = c.getContext("2d");
      x.fillStyle = "#246452";
      x.fillRect(0, 0, 900, 1200);
      x.fillStyle = "#e9b080";
      x.fillRect(300, 250, 300, 450);
      x.fillStyle = "#284b85";
      x.fillRect(150, 720, 600, 480);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.locator("#photoUpload").setInputFiles({
      name: "portrait.png",
      mimeType: "image/png",
      buffer: Buffer.from(photo, "base64"),
    });
    await page.locator("#cropDialog").waitFor({ state: "visible" });
    await page.locator("#cropZoom").evaluate((input) => {
      input.value = "1.8";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.locator("#cropX").evaluate((input) => {
      input.value = ".5";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.locator("#btnCenterCrop").click();
    assert.deepEqual(await page.evaluate(() => session.crop.values), {
      zoom: 1.8,
      x: 0,
      y: 0,
    });
    checked("Centrowanie zdjęcia zachowuje wybrane powiększenie");
    const crop = await page.locator("#cropCanvas").boundingBox();
    await page.mouse.move(crop.x + crop.width / 2, crop.y + crop.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      crop.x + crop.width / 2 + 25,
      crop.y + crop.height / 2 - 20,
      { steps: 5 },
    );
    await page.mouse.up();
    await page.locator("#btnApplyCrop").click();
    const withPhoto = await snapshot();
    checked(
      "Kadrowanie, przesuwanie i powiększanie zdjęcia",
      withPhoto.photo.crop.zoom === 1.8 &&
        (withPhoto.photo.crop.x !== 0 || withPhoto.photo.crop.y !== 0) &&
        withPhoto.photo.data.startsWith("data:image/jpeg;"),
    );
    const dimensions = await page.evaluate(async () => {
      const image = await loadImage(model.photo.data);
      return [image.naturalWidth, image.naturalHeight];
    });
    assert.deepEqual(dimensions, [600, 800]);
    const savePromise = page.waitForEvent("download");
    await page.locator("#btnSaveCV").click();
    const saved = await savePromise;
    const savedPath = path.join(output, "roundtrip.json");
    await saved.saveAs(savedPath);
    const savedProject = JSON.parse(await fs.readFile(savedPath, "utf8"));
    assert.equal(savedProject.kind, "cv-mistrz-project");
    const savedData = savedProject.documents.pl;
    checked(
      "Zapis projektu zachowuje kolejność, okresy i kadr",
      savedData.experience[1].periods.length === 2 &&
        savedData.photo.crop.zoom === 1.8,
    );
    const sectionButton = page.locator(
      '[data-section="projects"] [data-action="up"]',
    );
    await sectionButton.click();
    checked(
      "Kolejność sekcji można zmieniać",
      (await snapshot()).settings.sectionOrder.indexOf("projects") < 3,
    );
    await ready();
    const classic = await exportPdf("classic");
    const fullText = classic.pages.join(" ");
    for (const text of [
      "Anna Żółkiewska",
      "Zażółć gęślą jaźń",
      "01.2019",
      "04.2020",
      "03.2024",
      "obecnie",
      "Wynik trzeci",
      "Certyfikat SQL",
    ])
      assert.ok(fullText.includes(text), "Brak tekstu w PDF: " + text);
    for (const url of [
      "https://portfolio.example/anna",
      "https://dodatkowe.example/projekty",
      "https://firma.example/projekt",
      "https://cert.example/123",
      "https://projekt.example/456",
    ])
      assert.ok(classic.links.includes(url), "Brak klikalnego linku: " + url);
    assert.deepEqual(classic.outOfBounds, []);
    assert.deepEqual(classic.orphans, []);
    assert.deepEqual(classic.orphanItemHeaders, []);
    checked(
      "Klasyczny PDF: polskie znaki, wszystkie daty, linki i treść bez przycięć",
    );
    const employmentPositions = await page.evaluate(async () => {
      const items = [];
      for (let i = 1; i <= session.pdf.numPages; i++) {
        const page = await session.pdf.getPage(i);
        items.push(...(await page.getTextContent()).items);
      }
      return ["Stanowisko 1", "01.2019 - 04.2020", "03.2024 - obecnie"].map(
        (text) => {
          const item = items.find((item) => item.str === text);
          return (
            item && {
              x: item.transform[4],
              y: item.transform[5],
              width: item.width,
            }
          );
        },
      );
    });
    const [role, firstPeriod, secondPeriod] = employmentPositions;
    assert.ok(role && firstPeriod && secondPeriod);
    assert.ok(firstPeriod.x > role.x + role.width + 8);
    assert.ok(Math.abs(firstPeriod.y - role.y) < 5);
    assert.ok(secondPeriod.y < firstPeriod.y);
    assert.ok(
      Math.abs(
        firstPeriod.x + firstPeriod.width - secondPeriod.x - secondPeriod.width,
      ) < 1,
    );
    checked(
      "Okresy zatrudnienia są po prawej, na wysokości nagłówka stanowiska",
    );
    const fixedBefore = await page.evaluate(() => ({
      editor: document.querySelector(".sidebar-header").getBoundingClientRect()
        .top,
      preview: document
        .querySelector(".preview-toolbar")
        .getBoundingClientRect().top,
      footer: document.querySelector(".sidebar-footer").getBoundingClientRect()
        .bottom,
    }));
    await page.locator("#cvForm").evaluate((node) => {
      node.scrollTop = 0;
    });
    const formBox = await page.locator("#cvForm").boundingBox();
    await page.mouse.move(formBox.x + 3, formBox.y + formBox.height / 2);
    await page.mouse.wheel(0, 1200);
    await page.waitForFunction(
      () => document.querySelector("#cvForm").scrollTop > 0,
    );
    const pdfBox = await page.locator("#pdfPages").boundingBox();
    await page.mouse.move(pdfBox.x + 3, pdfBox.y + pdfBox.height / 2);
    await page.mouse.wheel(0, 1200);
    await page.waitForFunction(
      () => document.querySelector("#pdfPages").scrollTop > 0,
    );
    const fixedAfter = await page.evaluate(() => ({
      editor: document.querySelector(".sidebar-header").getBoundingClientRect()
        .top,
      preview: document
        .querySelector(".preview-toolbar")
        .getBoundingClientRect().top,
      footer: document.querySelector(".sidebar-footer").getBoundingClientRect()
        .bottom,
    }));
    assert.deepEqual(fixedAfter, fixedBefore);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight + 1,
      ),
    );
    assert.ok(await page.locator("#btnDownloadPDF").isVisible());
    checked(
      "Strona nie przewija się; formularz i PDF mają osobne przewijanie, a menu zostaje na miejscu",
    );
    for (let i = 0; i < classic.pages.length; i++)
      await pageImage(i, "classic-page-" + (i + 1));
    await page.screenshot({ path: path.join(output, "editor-desktop.png") });
    await page.locator("#template").selectOption("modern");
    await ready();
    const modern = await exportPdf("modern");
    for (const url of classic.links) assert.ok(modern.links.includes(url));
    assert.deepEqual(modern.outOfBounds, []);
    checked("Szablon dwukolumnowy zachowuje wszystkie informacje i linki");
    const positions = await page.evaluate(async () => {
      const text = await (await session.pdf.getPage(1)).getTextContent();
      return ["JĘZYKI", "UMIEJĘTNOŚCI", "KOMPETENCJE MIĘKKIE"].map((label) => {
        const item = text.items.find((item) => item.str === label);
        return item && { x: item.transform[4], y: item.transform[5] };
      });
    });
    assert.ok(positions.every((position) => position && position.x > 350));
    assert.ok(
      positions[0].y > positions[1].y && positions[1].y > positions[2].y,
    );
    checked("Po prawej: języki obce, umiejętności, kompetencje miękkie");
    for (let i = 0; i < modern.pages.length; i++)
      await pageImage(i, "modern-page-" + (i + 1));
    const modernDates = await page.evaluate(async () => {
      const items = (await (await session.pdf.getPage(1)).getTextContent())
        .items;
      const title = items.find((item) => item.str === "Stanowisko 1");
      const date = items.find((item) => item.str === "01.2019 - 04.2020");
      return (
        title &&
        date && {
          titleX: title.transform[4],
          titleY: title.transform[5],
          dateX: date.transform[4],
          dateY: date.transform[5],
        }
      );
    });
    assert.ok(
      modernDates &&
        modernDates.dateX > modernDates.titleX &&
        Math.abs(modernDates.titleY - modernDates.dateY) < 5,
    );
    const previousModel = await snapshot();
    await setModel(require("./compact-fixture.cjs")());
    const compact = await pdfText();
    assert.equal(
      compact.pages.length,
      1,
      "CV z trzema stanowiskami powinno mieścić się na jednej stronie",
    );
    assert.deepEqual(compact.outOfBounds, []);
    assert.deepEqual(compact.orphans, []);
    assert.deepEqual(compact.orphanItemHeaders, []);
    const compactText = compact.pages[0];
    assert.ok(compactText.includes("DOŚWIADCZENIE ZAWODOWE"));
    assert.ok(compactText.includes("EDUKACJA"));
    assert.ok(compactText.includes("JĘZYKI"));
    assert.ok(!compactText.includes("JĘZYKI OBCE"));
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(
        () =>
          document.fonts.check('700 16px "Open Sans"') &&
          [...document.querySelectorAll("h1,h2,h3")].every((node) =>
            getComputedStyle(node).fontFamily.includes("Open Sans"),
          ),
      ),
    );
    checked(
      "Wielkie litery w nagłówkach, nazwa JĘZYKI i osadzony Open Sans w PDF",
    );
    for (const fragment of [
      "administracji 3",
      "realizacji zamówień",
      "Uniwersytet Warszawski",
      "Angielski",
      "Niemiecki",
      "Wyrażam zgodę",
    ])
      assert.ok(compactText.includes(fragment), fragment);
    assert.equal((await snapshot()).settings.fontSize, 10.5);
    await pageImage(0, "compact-one-page");
    await page.locator("#btnThemeToggle").click();
    await page.locator("#cvForm").evaluate((node) => {
      node.scrollTop = 0;
    });
    await page.locator("#pdfPages").evaluate((node) => {
      node.scrollTop = 0;
    });
    await page.screenshot({ path: path.join(output, "editor-dark.png") });
    await page.locator("#btnThemeToggle").click();
    checked(
      "CV z trzema stanowiskami i edukacją mieści się na jednej stronie bez obcinania tekstu",
    );
    await setModel(previousModel);
    const before = await snapshot();
    await page.reload();
    await ready();
    const restored = await snapshot();
    assert.deepEqual(restored.experience, before.experience);
    assert.deepEqual(restored.photo.crop, before.photo.crop);
    checked("Automatyczny zapis przywraca pozycje i kadr po odświeżeniu");
    await page.locator("#btnClearDraft").click();
    await page.locator("#jobTitle").fill("Zmieniony nagłówek");
    assert.equal(
      await page.evaluate(() => localStorage.getItem(DRAFT_KEY)),
      null,
    );
    checked("Usunięty zapis roboczy nie odtwarza się przy kolejnych zmianach");
    await page.locator("#loadFile").setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"personal":[],"experience":{}}'),
    });
    assert.equal((await snapshot()).personal.fullName, "Anna Żółkiewska");
    checked("Uszkodzony import nie niszczy bieżącego CV");
    const legacy = {
      personal: { fullName: "Nowa Osoba", email: "nowa@example.com" },
      photo: "",
      experience: [
        {
          "exp-title": "Stare stanowisko",
          "exp-company": "Stara firma",
          "exp-date": "2018–2020",
          "exp-desc": "Opis",
        },
      ],
    };
    await page.locator("#loadFile").setInputFiles({
      name: "legacy.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(legacy)),
    });
    await page.locator("#confirmDialog").waitFor({ state: "visible" });
    await page.locator("#btnConfirmAccept").click();
    await ready();
    const imported = await snapshot();
    checked(
      "Stary JSON jest obsługiwany, a zdjęcie poprzedniej osoby znika",
      imported.photo === null &&
        imported.experience[0].legacyDate === "2018-2020",
    );
    const long = await page.evaluate(() => {
      const data = Core.empty();
      data.personal.fullName = "Jan Długie CV";
      data.personal.email = "jan@example.com";
      data.personal.rodo = "Moja klauzula — zażółć gęślą jaźń. ".repeat(180);
      data.experience = Array.from({ length: 18 }, (_, index) => ({
        ...Core.newItem("experience"),
        title: "Stanowisko testowe " + (index + 1),
        company: "Firma testowa",
        periods: [
          { start: "2010-01", end: "2012-02", current: false },
          { start: "2020-04", end: "2022-05", current: false },
        ],
        description: Array.from(
          { length: 6 },
          (_, n) =>
            "• Osiągnięcie " +
            (index + 1) +
            "_" +
            (n + 1) +
            ": przygotowanie szczegółowej analizy wyników i usprawnienie procesów obsługi klienta o 25%.",
        ).join("\n"),
      }));
      data.experience.at(-1).description += "\nKONIEC_DOŚWIADCZENIA";
      return data;
    });
    await setModel(long);
    const extended = await exportPdf("long");
    assert.ok(extended.pages.length >= 3);
    assert.ok(extended.pages.join(" ").includes("KONIEC_DOŚWIADCZENIA"));
    assert.ok(extended.pages.join(" ").includes("Moja klauzula"));
    assert.deepEqual(extended.outOfBounds, []);
    assert.deepEqual(extended.orphans, []);
    assert.deepEqual(extended.orphanItemHeaders, []);
    checked(
      "Wielostronicowe CV i długa klauzula nie gubią treści ani nie wychodzą poza kartkę",
    );
    for (let i = 0; i < extended.pages.length; i++)
      await pageImage(i, "long-page-" + (i + 1));
    await setModel(savedData);
    await page.setViewportSize({ width: 390, height: 844 });
    await ready();
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      viewport: innerWidth,
    }));
    assert.ok(widths.scroll <= widths.viewport + 1, JSON.stringify(widths));
    checked("Układ mobilny nie wychodzi poza szerokość ekranu");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight + 1,
      ),
    );
    await page.locator('[data-mobile-view="preview"]').click();
    await ready();
    assert.ok(await page.locator("#btnDownloadPDF").isVisible());
    assert.ok(
      await page.evaluate(() => {
        const box = document
          .querySelector(".preview-toolbar")
          .getBoundingClientRect();
        return box.top >= 0 && box.bottom <= innerHeight;
      }),
    );
    await page.screenshot({
      path: path.join(output, "editor-mobile-preview.png"),
    });
    await page.locator(".mobile-view-switch [data-theme-toggle]").click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight + 1,
      ),
    );
    await page.screenshot({
      path: path.join(output, "editor-mobile-preview-dark.png"),
    });
    await page.locator(".mobile-view-switch [data-theme-toggle]").click();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    checked("Przełącznik motywu działa także na telefonie w podglądzie PDF");
    await page.locator('[data-mobile-view="editor"]').click();
    assert.equal(
      await page.locator("#fullName").inputValue(),
      savedData.personal.fullName,
    );
    assert.ok(
      await page.evaluate(() => {
        const box = document
          .querySelector(".sidebar-footer")
          .getBoundingClientRect();
        return box.top >= 0 && box.bottom <= innerHeight;
      }),
    );
    checked(
      "Na telefonie menu i przyciski pozostają widoczne, a przełączanie podglądu zachowuje dane",
    );
    await page.screenshot({ path: path.join(output, "editor-mobile.png") });
    await page
      .locator("#fullName")
      .fill('<img src=x onerror="window.injected=true">');
    checked(
      "Dane użytkownika są tekstem, a nie HTML",
      await page.evaluate(
        () =>
          !window.injected &&
          document.querySelectorAll('img[src="x"]').length === 0,
      ),
    );
    await page.reload();
    await ready();
    assert.equal(await page.evaluate(() => session.autosave), false);
    assert.equal((await snapshot()).personal.fullName, "");
    checked("Wyłączenie zapisu roboczego jest pamiętane po ponownym otwarciu");
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    checked("Brak błędów JavaScript i żądań sieciowych — działanie offline");
    await fs.writeFile(
      path.join(output, "browser-results.json"),
      JSON.stringify(
        {
          results,
          classicPages: classic.pages.length,
          modernPages: modern.pages.length,
          longPages: extended.pages.length,
          errors,
          requests,
        },
        null,
        2,
      ),
    );
    console.log(
      "Zakończono:",
      results.length,
      "kontroli. PDF:",
      classic.pages.length,
      modern.pages.length,
      extended.pages.length,
      "stron.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
