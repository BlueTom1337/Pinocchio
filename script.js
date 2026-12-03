"use strict";

(function () {
  const THEME_KEY = "pinocchio_site_theme";
  const SHARE_TEXT = [
    "Rettet die Krippe Pinocchio!",
    "Aufgrund einer Insolvenz soll unsere Krippe geschlossen werden.",
    "Wir suchen gemeinsam nach einer Lösung, damit die Kinder ihre gewohnte Betreuung behalten.",
    "Mehr Infos & Möglichkeiten zur Unterstützung gibt es auf unserer Informationsseite."
  ].join(" ");

  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const navToggle = document.getElementById("nav-toggle");
  const siteNav = document.getElementById("site-nav");
  const yearEl = document.getElementById("year");

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch (_) {
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {
      // Speicherzugriff im privaten Modus ignorieren.
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    root.setAttribute("data-theme", isDark ? "dark" : "light");
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.setAttribute(
        "aria-label",
        isDark ? "Helles Design aktivieren" : "Dunkles Design aktivieren"
      );
    }
  }

  const prefersDark =
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(getSavedTheme() || (prefersDark ? "dark" : "light"));

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const nextTheme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      saveTheme(nextTheme);
    });
  }

  // Mobile Navigation
  function closeNav() {
    if (!siteNav || !navToggle) return;
    siteNav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  }

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", () => {
      const isOpen = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeNav);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeNav();
    }
  });

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Infotext zum Teilen kopieren
  const copyShareBtn = document.getElementById("copy-share-btn");
  const shareStatus = document.getElementById("share-status");

  if (copyShareBtn && shareStatus) {
    copyShareBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(SHARE_TEXT);
        shareStatus.textContent = "Infotext wurde in die Zwischenablage kopiert.";
      } catch (_) {
        shareStatus.textContent = "Kopieren im Browser leider nicht verfügbar.";
      }
    });
  }

  // FAQ-Akkordeon
  document.querySelectorAll(".accordion-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const panelId = trigger.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) return;

      const expanded = trigger.getAttribute("aria-expanded") === "true";
      trigger.setAttribute("aria-expanded", String(!expanded));
      panel.hidden = expanded;
    });
  });

  // Kontaktformular mit lokaler Entwurfsvorbereitung
  const contactForm = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");
  const copyMessageBtn = document.getElementById("copy-message-btn");
  let preparedMessage = "";

  if (contactForm && formStatus) {
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const name = document.getElementById("contact-name").value.trim();
      const email = document.getElementById("contact-email").value.trim();
      const topic = document.getElementById("contact-topic").value;
      const message = document.getElementById("contact-message").value.trim();
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      if (!name) {
        formStatus.textContent = "Bitte geben Sie Ihren Namen ein.";
        formStatus.className = "form-status is-error";
        return;
      }

      if (!emailValid) {
        formStatus.textContent = "Bitte geben Sie eine gültige E-Mail-Adresse ein.";
        formStatus.className = "form-status is-error";
        return;
      }

      if (message.length < 10) {
        formStatus.textContent = "Bitte schreiben Sie eine kurze Nachricht (mindestens 10 Zeichen).";
        formStatus.className = "form-status is-error";
        return;
      }

      preparedMessage = [
        "Betreff: Rettet die Krippe Pinocchio – " + topic,
        "Von: " + name + " <" + email + ">",
        "",
        message
      ].join("\n");

      formStatus.textContent =
        "Nachricht vorbereitet. Über „Nachricht kopieren“ können Sie den Text direkt übernehmen.";
      formStatus.className = "form-status is-success";
      if (copyMessageBtn) {
        copyMessageBtn.hidden = false;
      }
    });
  }

  if (copyMessageBtn && formStatus) {
    copyMessageBtn.addEventListener("click", async () => {
      if (!preparedMessage) return;
      try {
        await navigator.clipboard.writeText(preparedMessage);
        formStatus.textContent = "Nachricht in die Zwischenablage kopiert.";
        formStatus.className = "form-status is-success";
      } catch (_) {
        formStatus.textContent = "Zwischenablage in diesem Browserkontext nicht verfügbar.";
        formStatus.className = "form-status is-error";
      }
    });
  }

  // Sanfte Einblendung beim Scrollen
  const revealElements = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    revealElements.forEach((el) => observer.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add("is-visible"));
  }
})();
