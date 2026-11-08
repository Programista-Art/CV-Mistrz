"use strict";
const Workspace = window.CvWorkspace;
const work = {
  project: Workspace.create(model),
  activeId: null,
  entries: [],
  contexts: new Map(),
  history: null,
  store: null,
  ready: false,
  queue: Promise.resolve(),
  dirty: new Map(),
};
function currentProject() {
  work.project.documents[work.project.activeLanguage] = model;
  return work.project;
}
function workspaceDraft() {
  return {
    kind: "cv-mistrz-draft",
    version: 1,
    activeLibraryId: work.activeId,
    project: currentProject(),
  };
}
function updateWorkspaceUI() {
  if (!work.ready) return;
  $("btnUndo").disabled = !work.history.canUndo;
  $("btnRedo").disabled = !work.history.canRedo;
  $("btnUndo").title = work.history.canUndo
    ? "Cofnij: " + work.history.entries[work.history.index].label + " (Ctrl+Z)"
    : "Brak zmian do cofnięcia";
  $("btnRedo").title = work.history.canRedo
    ? "Ponów: " +
      work.history.entries[work.history.index + 1].label +
      " (Ctrl+Y)"
    : "Brak zmian do ponowienia";
  $("historyCount").textContent =
    work.history.index + " / " + (work.history.entries.length - 1);
  $("currentVersionName").textContent =
    work.project.name + (work.activeId ? "" : " · szkic");
  $("currentVersionName").title = work.project.name;
  $("documentLanguage").value = work.project.activeLanguage;
  $("btnCopyLanguage").textContent =
    work.project.activeLanguage === "pl" ? "Kopiuj z EN" : "Kopiuj z PL";
  if ($("historyDialog").open) renderHistory();
  if ($("libraryDialog").open) renderLibrary();
}
function workspaceChanged(options = {}) {
  if (!work.ready) return;
  const project = currentProject();
  if (options.record !== false) work.history.record(project, options);
  const entry = work.entries.find((entry) => entry.id === work.activeId);
  if (entry) {
    entry.project = project;
    entry.updatedAt = new Date().toISOString();
    work.dirty.set(entry.id, (work.dirty.get(entry.id) || 0) + 1);
  }
  updateWorkspaceUI();
}
function storeVersion(entry) {
  if (!work.store)
    return Promise.reject(
      new Error(
        "Biblioteka nie jest dostępna do trwałego zapisu. Zapisz projekt .json.",
      ),
    );
  const copy = structuredClone(entry),
    revision = work.dirty.get(entry.id);
  work.queue = work.queue.catch(() => {}).then(() => work.store.put(copy));
  return work.queue.then(() => {
    if (work.dirty.get(entry.id) === revision) work.dirty.delete(entry.id);
  });
}
function persistWorkspaceLibrary() {
  if (!work.ready || !session.autosave || !work.dirty.has(work.activeId))
    return;
  const entry = work.entries.find((entry) => entry.id === work.activeId);
  if (entry)
    storeVersion(entry).catch((error) => {
      $("saveStatus").textContent =
        "Nie zapisano wersji w bibliotece. Zapisz projekt .json.";
      work.storageError = error.message;
    });
}
function editorFocus() {
  const input = document.activeElement;
  if (
    !input ||
    !$("cvForm").contains(input) ||
    !input.matches("input,textarea,select")
  )
    return null;
  return {
    id: input.id,
    field: input.dataset.field,
    item: input.closest("[data-id]")?.dataset.id,
    collection: input.closest("[data-collection]")?.dataset.collection,
    period: input.closest("[data-period]")?.dataset.period,
    start: input.selectionStart,
    end: input.selectionEnd,
  };
}
function restoreEditorFocus(focus) {
  if (!focus) return;
  let input = focus.id ? $(focus.id) : null;
  if (!input && focus.item) {
    const card = [...$(focus.collection + "Container").children].find(
      (node) => node.dataset.id === focus.item,
    );
    const parent =
      focus.period !== undefined
        ? card?.querySelector('[data-period="' + focus.period + '"]')
        : card;
    input = parent?.querySelector('[data-field="' + focus.field + '"]');
  }
  if (!input) return;
  input.focus({ preventScroll: true });
  if (typeof focus.start === "number" && input.setSelectionRange) {
    try {
      input.setSelectionRange(
        Math.min(focus.start, input.value.length),
        Math.min(focus.end, input.value.length),
      );
    } catch (_) {}
  }
}
function applyHistoryProject(project) {
  const focus = editorFocus(),
    scroll = $("cvForm").scrollTop;
  work.project = project;
  model = project.documents[project.activeLanguage];
  $("notification").hidden = true;
  renderEditor();
  changed({ record: false });
  restoreEditorFocus(focus);
  $("cvForm").scrollTop = scroll;
}
function undoCV() {
  const value = work.history?.undo();
  if (value) applyHistoryProject(value);
}
function redoCV() {
  const value = work.history?.redo();
  if (value) applyHistoryProject(value);
}
function renderHistory() {
  $("historyList").replaceChildren(
    ...work.history.entries
      .map((step, index) => {
        const row = el("div", "history-row"),
          restore = button(
            index === work.history.index ? "Bieżący stan" : "Przywróć",
            "history-go",
            "btn btn-outline",
          );
        restore.dataset.historyIndex = index;
        restore.disabled = index === work.history.index;
        const details = el("div");
        details.append(
          el("strong", "", step.label),
          el("small", "", new Date(step.time).toLocaleTimeString("pl-PL")),
        );
        row.append(details, restore);
        if (index === work.history.index)
          row.setAttribute("aria-current", "step");
        return row;
      })
      .reverse(),
  );
}
async function prepareProjectImages(project) {
  const images = new Map();
  for (const language of Workspace.LANGUAGES) {
    const photo = project.documents[language].photo;
    if (!photo) continue;
    const key = photo.data + JSON.stringify(photo.crop);
    if (!images.has(key)) images.set(key, await prepareImportedPhoto(photo));
    project.documents[language].photo = structuredClone(images.get(key));
  }
  return project;
}
function rememberWorkspace() {
  if (work.history) work.history.group = null;
  scheduleSave.cancel();
  persistDraft();
  work.contexts.set(work.activeId || "draft", {
    project: currentProject(),
    history: work.history,
  });
}
function startDraftProject(project, label) {
  const previous = structuredClone(currentProject());
  rememberWorkspace();
  work.activeId = null;
  work.project = project;
  work.history = new Workspace.History(previous);
  model = project.documents[project.activeLanguage];
  renderEditor();
  changed({ label });
  work.contexts.set("draft", { project: work.project, history: work.history });
  persistDraft();
}
async function switchVersion(id) {
  if (id === work.activeId) return;
  const entry = work.entries.find((entry) => entry.id === id);
  if (!entry) return;
  rememberWorkspace();
  const context = work.contexts.get(id);
  work.activeId = id;
  work.project = context?.project || structuredClone(entry.project);
  work.history = context?.history || new Workspace.History(work.project);
  model = work.project.documents[work.project.activeLanguage];
  renderEditor();
  changed({ record: false });
  persistDraft();
  $("libraryDialog").close();
  notify("Otworzono wersję: " + work.project.name + ".");
}
function libraryStatus(message, error = false) {
  $("libraryStatus").textContent = message;
  $("libraryStatus").classList.toggle("danger", error);
}
function renderLibrary() {
  const sorted = [...work.entries].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  $("libraryList").replaceChildren(
    ...sorted.map((entry) => {
      const row = el("article", "library-row");
      row.dataset.versionId = entry.id;
      const details = el("div", "version-details");
      details.append(
        el("strong", "", entry.project.name),
        el(
          "small",
          "",
          "PL / EN · " +
            new Date(entry.updatedAt).toLocaleString("pl-PL") +
            (entry.id === work.activeId ? " · otwarta" : ""),
        ),
      );
      const actions = el("div", "version-actions");
      for (const [label, action] of [
        ["Otwórz", "load"],
        ["Kopiuj", "copy"],
        ["Usuń", "delete"],
      ]) {
        const control = button(
          label,
          "library",
          "btn btn-outline" + (action === "delete" ? " danger" : ""),
        );
        control.dataset.libraryAction = action;
        actions.append(control);
      }
      row.append(details, actions);
      return row;
    }),
  );
  if (!sorted.length)
    $("libraryList").append(
      el(
        "p",
        "hint",
        "Biblioteka jest pusta. Nadaj nazwę bieżącej wersji i wybierz „Zapisz wersję”.",
      ),
    );
  $("btnBackDraft").hidden = !work.activeId || !work.contexts.has("draft");
}
function openLibrary() {
  $("libraryVersionName").value = work.project.name;
  libraryStatus(
    work.storageError ||
      "Wersje są zapisywane lokalnie w tej przeglądarce. Plik .json jest niezależną kopią projektu.",
    !!work.storageError,
  );
  renderLibrary();
  $("libraryDialog").showModal();
}
function versionName() {
  const name = $("libraryVersionName").value.trim();
  if (!name) throw new Error("Podaj nazwę wersji CV.");
  if (name.length > 120)
    throw new Error("Nazwa może mieć maksymalnie 120 znaków.");
  return name;
}
function uniqueCopyName(name) {
  let candidate = name.slice(0, 110) + " (kopia)",
    number = 2;
  while (work.entries.some((entry) => entry.project.name === candidate))
    candidate = name.slice(0, 100) + " (kopia " + number++ + ")";
  return candidate;
}
async function saveLibraryVersion(copy = false, source = null) {
  $("btnStoreVersion").disabled = true;
  $("btnCopyVersion").disabled = true;
  try {
    const project = structuredClone(source || currentProject());
    let name = source ? uniqueCopyName(source.name) : versionName();
    if (copy && !source && name === work.project.name)
      name = uniqueCopyName(name);
    project.name = name;
    let entry =
      !copy && !source
        ? work.entries.find((entry) => entry.id === work.activeId)
        : null;
    if (!entry) {
      entry = { id: Core.uid(), project, updatedAt: new Date().toISOString() };
      await storeVersion(entry);
      rememberWorkspace();
      work.entries.push(entry);
      work.activeId = entry.id;
      work.project = project;
      model = project.documents[project.activeLanguage];
      work.history =
        copy || source ? new Workspace.History(project) : work.history;
      if (!copy && !source)
        work.history.record(project, { label: "Nazwa wersji: " + name });
    } else {
      work.project.name = name;
      changed({ label: "Nazwa wersji: " + name });
      entry.project = currentProject();
      entry.updatedAt = new Date().toISOString();
      await storeVersion(entry);
    }
    work.contexts.set(work.activeId, {
      project: work.project,
      history: work.history,
    });
    renderEditor();
    changed({ record: false });
    persistDraft();
    $("libraryVersionName").value = name;
    libraryStatus("Zapisano wersję: " + name + ".");
  } catch (error) {
    libraryStatus(
      error.message || "Nie udało się zapisać wersji. Zapisz projekt .json.",
      true,
    );
  } finally {
    $("btnStoreVersion").disabled = false;
    $("btnCopyVersion").disabled = false;
  }
}
async function deleteLibraryVersion(id) {
  const entry = work.entries.find((entry) => entry.id === id);
  if (!entry) return;
  try {
    work.queue = work.queue.catch(() => {}).then(() => work.store.remove(id));
    await work.queue;
    work.entries = work.entries.filter((value) => value.id !== id);
    work.dirty.delete(id);
    if (work.activeId === id) {
      work.activeId = null;
      work.contexts.set("draft", {
        project: currentProject(),
        history: work.history,
      });
      persistDraft();
    }
    updateWorkspaceUI();
    libraryStatus(
      "Usunięto wersję: " +
        entry.project.name +
        ". Bieżące CV pozostaje w edytorze.",
    );
    $("libraryDialog").close();
    notify(
      "Usunięto wersję z biblioteki: " + entry.project.name + ".",
      false,
      async () => {
        try {
          await storeVersion(entry);
          work.entries.push(entry);
          renderLibrary();
        } catch (error) {
          notify(error.message, true);
        }
      },
    );
  } catch (error) {
    libraryStatus(error.message, true);
  }
}
function switchDocumentLanguage(language) {
  if (language === work.project.activeLanguage) return;
  currentProject();
  if (!work.project.initializedLanguages.includes(language)) {
    work.project.documents[language] = Workspace.blankTranslation(
      model,
      language,
    );
    work.project.initializedLanguages.push(language);
  }
  work.project.activeLanguage = language;
  model = work.project.documents[language];
  renderEditor();
  changed({ label: "Język dokumentu: " + language.toUpperCase() });
}
function setSectionVisibility(key, visible) {
  const hidden = new Set(model.settings.hiddenSections);
  visible ? hidden.delete(key) : hidden.add(key);
  model.settings.hiddenSections = [...hidden];
  renderSectionOrder();
  changed({
    label:
      (visible ? "Pokazano: " : "Ukryto: ") +
      (Core.SECTIONS[key] || { photo: "zdjęcie", links: "linki" }[key]),
  });
}
function bindWorkspaceUI() {
  $("btnUndo").onclick = undoCV;
  $("btnRedo").onclick = redoCV;
  $("btnHistory").onclick = () => {
    renderHistory();
    $("historyDialog").showModal();
  };
  $("btnCloseHistory").onclick = () => $("historyDialog").close();
  $("historyList").onclick = (event) => {
    const control = event.target.closest("[data-history-index]");
    if (!control) return;
    const value = work.history.go(Number(control.dataset.historyIndex));
    $("historyDialog").close();
    if (value) applyHistoryProject(value);
  };
  document.addEventListener("keydown", (event) => {
    if (
      (!event.ctrlKey && !event.metaKey) ||
      event.altKey ||
      event.isComposing ||
      document.querySelector("dialog[open]")
    )
      return;
    const key = event.key.toLowerCase();
    if (key === "z" || key === "y") {
      event.preventDefault();
      (key === "y" || event.shiftKey ? redoCV : undoCV)();
    }
  });
  $("btnLibrary").onclick = openLibrary;
  $("btnCloseLibrary").onclick = () => $("libraryDialog").close();
  $("btnStoreVersion").onclick = () => saveLibraryVersion();
  $("btnCopyVersion").onclick = () => saveLibraryVersion(true);
  $("libraryList").onclick = (event) => {
    const control = event.target.closest("[data-library-action]"),
      row = control?.closest("[data-version-id]");
    if (!row) return;
    const entry = work.entries.find(
      (entry) => entry.id === row.dataset.versionId,
    );
    if (!entry) return;
    if (control.dataset.libraryAction === "load") switchVersion(entry.id);
    if (control.dataset.libraryAction === "copy")
      saveLibraryVersion(true, entry.project);
    if (control.dataset.libraryAction === "delete")
      deleteLibraryVersion(entry.id);
  };
  $("btnBackDraft").onclick = () => {
    const context = work.contexts.get("draft");
    if (!context) return;
    rememberWorkspace();
    work.activeId = null;
    work.project = context.project;
    work.history = context.history;
    model = work.project.documents[work.project.activeLanguage];
    renderEditor();
    changed({ record: false });
    persistDraft();
    $("libraryDialog").close();
  };
  $("documentLanguage").onchange = (event) =>
    switchDocumentLanguage(event.target.value);
  $("btnCopyLanguage").onclick = () => {
    const target = work.project.activeLanguage,
      source = target === "pl" ? "en" : "pl";
    currentProject();
    model = structuredClone(work.project.documents[source]);
    model.settings.language = target;
    if (!work.project.initializedLanguages.includes(target))
      work.project.initializedLanguages.push(target);
    work.project.documents[target] = model;
    renderEditor();
    changed({
      label:
        "Skopiowano treść " +
        source.toUpperCase() +
        " do " +
        target.toUpperCase(),
    });
    notify(
      "Skopiowano treść. Tekst nie jest automatycznie tłumaczony; możesz cofnąć tę operację.",
    );
  };
  $("cvForm").addEventListener("change", (event) => {
    if (event.target.dataset.sectionVisible)
      setSectionVisibility(
        event.target.dataset.sectionVisible,
        event.target.checked,
      );
  });
}
async function initializeWorkspace() {
  $("cvForm").inert = true;
  try {
    try {
      work.store = await new window.CvLibraryStore().open();
      const rawEntries = await work.store.all();
      for (const raw of rawEntries) {
        try {
          work.entries.push(Workspace.entry(raw));
        } catch (_) {
          work.storageError =
            "Niektórych uszkodzonych wersji nie udało się odczytać.";
        }
      }
    } catch (_) {
      work.storageError =
        "Biblioteka nie jest dostępna do trwałego zapisu. Możesz zapisać projekt .json.";
    }
    try {
      session.autosave = localStorage.getItem(AUTOSAVE_KEY) !== "false";
      if (!session.autosave) {
        $("saveStatus").textContent = "Zapis roboczy wyłączony";
        $("btnClearDraft").textContent = "Włącz zapis roboczy";
      }
      const saved = session.autosave
        ? localStorage.getItem(DRAFT_KEY) ||
          localStorage.getItem(LEGACY_DRAFT_KEY)
        : null;
      if (saved) {
        const raw = JSON.parse(saved),
          envelope = raw.kind === "cv-mistrz-draft";
        work.project = await prepareProjectImages(
          Workspace.normalize(envelope ? raw.project : raw),
        );
        if (
          envelope &&
          work.entries.some((entry) => entry.id === raw.activeLibraryId)
        )
          work.activeId = raw.activeLibraryId;
        $("saveStatus").textContent = "Przywrócono zapis roboczy";
      }
    } catch (_) {
      notify(
        "Nie udało się przywrócić zapisu roboczego. Możesz wczytać projekt .json.",
        true,
      );
    }
    model = work.project.documents[work.project.activeLanguage];
    work.history = new Workspace.History(work.project);
    work.ready = true;
    bindWorkspaceUI();
    updateWorkspaceUI();
  } finally {
    $("cvForm").inert = false;
  }
}
