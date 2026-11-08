"use strict";
// IndexedDB gives named CV versions more room than the small draft storage.
// A localStorage fallback keeps the library usable in restricted browsers.
window.CvLibraryStore = class CvLibraryStore {
  constructor() {
    this.db = null;
    this.fallbackKey = "cv-mistrz.library.v1";
  }
  async open() {
    try {
      this.db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("cv-mistrz-library", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("versions", { keyPath: "id" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () =>
          reject(
            new Error("Zamknij inne okno biblioteki CV i spróbuj ponownie."),
          );
      });
      this.db.onversionchange = () => {
        this.db.close();
        this.db = null;
      };
    } catch (_) {
      // Verify read access now; write errors are reported when saving a version.
      localStorage.getItem(this.fallbackKey);
    }
    return this;
  }
  transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction("versions", mode);
      const request = action(transaction.objectStore("versions"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () =>
        reject(transaction.error || new Error("Błąd zapisu biblioteki."));
      transaction.onabort = () =>
        reject(transaction.error || new Error("Przerwano zapis biblioteki."));
    });
  }
  async all() {
    if (this.db) return this.transaction("readonly", (store) => store.getAll());
    const saved = JSON.parse(localStorage.getItem(this.fallbackKey) || "[]");
    if (!Array.isArray(saved))
      throw new Error("Uszkodzona biblioteka wersji CV.");
    return saved;
  }
  async put(entry) {
    if (this.db)
      return this.transaction("readwrite", (store) => store.put(entry));
    const entries = await this.all(),
      index = entries.findIndex((item) => item.id === entry.id);
    if (index < 0) entries.push(entry);
    else entries[index] = entry;
    localStorage.setItem(this.fallbackKey, JSON.stringify(entries));
  }
  async remove(id) {
    if (this.db)
      return this.transaction("readwrite", (store) => store.delete(id));
    localStorage.setItem(
      this.fallbackKey,
      JSON.stringify((await this.all()).filter((item) => item.id !== id)),
    );
  }
};
