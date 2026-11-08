"use strict";

// Apply the saved interface theme before loading CSS to avoid a light flash.
// The preference is independent of CV data and never affects PDF generation.
(() => {
  const key = "cv-mistrz.theme";
  const root = document.documentElement;

  function applyTheme(value, save = false) {
    const theme = value === "dark" ? "dark" : "light";
    root.dataset.theme = theme;
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      const label =
        theme === "dark" ? "Włącz jasny motyw" : "Włącz ciemny motyw";
      button.setAttribute("aria-label", label);
      button.title = label;
      const icon = button.querySelector("[data-theme-icon]");
      const text = button.querySelector("[data-theme-label]");
      if (icon) icon.textContent = theme === "dark" ? "☀" : "☾";
      if (text) text.textContent = theme === "dark" ? "Jasny" : "Ciemny";
    });
    if (save) {
      try {
        localStorage.setItem(key, theme);
      } catch (_) {
        /* The switch still works without storage access. */
      }
    }
  }

  let saved = "light";
  try {
    saved = localStorage.getItem(key);
  } catch (_) {}
  applyTheme(saved);

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(root.dataset.theme);
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      button.addEventListener("click", () =>
        applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true),
      );
    });
  });
  window.addEventListener("storage", (event) => {
    if (event.key === key) applyTheme(event.newValue);
  });
})();
