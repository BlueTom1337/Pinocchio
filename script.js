"use strict";

(function () {
  const STORAGE_KEYS = {
    theme: "ben_site_theme",
    accent: "ben_site_accent"
  };

  const PROJECT_DETAILS = {
    ledger: {
      category: "Web App",
      title: "Pulse Budget Tracker",
      summary:
        "A lightweight personal finance tracker built without external libraries. Stores entries locally, summarizes monthly cash flow, and supports full keyboard navigation.",
      highlights: [
        "Instant category totals calculated in pure JavaScript",
        "Zero-dependency SVG sparkline visualization",
        "Automatic persistence in LocalStorage with JSON export"
      ],
      stack: ["HTML5", "CSS Grid", "LocalStorage", "Inline SVG"]
    },
    editorial: {
      category: "Interface",
      title: "Monograph Reader",
      summary:
        "A calm reading interface tuned for long-form essays. Features fluid typography, a subtle scroll-progress indicator, and accessible color contrast in both light and dark modes.",
      highlights: [
        "Fluid type scale using CSS clamp()",
        "Reading progress bar synced with requestAnimationFrame",
        "Keyboard shortcuts for toggling reading themes"
      ],
      stack: ["Semantic HTML", "CSS Variables", "Vanilla JS"]
    },
    palette: {
      category: "Developer Tool",
      title: "Contrast & Token Lab",
      summary:
        "An interactive color token utility that checks WCAG AA and AAA contrast ratios in real time and outputs ready-to-paste CSS custom properties.",
      highlights: [
        "Real-time relative luminance & contrast ratio math",
        "Live preview of buttons, cards, and form fields",
        "One-click copy to clipboard via Clipboard API"
      ],
      stack: ["ES6+", "WCAG Math", "Clipboard API"]
    },
    focus: {
      category: "Web App",
      title: "Cadence Focus Timer",
      summary:
        "A minimalist work-interval timer with customizable sessions, clean countdown display, and gentle synthesized chimes via the Web Audio API.",
      highlights: [
        "Drift-corrected interval timing using Date.now()",
        "Synthesized audio alerts with zero audio files",
        "Accessible live status updates in the page title"
      ],
      stack: ["HTML5", "Web Audio API", "CSS Flex"]
    }
  };

  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeStatus = document.getElementById("theme-status");
  const accentButtons = document.querySelectorAll(".accent-dot");
  const navToggle = document.getElementById("nav-toggle");
  const siteNav = document.getElementById("site-nav");
  const clockEl = document.getElementById("live-clock");
  const yearEl = document.getElementById("year");

  function getSavedPreference(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage errors in restricted browsing contexts.
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    root.setAttribute("data-theme", isDark ? "dark" : "light");
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    }
    if (themeStatus) {
      themeStatus.textContent = isDark ? "Dark" : "Light";
    }
  }

  function applyAccent(accent) {
    root.setAttribute("data-accent", accent);
    accentButtons.forEach((btn) => {
      const active = btn.dataset.accent === accent;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  // Initialize theme and accent
  const preferredDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = getSavedPreference(STORAGE_KEYS.theme) || (preferredDark ? "dark" : "light");
  const initialAccent = getSavedPreference(STORAGE_KEYS.accent) || "indigo";
  applyTheme(initialTheme);
  applyAccent(initialAccent);

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const nextTheme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      savePreference(STORAGE_KEYS.theme, nextTheme);
    });
  }

  accentButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const accent = btn.dataset.accent;
      if (!accent) return;
      applyAccent(accent);
      savePreference(STORAGE_KEYS.accent, accent);
    });
  });

  // Mobile navigation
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

  // Live clock & year
  function updateClock() {
    if (!clockEl) return;
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  updateClock();
  window.setInterval(updateClock, 1000);

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Project filtering
  const filterButtons = document.querySelectorAll(".filter-btn");
  const projectCards = document.querySelectorAll(".project-card");

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter || "all";

      filterButtons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      });

      projectCards.forEach((card) => {
        const matches = filter === "all" || card.dataset.category === filter;
        card.hidden = !matches;
      });
    });
  });

  // Project modal
  const modal = document.getElementById("project-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalCategory = document.getElementById("modal-category");
  const modalSummary = document.getElementById("modal-summary");
  const modalHighlights = document.getElementById("modal-highlights");
  const modalStack = document.getElementById("modal-stack");
  const modalCloseBtn = document.getElementById("modal-close");
  let lastFocusedElement = null;

  function openProjectModal(projectId, trigger) {
    const project = PROJECT_DETAILS[projectId];
    if (!project || !modal) return;

    lastFocusedElement = trigger || document.activeElement;
    modalCategory.textContent = project.category;
    modalTitle.textContent = project.title;
    modalSummary.textContent = project.summary;

    modalHighlights.textContent = "";
    project.highlights.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      modalHighlights.appendChild(li);
    });

    modalStack.textContent = "";
    project.stack.forEach((tech) => {
      const chip = document.createElement("span");
      chip.className = "stack-chip";
      chip.textContent = tech;
      modalStack.appendChild(chip);
    });

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (modalCloseBtn) {
      modalCloseBtn.focus();
    }
  }

  function closeProjectModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }

  document.querySelectorAll(".open-modal-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openProjectModal(btn.dataset.projectId, btn);
    });
  });

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeProjectModal);
  }

  if (modal) {
    modal.addEventListener("click", (event) => {
      if (event.target.hasAttribute("data-close-modal")) {
        closeProjectModal();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeProjectModal();
      closeNav();
    }
  });

  // Accordion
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

  // Contact form validation & draft helper
  const contactForm = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");
  const copyDraftBtn = document.getElementById("copy-message-btn");
  let preparedDraft = "";

  if (contactForm && formStatus) {
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const name = document.getElementById("contact-name").value.trim();
      const email = document.getElementById("contact-email").value.trim();
      const topic = document.getElementById("contact-topic").value;
      const message = document.getElementById("contact-message").value.trim();

      const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      if (!name) {
        formStatus.textContent = "Please enter your name.";
        formStatus.className = "form-status is-error";
        return;
      }

      if (!emailLooksValid) {
        formStatus.textContent = "Please enter a valid email address.";
        formStatus.className = "form-status is-error";
        return;
      }

      if (message.length < 10) {
        formStatus.textContent = "Please add a short message (at least 10 characters).";
        formStatus.className = "form-status is-error";
        return;
      }

      preparedDraft = [
        `Topic: ${topic}`,
        `From: ${name} <${email}>`,
        "",
        message
      ].join("\n");

      formStatus.textContent = `Draft ready for ${name}. Use "Copy draft" to copy it to your clipboard.`;
      formStatus.className = "form-status is-success";
      if (copyDraftBtn) {
        copyDraftBtn.hidden = false;
      }
    });
  }

  if (copyDraftBtn && formStatus) {
    copyDraftBtn.addEventListener("click", async () => {
      if (!preparedDraft) return;
      try {
        await navigator.clipboard.writeText(preparedDraft);
        formStatus.textContent = "Draft copied to clipboard.";
        formStatus.className = "form-status is-success";
      } catch (_) {
        formStatus.textContent = "Clipboard access unavailable in this browser context.";
        formStatus.className = "form-status is-error";
      }
    });
  }

  // Scroll reveal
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
      { threshold: 0.12 }
    );

    revealElements.forEach((el) => observer.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add("is-visible"));
  }
})();
