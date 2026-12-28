(() => {
  const DEFAULT_TEXT_SIZE = 18;
  const COMPACT_TEXT_SIZE = 16;
  const IS_SIMULATION_PAGE = window.location.pathname.startsWith("/simulation/");
  const COMPACT_CONTENT = ".guide-card-grid, .offerings-table-wrap, .info-page";
  const DISPLAY_HEADING_SELECTOR = "h1, h2, h3, h4";
  const TEXT_CONTROLS = "button, input, textarea, select, option, summary, legend";
  const SKIPPED_ELEMENTS = new Set(["SCRIPT", "STYLE", "NOSCRIPT"]);

  function hasDirectText(element) {
    return Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0
    );
  }

  function isInsideDisplayHeading(element) {
    return element.matches(DISPLAY_HEADING_SELECTOR) || Boolean(element.closest(DISPLAY_HEADING_SELECTOR));
  }

  function applySystemTextSize(element) {
    if (!(element instanceof Element) || SKIPPED_ELEMENTS.has(element.tagName)) return;
    if (isInsideDisplayHeading(element)) return;

    const hasPseudoText = ["::before", "::after"].some((pseudo) => {
      const content = getComputedStyle(element, pseudo).content;
      return content && content !== "none" && content !== "normal";
    });
    if (!hasDirectText(element) && !element.matches(TEXT_CONTROLS) && !hasPseudoText) return;

    const compactViewport = window.matchMedia("(max-width: 760px)").matches;
    const textSize = IS_SIMULATION_PAGE || compactViewport || element.closest(COMPACT_CONTENT)
      ? COMPACT_TEXT_SIZE
      : DEFAULT_TEXT_SIZE;
    if (Number.parseFloat(getComputedStyle(element).fontSize) < textSize) {
      element.style.setProperty("font-size", `${textSize}px`, "important");
    }
  }

  function ensureTree(root) {
    if (!(root instanceof Element)) return;
    applySystemTextSize(root);
    root.querySelectorAll("*").forEach(applySystemTextSize);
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
          applySystemTextSize(record.target.parentElement);
          continue;
        }
        for (const node of record.addedNodes) {
          if (node instanceof Element) ensureTree(node);
          else if (node.parentElement) applySystemTextSize(node.parentElement);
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
