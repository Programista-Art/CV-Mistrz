/* Projects, independent language drafts and lossless session history. */
(function (root, factory) {
  if (typeof module === "object" && module.exports)
    module.exports = factory(require("./cv-core.js"));
  else root.CvWorkspace = factory(root.CvCore);
})(typeof globalThis !== "undefined" ? globalThis : this, function (Core) {
  "use strict";
  const LANGUAGES = ["pl", "en"];
  function clone(value) {
    return structuredClone(value);
  }
  function normalizeDocument(raw, language) {
    const document = Core.normalize(raw);
    document.settings.language = language;
    return document;
  }
  function blankTranslation(source, language) {
    const document = Core.empty();
    for (const key of [
      "fullName",
      "email",
      "phone",
      "address",
      "linkedin",
      "github",
      "website",
    ])
      document.personal[key] = source.personal[key];
    document.photo = clone(source.photo);
    document.settings = { ...clone(source.settings), language };
    return document;
  }
  function create(raw = Core.empty(), name = "Moje CV") {
    const pl = normalizeDocument(raw, "pl");
    return {
      kind: "cv-mistrz-project",
      version: 3,
      name,
      activeLanguage: "pl",
      initializedLanguages: ["pl"],
      documents: { pl, en: blankTranslation(pl, "en") },
    };
  }
  function normalize(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw new Error("Nieprawidłowy projekt CV.");
    if (raw.kind !== "cv-mistrz-project") return create(raw);
    if (
      raw.version !== 3 ||
      !raw.documents ||
      typeof raw.documents !== "object"
    )
      throw new Error("Nieobsługiwany format projektu CV.");
    if (
      raw.name !== undefined &&
      (typeof raw.name !== "string" || raw.name.length > 120)
    )
      throw new Error("Nazwa wersji może mieć maksymalnie 120 znaków.");
    if (!LANGUAGES.includes(raw.activeLanguage))
      throw new Error("Nieprawidłowy język projektu.");
    return {
      kind: "cv-mistrz-project",
      version: 3,
      name: raw.name?.trim() || "Moje CV",
      activeLanguage: raw.activeLanguage,
      initializedLanguages: Array.isArray(raw.initializedLanguages)
        ? [
            ...new Set([
              ...raw.initializedLanguages.filter((language) =>
                LANGUAGES.includes(language),
              ),
              raw.activeLanguage,
            ]),
          ]
        : [...LANGUAGES],
      documents: Object.fromEntries(
        LANGUAGES.map((language) => [
          language,
          normalizeDocument(raw.documents[language], language),
        ]),
      ),
    };
  }
  function entry(raw) {
    if (!raw || typeof raw.id !== "string" || !/^[\w-]{1,80}$/.test(raw.id))
      throw new Error("Nieprawidłowa pozycja biblioteki.");
    return {
      id: raw.id,
      project: normalize(raw.project),
      updatedAt:
        typeof raw.updatedAt === "string"
          ? raw.updatedAt
          : new Date().toISOString(),
    };
  }
  class History {
    constructor(value) {
      this.assets = new Map();
      this.assetIndex = new Map();
      this.sequence = 0;
      this.entries = [];
      this.index = -1;
      this.group = null;
      this.record(value, { label: "Początek sesji" });
    }
    pack(value) {
      return JSON.stringify(value, (key, item) => {
        if (
          key !== "photo" ||
          !item ||
          typeof item !== "object" ||
          typeof item.data !== "string"
        )
          return item;
        let ids = this.assetIndex.get(item.data);
        if (!ids) {
          ids = [];
          this.assetIndex.set(item.data, ids);
        }
        let id = ids.find((id) => {
          const saved = this.assets.get(id);
          return (
            saved.source === item.source &&
            JSON.stringify(saved.crop) === JSON.stringify(item.crop)
          );
        });
        if (!id) {
          id = "photo_" + ++this.sequence;
          ids.push(id);
          this.assets.set(id, clone(item));
        }
        return { __cvPhotoAsset: id };
      });
    }
    unpack(text) {
      return JSON.parse(text, (_, value) =>
        value &&
        typeof value === "object" &&
        Object.keys(value).length === 1 &&
        this.assets.has(value.__cvPhotoAsset)
          ? clone(this.assets.get(value.__cvPhotoAsset))
          : value,
      );
    }
    record(
      value,
      { label = "Zmiana CV", group = null, now = Date.now() } = {},
    ) {
      const packed = this.pack(value);
      if (this.entries[this.index]?.packed === packed) return false;
      const coalesce =
        group &&
        this.group === group &&
        this.index > 0 &&
        this.index === this.entries.length - 1 &&
        now - this.entries[this.index].time < 900;
      this.entries.splice(this.index + 1);
      const step = { packed, label, time: now };
      if (coalesce) this.entries[this.index] = step;
      else {
        this.entries.push(step);
        this.index++;
      }
      this.group = group;
      return true;
    }
    get canUndo() {
      return this.index > 0;
    }
    get canRedo() {
      return this.index < this.entries.length - 1;
    }
    get value() {
      return this.unpack(this.entries[this.index].packed);
    }
    go(index) {
      if (!Number.isInteger(index) || index < 0 || index >= this.entries.length)
        return null;
      this.index = index;
      this.group = null;
      return this.value;
    }
    undo() {
      return this.canUndo ? this.go(this.index - 1) : null;
    }
    redo() {
      return this.canRedo ? this.go(this.index + 1) : null;
    }
  }
  return { LANGUAGES, create, normalize, blankTranslation, entry, History };
});
