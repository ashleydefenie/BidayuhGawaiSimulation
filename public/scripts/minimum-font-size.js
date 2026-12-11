(() => {
  const MINIMUM_FONT_SIZE = 26;
  const TEXT_CONTROLS = "button, input, textarea, select, option, summary, legend";
  const SKIPPED_ELEMENTS = new Set(["SCRIPT", "STYLE", "NOSCRIPT"]);

  function hasDirectText(element) {
    return Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0
    );
  }

  function ensureMinimum(element) {
    if (!(element instanceof Element) || SKIPPED_ELEMENTS.has(element.tagName)) return;

    const hasPseudoText = ["::before", "::after"].some((pseudo) => {
      const content = getComputedStyle(element, pseudo).content;
      return content && content !== "none" && content !== "normal";
    });
    if (!hasDirectText(element) && !element.matches(TEXT_CONTROLS) && !hasPseudoText) return;

    if (Number.parseFloat(getComputedStyle(element).fontSize) < MINIMUM_FONT_SIZE) {
      element.style.setProperty("font-size", `${MINIMUM_FONT_SIZE}px`, "important");
    }
  }

  function ensureTree(root) {
    if (!(root instanceof Element)) return;
    ensureMinimum(root);
    root.querySelectorAll("*").forEach(ensureMinimum);
  }

  function start() {
    if (!document.body) return;
    ensureTree(document.body);

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes") {
          ensureTree(record.target);
          continue;
        }
        if (record.type === "characterData") {
          ensureMinimum(record.target.parentElement);
          continue;
        }
        for (const node of record.addedNodes) {
          if (node instanceof Element) ensureTree(node);
          else if (node.parentElement) ensureMinimum(node.parentElement);
        }
      }
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
      characterData: true,
      childList: true,
      subtree: true
    });

    window.addEventListener("resize", () => ensureTree(document.body), { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
