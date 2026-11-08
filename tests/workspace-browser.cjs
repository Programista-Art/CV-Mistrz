"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const output = path.resolve(__dirname, "../tmp/pdfs");
const results = [];
function ok(label, value = true) {
  assert.ok(value, label);
  results.push(label);
  console.log("OK:", label);
}
(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CV_BROWSER_PATH
      ? { executablePath: process.env.CV_BROWSER_PATH }
      : { channel: "chrome" }),
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1080 },
    acceptDownloads: true,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const ready = () =>
    page.waitForFunction(
      () =>
        work.ready &&
        session.buffer &&
        session.bufferKey === JSON.stringify(model) &&
        document.querySelector("#pdfPages").getAttribute("aria-busy") ===
          "false",
      null,
      { timeout: 45000 },
    );
  const data = () => page.evaluate(() => structuredClone(currentProject()));
  const text = () =>
    page.evaluate(async () => {
      const strings = [];
      for (let i = 1; i <= session.pdf.numPages; i++)
        strings.push(
          (await (await session.pdf.getPage(i)).getTextContent()).items
            .map((item) => item.str)
            .join(" "),
        );
      return strings.join(" ");
    });
  const row = (name) =>
    page
      .locator("#libraryList .library-row")
      .filter({ has: page.locator("strong", { hasText: name }) });
  const closeLibrary = () => page.locator("#btnCloseLibrary").click();
  const flush = () =>
    page.evaluate(async () => {
      persistDraft();
      await work.queue;
    });
  try {
    await page.goto(
      pathToFileURL(path.resolve(__dirname, "../index.html")).href,
    );
    await ready();
    await page.locator("#fullName").fill("Anna Nowak");
    await page.locator("#email").fill("anna@example.com");
    await page.locator("#summary").fill("Polski profil zawodowy.");
    await page.locator("#summary").press("Control+z");
    assert.equal(await page.locator("#summary").inputValue(), "");
    await page.locator("#summary").press("Control+Shift+z");
    assert.equal(
      await page.locator("#summary").inputValue(),
      "Polski profil zawodowy.",
    );
    ok("Cofnij i Ponów obsługują wpisywanie tekstu oraz skróty klawiaturowe");
    const cards = page.locator("#experienceContainer > .dynamic-item");
    for (const title of ["Analityk", "Kierownik"]) {
      await page.locator('[data-add="experience"]').click();
      await cards.last().locator('[data-field="title"]').fill(title);
    }
    await cards.last().locator('[data-action="up"]').click();
    assert.equal((await data()).documents.pl.experience[0].title, "Kierownik");
    await page.locator("#btnUndo").click();
    assert.equal((await data()).documents.pl.experience[0].title, "Analityk");
    await page.locator("#btnRedo").click();
    assert.equal((await data()).documents.pl.experience[0].title, "Kierownik");
    await cards.first().locator('[data-action="remove"]').click();
    assert.equal((await data()).documents.pl.experience.length, 1);
    await page.locator("#btnUndo").click();
    assert.equal((await data()).documents.pl.experience.length, 2);
    ok("Historia przywraca kolejność i usunięte stanowiska");
    const description = cards.first().locator("textarea");
    await description.fill("Linia pierwsza\nLinia druga");
    await description.selectText();
    await cards.first().locator('[data-action="bullets"]').click();
    assert.equal(
      await description.inputValue(),
      "• Linia pierwsza\n• Linia druga",
    );
    await page.locator("#btnUndo").click();
    assert.equal(await description.inputValue(), "Linia pierwsza\nLinia druga");
    await page.locator("#btnRedo").click();
    assert.equal(
      await description.inputValue(),
      "• Linia pierwsza\n• Linia druga",
    );
    ok("Cofnięcie formatowania zachowuje wcześniej wpisaną treść");
    await cards.first().locator('[data-action="add-period"]').click();
    await cards.first().locator('[data-field="start"]').fill("2024-01");
    await cards.first().locator('[data-field="current"]').check();
    await page.locator("#btnUndo").click();
    assert.equal(
      (await data()).documents.pl.experience[0].periods[0].current,
      false,
    );
    await page.locator("#btnRedo").click();
    assert.equal(
      (await data()).documents.pl.experience[0].periods[0].current,
      true,
    );
    ok("Cofanie i ponawianie okresów zatrudnienia");
    const png = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 600;
      c.height = 800;
      const x = c.getContext("2d");
      x.fillStyle = "#779966";
      x.fillRect(0, 0, 600, 800);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page
      .locator("#photoUpload")
      .setInputFiles({
        name: "foto.png",
        mimeType: "image/png",
        buffer: Buffer.from(png, "base64"),
      });
    await page.locator("#cropDialog").waitFor({ state: "visible" });
    await page.locator("#btnApplyCrop").click();
    assert.ok((await data()).documents.pl.photo);
    await page.locator("#btnUndo").click();
    assert.equal((await data()).documents.pl.photo, null);
    await page.locator("#btnRedo").click();
    assert.ok((await data()).documents.pl.photo);
    ok("Historia przywraca zdjęcie i kadr");
    await page.locator('[data-add="education"]').click();
    await page
      .locator('#educationContainer [data-field="school"]')
      .fill("Uniwersytet Testowy");
    await page.locator('[data-section-visible="education"]').uncheck();
    await ready();
    assert.ok(!(await text()).includes("Uniwersytet Testowy"));
    assert.equal(
      (await data()).documents.pl.education[0].school,
      "Uniwersytet Testowy",
    );
    await page.locator("#btnUndo").click();
    await ready();
    assert.ok((await text()).includes("Uniwersytet Testowy"));
    ok("Ukrycie sekcji nie usuwa danych, a cofnięcie przywraca ją w PDF");
    await page.locator("#showPhoto").uncheck();
    assert.ok((await data()).documents.pl.photo);
    await page.locator("#btnUndo").click();
    assert.ok(
      !(await data()).documents.pl.settings.hiddenSections.includes("photo"),
    );
    await page.locator("#documentLanguage").selectOption("en");
    assert.equal(await page.locator("#fullName").inputValue(), "Anna Nowak");
    assert.equal(await page.locator("#summary").inputValue(), "");
    await page.locator("#summary").fill("English professional summary.");
    await page.locator("#jobTitle").fill("Project specialist");
    await page.locator('[data-add="experience"]').click();
    await cards
      .first()
      .locator('[data-field="title"]')
      .fill("Project specialist");
    await cards.first().locator('[data-action="add-period"]').click();
    await cards.first().locator('[data-field="start"]').fill("2024-01");
    await cards.first().locator('[data-field="current"]').check();
    await page.locator('[data-add="languages"]').click();
    await page
      .locator('#languagesContainer [data-field="name"]')
      .fill("Polish");
    await page
      .locator('#languagesContainer [data-field="level"]')
      .selectOption("Ojczysty");
    await ready();
    const englishText = await text();
    for (const value of [
      "PROFESSIONAL SUMMARY",
      "WORK EXPERIENCE",
      "LANGUAGES",
      "present",
      "Native",
      "English professional summary.",
    ])
      assert.ok(englishText.includes(value), value);
    assert.ok(!englishText.includes("Polski profil zawodowy."));
    ok("Angielski dokument ma osobną treść, nagłówki i daty present");
    await page.locator('[data-section-visible="experience"]').uncheck();
    await ready();
    assert.ok(!(await text()).includes("WORK EXPERIENCE"));
    assert.equal((await data()).documents.en.experience.length, 1);
    await page.locator("#documentLanguage").selectOption("pl");
    assert.ok(
      !(await data()).documents.pl.settings.hiddenSections.includes(
        "experience",
      ),
    );
    await page.locator("#documentLanguage").selectOption("en");
    assert.ok(
      (await data()).documents.en.settings.hiddenSections.includes(
        "experience",
      ),
    );
    await page.locator('[data-section-visible="experience"]').check();
    await ready();
    ok("Widoczność sekcji jest niezależna dla polskiej i angielskiej treści");
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#btnDownloadPDF").click();
    const englishPdf = await downloadPromise;
    assert.ok(englishPdf.suggestedFilename().endsWith("_EN.pdf"));
    await englishPdf.saveAs(path.join(output, "workspace-english.pdf"));
    const image = await page
      .locator(".pdf-page canvas")
      .first()
      .evaluate((canvas) => canvas.toDataURL().split(",")[1]);
    await fs.writeFile(
      path.join(output, "workspace-english.png"),
      Buffer.from(image, "base64"),
    );
    await page.locator("#btnCopyLanguage").click();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "Polski profil zawodowy.",
    );
    await page.locator("#btnUndo").click();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English professional summary.",
    );
    ok("Kopiowanie między językami jest jawne i można je cofnąć");
    await page.locator("#documentLanguage").selectOption("pl");
    assert.equal(
      await page.locator("#summary").inputValue(),
      "Polski profil zawodowy.",
    );
    await page.locator("#documentLanguage").selectOption("en");
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English professional summary.",
    );
    ok("Przełączanie języków zachowuje oba komplety danych");
    await page.locator("#btnLibrary").click();
    await page.locator("#libraryVersionName").fill("Wersja A");
    await page.locator("#btnStoreVersion").click();
    await page.waitForFunction(() =>
      document
        .querySelector("#libraryStatus")
        .textContent.includes("Zapisano wersję: Wersja A."),
    );
    await closeLibrary();
    const firstId = await page.evaluate(() => work.activeId);
    assert.ok(firstId);
    ok("Biblioteka zapisuje nazwaną wersję PL i EN");
    await page.locator("#btnLibrary").click();
    await page.locator("#libraryVersionName").fill("Wersja B");
    await page.locator("#btnCopyVersion").click();
    await page.waitForFunction(() =>
      document
        .querySelector("#libraryStatus")
        .textContent.includes("Zapisano wersję: Wersja B."),
    );
    await closeLibrary();
    const secondId = await page.evaluate(() => work.activeId);
    assert.notEqual(secondId, firstId);
    await page.locator("#summary").fill("English content for another job.");
    await flush();
    await page.locator("#btnLibrary").click();
    await row("Wersja A").locator('[data-library-action="load"]').click();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English professional summary.",
    );
    await page.locator("#btnLibrary").click();
    await row("Wersja B").locator('[data-library-action="load"]').click();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English content for another job.",
    );
    ok("Kopie mają niezależne treści i własną historię");
    await page.locator("#btnLibrary").click();
    await page.locator("#libraryVersionName").fill("Wersja B - oferta");
    await page.locator("#btnStoreVersion").click();
    await page.waitForFunction(() =>
      document
        .querySelector("#libraryStatus")
        .textContent.includes("Zapisano wersję: Wersja B - oferta."),
    );
    await closeLibrary();
    await flush();
    await page.reload();
    await ready();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English content for another job.",
    );
    assert.equal(
      (await data()).documents.pl.personal.summary,
      "Polski profil zawodowy.",
    );
    assert.ok(await page.locator("#btnUndo").isDisabled());
    await page.locator("#btnLibrary").click();
    assert.equal(await page.locator("#libraryList .library-row").count(), 2);
    assert.ok(await row("Wersja B - oferta").isVisible());
    await page.screenshot({ path: path.join(output, "workspace-library.png") });
    await closeLibrary();
    ok("Biblioteka, nazwy i obie treści są zachowane po ponownym otwarciu");
    const projectPromise = page.waitForEvent("download");
    await page.locator("#btnSaveCV").click();
    const json = await projectPromise;
    const savedPath = path.join(output, "workspace-project.json");
    await json.saveAs(savedPath);
    const saved = JSON.parse(await fs.readFile(savedPath, "utf8"));
    assert.equal(
      saved.documents.pl.personal.summary,
      "Polski profil zawodowy.",
    );
    assert.equal(
      saved.documents.en.personal.summary,
      "English content for another job.",
    );
    await page.locator("#summary").fill("Changed before import.");
    await page.locator("#loadFile").setInputFiles(savedPath);
    await page.locator("#confirmDialog").waitFor({ state: "visible" });
    await page.locator("#btnConfirmAccept").click();
    await page.waitForFunction(
      () => model.personal.summary === "English content for another job.",
    );
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English content for another job.",
    );
    await page.locator("#btnUndo").click();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "Changed before import.",
    );
    ok("Plik projektu zawiera oba języki, a wczytanie projektu można cofnąć");
    await page.locator("#btnNewCV").click();
    await page.locator("#btnConfirmAccept").click();
    await page.waitForFunction(() => model.personal.fullName === "");
    assert.equal(await page.locator("#fullName").inputValue(), "");
    await page.locator("#btnUndo").click();
    assert.equal(await page.locator("#fullName").inputValue(), "Anna Nowak");
    assert.equal(
      (await data()).documents.pl.personal.summary,
      "Polski profil zawodowy.",
    );
    ok("Nowe CV można cofnąć bez utraty drugiego języka");
    await page.locator("#jobTitle").fill("Updated heading");
    await page.locator("#btnHistory").click();
    const last = await page.evaluate(() => work.history.entries.length - 1);
    await page.locator('#historyList [data-history-index="0"]').click();
    await page.locator("#btnHistory").click();
    await page
      .locator('#historyList [data-history-index="' + last + '"]')
      .click();
    assert.equal(await page.locator("#fullName").inputValue(), "Anna Nowak");
    assert.equal(
      await page.locator("#jobTitle").inputValue(),
      "Updated heading",
    );
    ok("Historia pozwala przywracać wybrane stany");
    await page.locator("#btnLibrary").click();
    await row("Wersja A").locator('[data-library-action="delete"]').click();
    await page.waitForFunction(() => work.entries.length === 1);
    assert.equal(await page.evaluate(() => work.entries.length), 1);
    await page.locator("#notification button").click();
    await page.waitForFunction(() => work.entries.length === 2);
    ok("Usuniętą wersję z biblioteki można odzyskać");
    await page.locator("#btnLibrary").click();
    await row("Wersja A").locator('[data-library-action="copy"]').click();
    await page.waitForFunction(() =>
      document
        .querySelector("#libraryStatus")
        .textContent.includes("Zapisano wersję: Wersja A (kopia)."),
    );
    await closeLibrary();
    await ready();
    assert.equal(
      await page.locator("#summary").inputValue(),
      "English professional summary.",
    );
    assert.ok((await text()).includes("English professional summary."));
    ok("Kopiowanie innej wersji z listy aktualizuje także podgląd PDF");
    await page.setViewportSize({ width: 390, height: 844 });
    await ready();
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight + 1,
      ),
    );
    assert.ok(await page.locator("#btnUndo").isVisible());
    await page.locator("#btnLibrary").click();
    assert.ok(await page.locator("#btnStoreVersion").isVisible());
    await page.screenshot({
      path: path.join(output, "workspace-library-mobile.png"),
    });
    await closeLibrary();
    ok("Nowe narzędzia są dostępne na telefonie bez przewijania całej strony");
    const fallback = await browser.newPage();
    fallback.on("pageerror", (error) => errors.push(error.message));
    await fallback.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", {
        configurable: true,
        value: {
          open() {
            throw new Error("IndexedDB unavailable");
          },
        },
      }),
    );
    await fallback.goto(
      pathToFileURL(path.resolve(__dirname, "../index.html")).href,
    );
    await fallback.waitForFunction(() => work.ready && session.buffer);
    assert.equal(await fallback.evaluate(() => work.store.db), null);
    await fallback.locator("#btnLibrary").click();
    await fallback.locator("#libraryVersionName").fill("Tryb zapasowy");
    await fallback.locator("#btnStoreVersion").click();
    await fallback.waitForFunction(() =>
      document
        .querySelector("#libraryStatus")
        .textContent.includes("Zapisano wersję: Tryb zapasowy."),
    );
    await fallback.reload();
    await fallback.waitForFunction(() => work.ready && session.buffer);
    assert.equal(await fallback.evaluate(() => work.entries.length), 1);
    await fallback.close();
    ok("Biblioteka działa także z zapasowym localStorage bez IndexedDB");
    assert.deepEqual(errors, []);
    await fs.writeFile(
      path.join(output, "workspace-results.json"),
      JSON.stringify({ results, errors }, null, 2),
    );
    console.log("Zakończono:", results.length, "kontroli nowych funkcji.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
