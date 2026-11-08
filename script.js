"use strict";
const Core = window.CvCore;
const DRAFT_KEY = "cv-mistrz.draft.v3";
const LEGACY_DRAFT_KEY = "cv-mistrz.draft.v2";
const AUTOSAVE_KEY = "cv-mistrz.autosave-enabled";
const $ = (id) => document.getElementById(id);
let model = Core.empty();
const session = {
  autosave: true,
  revision: 0,
  previewToken: 0,
  buffer: null,
  bufferKey: "",
  pdf: null,
  pages: 0,
  crop: null,
  dragging: null,
};
const personalIds = {
  ...Object.fromEntries(Core.PERSONAL.map((key) => [key, key])),
  rodo: "rodoClause",
};
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text, action, className = "icon-button", label = text) {
  const node = el("button", className, text);
  node.type = "button";
  node.dataset.action = action;
  node.setAttribute("aria-label", label);
  node.title = label;
  return node;
}
function debounce(fn, delay) {
  let timer;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}
function notify(message, error = false, undo) {
  const box = $("notification");
  box.className = "notification" + (error ? " error" : "");
  box.replaceChildren(el("span", "", message));
  box.hidden = false;
  if (undo) {
    const control = button("Cofnij", "undo", "text-button");
    control.onclick = () => {
      undo();
      box.hidden = true;
    };
    box.append(" ", control);
  }
}
function confirmAction(message) {
  return new Promise((resolve) => {
    const dialog = $("confirmDialog");
    $("confirmMessage").textContent = message;
    $("btnConfirmAccept").onclick = () => dialog.close("yes");
    $("btnConfirmCancel").onclick = () => dialog.close("no");
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "yes"),
      { once: true },
    );
    dialog.returnValue = "";
    dialog.showModal();
  });
}
function field(
  label,
  key,
  value,
  { type = "text", full = false, placeholder = "", options } = {},
) {
  const wrapper = el("label", full ? "full-width" : "", label);
  const input = el(options ? "select" : "input");
  input.dataset.field = key;
  if (options)
    options.forEach((option) => {
      const node = el("option", "", option);
      node.value = option;
      input.append(node);
    });
  else {
    input.type = type;
    input.maxLength = key === "url" ? 2048 : 300;
    input.placeholder = placeholder;
  }
  input.value = value;
  wrapper.append(input);
  return wrapper;
}
function toolbar(item, kind, index, count) {
  const bar = el("div", "item-toolbar");
  bar.append(
    button(
      "⠿",
      "drag",
      "icon-button drag-handle",
      "Przeciągnij pozycję, aby zmienić kolejność",
    ),
  );
  bar.append(
    el(
      "span",
      "item-caption",
      index +
        1 +
        ". " +
        (item.title ||
          item.school ||
          item.name ||
          item.label ||
          "Nowa pozycja"),
    ),
  );
  const up = button("↑", "up", "icon-button", "Przesuń pozycję wyżej");
  up.disabled = index === 0;
  const down = button("↓", "down", "icon-button", "Przesuń pozycję niżej");
  down.disabled = index === count - 1;
  bar.append(
    up,
    down,
    button("×", "remove", "icon-button danger", "Usuń pozycję"),
  );
  return bar;
}
function descriptionEditor(item) {
  const wrapper = el("div", "description-editor");
  const id = "desc_" + item.id;
  const label = el("label", "", "Opis i osiągnięcia");
  label.htmlFor = id;
  const tools = el("div", "description-toolbar");
  tools.append(
    button(
      "• Punkty",
      "bullets",
      "",
      "Wypunktuj zaznaczone lub bieżący wiersz",
    ),
    button(
      "1. Numeracja",
      "numbers",
      "",
      "Ponumeruj zaznaczone lub bieżący wiersz",
    ),
  );
  const symbols = el("select");
  symbols.setAttribute("aria-label", "Wstaw znak do opisu");
  symbols.dataset.action = "symbol";
  [
    ["", "Wstaw znak"],
    ["•", "• kropka"],
    ["–", "– myślnik"],
    ["→", "→ strzałka"],
    ["%", "% procent"],
  ].forEach(([value, text]) => {
    const option = el("option", "", text);
    option.value = value;
    symbols.append(option);
  });
  tools.append(symbols);
  const textarea = el("textarea");
  textarea.id = id;
  textarea.dataset.field = "description";
  textarea.rows = 5;
  textarea.maxLength = 20000;
  textarea.value = item.description;
  textarea.placeholder =
    "• Wdrożyłam nowy proces obsługi zamówień.\n• Skróciłam czas realizacji o 20%.\nMożesz też pisać zwykłe akapity.";
  wrapper.append(
    label,
    tools,
    textarea,
    el(
      "p",
      "hint",
      "Enter kontynuuje listę. Pusty punkt + Enter kończy listę. Zaznacz kilka wierszy, aby zmienić je w punkty.",
    ),
  );
  return wrapper;
}
function periodsEditor(item, kind) {
  const wrapper = el("div", "periods");
  if (item.legacyDate) {
    const legacy = el("div", "legacy-date");
    legacy.append(
      field(
        "Daty z poprzedniej wersji projektu",
        "legacyDate",
        item.legacyDate,
      ),
    );
    legacy.append(
      button("Zastąp dokładnymi datami", "convert-dates", "text-button"),
    );
    wrapper.append(legacy);
  }
  item.periods.forEach((period, index) => {
    const row = el("div", "period-row");
    row.dataset.period = index;
    const heading = el("div", "period-heading");
    heading.append(
      el("span", "", "Okres " + (index + 1)),
      button(
        "×",
        "remove-period",
        "icon-button danger",
        "Usuń okres " + (index + 1),
      ),
    );
    const grid = el("div", "form-grid");
    const start = field("Od", "start", period.start, { type: "month" });
    const end = field("Do", "end", period.end, { type: "month" });
    end.querySelector("input").disabled = period.current;
    grid.append(start, end);
    const current = el("label", "checkbox-label");
    const check = el("input");
    check.type = "checkbox";
    check.dataset.field = "current";
    check.checked = period.current;
    current.append(check, "Obecnie / w trakcie");
    row.append(heading, grid, current);
    wrapper.append(row);
  });
  if (kind !== "education" || !item.periods.length)
    wrapper.append(
      button(
        item.periods.length || item.legacyDate
          ? "+ Dodaj kolejny okres (opcjonalnie)"
          : "+ Dodaj daty (opcjonalnie)",
        "add-period",
        "text-button",
      ),
    );
  return wrapper;
}
function renderCollection(kind) {
  const container = $(kind + "Container");
  const fragment = document.createDocumentFragment();
  model[kind].forEach((item, index) => {
    const card = el("article", "dynamic-item");
    card.dataset.id = item.id;
    card.append(toolbar(item, kind, index, model[kind].length));
    const grid = el("div", "form-grid");
    if (kind === "experience" || kind === "activities") {
      grid.append(
        field("Stanowisko / rola", "title", item.title, { full: true }),
        field("Firma / organizacja (opcjonalnie)", "company", item.company, {
          full: true,
        }),
        field("Link do firmy / projektu", "url", item.url, {
          full: true,
          placeholder: "https://…",
        }),
      );
    } else if (kind === "education") {
      grid.append(
        field("Szkoła / uczelnia", "school", item.school, { full: true }),
        field("Kierunek / tytuł", "degree", item.degree, { full: true }),
        field("Miejscowość", "city", item.city, { full: true }),
      );
    } else if (kind === "projects") {
      grid.append(
        field("Nazwa projektu", "title", item.title, { full: true }),
        field("Twoja rola", "role", item.role, { full: true }),
        field("Link do projektu", "url", item.url, { full: true }),
      );
    } else if (kind === "certificates") {
      grid.append(
        field("Nazwa certyfikatu", "name", item.name, { full: true }),
        field("Wydawca", "issuer", item.issuer),
        field("Data", "date", item.date, { placeholder: "np. 06.2025" }),
        field("Link do certyfikatu", "url", item.url, { full: true }),
      );
    } else if (kind === "languages")
      grid.append(
        field("Język", "name", item.name),
        field("Poziom", "level", item.level, { options: Core.LEVELS }),
      );
    else
      grid.append(
        field("Etykieta", "label", item.label),
        field("Adres strony", "url", item.url),
      );
    card.append(grid);
    if ("periods" in item) card.append(periodsEditor(item, kind));
    if ("description" in item) card.append(descriptionEditor(item));
    fragment.append(card);
  });
  container.replaceChildren(fragment);
}
function renderSectionOrder() {
  $("sectionOrder").replaceChildren(
    ...model.settings.sectionOrder.map((key, index, order) => {
      const row = el("div", "section-order-item");
      row.dataset.section = key;
      const visible = !model.settings.hiddenSections.includes(key);
      row.dataset.hidden = String(!visible);
      const visibility = el("label", "section-visibility"),
        checkbox = el("input");
      checkbox.type = "checkbox";
      checkbox.checked = visible;
      checkbox.dataset.sectionVisible = key;
      checkbox.setAttribute("aria-label", "Pokaż w PDF: " + Core.SECTIONS[key]);
      visibility.append(checkbox);
      const up = button("↑", "up", "icon-button", "Przesuń sekcję wyżej");
      up.disabled = index === 0;
      const down = button("↓", "down", "icon-button", "Przesuń sekcję niżej");
      down.disabled = index === order.length - 1;
      row.append(
        button("⠿", "drag", "icon-button drag-handle", "Przeciągnij sekcję"),
        visibility,
        el(
          "span",
          "section-name",
          Core.sectionLabels(model.settings.language)[key],
        ),
        up,
        down,
      );
      return row;
    }),
  );
  $("showPhoto").checked = !model.settings.hiddenSections.includes("photo");
  $("showLinks").checked = !model.settings.hiddenSections.includes("links");
  $("sectionOrderHint").textContent =
    "Odznacz sekcję, aby ukryć ją w PDF bez usuwania danych. " +
    (model.settings.template === "modern"
      ? "Kolejność obowiązuje w obrębie każdej kolumny. Domyślnie po prawej: języki, umiejętności, kompetencje miękkie i certyfikaty. Puste sekcje są pomijane."
      : "Przesuwaj sekcje strzałkami lub uchwytem. Puste sekcje nie trafią do PDF.");
}
function renderPhoto() {
  const present = !!model.photo;
  $("photoPreview").hidden = !present;
  $("photoPlaceholder").hidden = present;
  $("btnCropPhoto").hidden = !present;
  $("btnRemovePhoto").hidden = !present;
  if (present) $("photoPreview").src = model.photo.data;
  else $("photoPreview").removeAttribute("src");
}
function renderEditor() {
  for (const key of Core.PERSONAL)
    $(personalIds[key]).value = model.personal[key];
  $("skills").value = model.skills;
  $("softSkills").value = model.softSkills;
  $("template").value = model.settings.template;
  $("fontSize").value = model.settings.fontSize;
  Core.COLLECTIONS.forEach(renderCollection);
  renderSectionOrder();
  renderPhoto();
}
function persistDraft() {
  if (!session.autosave) return;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(workspaceDraft()));
    localStorage.removeItem(LEGACY_DRAFT_KEY);
    persistWorkspaceLibrary();
    $("saveStatus").textContent =
      "Zapisano na tym urządzeniu · " +
      new Date().toLocaleTimeString("pl-PL", {
        hour: "2-digit",
        minute: "2-digit",
      });
  } catch (_) {
    $("saveStatus").textContent =
      "Nie udało się zapisać roboczo. Zapisz projekt .json.";
  }
}
const scheduleSave = debounce(persistDraft, 350);
const schedulePreview = debounce(generatePreview, 650);
function changed(options = {}) {
  workspaceChanged(options);
  session.revision++;
  session.previewToken++;
  scheduleSave();
  schedulePreview();
  $("pdfStatus").textContent = "Zmiany w edytorze · odświeżam PDF…";
}
function handleInput(event) {
  const input = event.target;
  const personal = Core.PERSONAL.find((key) => personalIds[key] === input.id);
  if (personal) model.personal[personal] = input.value;
  else if (["skills", "softSkills"].includes(input.id))
    model[input.id] = input.value;
  else if (input.id === "template") {
    model.settings.template = input.value;
    renderSectionOrder();
  } else if (input.id === "fontSize")
    model.settings.fontSize = Number(input.value);
  else if (input.dataset.field) {
    const container = input.closest("[data-collection]"),
      card = input.closest("[data-id]");
    if (!container || !card) return;
    const item = model[container.dataset.collection].find(
      (value) => value.id === card.dataset.id,
    );
    const period = input.closest("[data-period]");
    if (period) {
      item.periods[Number(period.dataset.period)][input.dataset.field] =
        input.type === "checkbox" ? input.checked : input.value;
      if (input.dataset.field === "current")
        period.querySelector('[data-field="end"]').disabled = input.checked;
    } else item[input.dataset.field] = input.value;
    card.querySelector(".item-caption").textContent =
      model[container.dataset.collection].indexOf(item) +
      1 +
      ". " +
      (item.title || item.school || item.name || item.label || "Nowa pozycja");
  } else return;
  const fieldKey =
    input.id ||
    [
      input.closest("[data-collection]")?.dataset.collection,
      input.closest("[data-id]")?.dataset.id,
      input.closest("[data-period]")?.dataset.period,
      input.dataset.field,
    ]
      .filter(Boolean)
      .join("/");
  const typing = input.matches(
    'textarea,input[type="text"],input[type="email"],input[type="tel"],input:not([type])',
  );
  const actionLabel = work.pendingTextAction;
  work.pendingTextAction = null;
  changed({
    label:
      actionLabel ||
      "Edycja: " +
        (input.closest("label")?.firstChild?.textContent?.trim() ||
          input.dataset.field ||
          input.id),
    group:
      !actionLabel && typing
        ? work.project.activeLanguage + ":" + fieldKey
        : null,
  });
}
function moveEntry(array, from, to) {
  if (from === to || to < 0 || to >= array.length) return false;
  array.splice(to, 0, array.splice(from, 1)[0]);
  return true;
}
function setList(textarea, type) {
  work.history.group = null;
  work.pendingTextAction =
    type === "bullets" ? "Zmieniono wypunktowanie" : "Zmieniono numerację";
  const value = textarea.value,
    start = textarea.selectionStart,
    end = textarea.selectionEnd;
  const a = value.lastIndexOf("\n", start - 1) + 1;
  const searchFrom = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const next = value.indexOf("\n", searchFrom),
    b = next < 0 ? value.length : next;
  const lines = value.slice(a, b).split("\n");
  const prefix = /^\s*(?:[•●▪◦*\-–]|\d+[.)])\s+/;
  const already = lines.every((line) =>
    type === "bullets" ? /^\s*•\s/.test(line) : /^\s*\d+\.\s/.test(line),
  );
  const replacement = lines
    .map(
      (line, index) =>
        (already ? "" : type === "bullets" ? "• " : index + 1 + ". ") +
        line.replace(prefix, ""),
    )
    .join("\n");
  textarea.setRangeText(replacement, a, b, "select");
  textarea.focus();
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}
function continueList(event) {
  const input = event.target;
  if (
    event.key !== "Enter" ||
    event.shiftKey ||
    input.dataset.field !== "description" ||
    input.selectionStart !== input.selectionEnd
  )
    return;
  const position = input.selectionStart,
    start = input.value.lastIndexOf("\n", position - 1) + 1;
  const line = input.value.slice(start, position),
    match = /^(\s*)([•●▪◦*\-–]|\d+[.)])\s+(.*)$/.exec(line);
  if (!match) return;
  event.preventDefault();
  if (!match[3].trim()) input.setRangeText("", start, position, "end");
  else {
    const numeric = /^(\d+)([.)])$/.exec(match[2]);
    const marker = numeric ? Number(numeric[1]) + 1 + numeric[2] : match[2];
    input.setRangeText(
      "\n" + match[1] + marker + " ",
      position,
      position,
      "end",
    );
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
function handleEditorClick(event) {
  const add = event.target.closest("[data-add]");
  if (add) {
    const kind = add.dataset.add;
    if (model[kind].length >= 100) {
      notify("W jednej sekcji można dodać maksymalnie 100 pozycji.", true);
      return;
    }
    model[kind].push(Core.newItem(kind));
    renderCollection(kind);
    const last = $(kind + "Container").lastElementChild;
    last.querySelector("input,select")?.focus();
    changed({ label: "Dodano pozycję: " + (Core.SECTIONS[kind] || "Linki") });
    return;
  }
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const action = control.dataset.action,
    card = control.closest("[data-id]"),
    section = control.closest("[data-section]");
  if (section) {
    if (!["up", "down"].includes(action)) return;
    const index = model.settings.sectionOrder.indexOf(section.dataset.section);
    if (
      moveEntry(
        model.settings.sectionOrder,
        index,
        index + (action === "up" ? -1 : 1),
      )
    ) {
      renderSectionOrder();
      changed({ label: "Zmieniono kolejność sekcji" });
    }
    return;
  }
  if (!card) return;
  const kind = card.closest("[data-collection]").dataset.collection,
    index = model[kind].findIndex((item) => item.id === card.dataset.id),
    item = model[kind][index];
  if (action === "up" || action === "down") {
    if (moveEntry(model[kind], index, index + (action === "up" ? -1 : 1))) {
      renderCollection(kind);
      $(kind + "Container")
        .children[model[kind].indexOf(item)].querySelector(
          '[data-action="' + action + '"]',
        )
        .focus();
      changed({
        label: "Zmieniono kolejność: " + (Core.SECTIONS[kind] || "Linki"),
      });
    }
  }
  if (action === "remove") {
    model[kind].splice(index, 1);
    renderCollection(kind);
    changed({
      label:
        "Usunięto pozycję: " +
        (item.title ||
          item.school ||
          item.name ||
          item.label ||
          Core.SECTIONS[kind]),
    });
    const project = model;
    notify("Usunięto pozycję.", false, () => {
      if (model !== project) return;
      model[kind].splice(Math.min(index, model[kind].length), 0, item);
      renderCollection(kind);
      changed({ label: "Przywrócono usuniętą pozycję" });
    });
  }
  if (action === "add-period") {
    if (item.periods.length >= 20) {
      notify("Możesz dodać maksymalnie 20 okresów przy jednej pozycji.", true);
      return;
    }
    item.periods.push({ start: "", end: "", current: false });
    renderCollection(kind);
    changed({ label: "Dodano okres zatrudnienia / nauki" });
  }
  if (action === "remove-period") {
    item.periods.splice(
      Number(control.closest("[data-period]").dataset.period),
      1,
    );
    renderCollection(kind);
    changed({ label: "Usunięto okres zatrudnienia / nauki" });
  }
  if (action === "convert-dates") {
    const previous = item.legacyDate;
    item.legacyDate = "";
    if (!item.periods.length)
      item.periods.push({ start: "", end: "", current: false });
    renderCollection(kind);
    changed({ label: "Zmieniono sposób zapisu dat" });
    const project = model;
    notify(
      "Wprowadź daty w polach Od i Do. Poprzedni zapis: " + previous,
      false,
      () => {
        if (model !== project) return;
        item.legacyDate = previous;
        renderCollection(kind);
        changed({ label: "Przywrócono poprzedni zapis dat" });
      },
    );
  }
  if (action === "bullets" || action === "numbers")
    setList(card.querySelector("textarea"), action);
}
function startDrag(event) {
  const handle = event.target.closest('[data-action="drag"]');
  if (!handle || event.button !== 0) return;
  event.preventDefault();
  const row = handle.closest("[data-id],[data-section]"),
    parent = row.parentElement;
  session.dragging = {
    row,
    parent,
    target: null,
    after: false,
    handle,
    pointer: event.pointerId,
    y: event.clientY,
  };
  row.classList.add("dragging");
  handle.setPointerCapture(event.pointerId);
  session.dragging.scrollTimer = setInterval(() => {
    const drag = session.dragging;
    if (!drag) return;
    const scroll = $("cvForm"),
      rect = scroll.getBoundingClientRect();
    if (drag.y < rect.top + 50) scroll.scrollTop -= 14;
    else if (drag.y > rect.bottom - 50) scroll.scrollTop += 14;
  }, 35);
}
function dragMove(event) {
  const drag = session.dragging;
  if (!drag) return;
  drag.y = event.clientY;
  drag.parent
    .querySelectorAll(".drop-before,.drop-after")
    .forEach((node) => node.classList.remove("drop-before", "drop-after"));
  const target = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest("[data-id],[data-section]");
  drag.target =
    target && target !== drag.row && target.parentElement === drag.parent
      ? target
      : null;
  if (drag.target) {
    const rect = target.getBoundingClientRect();
    drag.after = event.clientY > rect.top + rect.height / 2;
    target.classList.add(drag.after ? "drop-after" : "drop-before");
  }
}
function finishDrag(event) {
  const drag = session.dragging;
  if (!drag) return;
  // The form may have scrolled beneath a stationary pointer during the drag.
  if (event.type === "pointerup") dragMove(event);
  clearInterval(drag.scrollTimer);
  session.dragging = null;
  drag.row.classList.remove("dragging");
  drag.parent
    .querySelectorAll(".drop-before,.drop-after")
    .forEach((node) => node.classList.remove("drop-before", "drop-after"));
  if (drag.handle.hasPointerCapture(drag.pointer))
    drag.handle.releasePointerCapture(drag.pointer);
  if (!drag.target || event.type === "pointercancel") return;
  const sections = !!drag.row.dataset.section,
    kind = drag.parent.dataset.collection;
  const array = sections ? model.settings.sectionOrder : model[kind];
  const from = sections
    ? array.indexOf(drag.row.dataset.section)
    : array.findIndex((item) => item.id === drag.row.dataset.id);
  let to = sections
    ? array.indexOf(drag.target.dataset.section)
    : array.findIndex((item) => item.id === drag.target.dataset.id);
  if (drag.after) to++;
  if (from < to) to--;
  if (moveEntry(array, from, to)) {
    sections ? renderSectionOrder() : renderCollection(kind);
    changed({ label: "Przeniesiono " + (sections ? "sekcję" : "pozycję") });
  }
}
function pdfBuffer(data, preview = false) {
  return new Promise((resolve, reject) => {
    if (!window.pdfMake) {
      reject(
        new Error(
          "Nie udało się uruchomić biblioteki PDF. Sprawdź kompletność folderu vendor.",
        ),
      );
      return;
    }
    try {
      // All fonts/images are local. The public stream API exposes errors,
      // unlike the callback-only getBuffer API in this pdfMake version.
      const stream = window.pdfMake
        .createPdf(Core.buildPdfDefinition(data, { preview }))
        .getStream({});
      const chunks = [];
      let length = 0;
      stream.on("data", (chunk) => {
        chunks.push(chunk);
        length += chunk.length;
      });
      stream.on("error", reject);
      stream.on("end", () => {
        const bytes = new Uint8Array(length);
        let offset = 0;
        chunks.forEach((chunk) => {
          bytes.set(chunk, offset);
          offset += chunk.length;
        });
        resolve(bytes);
      });
      stream.end();
    } catch (error) {
      reject(error);
    }
  });
}
async function generatePreview() {
  const token = ++session.previewToken,
    data = structuredClone(model),
    key = JSON.stringify(data);
  $("pdfPages").setAttribute("aria-busy", "true");
  $("pdfStatus").textContent = "Generuję dokument…";
  let pdf;
  try {
    if (!window.pdfjsLib)
      throw new Error(
        "Brakuje biblioteki podglądu. Sprawdź kompletność folderu vendor.",
      );
    const buffer = await pdfBuffer(data, true);
    if (token !== session.previewToken) return;
    pdf = await pdfjsLib.getDocument({
      data: buffer.slice(),
      isEvalSupported: false,
      useSystemFonts: false,
    }).promise;
    const fragment = document.createDocumentFragment();
    const zoom = $("previewZoom").value,
      available = Math.max(180, $("pdfPages").clientWidth - 12);
    for (let index = 1; index <= pdf.numPages; index++) {
      if (token !== session.previewToken) return;
      const page = await pdf.getPage(index),
        base = page.getViewport({ scale: 1 });
      const scale =
        zoom === "fit"
          ? Math.min(1.35, available / base.width)
          : (Number(zoom) * 96) / 72;
      const viewport = page.getViewport({ scale }),
        dpi = Math.min(window.devicePixelRatio || 1, 1.5);
      const group = el("div", "pdf-page-group"),
        paper = el("div", "pdf-page"),
        canvas = el("canvas");
      canvas.width = Math.ceil(viewport.width * dpi);
      canvas.height = Math.ceil(viewport.height * dpi);
      canvas.style.width = viewport.width + "px";
      canvas.style.height = viewport.height + "px";
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        "Strona " + index + " z " + pdf.numPages + " Twojego CV",
      );
      paper.append(canvas);
      group.append(
        paper,
        el("p", "pdf-page-label", "Strona " + index + " / " + pdf.numPages),
      );
      fragment.append(group);
      await page.render({
        canvasContext: canvas.getContext("2d"),
        viewport,
        transform: dpi !== 1 ? [dpi, 0, 0, dpi, 0, 0] : null,
      }).promise;
      page.cleanup();
    }
    if (token !== session.previewToken) return;
    const previous = session.pdf;
    session.pdf = pdf;
    pdf = null;
    session.buffer = buffer;
    session.bufferKey = key;
    session.pages = session.pdf.numPages;
    $("pdfPages").replaceChildren(fragment);
    $("pageCount").textContent =
      "A4 · " +
      session.pages +
      " " +
      (session.pages === 1 ? "strona" : "stron") +
      " · " +
      Math.round(buffer.length / 1024) +
      " KB";
    $("pdfStatus").textContent =
      "Podgląd rzeczywistego PDF · wszystkie zmiany zapisane w podglądzie";
    if (previous) await previous.destroy();
  } catch (error) {
    if (token === session.previewToken) {
      $("pdfStatus").textContent =
        "Podgląd nieaktualny — nie udało się wygenerować PDF.";
      notify(error.message || "Błąd generowania dokumentu.", true);
    }
  } finally {
    if (pdf) await pdf.destroy();
    if (token === session.previewToken)
      $("pdfPages").setAttribute("aria-busy", "false");
  }
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob),
    a = el("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function downloadPDF() {
  const data = structuredClone(model),
    validation = Core.validate(data);
  if (validation.errors.length) {
    notify("PDF nie został pobrany. " + validation.errors[0], true);
    if (!data.personal.fullName.trim()) $("fullName").focus();
    return;
  }
  $("btnDownloadPDF").disabled = true;
  try {
    const key = JSON.stringify(data),
      buffer =
        session.buffer && session.bufferKey === key
          ? session.buffer
          : await pdfBuffer(data);
    downloadBlob(
      new Blob([buffer], { type: "application/pdf" }),
      Core.filename(data.personal.fullName) +
        (data.settings.language === "en" ? "_EN" : "") +
        ".pdf",
    );
    notify("PDF został przygotowany do pobrania.");
  } catch (error) {
    notify(error.message || "Nie udało się pobrać PDF.", true);
  } finally {
    $("btnDownloadPDF").disabled = false;
  }
}
function saveCV() {
  persistDraft();
  const data = {
    ...structuredClone(currentProject()),
    meta: { savedAt: new Date().toISOString(), application: "CV Mistrz" },
  };
  downloadBlob(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    Core.filename(model.personal.fullName) + ".json",
  );
  notify(
    "Projekt zawiera obie wersje językowe, ukryte sekcje, kolejność, daty i kadr zdjęcia.",
  );
}
function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(
        new Error(
          "Nie udało się odczytać zdjęcia. Wybierz poprawny plik JPG, PNG, WebP lub AVIF.",
        ),
      );
    image.src = source;
  });
}
function imageCanvas(image, width, height) {
  const canvas = el("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  return canvas;
}
function normalizedImage(image) {
  if (image.naturalWidth * image.naturalHeight > 40000000)
    throw new Error(
      "Zdjęcie ma zbyt dużą rozdzielczość (maks. 40 megapikseli).",
    );
  const scale = Math.min(
    1,
    1800 / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const canvas = imageCanvas(
    image,
    Math.max(1, Math.round(image.naturalWidth * scale)),
    Math.max(1, Math.round(image.naturalHeight * scale)),
  );
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.9);
}
function paintCrop(canvas, image, crop) {
  const width = canvas.width,
    height = canvas.height,
    scale =
      Math.max(width / image.naturalWidth, height / image.naturalHeight) *
      crop.zoom;
  const w = image.naturalWidth * scale,
    h = image.naturalHeight * scale;
  const x = (width - w) / 2 + (crop.x * (w - width)) / 2,
    y = (height - h) / 2 + (crop.y * (h - height)) / 2;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, x, y, w, h);
  return { overflowX: (w - width) / 2, overflowY: (h - height) / 2 };
}
async function prepareImportedPhoto(photo) {
  if (!photo) return null;
  const original = await loadImage(photo.source),
    source = normalizedImage(original),
    image = await loadImage(source);
  const canvas = imageCanvas(image, 600, 800);
  paintCrop(canvas, image, photo.crop);
  return {
    source,
    data: canvas.toDataURL("image/jpeg", 0.88),
    crop: photo.crop,
  };
}
async function loadCV(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 16000000)
      throw new Error("Projekt jest zbyt duży (maks. 16 MB).");
    const candidate = await prepareProjectImages(
      Workspace.normalize(JSON.parse(await file.text())),
    );
    if (
      hasContent() &&
      !(await confirmAction(
        "Wczytanie projektu zastąpi bieżące CV. Jeśli chcesz zachować obecną wersję, anuluj i użyj „Zapisz projekt .json”.",
      ))
    )
      return;
    startDraftProject(candidate, "Wczytano projekt");
    notify("Wczytano projekt. Sprawdź dane i podgląd dokumentu.");
  } catch (error) {
    notify(
      "Nie wczytano projektu: " +
        (error instanceof SyntaxError
          ? "plik nie zawiera poprawnych danych JSON."
          : error.message),
      true,
    );
  } finally {
    event.target.value = "";
  }
}
function hasContent() {
  const documents = work.ready
    ? Object.values(currentProject().documents)
    : [model];
  return documents.some(
    (document) =>
      Object.values(document.personal).some((value) => value.trim()) ||
      document.photo ||
      document.skills ||
      document.softSkills ||
      Core.COLLECTIONS.some((kind) => document[kind].some(Core.meaningful)),
  );
}
async function openCrop(source, crop = { zoom: 1, x: 0, y: 0 }) {
  try {
    const image = await loadImage(source);
    session.crop = { source, image, values: { ...crop }, pointer: null };
    ["Zoom", "X", "Y"].forEach(
      (key) => ($("crop" + key).value = crop[key.toLowerCase()]),
    );
    drawCrop();
    $("cropDialog").showModal();
  } catch (error) {
    notify(error.message, true);
  }
}
function drawCrop() {
  if (!session.crop) return;
  session.crop.overflow = paintCrop(
    $("cropCanvas"),
    session.crop.image,
    session.crop.values,
  );
}
async function handlePhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (
      !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(
        file.type,
      )
    )
      throw new Error("Wybierz zdjęcie JPG, PNG, WebP lub AVIF.");
    if (file.size > 12000000)
      throw new Error("Zdjęcie jest zbyt duże (maks. 12 MB).");
    const source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Nie udało się odczytać pliku."));
      reader.readAsDataURL(file);
    });
    await openCrop(normalizedImage(await loadImage(source)));
  } catch (error) {
    notify(error.message, true);
  } finally {
    event.target.value = "";
  }
}
function bindCrop() {
  const canvas = $("cropCanvas");
  ["Zoom", "X", "Y"].forEach((key) =>
    $("crop" + key).addEventListener("input", (event) => {
      if (session.crop) {
        session.crop.values[key.toLowerCase()] = Number(event.target.value);
        drawCrop();
      }
    }),
  );
  $("btnCenterCrop").onclick = () => {
    session.crop.values.x = 0;
    session.crop.values.y = 0;
    $("cropX").value = 0;
    $("cropY").value = 0;
    drawCrop();
  };
  $("btnApplyCrop").onclick = () => {
    if (!session.crop) return;
    model.photo = {
      source: session.crop.source,
      data: canvas.toDataURL("image/jpeg", 0.88),
      crop: { ...session.crop.values },
    };
    $("cropDialog").close();
    renderPhoto();
    changed({ label: "Zastosowano zdjęcie i kadr" });
  };
  $("btnCancelCrop").onclick = () => $("cropDialog").close();
  $("cropDialog").addEventListener("close", () => {
    session.crop = null;
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (!session.crop) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    session.crop.pointer = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointermove", (event) => {
    const crop = session.crop;
    if (!crop?.pointer) return;
    const rect = canvas.getBoundingClientRect(),
      dx = ((event.clientX - crop.pointer.x) * canvas.width) / rect.width,
      dy = ((event.clientY - crop.pointer.y) * canvas.height) / rect.height;
    crop.pointer = { x: event.clientX, y: event.clientY };
    if (crop.overflow.overflowX > 0)
      crop.values.x = Math.max(
        -1,
        Math.min(1, crop.values.x + dx / crop.overflow.overflowX),
      );
    if (crop.overflow.overflowY > 0)
      crop.values.y = Math.max(
        -1,
        Math.min(1, crop.values.y + dy / crop.overflow.overflowY),
      );
    $("cropX").value = crop.values.x;
    $("cropY").value = crop.values.y;
    drawCrop();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
    canvas.addEventListener(name, () => {
      if (session.crop) session.crop.pointer = null;
    }),
  );
  canvas.addEventListener("keydown", (event) => {
    if (
      !session.crop ||
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    const key =
      event.key.includes("Left") || event.key.includes("Right") ? "x" : "y";
    session.crop.values[key] = Math.max(
      -1,
      Math.min(
        1,
        session.crop.values[key] +
          (["ArrowLeft", "ArrowUp"].includes(event.key) ? -0.05 : 0.05),
      ),
    );
    $("crop" + key.toUpperCase()).value = session.crop.values[key];
    drawCrop();
  });
}
document.addEventListener("DOMContentLoaded", async () => {
  document.querySelectorAll("[data-mobile-view]").forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.mobileView;
      document.querySelector(".app-container").dataset.view = view;
      document
        .querySelectorAll("[data-mobile-view]")
        .forEach((control) =>
          control.setAttribute(
            "aria-pressed",
            String(control.dataset.mobileView === view),
          ),
        );
      if (view === "preview") {
        schedulePreview.cancel();
        generatePreview();
      }
    });
  });
  $("cvForm").addEventListener("submit", (event) => event.preventDefault());
  $("cvForm").addEventListener("input", handleInput);
  $("cvForm").addEventListener("click", handleEditorClick);
  $("cvForm").addEventListener("keydown", continueList);
  $("cvForm").addEventListener("mousedown", (event) => {
    if (event.target.closest(".description-toolbar button"))
      event.preventDefault();
  });
  $("cvForm").addEventListener("change", (event) => {
    if (event.target.dataset.action !== "symbol" || !event.target.value) return;
    const textarea = event.target
      .closest(".description-editor")
      .querySelector("textarea");
    work.history.group = null;
    work.pendingTextAction = "Wstawiono znak do opisu";
    textarea.setRangeText(
      event.target.value + " ",
      textarea.selectionStart,
      textarea.selectionEnd,
      "end",
    );
    event.target.value = "";
    textarea.focus();
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  $("cvForm").addEventListener("pointerdown", startDrag);
  document.addEventListener("pointermove", dragMove);
  document.addEventListener("pointerup", finishDrag);
  document.addEventListener("pointercancel", finishDrag);
  $("btnUploadPhoto").onclick = () => $("photoUpload").click();
  $("photoUpload").onchange = handlePhoto;
  $("btnCropPhoto").onclick = () => {
    if (model.photo) openCrop(model.photo.source, model.photo.crop);
  };
  $("btnRemovePhoto").onclick = () => {
    const photo = model.photo,
      project = model;
    model.photo = null;
    renderPhoto();
    changed({ label: "Usunięto zdjęcie" });
    notify("Usunięto zdjęcie.", false, () => {
      if (model !== project) return;
      model.photo = photo;
      renderPhoto();
      changed({ label: "Przywrócono zdjęcie" });
    });
  };
  $("btnDownloadPDF").onclick = downloadPDF;
  $("btnSaveCV").onclick = saveCV;
  $("btnLoadCV").onclick = () => $("loadFile").click();
  $("loadFile").onchange = loadCV;
  $("btnRefresh").onclick = () => {
    schedulePreview.cancel();
    generatePreview();
  };
  $("previewZoom").onchange = () => generatePreview();
  $("btnNewCV").onclick = async () => {
    if (
      hasContent() &&
      !(await confirmAction(
        "Rozpocząć nowe CV? Bieżąca treść i jej zapis roboczy zostaną zastąpione. Zapisz projekt .json, jeśli chcesz do niego wrócić.",
      ))
    )
      return;
    $("notification").hidden = true;
    startDraftProject(Workspace.create(Core.empty(), "Nowe CV"), "Nowe CV");
  };
  $("btnClearDraft").onclick = () => {
    scheduleSave.cancel();
    if (session.autosave) {
      try {
        localStorage.removeItem(DRAFT_KEY);
        localStorage.removeItem(LEGACY_DRAFT_KEY);
        localStorage.setItem(AUTOSAVE_KEY, "false");
      } catch (_) {
        notify("Przeglądarka nie pozwala usunąć zapisu roboczego.", true);
        return;
      }
      session.autosave = false;
      $("saveStatus").textContent = "Zapis roboczy wyłączony";
      $("btnClearDraft").textContent = "Włącz zapis roboczy";
      notify(
        "Usunięto zapis roboczy z przeglądarki. Bieżące CV pozostaje w edytorze; kolejne zmiany nie będą zapisywane automatycznie.",
      );
    } else {
      session.autosave = true;
      try {
        localStorage.setItem(AUTOSAVE_KEY, "true");
      } catch (_) {}
      $("btnClearDraft").textContent = "Usuń zapis roboczy";
      persistDraft();
    }
  };
  bindCrop();
  await initializeWorkspace();
  renderEditor();
  generatePreview();
  window.addEventListener(
    "resize",
    debounce(() => {
      if ($("previewZoom").value === "fit") generatePreview();
    }, 500),
  );
  window.addEventListener("pagehide", () => {
    if (session.revision) persistDraft();
  });
});
