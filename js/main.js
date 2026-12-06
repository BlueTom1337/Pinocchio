/**
 * Hauptskript für "Rette die Krippe Pinocchio" (rettet-krippe-pinocchio.de)
 * Vanilla JavaScript – ohne externe Abhängigkeiten.
 */
(function () {
  "use strict";

  const INSTAGRAM_URL = "https://www.instagram.com/kinderkrippepinocchio.retten/";

  document.addEventListener("DOMContentLoaded", function () {
    initMobileSidebar();
    initCopyButtons();
    initPressFilters();
    initInstagramQRCode();
  });

  /**
   * Mobile Seitenleiste (Drawer) öffnen & schließen
   */
  function initMobileSidebar() {
    const toggleBtn = document.getElementById("mobile-menu-toggle");
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");

    if (!toggleBtn || !sidebar || !backdrop) return;

    function setOpen(open) {
      sidebar.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.style.overflow = open ? "hidden" : "";
    }

    toggleBtn.addEventListener("click", function () {
      const isOpen = sidebar.classList.contains("is-open");
      setOpen(!isOpen);
    });

    backdrop.addEventListener("click", function () {
      setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
        setOpen(false);
        toggleBtn.focus();
      }
    });
  }

  /**
   * Toast-Meldung anzeigen
   */
  function showToast(message) {
    let toast = document.getElementById("site-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "site-toast";
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("is-visible");

    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2600);
  }

  /**
   * Kopier-Buttons für Links, Fakten und Share-Texte
   */
  function initCopyButtons() {
    const buttons = document.querySelectorAll("[data-copy], [data-copy-target]");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        let text = btn.getAttribute("data-copy");
        const targetId = btn.getAttribute("data-copy-target");

        if (!text && targetId) {
          const targetEl = document.getElementById(targetId);
          if (targetEl) {
            text = targetEl.innerText.trim();
          }
        }
        if (!text) return;

        copyToClipboard(text, btn.getAttribute("data-copy-feedback") || "In die Zwischenablage kopiert.");
      });
    });
  }

  function copyToClipboard(text, successMessage) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () {
          showToast(successMessage);
        },
        function () {
          fallbackCopy(text, successMessage);
        }
      );
    } else {
      fallbackCopy(text, successMessage);
    }
  }

  function fallbackCopy(text, successMessage) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      showToast(successMessage);
    } catch (err) {
      showToast("Bitte manuell markieren und kopieren.");
    }
    document.body.removeChild(textarea);
  }

  /**
   * Filter für "Beiträge in der Presse"
   */
  function initPressFilters() {
    const filterButtons = document.querySelectorAll(".filter-btn[data-filter]");
    const pressCards = document.querySelectorAll(".press-card[data-category]");
    const emptyNotice = document.getElementById("press-empty-notice");

    if (!filterButtons.length || !pressCards.length) return;

    filterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const filter = btn.getAttribute("data-filter");

        filterButtons.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });

        let visibleCount = 0;
        pressCards.forEach(function (card) {
          const category = card.getAttribute("data-category");
          const show = filter === "alle" || category === filter;
          card.style.display = show ? "" : "none";
          if (show) visibleCount++;
        });

        if (emptyNotice) {
          emptyNotice.hidden = visibleCount > 0;
        }
      });
    });
  }

  /**
   * QR-Code auf der Kontaktseite erzeugen + Download-Funktionen
   */
  function initInstagramQRCode() {
    const container = document.getElementById("instagram-qr-container");
    if (!container || !window.PinocchioQR) return;

    const result = window.PinocchioQR.renderSVG(INSTAGRAM_URL, {
      quietZone: 4,
      darkColor: "#26211D",
      lightColor: "#FFFFFF",
      title: "QR-Code zur Instagram-Seite kinderkrippepinocchio.retten"
    });

    container.innerHTML = "";
    container.appendChild(result.svg);

    const pngBtn = document.getElementById("download-qr-png");
    if (pngBtn) {
      pngBtn.addEventListener("click", function () {
        const dataUrl = window.PinocchioQR.renderToDataURL(INSTAGRAM_URL, 640, {
          quietZone: 4,
          darkColor: "#26211D",
          lightColor: "#FFFFFF"
        });
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = "qr-krippe-pinocchio-instagram.png";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast("QR-Code als PNG heruntergeladen.");
      });
    }

    const svgBtn = document.getElementById("download-qr-svg");
    if (svgBtn) {
      svgBtn.addEventListener("click", function () {
        const serializer = new XMLSerializer();
        const svgSource = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(result.svg);
        const blob = new Blob([svgSource], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "qr-krippe-pinocchio-instagram.svg";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast("QR-Code als SVG heruntergeladen.");
      });
    }
  }
})();
